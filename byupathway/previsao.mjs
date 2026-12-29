// Quando dá para fazer cada matéria que falta: uma estimativa, não uma grade. São seis blocos por ano, de dois em dois meses.
export const RITMOS = [3, 4, 5, 6], RITMO = 5; // créditos por bloco; no PathwayConnect o portal recusou passar de 5
const area = codigo => (/^(REL|\d*[A-Z]*)/.exec(codigo || '')?.[0]);
export const blocoDe = t => { const d = new Date(t); return { ano: d.getUTCFullYear(), numero: Math.floor(d.getUTCMonth() / 2) + 1 }; };
const seguinte = b => (b.numero === 6 ? { ano: b.ano + 1, numero: 1 } : { ano: b.ano, numero: b.numero + 1 });
const ordem = b => b.ano * 6 + b.numero;

/**
 * Põe `quando` em cada matéria que falta e em cada fase, na ordem do plano: uma fase de cada vez, sem passar do ritmo e sem
 * duas matérias da mesma área no mesmo bloco, porque costumam ser em sequência. Devolve o bloco em que tudo termina.
 */
export function prever(fases, { depoisDe, ritmo = RITMO }) {
  let b = depoisDe, fim = null;
  for (const f of fases) {
    const fila = f.materias.filter(m => m.estado === 'falta'); let ultimo = null;
    while (fila.length) {
      b = seguinte(b); let soma = 0; const areas = new Set();
      for (let i = 0; i < fila.length;) {
        const m = fila[i], c = m.creditos - m.concluidos, a = area(m.codigo), cabe = !areas.has(a) && (soma + c <= ritmo || !soma);
        areas.add(a); // a que não coube também segura as seguintes da mesma área
        if (cabe) { soma += c; m.quando = b; fila.splice(i, 1); } else i++;
      }
      ultimo = b;
    }
    if (ultimo) f.quando = fim = ultimo;
  }
  return fim;
}
/** O último bloco já ocupado: o de agora ou o da matrícula mais distante. */
export const ultimoBloco = (agora, matriculas) => matriculas.reduce((x, m) => (ordem(m.bloco) > ordem(x) ? m.bloco : x), blocoDe(agora));
