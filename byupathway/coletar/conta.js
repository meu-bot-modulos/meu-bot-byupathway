// Roda na aba do Navegador, em Informações da Conta do portal. Só lê o saldo e o total das cobranças pendentes: não clica
// em pagar, não lê cartão nem o histórico de pagamentos. Usa os ids da página, iguais em qualquer idioma do portal.
(() => {
  const saldo = document.querySelector('[id$="lblAccountBalance"]');
  // "R$210,00", "$1,234.50" e "(R$210,00)", que é negativo: os dois últimos dígitos depois de vírgula ou ponto são os centavos.
  const valor = t => { const s = String(t || '').trim(), m = /\d[\d.,\s]*/.exec(s); if (!m) return NaN; const n = m[0].replace(/\s/g, ''), c = /[.,](\d{2})$/.exec(n), v = Number((c ? n.slice(0, -3) : n).replace(/\D/g, '')) + (c ? Number(c[1]) / 100 : 0); return /^\(|-/.test(s) ? -v : v; };
  if (!saldo || Number.isNaN(valor(saldo.textContent))) return JSON.stringify({ erro: 'Informações da Conta não está aberta nesta aba.' });
  const pendentes = [...document.querySelectorAll('[id*="CMCGridPendingCharges"][id$="lblamount"]')].map(e => valor(e.textContent)).filter(Number.isFinite), soma = l => Math.round(l.reduce((s, x) => s + x, 0) * 100) / 100;
  return JSON.stringify({ tipo: 'conta', moeda: saldo.textContent.replace(/[\d.,()\s-]/g, ''), saldo: valor(saldo.textContent), pendente: soma(pendentes), desconto: -soma(pendentes.filter(x => x < 0)) });
})()
