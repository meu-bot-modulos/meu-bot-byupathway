import test from 'node:test'; import assert from 'node:assert/strict'; import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import { spawn, spawnSync } from 'node:child_process'; import { fileURLToPath } from 'node:url';
import { proximasAcoes, resumo } from '../byupathway/dados.mjs'; import { cruzar } from '../byupathway/espera.mjs'; import { entender, proximo } from '../byupathway/encontro.mjs'; import { prever, ultimoBloco } from '../byupathway/previsao.mjs';
const R = fileURLToPath(new URL('..', import.meta.url)), l = f => fs.readFileSync(path.join(R, f), 'utf8'), P = 18895;

const mat = (codigo, creditos, ganhos, nota = '') => ({ codigo, nome: codigo, creditos, ganhos, nota, periodo: '' });
const PORTAL = {
  tipo: 'portal', programa: 'PathwayConnect', total: 11, concluidosNoPortal: 8,
  grupos: [{ nome: 'Program Specific Courses', necessarios: 7, concluidos: 6 }, { nome: 'PathwayConnect Religion', necessarios: 2, concluidos: 2 }, { nome: 'Introductory Certificate Course', necessarios: 2, concluidos: 0 }],
  materias: [mat('PC101', 3, 3, 'B'), mat('PC101', 3, 3, 'A'), mat('PC102', 3, 0), mat('PC103', 1, 0)], eletivas: [mat('REL250A', 1, 1), mat('REL250B', 1, 1)],
};

test('matéria refeita conta uma vez só, e o caminho vai do feito ao que falta', () => {
  const r = resumo({ portal: PORTAL }), fase = r.progresso.fases[0];
  assert.equal(r.progresso.concluidos, 5); assert.deepEqual(r.progresso.portal, { mostra: 8, certo: 5 }); assert.equal(fase.estado, 'agora'); assert.equal(r.progresso.fases.length, 4);
  assert.deepEqual(fase.materias.map(e => [e.codigo, e.estado, e.concluidos]), [['PC101', 'feita', 3], ['REL250A, REL250B', 'feita', 2], ['PC102', 'falta', 0], ['PC103', 'falta', 0], ['', 'falta', 0]]);
  assert.equal(fase.materias[0].nota, 'A', 'vale a última nota'); assert.equal(r.proxima.codigo, 'PC102');
  assert.equal(fase.materias.reduce((s, e) => s + e.concluidos, 0), r.progresso.concluidos, 'a soma das etapas é o total');
});
test('sem matéria refeita, ou com o portal contando certo, o número do portal fica', () => {
  const certo = { ...PORTAL, concluidosNoPortal: 5, grupos: [{ ...PORTAL.grupos[0], concluidos: 3 }, ...PORTAL.grupos.slice(1)] };
  for (const p of [certo, { ...certo, materias: PORTAL.materias.slice(1) }]) { const r = resumo({ portal: p }).progresso; assert.equal(r.concluidos, 5); assert.equal(r.portal, null); }
});
test('matéria em andamento: prazos e atraso; a do bloco passado não aparece', () => {
  const c = (codigo, inicio, fim, tarefas = []) => ({ nome: codigo, codigo, inicio, fim, feitas: 1, atividades: 2, nota: 90, conceito: 'A', tarefas });
  const r = resumo({ portal: PORTAL, canvas: { cursos: [c('PC101', '2026-01-01T00:00:00Z', '2026-02-01T00:00:00Z'), c('PC102', '2026-03-01T00:00:00Z', '2026-04-01T00:00:00Z', [{ nome: 'a', prazo: '2026-03-05T00:00:00Z' }, { nome: 'b', prazo: '2026-03-20T00:00:00Z' }])] } }, Date.parse('2026-03-10T00:00:00Z'));
  assert.deepEqual(r.agora.map(x => x.codigo), ['PC102']); assert.deepEqual(r.agora[0].tarefas.map(t => t.atrasada), [true, false]);
  assert.equal(r.progresso.fases[0].materias.find(e => e.codigo === 'PC102').estado, 'agora'); assert.equal(r.proxima.codigo, 'PC103');
});

test('matrícula feita aparece antes do bloco; a de matéria já concluída vira aviso', () => {
  const com = (codigo, periodo, extra = {}) => ({ ...PORTAL, materias: [...PORTAL.materias.filter(m => m.codigo !== codigo || m.ganhos), { ...mat(codigo, 3, 0), periodo, ...extra }] }), hoje = Date.parse('2026-12-29T00:00:00Z');
  const certa = resumo({ portal: com('PC102', '27B1') }, hoje);
  assert.deepEqual(certa.matriculas.map(m => [m.codigo, m.bloco, m.repetida]), [['PC102', { ano: 2027, numero: 1 }, null]]); assert.equal(certa.reuniao, true);
  assert.equal(certa.progresso.fases[0].materias.find(m => m.codigo === 'PC102').estado, 'matriculada'); assert.equal(certa.proxima.codigo, 'PC103'); assert.equal(certa.progresso.concluidos, 5);
  const repetida = resumo({ portal: com('PC101', '27B1') }, hoje);
  assert.deepEqual(repetida.matriculas[0].repetida, { nota: 'A' }); assert.equal(repetida.proxima.codigo, 'PC102'); assert.equal(repetida.progresso.concluidos, 5);
  assert.equal(repetida.progresso.fases[0].materias.find(m => m.codigo === 'PC101').estado, 'feita');
  for (const p of [com('PC102', '25B1'), com('PC102', ''), com('PC102', '27B1', { nota: 'F' }), com('PC102', '15941')]) assert.deepEqual(resumo({ portal: p }, hoje).matriculas, []);
  const curso = { nome: 'x', codigo: 'PC 102-PT', inicio: '2027-01-04T00:00:00Z', fim: '2027-02-20T00:00:00Z', feitas: 0, atividades: 1, nota: null, conceito: '', tarefas: [] }, canvas = { cursos: [curso] };
  assert.equal(resumo({ portal: com('PC102', '27B1'), canvas }, hoje).matriculas[0].inicio, curso.inicio);
  const comecou = resumo({ portal: com('PC102', '27B1'), canvas }, Date.parse('2027-01-10T00:00:00Z')); assert.equal(comecou.agora.length, 1); assert.deepEqual(comecou.matriculas, []);
  for (const dia of ['2027-02-22', '2027-03-02']) assert.deepEqual(resumo({ portal: com('PC102', '27B1'), canvas }, Date.parse(dia)).matriculas, [], 'bloco terminado, esperando a nota');
});

test('matrícula com as datas e a turma do portal; sem elas, só o bloco', () => {
  const portal = { ...PORTAL, materias: [...PORTAL.materias.slice(0, 2), { ...mat('PC102-PT', 3, 0), periodo: '27B1' }] }, hoje = Date.parse('2026-12-29T00:00:00Z');
  const t = { codigo: 'PC102-PT', turma: '003', horario: 'Sem reuniões agendadas', instrutor: 'Silva, Maria', periodo: '27B1', inicio: '2027-01-04', fim: '2027-02-20', mudarAte: '2027-01-12' };
  const ver = turmas => { const { inicio, fim, turma, instrutor, horario, mudarAte } = resumo({ portal: { ...portal, turmas } }, hoje).matriculas[0]; return [inicio, fim, turma, instrutor, horario, mudarAte]; };
  assert.deepEqual(ver([t]), ['2027-01-04', '2027-02-20', '003', 'Maria Silva', '', '2027-01-12']); assert.equal(ver([{ ...t, horario: 'Qua 20h00 - 21h00' }])[4], 'Qua 20h00 - 21h00');
  for (const x of [undefined, [], [{ ...t, periodo: '26B1' }]]) assert.deepEqual(ver(x), [null, null, '', '', '', null]);
});
const CARTAO = 'PathwayConnect 102\nReunião do PathwayConnect\nI\nQuarta-feira 19:00 - 20:00, (GMT-03:00) Brasília\nAna Souza and Rui Souza\n\nEditar Entrar na Reunião\nBrazil Virtual\nexemplo.zoom.us/j/123?pwd=segredo.1&uname=Aluno';
test('a reunião colada do portal: dia, hora, fuso e link do Zoom', () => {
  const e = entender(CARTAO); assert.deepEqual(e, { dia: 3, inicio: 1140, fim: 1200, fuso: -180, com: 'Ana Souza e Rui Souza', link: 'https://exemplo.zoom.us/j/123?pwd=segredo.1' });
  const en = entender('Thursday 8:00 PM - 9:00 PM, (GMT-07:00) Mountain\nEdit Join'); assert.deepEqual([en.dia, en.inicio, en.fim, en.fuso, en.com, en.link], [4, 1200, 1260, -420, '', '']);
  assert.equal(entender('Quinta-feira 20:00 - 21:00 (UTC-3)').fuso, -180); assert.equal(entender('Quinta-feira 20:00 - 21:00 (UTC-3)\nhttps://zoom.us.golpe.com/j/1').link, '');
  for (const x of ['', null, 'oi', 'Quarta-feira', 'Quarta-feira 19:00 - 20:00', 'Quarta-feira 29:00 - 30:00 (GMT-3)', 'Quarta-feira 19:00 - 20:00 (GMT-3) zoom.us/signin']) assert.throws(() => entender(x));
  const r = { ...e, de: '2027-01-04', ate: '2027-02-20' }, ver = quando => proximo(r, Date.parse(quando))?.inicio;
  assert.equal(ver('2026-12-29T00:00:00Z'), '2027-01-06T22:00:00.000Z', 'só depois que o bloco começa'); assert.equal(ver('2027-01-06T22:59:00Z'), '2027-01-06T22:00:00.000Z', 'ainda acontecendo');
  assert.equal(ver('2027-01-06T23:00:00Z'), '2027-01-13T22:00:00.000Z'); assert.equal(ver('2027-02-17T23:30:00Z'), undefined, 'o bloco acabou');
  const noite = { ...r, dia: 3, inicio: 1410, fim: 30 }; assert.equal(proximo(noite, Date.parse('2027-01-07T03:10:00Z')).inicio, '2027-01-07T02:30:00.000Z', 'passa da meia-noite');
});
test('a reunião sobe para o topo a 24 horas dela, e o link não sai do disco', () => {
  const portal = { ...PORTAL, materias: [...PORTAL.materias.slice(0, 2), { ...mat('PC102', 3, 0), periodo: '27B1' }] }, e = { portal, reuniao: ['2027-1'], encontro: { ...entender(CARTAO), de: '2027-01-04', ate: '2027-02-20' } };
  const ver = quando => { const t = Date.parse(quando), r = resumo(e, t); assert.ok(!JSON.stringify([r, proximasAcoes(r, e, undefined, t)]).includes('zoom')); return proximasAcoes(r, e, undefined, t)[0]; };
  assert.equal(ver('2027-01-05T20:00:00Z').tipo, 'emdia'); assert.deepEqual([ver('2027-01-05T23:00:00Z').tipo, ver('2027-01-05T23:00:00Z').agora], ['encontro', false]); assert.equal(ver('2027-01-06T22:30:00Z').agora, true); assert.equal(ver('2027-01-06T23:30:00Z').tipo, 'emdia');
});
test('a conta: o coletor entende os valores do portal, sem levar o histórico', () => {
  const ler = (saldo, pend) => { const e = t => ({ textContent: t }), document = { querySelector: () => saldo && e(saldo), querySelectorAll: () => pend.map(e) }; return JSON.parse(new Function('document', `return ${l('byupathway/coletar/conta.js').trim().replace(/^\/\/.*\n/gm, '')}`)(document)); };
  assert.deepEqual(ler(' R$0,00 ', ['R$1.420,00', '(R$210,00)']), { tipo: 'conta', moeda: 'R$', saldo: 0, pendente: 1210, desconto: 210 });
  assert.deepEqual(ler('$1,234.50', []), { tipo: 'conta', moeda: '$', saldo: 1234.5, pendente: 0, desconto: 0 }); assert.equal(ler('(R$5,10)', []).saldo, -5.1);
  assert.ok(ler(null, []).erro); assert.ok(ler('--', []).erro);
});
test('pagamento: saldo vira ação; previsto não; sem leitura no bloco, lembra de conferir', () => {
  const t = Date.parse('2027-01-10T00:00:00Z'), aula = { nome: 'x', codigo: 'PC102', inicio: '2027-01-04T07:00:00Z', fim: '2027-02-20T00:00:00Z', feitas: 0, atividades: 1, nota: null, conceito: '', tarefas: [] };
  const ver = (conta, pagoEm, cursos = [aula]) => proximasAcoes(resumo({ portal: PORTAL, canvas: { cursos }, conta }, t), { pagoEm }, undefined, t).find(a => a.tipo === 'pagar'), c = (saldo, em = '2027-01-09T00:00:00Z') => ({ moeda: 'R$', saldo, pendente: 0, desconto: 0, em });
  assert.deepEqual(ver(c(210)), { tipo: 'pagar', valor: 210, moeda: 'R$' }); assert.equal(ver(c(210), '2027-01-09T01:00:00Z'), undefined, 'já paguei'); assert.equal(ver(c(210), '2027-01-08T00:00:00Z').valor, 210, 'a leitura depois ainda mostra saldo');
  assert.equal(ver(c(0)), undefined); assert.equal(ver(c(-5)), undefined); assert.deepEqual(ver(c(0, '2026-12-28T00:00:00Z')), { tipo: 'pagar', valor: null }); assert.equal(ver(undefined).valor, null); assert.equal(ver(undefined, '2027-01-05T00:00:00Z'), undefined); assert.equal(ver(undefined, undefined, []), undefined);
});
test('previsão: na ordem do plano, dentro do ritmo, sem duas da mesma área juntas', () => {
  const m = (codigo, creditos, estado = 'falta') => ({ codigo, creditos, concluidos: 0, estado }), b = (ano, numero) => ({ ano, numero });
  const fases = [{ materias: [m('PC101', 3, 'feita'), m('PC103', 1), m('CSEPC110', 2)] }, { materias: [m('WDD130', 2), m('WDD131', 2), m('REL1A', 1), m('REL1B', 1), m('MATH1', 3)] }, { materias: [m('X', 1, 'feita')] }];
  assert.deepEqual(prever(fases, { depoisDe: b(2027, 5), ritmo: 5 }), b(2028, 3));
  assert.deepEqual(fases.map(f => f.materias.map(x => x.quando && `${x.quando.ano}-${x.quando.numero}`)), [[undefined, '2027-6', '2027-6'], ['2028-1', '2028-2', '2028-1', '2028-2', '2028-3'], [undefined]]); // MATH1 não cabe com as outras
  // Adiantar: o espaço que sobra recebe a fase seguinte; na primeira fase, só religião.
  const duas = () => [{ materias: [m('PC103', 1)] }, { materias: [m('WDD1', 3), m('REL1', 1)] }, { materias: [m('ITM1', 2), m('WDD2', 2)] }], ver = adiantar => { const f = duas(), fim = prever(f, { depoisDe: b(2027, 1), ritmo: 5, adiantar }); return [fim.numero, ...f.map(x => x.materias.map(y => y.quando.numero)), f[1].quando.numero]; };
  assert.deepEqual(ver(false), [4, [2], [3, 3], [4, 4], 3]); assert.deepEqual(ver(true), [4, [2], [3, 2], [3, 4], 3]);
  assert.equal(prever([{ materias: [] }], { depoisDe: b(2027, 1) }), null); assert.deepEqual(ultimoBloco(Date.parse('2026-12-28'), [{ bloco: b(2027, 1) }]), b(2027, 1)); assert.deepEqual(ultimoBloco(Date.parse('2027-03-10'), []), b(2027, 2));
  const estado = { portal: PORTAL, plano: 'desenvolvimento-de-software' }, t = Date.parse('2026-12-29'), r = ritmo => resumo({ ...estado, ritmo }, t).progresso, x = r(undefined);
  assert.equal(x.previsao.ritmo, 5); assert.equal(r(99).previsao.ritmo, 5); assert.ok(r(3).previsao.fim.ano > r(6).previsao.fim.ano); assert.equal(x.previsao.adiantar, false); const ad = resumo({ ...estado, adiantar: true }, t).progresso.previsao; assert.equal(ad.adiantar, true); assert.ok(ad.fim.ano * 6 + ad.fim.numero < x.previsao.fim.ano * 6 + x.previsao.fim.numero); assert.ok(x.fases.every(f => f.materias.every(y => (y.estado === 'falta') === Boolean(y.quando)))); assert.equal(resumo({ portal: PORTAL }, t).progresso.previsao, null);
});
test('o que fazer agora: a ordem, e nunca vazio', () => {
  const hoje = Date.parse('2026-12-29T00:00:00Z'), d = n => new Date(hoje - n * 864e5).toISOString();
  const tarefa = (nome, prazo) => ({ nome, prazo }), aula = { nome: 'x', codigo: 'PC103', inicio: d(20), fim: d(-20), feitas: 0, atividades: 1, nota: null, conceito: '', tarefas: [tarefa('longe', d(-9)), tarefa('perto', d(-2)), tarefa('atrasada', d(1))] };
  const rep = { ...PORTAL, materias: [...PORTAL.materias, { ...mat('PC101', 3, 0), periodo: '27B1' }, { ...mat('CSEPC110', 2, 0), periodo: '27B1' }] }, espera = { sal: 's', itens: [{ codigo: 'a', em: d(8), estado: 'esperando' }, { codigo: 'b', em: d(1), estado: 'respondida' }, { codigo: 'c', em: d(1), estado: 'dispensada' }, { codigo: 'd', em: d(1), estado: 'lida' }] };
  const ver = (e, nomes) => proximasAcoes(resumo(e, hoje), e, nomes, hoje);
  const tudo = ver({ portal: rep, canvas: { cursos: [aula] }, email: true, espera }, new Map([['a', { para: 'Ana', assunto: 'Oi' }]]));
  assert.deepEqual(tudo.map(a => a.tipo), ['repetida', 'tarefa', 'pagar', 'respondeu', 'reuniao', 'esperando']);
  assert.equal(tudo[1].nome, 'atrasada'); assert.equal(tudo[1].atrasada, true); assert.equal(tudo[1].outras, 1); assert.equal(tudo[5].para, 'Ana'); assert.equal(tudo[5].demora, true); assert.equal(tudo[5].dias, 8);
  assert.deepEqual(ver({ portal: PORTAL }).map(a => [a.tipo, a.codigo]), [['matricula', 'PC102']]);
  assert.deepEqual(ver({ portal: PORTAL, email: false, espera }).map(a => a.tipo), ['matricula'], 'desligado não mostra conversa');
  const certa = { portal: { ...PORTAL, materias: [...PORTAL.materias.slice(0, 2), { ...mat('PC102', 3, 0), periodo: '27B1' }] } };
  assert.deepEqual(ver(certa).map(a => a.tipo), ['reuniao']); assert.deepEqual(ver({ ...certa, reuniao: ['2026-6'] }).map(a => a.tipo), ['reuniao'], 'a escolha vale para o bloco dela');
  const emDia = ver({ ...certa, reuniao: ['2027-1'] }); assert.equal(emDia[0].tipo, 'emdia'); assert.deepEqual(emDia[0].proximo.bloco, { ano: 2027, numero: 1 });
  assert.equal(ver({ portal: PORTAL, conta: { moeda: 'R$', saldo: 0, pendente: 0, desconto: 0, em: d(0) }, canvas: { cursos: [{ ...aula, tarefas: [tarefa('longe', d(-9))] }] } })[0].proximo.nome, 'longe'); assert.deepEqual(ver({}), []);
});
test('de quem falta resposta: chega pela conversa, dispensa, reabre e vence em 14 dias', () => {
  const agora = Date.parse('2026-12-29T00:00:00Z'), d = n => new Date(agora - n * 864e5).toISOString(), um = o => cruzar({ agora, ...o }).map(x => x.estado);
  const e = { codigo: 'a', em: d(2) };
  assert.deepEqual(um({ enviados: [e] }), ['esperando']); assert.deepEqual(um({ enviados: [e], caixa: [{ codigo: 'z', em: d(1), nova: true }] }), ['esperando']);
  assert.deepEqual(um({ enviados: [e], caixa: [{ codigo: 'a', em: d(3), nova: false }] }), ['esperando'], 'mensagem anterior ao envio não é resposta');
  assert.deepEqual(um({ enviados: [e], caixa: [{ codigo: 'a', em: d(1), nova: true }] }), ['respondida']); assert.deepEqual(um({ enviados: [e], caixa: [{ codigo: 'a', em: d(1), nova: false }] }), ['lida']);
  const disp = [{ ...e, estado: 'dispensada' }]; assert.deepEqual(um({ guardados: disp, enviados: [e] }), ['dispensada']); assert.deepEqual(um({ guardados: disp, enviados: [{ ...e, em: d(1) }] }), ['esperando']);
  assert.deepEqual(um({ guardados: [{ ...e, estado: 'esperando' }], enviados: null, caixa: [{ codigo: 'a', em: d(1), nova: true }] }), ['respondida'], 'sem os enviados, vale o anotado'); assert.deepEqual(um({ enviados: [{ codigo: 'a', em: d(15) }] }), []);
});

test('com o plano do curso: vai até o bacharelado, e a matéria adiantada entra na fase dela', () => {
  const canvas = { cursos: [{ nome: 'x', codigo: 'REL275A-PT', inicio: '2026-01-01T00:00:00Z', fim: '2026-02-01T00:00:00Z', feitas: 1, atividades: 1, nota: 100, conceito: 'Pass', tarefas: [] }, { nome: 'y', codigo: 'REL275B-PT', inicio: '2026-01-01T00:00:00Z', fim: '2026-02-01T00:00:00Z', feitas: 0, atividades: 1, nota: 10, conceito: 'Fail', tarefas: [] }] };
  const { progresso: p, proxima } = resumo({ portal: PORTAL, canvas, plano: 'desenvolvimento-de-software' }, Date.parse('2026-06-01T00:00:00Z'));
  assert.equal(p.fases.length, 6); assert.equal(p.total, 93); assert.equal(p.concluidos, 6); assert.equal(proxima.codigo, 'PC102');
  assert.equal(p.fases[0].materias.at(-1).codigo, 'CSEPC110'); assert.equal(p.fases[1].concluidos, 1); assert.equal(p.fases[1].estado, 'falta');
  assert.equal(p.fases.flatMap(f => f.materias).length > 40, true);
});
test('já no certificado: o PathwayConnect conta como feito e a fase de agora é a do certificado', () => {
  const portal = { ...PORTAL, programa: 'Programação de Computadores e Web', total: 12, concluidosNoPortal: 2, grupos: [], materias: [mat('CSE111-PT', 2, 2, 'A'), mat('WDD130-PT', 2, 0)], eletivas: [] };
  const { fases } = resumo({ portal, plano: 'desenvolvimento-de-software' }).progresso;
  assert.deepEqual(fases.slice(0, 3).map(f => [f.estado, f.concluidos]), [['feita', 11], ['agora', 2], ['falta', 0]]);
});

test('id, porta e versão batem entre os arquivos', () => {
  const m = JSON.parse(l('modulos.json')).modulos[0];
  assert.match(l('byupathway/config.sh'), new RegExp(`^ID=${m.id}$`, 'm'));
  assert.ok(l('byupathway/config.sh').includes(`:-${m.pagina.porta}}`));
  assert.ok(l('byupathway/server.mjs').includes(`|| ${m.pagina.porta})`));
  assert.equal(JSON.parse(l('package.json')).version, m.versao);
});

test('liga, protege as rotas, guarda a leitura e desliga sem apagar os dados', async t => {
  const b = fs.mkdtempSync(path.join(os.tmpdir(), 'byup-')), dir = path.join(b, 'mod'); fs.mkdirSync(dir);
  fs.writeFileSync(path.join(dir, 'pagina.token'), 'tok-de-teste\n');
  const env = { ...process.env, MODULO_DIR: dir, MODULO_PAGINA_TOKEN: path.join(dir, 'pagina.token'), MODULO_OPCOES: path.join(dir, 'opcoes.json'), PORTA_DE_TESTE: String(P), BYUPATHWAY_DIR: path.join(b, 'dados') };
  const sh = f => spawnSync('sh', [path.join(R, 'byupathway', f)], { env, encoding: 'utf8' }), cli = (input, ...a) => spawnSync(process.execPath, [path.join(R, 'byupathway/cli.mjs'), ...a], { env, encoding: 'utf8', input });
  t.after(() => { sh('desinstalar.sh'); fs.rmSync(b, { recursive: true, force: true }); });
  const i = sh('instalar.sh'); assert.equal(i.status, 0, i.stdout + i.stderr); assert.match(sh('testar.sh').stdout, /teste=ok/);
  const u = `http://127.0.0.1:${P}`, ck = { cookie: 'modulo=tok-de-teste' }, st = async (rota, o) => (await fetch(u + rota, o)).status, estado = async () => (await fetch(`${u}/api/estado`, { headers: ck })).json();
  assert.equal(await st('/'), 403); assert.equal(await st('/api/estado'), 403); assert.equal(await st('/', { headers: ck }), 200); assert.equal(await st('/..%2fserver.mjs', { headers: ck }), 404); assert.equal(await st('/api/estado', { method: 'PUT', headers: ck }), 405);
  assert.equal(await st('/?token=tok-de-teste', { redirect: 'manual' }), 303);
  assert.equal((await estado()).progresso, null);
  for (const ruim of ['', 'nada', '{}', '{"tipo":"constructor"}', '{"erro":"sem login"}', '{"tipo":"portal"}']) assert.equal(cli(ruim, 'guardar').status, 1, ruim);
  assert.equal((await estado()).progresso, null, 'leitura ruim não estraga o que está guardado');
  assert.equal(cli(JSON.stringify({ resultado: JSON.stringify({ ...PORTAL, nomeDoAluno: 'Fulano' }) }), 'guardar').status, 0);
  assert.equal((await estado()).progresso.concluidos, 5); assert.ok(!fs.readFileSync(path.join(b, 'dados/estado.json'), 'utf8').includes('Fulano'), 'só guarda os campos do progresso');
  assert.equal(cli('', 'plano', '../x').status, 1); assert.equal(cli('', 'plano', 'desenvolvimento-de-software').status, 0); assert.equal((await estado()).progresso.fases.length, 6);
  assert.match(sh('desinstalar.sh').stdout, /parado/); await assert.rejects(fetch(u)); assert.ok(fs.existsSync(path.join(b, 'dados/estado.json')));
});

test('o botão da página lê o portal e o Canvas, espera o login e só aceita pedido da própria página', async t => {
  const b = fs.mkdtempSync(path.join(os.tmpdir(), 'byul-')), tok = path.join(b, 'tok'), cena = path.join(b, 'cena.json'), porta = P + 1; fs.writeFileSync(tok, 'tok-de-teste');
  const u = `http://127.0.0.1:${porta}`, h = { cookie: 'modulo=tok-de-teste', origin: u, 'content-type': 'application/json' };
  const p = spawn(process.execPath, [path.join(R, 'byupathway/server.mjs')], { env: { ...process.env, PORTA: String(porta), MODULO_PAGINA_TOKEN: tok, BYUPATHWAY_DIR: path.join(b, 'dados'), BYUPATHWAY_NAVEGADOR: path.join(R, 'tests/navegador-falso.mjs'), BYUPATHWAY_PASSO: '40', CENA: cena } });
  t.after(() => { p.kill(); fs.rmSync(b, { recursive: true, force: true }); });
  let erros = ''; p.stderr.on('data', x => { erros += x; });
  await new Promise((sim, nao) => { p.stdout.once('data', sim); p.once('exit', c => nao(new Error(`a página não subiu (saída ${c}): ${erros.slice(-400)}`))); });
  const post = async (rota, dados = {}, extra = {}) => (await fetch(u + rota, { method: 'POST', headers: { ...h, ...extra }, body: JSON.stringify(dados) })).status, estado = async () => (await fetch(`${u}/api/estado`, { headers: h })).json();
  const rodar = async c => { fs.writeFileSync(cena, JSON.stringify(c)); fs.rmSync(`${cena}.log`, { force: true }); assert.equal(await post('/api/ler'), 200); let viuEntrar = false; for (let i = 0; i < 400; i++) { const e = await estado(); viuEntrar ||= e.leitura.entrar; if (e.leitura.fase === 'parada') return { ...e, viuEntrar }; await new Promise(r => setTimeout(r, 15)); } throw new Error('não terminou'); };
  const log = () => fs.readFileSync(`${cena}.log`, 'utf8').trim().split('\n');
  assert.equal(await post('/api/ler', {}, { origin: 'http://127.0.0.1:1' }), 403); assert.equal(await post('/api/ler', {}, { cookie: '' }), 403); assert.equal(await post('/api/outra'), 404);
  assert.match((await rodar({ fechado: true })).leitura.erro, /ligue o 🤖/);
  assert.match((await rodar({ logado: false, fechou: true })).leitura.erro, /aba foi fechada/);
  const canvas = { tipo: 'canvas', cursos: Array.from({ length: 60 }, (_, i) => ({ nome: `Matéria ${i} ${'x'.repeat(140)}`, codigo: `C${i}`, inicio: null, fim: null, feitas: 0, atividades: 1, nota: null, conceito: '', tarefas: [] })) };
  const e = await rodar({ logado: true, portal: PORTAL, canvas }); assert.equal(e.leitura.erro, null); assert.equal(e.progresso.concluidos, 5); assert.ok(e.canvasEm); assert.equal(e.viuEntrar, false); assert.equal(log().at(-1), 'fechar 7');
  assert.equal(JSON.parse(fs.readFileSync(path.join(b, 'dados/estado.json'), 'utf8')).canvas.cursos.length, 60, 'leitura grande vem inteira, em pedaços');
  const l = await rodar({ logado: false, portal: PORTAL, canvas }); assert.equal(l.leitura.erro, null); assert.equal(l.viuEntrar, true);
  assert.match((await rodar({ logado: true, portal: { erro: 'mudou' }, canvas })).leitura.erro, /mudou/); assert.equal((await estado()).progresso.concluidos, 5, 'falha não apaga o que já foi lido');
  // O e-mail: desligado não é aberto; ligado aparece na página, e nunca no disco nem no que o chat consulta.
  const c = { logado: true, portal: PORTAL, canvas, email: { tipo: 'email', novos: 7, mensagens: Array.from({ length: 9 }, () => ({ assunto: 'Segredo <b>x</b>', de: 'Remetente', quando: '10:20', corpo: 'z' })) } };
  const disco = () => fs.readFileSync(path.join(b, 'dados/estado.json'), 'utf8');
  assert.deepEqual((await rodar(c)).email, { ligado: false }); assert.ok(!log().includes('outlook'));
  assert.equal(await post('/api/email', { ligado: 'sim' }), 400); assert.equal(await post('/api/email', { ligado: true }, { origin: 'http://127.0.0.1:1' }), 403); assert.equal(await post('/api/email', { ligado: true }), 200);
  const m = await rodar(c); assert.equal(m.email.novos, 7); assert.equal(m.email.mensagens.length, 5); assert.deepEqual(m.email.mensagens[0], { assunto: 'Segredo <b>x</b>', de: 'Remetente', quando: '10:20' }); assert.equal(log().at(-1), 'fechar 7');
  const cli = spawnSync(process.execPath, [path.join(R, 'byupathway/cli.mjs'), 'estado'], { env: { ...process.env, BYUPATHWAY_DIR: path.join(b, 'dados') }, encoding: 'utf8' });
  assert.equal(cli.status, 0); assert.ok(!/Segredo|Remetente/.test(cli.stdout + disco()));
  // Os enviados: a espera aparece com o nome na página, e no disco fica só o código embaralhado.
  const ontem = new Date(Date.now() - 864e5).toISOString(), env = { ...c, enviados: { tipo: 'enviados', enviados: [{ conversa: 'CONVERSA-1', para: 'Fulana de Tal', assunto: 'Assunto secreto', em: ontem }] }, email: { ...c.email, caixa: [] } };
  const esperando = (await rodar(env)).acoes.find(a => a.tipo === 'esperando'); assert.equal(esperando.para, 'Fulana de Tal'); assert.equal(log().at(-1), 'fechar 7');
  const chat = () => spawnSync(process.execPath, [path.join(R, 'byupathway/cli.mjs'), 'estado'], { env: { ...process.env, BYUPATHWAY_DIR: path.join(b, 'dados') }, encoding: 'utf8' }).stdout;
  assert.match(chat(), /"esperando"/); assert.ok(!/Fulana|secreto|CONVERSA/.test(chat() + disco()));
  const semEnviados = await rodar({ ...env, enviados: { erro: 'mudou' } }); assert.equal(semEnviados.email.novos, 7); assert.equal(semEnviados.acoes.find(a => a.tipo === 'esperando').para, 'Fulana de Tal');
  assert.equal((await rodar({ ...env, email: { ...c.email, caixa: [{ conversa: 'CONVERSA-1', em: new Date().toISOString(), nova: true }] } })).acoes.find(a => a.tipo === 'respondeu').para, 'Fulana de Tal');
  assert.equal(await post('/api/dispensar', { codigo: '../x' }), 400); assert.equal(await post('/api/dispensar', { codigo: esperando.codigo }, { origin: 'http://127.0.0.1:1' }), 403); assert.equal(await post('/api/dispensar', { codigo: esperando.codigo }), 200);
  assert.ok(!(await rodar(env)).acoes.some(a => a.codigo === esperando.codigo), 'dispensada não volta'); assert.equal(await post('/api/reuniao'), 400);
  for (const [extra, aviso] of [[{ emailFechado: true }, /Entre no e-mail/], [{ email: { erro: 'mudou' } }, /Não consegui/]]) { const r = await rodar({ ...c, ...extra }); assert.match(r.email.aviso, aviso); assert.equal(r.leitura.erro, null); assert.equal(r.progresso.concluidos, 5); assert.equal(r.email.mensagens, undefined); assert.equal(log().at(-1), 'fechar 7'); }
  assert.equal(await post('/api/email', { ligado: false }), 200); assert.deepEqual((await estado()).email, { ligado: false }); assert.ok(!/espera|codigo": "[0-9a-f]{24}/.test(disco()), 'desligar apaga as conversas');
  assert.equal(await post('/api/abrir', { lugar: 'email' }), 200); assert.equal(log().at(-1), 'outlook');
  // A conta: sem ela a leitura vale; com ela, o valor vai à página e não ao chat.
  assert.equal((await estado()).conta, null); const comConta = await rodar({ logado: true, portal: PORTAL, canvas, conta: { tipo: 'conta', moeda: 'R$', saldo: 987.65, pendente: 0, desconto: 0, cartao: '4111' } });
  assert.equal(comConta.conta.saldo, 987.65); assert.equal(comConta.acoes[0].valor, 987.65); assert.ok(!disco().includes('4111')); assert.match(chat(), /"pagar"/); assert.ok(!chat().includes('987')); assert.equal((await rodar({ logado: true, portal: PORTAL, canvas })).conta.saldo, 987.65, 'falha não apaga');
  assert.equal(await post('/api/paguei', {}, { origin: 'http://127.0.0.1:1' }), 403); assert.equal(await post('/api/paguei'), 200); assert.ok(!(await estado()).acoes.some(x => x.tipo === 'pagar')); assert.equal(await post('/api/abrir', { lugar: 'conta' }), 200);
  // A reunião: sem matéria não guarda; com ela, a página sabe quando é e o link abre sem aparecer no que ela ou o chat leem.
  assert.equal(await post('/api/encontro', { texto: CARTAO }), 400); assert.equal(await post('/api/abrir', { lugar: 'encontro' }), 400);
  const cedo = new Date(Date.now() - 5 * 864e5).toISOString(), tarde = new Date(Date.now() + 30 * 864e5).toISOString();
  await rodar({ logado: true, portal: PORTAL, canvas: { tipo: 'canvas', cursos: [{ ...canvas.cursos[0], codigo: 'PC102', inicio: cedo, fim: tarde }] } });
  assert.equal(await post('/api/encontro', { texto: 'oi' }), 400); assert.equal(await post('/api/encontro', { texto: CARTAO }, { origin: 'http://127.0.0.1:1' }), 403); assert.equal(await post('/api/encontro', { texto: CARTAO }), 200);
  const comReuniao = await estado(); assert.equal(comReuniao.encontro.temLink, true); assert.equal(comReuniao.encontro.com, 'Ana Souza e Rui Souza'); assert.ok(!/zoom|segredo/.test(JSON.stringify(comReuniao) + chat())); assert.ok(!chat().includes('Ana Souza'));
  assert.equal(await post('/api/abrir', { lugar: 'encontro' }), 200); assert.equal(log().at(-1), 'abrir nova'); assert.equal(await post('/api/encontro', { apagar: true }), 200); assert.equal((await estado()).encontro, null); assert.ok(!disco().includes('zoom'));
  assert.equal(await post('/api/plano', { id: '../x' }), 400); assert.equal(await post('/api/plano', { id: 'desenvolvimento-de-software' }), 200); assert.equal((await estado()).progresso.comPlano, true);
  assert.equal(await post('/api/adiantar', { sim: 'x' }), 400); assert.equal(await post('/api/adiantar', { sim: true }), 200); assert.equal((await estado()).progresso.previsao.adiantar, true);
  assert.equal(await post('/api/ritmo', { creditos: 50 }), 400); assert.equal(await post('/api/ritmo', { creditos: 6 }), 200); assert.equal((await estado()).progresso.previsao.ritmo, 6);
  assert.equal(await post('/api/abrir', { lugar: 'https://x' }), 400); assert.equal(await post('/api/abrir', { lugar: 'portal' }), 200); assert.equal(await post('/api/abrir', { lugar: 'matricula' }), 200); assert.equal(log().at(-1), 'abrir nova');
});
