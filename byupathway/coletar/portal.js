// Roda na aba do Navegador, na Auditoria de Progresso Acadêmico do portal. Só lê a tabela da tela; não leva nome, e-mail nem ID.
// Usa os ids da página, que são os mesmos em qualquer idioma do portal.
(() => {
  const txt = e => (e?.textContent || '').trim().replace(/\s+/g, ' '), num = s => Number(String(s).replace(',', '.')) || 0;
  const fim = (s, raiz = document) => raiz.querySelector(`[id$="${s}"]`);
  const linhas = t => [...(t?.rows || [])].slice(1).map(r => [...r.cells].map(txt)).filter(c => c.length >= 8);
  const materia = c => ({ codigo: c[1], nome: c[2].replace(/ (Retaken|Retake of Course|Current Retake)$/, ''), creditos: num(c[4]), ganhos: num(c[5]), nota: c[6], periodo: c[7] });
  if (!fim('Dpa_CourseList1_dgCourse')) return JSON.stringify({ erro: 'A Auditoria de Progresso Acadêmico não está aberta nesta aba.' });
  const programa = txt(fim('ProgramDetails1_lblProgramVersion'));
  const grupos = linhas(document.querySelector('table[id$="dgCourseCategory"]'));
  return JSON.stringify({
    tipo: 'portal', programa,
    total: num(txt(fim('ProgressGauge1_lbRequired'))), concluidosNoPortal: num(txt(fim('ProgressGauge1_lbFulfilled'))),
    grupos: grupos.slice(0, -1).map(c => ({ nome: c[0].replace(programa, '').trim(), necessarios: num(c[1]), concluidos: num(c[4]) })),
    materias: linhas(document.querySelector('table[id$="Dpa_CourseList1_dgCourse"]')).map(materia),
    eletivas: [...document.querySelectorAll('table[id$="pickedElectiveCourses"]')].flatMap(linhas).map(materia),
  });
})()
