// Quando dá para fazer cada matéria que falta: uma estimativa, não uma grade. São seis blocos por ano, de dois em dois meses.
export const RITMOS = [3, 4, 5, 6], RITMO = 5; // créditos por bloco; no PathwayConnect o portal recusou passar de 5
const area = codigo => (/^(REL|\d*[A-Z]*)/.exec(codigo || '')?.[0]);
export const blocoDe = t => { const d = new Date(t); return { ano: d.getUTCFullYear(), numero: Math.floor(d.getUTCMonth() / 2) + 1 }; };
const seguinte = b => (b.numero === 6 ? { ano: b.ano + 1, numero: 1 } : { ano: b.ano, numero: b.numero + 1 });
const ordem = b => b.ano * 6 + b.numero;

/**
 * Põe `quando` em cada matéria que falta e em cada fase, na ordem do plano, sem passar do ritmo e sem duas matérias da mesma
 * área no mesmo bloco, porque costumam ser em sequência. É uma fase de cada vez; com `adiantar`, o espaço que sobra no bloco
 * recebe matérias das fases seguintes (durante a primeira, o PathwayConnect, só as de religião). Devolve o bloco do fim.
 */
export function prever(fases, { depoisDe, ritmo = RITMO, adiantar = false }) {
  const fila = fases.flatMap((f, fase) => f.materias.filter(m => m.estado === 'falta').map(m => ({ m, f, fase, a: area(m.codigo), c: m.creditos - m.concluidos })));
  let b = depoisDe;
  while (fila.length) {
    b = seguinte(b); let soma = 0; const areas = new Set(), atual = fila[0].fase;
    for (let i = 0; i < fila.length;) {
      const x = fila[i], cabe = !areas.has(x.a) && (soma + x.c <= ritmo || !soma) && (x.fase === atual || (adiantar && (atual > 0 || x.a === 'REL')));
      areas.add(x.a); // a que não coube também segura as seguintes da mesma área
      if (cabe) { soma += x.c; x.m.quando = x.f.quando = b; fila.splice(i, 1); } else i++;
    }
  }
  return b === depoisDe ? null : b;
}
/** O último bloco já ocupado: o de agora ou o da matrícula mais distante. */
export const ultimoBloco = (agora, matriculas) => matriculas.reduce((x, m) => (ordem(m.bloco) > ordem(x) ? m.bloco : x), blocoDe(agora));
