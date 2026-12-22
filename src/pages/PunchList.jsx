// Projects → Punch List: final fixes before closing a job, and warranty
// requests after it (migration 072). Clients see both in their portal —
// title, details, status and your "Note to client" — and can report a
// warranty problem there once the project is Completed.
import { useEffect, useState } from 'react';
import { supabase } from '../lib/supabase';
import { useProject } from '../context/ProjectContext';
import { selectProjects } from '../lib/projectList';
import ProjectOptions from '../components/ProjectOptions';
import { PUNCH_KINDS, PUNCH_STATUS, sortPunch, fmtPunchDate } from '../utils/punchList';

const NAVY = '#002147';
const GOLD = '#D4AF37';
const card = { backgroundColor: '#fff', border: '1.5px solid #E8E6E1', boxShadow: '0 2px 12px rgba(0,33,71,0.05)' };
const box = { border: '1px solid #D1D5DB', color: '#1F2937', backgroundColor: '#fff' };
const missingTable = (error) => /project_punch_items|schema cache|does not exist/i.test(error?.message ?? '');
const errText = (error, what) => (missingTable(error) ? `${what} — run migration 072 in Supabase first.` : `${what}: ${error.message}`);

function Row({ item, onSave, onDelete }) {
  const [title, setTitle] = useState(item.title);
  const [details, setDetails] = useState(item.details);
  const [response, setResponse] = useState(item.response);
  const blurSave = (field, value) => {
    const v = value.trim();
    if (field === 'title' && !v) { setTitle(item.title); return; }
    if (v !== item[field]) onSave(item, { [field]: v });
  };
  return (
    <li className="py-3" style={{ borderTop: '1px solid #F3F4F6' }} data-testid="punch-row">
      <div className="flex flex-wrap items-start gap-3">
        <div className="flex-1 min-w-[240px] space-y-1.5">
          <input value={title} onChange={(e) => setTitle(e.target.value.slice(0, 200))} onBlur={() => blurSave('title', title)} aria-label="Item"
            className="w-full text-sm font-semibold px-2 py-1 rounded-md focus:outline-none"
            style={{ ...box, borderColor: '#E5E7EB', color: NAVY, textDecoration: item.status === 'done' ? 'line-through' : 'none' }} />
          <textarea value={details} onChange={(e) => setDetails(e.target.value.slice(0, 2000))} onBlur={() => blurSave('details', details)} rows={1}
            placeholder="Details (where, what)" aria-label={`Details for ${item.title}`}
            className="w-full text-xs px-2 py-1 rounded-md focus:outline-none" style={{ ...box, borderColor: '#E5E7EB' }} />
          <textarea value={response} onChange={(e) => setResponse(e.target.value.slice(0, 1000))} onBlur={() => blurSave('response', response)} rows={1}
            placeholder="Note to client (they see this) — e.g. We'll be there Tuesday morning" aria-label={`Note to client for ${item.title}`}
            className="w-full text-xs px-2 py-1 rounded-md focus:outline-none" style={{ ...box, borderColor: '#E5E7EB', backgroundColor: '#F9F8F6' }} />
          <p className="text-[11px] px-1" style={{ color: '#9CA3AF' }}>
            {item.reported_by === 'client'
              ? <strong style={{ color: '#B45309' }}>Reported by {item.reporter_name || 'the client'} in the portal</strong>
              : 'Added by you'}
            {' · '}{fmtPunchDate(item.created_at)}
            {item.status === 'done' && item.done_at ? ` · done ${fmtPunchDate(item.done_at)}` : ''}
          </p>
        </div>
        <div className="flex flex-col items-end gap-2">
          <div className="flex gap-1" role="radiogroup" aria-label={`Status of ${item.title}`}>
            {Object.entries(PUNCH_STATUS).map(([key, s]) => (
              <button key={key} type="button" role="radio" aria-checked={item.status === key}
                onClick={() => item.status !== key && onSave(item, { status: key, done_at: key === 'done' ? new Date().toISOString() : null })}
                className="px-2 py-1 rounded-md text-[11px] font-bold whitespace-nowrap"
                style={item.status === key ? { backgroundColor: s.bg, color: s.color, border: `1px solid ${s.border}` } : { color: '#9CA3AF', border: '1px solid #F3F4F6' }}>
                {s.label}
              </button>
            ))}
          </div>
          <button type="button" onClick={() => onDelete(item)} className="text-[11px] font-semibold hover:underline" style={{ color: '#DC2626' }}>Delete</button>
        </div>
      </div>
    </li>
  );
}

function AddForm({ kind, onAdd }) {
  const [title, setTitle] = useState('');
  const [busy, setBusy] = useState(false);
  async function submit(e) {
    e.preventDefault();
    if (!title.trim()) return;
    setBusy(true);
    if (await onAdd(kind, title.trim())) setTitle('');
    setBusy(false);
  }
  return (
    <form onSubmit={submit} className="flex gap-2 mt-2">
      <input value={title} onChange={(e) => setTitle(e.target.value.slice(0, 200))} aria-label={`New ${PUNCH_KINDS[kind].label} item`}
        placeholder={kind === 'punch' ? 'e.g. Touch up paint by the back door' : 'e.g. Client called — kitchen faucet drips'}
        className="flex-1 text-sm px-3 py-1.5 rounded-lg focus:outline-none" style={box} />
      <button type="submit" disabled={busy || !title.trim()} className="px-3 py-1.5 rounded-lg text-xs font-bold disabled:opacity-50" style={{ backgroundColor: NAVY, color: GOLD }}>
        Add
      </button>
    </form>
  );
}

export default function PunchList() {
  const { state } = useProject();
  const [projects, setProjects] = useState(null);
  const [projectId, setProjectId] = useState(state.activeDbProject?.id ?? '');
  const [data, setData] = useState(null); // { project, items, missing }
  const [msg, setMsg] = useState(null);

  useEffect(() => {
    selectProjects('id, project_name').then(({ data: list }) => setProjects(list ?? []));
  }, []);

  useEffect(() => {
    if (!projectId) return undefined;
    let live = true;
    supabase.from('project_punch_items').select('*').eq('project_id', projectId).then(({ data: rows, error }) => {
      if (!live) return;
      setData({ project: projectId, items: rows ?? [], missing: Boolean(error) && missingTable(error) });
      if (error && !missingTable(error)) setMsg({ ok: false, text: errText(error, 'Could not load') });
    });
    return () => { live = false; };
  }, [projectId]);

  const current = data?.project === projectId ? data : null;
  const project = projects?.find((p) => p.id === projectId);
  const setItems = (fn) => setData((d) => ({ ...d, items: fn(d.items) }));

  async function add(kind, title) {
    setMsg(null);
    const { data: row, error } = await supabase.from('project_punch_items').insert({ project_id: projectId, kind, title }).select().single();
    if (error) { setMsg({ ok: false, text: errText(error, 'Not added') }); return false; }
    setItems((list) => [...list, row]);
    return true;
  }
  async function save(item, patch) {
    setMsg(null);
    setItems((list) => list.map((i) => (i.id === item.id ? { ...i, ...patch } : i)));
    const { error } = await supabase.from('project_punch_items').update(patch).eq('id', item.id);
    if (error) {
      setItems((list) => list.map((i) => (i.id === item.id ? item : i)));
      setMsg({ ok: false, text: errText(error, 'Not saved') });
    }
  }
  async function remove(item) {
    if (!confirm(`Delete “${item.title}”? The client will no longer see it.`)) return;
    const { error } = await supabase.from('project_punch_items').delete().eq('id', item.id);
    if (error) { setMsg({ ok: false, text: errText(error, 'Not deleted') }); return; }
    setItems((list) => list.filter((i) => i.id !== item.id));
  }

  return (
    <div className="px-4 sm:px-6 py-8 max-w-5xl mx-auto" data-testid="punch-page">
      <p className="text-xs font-bold uppercase tracking-widest mb-1" style={{ color: GOLD }}>Projects</p>
      <h1 className="text-2xl font-bold" style={{ color: NAVY }}>Punch List &amp; Warranty</h1>
      <p className="text-sm mt-0.5 mb-5" style={{ color: '#6B7280' }}>
        Final fixes before you close a job, and warranty requests after it. The client sees both in their portal.
      </p>

      <select value={projectId} onChange={(e) => { setProjectId(e.target.value); setMsg(null); }} aria-label="Project"
        className="w-full sm:w-96 text-sm px-3 py-2 rounded-xl mb-5 focus:outline-none" style={box}>
        <option value="">{projects ? 'Select a project…' : 'Loading projects…'}</option>
        {projects && <ProjectOptions projects={projects} />}
      </select>

      {msg && <p role="alert" className="text-sm font-semibold mb-4" style={{ color: msg.ok ? '#065F46' : '#DC2626' }}>{msg.text}</p>}

      {!projectId ? null : !current ? (
        <p className="text-sm py-10 text-center" style={{ color: '#9CA3AF' }}>Loading…</p>
      ) : current.missing ? (
        <p role="alert" className="text-sm font-semibold" style={{ color: '#DC2626' }}>Punch lists are not set up yet — run migration 072 in Supabase first.</p>
      ) : (
        <div className="space-y-5">
          {Object.entries(PUNCH_KINDS).map(([kind, k]) => {
            const list = sortPunch(current.items.filter((i) => i.kind === kind));
            const open = list.filter((i) => i.status !== 'done').length;
            return (
              <section key={kind} className="rounded-2xl px-5 py-4" style={card} aria-labelledby={`punch-${kind}`}>
                <h2 id={`punch-${kind}`} className="text-sm font-bold" style={{ color: NAVY }}>
                  {k.label} <span className="font-semibold" style={{ color: '#9CA3AF' }}>({open} open{list.length - open ? `, ${list.length - open} done` : ''})</span>
                </h2>
                <p className="text-xs mb-1" style={{ color: '#6B7280' }}>
                  {k.hint}
                  {kind === 'warranty' && project?.stage !== 'completed' && ' Clients can report problems in the portal once the project’s stage is Completed.'}
                </p>
                {list.length > 0 && (
                  <ul>{list.map((i) => <Row key={i.id} item={i} onSave={save} onDelete={remove} />)}</ul>
                )}
                <AddForm kind={kind} onAdd={add} />
              </section>
            );
          })}
        </div>
      )}
    </div>
  );
}
