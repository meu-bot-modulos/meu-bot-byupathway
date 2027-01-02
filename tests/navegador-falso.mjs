// Faz as vezes do navegador-mcp.mjs do app: mesma conversa por linha, com o portal e o Canvas de mentira.
import fs from 'node:fs'; import readline from 'node:readline';
const cena = JSON.parse(fs.readFileSync(process.env.CENA, 'utf8')); let url = '', guardado = '', logado = cena.logado, sondas = 0;
const LOGIN = 'https://login.exemplo/entrar', reg = x => fs.appendFileSync(`${process.env.CENA}.log`, `${x}\n`);
const acoes = {
  abrir: a => { if (a.url.includes('byupathway.edu')) reg('portal'); reg(`abrir ${a.nova ? 'nova' : a.aba}`); if (a.url.includes('outlook')) reg('outlook'); url = (a.url.includes('outlook') && cena.emailFechado) || (cena.pede && a.url.includes(cena.pede)) ? LOGIN : logado ? a.url.replace('secure/student/loginstu.aspx', '') : LOGIN; return { aba: 7, url }; },
  abas: () => { if (cena.fechou) return { abas: [] }; if (++sondas > 2 && !cena.emailFechado && !cena.nuncaEntra) { logado = true; url = 'https://portal.byupathway.edu/CMCPortal/'; } return { abas: [{ aba: 7, url, carregando: false }] }; },
  js: a => { if (a.codigo.includes('about:blank')) { reg('em branco'); url = 'about:blank'; return { resultado: 'ok' }; } const m = a.codigo.match(/^window\.__byu\.slice\((\d+), (\d+)\)$/); if (m) return { resultado: guardado.slice(+m[1], +m[2]) }; guardado = JSON.stringify(url.includes('accountInformation') ? cena.conta || { erro: 'sem conta' } : url.includes('sentitems') ? cena.enviados : url.includes('outlook') ? cena.email : url.includes('instructure') ? cena.canvas : cena.portal); return { resultado: String(guardado.length) }; },
  fechar: a => { reg(`fechar ${a.aba}`); return { ok: true }; },
};
readline.createInterface({ input: process.stdin }).on('line', l => {
  const { id, params: p } = JSON.parse(l); let r;
  try { if (cena.fechado) throw new Error('o Navegador do dono está fechado: abra'); r = { content: [{ type: 'text', text: JSON.stringify(acoes[p.name](p.arguments)) }] }; }
  catch (e) { r = { isError: true, content: [{ type: 'text', text: `Erro: ${e.message}` }] }; }
  console.log(JSON.stringify({ jsonrpc: '2.0', id, result: r }));
});
