const $ = id => document.getElementById(id);
const el = (tag, classe, texto) => { const e = document.createElement(tag); if (classe) e.className = classe; if (texto) e.textContent = texto; return e; };
const cred = n => `${n.toLocaleString('pt-BR')} ${n === 1 ? 'crédito' : 'créditos'}`;
const dia = iso => new Date(iso).toLocaleString('pt-BR', { weekday: 'short', day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });
const SITUACAO = { feita: 'Concluída', agora: 'Em andamento', matriculada: 'Matrícula feita', falta: '' };

/** "mar–abr de 2027": o bloco n fica nos meses 2n-1 e 2n. */
const MESES = ['jan–fev', 'mar–abr', 'mai–jun', 'jul–ago', 'set–out', 'nov–dez'], meses = b => `${MESES[b.numero - 1]} de ${b.ano}`;
const diaCerto = d => new Date(d).toLocaleDateString('pt-BR', { timeZone: 'UTC' });
function etapa(e, proxima, m, aberta) {
  if (m) return etapaMatriculada(e, m, aberta);
  const li = el('li', e.estado), t = el('div', 'etapa');
  t.append(el('strong', '', e.nome));
  const parte = e.estado !== 'feita' && e.concluidos > 0 ? `${e.concluidos} de ${cred(e.creditos)}` : cred(e.creditos);
  t.append(el('span', 'nota', [e.codigo, parte, e.nota && `nota ${e.nota}`, e.quando && meses(e.quando)].filter(Boolean).join(' · ')));
  li.append(t, el('span', 'situacao', proxima ? 'Próxima' : SITUACAO[e.estado]));
  if (proxima) li.classList.add('proxima');
  return li;
}

/** A matéria matriculada abre e mostra quando começa, a turma e o que vem depois. */
function etapaMatriculada(e, m, aberta) {
  const li = el('li', e.estado), d = el('details', 'detalhe'), s = el('summary'), t = el('div', 'etapa'), dl = el('dl'), l = el('div', 'linha');
  t.append(el('strong', '', e.nome), el('span', 'nota', `${e.codigo} · ${cred(e.creditos)}`)); s.append(t, el('span', 'situacao', SITUACAO.matriculada));
  for (const [nome, valor] of [['Começa', m.inicio && diaCerto(m.inicio)], ['Termina', m.fim && diaCerto(m.fim)], ['Bloco', `${m.bloco.numero} de ${m.bloco.ano}`], ['Turma', m.turma], ['Quem ensina a matéria', m.instrutor], ['Horário', m.horario], ['Matrícula aberta até', m.mudarAte && diaCerto(m.mudarAte)]]) if (valor) dl.append(el('dt', 'nota', nome), el('dd', '', valor));
  l.append(botaoAbrir('matricula', 'Ver no portal'));
  d.append(s, dl, el('p', '', `${m.inicio ? `A partir de ${diaCerto(m.inicio)}` : 'Quando o bloco começar'}, as atividades e os prazos aparecem aqui. O pagamento também é depois do início.`), l);
  d.dataset.nome = e.codigo; d.open = aberta; li.classList.add('abre'); li.append(d); return li;
}

const segunda = iso => { const d = new Date(iso); d.setDate(d.getDate() - (d.getDay() + 6) % 7); return d.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' }); };
function materiaDeAgora(c, abertas) {
  const d = el('div', 'materia'); d.append(el('strong', '', c.nome));
  d.append(el('p', 'nota', [`${c.feitas} de ${c.atividades} atividades`, c.nota !== null && `nota ${c.nota.toLocaleString('pt-BR')}%`, `termina ${new Date(c.fim).toLocaleDateString('pt-BR', { timeZone: 'UTC' })}`].filter(Boolean).join(' · ')));
  if (c.atividades) { const b = el('progress'); b.max = c.atividades; b.value = c.feitas; b.setAttribute('aria-label', `Atividades feitas em ${c.nome}`); d.append(b); }
  // As semanas são as do Canvas, na ordem do primeiro prazo; tarefa fora delas entra pela semana do calendário.
  const semanas = new Map(); for (const t of c.tarefas) { const s = t.semana || `Semana de ${segunda(t.prazo)}`; semanas.set(s, [...(semanas.get(s) || []), t]); }
  let primeira = true;
  for (const [nome, ts] of semanas) {
    const s = el('details', 'semana'), cab = el('summary'), ul = el('ul'); s.dataset.semana = `${c.codigo} ${nome}`; s.open = abertas.size ? abertas.has(s.dataset.semana) : primeira; primeira = false;
    cab.append(el('strong', '', nome), el('span', 'nota', ts.length === 1 ? '1 tarefa' : `${ts.length} tarefas`));
    for (const t of ts) { const li = el('li', t.atrasada ? 'atrasada' : ''); li.append(el('span', '', t.nome), el('span', 'nota', t.atrasada ? `Atrasada: ${dia(t.prazo)}` : dia(t.prazo))); ul.append(li); }
    s.append(cab, ul); d.append(s);
  }
  if (c.id) { const l = el('div', 'linha'), novos = (c.avisos || []).filter(a => !a.lido).length; l.append(botaoAbrir(`avisos:${c.id}`, novos ? `Avisos (${novos})` : 'Avisos'), botaoAbrir(`programa:${c.id}`, 'Programa'), botaoAbrir(`tarefas:${c.id}`, 'Tarefas')); d.append(l); }
  return d;
}

const nomeDoBloco = b => `bloco ${b.numero} de ${b.ano}`;
function matricula(m, fechados) {
  const d = el('div', 'materia'); d.append(el('strong', 'destaque', m.nome));
  d.append(el('p', 'nota', [m.codigo, cred(m.creditos), nomeDoBloco(m.bloco), m.inicio && (m.fim ? `de ${diaCerto(m.inicio)} a ${diaCerto(m.fim)}` : `começa ${diaCerto(m.inicio)}`)].filter(Boolean).join(' · ')));
  if (m.repetida) d.append(el('p', 'erro', 'Você já concluiu esta matéria.'));
  else if (m.abre && Date.parse(m.abre) > Date.now()) d.append(el('p', '', `O Canvas ainda não abriu. Costuma abrir ${new Date(m.abre).toLocaleString('pt-BR', { weekday: 'long', day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })}.`));
  else if (fechados) d.append(el('p', '', 'Na última leitura, o Canvas ainda não tinha aberto.'));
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

// Os horários aparecem no relógio de quem lê: quem mora em outro fuso vê a hora certa daí.
const hora = iso => new Date(iso).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }), horas = e => `das ${hora(e.inicio)} às ${hora(e.fim)}`;
const quandoE = e => { const d = new Date(e.inicio), hoje = new Date(), am = new Date(); am.setDate(am.getDate() + 1); return d.toDateString() === hoje.toDateString() ? 'hoje' : d.toDateString() === am.toDateString() ? 'amanhã' : d.toLocaleDateString('pt-BR', { weekday: 'long', day: '2-digit', month: '2-digit' }); };
function pintarReuniao(e) {
  const r = e.encontro, cabe = !!e.progresso && (!!r || (e.reuniao && (e.agora.length > 0 || e.matriculas.some(m => !m.repetida))));
  $('reuniao').hidden = !cabe; $('encontro').hidden = !r || colando; $('colar').hidden = !!r && !colando; $('desistir').hidden = !r;
  if (!r) return;
  const q = quandoE(r), l = el('div', 'linha'), troca = el('button', 'leve', 'Trocar'), tira = el('button', 'leve', 'Remover'); troca.type = tira.type = 'button';
  troca.addEventListener('click', async () => { colando = true; ultimo = ''; await carregar(); $('cartao').focus(); });
  tira.addEventListener('click', () => { ultimo = ''; agir(tira, '/api/encontro', { apagar: true }); });
  l.append(r.temLink ? botaoAbrir('encontro', 'Entrar na reunião') : botaoAbrir('reunioes', 'Abrir no portal'), troca, tira);
  $('encontro').replaceChildren(el('strong', 'destaque', `${q[0].toUpperCase()}${q.slice(1)}, ${horas(r)}`), el('p', 'nota', ['Toda semana, até o fim do bloco', r.com && `reunião com ${r.com}`].filter(Boolean).join(' · ')), l);
}

const dinheiro = (v, moeda) => `${moeda} ${v.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`.trim();
function pintarConta(c) {
  $('pagamento').hidden = !c; if (!c) return;
  const titulo = c.saldo > 0 ? `Hoje você deve ${dinheiro(c.saldo, c.moeda)}` : c.saldo < 0 ? `Você tem ${dinheiro(-c.saldo, c.moeda)} de crédito` : 'Hoje você não deve nada';
  const l = el('div', 'linha'), ps = [];
  if (c.pendente > 0) ps.push(`${c.saldo > 0 ? 'Mais' : 'Vêm aí'} ${dinheiro(c.pendente, c.moeda)}${c.desconto > 0 ? `, já com o seu desconto de ${dinheiro(c.desconto, c.moeda)}` : ''}. A cobrança costuma ser lançada quando o bloco começa.`);
  ps.push(`Saldo do portal em ${new Date(c.em).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' })}.`);
  l.append(botaoAbrir('conta', 'Ver a conta no portal'), botaoAbrir('desconto', 'Pedir ou renovar o desconto'));
  $('conta').replaceChildren(el('strong', 'destaque', titulo), ...ps.map((t, i) => el('p', i === ps.length - 1 ? 'nota' : '', t)), l);
}

const quandoFoi = dias => (dias === 0 ? 'hoje' : dias === 1 ? 'ontem' : `há ${dias} dias`);
/** Cada ação vira título, explicação e botões. Os textos vêm todos daqui; do servidor vêm só os fatos. */
const ACOES = {
  repetida: a => ({ titulo: 'Corrija a sua matrícula', classe: 'erro', texto: `Você já concluiu ${a.nome} (${a.codigo})${a.nota ? ` com nota ${a.nota}` : ''}. Repetir não soma créditos. Se não foi de propósito, cancele no portal até o 8º dia do bloco: não há cobrança nem nota.${a.certa ? ` A próxima do seu caminho é ${a.certa.nome} (${a.certa.codigo}).` : ''}`, botoes: [['matricula', 'Corrigir a matrícula']] }),
  entrar: a => ({ titulo: 'Entre na sua conta para atualizar', texto: `${a.onde.length > 1 ? 'O portal e o Canvas pediram' : a.onde[0] === 'canvas' ? 'O Canvas pediu' : 'O portal pediu'} a sua senha. Clique em Atualizar e entre pelo Navegador.`, botoes: [['/api/ler', 'Atualizar']] }),
  abriu: a => ({ titulo: a.curso ? `O Canvas de ${a.nome} abriu` : `O Canvas de ${a.nome} já deve ter aberto`, texto: 'Leia o primeiro aviso e o programa da disciplina antes de as aulas começarem.', botoes: [...(a.curso ? [[`avisos:${a.curso}`, 'Avisos'], [`programa:${a.curso}`, 'Programa']] : [['canvas', 'Abrir o Canvas']]), ['/api/vi', 'Já vi', { chave: a.chave }]] }),
  aviso: a => ({ titulo: 'Aviso novo da sua instrutora ou instrutor', texto: `${a.titulo || a.nome}${a.outros ? ` · e mais ${a.outros}` : ''}`, botoes: a.curso ? [[`avisos:${a.curso}`, 'Ler os avisos']] : [['canvas', 'Abrir o Canvas']] }),
  tarefa: a => ({ titulo: a.nome, classe: a.atrasada ? 'erro' : '', texto: `${a.atrasada ? 'Atrasada' : 'Vence'}: ${dia(a.prazo)}${a.outras ? ` · e mais ${a.outras} por perto` : ''}`, botoes: [['canvas', 'Abrir as aulas']] }),
  respondeu: a => ({ titulo: a.para ? `Leia a resposta de ${a.para}` : 'Leia a resposta que chegou', texto: a.assunto || 'Alguém respondeu a um e-mail seu.', botoes: [['email', 'Abrir o e-mail']] }),
  reuniao: () => ({ titulo: 'Escolha a sua reunião acadêmica', texto: 'Ela é obrigatória no PathwayConnect. Depois de escolher, cole em Sua reunião para ter o lembrete.', botoes: [['reunioes', 'Escolher a reunião'], ['/api/reuniao', 'Já escolhi']] }),
  matricula: a => ({ titulo: `Faça a matrícula em ${a.nome}`, texto: `No portal, escolha ${a.codigo || 'esta matéria'} (${cred(a.creditos)}): a lista também mostra as que você já concluiu.`, botoes: [['matricula', 'Fazer a matrícula']] }),
  pagar: a => ({ titulo: a.valor ? `Pague ${dinheiro(a.valor, a.moeda)} à faculdade` : 'Confira o pagamento da matrícula', texto: a.valor ? 'É o saldo da sua conta no portal. O pagamento é feito lá.' : 'O bloco começou, e a cobrança costuma sair agora. Veja o valor e pague no portal.', botoes: [['conta', 'Abrir o pagamento'], ['/api/paguei', 'Já paguei']] }),
  encontro: a => ({ titulo: a.agora ? 'A sua reunião está acontecendo' : `Reunião ${quandoE(a)}`, texto: [horas(a), a.com && `com ${a.com}`].filter(Boolean).join(' · '), botoes: a.temLink ? [['encontro', 'Entrar na reunião']] : [['reunioes', 'Abrir no portal']] }),
  esperando: a => ({ titulo: a.para ? `Esperando a resposta de ${a.para}` : 'Esperando uma resposta', texto: [a.assunto, `você escreveu ${quandoFoi(a.dias)}`].filter(Boolean).join(' · ') + (a.demora ? '. Já faz uma semana: vale escrever de novo.' : ''), botoes: [['enviados', 'Ver os enviados'], ['/api/dispensar', 'Não espero resposta', { codigo: a.codigo }]] }),
  emdia: ({ proximo: p }) => ({ titulo: 'Tudo em dia', texto: !p ? 'Nada pendente por aqui.' : p.prazo ? `O próximo prazo é ${p.nome}: ${dia(p.prazo)}.` : `${p.nome} começa ${p.inicio ? `em ${new Date(p.inicio).toLocaleDateString('pt-BR', { timeZone: 'UTC' })}` : `no ${nomeDoBloco(p.bloco)}`}.`, botoes: [] }),
};
function acao(a) {
  const { titulo, classe, texto, botoes } = ACOES[a.tipo](a), d = el('div', 'acao'), l = el('div', 'linha');
  d.append(el('strong', 'destaque', titulo), el('p', classe || '', texto));
  for (const [alvo, nome, dados] of botoes) {
    if (!alvo.startsWith('/')) { l.append(botaoAbrir(alvo, nome)); continue; }
    const b = el('button', 'leve', nome); b.type = 'button'; b.addEventListener('click', () => agir(b, alvo, dados)); l.append(b);
  }
  if (botoes.length) d.append(l);
  return d;
}
function pintarAcoes([primeira, ...outras]) {
  $('fazer').replaceChildren(el('h2', '', 'O que fazer agora'), acao(primeira), ...(outras.length ? [el('h2', 'depois', 'Depois'), ...outras.map(acao)] : []));
}

let ultimo = '', falha = '', trocando = false, colando = false;
const PASSOS = [['portal', 'Ler os créditos e a conta no portal'], ['canvas', 'Ler as matérias e os prazos no Canvas']], PASSO_EMAIL = ['email', 'Ver os e-mails novos e as respostas'];
function pintarLeitura(l, temProgresso, comEmail) {
  const passos = comEmail ? [...PASSOS, PASSO_EMAIL] : PASSOS;
  const lendo = l.fase !== 'parada' && !l.sozinho, erro = falha || l.erro || '';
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
  const novo = JSON.stringify(e) + new Date().toDateString(); if (novo === ultimo) return; ultimo = novo;
  $('vazio').hidden = !!p; for (const id of ['topo', 'fazer', 'caminho', 'email']) $(id).hidden = !p;
  $('ler').textContent = p ? 'Atualizar' : 'Ler o meu progresso';
  $('quando').textContent = p ? `Lido em ${new Date(e.em).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' })}${!e.auto && Date.now() - Date.parse(e.em) > 864e5 ? '. Atualize para ver o que mudou.' : ''}` : '';
  $('ler').className = p ? 'leve' : ''; $('sozinho').hidden = !p; $('auto').checked = e.auto;
  $('curso').hidden = !p || (p.comPlano && !trocando) || !e.planos.length; $('trocar').hidden = !p?.comPlano || trocando;
  $('plano').replaceChildren(...[...e.planos, { id: 'nenhum', nome: 'Outro curso (ainda não está aqui)' }].map(x => { const o = el('option', '', x.nome); o.value = x.id; return o; }));
  pintarEmail(e.email); pintarReuniao(e); pintarConta(p && e.conta);
  if (!p) { $('agora').hidden = true; return; }
  $('programa').textContent = p.nome;
  $('numero').replaceChildren(el('strong', '', p.concluidos.toLocaleString('pt-BR')), ` de ${cred(p.total)}`);
  $('barra').max = p.total; $('barra').value = p.concluidos; $('barra').setAttribute('aria-label', 'Créditos concluídos do curso');
  const fase = p.fases.findIndex(f => f.estado === 'agora'), falta = p.total - p.concluidos;
  $('resta').textContent = [falta > 0 ? `Faltam ${cred(falta)}` : 'Você concluiu todos os créditos', fase >= 0 && `fase ${fase + 1} de ${p.fases.length}`].filter(Boolean).join(' · ');
  $('portal').hidden = p.portal === null;
  $('portal').textContent = p.portal === null ? '' : `O portal mostra ${p.portal.mostra} créditos nesta fase, mas são ${p.portal.certo}: ele soma duas vezes a matéria que você refez.`;
  const v = p.previsao; $('previsao').hidden = !v;
  if (v) {
    $('previsao-fim').textContent = `Previsão de terminar o curso: ${meses(v.fim)}`;
    $('ritmo').replaceChildren(...v.ritmos.map(n => { const o = el('option', '', `Até ${n} créditos`); o.value = n; return o; })); $('ritmo').value = v.ritmo; $('adiantar').checked = v.adiantar;
  }
  pintarAcoes(e.acoes);
  const a = $('agora'), depois = e.agora.length > 0, semanas = new Set([...a.querySelectorAll('details[open]')].map(d => d.dataset.semana)); a.replaceChildren();
  if (depois) a.append(el('h2', '', 'Em andamento'), ...e.agora.map(c => materiaDeAgora(c, semanas)), botaoAbrir('canvas', 'Abrir as aulas'));
  if (e.matriculas.length) {
    a.append(el('h2', depois ? 'depois' : '', 'Sua matrícula'), ...e.matriculas.map(m => matricula(m, e.fechados)));
    if (!e.conta && e.matriculas.some(m => !m.repetida)) a.append(el('p', '', 'O pagamento é depois que o bloco começa.'));
  }
  a.hidden = !a.children.length;
  let marcou = e.agora.length > 0 || e.matriculas.some(m => !m.repetida);
  const abertas = new Set([...document.querySelectorAll('#fases details[open]')].map(d => d.dataset.nome)), primeira = !$('fases').children.length;
  $('fases').replaceChildren(...p.fases.map(f => {
    const li = el('li', f.estado), cab = el('div', 'fase');
    cab.append(el('strong', '', f.nome), el('span', 'situacao', f.estado === 'feita' ? 'Concluída' : f.estado === 'agora' ? 'Você está aqui' : ''));
    if (f.total) cab.append(el('span', 'nota', `${f.concluidos.toLocaleString('pt-BR')} de ${cred(f.total)}${f.quando ? ` · até ${meses(f.quando)}` : ''}`));
    if (!f.materias.length) { li.append(cab); return li; }
    const d = el('details'), s = el('summary'); s.append(cab); d.dataset.nome = f.nome; d.open = primeira ? f.estado === 'agora' : abertas.has(f.nome);
    const ul = el('ul'); ul.append(...f.materias.map(x => { const prox = !marcou && x.estado === 'falta'; if (prox) marcou = true; return etapa(x, prox, x.estado === 'matriculada' && e.matriculas.find(m => m.codigo === x.codigo), abertas.has(x.codigo)); }));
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
$('auto').addEventListener('change', ev => { ultimo = ''; agir(ev.target, '/api/auto', { ligado: ev.target.checked }); });
$('email').append(botaoAbrir('email', 'Abrir o e-mail'));
$('parar').addEventListener('click', () => agir($('parar'), '/api/parar'));
$('curso').addEventListener('submit', ev => { ev.preventDefault(); trocando = false; ultimo = ''; agir(ev.submitter || $('plano'), '/api/plano', { id: $('plano').value }); });
$('colar').addEventListener('submit', async ev => {
  ev.preventDefault(); ultimo = ''; await agir(ev.submitter || $('cartao'), '/api/encontro', { texto: $('cartao').value });
  if (!falha) { $('cartao').value = ''; colando = false; ultimo = ''; await carregar(); } else $('erro').scrollIntoView({ block: 'center' });
});
$('desistir').addEventListener('click', () => { colando = false; ultimo = ''; carregar(); });
$('adiantar').addEventListener('change', ev => { ultimo = ''; agir(ev.target, '/api/adiantar', { sim: ev.target.checked }); });
$('ritmo').addEventListener('change', ev => { ultimo = ''; agir(ev.target, '/api/ritmo', { creditos: Number(ev.target.value) }); });
$('trocar').addEventListener('click', async () => { trocando = true; ultimo = ''; await carregar(); $('plano').focus(); });
document.addEventListener('visibilitychange', () => { if (!document.hidden) carregar(); });
carregar();
