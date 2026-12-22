// "Estimate accuracy — all jobs" (Remodel Estimates, migration 073).
// Compares each estimate line's budget (summary_json, saved by the estimate
// page) with the actual cost entered for it, across projects.
//
// Only lines with an actual entered are compared, so a job that is part-way
// through doesn't look under budget. The gross margin line (M.2) is pricing,
// not a cost, and is never compared.

const MARGIN_WBS = 'M.2';

/**
 * budgets: [{ project_id, summary_json }]
 * actuals: [{ project_id, wbs_key, actual_cost }]
 * projects: [{ id, project_name, stage }]
 * Returns { jobs, sections, missingSummary } — see below.
 */
export function estimateAccuracy({ budgets, actuals, projects, includeActive = false }) {
  const byProject = {};
  for (const a of actuals ?? []) {
    const v = Number(a.actual_cost) || 0;
    if (v <= 0) continue;
    (byProject[a.project_id] ??= {})[a.wbs_key] = v;
  }
  const projectOf = Object.fromEntries((projects ?? []).map((p) => [p.id, p]));

  const jobs = [];
  const missingSummary = [];
  for (const b of budgets ?? []) {
    const acts = byProject[b.project_id];
    const project = projectOf[b.project_id];
    if (!acts || !project || project.stage === 'lost') continue;
    const summary = b.summary_json;
    if (!summary?.lines?.length) { missingSummary.push(project); continue; }

    const lines = summary.lines.filter((l) => l.wbs !== MARGIN_WBS);
    const known = new Set(lines.map((l) => l.wbs));
    const compared = lines.filter((l) => acts[l.wbs] > 0)
      .map((l) => ({ ...l, budget: Number(l.value) || 0, actual: acts[l.wbs] }));
    // Actuals on lines the estimate no longer has (removed later) still count as spend.
    for (const [wbs, actual] of Object.entries(acts)) {
      if (!known.has(wbs) && wbs !== MARGIN_WBS) compared.push({ wbs, label: wbs, section: 'Other', budget: 0, actual });
    }
    const actualTotal = Object.entries(acts).filter(([w]) => w !== MARGIN_WBS).reduce((s, [, v]) => s + v, 0);
    const price = Number(summary.totals?.clientPrice) || 0;
    const completed = project.stage === 'completed';
    jobs.push({
      id: project.id, name: project.project_name, stage: project.stage ?? 'active', completed,
      price, budgetCost: Number(summary.totals?.budgetCost) || 0, actualTotal,
      linesWithActual: compared.filter((l) => known.has(l.wbs)).length, lines: lines.length,
      targetPct: Number(summary.targetPct) || null,
      // The real margin only means something once the job is finished.
      marginPct: completed && price > 0 ? (price - actualTotal) / price : null,
      compared,
    });
  }
  jobs.sort((a, b) => Number(b.completed) - Number(a.completed) || a.name.localeCompare(b.name));

  // By section (trade), over the jobs that count.
  const counted = jobs.filter((j) => j.completed || includeActive);
  const map = {};
  for (const j of counted) {
    const perJob = {};
    for (const l of j.compared) {
      const key = l.section || 'Other';
      const s = (map[key] ??= { section: key, budget: 0, actual: 0, jobs: 0, jobsOver: 0 });
      s.budget += l.budget; s.actual += l.actual;
      (perJob[key] ??= { budget: 0, actual: 0 });
      perJob[key].budget += l.budget; perJob[key].actual += l.actual;
    }
    for (const [key, v] of Object.entries(perJob)) {
      map[key].jobs += 1;
      if (v.actual > v.budget) map[key].jobsOver += 1;
    }
  }
  const sections = Object.values(map)
    .map((s) => ({ ...s, diff: s.actual - s.budget, pct: s.budget > 0 ? (s.actual - s.budget) / s.budget : null }))
    .sort((a, b) => (b.pct ?? Infinity) - (a.pct ?? Infinity));

  return { jobs, sections, counted: counted.length, missingSummary };
}

// Over by 5% or more → raise prices; under by 5% or more → room to sharpen.
export function accuracyFlag(pct) {
  if (pct == null) return { text: 'Not in the estimate', tone: 'over' };
  if (pct >= 0.05) return { text: 'Runs over — consider raising prices', tone: 'over' };
  if (pct <= -0.05) return { text: 'Runs under — prices may be high', tone: 'under' };
  return { text: 'On target', tone: 'ok' };
}
