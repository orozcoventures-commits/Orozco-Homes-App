// Progress Updates: a weekly log per project (migration 065). Each week is a
// new entry that stays in the client's history, can show photos (saved in the
// Photo Log, so they appear there too), and has a "Let the client know" step
// (an app message and/or an email).
import { useState, useEffect, useRef } from 'react';
import { useAuth } from '../context/AuthContext';
import { getAvatarColour } from '../lib/utils';
import { supabase } from '../lib/supabase';
import UpdatePhotos from '../components/UpdatePhotos';
import {
  PHOTO_CATEGORIES, guessCategory, mondayOf, notifyEmail, notifyMessage, sortLog, weekLabel,
} from '../utils/weeklyUpdates';

const TODAY = new Date().toLocaleDateString('en-US', {
  weekday: 'long', year: 'numeric', month: 'long', day: 'numeric',
});

const NEW_COLS = 'week_of, created_at, photo_ids, notified_at';
const BASE_COLS = 'id, current_phase, phases, active_phase_index, progress_percent, status, this_week, next_week_goal, contractor_note, updated_at';
const MAX_PHOTOS = 12;
const fmtDay = (ts) => (ts ? new Date(ts).toLocaleDateString('en-US', { month: 'short', day: 'numeric' }) : '');
const inputStyle = { border: '1.5px solid #E8E6E1', color: '#002147', backgroundColor: '#F9F8F6' };

const STATUS_CFG = {
  'on-track': { label: 'On Track',  dot: '#10B981', bg: '#ECFDF5', text: '#065F46', border: '#6EE7B7' },
  'attention': { label: 'Attention', dot: '#F59E0B', bg: '#FFFBEB', text: '#92400E', border: '#FCD34D' },
  'delayed':   { label: 'Delayed',   dot: '#EF4444', bg: '#FEF2F2', text: '#991B1B', border: '#FECACA' },
};

const DEFAULT_PHASES = {
  bathroom:          ['Demo', 'Rough-in', 'Waterproofing', 'Tile', 'Fixtures', 'Final'],
  kitchen:           ['Demo', 'Rough-in', 'Drywall', 'Cabinets', 'Countertops', 'Appliances & Finish'],
  addition:          ['Permits', 'Foundation', 'Framing', 'Roofing', 'MEP Rough-in', 'Insulation', 'Finish Work'],
  portico:           ['Demo & Prep', 'Concrete Base', 'Columns', 'Roof Structure', 'Roofing', 'Lighting & Finish'],
  'garage-conversion': ['Permits', 'Framing', 'MEP Rough-in', 'Insulation & Drywall', 'Flooring', 'Kitchen & Bath', 'Final'],
  'full-renovation': ['Demo', 'Rough-in', 'Framing', 'MEP', 'Drywall', 'Finishes', 'Final'],
};

function CategoryIcon({ category }) {
  const props = { width: 18, height: 18, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 1.8, strokeLinecap: 'round', strokeLinejoin: 'round' };
  if (category === 'kitchen') return (
    <svg {...props}>
      <path d="M3 3 L3 11 Q3 13 5 13 L5 21" /><path d="M5 7 L3 7" /><path d="M21 3 L21 21" />
      <path d="M14 3 Q14 8 17.5 8 Q21 8 21 3" />
    </svg>
  );
  if (category === 'addition') return (
    <svg {...props}>
      <path d="M3 9.5 L12 3 L21 9.5 V20 Q21 21 20 21 H15 V15 H9 V21 H4 Q3 21 3 20 Z" />
      <line x1="12" y1="12" x2="12" y2="16" /><line x1="10" y1="14" x2="14" y2="14" />
    </svg>
  );
  if (category === 'portico') return (
    <svg {...props}>
      <line x1="3" y1="21" x2="21" y2="21" /><line x1="3" y1="10" x2="21" y2="10" />
      <polyline points="5 10 5 3 19 3 19 10" />
      <line x1="7" y1="21" x2="7" y2="10" /><line x1="11" y1="21" x2="11" y2="10" />
      <line x1="15" y1="21" x2="15" y2="10" /><line x1="19" y1="21" x2="19" y2="10" />
    </svg>
  );
  if (category === 'garage-conversion') return (
    <svg {...props}>
      <rect x="2" y="7" width="20" height="14" rx="1" /><path d="M2 7 L12 2 L22 7" />
      <line x1="7" y1="13" x2="17" y2="13" /><line x1="7" y1="17" x2="17" y2="17" />
    </svg>
  );
  // default: bathroom
  return (
    <svg {...props}>
      <path d="M9 6 Q9 3 12 3 Q15 3 15 6" /><rect x="3" y="6" width="18" height="4" rx="1" />
      <path d="M5 10 L5 19 Q5 21 7 21 L17 21 Q19 21 19 19 L19 10" />
      <line x1="8" y1="15" x2="8" y2="18" /><line x1="12" y1="14" x2="12" y2="18" /><line x1="16" y1="15" x2="16" y2="18" />
    </svg>
  );
}

function PhaseStepper({ phases, activePhaseIndex }) {
  if (!phases || phases.length === 0) return null;
  return (
    <div className="flex items-center w-full">
      {phases.map((phase, i) => {
        const done    = i < activePhaseIndex;
        const current = i === activePhaseIndex;
        return (
          <div key={i} className="flex items-center flex-1 min-w-0">
            <div className="flex flex-col items-center shrink-0" style={{ position: 'relative' }}>
              <div
                title={phase}
                className="flex items-center justify-center rounded-full transition-all duration-200"
                style={{
                  width: current ? '20px' : '14px',
                  height: current ? '20px' : '14px',
                  backgroundColor: done ? '#D4AF37' : current ? '#002147' : 'transparent',
                  border: done ? '2px solid #D4AF37' : current ? '2.5px solid #D4AF37' : '2px solid #D1D5DB',
                  boxShadow: current ? '0 0 0 3px rgba(212,175,55,0.2)' : 'none',
                  zIndex: 1,
                }}
              >
                {done && (
                  <svg width="7" height="7" viewBox="0 0 10 10" fill="none" stroke="#fff" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                    <polyline points="1.5 5 4 7.5 8.5 2.5" />
                  </svg>
                )}
                {current && <span className="w-2 h-2 rounded-full" style={{ backgroundColor: '#D4AF37' }} />}
              </div>
              <p
                className="hidden lg:block text-center mt-1.5 leading-tight"
                style={{
                  fontSize: '0.58rem',
                  color: done ? '#D4AF37' : current ? '#002147' : '#9CA3AF',
                  fontWeight: current ? '700' : done ? '600' : '400',
                  width: '52px',
                  wordBreak: 'break-word',
                }}
              >
                {phase}
              </p>
            </div>
            {i < phases.length - 1 && (
              <div className="flex-1 h-0.5 mx-0.5" style={{ backgroundColor: i < activePhaseIndex ? '#D4AF37' : '#E5E7EB' }} />
            )}
          </div>
        );
      })}
    </div>
  );
}

function ProgressBar({ percent, status }) {
  const color = status === 'on-track' ? '#D4AF37' : status === 'attention' ? '#F59E0B' : '#EF4444';
  return (
    <div>
      <div className="flex justify-between items-center mb-1.5">
        <span className="text-xs font-semibold" style={{ color: '#6B7280' }}>Overall Progress</span>
        <span className="text-xs font-bold" style={{ color }}>{percent}%</span>
      </div>
      <div className="w-full rounded-full overflow-hidden" style={{ height: '7px', backgroundColor: '#F0EEE9' }}>
        <div
          className="h-full rounded-full transition-all duration-700"
          style={{ width: `${percent}%`, background: `linear-gradient(90deg, ${color}CC 0%, ${color} 100%)` }}
        />
      </div>
    </div>
  );
}

function UpdateCard({ update, photos, onEdit, onNotify, startOpen = true, latest }) {
  const cfg = STATUS_CFG[update.status] ?? STATUS_CFG['on-track'];
  const [expanded, setExpanded] = useState(startOpen);
  const shown = (update.photoIds ?? []).map((id) => photos[id]).filter(Boolean);

  return (
    <div
      className="rounded-2xl overflow-hidden"
      style={{ backgroundColor: '#fff', border: '1.5px solid #E8E6E1', boxShadow: '0 2px 12px rgba(0,33,71,0.07)' }}
      data-testid="update-card"
    >
      <div style={{ height: '3px', backgroundColor: update.status === 'on-track' ? '#D4AF37' : update.status === 'attention' ? '#F59E0B' : '#EF4444' }} />

      <button type="button" onClick={() => setExpanded((e) => !e)} aria-expanded={expanded}
        className="w-full flex items-start justify-between gap-4 px-6 py-4 text-left focus:outline-none">
        <div className="flex items-center gap-3 min-w-0">
          <div
            className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0"
            style={{ backgroundColor: 'rgba(0,33,71,0.06)', color: '#002147' }}
          >
            <CategoryIcon category={update.category} />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <h3 className="font-bold text-base" style={{ color: '#002147' }}>{weekLabel(update.weekOf) || update.label}</h3>
              {latest && <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full" style={{ backgroundColor: '#002147', color: '#D4AF37' }}>Latest</span>}
              <span
                className="text-xs px-2.5 py-0.5 rounded-full font-semibold"
                style={{ backgroundColor: cfg.bg, color: cfg.text, border: `1px solid ${cfg.border}` }}
              >
                {cfg.label}
              </span>
            </div>
            <p className="text-xs mt-0.5 truncate" style={{ color: '#6B7280' }}>
              {update.currentPhase || '—'} · {update.progressPercent}%{shown.length ? ` · ${shown.length} photo${shown.length > 1 ? 's' : ''}` : ''}
            </p>
          </div>
        </div>
        <span className="shrink-0 w-8 h-8 rounded-lg flex items-center justify-center" style={{ backgroundColor: '#F9F8F6', color: '#9CA3AF' }}>
          <svg
            width="12" height="12" viewBox="0 0 10 10" fill="none"
            stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"
            style={{ transition: 'transform 0.2s', transform: expanded ? 'rotate(180deg)' : 'rotate(0deg)' }}
          >
            <polyline points="1 3 5 7 9 3" />
          </svg>
        </span>
      </button>

      {expanded && (
        <div className="px-6 pb-6 space-y-5">

          {update.phases && update.phases.length > 0 && (
            <div>
              <div className="flex items-center justify-between mb-3">
                <p className="text-xs font-bold uppercase tracking-wide" style={{ color: '#9CA3AF' }}>Phase Tracker</p>
                <p className="text-xs font-semibold" style={{ color: '#002147' }}>
                  {update.currentPhase}
                  <span style={{ color: '#9CA3AF' }}> ({update.activePhaseIndex + 1} of {update.phases.length})</span>
                </p>
              </div>
              <PhaseStepper phases={update.phases} activePhaseIndex={update.activePhaseIndex} />
            </div>
          )}

          <ProgressBar percent={update.progressPercent} status={update.status} />

          {(update.thisWeek?.length > 0 || update.nextWeekGoal || update.contractorNote) && (
            <div className="grid sm:grid-cols-2 gap-5">
              {update.thisWeek?.length > 0 && (
                <div className="rounded-xl p-4" style={{ backgroundColor: '#F9F8F6', border: '1px solid #F0EEE9' }}>
                  <p className="text-xs font-bold uppercase tracking-wide mb-3" style={{ color: '#002147' }}>This Week's Progress</p>
                  <ul className="space-y-2">
                    {update.thisWeek.map((item, i) => (
                      <li key={i} className="flex items-start gap-2.5">
                        <span className="w-1.5 h-1.5 rounded-full mt-1.5 shrink-0" style={{ backgroundColor: '#D4AF37' }} />
                        <span className="text-sm leading-snug" style={{ color: '#4A4A4A' }}>{item}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              <div className="space-y-3">
                {update.nextWeekGoal && (
                  <div className="rounded-xl p-4" style={{ backgroundColor: '#EFF6FF', border: '1px solid #BFDBFE' }}>
                    <p className="text-xs font-bold uppercase tracking-wide mb-2" style={{ color: '#1E40AF' }}>Next Week's Goal</p>
                    <p className="text-sm leading-snug" style={{ color: '#1E3A8A' }}>{update.nextWeekGoal}</p>
                  </div>
                )}
                {update.contractorNote && (
                  <div className="rounded-xl p-4" style={{ backgroundColor: '#FFFBEB', border: '1px solid #FDE68A' }}>
                    <p className="text-xs font-bold uppercase tracking-wide mb-1.5" style={{ color: '#92400E' }}>Contractor Note</p>
                    <p className="text-xs leading-snug" style={{ color: '#78350F' }}>{update.contractorNote}</p>
                  </div>
                )}
              </div>
            </div>
          )}

          {shown.length > 0 && (
            <div>
              <p className="text-xs font-bold uppercase tracking-wide mb-2" style={{ color: '#9CA3AF' }}>Photos</p>
              <UpdatePhotos photos={shown} />
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-2 pt-3" style={{ borderTop: '1px solid #F0EEE9' }}>
            <p className="text-xs" style={{ color: '#9CA3AF' }}>
              Posted <span className="font-semibold" style={{ color: '#6B7280' }}>{fmtDay(update.createdAt || update.updatedAt) || '—'}</span>
              {update.notifiedAt
                ? <> · <span className="font-semibold" style={{ color: '#059669' }}>Client notified {fmtDay(update.notifiedAt)}</span></>
                : onNotify && <> · <span className="font-semibold" style={{ color: '#B45309' }}>Client not notified yet</span></>}
            </p>
            <div className="flex gap-2">
              {onNotify && (
                <button type="button" onClick={() => onNotify(update)}
                  className="text-xs font-semibold px-3 py-1.5 rounded-lg focus:outline-none" style={{ backgroundColor: '#ECFDF5', color: '#065F46' }}>
                  Let the client know
                </button>
              )}
              {onEdit && (
                <button type="button" onClick={() => onEdit(update)}
                  className="text-xs font-semibold px-3 py-1.5 rounded-lg focus:outline-none" style={{ backgroundColor: '#F0EEE9', color: '#002147' }}>
                  Edit
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

// Photos for an update: upload new ones (saved in the Photo Log too) or pick
// recent ones from the Photo Log.
function PhotoPicker({ projectId, userId, phase, weekOf, photoIds, setPhotoIds, photos, addPhotos }) {
  const fileRef = useRef(null);
  const [picked, setCategory] = useState(null);   // follows the phase until chosen
  const category = picked ?? guessCategory(phase);
  const [busy, setBusy] = useState('');
  const [error, setError] = useState('');
  const [recent, setRecent] = useState(null);
  const room = MAX_PHOTOS - photoIds.length;

  async function upload(files) {
    const list = [...files].slice(0, room);
    if (!list.length) return;
    setError('');
    const added = [];
    for (let i = 0; i < list.length; i++) {
      const file = list[i];
      if (file.size > 10 * 1024 * 1024) { setError(`${file.name} is larger than 10 MB — skipped.`); continue; }
      setBusy(`Uploading photo ${i + 1} of ${list.length}…`);
      const ext = file.name.split('.').pop().toLowerCase().replace(/[^a-z0-9]/g, '') || 'jpg';
      const name = `${crypto.randomUUID()}.${ext}`;   // random, unguessable (migration 034)
      const { error: upErr } = await supabase.storage.from('project-photos').upload(name, file, { cacheControl: '3600', upsert: false });
      if (upErr) { setError(`Photo upload failed: ${upErr.message}`); continue; }
      const imageUrl = supabase.storage.from('project-photos').getPublicUrl(name).data.publicUrl;
      const { data: row, error: insErr } = await supabase.from('photo_logs')
        .insert({ project_id: projectId, category, caption: `${weekLabel(weekOf)}${phase ? ` – ${phase}` : ''}`, created_by: userId, image_url: imageUrl })
        .select('id, image_url, caption, created_at').single();
      if (insErr) { setError(`Photo not saved: ${insErr.message}`); continue; }
      added.push(row);
    }
    setBusy('');
    if (fileRef.current) fileRef.current.value = '';
    if (added.length) { addPhotos(added); setPhotoIds((ids) => [...ids, ...added.map((r) => r.id)]); }
  }

  async function showRecent() {
    setRecent([]);
    const { data } = await supabase.from('photo_logs').select('id, image_url, caption, created_at')
      .eq('project_id', projectId).not('image_url', 'is', null).order('created_at', { ascending: false }).limit(24);
    addPhotos(data ?? []);
    setRecent(data ?? []);
  }
  const toggle = (id) => setPhotoIds((ids) => (ids.includes(id) ? ids.filter((x) => x !== id) : ids.length < MAX_PHOTOS ? [...ids, id] : ids));

  return (
    <div className="space-y-2">
      <UpdatePhotos photos={photoIds.map((id) => photos[id]).filter(Boolean)} size={72}
        onRemove={(p) => setPhotoIds((ids) => ids.filter((x) => x !== p.id))} />
      {room > 0 && (
        <div className="flex flex-wrap items-center gap-2">
          <select value={category} onChange={(e) => setCategory(e.target.value)} aria-label="Photo category"
            className="text-xs rounded-lg px-2 py-1.5 focus:outline-none" style={inputStyle}>
            {PHOTO_CATEGORIES.map((c) => <option key={c}>{c}</option>)}
          </select>
          <input ref={fileRef} type="file" accept="image/*" multiple className="hidden" onChange={(e) => upload(e.target.files)} aria-label="Upload photos" data-testid="photo-input" />
          <button type="button" disabled={!!busy} onClick={() => fileRef.current?.click()}
            className="text-xs font-bold px-3 py-1.5 rounded-lg disabled:opacity-60" style={{ backgroundColor: '#002147', color: '#D4AF37' }}>
            + Upload photos
          </button>
          <button type="button" onClick={() => (recent ? setRecent(null) : showRecent())} className="text-xs font-semibold underline" style={{ color: '#0369A1' }}>
            {recent ? 'Hide Photo Log' : 'Choose from Photo Log'}
          </button>
        </div>
      )}
      {busy && <p className="text-xs" style={{ color: '#6B7280' }}>{busy}</p>}
      {error && <p role="alert" className="text-xs font-semibold" style={{ color: '#DC2626' }}>{error}</p>}
      {recent && (
        recent.length === 0 ? <p className="text-xs" style={{ color: '#9CA3AF' }}>No photos in the Photo Log for this project yet.</p> : (
          <div className="flex flex-wrap gap-1.5 p-2 rounded-lg" style={{ backgroundColor: '#F9F8F6' }} data-testid="photo-log-picker">
            {recent.map((p) => {
              const on = photoIds.includes(p.id);
              return (
                <button key={p.id} type="button" onClick={() => toggle(p.id)} aria-pressed={on} aria-label={`${on ? 'Remove' : 'Add'} photo ${p.caption ?? ''}`}
                  className="w-14 h-14 rounded-md overflow-hidden" style={{ outline: on ? '3px solid #D4AF37' : 'none', opacity: on ? 1 : 0.8 }}>
                  <img src={p.image_url} alt="" className="w-full h-full object-cover" />
                </button>
              );
            })}
          </div>
        )
      )}
      <p className="text-[11px]" style={{ color: '#9CA3AF' }}>Up to {MAX_PHOTOS} photos. New photos are also saved in the Photo Log.</p>
    </div>
  );
}

// "Let the client know": an app message (shows in their Messages) and/or an email.
function NotifyPanel({ update, client, userId, onNotified }) {
  const [email, setEmail] = useState(client?.email ?? '');
  const [state, setState] = useState({ msg: '', err: '' });
  const [sending, setSending] = useState(false);
  const { subject, body } = notifyEmail(update, { clientName: client?.full_name, url: window.location.origin });
  const mailto = `mailto:${encodeURIComponent(email.trim())}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;

  async function markNotified() {
    const at = new Date().toISOString();
    const { error } = await supabase.from('weekly_updates').update({ notified_at: at }).eq('id', update.id);
    if (!error) onNotified(update.id, at);
  }
  async function sendMessage() {
    setSending(true);
    const { error } = await supabase.from('messages').insert({ project_id: update.projectId, sender_id: userId, sender_role: 'admin', content: notifyMessage(update) });
    setSending(false);
    if (error) { setState({ msg: '', err: `Message not sent: ${error.message}` }); return; }
    setState({ msg: 'Message sent — the client sees it in Messages.', err: '' });
    markNotified();
  }

  return (
    <div className="rounded-xl p-4 space-y-3" style={{ backgroundColor: '#ECFDF5', border: '1px solid #6EE7B7' }} data-testid="notify-panel">
      <p className="text-sm font-bold" style={{ color: '#065F46' }}>Let {client?.full_name || 'the client'} know</p>
      <div className="flex flex-wrap items-center gap-2">
        <button type="button" disabled={sending} onClick={sendMessage}
          className="px-3 py-1.5 rounded-lg text-xs font-bold disabled:opacity-60" style={{ backgroundColor: '#002147', color: '#D4AF37' }}>
          Send in Messages
        </button>
        <input value={email} onChange={(e) => setEmail(e.target.value.slice(0, 200))} placeholder="Client email" aria-label="Client email"
          className="flex-1 min-w-[180px] text-xs px-2.5 py-1.5 rounded-lg" style={{ border: '1px solid #D1D5DB', backgroundColor: '#fff' }} />
        <a href={mailto} onClick={() => email.trim() && markNotified()}
          className="px-3 py-1.5 rounded-lg text-xs font-bold" style={{ backgroundColor: '#059669', color: '#fff' }}>Email…</a>
      </div>
      <p className="text-[11px]" style={{ color: '#047857' }}>
        “Send in Messages” posts a short note in the client’s Messages. “Email…” opens your email app with a ready summary and the portal link.
      </p>
      {state.msg && <p role="status" className="text-xs font-semibold" style={{ color: '#059669' }}>{state.msg}</p>}
      {state.err && <p role="alert" className="text-xs font-semibold" style={{ color: '#DC2626' }}>{state.err}</p>}
    </div>
  );
}

function EditModal({ update, photos, addPhotos, userId, client, onSaved, onNotified, onClose, notifyOnly }) {
  const [thisWeek, setThisWeek] = useState((update.thisWeek || []).join('\n'));
  const [nextWeek, setNextWeek] = useState(update.nextWeekGoal || '');
  const [note, setNote]         = useState(update.contractorNote || '');
  const [status, setStatus]     = useState(update.status || 'on-track');
  const [progress, setProgress] = useState(update.progressPercent ?? 0);
  const [phasesText, setPhasesText] = useState((update.phases || []).join('\n'));
  const [phaseIndex, setPhaseIndex] = useState(update.activePhaseIndex ?? 0);
  const [weekOf, setWeekOf]     = useState(update.weekOf || mondayOf());
  const [photoIds, setPhotoIds] = useState(update.photoIds ?? []);
  const [saving, setSaving]     = useState(false);
  const [error, setError]       = useState('');
  const [posted, setPosted]     = useState(notifyOnly ? update : null);   // saved update → "Let the client know"

  const phasesList = phasesText.split('\n').map((s) => s.trim()).filter(Boolean);
  const safeIndex  = Math.min(Number(phaseIndex), Math.max(0, phasesList.length - 1));

  async function save() {
    setSaving(true); setError('');
    const payload = {
      project_id:         update.projectId,
      current_phase:      phasesList[safeIndex] || '',
      phases:             phasesList,
      active_phase_index: safeIndex,
      progress_percent:   Number(progress),
      status,
      this_week:          thisWeek.split('\n').map((s) => s.trim()).filter(Boolean),
      next_week_goal:     nextWeek,
      contractor_note:    note,
      week_of:            mondayOf(weekOf),
      photo_ids:          photoIds,
    };
    const q = update.id
      ? supabase.from('weekly_updates').update(payload).eq('id', update.id)
      : supabase.from('weekly_updates').insert(payload);
    const { data, error: err } = await q.select(`${BASE_COLS}, ${NEW_COLS}`).single();
    setSaving(false);
    if (err) {
      setError(/week_of|photo_ids|notified_at|created_at/.test(err.message ?? '')
        ? 'Not saved — run migration 065 in Supabase first.'
        : `Not saved: ${err.message}. Your text is still here — try again.`);
      return;
    }
    const saved = onSaved(data);
    setPosted(saved);
  }

  const field = 'w-full text-sm rounded-xl px-3 py-2 resize-none focus:outline-none';
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4" style={{ backgroundColor: 'rgba(0,0,0,0.5)' }}>
      <div
        role="dialog" aria-label="Weekly update"
        className="w-full max-w-lg rounded-2xl overflow-hidden"
        style={{ backgroundColor: '#fff', boxShadow: '0 24px 64px rgba(0,33,71,0.22)', maxHeight: '90vh', overflowY: 'auto' }}
      >
        <div className="flex items-center justify-between px-6 py-4 border-b" style={{ borderColor: '#E8E6E1' }}>
          <div>
            <h3 className="font-bold text-base" style={{ color: '#002147' }}>
              {posted ? 'Update saved' : update.id ? 'Edit Weekly Update' : 'Post Weekly Update'}
            </h3>
            <p className="text-xs mt-0.5" style={{ color: '#9CA3AF' }}>{update.project} · {update.client}</p>
          </div>
          <button
            type="button" onClick={onClose} aria-label="Close"
            className="w-8 h-8 rounded-lg flex items-center justify-center focus:outline-none"
            style={{ backgroundColor: '#F0EEE9', color: '#6B7280' }}
          >
            <svg width="12" height="12" viewBox="0 0 12 12" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
              <line x1="1" y1="1" x2="11" y2="11" /><line x1="11" y1="1" x2="1" y2="11" />
            </svg>
          </button>
        </div>

        {posted ? (
          <div className="px-6 py-5 space-y-4">
            <p className="text-sm" style={{ color: '#374151' }}>
              The {weekLabel(posted.weekOf).replace(/^Week/, 'week')} update is saved and the client can see it in Project Overview.
            </p>
            <NotifyPanel update={posted} client={client} userId={userId} onNotified={onNotified} />
            <button type="button" onClick={onClose} className="w-full py-2.5 rounded-xl text-sm font-semibold" style={{ backgroundColor: '#F0EEE9', color: '#6B7280' }}>
              Done
            </button>
          </div>
        ) : (
          <div className="px-6 py-5 space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label htmlFor="wu-week" className="block text-xs font-bold mb-1.5" style={{ color: '#6B7280' }}>Week of</label>
                <input id="wu-week" type="date" value={weekOf} onChange={(e) => setWeekOf(e.target.value || mondayOf())}
                  className="w-full text-sm rounded-xl px-3 py-2 focus:outline-none" style={inputStyle} />
              </div>
              <div>
                <label htmlFor="wu-status" className="block text-xs font-bold mb-1.5" style={{ color: '#6B7280' }}>Status</label>
                <select id="wu-status" value={status} onChange={(e) => setStatus(e.target.value)}
                  className="w-full text-sm rounded-xl px-3 py-2 focus:outline-none" style={inputStyle}>
                  <option value="on-track">On Track</option>
                  <option value="attention">Attention</option>
                  <option value="delayed">Delayed</option>
                </select>
              </div>
            </div>

            <div>
              <label htmlFor="wu-progress" className="block text-xs font-bold mb-1.5" style={{ color: '#6B7280' }}>Progress ({progress}%)</label>
              <input id="wu-progress" type="range" min="0" max="100" value={progress} onChange={(e) => setProgress(e.target.value)}
                className="w-full mt-1" style={{ accentColor: '#D4AF37' }} />
            </div>

            <div>
              <label htmlFor="wu-phases" className="block text-xs font-bold mb-1.5" style={{ color: '#6B7280' }}>
                Phases <span className="font-normal">(one per line)</span>
              </label>
              <textarea id="wu-phases" value={phasesText} onChange={(e) => { setPhasesText(e.target.value); setPhaseIndex(0); }}
                rows={4} placeholder={'Demo\nRough-in\nTile\nFixtures\nFinal'} className={field} style={inputStyle} />
            </div>

            {phasesList.length > 0 && (
              <div>
                <label htmlFor="wu-phase" className="block text-xs font-bold mb-1.5" style={{ color: '#6B7280' }}>Current Phase</label>
                <select id="wu-phase" value={safeIndex} onChange={(e) => setPhaseIndex(e.target.value)}
                  className="w-full text-sm rounded-xl px-3 py-2 focus:outline-none" style={inputStyle}>
                  {phasesList.map((p, i) => <option key={i} value={i}>{p}</option>)}
                </select>
              </div>
            )}

            <div>
              <label htmlFor="wu-this" className="block text-xs font-bold mb-1.5" style={{ color: '#6B7280' }}>
                This Week's Progress <span className="font-normal">(one item per line)</span>
              </label>
              <textarea id="wu-this" value={thisWeek} onChange={(e) => setThisWeek(e.target.value)} rows={5} className={field} style={inputStyle} />
            </div>

            <div>
              <p className="block text-xs font-bold mb-1.5" style={{ color: '#6B7280' }}>Photos</p>
              <PhotoPicker projectId={update.projectId} userId={userId} phase={phasesList[safeIndex] || ''} weekOf={mondayOf(weekOf)}
                photoIds={photoIds} setPhotoIds={setPhotoIds} photos={photos} addPhotos={addPhotos} />
            </div>

            <div>
              <label htmlFor="wu-next" className="block text-xs font-bold mb-1.5" style={{ color: '#6B7280' }}>Next Week's Goal</label>
              <textarea id="wu-next" value={nextWeek} onChange={(e) => setNextWeek(e.target.value)} rows={2} className={field} style={inputStyle} />
            </div>

            <div>
              <label htmlFor="wu-note" className="block text-xs font-bold mb-1.5" style={{ color: '#6B7280' }}>Contractor Note</label>
              <textarea id="wu-note" value={note} onChange={(e) => setNote(e.target.value)} rows={2} className={field} style={inputStyle} />
            </div>

            {error && <p role="alert" className="text-sm font-semibold" style={{ color: '#DC2626' }}>{error}</p>}

            <div className="flex gap-3 pt-1">
              <button type="button" onClick={onClose}
                className="flex-1 py-2.5 rounded-xl text-sm font-semibold focus:outline-none" style={{ backgroundColor: '#F0EEE9', color: '#6B7280' }}>
                Cancel
              </button>
              <button type="button" onClick={save} disabled={saving}
                className="flex-1 py-2.5 rounded-xl text-sm font-bold focus:outline-none disabled:opacity-60" style={{ backgroundColor: '#002147', color: '#D4AF37' }}>
                {saving ? 'Saving…' : update.id ? 'Save Changes' : 'Post Update'}
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

function ProjectLog({ log, photos, onEdit, onNotify }) {
  const [showOlder, setShowOlder] = useState(false);
  const [latest, ...older] = log;
  return (
    <div className="space-y-3" data-testid="project-log">
      <UpdateCard update={latest} photos={photos} onEdit={onEdit} onNotify={onNotify} latest />
      {older.length > 0 && (
        <>
          <button type="button" onClick={() => setShowOlder((v) => !v)} className="text-xs font-semibold px-1 underline" style={{ color: '#6B7280' }}>
            {showOlder ? 'Hide earlier updates' : `Show earlier updates (${older.length})`}
          </button>
          {showOlder && older.map((u) => (
            <UpdateCard key={u.id} update={u} photos={photos} onEdit={onEdit} onNotify={onNotify} startOpen={false} />
          ))}
        </>
      )}
    </div>
  );
}

// Every project with its whole log of updates, plus the photos they show.
// Before migration 065 the log loads without weeks, photos or notified dates.
async function loadUpdates() {
  const sel = (cols) => supabase.from('projects').select(`
      id, project_name, label, category,
      managed_client:clients(full_name, email),
      client_profile:profiles(full_name),
      weekly_updates(${cols})`).order('created_at', { ascending: false });
  let { data, error } = await sel(`${BASE_COLS}, ${NEW_COLS}`);
  const needsMigration = !!error;
  if (error) ({ data, error } = await sel(BASE_COLS));
  if (error || !data) return { needsMigration, rows: null, photos: [] };
  const rows = data.map((p) => ({ project: p, log: sortLog(p.weekly_updates) }));
  const ids = [...new Set(data.flatMap((p) => (p.weekly_updates ?? []).flatMap((u) => u.photo_ids ?? [])))];
  const { data: photos } = ids.length
    ? await supabase.from('photo_logs').select('id, image_url, caption, created_at').in('id', ids)
    : { data: [] };
  return { needsMigration, rows, photos: photos ?? [] };
}

export default function WeeklyUpdates() {
  const { user, profile, isAdmin, loading } = useAuth();
  const [rows, setRows]       = useState([]); // { project, log: update[] }[]
  const [photos, setPhotos]   = useState({}); // photo_logs id → row
  const [fetching, setFetching] = useState(true);
  const [needsMigration, setNeedsMigration] = useState(false);
  const [editing, setEditing] = useState(null); // { update, notifyOnly }

  const addPhotos = (list) => setPhotos((m) => ({ ...m, ...Object.fromEntries((list ?? []).map((p) => [p.id, p])) }));

  useEffect(() => {
    if (loading || !user) return undefined;
    let live = true;
    loadUpdates().then((res) => {
      if (!live) return;
      setNeedsMigration(res.needsMigration);
      if (res.rows) setRows(res.rows);
      addPhotos(res.photos);
      setFetching(false);
    });
    return () => { live = false; };
  }, [user, loading]);

  function toDisplay(project, update) {
    const clientName = project.managed_client?.full_name ?? project.client_profile?.full_name ?? 'Client';
    const defaultPhases = DEFAULT_PHASES[project.category] || [];
    return {
      id: update?.id ?? null,
      projectId: project.id,
      clientColor: getAvatarColour(project.id),
      label: project.label || project.category || 'Project',
      category: project.category || '',
      project: project.project_name,
      client: clientName,
      currentPhase: update?.current_phase ?? '',
      phases: update?.phases?.length ? update.phases : defaultPhases,
      activePhaseIndex: update?.active_phase_index ?? 0,
      progressPercent: update?.progress_percent ?? 0,
      status: update?.status ?? 'on-track',
      thisWeek: update?.this_week ?? [],
      nextWeekGoal: update?.next_week_goal ?? '',
      contractorNote: update?.contractor_note ?? '',
      updatedAt: update?.updated_at ?? null,
      createdAt: update?.created_at ?? null,
      weekOf: update?.week_of ?? (update?.updated_at ? mondayOf(new Date(update.updated_at)) : null),
      photoIds: update?.photo_ids ?? [],
      notifiedAt: update?.notified_at ?? null,
      hasUpdate: !!update,
    };
  }

  // A new week's update starts from the latest one: same phases, phase and
  // progress; this week's items, photos and notes start empty.
  function startNewWeek(latest) {
    setEditing({ update: { ...latest, id: null, weekOf: mondayOf(), thisWeek: [], nextWeekGoal: '', contractorNote: '', photoIds: [], notifiedAt: null } });
  }

  function onSaved(saved) {
    setRows((list) => list.map((r) => (r.project.id !== saved.project_id ? r
      : { ...r, log: sortLog([saved, ...r.log.filter((u) => u.id !== saved.id)]) })));
    const row = rows.find((r) => r.project.id === saved.project_id);
    return toDisplay(row.project, saved);
  }
  function onNotified(id, at) {
    setRows((list) => list.map((r) => ({ ...r, log: r.log.map((u) => (u.id === id ? { ...u, notified_at: at } : u)) })));
  }

  if (loading || !user) return null;

  const thisMonday = mondayOf();
  const projects = rows.map(({ project, log }) => ({ project, log: log.map((u) => toDisplay(project, u)), blank: toDisplay(project, null) }));
  const withUpdates = projects.filter((p) => p.log.length > 0);
  const latestOf = (p) => p.log[0] ?? p.blank;

  const onTrack   = withUpdates.filter((p) => p.log[0].status === 'on-track').length;
  const attention = withUpdates.filter((p) => p.log[0].status === 'attention').length;
  const delayed   = withUpdates.filter((p) => p.log[0].status === 'delayed').length;
  const editingRow = editing && rows.find((r) => r.project.id === editing.update.projectId);

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-10">

      {/* Header */}
      <div className="mb-8">
        <p className="text-xs font-bold tracking-[0.18em] uppercase mb-1" style={{ color: '#D4AF37' }}>
          {isAdmin ? 'Contractor Tool' : 'Client Portal'}
        </p>
        <div className="flex items-center gap-3 flex-wrap">
          <h2 className="text-2xl font-bold" style={{ color: '#002147' }}>
            {isAdmin ? 'Progress Updates' : 'Your Project Update'}
          </h2>
          {!isAdmin && (
            <span className="text-xs px-2.5 py-1 rounded-full font-bold"
              style={{ backgroundColor: getAvatarColour(user?.id) + '22', color: getAvatarColour(user?.id), border: `1px solid ${getAvatarColour(user?.id)}40` }}>
              {profile?.full_name || user?.email}
            </span>
          )}
        </div>
        <p className="text-sm mt-1" style={{ color: '#6B7280' }}>{TODAY} · {weekLabel(thisMonday)}</p>
        {needsMigration && isAdmin && (
          <p role="alert" className="text-sm font-semibold mt-3" style={{ color: '#DC2626' }}>
            Run migration 065 in Supabase to keep each week’s update, add photos and notify clients.
          </p>
        )}
      </div>

      {fetching ? (
        <div className="flex items-center gap-3 py-20 justify-center">
          <svg className="animate-spin" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#D4AF37" strokeWidth="2.5" strokeLinecap="round">
            <circle cx="12" cy="12" r="10" strokeOpacity="0.2" /><path d="M12 2a10 10 0 0 1 10 10" />
          </svg>
          <span className="text-sm" style={{ color: '#9CA3AF' }}>Loading updates…</span>
        </div>
      ) : (
        <>
          {/* Stats — admin only */}
          {isAdmin && (
            <div className="grid grid-cols-3 gap-4 mb-8">
              {[
                { label: 'On Track',  value: onTrack,   color: '#059669', bg: '#ECFDF5', border: '#6EE7B7' },
                { label: 'Attention', value: attention,  color: '#D97706', bg: '#FFFBEB', border: '#FCD34D' },
                { label: 'Delayed',   value: delayed,    color: '#DC2626', bg: '#FEF2F2', border: '#FECACA' },
              ].map((s) => (
                <div key={s.label} className="rounded-2xl p-4 text-center" style={{ backgroundColor: s.bg, border: `1.5px solid ${s.border}` }}>
                  <p className="text-2xl font-bold" style={{ color: s.color }}>{s.value}</p>
                  <p className="text-xs font-semibold mt-1" style={{ color: '#6B7280' }}>{s.label}</p>
                </div>
              ))}
            </div>
          )}

          {/* This week, per project — admin only */}
          {isAdmin && (
            <div className="mb-10">
              <div className="flex items-center justify-between mb-4">
                <h3 className="font-bold text-base" style={{ color: '#002147' }}>
                  This week
                  <span className="ml-2 text-xs font-normal" style={{ color: '#9CA3AF' }}>— post one update per project each week</span>
                </h3>
                <span className="text-xs font-semibold px-2.5 py-1 rounded-full" style={{ backgroundColor: '#002147', color: '#D4AF37' }}>
                  {projects.length} Projects
                </span>
              </div>

              {projects.length === 0 ? (
                <div className="rounded-2xl p-8 text-center" style={{ backgroundColor: '#fff', border: '1.5px dashed #E8E6E1' }}>
                  <p className="text-sm font-semibold mb-1" style={{ color: '#374151' }}>No projects yet</p>
                  <p className="text-xs" style={{ color: '#9CA3AF' }}>Go to the Project Dashboard to create your first client project.</p>
                </div>
              ) : (
                <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
                  {projects.map((p) => {
                    const u = latestOf(p);
                    const cfg = STATUS_CFG[u.status] ?? STATUS_CFG['on-track'];
                    const doneThisWeek = p.log[0]?.weekOf === thisMonday;
                    return (
                      <div key={u.projectId} data-testid="week-card"
                        className="rounded-2xl p-4 flex flex-col gap-3"
                        style={{ backgroundColor: '#fff', border: `1.5px solid ${u.clientColor}30`, boxShadow: '0 2px 10px rgba(0,33,71,0.06)' }}>
                        <div className="flex items-center gap-3">
                          <div className="w-10 h-10 rounded-xl flex items-center justify-center font-bold text-white shrink-0"
                            style={{ backgroundColor: u.clientColor, fontSize: '0.75rem' }}>
                            {u.client.split(' ').map((w) => w[0]).join('')}
                          </div>
                          <div className="min-w-0">
                            <p className="font-bold text-sm truncate" style={{ color: '#002147' }}>{u.client}</p>
                            <p className="text-xs truncate" style={{ color: '#9CA3AF' }}>{u.project}</p>
                          </div>
                        </div>

                        <div>
                          <div className="flex justify-between text-xs mb-1" style={{ color: '#9CA3AF' }}>
                            <span>{u.hasUpdate ? u.currentPhase || '—' : 'Not started'}</span>
                            <span className="font-semibold" style={{ color: u.clientColor }}>{u.progressPercent}%</span>
                          </div>
                          <div className="w-full rounded-full" style={{ height: '5px', backgroundColor: '#F0EEE9' }}>
                            <div className="h-full rounded-full" style={{ width: `${u.progressPercent}%`, backgroundColor: u.clientColor }} />
                          </div>
                        </div>

                        <div className="flex items-center justify-between gap-2">
                          {doneThisWeek ? (
                            <span className="text-xs px-2 py-0.5 rounded-full font-semibold" style={{ backgroundColor: cfg.bg, color: cfg.text, border: `1px solid ${cfg.border}` }}>
                              Posted · {cfg.label}
                            </span>
                          ) : (
                            <span className="text-xs" style={{ color: '#B45309' }}>{u.hasUpdate ? `Last: ${weekLabel(u.weekOf, { year: false }).replace('Week of ', '')}` : 'No update posted'}</span>
                          )}
                          <button type="button"
                            onClick={() => (doneThisWeek ? setEditing({ update: p.log[0] }) : startNewWeek(u))}
                            className="text-xs font-bold px-3 py-1.5 rounded-lg focus:outline-none whitespace-nowrap"
                            style={{ backgroundColor: '#002147', color: '#D4AF37' }}>
                            {doneThisWeek ? 'Edit this week' : '+ Post this week'}
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}

              <div className="flex items-center gap-4 mt-10 mb-6">
                <div className="flex-1 h-px" style={{ backgroundColor: '#E8E6E1' }} />
                <p className="text-xs font-bold tracking-[0.14em] uppercase" style={{ color: '#9CA3AF' }}>Update History</p>
                <div className="flex-1 h-px" style={{ backgroundColor: '#E8E6E1' }} />
              </div>
            </div>
          )}

          {/* Each project's log */}
          <div className="space-y-8">
            {withUpdates.length === 0 ? (
              <div className="text-center py-16">
                <p className="text-sm font-semibold" style={{ color: '#9CA3AF' }}>
                  {isAdmin ? 'No updates posted yet. Use “+ Post this week” above to post the first update.' : 'No update available for your project yet.'}
                </p>
              </div>
            ) : (
              withUpdates.map((p) => (
                <div key={p.project.id}>
                  <div className="flex items-center gap-2 mb-2 px-1">
                    <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: p.log[0].clientColor }} />
                    <p className="text-xs font-bold" style={{ color: p.log[0].clientColor }}>{p.log[0].client}</p>
                    <span className="text-xs" style={{ color: '#9CA3AF' }}>· {p.log[0].project}</span>
                  </div>
                  <ProjectLog log={p.log} photos={photos}
                    onEdit={isAdmin ? (u) => setEditing({ update: u }) : null}
                    onNotify={isAdmin && !needsMigration ? (u) => setEditing({ update: u, notifyOnly: true }) : null} />
                </div>
              ))
            )}
          </div>
        </>
      )}

      {editing && isAdmin && editingRow && (
        <EditModal
          key={`${editing.update.id ?? 'new'}-${editing.notifyOnly ? 'n' : 'e'}`}
          update={editing.update}
          notifyOnly={editing.notifyOnly}
          photos={photos}
          addPhotos={addPhotos}
          userId={user.id}
          client={editingRow.project.managed_client}
          onSaved={onSaved}
          onNotified={onNotified}
          onClose={() => setEditing(null)}
        />
      )}
    </div>
  );
}
