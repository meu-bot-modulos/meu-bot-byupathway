// A leitura que o botão da página faz: abre uma aba, lê o portal, o Canvas e (se a pessoa ligou) o e-mail com os scripts de coletar/ e fecha a aba.
// Com Atualizar sozinho ligado, a mesma leitura roda em segundo plano (agenda.mjs), sem esperar login nem mostrar erro.
// Só lê. Quem entra na conta é a pessoa: se o site pedir login, a aba fica aberta e a leitura continua quando ela entrar.
import fs from 'node:fs'; import { DE_NOVO, horaDeLer } from './agenda.mjs'; import { anotarAuto, cursoConhecido, emailLigado, faltaEntrar, linkDaReuniao, guardar, guardarEspera, limparEmail, paraAgenda } from './dados.mjs'; import { conectar } from './navegador.mjs';

const PORTAL = 'https://portal.byupathway.edu/CMCPortal/', CANVAS = 'https://byupw.instructure.com/', EMAIL = 'https://outlook.cloud.microsoft/mail/';
export const LUGARES = { desconto: `${PORTAL}secure/links/p1000_PW_ENG.aspx?sm=13`, conta: `${PORTAL}secure/Student/Fin/accountInformation.aspx?sm=12`, portal: `${PORTAL}secure/student/loginstu.aspx`, canvas: CANVAS, email: EMAIL, enviados: `${EMAIL}sentitems`, matricula: `${PORTAL}secure/Student/Reg/OnlineRegStep1.aspx`, reunioes: `${PORTAL}secure/links/p1011_PW_ENG.aspx?sm=5` };
const PASSO = Number(process.env.BYUPATHWAY_PASSO || 2000), ESPERA_LOGIN = 10 * 60_000, ESPERA_SOZINHO = 10 * PASSO, RELOGIO = Number(process.env.BYUPATHWAY_RELOGIO || 5 * 60_000), PEDACO = 7000;
const coletor = nome => fs.readFileSync(new URL(`./coletar/${nome}.js`, import.meta.url), 'utf8').trim().replace(/;$/, '');
const pausa = ms => new Promise(r => setTimeout(r, ms));
/** Em segundo plano, o site pediu a senha: fica para a pessoa. */
class PedeLogin extends Error {}
const dentro = (url, base) => url.startsWith(base) && !/login/i.test(url.split('?')[0]);

// fase: parada | portal | canvas | email · entrar: a aba está na tela de login, esperando a pessoa · sozinho: leitura em segundo plano
const PARADA = { fase: 'parada', entrar: false, erro: null, sozinho: false };
let estado = { ...PARADA }, nav = null, parar = false;
export const situacao = () => ({ ...estado });

// Os e-mails novos ficam só aqui, na memória: { novos, mensagens, em } ou { aviso }. Não vão para o disco nem para o chat.
let correio = null, conversas = new Map();
/** Com quem são as conversas à espera (código → para, assunto): também só na memória. */
export const nomes = () => (emailLigado() ? conversas : (conversas = new Map()));
export const email = () => { if (!emailLigado()) correio = null; return { ligado: emailLigado(), ...correio }; };

async function ler(aba, nome) {
  const js = async codigo => (await nav.chamar('js', { aba, codigo })).resultado;
  // O Navegador corta respostas grandes: o resultado fica na aba e vem em pedaços.
  const tamanho = Number(await js(`Promise.resolve(${coletor(nome)}).then(r => { window.__byu = r; return String(r.length); })`));
  if (!Number.isInteger(tamanho) || tamanho < 1 || tamanho > 500_000) throw new Error('A leitura veio vazia. Tente de novo.');
  let tudo = ''; for (let i = 0; i < tamanho; i += PEDACO) tudo += await js(`window.__byu.slice(${i}, ${i + PEDACO})`);
  return JSON.parse(tudo);
}

async function esperarLogin(aba, base) {
  estado.entrar = !estado.sozinho;
  const minha = async () => { const a = (await nav.chamar('abas')).abas.find(x => x.aba === aba); if (!a) throw new Error('A aba foi fechada antes de terminar. Tente de novo.'); return a; };
  const antes = (await minha()).url, comeco = Date.now();
  while (Date.now() - comeco < (estado.sozinho ? ESPERA_SOZINHO : ESPERA_LOGIN)) {
    if (parar) throw new Error('parada');
    estado.entrar = !estado.sozinho; // a pessoa pode clicar em Atualizar no meio: daí em diante a leitura é dela
    await pausa(PASSO); const a = await minha();
    if (a.url !== antes && !a.carregando && dentro(a.url, base)) { estado.entrar = false; return; }
  }
  if (estado.sozinho) throw new PedeLogin();
  throw new Error('Esperei 10 minutos pelo login. Entre na sua conta no Navegador e tente de novo.');
}

/** Abre a página, lê e guarda; com a conta fechada, volta à tela de login, espera a pessoa entrar e lê de novo. */
async function etapa(aba, nome, base, pagina, entrada) {
  estado.fase = nome;
  for (let vez = 0; ; vez++) {
    if (parar) throw new Error('parada');
    let onde = await nav.chamar('abrir', { aba, url: pagina }), motivo;
    if (dentro(onde.url, base)) {
      const r = await ler(aba, nome);
      if (!r.erro) return guardar(r);
      motivo = r.erro;
    }
    if (vez === 2) throw new Error(motivo || 'Não consegui entrar na sua conta. Tente de novo.');
    onde = await nav.chamar('abrir', { aba, url: entrada });
    // O portal às vezes só precisa passar pela entrada para reconhecer quem já está logado.
    if (!dentro(onde.url, base)) await esperarLogin(aba, base);
  }
}

/** A conta também é um extra: sem ela, o caminho e os prazos continuam valendo. Só lê o saldo; nada aqui paga. */
async function etapaConta(aba) {
  if (parar) return;
  try { const onde = await nav.chamar('abrir', { aba, url: LUGARES.conta }); if (!dentro(onde.url, PORTAL)) return; const r = await ler(aba, 'conta'); if (!r.erro) guardar(r); } catch { /* fica o que já estava guardado */ }
}

/** A caixa de entrada é um extra: se ela falhar ou pedir login, os créditos e os prazos já estão guardados. */
async function etapaEmail(aba) {
  estado.fase = 'email';
  try {
    let onde = await nav.chamar('abrir', { aba, url: EMAIL });
    // O Outlook passa pela tela de login e volta sozinho quando a conta já está aberta no Navegador.
    for (let i = 0; i < 6 && !(onde && !onde.carregando && dentro(onde.url, EMAIL)); i++) {
      if (parar) return;
      await pausa(PASSO); onde = (await nav.chamar('abas')).abas.find(x => x.aba === aba);
      if (!onde) throw new Error('fechada');
    }
    if (!dentro(onde.url, EMAIL)) { correio = { aviso: 'Entre no e-mail da faculdade e atualize de novo.' }; return; }
    const r = await ler(aba, 'email'); if (r.erro) throw new Error(r.erro);
    correio = { ...limparEmail(r), em: new Date().toISOString() };
    let enviados = null; // se os enviados falharem, os e-mails novos e o que já estava anotado continuam valendo
    try { await nav.chamar('abrir', { aba, url: LUGARES.enviados }); const s = await ler(aba, 'enviados'); if (!s.erro) enviados = s.enviados; } catch { /* segue sem eles */ }
    if (!emailLigado()) return; // desligou no meio da leitura
    const novos = guardarEspera({ enviados, caixa: r.caixa }); if (enviados) conversas = novos;
  } catch { if (!parar) correio = { aviso: 'Não consegui ver os e-mails agora. Abra o e-mail para conferir.' }; }
}

async function rodar() {
  let aba = null, deixar = false, erro = null; const pedem = [], daquiA = ms => new Date(Date.now() + ms).toISOString();
  try {
    nav = conectar();
    // Sozinho, um site que pede a senha não impede o outro, e não é tentado de novo até a pessoa entrar.
    const pular = estado.sozinho ? faltaEntrar() : [], parte = async (site, f) => {
      if (pular.includes(site)) return;
      try { await f(); } catch (e) { if (!(e instanceof PedeLogin)) throw e; pedem.push(site); }
    };
    aba = (await nav.chamar('abrir', { url: pular.includes('portal') ? LUGARES.canvas : LUGARES.portal, nova: true })).aba;
    await parte('portal', async () => { await etapa(aba, 'portal', PORTAL, `${PORTAL}secure/Student/Acad/DegreeAudit.aspx?sm=3`, LUGARES.portal); await etapaConta(aba); });
    await parte('canvas', () => etapa(aba, 'canvas', CANVAS, CANVAS, CANVAS));
    if (emailLigado() && !parar) await etapaEmail(aba);
    if (estado.sozinho || pedem.length) anotarAuto({ entrar: pedem, depoisDe: pedem.length ? daquiA(DE_NOVO) : null });
  } catch (e) {
    deixar = estado.entrar && !parar; // a pessoa pode estar no meio do login: a aba é dela
    const { sozinho } = estado; if (sozinho) anotarAuto({ entrar: pedem, depoisDe: daquiA(DE_NOVO) }); // em segundo plano o erro não aparece: tenta mais tarde
    erro = parar || sozinho ? null : e.message;
  } finally {
    if (aba !== null && !deixar) {
      // O app recarrega as abas da pessoa no mesmo site da aba que fecha, e ela pode estar escrevendo uma tarefa: a aba sai do site antes.
      await nav.chamar('js', { aba, codigo: "setTimeout(() => location.replace('about:blank'), 0); 'ok'" }).then(() => pausa(Math.min(PASSO, 800))).catch(() => {});
      await nav.chamar('fechar', { aba }).catch(() => {});
    }
    nav?.fim(); nav = null; estado = { ...PARADA, erro };
  }
}

export function comecar(sozinho = false) {
  if (estado.fase !== 'parada' || nav) { if (!sozinho) estado.sozinho = false; return false; }
  parar = false; estado = { ...PARADA, fase: 'portal', sozinho }; rodar(); return true;
}
/** De tempos em tempos, vê se está na hora de ler em segundo plano. */
export function vigiar() {
  const desvio = Math.random() * 20 * 60_000;
  setInterval(() => { try { if (horaDeLer(paraAgenda(), Date.now(), desvio)) comecar(true); } catch (e) { console.log('agenda:', e.message); } }, RELOGIO).unref();
}
const PAGINAS = { avisos: 'announcements', programa: 'assignments/syllabus', tarefas: 'assignments' };
/** "avisos:123": a página da matéria no Canvas, só para um id que veio da leitura. */
function daMateria(lugar) { const m = /^(avisos|programa|tarefas):(\d{1,12})$/.exec(lugar); return m && cursoConhecido(Number(m[2])) ? `${CANVAS}courses/${m[2]}/${PAGINAS[m[1]]}` : null; }
export const cancelar = () => { parar = true; };

/** Abre o portal, o Canvas, o e-mail ou a reunião da pessoa numa aba nova, que fica com a pessoa. */
export async function abrir(lugar) {
  const url = lugar === 'encontro' ? linkDaReuniao() : Object.hasOwn(LUGARES, lugar) ? LUGARES[lugar] : daMateria(String(lugar));
  if (!url) throw new Error(lugar === 'encontro' ? 'Falta o link da reunião. Troque a reunião e cole o link junto.' : 'Lugar desconhecido.');
  const n = conectar(); try { await n.chamar('abrir', { url, nova: true }); } finally { n.fim(); }
}
