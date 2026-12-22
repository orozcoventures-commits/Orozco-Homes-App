import { useEffect, useState } from 'react';
import { supabase } from '../lib/supabase';
import { selectProjects } from '../lib/projectList';
import { stageInfo } from '../utils/projectStages';
import { estimateAccuracy, accuracyFlag } from '../utils/estimateAccuracy';

// Remodel Estimates → "Estimate accuracy — all jobs": which trades run over or
// under budget across your jobs, from the actual costs already entered on each
// estimate. Admin only (remodel_budgets / remodel_budget_actuals are admin-only).

const NAVY = '#002147';
const card = { backgroundColor: '#fff', border: '1.5px solid #E8E6E1', boxShadow: '0 2px 12px rgba(0,33,71,0.05)' };
const money = (n) => `${n < 0 ? '−' : ''}$${Math.round(Math.abs(n)).toLocaleString('en-US')}`;
const pctText = (p) => (p == null ? '—' : `${p > 0 ? '+' : p < 0 ? '−' : ''}${Math.abs(p * 100).toFixed(1)}%`);
const TONE = {
  over:  { color: '#B91C1C', bg: '#FEF2F2' },
  under: { color: '#1D4ED8', bg: '#EFF6FF' },
  ok:    { color: '#065F46', bg: '#ECFDF5' },
};

export default function EstimateAccuracy({ onOpenProject }) {
  const [open, setOpen] = useState(false);
  const [raw, setRaw] = useState(null); // { budgets, actuals, projects } | { error }
  const [includeActive, setIncludeActive] = useState(false);

  useEffect(() => {
    if (!open || raw) return;
    (async () => {
      const [b, a, p] = await Promise.all([
        supabase.from('remodel_budgets').select('project_id, summary_json'),
        supabase.from('remodel_budget_actuals').select('project_id, wbs_key, actual_cost'),
        selectProjects('id, project_name'),
      ]);
      const err = b.error || a.error || p.error;
      if (err) {
        setRaw({ error: /summary_json/.test(err.message ?? '') ? 'Not set up yet — run migration 073 in Supabase first.' : `Could not load: ${err.message}` });
        return;
      }
      setRaw({ budgets: b.data ?? [], actuals: a.data ?? [], projects: p.data ?? [] });
    })();
  }, [open, raw]);

  const result = raw && !raw.error ? estimateAccuracy({ ...raw, includeActive }) : null;
  const activeJobs = result ? result.jobs.filter((j) => !j.completed).length : 0;

  return (
    <div className="rounded-2xl mb-5" style={card} data-testid="estimate-accuracy">
      <button type="button" onClick={() => setOpen((v) => !v)} aria-expanded={open}
        className="w-full flex items-center justify-between gap-3 px-5 py-3 text-left focus:outline-none">
        <span>
          <span className="block text-xs font-bold tracking-[0.14em] uppercase" style={{ color: NAVY }}>Estimate accuracy — all jobs</span>
          <span className="block text-xs" style={{ color: '#6B7280' }}>Which trades run over or under budget, from the actual costs you entered.</span>
        </span>
        <span className="text-xs font-semibold shrink-0" style={{ color: '#6B7280' }}>{open ? 'Hide' : 'Show'}</span>
      </button>

      {open && (
        <div className="px-5 pb-5 space-y-4">
          {!raw ? <p className="text-sm" style={{ color: '#9CA3AF' }}>Loading…</p>
            : raw.error ? <p role="alert" className="text-sm font-semibold" style={{ color: '#DC2626' }}>{raw.error}</p>
            : (
              <>
                {result.jobs.length === 0 ? (
                  <p className="text-sm" style={{ color: '#6B7280' }}>
                    No actual costs entered yet. On each job, click “Show actuals” and type what you spent on each line (from QuickBooks).
                    This summary fills in by itself.
                  </p>
                ) : (
                  <>
                    <div>
                      <div className="flex flex-wrap items-center justify-between gap-2 mb-1">
                        <p className="text-sm font-bold" style={{ color: NAVY }}>
                          By trade <span className="font-semibold" style={{ color: '#9CA3AF' }}>({result.counted} job{result.counted === 1 ? '' : 's'})</span>
                        </p>
                        {activeJobs > 0 && (
                          <label className="flex items-center gap-1.5 text-xs" style={{ color: '#6B7280' }}>
                            <input type="checkbox" checked={includeActive} onChange={(e) => setIncludeActive(e.target.checked)} />
                            Include jobs not finished yet ({activeJobs})
                          </label>
                        )}
                      </div>
                      {result.sections.length === 0 ? (
                        <p className="text-xs" style={{ color: '#6B7280' }}>
                          No finished jobs with actual costs yet. Set a job’s stage to Completed on the Dashboard when it’s done, or tick “Include jobs not finished yet”.
                        </p>
                      ) : (
                        <div className="overflow-x-auto">
                          <table className="w-full text-sm" data-testid="accuracy-sections">
                            <thead>
                              <tr className="text-left text-[11px] uppercase tracking-wider" style={{ color: '#9CA3AF' }}>
                                <th className="py-1 pr-3 font-bold">Trade / section</th>
                                <th className="py-1 pr-3 font-bold text-right">Budget</th>
                                <th className="py-1 pr-3 font-bold text-right">Actual</th>
                                <th className="py-1 pr-3 font-bold text-right">Over / under</th>
                                <th className="py-1 pr-3 font-bold">Jobs over</th>
                                <th className="py-1 font-bold"> </th>
                              </tr>
                            </thead>
                            <tbody>
                              {result.sections.map((s) => {
                                const f = accuracyFlag(s.pct);
                                const t = TONE[f.tone];
                                return (
                                  <tr key={s.section} style={{ borderTop: '1px solid #F3F4F6' }}>
                                    <td className="py-1.5 pr-3 font-semibold" style={{ color: NAVY }}>{s.section}</td>
                                    <td className="py-1.5 pr-3 text-right">{money(s.budget)}</td>
                                    <td className="py-1.5 pr-3 text-right">{money(s.actual)}</td>
                                    <td className="py-1.5 pr-3 text-right font-bold" style={{ color: t.color }}>{money(s.diff)} ({pctText(s.pct)})</td>
                                    <td className="py-1.5 pr-3 text-xs" style={{ color: '#6B7280' }}>{s.jobsOver} of {s.jobs}</td>
                                    <td className="py-1.5"><span className="text-[11px] font-semibold px-2 py-0.5 rounded-full whitespace-nowrap" style={{ color: t.color, backgroundColor: t.bg }}>{f.text}</span></td>
                                  </tr>
                                );
                              })}
                            </tbody>
                          </table>
                        </div>
                      )}
                      <p className="text-[11px] mt-1" style={{ color: '#9CA3AF' }}>
                        Only lines with an actual cost entered are compared. One job can be a fluke — look for a trade that runs over on several jobs, then raise its prices in your Cost Catalog or template.
                      </p>
                    </div>

                    <div>
                      <p className="text-sm font-bold mb-1" style={{ color: NAVY }}>By job</p>
                      <div className="overflow-x-auto">
                        <table className="w-full text-sm" data-testid="accuracy-jobs">
                          <thead>
                            <tr className="text-left text-[11px] uppercase tracking-wider" style={{ color: '#9CA3AF' }}>
                              <th className="py-1 pr-3 font-bold">Job</th>
                              <th className="py-1 pr-3 font-bold text-right">Price</th>
                              <th className="py-1 pr-3 font-bold text-right">Cost budget</th>
                              <th className="py-1 pr-3 font-bold text-right">Actual so far</th>
                              <th className="py-1 pr-3 font-bold text-right">Real margin</th>
                              <th className="py-1 font-bold">Lines entered</th>
                            </tr>
                          </thead>
                          <tbody>
                            {result.jobs.map((j) => {
                              const st = stageInfo(j.stage);
                              const low = j.marginPct != null && j.targetPct && j.marginPct < j.targetPct / 100 - 0.02;
                              return (
                                <tr key={j.id} style={{ borderTop: '1px solid #F3F4F6' }}>
                                  <td className="py-1.5 pr-3">
                                    <button type="button" onClick={() => onOpenProject?.(j.id)} className="font-semibold hover:underline text-left" style={{ color: NAVY }}>{j.name}</button>
                                    <span className="ml-1.5 text-[10px] font-semibold px-1.5 py-0.5 rounded" style={{ backgroundColor: st.bg, color: st.color }}>{st.label}</span>
                                  </td>
                                  <td className="py-1.5 pr-3 text-right">{money(j.price)}</td>
                                  <td className="py-1.5 pr-3 text-right">{money(j.budgetCost)}</td>
                                  <td className="py-1.5 pr-3 text-right">{money(j.actualTotal)}</td>
                                  <td className="py-1.5 pr-3 text-right font-bold" style={{ color: j.marginPct == null ? '#9CA3AF' : low ? '#B91C1C' : '#065F46' }}>
                                    {j.marginPct == null ? 'when finished' : `${(j.marginPct * 100).toFixed(1)}%`}
                                    {j.marginPct != null && j.targetPct ? <span className="block text-[10px] font-semibold" style={{ color: '#9CA3AF' }}>target {j.targetPct}%</span> : null}
                                  </td>
                                  <td className="py-1.5 text-xs" style={{ color: j.linesWithActual < j.lines / 2 ? '#B45309' : '#6B7280' }}>{j.linesWithActual} of {j.lines}</td>
                                </tr>
                              );
                            })}
                          </tbody>
                        </table>
                      </div>
                      <p className="text-[11px] mt-1" style={{ color: '#9CA3AF' }}>
                        Real margin = (price − all actual costs) ÷ price, shown once the job is Completed. It is only right if every cost from QuickBooks is entered — check “Lines entered”.
                      </p>
                    </div>
                  </>
                )}
                {result.missingSummary.length > 0 && (
                  <p className="text-xs" style={{ color: '#B45309' }} data-testid="accuracy-missing">
                    Not included yet: {result.missingSummary.map((p) => p.project_name).join(', ')}. Open each one here once (pick it in the project list) and it will be added.
                  </p>
                )}
              </>
            )}
        </div>
      )}
    </div>
  );
}
