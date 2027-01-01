// O que o módulo guarda, fora da pasta dele: só o progresso lido no Navegador. Nunca senha da conta, cookie, nome ou ID do estudante.
// A reunião é a pessoa quem cola: o link dela fica só neste arquivo e não vai ao chat.
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import crypto from 'node:crypto'; import { fileURLToPath } from 'node:url';

import { abertura } from './agenda.mjs'; import { entender, proximo } from './encontro.mjs'; import { DEMORA, DIA, codigoDe, cruzar } from './espera.mjs'; import { RITMO, RITMOS, prever, ultimoBloco } from './previsao.mjs';

const PASTA = process.env.BYUPATHWAY_DIR || path.join(os.homedir(), '.local/share/meu-bot-byupathway');
const ARQ = path.join(PASTA, 'estado.json');

const texto = (x, max = 160) => (typeof x === 'string' ? x.replace(/\s+/g, ' ').trim().slice(0, max) : '');
const numero = x => (Number.isFinite(x) && x >= 0 ? x : 0);
const nulo = x => (Number.isFinite(x) ? x : null);
const data = x => (typeof x === 'string' && !Number.isNaN(Date.parse(x)) ? x : null);
const lista = (x, f, max = 60) => (Array.isArray(x) ? x.slice(0, max).map(f) : []);

export function ler() {
  try { return JSON.parse(fs.readFileSync(ARQ, 'utf8')); }
  catch (e) { if (e.code === 'ENOENT') return {}; throw new Error('Não deu para ler os dados do módulo.'); }
}

function gravar(estado) {
  fs.mkdirSync(PASTA, { recursive: true, mode: 0o700 });
  fs.writeFileSync(`${ARQ}.novo`, JSON.stringify(estado, null, 2), { mode: 0o600 });
  fs.renameSync(`${ARQ}.novo`, ARQ);
}

const materia = m => ({ codigo: texto(m?.codigo, 20), nome: texto(m?.nome), creditos: numero(m?.creditos), ganhos: numero(m?.ganhos), nota: texto(m?.nota, 12), periodo: texto(m?.periodo, 12) });
const dataSimples = x => (/^\d{4}-\d{2}-\d{2}$/.test(x) ? data(x) : null);
const LIMPAR = {
  portal: d => {
    const p = { programa: texto(d.programa), total: numero(d.total), concluidosNoPortal: numero(d.concluidosNoPortal), grupos: lista(d.grupos, g => ({ nome: texto(g?.nome), necessarios: numero(g?.necessarios), concluidos: numero(g?.concluidos) })), materias: lista(d.materias, materia), eletivas: lista(d.eletivas, materia), turmas: lista(d.turmas, t => ({ codigo: texto(t?.codigo, 20), turma: texto(t?.turma, 12), horario: texto(t?.horario, 80), instrutor: texto(t?.instrutor, 80), periodo: texto(t?.periodo, 12), inicio: dataSimples(t?.inicio), fim: dataSimples(t?.fim), mudarAte: dataSimples(t?.mudarAte) }), 20) };
    if (!p.programa || !p.total) throw new Error('A leitura do portal veio vazia. Abra a Auditoria de Progresso Acadêmico e tente de novo.');
    return p;
  },
  conta: d => {
    if (![d.saldo, d.pendente].every(Number.isFinite)) throw new Error('A leitura da conta veio vazia.');
    return { moeda: texto(d.moeda, 6), saldo: d.saldo, pendente: numero(d.pendente), desconto: numero(d.desconto) };
  },
  canvas: d => ({ fechados: Math.floor(numero(d.fechados)), cursos: lista(d.cursos, c => ({ id: Number.isSafeInteger(c?.id) && c.id > 0 ? c.id : null, nome: texto(c?.nome), codigo: texto(c?.codigo, 20), inicio: data(c?.inicio), fim: data(c?.fim), feitas: numero(c?.feitas), atividades: numero(c?.atividades), nota: nulo(c?.nota), conceito: texto(c?.conceito, 12), avisos: Array.isArray(c?.avisos) ? lista(c.avisos, a => ({ titulo: texto(a?.titulo, 120), em: data(a?.em), lido: a?.lido === true }), 30) : null, tarefas: lista(c?.tarefas, t => ({ nome: texto(t?.nome), prazo: data(t?.prazo), semana: texto(t?.semana, 80) }), 200).filter(t => t.prazo) })) }),
};

/** Guarda uma leitura do Navegador. Aceita o texto puro da coleta ou o que a ferramenta devolve ({"resultado": "…"}). */
export function guardar(bruto) {
  let d = bruto;
  for (let i = 0; i < 3; i++) {
    if (typeof d === 'string') { try { d = JSON.parse(d); } catch { throw new Error('A leitura não é um JSON válido.'); } }
    if (d && typeof d === 'object' && 'resultado' in d) d = d.resultado;
  }
  if (!d || typeof d !== 'object') throw new Error('A leitura veio vazia.');
  if (d.erro) throw new Error(texto(d.erro, 300));
  if (!Object.hasOwn(LIMPAR, d.tipo)) throw new Error('A leitura precisa vir de coletar/portal.js, coletar/conta.js ou coletar/canvas.js.');
  const antes = ler(), estado = { ...antes, [d.tipo]: { ...LIMPAR[d.tipo](d), em: new Date().toISOString() }, entrar: (antes.entrar || []).filter(x => x !== d.tipo) };
  gravar(estado);
  return d.tipo;
}

const PLANOS = fileURLToPath(new URL('./planos/', import.meta.url));
export const planos = () => fs.readdirSync(PLANOS).filter(f => f.endsWith('.json')).map(f => f.slice(0, -5));
const nomeDoPlano = id => JSON.parse(fs.readFileSync(path.join(PLANOS, `${id}.json`), 'utf8')).nome;
const lerPlano = id => (planos().includes(id) ? JSON.parse(fs.readFileSync(path.join(PLANOS, `${id}.json`), 'utf8')) : null);

/** O curso que vem depois do PathwayConnect: a pessoa diz qual é (o portal só mostra o programa de agora). */
export function escolherPlano(id) {
  if (id !== 'nenhum' && !planos().includes(id)) throw new Error(`use um destes: ${[...planos(), 'nenhum'].join(', ')}`);
  gravar({ ...ler(), plano: id === 'nenhum' ? null : id });
}

/** Quantos créditos por bloco a pessoa pretende fazer, e se quer adiantar matérias da fase seguinte: só muda a previsão. */
export function escolherAdiantar(sim) {
  if (typeof sim !== 'boolean') throw new Error('Escolha adiantar ou não.');
  gravar({ ...ler(), adiantar: sim });
}
export function escolherRitmo(creditos) {
  if (!RITMOS.includes(creditos)) throw new Error(`Escolha ${RITMOS.join(', ')} créditos por bloco.`);
  gravar({ ...ler(), ritmo: creditos });
}

/** Ver os e-mails novos é escolha da pessoa e vem desligado. Aqui fica só a escolha: as mensagens nunca vão para o disco. */
export function escolherEmail(ligado) {
  if (typeof ligado !== 'boolean') throw new Error('Escolha ligar ou desligar.');
  const { espera, ...resto } = ler();
  gravar({ ...resto, email: ligado, ...(ligado && espera ? { espera } : {}) }); // desligar apaga o que foi anotado das conversas
}

/** Anota de quem falta resposta. No disco vão só o código embaralhado, a data e o estado; devolve os nomes, para a memória. */
export function guardarEspera({ enviados, caixa }) {
  const estado = ler(), sal = estado.espera?.sal || crypto.randomBytes(16).toString('hex');
  const limpar = (l, f) => lista(l, x => ({ codigo: codigoDe(texto(x?.conversa, 400), sal), em: data(x?.em), ...f(x) })).filter(x => x.em);
  const env = enviados ? limpar(enviados, x => ({ para: texto(x?.para, 80), assunto: texto(x?.assunto) })) : null;
  const itens = cruzar({ guardados: estado.espera?.itens, enviados: env, caixa: limpar(caixa, x => ({ nova: x?.nova === true })) });
  gravar({ ...estado, espera: { sal, itens } });
  return new Map((env || []).map(x => [x.codigo, { para: x.para, assunto: x.assunto }]));
}
/** "Não espero resposta": some até a pessoa escrever de novo nessa conversa. */
export function dispensar(codigo) {
  const estado = ler(), itens = estado.espera?.itens || [];
  if (!itens.some(x => x.codigo === codigo)) throw new Error('Essa conversa não está mais na lista.');
  gravar({ ...estado, espera: { ...estado.espera, itens: itens.map(x => (x.codigo === codigo ? { ...x, estado: 'dispensada' } : x)) } });
}
/** "Já escolhi a reunião" vale para os blocos em que há matrícula agora. */
export function escolheuReuniao() {
  const estado = ler(), blocos = resumo(estado).matriculas?.map(m => nomeBloco(m.bloco)) || [];
  if (!blocos.length) throw new Error('Não há matrícula para o próximo bloco.');
  gravar({ ...estado, reuniao: blocos });
}
/** O lembrete da reunião, colado do portal. Vale até o fim do bloco: no seguinte, a reunião é outra. */
export function guardarReuniao(texto) {
  const estado = ler(), e = entender(texto), r = resumo(estado), m = r.matriculas?.find(x => !x.repetida), a = r.agora?.[0];
  if (!m && !a) throw new Error('Não há matéria em andamento nem matrícula. Clique em Atualizar e tente de novo.');
  const dia = x => (x ? x.slice(0, 10) : null);
  const vale = a ? { de: null, ate: dia(a.fim) } : { de: dia(m.inicio), ate: dia(m.fim) || new Date(Date.UTC(m.bloco.ano, 2 * m.bloco.numero, 0)).toISOString().slice(0, 10) };
  gravar({ ...estado, encontro: { ...e, ...vale }, ...(a ? {} : { reuniao: [nomeBloco(m.bloco)] }) });
}
/** "Já paguei": o lembrete some até a próxima leitura da conta, que diz se o portal já recebeu. */
export function jaPaguei() { gravar({ ...ler(), pagoEm: new Date().toISOString() }); }
/** "Já vi": a tarefa de olhar o Canvas da matéria que abriu some. */
export function jaVi(chave) {
  const estado = ler(), vistos = estado.vistos || [];
  if (!proximasAcoes(resumo(estado), estado).some(a => a.tipo === 'abriu' && a.chave === chave)) throw new Error('Essa tarefa não está mais na lista.');
  gravar({ ...estado, vistos: [...vistos, chave].slice(-20) });
}
/** Atualizar sozinho é escolha da pessoa e vem desligado. */
export function escolherAuto(ligado) {
  if (typeof ligado !== 'boolean') throw new Error('Escolha ligar ou desligar.');
  gravar({ ...ler(), auto: ligado, depoisDe: null });
}
/** O que a leitura em segundo plano anota: os sites em que a pessoa precisa entrar de novo e a pausa até a próxima tentativa. */
export function anotarAuto({ entrar, depoisDe }) { const e = ler(); gravar({ ...e, ...(entrar ? { entrar: [...new Set([...(e.entrar || []), ...entrar])] } : {}), depoisDe: depoisDe ?? null }); }
export const faltaEntrar = () => ler().entrar || [];
/** O que a agenda precisa saber. Com os dois sites pedindo login, não há o que ler até a pessoa entrar. */
export function paraAgenda(e = ler(), agora = Date.now()) {
  const ems = [e.portal?.em, e.canvas?.em].filter(Boolean).sort();
  return { ligado: e.auto === true && (e.entrar || []).length < 2, ultima: ems.at(-1) || null, depoisDe: e.depoisDe || null, aberturas: (resumo(e, agora).matriculas || []).map(m => m.abre).filter(Boolean) };
}
export const cursoConhecido = id => (ler().canvas?.cursos || []).some(c => c.id === id);
export function apagarReuniao() { const { encontro, ...resto } = ler(); gravar(resto); }
export const linkDaReuniao = () => ler().encontro?.link || '';
const nomeBloco = b => `${b.ano}-${b.numero}`;
export const emailLigado = () => ler().email === true;
export const limparEmail = d => ({ novos: Math.floor(numero(d?.novos)), mensagens: lista(d?.mensagens, m => ({ assunto: texto(m?.assunto), de: texto(m?.de, 80), quando: texto(m?.quando, 40) }), 5) });

/** "PC 101-PT" e "PC101-PT.001" são a mesma matéria. */
const chave = codigo => codigo.toUpperCase().replace(/\s/g, '').replace(/-PT.*$/, '');
const somar = (l, f) => l.reduce((s, x) => s + f(x), 0);
const ORDEM = { feita: 0, agora: 1, matriculada: 2, falta: 3 };
/** "27B1" é o bloco 1 de 2027. Outro formato fica sem ano, e a matéria não conta como matrícula. */
const bloco = periodo => { const m = /^(\d\d)B(\d)$/.exec(periodo || ''); return m && { ano: 2000 + Number(m[1]), numero: Number(m[2]) }; };
const estadoDaFase = f => (f.concluidos >= f.total ? 'feita' : f.agora ? 'agora' : 'falta');

/** O que a página mostra: as fases do início ao fim, cada uma com as matérias. `agora` entra por parâmetro para o teste. */
export function resumo(estado = ler(), agora = Date.now()) {
  const p = estado.portal, cursos = estado.canvas?.cursos || [], plano = lerPlano(estado.plano);
  const cursosComPlano = planos().map(id => ({ id, nome: nomeDoPlano(id) }));
  if (!p) return { progresso: null, planos: cursosComPlano, plano: estado.plano ?? null };
  const feita = m => m.creditos > 0 && m.ganhos >= m.creditos;
  const aberto = cursos.filter(c => c.inicio && c.fim && Date.parse(c.inicio) <= agora && agora <= Date.parse(c.fim));
  const andando = new Set(aberto.map(c => chave(c.codigo)));

  // Matrícula feita para um bloco que ainda não começou: tem período, mas não tem nota nem crédito. O portal traduz a coluna
  // de estado, então ela não serve. Bloco que já abriu no Canvas é matéria de agora; o que terminou fica de fora.
  const todas = [...p.materias, ...p.eletivas];
  // O bloco n vai do começo do mês 2n-1 ao fim do mês 2n. No Canvas, matéria desse bloco que já terminou só espera a nota.
  const aVir = ({ ano, numero }, c) => agora < Date.UTC(ano, 2 * numero, 1) && !cursos.some(x => chave(x.codigo) === c && x.fim && Date.parse(x.fim) < agora && Date.parse(x.fim) > Date.UTC(ano, 2 * numero - 2, 1));
  const matriculadas = todas.filter(m => !feita(m) && !m.nota && bloco(m.periodo) && !andando.has(chave(m.codigo)) && aVir(bloco(m.periodo), chave(m.codigo)));
  const marcada = new Set(matriculadas.map(m => chave(m.codigo)));
  const matriculas = matriculadas.map(m => {
    const antes = todas.findLast(x => feita(x) && chave(x.codigo) === chave(m.codigo)), futuro = cursos.find(c => chave(c.codigo) === chave(m.codigo) && c.inicio && Date.parse(c.inicio) > agora);
    const t = p.turmas?.find(x => chave(x.codigo) === chave(m.codigo) && x.periodo === m.periodo);
    const inicio = t?.inicio || futuro?.inicio || null;
    return { nome: m.nome, codigo: chave(m.codigo), creditos: m.creditos, bloco: bloco(m.periodo), inicio, abre: inicio && abertura(inicio), fim: t?.fim || futuro?.fim || null, mudarAte: t?.mudarAte || null, turma: t?.turma || '', instrutor: (t?.instrutor || '').split(', ').reverse().join(' '), horario: /\d/.test(t?.horario || '') ? t.horario : '', repetida: antes ? { nota: antes.nota } : null };
  });

  // Matéria refeita aparece duas vezes como concluída, e o portal soma as duas. Ela vale uma vez só.
  const porCodigo = new Map(); let repetidos = 0;
  for (const m of p.materias) {
    const antes = porCodigo.get(m.codigo);
    if (antes && feita(antes) && feita(m)) repetidos += m.creditos;
    if (!antes || !feita(antes) || feita(m)) porCodigo.set(m.codigo, m);
  }
  const materias = [...porCodigo.values()], soma = somar(materias, m => m.creditos);
  const grupoDasMaterias = p.grupos.find(g => g.necessarios === soma);
  // Só corrige quando o portal contou mesmo a mais: concluído no grupo acima do que as matérias dele somam.
  const corrigir = grupoDasMaterias ? Math.min(repetidos, Math.max(0, grupoDasMaterias.concluidos - somar(materias.filter(feita), m => m.creditos))) : 0;

  // A fase de agora, como o portal a descreve.
  const linha = (m, ok) => ({ nome: m.nome, codigo: chave(m.codigo || ''), creditos: m.creditos, concluidos: ok ? m.creditos : 0, nota: ok ? m.nota || '' : '', estado: ok ? 'feita' : andando.has(chave(m.codigo || '')) ? 'agora' : marcada.has(chave(m.codigo || '')) ? 'matriculada' : 'falta' });
  const etapas = materias.map(m => linha(m, feita(m)));
  for (const g of p.grupos) if (g !== grupoDasMaterias) {
    const religiao = /religi/i.test(g.nome), introducao = /introductory certificate/i.test(g.nome);
    const primeira = introducao ? plano?.fases[0].materias.at(-1) : null; // a 1ª matéria do certificado entra no PathwayConnect
    const dela = religiao ? p.eletivas.filter(m => /^REL/.test(m.codigo)) : introducao ? p.eletivas.filter(m => !/^REL/.test(m.codigo)) : [], c = Math.min(g.concluidos, g.necessarios);
    etapas.push({ nome: primeira?.nome || (religiao ? 'Religião' : introducao ? 'Primeira matéria do certificado' : g.nome), codigo: primeira?.codigo || dela.filter(feita).map(m => chave(m.codigo)).join(', '), creditos: g.necessarios, concluidos: c, nota: '', estado: c >= g.necessarios ? 'feita' : dela.some(m => !feita(m) && andando.has(chave(m.codigo))) || (primeira && andando.has(primeira.codigo)) ? 'agora' : dela.some(m => !feita(m) && marcada.has(chave(m.codigo))) ? 'matriculada' : 'falta' });
  }
  etapas.sort((a, b) => ORDEM[a.estado] - ORDEM[b.estado]);
  const atual = { nome: p.programa, total: p.total, concluidos: Math.min(p.total, Math.max(0, p.concluidosNoPortal - corrigir)), agora: true, materias: etapas };

  // As outras fases, pelo plano oficial. Feita = concluída no portal, ou aprovada no Canvas num bloco que já terminou.
  const notas = new Map(cursos.filter(c => c.fim && Date.parse(c.fim) < agora && /^(Pass|[A-C][+-]?$)/.test(c.conceito)).map(c => [chave(c.codigo), c.conceito]));
  for (const m of [...p.materias, ...p.eletivas]) if (feita(m)) notas.set(chave(m.codigo), m.nota);
  const noPathwayConnect = /PathwayConnect/i.test(p.programa);
  const usadas = new Set();
  const fases = (plano?.fases || []).map((f, i) => {
    if (i === 0 && noPathwayConnect) return atual;
    const ms = f.materias.map(m => {
      const c = (m.opcoes || [m.codigo]).find(x => notas.has(x) && !usadas.has(x)); if (c) usadas.add(c);
      return linha({ ...m, codigo: c || m.codigo, nota: notas.get(c) }, Boolean(c) || (i === 0 && !noPathwayConnect));
    });
    return { nome: f.nome, total: somar(ms, m => m.creditos), concluidos: somar(ms, m => m.concluidos), materias: ms };
  });
  if (!plano) fases.push(atual, ...(noPathwayConnect ? ['Primeiro certificado', 'Segundo certificado e diploma de associado', 'Terceiro certificado e bacharelado'] : []).map(nome => ({ nome, total: 0, concluidos: 0, materias: [] })));
  if (plano && !noPathwayConnect) { const f = fases.find(x => x.concluidos < x.total); if (f) f.agora = true; }
  for (const f of fases) { f.estado = f.total ? estadoDaFase(f) : 'falta'; delete f.agora; }

  const ritmo = RITMOS.includes(estado.ritmo) ? estado.ritmo : RITMO, fim = plano ? prever(fases, { depoisDe: ultimoBloco(agora, matriculas), ritmo, adiantar: estado.adiantar === true }) : null;
  const proxima = fases.flatMap(f => f.materias).find(m => m.estado === 'falta') || null;
  return {
    progresso: { nome: plano?.nome || p.programa, comPlano: Boolean(plano), total: somar(fases, f => f.total), concluidos: somar(fases, f => f.concluidos), portal: corrigir ? { mostra: p.concluidosNoPortal, certo: atual.concluidos } : null, fases, previsao: fim && { fim, ritmo, ritmos: RITMOS, adiantar: estado.adiantar === true } },
    agora: aberto.map(c => ({ ...c, tarefas: c.tarefas.map(t => ({ ...t, atrasada: Date.parse(t.prazo) < agora })) })),
    matriculas, encontro: verEncontro(estado.encontro, agora), reuniao: noPathwayConnect, // no PathwayConnect a reunião acadêmica é obrigatória
    fechados: estado.canvas?.fechados || 0, auto: estado.auto === true, entrar: estado.entrar || [],
    conta: estado.conta || null, blocoDesde: aberto.map(c => c.inicio).sort()[0] || null,
    planos: cursosComPlano, plano: estado.plano ?? null, proxima, em: p.em, canvasEm: estado.canvas?.em || null,
  };
}

/** O que a página mostra da reunião; o link não sai daqui, só se há um. */
function verEncontro(e, agora) {
  const p = e && proximo(e, agora);
  return p ? { ...p, com: e.com, temLink: Boolean(e.link) } : null;
}

/**
 * O que fazer agora, em ordem: nunca vem vazio depois da primeira leitura. `nomes` (código → para, assunto) só existe na
 * memória da página; sem ele, como no chat, as respostas aparecem sem dizer de quem são.
 */
export function proximasAcoes(r = resumo(), estado = ler(), nomes = new Map(), agora = Date.now()) {
  if (!r.progresso) return [];
  const acoes = [], certas = r.matriculas.filter(m => !m.repetida);
  if (r.entrar.length) acoes.push({ tipo: 'entrar', onde: r.entrar });
  for (const m of r.matriculas) if (m.repetida) acoes.push({ tipo: 'repetida', nome: m.nome, codigo: m.codigo, nota: m.repetida.nota, certa: r.proxima && !certas.length ? { nome: r.proxima.nome, codigo: r.proxima.codigo } : null });
  if (r.encontro && Date.parse(r.encontro.inicio) - agora <= DIA) acoes.push({ tipo: 'encontro', ...r.encontro, agora: Date.parse(r.encontro.inicio) <= agora });
  const tarefas = r.agora.flatMap(c => c.tarefas).sort((a, b) => Date.parse(a.prazo) - Date.parse(b.prazo)), urgentes = tarefas.filter(t => Date.parse(t.prazo) - agora <= 3 * DIA);
  if (urgentes.length) acoes.push({ tipo: 'tarefa', ...urgentes[0], outras: urgentes.length - 1 });
  // O Canvas abriu. Pela data do bloco, sem esperar leitura; se uma leitura feita depois da hora ainda viu a matéria fechada, espera a próxima.
  const novas = [], recente = abre => Date.parse(abre) <= agora && agora - Date.parse(abre) < 14 * DIA, chaveDe = (codigo, abre) => `${codigo} ${abre.slice(0, 10)}`;
  for (const m of certas) if (m.abre && recente(m.abre) && !(r.fechados && Date.parse(r.canvasEm) > Date.parse(m.abre))) novas.push({ tipo: 'abriu', nome: m.nome, chave: chaveDe(m.codigo, m.abre), curso: null });
  for (const x of r.agora) { const abre = x.inicio && abertura(x.inicio); if (abre && recente(abre) && !(x.avisos?.length && x.avisos.every(a => a.lido))) novas.push({ tipo: 'abriu', nome: x.nome, chave: chaveDe(chave(x.codigo), abre), curso: x.id ?? null }); }
  const abriu = novas.filter(a => !estado.vistos?.includes(a.chave)); acoes.push(...abriu);
  for (const x of r.agora) {
    const nao = (x.avisos || []).filter(a => !a.lido).sort((a, b) => Date.parse(b.em) - Date.parse(a.em));
    if (nao.length && !abriu.some(a => a.curso === x.id)) acoes.push({ tipo: 'aviso', nome: x.nome, curso: x.id, titulo: nao[0].titulo, em: nao[0].em, outros: nao.length - 1 });
  }
  // Saldo a pagar; ou, se a conta não foi lida desde que o bloco começou, o lembrete de conferir. "Já paguei" cala os dois.
  const c = r.conta, lida = Date.parse(c?.em) || 0, pago = Date.parse(estado.pagoEm) || 0, desde = Date.parse(r.blocoDesde) || Infinity;
  if (c?.saldo > 0 && pago < lida) acoes.push({ tipo: 'pagar', valor: c.saldo, moeda: c.moeda });
  else if (!(c?.saldo > 0) && lida < desde && desde <= agora && pago < desde) acoes.push({ tipo: 'pagar', valor: null });
  const conversas = estado.email === true ? estado.espera?.itens || [] : [];
  const conversa = (tipo, x) => ({ tipo, codigo: x.codigo, em: x.em, dias: Math.max(0, Math.floor((agora - Date.parse(x.em)) / DIA)), ...nomes.get(x.codigo) });
  for (const x of conversas) if (x.estado === 'respondida') acoes.push(conversa('respondeu', x));
  if (r.reuniao && certas.some(m => !estado.reuniao?.includes(nomeBloco(m.bloco)))) acoes.push({ tipo: 'reuniao' });
  if (!r.agora.length && !r.matriculas.length && r.proxima) acoes.push({ tipo: 'matricula', nome: r.proxima.nome, codigo: r.proxima.codigo, creditos: r.proxima.creditos });
  for (const x of conversas) if (x.estado === 'esperando') { const a = conversa('esperando', x); acoes.push({ ...a, demora: a.dias >= DEMORA }); }
  if (acoes.length) return acoes;
  const prazo = tarefas[0], m = certas[0];
  return [{ tipo: 'emdia', proximo: prazo ? { nome: prazo.nome, prazo: prazo.prazo } : m ? { nome: m.nome, inicio: m.inicio, bloco: m.bloco } : null }];
}

/**
 * O que o meu-bot pode avisar com a página fechada (GET /__meu-bot/avisos; só se a pessoa marcou "Avisar neste computador" na ficha): a
 * matéria que abriu, o prazo das próximas 24 horas e o aviso novo. O id é o mesmo enquanto o aviso for o mesmo, para não repetir. A
 * notificação aparece até com a tela bloqueada: nada de nota, saldo, título de aviso ou nome de gente.
 */
export function avisosDoApp(r = resumo(), estado = ler(), agora = Date.now()) {
  if (!r.progresso) return [];
  const id = (tipo, x) => `${tipo}:${crypto.createHash('sha256').update(x).digest('hex').slice(0, 16)}`, acoes = proximasAcoes(r, estado, undefined, agora);
  const abriu = acoes.filter(a => a.tipo === 'abriu').map(a => ({ id: id('abriu', a.chave), texto: `O Canvas de ${a.nome} abriu. Comece pelos avisos e pelo programa.` }));
  const falta = t => Date.parse(t.prazo) - agora, prazos = r.agora.flatMap(c => c.tarefas.filter(t => falta(t) > 0 && falta(t) <= DIA).map(t => ({ ...t, curso: c.codigo }))).sort((a, b) => falta(a) - falta(b));
  const novos = acoes.filter(a => a.tipo === 'aviso').map(a => ({ id: id('aviso', `${a.curso} ${a.em}`), texto: `Aviso novo em ${a.nome}.` }));
  return [...abriu, ...prazos.map(t => ({ id: id('prazo', `${t.curso} ${t.nome} ${t.prazo}`), texto: `Vence em menos de 24 horas: ${t.nome}` })), ...novos].slice(0, 3);
}
