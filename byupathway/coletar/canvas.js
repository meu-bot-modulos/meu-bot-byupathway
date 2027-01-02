// Roda na aba do Navegador, no Canvas (byupw.instructure.com). Só lê (GET): matérias, atividades feitas, nota e, das que estão em andamento,
// os prazos com a semana do Canvas e os avisos da instrutora (título, data e se já foi lido; o texto fica no Canvas). Ler assim não marca nada como lido.
(async () => {
  const pedir = async rota => { const r = await fetch(rota, { headers: { accept: 'application/json' } }); if (!r.ok) throw new Error(`o Canvas respondeu ${r.status}`); return r; };
  const ler = async rota => {
    const tudo = [];
    for (let url = rota, i = 0; url && i < 10; i++) { // o Canvas entrega em páginas
      const r = await pedir(url); tudo.push(...JSON.parse((await r.text()).replace(/^while\(1\);/, '')));
      url = /<([^>]+)>;\s*rel="next"/.exec(r.headers.get('link') || '')?.[1]; if (url && new URL(url, location.href).origin !== location.origin) url = null;
    }
    return tudo;
  };
  const extra = async f => { try { return await f(); } catch { return null; } }; // sem as semanas ou os avisos, os prazos continuam valendo
  try {
    const agora = Date.now(), cursos = []; let fechados = 0;
    for (const c of await ler('/api/v1/courses?per_page=100&include[]=term&include[]=total_scores&include[]=course_progress')) {
      if (!c.name) { if (c.access_restricted_by_date) fechados++; continue; } // matrícula feita, mas o Canvas ainda não abriu (ou já fechou) a matéria
      const m = c.enrollments?.[0] || {}, ini = c.term?.start_at || null, fim = c.term?.end_at || null;
      const curso = { id: c.id, nome: c.name, codigo: c.course_code, inicio: ini, fim, feitas: c.course_progress?.requirement_completed_count ?? 0, atividades: c.course_progress?.requirement_count ?? 0, nota: m.computed_current_score ?? null, conceito: m.computed_current_letter_grade ?? null, tarefas: [], avisos: null };
      if (ini && fim && Date.parse(ini) <= agora && agora <= Date.parse(fim)) {
        const semanas = new Map();
        for (const s of await extra(() => ler(`/api/v1/courses/${c.id}/modules?per_page=100&include[]=items`)) || []) for (const i of s.items || []) if (i.content_id) semanas.set(`${i.type}:${i.content_id}`, s.name);
        const semana = a => semanas.get(`Assignment:${a.id}`) || semanas.get(`Quiz:${a.quiz_id}`) || semanas.get(`Discussion:${a.discussion_topic?.id}`) || '';
        const t = await ler(`/api/v1/courses/${c.id}/assignments?per_page=100&order_by=due_at&include[]=submission`);
        curso.tarefas = t.filter(a => a.due_at && !['submitted', 'graded', 'pending_review'].includes(a.submission?.workflow_state) && !a.submission?.excused).slice(0, 200).map(a => ({ nome: a.name.slice(0, 120), prazo: a.due_at, semana: semana(a).slice(0, 80) }));
        const dia = ms => new Date(ms).toISOString().slice(0, 10);
        curso.avisos = (await extra(() => ler(`/api/v1/announcements?context_codes[]=course_${c.id}&start_date=${dia(Date.parse(ini) - 14 * 864e5)}&end_date=${dia(agora + 864e5)}&per_page=50`)))?.slice(0, 30).map(a => ({ titulo: String(a.title || '').slice(0, 120), em: a.posted_at, lido: a.read_state === 'read' })) ?? null;
      }
      cursos.push(curso);
    }
    return JSON.stringify({ tipo: 'canvas', cursos, fechados });
  } catch (e) { return JSON.stringify({ erro: e.message }); }
})()
