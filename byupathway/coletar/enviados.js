// Roda na aba do Navegador, na pasta Itens Enviados do Outlook. Só lê a lista dos últimos 14 dias: para quem, assunto e data.
// Nunca clica numa mensagem.
(async () => {
  const pausa = ms => new Promise(r => setTimeout(r, ms));
  const ate = async (f, ms) => { for (let t = 0; ; t += 250) { const r = f(); if (r || t >= ms) return r; await pausa(250); } };
  const limpo = e => (e?.textContent || '').replace(/[\uE000-\uF8FF]/g, '').replace(/\s+/g, ' ').trim();
  // "Mon 12/28/2026 9:20 PM" em inglês dos EUA; "seg 28/12/2026 21:20" nos outros idiomas.
  const data = s => {
    const m = /(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})\D+(\d{1,2}):(\d{2})\s*([AP]M)?/i.exec(s || ''); if (!m) return null;
    let [, a, b, ano, h, min] = m.map(Number); const eua = /^en(-US)?$/i.test(document.documentElement.lang) ? b > 0 && a <= 12 : b > 12;
    if (m[6]) h = h % 12 + (/p/i.test(m[6]) ? 12 : 0);
    const d = eua ? new Date(ano, a - 1, b, h, min) : new Date(ano, b - 1, a, h, min); return Number.isNaN(d.getTime()) ? null : d.toISOString();
  };
  try {
    const pasta = await ate(() => document.querySelector('[role=treeitem][data-folder-name="sent items"][aria-selected=true]'), 20000);
    if (!pasta) throw new Error('A pasta de enviados não abriu.');
    await ate(() => document.querySelector('[role=option][data-convid]'), 4000);
    const enviados = [];
    for (const l of document.querySelectorAll('[role=option][data-convid]')) {
      const partes = [...l.querySelectorAll('span')].filter(s => !s.children.length && limpo(s)), i = partes.findIndex(s => /\d{1,2}:\d{2}/.test(s.title || ''));
      const em = i < 0 ? null : data(partes[i].title); if (i < 1 || !em || Date.now() - Date.parse(em) > 14 * 864e5) continue;
      const para = partes.slice(0, i - 1).findLast(s => limpo(s).length > 2);
      enviados.push({ conversa: l.dataset.convid, para: limpo(para).slice(0, 80), assunto: limpo(partes[i - 1]).slice(0, 160), em });
    }
    return JSON.stringify({ tipo: 'enviados', enviados: enviados.slice(0, 30) });
  } catch (e) { return JSON.stringify({ erro: e.message }); }
})()
