// Quando o módulo faz as coisas sozinho: a hora em que o Canvas de um bloco abre e a hora da próxima leitura em segundo plano. Só contas, sem disco nem rede.
const MINUTO = 60_000, HORA = 60 * MINUTO, DIA = 24 * HORA;
export const INTERVALO = 6 * HORA, DE_NOVO = 30 * MINUTO, FOLGA = 10 * MINUTO;

/** O Canvas abre no sábado antes do começo das aulas, às 00:00 UTC (sexta à noite no Brasil). `inicio`: o primeiro dia de aula ou do período. */
export function abertura(inicio) {
  const d = new Date(inicio); if (Number.isNaN(d.getTime())) return null;
  return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate() - (d.getUTCDay() + 1) % 7)).toISOString();
}

/**
 * Está na hora de ler em segundo plano? `ultima`: a última leitura; `aberturas`: as das matérias com matrícula; `depoisDe`: a tentativa que
 * não deu certo pede uma pausa; `desvio`: cada máquina lê num minuto diferente, para não bater no site todas juntas.
 */
export function horaDeLer({ ligado, ultima, aberturas = [], depoisDe = null }, agora = Date.now(), desvio = 0) {
  const t = Date.parse(ultima);
  if (ligado !== true || Number.isNaN(t) || agora < (Date.parse(depoisDe) || 0)) return false; // a primeira leitura é sempre da pessoa
  return agora - t >= INTERVALO + desvio || aberturas.some(a => { const h = Date.parse(a) + FOLGA + desvio; return h <= agora && t < h; });
}
