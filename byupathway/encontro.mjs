// A reunião acadêmica como lembrete: entende o cartão copiado do portal e calcula a próxima. Funções puras.
const DIAS = [['domingo', 'sunday'], ['segunda', 'monday'], ['terça', 'terca', 'tuesday'], ['quarta', 'wednesday'], ['quinta', 'thursday'], ['sexta', 'friday'], ['sábado', 'sabado', 'saturday']];
const DIA = 864e5, HORA = String.raw`(\d{1,2}):(\d{2})\s*([ap]m)?`;
const minutos = (h, m, ap) => { const x = (ap ? (h % 12) + (/p/i.test(ap) ? 12 : 0) : h) * 60 + m; return h > 23 || m > 59 ? NaN : x; };

/** Só link do Zoom, por https, e só com a senha da reunião: o resto do endereço não interessa. */
function linkDoZoom(texto) {
  const achado = /(?:https?:\/\/)?(?:[\w-]+\.)*zoom\.us\/[^\s<>"]+/i.exec(texto); if (!achado) return '';
  const u = new URL(achado[0].replace(/^(?:https?:\/\/)?/i, 'https://')), senha = u.searchParams.get('pwd');
  if (!/^\/(j|s|my|w)\/[\w.-]+\/?$/.test(u.pathname)) throw new Error('Esse link do Zoom não é de uma reunião. Copie o endereço que abre em Entrar na Reunião.');
  return `https://${u.hostname}${u.pathname}${senha ? `?pwd=${encodeURIComponent(senha)}` : ''}`;
}

/** Do texto copiado do portal: { dia (0 = domingo), inicio e fim (minutos), fuso (minutos), com, link }. */
export function entender(texto) {
  if (typeof texto !== 'string' || !texto.trim()) throw new Error('Cole o cartão da reunião, com o dia e o horário.');
  const linhas = texto.split('\n').map(l => l.replace(/\s+/g, ' ').trim()).filter(Boolean);
  const hora = new RegExp(`${HORA}\\s*[-–]\\s*${HORA}`, 'i'), i = linhas.findIndex(l => hora.test(l) && DIAS.some(d => d.some(n => l.toLowerCase().includes(n))));
  if (i < 0) throw new Error('Não achei o dia e o horário. Copie a linha que diz, por exemplo, "Quarta-feira 19:00 - 20:00".');
  const h = hora.exec(linhas[i]), inicio = minutos(+h[1], +h[2], h[3]), fim = minutos(+h[4], +h[5], h[6]);
  if (!Number.isFinite(inicio) || !Number.isFinite(fim) || inicio === fim) throw new Error('O horário da reunião não parece certo.');
  const f = /(?:GMT|UTC)\s*([+-])(\d{1,2})(?::?(\d{2}))?/i.exec(linhas[i]);
  if (!f) throw new Error('Falta o fuso, como (GMT-03:00). Copie a linha do horário inteira.');
  const seguinte = linhas[i + 1] || '', com = /^(editar|edit|entrar|join)\b|zoom\.us|\d:\d/i.test(seguinte) ? '' : seguinte.replace(/ and /g, ' e ').slice(0, 120);
  return { dia: DIAS.findIndex(d => d.some(n => linhas[i].toLowerCase().includes(n))), inicio, fim, fuso: (f[1] === '-' ? -1 : 1) * (Number(f[2]) * 60 + Number(f[3] || 0)), com, link: linkDoZoom(texto) };
}

/** A reunião desta semana ou a próxima, dentro do bloco: { inicio, fim } em ISO. Depois do último dia do bloco, nada. */
export function proximo(r, agora) {
  const local = agora + r.fuso * 6e4, dura = (r.fim - r.inicio + 1440) % 1440;
  const de = r.de ? Date.parse(r.de) : -Infinity, ate = r.ate ? Date.parse(r.ate) + DIA : Infinity;
  // Começa um dia antes, para a reunião que passa da meia-noite; todas as contas são no relógio da reunião.
  for (let d = Math.floor(Math.max(local, de) / DIA) * DIA - DIA; d < ate; d += DIA) {
    if (d < de || new Date(d).getUTCDay() !== r.dia) continue;
    const inicio = d + (r.inicio - r.fuso) * 6e4, fim = inicio + dura * 6e4;
    if (fim > agora) return { inicio: new Date(inicio).toISOString(), fim: new Date(fim).toISOString() };
  }
  return null;
}
