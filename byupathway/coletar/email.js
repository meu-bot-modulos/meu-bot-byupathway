// Roda na aba do Navegador, no Outlook. Só lê: quantos e-mails novos há na caixa de entrada e as linhas deles na lista.
// Nunca clica numa mensagem: abrir marcaria como lida. O único clique é nas abas "Destaques" e "Outros" da própria lista.
(async () => {
  const pausa = ms => new Promise(r => setTimeout(r, ms));
  const ate = async (f, ms) => { for (let t = 0; ; t += 250) { const r = f(); if (r || t >= ms) return r; await pausa(250); } };
  const limpo = e => (e?.textContent || '').replace(/[\uE000-\uF8FF]/g, '').replace(/\s+/g, ' ').trim();
  const linhas = () => [...document.querySelectorAll('[role=option][data-convid]')];
  const nova = l => /^\s*(unread|não lid[ao]|no leíd[ao])\b/i.test(l.getAttribute('aria-label') || '');
  // "Mon 12/28/2026 9:20 PM" em inglês dos EUA; "seg 28/12/2026 21:20" nos outros idiomas.
  const data = s => {
    const m = /(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})\D+(\d{1,2}):(\d{2})\s*([AP]M)?/i.exec(s || ''); if (!m) return null;
    let [, a, b, ano, h, min] = m.map(Number); const eua = /^en(-US)?$/i.test(document.documentElement.lang) ? b > 0 && a <= 12 : b > 12;
    if (m[6]) h = h % 12 + (/p/i.test(m[6]) ? 12 : 0);
    const d = eua ? new Date(ano, a - 1, b, h, min) : new Date(ano, b - 1, a, h, min); return Number.isNaN(d.getTime()) ? null : d.toISOString();
  };
  const mensagem = l => {
    const partes = [...l.querySelectorAll('span')].filter(s => !s.children.length && limpo(s).length > 0);
    const i = partes.findIndex(s => /\d{1,2}:\d{2}/.test(s.title || '')); // a data vem logo depois do assunto
    if (i < 1) return null;
    const de = partes.slice(0, i - 1).find(s => /@/.test(s.title || '')) || partes.slice(0, i - 1).findLast(s => limpo(s).length > 2);
    return { assunto: limpo(partes[i - 1]).slice(0, 160), de: limpo(de).slice(0, 80), quando: limpo(partes[i]).slice(0, 40), em: data(partes[i].title) };
  };
  try {
    const pasta = await ate(() => document.querySelector('[role=treeitem][data-folder-name=inbox]'), 20000);
    if (!pasta) throw new Error('A caixa de entrada não abriu.');
    const vistas = new Map(), caixa = new Map();
    const juntar = async () => { await ate(() => linhas().length, 3000); for (const l of linhas()) { const m = mensagem(l); if (nova(l)) vistas.set(l.dataset.convid, m); if (m?.em) caixa.set(l.dataset.convid, { conversa: l.dataset.convid, em: m.em, nova: nova(l) }); } };
    await juntar();
    const outra = document.querySelector('button[role=tab][value=other][aria-selected=false]');
    if (outra) { outra.click(); await pausa(800); await juntar(); }
    // "Inbox - 5 items (2 unread)": o número entre parênteses é o de não lidas, em qualquer idioma.
    const n = (pasta.title || '').match(/\((\d[\d.,\s]*)[^)]*\)\s*$/);
    const novos = n ? Number(n[1].replace(/\D/g, '')) : vistas.size;
    return JSON.stringify({ tipo: 'email', novos, mensagens: novos ? [...vistas.values()].filter(Boolean).slice(0, 5) : [], caixa: [...caixa.values()] });
  } catch (e) { return JSON.stringify({ erro: e.message }); }
})()
