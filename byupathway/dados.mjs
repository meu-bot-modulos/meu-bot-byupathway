// O que o módulo guarda, fora da pasta dele: só o progresso lido no Navegador. Nunca senha, cookie, nome ou ID do estudante.
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import { fileURLToPath } from 'node:url';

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
const LIMPAR = {
  portal: d => {
    const p = { programa: texto(d.programa), total: numero(d.total), concluidosNoPortal: numero(d.concluidosNoPortal), grupos: lista(d.grupos, g => ({ nome: texto(g?.nome), necessarios: numero(g?.necessarios), concluidos: numero(g?.concluidos) })), materias: lista(d.materias, materia), eletivas: lista(d.eletivas, materia) };
    if (!p.programa || !p.total) throw new Error('A leitura do portal veio vazia. Abra a Auditoria de Progresso Acadêmico e tente de novo.');
    return p;
  },
  canvas: d => ({ cursos: lista(d.cursos, c => ({ nome: texto(c?.nome), codigo: texto(c?.codigo, 20), inicio: data(c?.inicio), fim: data(c?.fim), feitas: numero(c?.feitas), atividades: numero(c?.atividades), nota: nulo(c?.nota), conceito: texto(c?.conceito, 12), tarefas: lista(c?.tarefas, t => ({ nome: texto(t?.nome), prazo: data(t?.prazo) }), 12).filter(t => t.prazo) })) }),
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
  if (!Object.hasOwn(LIMPAR, d.tipo)) throw new Error('A leitura precisa vir de coletar/portal.js ou coletar/canvas.js.');
  const estado = { ...ler(), [d.tipo]: { ...LIMPAR[d.tipo](d), em: new Date().toISOString() } };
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

/** Ver os e-mails novos é escolha da pessoa e vem desligado. Aqui fica só a escolha: as mensagens nunca vão para o disco. */
export function escolherEmail(ligado) {
  if (typeof ligado !== 'boolean') throw new Error('Escolha ligar ou desligar.');
  gravar({ ...ler(), email: ligado });
}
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
    return { nome: m.nome, codigo: chave(m.codigo), creditos: m.creditos, bloco: bloco(m.periodo), inicio: futuro?.inicio || null, repetida: antes ? { nota: antes.nota } : null };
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

  const proxima = fases.flatMap(f => f.materias).find(m => m.estado === 'falta') || null;
  return {
    progresso: { nome: plano?.nome || p.programa, comPlano: Boolean(plano), total: somar(fases, f => f.total), concluidos: somar(fases, f => f.concluidos), portal: corrigir ? { mostra: p.concluidosNoPortal, certo: atual.concluidos } : null, fases },
    agora: aberto.map(({ inicio, ...c }) => ({ ...c, tarefas: c.tarefas.map(t => ({ ...t, atrasada: Date.parse(t.prazo) < agora })) })),
    matriculas, reuniao: noPathwayConnect, // no PathwayConnect a reunião acadêmica é obrigatória
    planos: cursosComPlano, plano: estado.plano ?? null, proxima, em: p.em, canvasEm: estado.canvas?.em || null,
  };
}
