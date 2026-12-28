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

let ultimo = '';
function pintar(e) {
  const novo = JSON.stringify(e); if (novo === ultimo) return; ultimo = novo;
  const p = e.progresso; $('vazio').hidden = !!p; $('cheio').hidden = !p;
  $('atualizar').textContent = p ? 'Atualizar' : 'Ler o meu progresso';
  $('quando').textContent = p ? `Lido em ${new Date(e.em).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' })}` : '';
  if (!p) return;
  $('programa').textContent = p.nome;
  $('numero').replaceChildren(el('strong', '', p.concluidos.toLocaleString('pt-BR')), ` de ${cred(p.total)}`);
  $('barra').max = p.total; $('barra').value = p.concluidos; $('barra').setAttribute('aria-label', 'Créditos concluídos do curso');
  $('portal').hidden = p.portal === null;
  $('portal').textContent = p.portal === null ? '' : `O portal mostra ${p.portal.mostra} créditos nesta fase, mas são ${p.portal.certo}: ele soma duas vezes a matéria que você refez.`;
  const a = $('agora'); a.replaceChildren(el('h2', '', e.agora.length ? 'Agora' : 'Próximo passo'));
  if (e.agora.length) a.append(...e.agora.map(materiaDeAgora));
  else if (e.proxima) a.append(el('p', '', `${e.canvasEm ? 'Você não tem matéria em andamento. ' : ''}A próxima é ${e.proxima.nome}${e.proxima.codigo ? ` (${e.proxima.codigo})` : ''}. A matrícula é no portal da BYU-Pathway.`));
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

async function carregar() {
  try {
    const r = await fetch('/api/estado'), e = await r.json(); if (!r.ok) throw new Error(e.erro);
    $('erro').hidden = true; pintar(e);
  } catch (e) { $('erro').hidden = false; $('erro').textContent = `Não deu para ler o progresso: ${e.message}`; }
}

// O app só preenche a caixa do chat; quem envia é a pessoa.
$('atualizar').addEventListener('click', () => window.open(`/__meu-bot/acao?acao=chat&texto=${encodeURIComponent('Atualize o meu progresso da BYU-Pathway pelo Navegador, seguindo ~/.local/share/meu-bot/modulos/byupathway/app/AGENTE.md, e me diga o que falta e qual é o próximo passo.')}`));
document.addEventListener('visibilitychange', () => { if (!document.hidden) carregar(); });
setInterval(() => { if (!document.hidden) carregar(); }, 5000);
carregar();
