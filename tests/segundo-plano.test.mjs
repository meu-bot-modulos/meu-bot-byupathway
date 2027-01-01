// A agenda, as tarefas que entram sozinhas e a leitura em segundo plano. Dados inventados.
import test from 'node:test'; import assert from 'node:assert/strict'; import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import vm from 'node:vm'; import { spawn, spawnSync } from 'node:child_process'; import { fileURLToPath } from 'node:url';
import { abertura, horaDeLer } from '../byupathway/agenda.mjs'; import { avisosDoApp, proximasAcoes, resumo } from '../byupathway/dados.mjs';
const R = fileURLToPath(new URL('..', import.meta.url)), H = 36e5, ms = Date.parse;
const mat = (codigo, creditos, ganhos, periodo = '') => ({ codigo, nome: `Matéria ${codigo}`, creditos, ganhos, nota: ganhos ? 'A' : '', periodo });
const PORTAL = { tipo: 'portal', programa: 'PathwayConnect', total: 4, concluidosNoPortal: 3, grupos: [{ nome: 'Program Specific Courses', necessarios: 4, concluidos: 3 }], materias: [mat('PC101', 3, 3), mat('PC102', 1, 0, '27B1')], eletivas: [], turmas: [{ codigo: 'PC102', periodo: '27B1', turma: '1', inicio: '2027-01-04', fim: '2027-02-20' }] };
const aula = (extra = {}) => ({ id: 77, nome: 'Matéria PC102', codigo: 'PC102-PT.001', inicio: '2027-01-02T00:00:00Z', fim: '2027-02-20T00:00:00Z', feitas: 0, atividades: 9, nota: null, conceito: '', tarefas: [], avisos: [], ...extra });
const ver = (estado, t) => proximasAcoes(resumo(estado, ms(t)), estado, undefined, ms(t)), tipo = (l, x) => l.find(a => a.tipo === x);

test('o Canvas abre no sábado 00:00 UTC antes das aulas', () => {
  for (const d of ['2027-01-04', '2027-01-02T00:00:00Z', '2027-01-08', '2027-01-04T07:00:00Z']) assert.equal(abertura(d), '2027-01-02T00:00:00.000Z', d);
  assert.equal(abertura('2027-01-01'), '2026-12-26T00:00:00.000Z'); assert.equal(abertura('x'), null);
});

test('a tarefa de abrir o Canvas entra pela data, sem leitura, e sai com "Já vi"', () => {
  const e = { portal: PORTAL, reuniao: ['2027-1'] };
  assert.equal(tipo(ver(e, '2027-01-01T23:59:00Z'), 'abriu'), undefined, 'antes da hora');
  const a = tipo(ver(e, '2027-01-02T00:01:00Z'), 'abriu'); assert.equal(a.curso, null); assert.equal(a.nome, 'Matéria PC102');
  assert.equal(tipo(ver({ ...e, vistos: [a.chave] }, '2027-01-02T00:01:00Z'), 'abriu'), undefined);
  const lido = em => ({ ...e, canvas: { cursos: [], fechados: 1, em } });
  assert.equal(tipo(ver(lido('2027-01-02T00:30:00Z'), '2027-01-02T01:00:00Z'), 'abriu'), undefined, 'lido depois da hora e ainda fechado');
  assert.ok(tipo(ver(lido('2027-01-01T12:00:00Z'), '2027-01-02T01:00:00Z'), 'abriu'), 'fechado antes da hora não conta');
  const aberta = { ...e, canvas: { cursos: [aula()], fechados: 0, em: '2027-01-02T00:30:00Z' } }, b = tipo(ver(aberta, '2027-01-02T01:00:00Z'), 'abriu');
  assert.equal(b.curso, 77); assert.equal(b.chave, a.chave, 'quem já viu não vê de novo depois da leitura'); assert.equal(tipo(ver(aberta, '2027-01-17T01:00:00Z'), 'abriu'), undefined, 'duas semanas depois');
});

test('aviso novo vira tarefa até ser lido, sem repetir a de abrir o Canvas', () => {
  const avisos = [{ titulo: 'Semana 1', em: '2027-01-04T10:00:00Z', lido: false }, { titulo: 'Boas-vindas', em: '2027-01-02T10:00:00Z', lido: false }], e = a => ({ portal: PORTAL, vistos: ['PC102 2027-01-02'], canvas: { cursos: [aula({ avisos: a })], em: '2027-01-05T00:00:00Z' } }), t = '2027-01-05T01:00:00Z';
  const x = tipo(ver(e(avisos), t), 'aviso'); assert.deepEqual([x.titulo, x.outros, x.curso], ['Semana 1', 1, 77]);
  assert.equal(tipo(ver(e(avisos.map(a => ({ ...a, lido: true }))), t), 'aviso'), undefined); assert.equal(tipo(ver(e(null), t), 'aviso'), undefined);
  assert.deepEqual(ver({ ...e(avisos), vistos: [] }, t).map(a => a.tipo).filter(a => ['abriu', 'aviso'].includes(a)), ['abriu']);
});

test('a agenda lê a cada 6 horas e logo depois da abertura, nunca antes da primeira leitura da pessoa', () => {
  const t = ms('2027-01-02T12:00:00Z'), h = (ultima, extra = {}) => horaDeLer({ ligado: true, ultima, ...extra }, t);
  assert.equal(h(null), false); assert.equal(h('2027-01-02T07:00:00Z'), false); assert.equal(h('2027-01-02T05:59:00Z'), true); assert.equal(h('2027-01-02T05:59:00Z', { ligado: false }), false);
  assert.equal(h('2027-01-02T05:59:00Z', { depoisDe: '2027-01-02T12:10:00Z' }), false); assert.equal(horaDeLer({ ligado: true, ultima: '2027-01-02T05:59:00Z' }, t, H), false, 'desvio');
  const abre = { aberturas: ['2027-01-02T11:45:00Z'] }; assert.equal(h('2027-01-02T11:00:00Z', abre), true); assert.equal(h('2027-01-02T11:56:00Z', abre), false, 'já leu depois de abrir');
});

test('a coleta do Canvas: segue as páginas, traz semanas e avisos e conta a matéria fechada', async () => {
  const rotas = [], agora = Date.now(), d = n => new Date(agora + n * 24 * H).toISOString(), curso = { id: 77, name: 'PC102', course_code: 'PC102', term: { start_at: d(-1), end_at: d(40) } };
  const tarefas = Array.from({ length: 130 }, (_, i) => ({ id: i + 1, name: `T${i + 1}`, due_at: d(2), ...(i === 1 ? { quiz_id: 5 } : {}) })); tarefas[2].submission = { workflow_state: 'graded' };
  const fetch = async (rota, o) => {
    rotas.push([rota, o.method]); let corpo = [], link = '';
    if (rota.includes('/modules')) corpo = [{ name: 'Semana 1', items: [{ type: 'Assignment', content_id: 1 }, { type: 'Quiz', content_id: 5 }, { type: 'Page' }] }];
    else if (rota.includes('/announcements')) corpo = [{ title: 'Oi', posted_at: d(0), read_state: 'unread', message: 'CORPO' }];
    else if (rota.includes('/assignments')) { corpo = rota.includes('page=2') ? tarefas.slice(100) : tarefas.slice(0, 100); if (!rota.includes('page=2')) link = '<https://canvas.exemplo/api/v1/courses/77/assignments?page=2>; rel="next", <https://fora.exemplo/x>; rel="last"'; }
    else corpo = [curso, { id: 78, access_restricted_by_date: true }];
    return { ok: true, text: async () => `while(1);${JSON.stringify(corpo)}`, headers: { get: () => link } };
  };
  const r = JSON.parse(await vm.runInNewContext(fs.readFileSync(path.join(R, 'byupathway/coletar/canvas.js'), 'utf8'), { fetch, URL, Date, location: { href: 'https://canvas.exemplo/', origin: 'https://canvas.exemplo' } })), c = r.cursos[0];
  assert.equal(r.fechados, 1); assert.equal(c.tarefas.length, 129); assert.deepEqual(c.tarefas.slice(0, 3).map(t => [t.nome, t.semana]), [['T1', 'Semana 1'], ['T2', 'Semana 1'], ['T4', '']]);
  assert.deepEqual(c.avisos.map(a => [a.titulo, a.lido]), [['Oi', false]]); assert.ok(!JSON.stringify(r).includes('CORPO')); assert.ok(rotas.every(([, m]) => m === undefined), 'só GET');
});

test('em segundo plano: não espera login, não mostra erro, sai do site antes de fechar e não insiste', async () => {
  const b = fs.mkdtempSync(path.join(os.tmpdir(), 'byus-')), tok = path.join(b, 'tok'), cena = path.join(b, 'cena.json'), porta = 18897, arq = path.join(b, 'dados/estado.json'); fs.writeFileSync(tok, 'tok');
  const velho = new Date(Date.now() - 7 * H).toISOString(), por = e => { fs.mkdirSync(path.dirname(arq), { recursive: true }); fs.writeFileSync(arq, JSON.stringify({ auto: true, portal: { ...PORTAL, em: velho }, canvas: { cursos: [], fechados: 0, em: velho }, ...e })); };
  const disco = () => JSON.parse(fs.readFileSync(arq, 'utf8')), log = () => { try { return fs.readFileSync(`${cena}.log`, 'utf8').trim().split('\n'); } catch { return []; } }, espera = async (f, oque) => { for (let i = 0; i < 400; i++) { if (f()) return; await new Promise(r => setTimeout(r, 15)); } throw new Error(`não aconteceu: ${oque}`); };
  const canvas = { tipo: 'canvas', fechados: 0, cursos: [aula({ inicio: new Date(Date.now() - 24 * H).toISOString(), fim: new Date(Date.now() + 24 * H).toISOString(), avisos: [{ titulo: 'Título reservado', em: velho, lido: false }] })] };
  const por2 = c => { fs.rmSync(`${cena}.log`, { force: true }); fs.writeFileSync(cena, JSON.stringify({ logado: true, portal: PORTAL, canvas, ...c })); };
  por2({ nuncaEntra: true, pede: 'byupathway.edu' }); por({});
  const p = spawn(process.execPath, [path.join(R, 'byupathway/server.mjs')], { env: { ...process.env, PORTA: String(porta), MODULO_PAGINA_TOKEN: tok, BYUPATHWAY_DIR: path.join(b, 'dados'), BYUPATHWAY_NAVEGADOR: path.join(R, 'tests/navegador-falso.mjs'), BYUPATHWAY_PASSO: '10', BYUPATHWAY_RELOGIO: '30', CENA: cena } });
  const origem = `http://127.0.0.1:${porta}`, auth = { authorization: 'Bearer tok' }, estado = async () => (await fetch(`${origem}/api/estado`, { headers: auth })).json(), post = async (rota, corpo = {}) => (await fetch(origem + rota, { method: 'POST', headers: { ...auth, origin: origem, 'content-type': 'application/json' }, body: JSON.stringify(corpo) })).status;
  try {
    // O desvio vai até 20 min, e 7 h já passam das 6 h com ele. O portal pede senha: o Canvas é lido assim mesmo.
    await espera(() => log().includes('fechar 7'), 'a leitura sozinha'); await espera(() => disco().entrar?.length, 'anotar o login');
    assert.deepEqual(log().slice(-2), ['em branco', 'fechar 7']); assert.deepEqual(disco().entrar, ['portal']); assert.equal(disco().canvas.cursos.length, 1); assert.equal(disco().portal.em, velho);
    const e = await estado(); assert.equal(e.leitura.erro, null); assert.deepEqual(tipo(e.acoes, 'entrar').onde, ['portal']);
    const antes = log().length; await new Promise(r => setTimeout(r, 200)); assert.equal(log().length, antes, 'não insiste');
    const chat = spawnSync(process.execPath, [path.join(R, 'byupathway/cli.mjs'), 'estado'], { env: { ...process.env, BYUPATHWAY_DIR: path.join(b, 'dados') }, encoding: 'utf8' }).stdout; assert.ok(!chat.includes('Título reservado')); assert.match(chat, /"abriu"/);
    for (const [lugar, s] of [['avisos:77', 200], ['programa:77', 200], ['avisos:78', 400], ['avisos:77/../x', 400]]) assert.equal(await post('/api/abrir', { lugar }), s, lugar);
    const { chave } = tipo(e.acoes, 'abriu'); assert.equal(await post('/api/vi', { chave }), 200); assert.equal(await post('/api/vi', { chave: 'outra' }), 400); assert.equal(tipo((await estado()).acoes, 'abriu'), undefined); assert.ok(tipo((await estado()).acoes, 'aviso'));
    // A pessoa entra e clica em Atualizar: a tarefa some.
    por2({}); assert.equal(await post('/api/ler'), 200); await espera(() => log().includes('fechar 7'), 'a leitura da pessoa'); assert.deepEqual(disco().entrar, []);
    // Na leitura seguinte, o site que pediu a senha é pulado e o outro continua em dia.
    por2({ nuncaEntra: true, pede: 'byupathway.edu' }); por({ entrar: ['portal'] }); await espera(() => log().includes('fechar 7'), 'a leitura só do Canvas'); assert.ok(!log().includes('portal')); assert.equal(disco().canvas.cursos.length, 1);
    // Navegador fechado: nada aparece, e há uma pausa até a próxima tentativa.
    por2({ fechado: true }); por({}); await espera(() => disco().depoisDe, 'a pausa'); assert.equal((await estado()).leitura.erro, null); assert.ok(ms(disco().depoisDe) > Date.now() + 20 * 60_000);
    por2({}); assert.equal(await post('/api/auto', { ligado: false }), 200); await new Promise(r => setTimeout(r, 150)); assert.deepEqual(log(), [], 'desligado não lê'); assert.equal(await post('/api/auto', { ligado: 1 }), 400);
  } finally { p.kill(); fs.rmSync(b, { recursive: true, force: true }); }
});

test('avisos do app: Canvas aberto, prazo de 24 horas e aviso novo; id firme, três no máximo, sem dado pessoal', () => {
  const avisar = (estado, t) => avisosDoApp(resumo(estado, ms(t)), estado, ms(t)), base = { portal: PORTAL, reuniao: ['2027-1'] };
  assert.deepEqual(avisosDoApp(resumo({}), {}), []); assert.deepEqual(avisar(base, '2027-01-01T23:59:00Z'), [], 'antes de abrir');
  const a = avisar(base, '2027-01-02T00:01:00Z'); assert.equal(a.length, 1); assert.match(a[0].texto, /O Canvas de Matéria PC102 abriu/);
  const tarefas = [['Lição 1', '2027-01-10T05:00:00Z'], ['Lição 2', '2027-01-10T06:00:00Z'], ['Passou', '2027-01-09T00:00:00Z'], ['Longe', '2027-01-12T00:00:00Z']].map(([nome, prazo]) => ({ nome, prazo }));
  const e = { ...base, vistos: ['PC102 2027-01-02'], conta: { saldo: 987, moeda: 'BRL', em: '2027-01-09T00:00:00Z' }, canvas: { fechados: 0, em: '2027-01-09T00:00:00Z', cursos: [aula({ tarefas, nota: 73, avisos: [{ titulo: 'Recado da Fulana', em: '2027-01-08T00:00:00Z', lido: false }] })] } };
  const l = avisar(e, '2027-01-09T12:00:00Z'); assert.deepEqual(l.map(x => x.id.split(':')[0]), ['prazo', 'prazo', 'aviso']); assert.match(l[0].texto, /Lição 1/);
  assert.deepEqual(avisar(e, '2027-01-09T18:00:00Z').map(x => x.id), l.map(x => x.id), 'o mesmo aviso mantém o id');
  assert.doesNotMatch(JSON.stringify(l), /Fulana|987|73/); for (const x of l) assert.match(x.id, /^[A-Za-z0-9][A-Za-z0-9._:-]{0,79}$/);
});

test('avisos do app: só com o token, e o manifesto os declara', async () => {
  assert.equal(JSON.parse(fs.readFileSync(path.join(R, 'modulos.json'), 'utf8')).modulos[0].avisos, true);
  const b = fs.mkdtempSync(path.join(os.tmpdir(), 'byu-av-')), tok = path.join(b, 'token'), porta = 20000 + Math.floor(Math.random() * 20000); fs.writeFileSync(tok, 'segredo-de-teste');
  const p = spawn(process.execPath, [path.join(R, 'byupathway/server.mjs')], { env: { ...process.env, PORTA: String(porta), MODULO_PAGINA_TOKEN: tok, BYUPATHWAY_DIR: path.join(b, 'dados') }, stdio: ['ignore', 'pipe', 'inherit'] });
  try {
    await new Promise(r => p.stdout.once('data', r)); const u = `http://127.0.0.1:${porta}/__meu-bot/avisos`;
    assert.equal((await fetch(u)).status, 403);
    const r = await fetch(u, { headers: { authorization: 'Bearer segredo-de-teste' } }); assert.equal(r.status, 200); assert.deepEqual(await r.json(), { avisos: [] });
  } finally { p.kill(); fs.rmSync(b, { recursive: true, force: true }); }
});
