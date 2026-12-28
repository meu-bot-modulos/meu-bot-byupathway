// Roda na aba do Navegador, no Canvas (byupw.instructure.com). Só lê: matérias, atividades feitas, nota e os prazos das que estão em andamento.
(async () => {
  const ler = async rota => { const r = await fetch(rota, { headers: { accept: 'application/json' } }); if (!r.ok) throw new Error(`o Canvas respondeu ${r.status}`); return JSON.parse((await r.text()).replace(/^while\(1\);/, '')); };
  try {
    const agora = Date.now(), cursos = [];
    for (const c of await ler('/api/v1/courses?per_page=100&include[]=term&include[]=total_scores&include[]=course_progress')) {
      if (!c.name) continue;
      const m = c.enrollments?.[0] || {}, ini = c.term?.start_at || null, fim = c.term?.end_at || null;
      const curso = { nome: c.name, codigo: c.course_code, inicio: ini, fim, feitas: c.course_progress?.requirement_completed_count ?? 0, atividades: c.course_progress?.requirement_count ?? 0, nota: m.computed_current_score ?? null, conceito: m.computed_current_letter_grade ?? null, tarefas: [] };
      if (ini && fim && Date.parse(ini) <= agora && agora <= Date.parse(fim)) {
        const t = await ler(`/api/v1/courses/${c.id}/assignments?per_page=100&order_by=due_at&include[]=submission`);
        curso.tarefas = t.filter(a => a.due_at && !['submitted', 'graded', 'pending_review'].includes(a.submission?.workflow_state) && !a.submission?.excused).slice(0, 12).map(a => ({ nome: a.name.slice(0, 120), prazo: a.due_at }));
      }
      cursos.push(curso);
    }
    return JSON.stringify({ tipo: 'canvas', cursos });
  } catch (e) { return JSON.stringify({ erro: e.message }); }
})()
