// A página do módulo (contrato do modulos.json do meu-bot), só em 127.0.0.1. Os POSTs só valem vindos da própria página.
//   pelo meu-bot: o instalar.sh sobe com MODULO_PAGINA_TOKEN e PORTA
//   sozinho:      node byupathway/server.mjs
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path'; import crypto from 'node:crypto'; import { fileURLToPath } from 'node:url';
import { apagarReuniao, avisosDoApp, dispensar, escolherAdiantar, escolherAuto, escolherEmail, escolherPlano, escolherRitmo, escolheuReuniao, guardarReuniao, jaPaguei, jaVi, ler, proximasAcoes, resumo } from './dados.mjs'; import { abrir, cancelar, comecar, email, nomes, situacao, vigiar } from './leitura.mjs';

const UI = path.join(path.dirname(fileURLToPath(import.meta.url)), 'ui');
const PORTA = Number(process.env.PORTA || 8895), TOKEN_ARQ = process.env.MODULO_PAGINA_TOKEN || '';
const TIPOS = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8' };
const CSP = "default-src 'none'; script-src 'self'; style-src 'self'; connect-src 'self'; base-uri 'none'; form-action 'none'";

const json = (res, status, o) => { res.writeHead(status, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', 'x-content-type-options': 'nosniff' }); res.end(JSON.stringify(o)); };
const tokenAtual = () => { try { return fs.readFileSync(TOKEN_ARQ, 'utf8').trim() || null; } catch { return null; } };
const igual = (a, b) => typeof a === 'string' && typeof b === 'string' && Buffer.byteLength(a) === Buffer.byteLength(b) && crypto.timingSafeEqual(Buffer.from(a), Buffer.from(b));
const cookieDe = req => String(req.headers.cookie || '').split(';').map(p => p.trim()).find(p => p.startsWith('modulo='))?.slice(7);

async function corpo(req) {
  let s = ''; for await (const c of req) { s += c; if (s.length > 2000) return null; }
  try { const o = JSON.parse(s || '{}'); return o && typeof o === 'object' ? o : null; } catch { return null; }
}
const ACOES = {
  '/api/ler': () => { comecar(); },
  '/api/parar': () => { cancelar(); },
  '/api/plano': c => escolherPlano(c.id),
  '/api/ritmo': c => escolherRitmo(c.creditos),
  '/api/adiantar': c => escolherAdiantar(c.sim),
  '/api/email': c => escolherEmail(c.ligado),
  '/api/auto': c => escolherAuto(c.ligado),
  '/api/vi': c => jaVi(c.chave),
  '/api/dispensar': c => dispensar(c.codigo),
  '/api/reuniao': () => escolheuReuniao(),
  '/api/paguei': () => jaPaguei(),
  '/api/encontro': c => (c.apagar === true ? apagarReuniao() : guardarReuniao(c.texto)),
  '/api/abrir': c => abrir(c.lugar),
};

const servidor = http.createServer(async (req, res) => {
  try {
    const u = new URL(req.url, 'http://127.0.0.1'), rota = u.pathname;
    if (!/^(127\.0\.0\.1|localhost)(:\d+)?$/.test(req.headers.host || '')) return json(res, 403, { erro: 'só em 127.0.0.1' });
    if (TOKEN_ARQ) {
      const t = tokenAtual(), naUrl = u.searchParams.get('token');
      if (t === null) return json(res, 403, { erro: 'sem token' });
      if (igual(naUrl, t)) { // tira o token do endereço e segue pelo cookie
        u.searchParams.delete('token');
        res.writeHead(303, { location: u.pathname.replace(/^\/+/, '/') + u.search, 'set-cookie': `modulo=${t}; HttpOnly; SameSite=Strict; Path=/`, 'cache-control': 'no-store' });
        return res.end();
      }
      const auth = String(req.headers.authorization || '');
      if (!igual(cookieDe(req), t) && !igual(auth.replace(/^Bearer /, ''), t)) return json(res, 403, { erro: 'sem token' });
    }
    if (req.method === 'POST') {
      if (req.headers.origin !== `http://${req.headers.host}`) return json(res, 403, { erro: 'origem recusada' });
      if (!/^application\/json\b/.test(req.headers['content-type'] || '')) return json(res, 415, { erro: 'só JSON' });
      if (!Object.hasOwn(ACOES, rota)) return json(res, 404, { erro: 'não existe' });
      const c = await corpo(req); if (!c) return json(res, 400, { erro: 'pedido inválido' });
      try { await ACOES[rota](c); return json(res, 200, { ok: true }); } catch (e) { return json(res, 400, { erro: e.message }); }
    }
    if (req.method !== 'GET') return json(res, 405, { erro: 'método' });
    if (rota === '/api/estado') return json(res, 200, (r => ({ ...r, acoes: proximasAcoes(r, ler(), nomes()), leitura: situacao(), email: email() }))(resumo()));
    if (rota === '/__meu-bot/avisos') return json(res, 200, { avisos: avisosDoApp() });
    const nome = rota === '/' ? 'index.html' : rota.slice(1), arq = path.join(UI, nome);
    if (!/^[a-z0-9-]+\.(html|js|css)$/.test(nome) || !fs.existsSync(arq)) return json(res, 404, { erro: 'não existe' });
    res.writeHead(200, { 'content-type': TIPOS[path.extname(nome)], 'cache-control': 'no-store', 'x-content-type-options': 'nosniff', 'content-security-policy': CSP, 'referrer-policy': 'no-referrer' });
    fs.createReadStream(arq).pipe(res);
  } catch (e) { console.log('ERRO', e.message); json(res, 500, { erro: e.message }); }
});
for (const s of ['SIGTERM', 'SIGINT']) process.on(s, () => process.exit(0));
servidor.listen(PORTA, '127.0.0.1', () => { vigiar(); console.log(`BYU-Pathway em http://127.0.0.1:${PORTA}`); });
