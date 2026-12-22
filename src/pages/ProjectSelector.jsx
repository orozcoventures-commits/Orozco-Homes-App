import { useState, useEffect } from 'react';
import { supabase } from '../lib/supabase';
import { useProject } from '../context/ProjectContext';
import { useAuth } from '../context/AuthContext';
import { STAGES, HIDDEN_STAGES, LOST_REASONS, stageOf, stageInfo, groupByStage, lostReasonLabel } from '../utils/projectStages';
import FollowUpList from '../components/FollowUpList';

const STATUS_CFG = {
  'on-track':  { dot: '#10B981', text: 'On Track',        bg: '#ECFDF5', color: '#065F46' },
  'attention': { dot: '#F59E0B', text: 'Needs Attention',  bg: '#FFFBEB', color: '#92400E' },
  'delayed':   { dot: '#EF4444', text: 'Delayed',          bg: '#FEF2F2', color: '#991B1B' },
};

const CATEGORY_LABELS = {
  bathroom:            'Bathroom',
  kitchen:             'Kitchen',
  addition:            'Addition',
  portico:             'Portico',
  'garage-conversion': 'Garage Conversion',
  'full-renovation':   'Full Renovation',
};

function DbProjectCard({ project, onClick }) {
  const update     = project.weekly_updates?.[0];
  const sCfg       = STATUS_CFG[update?.status ?? 'on-track'];
  const clientName = project.managed_client?.full_name ?? project.client_profile?.full_name ?? 'Client';

  return (
    <button
      onClick={onClick}
      className="w-full text-left rounded-2xl p-5 flex flex-col gap-3 transition-all duration-150 focus:outline-none group"
      style={{ backgroundColor: '#fff', border: '1.5px solid #E8E6E1', boxShadow: '0 2px 8px rgba(0,33,71,0.05)' }}
      onMouseEnter={(e) => { e.currentTarget.style.borderColor = '#D4AF37'; e.currentTarget.style.boxShadow = '0 4px 16px rgba(0,33,71,0.10)'; }}
      onMouseLeave={(e) => { e.currentTarget.style.borderColor = '#E8E6E1'; e.currentTarget.style.boxShadow = '0 2px 8px rgba(0,33,71,0.05)'; }}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="flex-1 min-w-0">
          <p className="font-bold text-sm truncate" style={{ color: '#002147' }}>{project.project_name}</p>
          <p className="text-xs mt-0.5" style={{ color: '#9CA3AF' }}>
            {CATEGORY_LABELS[project.category] ?? project.label} · {clientName}
          </p>
        </div>
        <span
          className="text-xs px-2 py-1 rounded-full font-semibold shrink-0"
          style={{ backgroundColor: sCfg.bg, color: sCfg.color }}
        >
          {sCfg.text}
        </span>
      </div>

      {update && (
        <div className="flex items-center gap-3">
          <div className="flex-1 h-1.5 rounded-full overflow-hidden" style={{ backgroundColor: '#F3F2EE' }}>
            <div className="h-full rounded-full" style={{ width: `${update.progress_percent}%`, backgroundColor: '#D4AF37' }} />
          </div>
          <span className="text-xs font-semibold shrink-0" style={{ color: '#6B7280' }}>{update.progress_percent}%</span>
        </div>
      )}

      <div className="flex items-center justify-between text-xs" style={{ color: '#9CA3AF' }}>
        <span>{update?.current_phase ?? 'No updates yet'}</span>
        <span className="text-yellow-600 font-semibold group-hover:translate-x-0.5 transition-transform">View →</span>
      </div>
    </button>
  );
}

export default function ProjectSelector() {
  const { dispatch } = useProject();
  const { isAdmin, isAuthenticated } = useAuth();

  const [dbProjects,      setDbProjects]      = useState([]);
  const [loadingProjects, setLoadingProjects] = useState(true);

  useEffect(() => {
    if (!isAuthenticated) return;
    async function fetchProjects() {
      const cols = `
          id, project_name, label, category, created_at, project_pin,
          managed_client:clients(full_name, email, phone),
          client_profile:profiles(full_name),
          weekly_updates(status, progress_percent, current_phase, updated_at)`;
      // Stage (migration 055) and when it changed (070) are read for admins;
      // without them the list loads as before.
      const load = (c) => supabase.from('projects').select(c).order('created_at', { ascending: false });
      let { data, error } = await load(isAdmin ? `${cols}, stage, stage_changed_at` : cols);
      if (error && isAdmin) ({ data, error } = await load(`${cols}, stage`));
      if (error && isAdmin) ({ data } = await load(cols));

      const enriched = (data ?? []).map((p) => ({
        ...p,
        weekly_updates: p.weekly_updates
          ? [...p.weekly_updates].sort((a, b) => new Date(b.updated_at) - new Date(a.updated_at)).slice(0, 1)
          : [],
      }));
      setDbProjects(enriched);
      setLoadingProjects(false);
    }
    fetchProjects();
  }, [isAuthenticated, isAdmin]);

  // "Owed to you": payments marked Invoiced on Projects → Payments (migration 063).
  // Silent when the table is not there yet.
  const [owed, setOwed] = useState(null);
  useEffect(() => {
    if (!isAuthenticated || !isAdmin) return;
    (async () => {
      // Unpaid payments with due dates (migration 064); before it, invoiced only.
      let { data, error } = await supabase.from('client_payments').select('amount, project_id, status, due_on').neq('status', 'paid');
      if (error) ({ data, error } = await supabase.from('client_payments').select('amount, project_id, status').eq('status', 'invoiced'));
      if (error || !data) return;
      const day = new Date().toLocaleDateString('en-CA');
      const invoiced = data.filter((r) => r.status === 'invoiced');
      const late = data.filter((r) => r.due_on && r.due_on < day);
      const sum = (list) => list.reduce((s, r) => s + (Number(r.amount) || 0), 0);
      setOwed({ total: sum(invoiced), projects: new Set(invoiced.map((r) => r.project_id)).size, overdue: sum(late) });
    })();
  }, [isAuthenticated, isAdmin]);

  // Open warranty requests and punch-list items (migration 072): project id →
  // { warranty, punch } counts. Silent when the table is not there yet.
  const [punchOpen, setPunchOpen] = useState(null);
  useEffect(() => {
    if (!isAuthenticated || !isAdmin) return;
    supabase.from('project_punch_items').select('project_id, kind').neq('status', 'done').then(({ data, error }) => {
      if (error) return;
      const map = {};
      for (const r of data ?? []) {
        map[r.project_id] ??= { warranty: 0, punch: 0 };
        map[r.project_id][r.kind] += 1;
      }
      setPunchOpen(map);
    });
  }, [isAuthenticated, isAdmin]);
  function openPunch(project) {
    dispatch({ type: 'SET_DB_PROJECT', project });
    dispatch({ type: 'SET_PAGE', page: 'punch-list' });
  }

  // Why lost projects were lost (migration 071, admin only). null until loaded
  // or when the table is not there yet.
  const [lostReasons, setLostReasons] = useState(null);
  useEffect(() => {
    if (!isAuthenticated || !isAdmin) return;
    supabase.from('project_lost_reasons').select('project_id, reason, note, lost_at').then(({ data, error }) => {
      if (error) return;
      setLostReasons(Object.fromEntries((data ?? []).map((r) => [r.project_id, r])));
    });
  }, [isAuthenticated, isAdmin]);

  function openDbProject(project) {
    dispatch({ type: 'SET_DB_PROJECT', project });
  }

  const [shown,      setShown]      = useState({}); // hidden stages the user opened
  const [stageError, setStageError] = useState('');
  // Moving a project to Lost asks why first.
  const [losing, setLosing] = useState(null); // { id, reason, note, busy }

  function pickStage(project, stage) {
    if (stage === 'lost') { setStageError(''); setLosing({ id: project.id, reason: '', note: '', busy: false }); return; }
    changeStage(project, stage);
  }
  async function saveLost(project) {
    if (!losing.reason) return;
    setLosing((l) => ({ ...l, busy: true }));
    if (!(await changeStage(project, 'lost'))) { setLosing(null); return; }
    const row = { project_id: project.id, reason: losing.reason, note: losing.note.trim().slice(0, 1000), lost_at: new Date().toISOString() };
    const { error } = await supabase.from('project_lost_reasons').upsert(row);
    if (error) setStageError(`Moved to Lost, but the reason was not saved: ${error.message}`);
    else setLostReasons((m) => ({ ...(m ?? {}), [project.id]: row }));
    setLosing(null);
  }

  // Returns true when saved.
  async function changeStage(project, stage) {
    const before = project.stage;
    const beforeAt = project.stage_changed_at;
    // The database also sets stage_changed_at (migration 070); mirror it here.
    const now = new Date().toISOString();
    setDbProjects((list) => list.map((p) => (p.id === project.id ? { ...p, stage, ...('stage_changed_at' in p ? { stage_changed_at: now } : {}) } : p)));
    setStageError('');
    const { error } = await supabase.from('projects').update({ stage }).eq('id', project.id);
    if (error) {
      setDbProjects((list) => list.map((p) => (p.id === project.id ? { ...p, stage: before, ...('stage_changed_at' in p ? { stage_changed_at: beforeAt } : {}) } : p)));
      setStageError(!/stage/.test(error.message ?? '')
        ? `Stage not saved: ${error.message}`
        : stage === 'lost'
          ? 'The Lost stage is not set up yet — run migration 071 in Supabase first.'
          : 'Stages are not saved yet — run migration 055 in Supabase first.');
      return false;
    }
    return true;
  }

  // ── Client view ───────────────────────────────────────────────────────────
  if (!isAdmin) {
    return (
      <div className="max-w-2xl mx-auto px-4 sm:px-6 py-12">
        <div className="mb-8">
          <p className="text-xs font-bold tracking-[0.18em] uppercase mb-1" style={{ color: '#D4AF37' }}>Your Projects</p>
          <h2 className="text-2xl font-bold" style={{ color: '#002147' }}>Welcome back</h2>
          <p className="text-sm mt-1" style={{ color: '#6B7280' }}>Select a project to view progress, photos, and change orders.</p>
        </div>

        {loadingProjects ? (
          <div className="flex items-center gap-3 py-16 justify-center">
            <svg className="animate-spin" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#D4AF37" strokeWidth="2.5" strokeLinecap="round">
              <circle cx="12" cy="12" r="10" strokeOpacity="0.2" /><path d="M12 2a10 10 0 0 1 10 10" />
            </svg>
            <span className="text-sm" style={{ color: '#9CA3AF' }}>Loading your projects…</span>
          </div>
        ) : dbProjects.length === 0 ? (
          <div className="text-center py-16 rounded-2xl" style={{ backgroundColor: '#fff', border: '1.5px solid #E8E6E1' }}>
            <p className="text-sm font-semibold mb-1" style={{ color: '#374151' }}>No projects yet</p>
            <p className="text-xs" style={{ color: '#9CA3AF' }}>Your contractor will assign a project to your account.</p>
          </div>
        ) : (
          <div className="space-y-4">
            {dbProjects.map((p) => <DbProjectCard key={p.id} project={p} onClick={() => openDbProject(p)} />)}
          </div>
        )}
      </div>
    );
  }

  // ── Admin view ────────────────────────────────────────────────────────────
  return (
    <div className="w-full max-w-[1600px] mx-auto px-4 sm:px-6 lg:px-10 py-10">
      <div className="flex items-center justify-between mb-6">
        <div>
          <p className="text-xs font-bold tracking-[0.18em] uppercase mb-1" style={{ color: '#D4AF37' }}>Contractor Dashboard</p>
          <h2 className="text-2xl font-bold" style={{ color: '#002147' }}>Projects</h2>
        </div>
        <button
          onClick={() => dispatch({ type: 'SET_PAGE', page: 'create-project' })}
          className="flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-bold transition-all duration-150"
          style={{ backgroundColor: '#002147', color: '#D4AF37' }}
          onMouseEnter={(e) => { e.currentTarget.style.backgroundColor = '#003166'; }}
          onMouseLeave={(e) => { e.currentTarget.style.backgroundColor = '#002147'; }}
        >
          <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round">
            <line x1="12" y1="5" x2="12" y2="19" /><line x1="5" y1="12" x2="19" y2="12" />
          </svg>
          New Project
        </button>
      </div>

      {(() => {
        const list = dbProjects.filter((p) => punchOpen?.[p.id]?.warranty > 0);
        if (!list.length) return null;
        const total = list.reduce((s, p) => s + punchOpen[p.id].warranty, 0);
        return (
          <div className="w-full sm:w-auto inline-block align-top rounded-2xl px-5 py-3 mb-6 mr-4" style={{ backgroundColor: '#FFF7ED', border: '1.5px solid #FDBA74' }} data-testid="warranty-card">
            <p className="text-[11px] font-bold uppercase tracking-wider" style={{ color: '#9A3412' }}>Warranty requests</p>
            <p className="text-xl font-extrabold" style={{ color: '#002147' }}>{total} open</p>
            <div className="flex flex-wrap gap-x-3 gap-y-0.5">
              {list.map((p) => (
                <button key={p.id} type="button" onClick={() => openPunch(p)} className="text-xs font-semibold hover:underline focus:outline-none focus:underline" style={{ color: '#9A3412' }}>
                  {p.project_name} ({punchOpen[p.id].warranty}) →
                </button>
              ))}
            </div>
          </div>
        );
      })()}

      {owed && (owed.total > 0 || owed.overdue > 0) && (
        <button type="button" onClick={() => dispatch({ type: 'SET_PAGE', page: 'payments' })} data-testid="owed-card"
          className="w-full sm:w-auto inline-block align-top text-left rounded-2xl px-5 py-3 mb-6 focus:outline-none"
          style={{ backgroundColor: '#FFFBEB', border: '1.5px solid #FDE68A' }}>
          <p className="text-[11px] font-bold uppercase tracking-wider" style={{ color: '#92400E' }}>Owed to you</p>
          <p className="text-xl font-extrabold" style={{ color: '#002147' }}>
            ${owed.total.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
          </p>
          <p className="text-xs" style={{ color: '#6B7280' }}>
            Invoiced, not paid yet · {owed.projects} project{owed.projects === 1 ? '' : 's'} · View payments →
          </p>
          {owed.overdue > 0 && (
            <p className="text-xs font-bold mt-0.5" style={{ color: '#DC2626' }} data-testid="owed-overdue">
              ${owed.overdue.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} overdue
            </p>
          )}
        </button>
      )}

      {!loadingProjects && <FollowUpList projects={dbProjects} onOpen={openDbProject} />}

      {loadingProjects ? (
        <div className="flex items-center gap-3 py-10 justify-center">
          <svg className="animate-spin" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#D4AF37" strokeWidth="2.5" strokeLinecap="round">
            <circle cx="12" cy="12" r="10" strokeOpacity="0.2" /><path d="M12 2a10 10 0 0 1 10 10" />
          </svg>
          <span className="text-sm" style={{ color: '#9CA3AF' }}>Loading projects…</span>
        </div>
      ) : dbProjects.length === 0 ? (
        <div className="rounded-2xl p-10 text-center" style={{ backgroundColor: '#fff', border: '1.5px dashed #E8E6E1' }}>
          <p className="text-sm font-semibold mb-1" style={{ color: '#374151' }}>No client projects yet</p>
          <p className="text-xs" style={{ color: '#9CA3AF' }}>
            Go to <strong>Clients</strong> to add a client, then click <strong>+ New Project</strong> to assign one.
          </p>
        </div>
      ) : (
        <div className="space-y-8">
          {stageError && <p role="alert" className="text-sm font-semibold" style={{ color: '#DC2626' }}>{stageError}</p>}
          {groupByStage(dbProjects).map(({ stage, projects }) => {
            const hideable = HIDDEN_STAGES.includes(stage.key);
            const hidden = hideable && !shown[stage.key];
            return (
              <section key={stage.key} aria-labelledby={`stage-${stage.key}`}>
                <div className="flex items-center gap-3 mb-3">
                  <h3 id={`stage-${stage.key}`} className="text-xs font-bold tracking-[0.14em] uppercase" style={{ color: stage.color }}>
                    {stage.label} <span style={{ color: '#9CA3AF' }}>({projects.length})</span>
                  </h3>
                  {hideable && (
                    <button type="button" onClick={() => setShown((m) => ({ ...m, [stage.key]: !m[stage.key] }))} className="text-xs font-semibold hover:underline focus:outline-none" style={{ color: '#6B7280' }}>
                      {hidden ? `Show ${stage.label.toLowerCase()}` : `Hide ${stage.label.toLowerCase()}`}
                    </button>
                  )}
                </div>
                {!hidden && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4 gap-4">
                    {projects.map((p) => (
                      <div key={p.id} className="flex flex-col gap-1.5">
                        <DbProjectCard project={p} onClick={() => openDbProject(p)} />
                        <label className="flex items-center gap-2 px-1 text-xs" style={{ color: '#6B7280' }}>
                          Stage
                          <select value={losing?.id === p.id ? 'lost' : stageOf(p)} onChange={(e) => pickStage(p, e.target.value)}
                            disabled={losing?.id === p.id}
                            aria-label={`Stage for ${p.project_name}`}
                            className="text-xs font-semibold rounded-lg px-2 py-1 focus:outline-none focus:ring-2 focus:ring-yellow-300"
                            style={{ border: `1px solid ${stageInfo(stageOf(p)).border}`, backgroundColor: stageInfo(stageOf(p)).bg, color: stageInfo(stageOf(p)).color }}>
                            {STAGES.map((s) => <option key={s.key} value={s.key}>{s.label}</option>)}
                          </select>
                        </label>
                        {punchOpen?.[p.id]?.punch > 0 && (
                          <button type="button" onClick={() => openPunch(p)} className="px-1 text-left text-xs font-semibold hover:underline focus:outline-none" style={{ color: '#92400E' }} data-testid="punch-count">
                            Punch list: {punchOpen[p.id].punch} to do →
                          </button>
                        )}
                        {stageOf(p) === 'lost' && lostReasons?.[p.id] && (
                          <p className="px-1 text-xs" style={{ color: '#991B1B' }} data-testid="lost-reason">
                            {lostReasonLabel(lostReasons[p.id].reason)}{lostReasons[p.id].note ? ` — ${lostReasons[p.id].note}` : ''}
                          </p>
                        )}
                        {losing?.id === p.id && (
                          <div className="rounded-xl p-3 space-y-2" style={{ backgroundColor: '#FEF2F2', border: '1px solid #FECACA' }} data-testid="lost-form">
                            <p className="text-xs font-bold" style={{ color: '#991B1B' }}>Why was it lost? (only you see this)</p>
                            <div className="flex flex-wrap gap-1.5" role="radiogroup" aria-label="Reason">
                              {LOST_REASONS.map((r) => (
                                <button key={r.key} type="button" role="radio" aria-checked={losing.reason === r.key}
                                  onClick={() => setLosing((l) => ({ ...l, reason: r.key }))}
                                  className="text-xs font-semibold px-2.5 py-1 rounded-full"
                                  style={losing.reason === r.key
                                    ? { backgroundColor: '#991B1B', color: '#fff', border: '1px solid #991B1B' }
                                    : { backgroundColor: '#fff', color: '#374151', border: '1px solid #D1D5DB' }}>
                                  {r.label}
                                </button>
                              ))}
                            </div>
                            <textarea value={losing.note} onChange={(e) => setLosing((l) => ({ ...l, note: e.target.value.slice(0, 1000) }))} rows={2}
                              placeholder="Note (optional) — e.g. other bid was $8k lower"
                              className="w-full text-xs px-2 py-1.5 rounded-lg focus:outline-none" style={{ border: '1px solid #D1D5DB', backgroundColor: '#fff' }} />
                            <div className="flex gap-2">
                              <button type="button" onClick={() => saveLost(p)} disabled={!losing.reason || losing.busy}
                                className="px-3 py-1.5 rounded-lg text-xs font-bold disabled:opacity-50" style={{ backgroundColor: '#991B1B', color: '#fff' }}>
                                {losing.busy ? 'Saving…' : 'Move to Lost'}
                              </button>
                              <button type="button" onClick={() => setLosing(null)} disabled={losing.busy} className="px-3 py-1.5 rounded-lg text-xs font-semibold" style={{ color: '#6B7280' }}>Cancel</button>
                            </div>
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </section>
            );
          })}
        </div>
      )}
    </div>
  );
}
