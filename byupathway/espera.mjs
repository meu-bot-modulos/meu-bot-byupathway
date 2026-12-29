// De quem a pessoa espera resposta: cruza os enviados com a caixa de entrada pelo código da conversa. Funções puras.
// O que vai para o disco é só { codigo (hash), em, estado }; nome e assunto ficam na memória de quem chama.
import crypto from 'node:crypto';

export const DIAS = 14, DEMORA = 7, DIA = 864e5;
export const codigoDe = (conversa, sal) => crypto.createHmac('sha256', sal).update(String(conversa)).digest('hex').slice(0, 24);

/**
 * guardados: [{ codigo, em, estado }] da última vez · enviados: [{ codigo, em }] ou null se a pasta falhou ·
 * caixa: [{ codigo, em, nova }]. Estados: esperando, respondida (a resposta está sem ler), lida (já leu) e dispensada.
 */
export function cruzar({ guardados = [], enviados = null, caixa = [], agora = Date.now() }) {
  const porCodigo = new Map(guardados.map(x => [x.codigo, x]));
  for (const e of enviados || []) {
    const antes = porCodigo.get(e.codigo);
    if (!antes || Date.parse(e.em) > Date.parse(antes.em)) porCodigo.set(e.codigo, { codigo: e.codigo, em: e.em, estado: 'esperando' }); // escreveu de novo: volta a esperar
  }
  const chegou = new Map();
  for (const m of caixa) { const c = chegou.get(m.codigo); if (!c || Date.parse(m.em) > Date.parse(c.em)) chegou.set(m.codigo, m); }
  return [...porCodigo.values()].filter(x => agora - Date.parse(x.em) <= DIAS * DIA).map(x => {
    const r = chegou.get(x.codigo);
    // A lista mostra a hora sem os segundos: resposta no mesmo minuto também vale.
    return x.estado === 'dispensada' || !r || Date.parse(r.em) < Date.parse(x.em) ? x : { ...x, estado: r.nova ? 'respondida' : 'lida' };
  }).sort((a, b) => Date.parse(a.em) - Date.parse(b.em));
}
