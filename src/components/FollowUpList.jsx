import { useEffect, useMemo, useState } from 'react';
import { supabase } from '../lib/supabase';
import { stageInfo } from '../utils/projectStages';
import { FOLLOW_UP_DAYS, addDays, followUpStatus } from '../utils/followUps';

// Dashboard → "Follow up": On Hold projects after 60 days and Potential ones
// after 14 days without contact (migration 070). Admin only. Hidden until the
// migration has been run.

const NAVY = '#002147';
const GOLD = '#D4AF37';
const fmtDay = (d) => new Date(`${String(d).slice(0, 10)}T12:00:00`).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });

function Row({ project, status, onOpen, onSaved }) {
  const [open, setOpen] = useState(false);
  const [note, setNote] = useState('');
  const [next, setNext] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const stage = stageInfo(project.stage);
  const client = project.managed_client;
  const name = client?.full_name ?? project.client_profile?.full_name ?? 'Client';
  const waiting = project.stage === 'on-hold' ? `On hold for ${status.days} days` : `Waiting on an answer for ${status.days} days`;

  function start() {
    setNote(''); setError('');
    setNext(addDays(new Date(), FOLLOW_UP_DAYS[project.stage]));
    setOpen(true);
  }
  async function save() {
    setBusy(true); setError('');
    const row = { project_id: project.id, note: note.trim().slice(0, 1000), next_follow_up_on: next || null };
    const { data, error: err } = await supabase.from('project_follow_ups').insert(row).select('project_id, followed_up_at, note, next_follow_up_on').single();
    setBusy(false);
    if (err) { setError(`Not saved: ${err.message}`); return; }
    setOpen(false);
    onSaved(data);
  }

  return (
    <li className="py-3" style={{ borderTop: '1px solid #F3F2EF' }} data-testid="follow-up-row">
      <div className="flex flex-wrap items-start gap-x-4 gap-y-2">
        <div className="flex-1 min-w-[220px]">
          <div className="flex flex-wrap items-center gap-2">
            <button type="button" onClick={() => onOpen(project)} className="text-sm font-bold hover:underline focus:outline-none focus:underline text-left" style={{ color: NAVY }}>
              {project.project_name}
            </button>
            <span className="text-[11px] font-semibold px-1.5 py-0.5 rounded" style={{ backgroundColor: stage.bg, color: stage.color, border: `1px solid ${stage.border}` }}>{stage.label}</span>
          </div>
          <p className="text-xs mt-0.5" style={{ color: '#4B5563' }}>
            {name}
            {client?.phone && <> · <a href={`tel:${client.phone.replace(/[^\d+]/g, '')}`} className="font-semibold underline" style={{ color: '#0369A1' }}>{client.phone}</a></>}
            {client?.email && <> · <a href={`mailto:${client.email}`} className="underline" style={{ color: '#0369A1' }}>{client.email}</a></>}
          </p>
          <p className="text-xs mt-0.5" style={{ color: '#92400E' }}>{waiting} · follow-up was due {fmtDay(status.dueOn)}</p>
          {status.last && (
            <p className="text-xs mt-0.5" style={{ color: '#6B7280' }}>
              Last follow-up {fmtDay(status.last.followed_up_at)}{status.last.note ? `: ${status.last.note}` : ''}
            </p>
          )}
        </div>
        {!open && (
          <button type="button" onClick={start} className="shrink-0 px-3 py-1.5 rounded-lg text-xs font-bold" style={{ backgroundColor: NAVY, color: GOLD }}>
            Followed up
          </button>
        )}
      </div>
      {open && (
        <div className="mt-2 rounded-xl p-3 space-y-2" style={{ backgroundColor: '#F9F8F6', border: '1px solid #E8E6E1' }}>
          <label className="block">
            <span className="block text-xs font-bold mb-1" style={{ color: '#6B7280' }}>What happened? (optional — only you see this)</span>
            <textarea value={note} onChange={(e) => setNote(e.target.value.slice(0, 1000))} rows={2} autoFocus
              placeholder="e.g. Called — wants to restart in the spring"
              className="w-full text-sm px-2.5 py-1.5 rounded-lg focus:outline-none" style={{ border: '1px solid #D1D5DB', backgroundColor: '#fff' }} />
          </label>
          <label className="flex flex-wrap items-center gap-2 text-xs font-bold" style={{ color: '#6B7280' }}>
            Next follow-up
            <input type="date" value={next} min={addDays(new Date(), 1)} onChange={(e) => setNext(e.target.value)}
              className="text-sm px-2 py-1 rounded-lg" style={{ border: '1px solid #D1D5DB', backgroundColor: '#fff', color: '#1F2937' }} />
          </label>
          {error && <p role="alert" className="text-xs font-semibold" style={{ color: '#DC2626' }}>{error}</p>}
          <div className="flex gap-2">
            <button type="button" onClick={save} disabled={busy} className="px-3 py-1.5 rounded-lg text-xs font-bold disabled:opacity-60" style={{ backgroundColor: NAVY, color: GOLD }}>
              {busy ? 'Saving…' : 'Save'}
            </button>
            <button type="button" onClick={() => setOpen(false)} className="px-3 py-1.5 rounded-lg text-xs font-semibold" style={{ color: '#6B7280' }}>Cancel</button>
          </div>
          <p className="text-[11px]" style={{ color: '#9CA3AF' }}>Ready to go ahead? Change the project’s stage to Active on its card below — it then leaves this list.</p>
        </div>
      )}
    </li>
  );
}

export default function FollowUpList({ projects, onOpen }) {
  const candidates = useMemo(() => (projects ?? []).filter((p) => FOLLOW_UP_DAYS[p.stage] && 'stage_changed_at' in p), [projects]);
  const [latest, setLatest] = useState(null); // project id → latest follow-up; null = not loaded / not set up
  const ids = candidates.map((p) => p.id).join(',');

  useEffect(() => {
    if (!ids) return undefined;
    let live = true;
    supabase.from('project_follow_ups').select('project_id, followed_up_at, note, next_follow_up_on')
      .in('project_id', ids.split(',')).order('followed_up_at', { ascending: false })
      .then(({ data, error }) => {
        if (!live) return;
        if (error) { setLatest(null); return; }   // migration 070 not run yet
        const map = {};
        for (const r of data ?? []) if (!map[r.project_id]) map[r.project_id] = r;
        setLatest(map);
      });
    return () => { live = false; };
  }, [ids]);

  if (!ids || !latest) return null;
  const rows = candidates.map((p) => ({ project: p, status: followUpStatus(p, latest[p.id] ?? null) }));
  const due = rows.filter((r) => r.status.due).sort((a, b) => a.status.dueOn.localeCompare(b.status.dueOn));
  const upcoming = rows.filter((r) => !r.status.due).sort((a, b) => a.status.dueOn.localeCompare(b.status.dueOn))[0];

  if (!due.length) {
    return upcoming ? (
      <p className="text-xs mb-6" style={{ color: '#6B7280' }} data-testid="follow-up-none">
        Follow-ups: nothing due. Next: <strong style={{ color: NAVY }}>{upcoming.project.project_name}</strong> on {fmtDay(upcoming.status.dueOn)}.
      </p>
    ) : null;
  }
  return (
    <section className="rounded-2xl px-5 pt-4 pb-2 mb-6" style={{ backgroundColor: '#fff', border: `1.5px solid ${GOLD}` }} aria-labelledby="follow-up-title" data-testid="follow-up-list">
      <h3 id="follow-up-title" className="text-xs font-bold tracking-[0.14em] uppercase" style={{ color: '#92400E' }}>
        Follow up ({due.length})
      </h3>
      <p className="text-xs mt-0.5 mb-1" style={{ color: '#9CA3AF' }}>
        On Hold projects after {FOLLOW_UP_DAYS['on-hold']} days and Potential projects after {FOLLOW_UP_DAYS.potential} days without contact. Call or text, then click “Followed up”.
      </p>
      <ul>
        {due.map(({ project, status }) => (
          <Row key={project.id} project={project} status={status} onOpen={onOpen}
            onSaved={(row) => setLatest((m) => ({ ...m, [row.project_id]: row }))} />
        ))}
      </ul>
    </section>
  );
}
