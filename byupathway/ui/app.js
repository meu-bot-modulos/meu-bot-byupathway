const $ = id => document.getElementById(id);
const el = (tag, classe, texto) => { const e = document.createElement(tag); if (classe) e.className = classe; if (texto) e.textContent = texto; return e; };
const cred = n => `${n.toLocaleString('pt-BR')} ${n === 1 ? 'crédito' : 'créditos'}`;
const dia = iso => new Date(iso).toLocaleString('pt-BR', { weekday: 'short', day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });
const SITUACAO = { feita: 'Concluída', agora: 'Em andamento', falta: '' };

function etapa(e, proxima) {
  const li = el('li', e.estado), t = el('div', 'etapa');
  t.append(el('strong', '', e.nome));
  const parte = e.estado !== 'feita' && e.concluidos > 0 ? `${e.concluidos} de ${cred(e.creditos)}` : cred(e.creditos);
  t.append(el('span', 'nota', [e.codigo, parte, e.nota && `nota ${e.nota}`].filter(Boolean).join(' · ')));
  li.append(t, el('span', 'situacao', proxima ? 'Próxima' : SITUACAO[e.estado]));
  if (proxima) li.classList.add('proxima');
  return li;
}

function materiaDeAgora(c) {
  const d = el('div', 'materia'); d.append(el('strong', '', c.nome));
  d.append(el('p', 'nota', [`${c.feitas} de ${c.atividades} atividades`, c.nota !== null && `nota ${c.nota.toLocaleString('pt-BR')}%`, `termina ${new Date(c.fim).toLocaleDateString('pt-BR', { timeZone: 'UTC' })}`].filter(Boolean).join(' · ')));
  if (c.atividades) { const b = el('progress'); b.max = c.atividades; b.value = c.feitas; b.setAttribute('aria-label', `Atividades feitas em ${c.nome}`); d.append(b); }
  const ul = el('ul'); for (const t of c.tarefas) { const li = el('li', t.atrasada ? 'atrasada' : ''); li.append(el('span', '', t.nome), el('span', 'nota', t.atrasada ? `Atrasada: ${dia(t.prazo)}` : dia(t.prazo))); ul.append(li); }
  if (c.tarefas.length) d.append(ul);
  return d;
}

async function enviar(rota, dados = {}) {
  const r = await fetch(rota, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(dados) });
  if (!r.ok) throw new Error((await r.json()).erro);
}
/** Botão que fica preso até a resposta; o erro aparece na página. */
async function agir(botao, rota, dados) {
  botao.disabled = true; falha = '';
  try { await enviar(rota, dados); } catch (e) { falha = e.message; }
  botao.disabled = false; await carregar();
}
function botaoAbrir(lugar, texto) {
  const b = el('button', 'leve', texto); b.type = 'button';
  b.addEventListener('click', async () => { await agir(b, '/api/abrir', { lugar }); if (!falha) b.textContent = 'Aberto no Navegador'; });
  return b;
}

let ultimo = '', falha = '', trocando = false;
const PASSOS = [['portal', 'Ler os créditos no portal'], ['canvas', 'Ler as matérias e os prazos no Canvas']], PASSO_EMAIL = ['email', 'Ver os e-mails novos'];
function pintarLeitura(l, temProgresso, comEmail) {
  const passos = comEmail ? [...PASSOS, PASSO_EMAIL] : PASSOS;
  const lendo = l.fase !== 'parada', erro = falha || l.erro || '';
  $('leitura').hidden = !lendo; $('ler').hidden = lendo; $('dica').hidden = lendo || temProgresso || !!erro;
  $('erro').hidden = !erro || lendo; if ($('erro').textContent !== erro) $('erro').textContent = erro;
  if (!lendo) return;
  $('leitura-titulo').textContent = l.entrar ? 'Entre na sua conta' : 'Lendo o seu progresso';
  $('leitura-texto').textContent = l.entrar ? 'Abri o site da BYU-Pathway no Navegador do meu-bot. Entre por lá: a leitura continua sozinha.' : 'Leva menos de um minuto.';
  const em = passos.findIndex(([id]) => id === l.fase);
  $('passos').replaceChildren(...passos.map(([, nome], i) => {
    const li = el('li', i < em ? 'feita' : i === em ? 'agora' : ''); li.append(el('span', '', nome), el('span', 'situacao', i < em ? 'Pronto' : i === em ? (l.entrar ? 'Esperando você' : 'Lendo') : '')); return li;
  }));
}

function pintarEmail(m) {
  $('email-ligado').checked = m.ligado;
  $('email-texto').textContent = !m.ligado ? 'Os avisos da faculdade chegam por lá.' : m.aviso || (m.em === undefined ? 'Clique em Atualizar para ver os e-mails novos.' : m.novos ? `${m.novos.toLocaleString('pt-BR')} ${m.novos === 1 ? 'e-mail novo' : 'e-mails novos'}` : 'Nenhum e-mail novo');
  $('email-texto').className = m.ligado && m.novos ? 'destaque' : '';
  $('mensagens').replaceChildren(...(m.mensagens || []).map(x => { const li = el('li'); li.append(el('span', '', x.assunto || 'Sem assunto'), el('span', 'nota', [x.de, x.quando].filter(Boolean).join(' · '))); return li; }));
}

function pintar({ leitura, ...e }) {
  const p = e.progresso; pintarLeitura(leitura, !!p, e.email.ligado);
  const novo = JSON.stringify(e); if (novo === ultimo) return; ultimo = novo;
  $('vazio').hidden = !!p; for (const id of ['topo', 'caminho', 'email']) $(id).hidden = !p;
  $('ler').textContent = p ? 'Atualizar' : 'Ler o meu progresso';
  $('quando').textContent = p ? `Lido em ${new Date(e.em).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' })}` : '';
  $('ler').className = p ? 'leve' : '';
  $('curso').hidden = !p || (p.comPlano && !trocando) || !e.planos.length; $('trocar').hidden = !p?.comPlano || trocando;
  $('plano').replaceChildren(...[...e.planos, { id: 'nenhum', nome: 'Outro curso (ainda não está aqui)' }].map(x => { const o = el('option', '', x.nome); o.value = x.id; return o; }));
  pintarEmail(e.email);
  if (!p) { $('agora').hidden = true; return; }
  $('programa').textContent = p.nome;
  $('numero').replaceChildren(el('strong', '', p.concluidos.toLocaleString('pt-BR')), ` de ${cred(p.total)}`);
  $('barra').max = p.total; $('barra').value = p.concluidos; $('barra').setAttribute('aria-label', 'Créditos concluídos do curso');
  const fase = p.fases.findIndex(f => f.estado === 'agora'), falta = p.total - p.concluidos;
  $('resta').textContent = [falta > 0 ? `Faltam ${cred(falta)}` : 'Você concluiu todos os créditos', fase >= 0 && `fase ${fase + 1} de ${p.fases.length}`].filter(Boolean).join(' · ');
  $('portal').hidden = p.portal === null;
  $('portal').textContent = p.portal === null ? '' : `O portal mostra ${p.portal.mostra} créditos nesta fase, mas são ${p.portal.certo}: ele soma duas vezes a matéria que você refez.`;
  const a = $('agora'); a.replaceChildren(el('h2', '', e.agora.length ? 'Agora' : 'Próximo passo'));
  if (e.agora.length) a.append(...e.agora.map(materiaDeAgora), botaoAbrir('canvas', 'Abrir as aulas'));
  else if (e.proxima) {
    a.append(el('strong', 'destaque', e.proxima.nome), el('p', 'nota', [e.proxima.codigo, cred(e.proxima.creditos)].filter(Boolean).join(' · ')));
    a.append(el('p', '', `${e.canvasEm ? 'Você não tem matéria em andamento. ' : ''}Para continuar, faça a matrícula no portal.`), botaoAbrir('portal', 'Abrir o portal'));
  }
  a.hidden = !e.agora.length && !e.proxima;
  let marcou = e.agora.length > 0;
  const abertas = new Set([...document.querySelectorAll('#fases details[open]')].map(d => d.dataset.nome)), primeira = !$('fases').children.length;
  $('fases').replaceChildren(...p.fases.map(f => {
    const li = el('li', f.estado), cab = el('div', 'fase');
    cab.append(el('strong', '', f.nome), el('span', 'situacao', f.estado === 'feita' ? 'Concluída' : f.estado === 'agora' ? 'Você está aqui' : ''));
    if (f.total) cab.append(el('span', 'nota', `${f.concluidos.toLocaleString('pt-BR')} de ${cred(f.total)}`));
    if (!f.materias.length) { li.append(cab); return li; }
    const d = el('details'), s = el('summary'); s.append(cab); d.dataset.nome = f.nome; d.open = primeira ? f.estado === 'agora' : abertas.has(f.nome);
    const ul = el('ul'); ul.append(...f.materias.map(x => { const prox = !marcou && x.estado === 'falta'; if (prox) marcou = true; return etapa(x, prox); }));
    d.append(s, ul); li.append(d); return li;
  }));
}

let relogio;
async function carregar() {
  clearTimeout(relogio); let lendo = false;
  try {
    const r = await fetch('/api/estado'), e = await r.json(); if (!r.ok) throw new Error(e.erro);
    lendo = e.leitura.fase !== 'parada'; pintar(e);
  } catch (e) { $('erro').hidden = false; $('erro').textContent = `Não deu para falar com o módulo: ${e.message}`; }
  if (!document.hidden) relogio = setTimeout(carregar, lendo ? 1000 : 5000);
}

$('ler').addEventListener('click', () => agir($('ler'), '/api/ler'));
$('email-ligado').addEventListener('change', ev => { ultimo = ''; agir(ev.target, '/api/email', { ligado: ev.target.checked }); });
$('email').append(botaoAbrir('email', 'Abrir o e-mail'));
$('parar').addEventListener('click', () => agir($('parar'), '/api/parar'));
$('curso').addEventListener('submit', ev => { ev.preventDefault(); trocando = false; ultimo = ''; agir(ev.submitter || $('plano'), '/api/plano', { id: $('plano').value }); });
$('trocar').addEventListener('click', async () => { trocando = true; ultimo = ''; await carregar(); $('plano').focus(); });
document.addEventListener('visibilitychange', () => { if (!document.hidden) carregar(); });
carregar();
