// Roda na aba do Navegador, na Auditoria de Progresso Acadêmico do portal. Só lê a tabela da tela e, na página de
// matrícula, as datas e a turma das matérias já registradas (consulta o período, não registra nem cancela); não leva nome, e-mail nem ID.
// Usa os ids da página, que são os mesmos em qualquer idioma do portal.
(async () => {
  const txt = e => (e?.textContent || '').trim().replace(/\s+/g, ' '), num = s => Number(String(s).replace(',', '.')) || 0;
  const fim = (s, raiz = document) => raiz.querySelector(`[id$="${s}"]`);
  const linhas = t => [...(t?.rows || [])].slice(1).map(r => [...r.cells].map(txt)).filter(c => c.length >= 8);
  const materia = c => ({ codigo: c[1], nome: c[2].replace(/ (Retaken|Retake of Course|Current Retake)$/, ''), creditos: num(c[4]), ganhos: num(c[5]), nota: c[6], periodo: c[7] });
  if (!fim('Dpa_CourseList1_dgCourse')) return JSON.stringify({ erro: 'A Auditoria de Progresso Acadêmico não está aberta nesta aba.' });
  const programa = txt(fim('ProgramDetails1_lblProgramVersion'));
  const grupos = linhas(document.querySelector('table[id$="dgCourseCategory"]'));
  // A página de matrícula só mostra um período depois de escolhido: o mesmo formulário que o seletor dela envia ao mudar.
  const turmas = [];
  try {
    const url = '/CMCPortal/secure/Student/Reg/OnlineRegStep1.aspx', pagina = async o => new DOMParser().parseFromString(await (await fetch(url, { credentials: 'same-origin', signal: AbortSignal.timeout(15000), ...o })).text(), 'text/html');
    const d = await pagina(), s = fim('lstSelectedTerm', d), americano = /^en/i.test(d.querySelector('select[id$="DDLanguageChange"]')?.value || '');
    const dia = t => { const m = /(\d{1,2})\/(\d{1,2})\/(\d{4})/.exec(t || ''); if (!m) return null; const [mes, di] = americano ? [m[1], m[2]] : [m[2], m[1]]; return `${m[3]}-${mes.padStart(2, '0')}-${di.padStart(2, '0')}`; };
    for (const o of [...(s?.options || [])].filter(o => Number(o.value) > 0).slice(0, 4)) {
      const corpo = new URLSearchParams([...s.form.querySelectorAll('input[type=hidden], select')].map(i => [i.name, i.value]));
      corpo.set(s.name, o.value); corpo.set('__EVENTTARGET', s.name.replace(/:/g, '$')); corpo.set('__EVENTARGUMENT', '');
      const t = await pagina({ method: 'POST', body: corpo }), p = [...(t.querySelector('table[id$="dgRegistrationStatus"]')?.rows[1]?.cells || [])].map(txt);
      const [inicio, termino] = (p[2] || '').split('-'), ate = (p[3] || '').split(' - ')[1] || '';
      for (const c of linhas(t.querySelector('table[id$="dgOnlineRegStep1Grid"]'))) turmas.push({ codigo: c[0], turma: c[2], horario: c[3], instrutor: c[6], periodo: p[0], inicio: dia(inicio), fim: dia(termino), mudarAte: dia(ate) });
    }
  } catch { /* sem as datas, a matrícula aparece só com o bloco */ }
  return JSON.stringify({
    tipo: 'portal', programa,
    total: num(txt(fim('ProgressGauge1_lbRequired'))), concluidosNoPortal: num(txt(fim('ProgressGauge1_lbFulfilled'))),
    grupos: grupos.slice(0, -1).map(c => ({ nome: c[0].replace(programa, '').trim(), necessarios: num(c[1]), concluidos: num(c[4]) })),
    materias: linhas(document.querySelector('table[id$="Dpa_CourseList1_dgCourse"]')).map(materia),
    eletivas: [...document.querySelectorAll('table[id$="pickedElectiveCourses"]')].flatMap(linhas).map(materia),
    turmas,
  });
})()
