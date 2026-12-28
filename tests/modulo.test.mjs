import test from 'node:test'; import assert from 'node:assert/strict'; import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import { spawnSync } from 'node:child_process'; import { fileURLToPath } from 'node:url';
const R = fileURLToPath(new URL('..', import.meta.url)), l = f => fs.readFileSync(path.join(R, f), 'utf8'), P = 18895;

test('id, porta e versão batem entre os arquivos', () => {
  const m = JSON.parse(l('modulos.json')).modulos[0];
  assert.match(l('byupathway/config.sh'), new RegExp(`^ID=${m.id}$`, 'm'));
  assert.ok(l('byupathway/config.sh').includes(`:-${m.pagina.porta}}`));
  assert.ok(l('byupathway/server.mjs').includes(`|| ${m.pagina.porta})`));
  assert.equal(JSON.parse(l('package.json')).version, m.versao);
});

test('liga, protege as rotas, anota o acesso e desliga sem apagar os dados', async t => {
  const b = fs.mkdtempSync(path.join(os.tmpdir(), 'byup-')), dir = path.join(b, 'mod'); fs.mkdirSync(dir);
  fs.writeFileSync(path.join(dir, 'pagina.token'), 'tok-de-teste\n'); fs.writeFileSync(path.join(dir, 'opcoes.json'), JSON.stringify({ EMAIL: 'aluno@exemplo.test' }));
  const env = { ...process.env, MODULO_DIR: dir, MODULO_PAGINA_TOKEN: path.join(dir, 'pagina.token'), MODULO_OPCOES: path.join(dir, 'opcoes.json'), PORTA_DE_TESTE: String(P), BYUPATHWAY_DIR: path.join(b, 'dados') };
  const sh = f => spawnSync('sh', [path.join(R, 'byupathway', f)], { env, encoding: 'utf8' }), cli = (...a) => spawnSync(process.execPath, [path.join(R, 'byupathway/cli.mjs'), ...a], { env, encoding: 'utf8' });
  t.after(() => { sh('desinstalar.sh'); fs.rmSync(b, { recursive: true, force: true }); });
  const i = sh('instalar.sh'); assert.equal(i.status, 0, i.stdout + i.stderr); assert.match(sh('testar.sh').stdout, /teste=ok/);
  const u = `http://127.0.0.1:${P}`, ck = { cookie: 'modulo=tok-de-teste' }, st = async (rota, o) => (await fetch(u + rota, o)).status, estado = async () => (await fetch(`${u}/api/estado`, { headers: ck })).json();
  assert.equal(await st('/'), 403); assert.equal(await st('/api/estado'), 403); assert.equal(await st('/', { headers: ck }), 200); assert.equal(await st('/..%2fserver.mjs', { headers: ck }), 404); assert.equal(await st('/api/estado', { method: 'POST', headers: ck }), 405);
  assert.equal(await st('/?token=tok-de-teste', { redirect: 'manual' }), 303);
  assert.deepEqual(await estado(), { acesso: null, email: 'aluno@exemplo.test' });
  assert.equal(cli('acesso', 'talvez').status, 1); assert.equal(cli('acesso', 'entrou').status, 0); assert.equal((await estado()).acesso.situacao, 'entrou');
  assert.match(sh('desinstalar.sh').stdout, /parado/); await assert.rejects(fetch(u)); assert.ok(fs.existsSync(path.join(b, 'dados/estado.json')));
});
