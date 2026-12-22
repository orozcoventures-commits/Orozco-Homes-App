import { useState } from 'react';
import { punchStatus, sortPunch, fmtPunchDate } from '../utils/punchList';

// Client portal (signed-in and PIN): the final checklist, and — once the
// project is Completed — warranty requests with a "Report a problem" form.
// data: { stage, items } from get_project_punch / get_pin_project_punch.
// onReport(title, details, name) → Promise<string|null> (error text or null).

const NAVY = '#002147';
const GOLD = '#D4AF37';
const box = { border: '1px solid #D1D5DB', backgroundColor: '#fff', color: '#1F2937' };

function Item({ item }) {
  const s = punchStatus(item.status);
  return (
    <li className="py-2.5" style={{ borderTop: '1px solid #F3F2EF' }} data-testid="client-punch-item">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-sm font-semibold" style={{ color: NAVY, textDecoration: item.status === 'done' ? 'line-through' : 'none' }}>{item.title}</p>
          {item.details && <p className="text-xs mt-0.5 whitespace-pre-line" style={{ color: '#6B7280' }}>{item.details}</p>}
          {item.response && (
            <p className="text-xs mt-1 px-2 py-1 rounded-md" style={{ backgroundColor: '#F9F8F6', color: '#374151' }}>
              <strong style={{ color: NAVY }}>Orozco Homes:</strong> {item.response}
            </p>
          )}
          {item.kind === 'warranty' && (
            <p className="text-[11px] mt-0.5" style={{ color: '#9CA3AF' }}>
              Reported {fmtPunchDate(item.created_at)}{item.status === 'done' && item.done_at ? ` · fixed ${fmtPunchDate(item.done_at)}` : ''}
            </p>
          )}
        </div>
        <span className="shrink-0 text-[11px] font-bold px-2 py-0.5 rounded-full" style={{ backgroundColor: s.bg, color: s.color, border: `1px solid ${s.border}` }}>
          {s.label}
        </span>
      </div>
    </li>
  );
}

export default function ClientPunchList({ data, onReport, askName = false }) {
  const [open, setOpen] = useState(false);
  const [title, setTitle] = useState('');
  const [details, setDetails] = useState('');
  const [name, setName] = useState('');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState(null); // { ok, text }

  const items = data?.items ?? [];
  const punch = sortPunch(items.filter((i) => i.kind === 'punch'));
  const warranty = sortPunch(items.filter((i) => i.kind === 'warranty'));
  const completed = data?.stage === 'completed';
  if (!punch.length && !warranty.length && !completed) return null;
  const left = punch.filter((i) => i.status !== 'done').length;

  async function send(e) {
    e.preventDefault();
    if (title.trim().length < 3) { setMsg({ ok: false, text: 'Please describe the problem in a few words.' }); return; }
    setBusy(true); setMsg(null);
    const err = await onReport(title.trim(), details.trim(), name.trim());
    setBusy(false);
    if (err) { setMsg({ ok: false, text: err }); return; }
    setTitle(''); setDetails(''); setOpen(false);
    setMsg({ ok: true, text: 'Thank you — we got your request and will contact you soon.' });
  }

  return (
    <div className="space-y-5" data-testid="client-punch">
      {punch.length > 0 && (
        <div>
          <p className="text-sm font-bold" style={{ color: NAVY }}>Final checklist</p>
          <p className="text-xs mb-1" style={{ color: '#6B7280' }}>
            {left ? `The last ${left === 1 ? 'item' : `${left} items`} we will finish before we close your project.` : 'Everything on the final checklist is done.'}
          </p>
          <ul>{punch.map((i) => <Item key={i.id} item={i} />)}</ul>
        </div>
      )}

      {(completed || warranty.length > 0) && (
        <div>
          <p className="text-sm font-bold" style={{ color: NAVY }}>Warranty</p>
          <p className="text-xs mb-1" style={{ color: '#6B7280' }}>
            Our work has a one-year workmanship warranty. If something is not right, tell us here.
            For a water leak or anything urgent, please call us right away.
          </p>
          {warranty.length > 0 && <ul>{warranty.map((i) => <Item key={i.id} item={i} />)}</ul>}
          {msg && (
            <p role={msg.ok ? 'status' : 'alert'} className="text-xs font-semibold mt-2" style={{ color: msg.ok ? '#065F46' : '#DC2626' }}>{msg.text}</p>
          )}
          {completed && !open && (
            <button type="button" onClick={() => { setOpen(true); setMsg(null); }} className="mt-2 px-3 py-1.5 rounded-lg text-xs font-bold" style={{ backgroundColor: NAVY, color: GOLD }}>
              Report a problem
            </button>
          )}
          {completed && open && (
            <form onSubmit={send} className="mt-2 rounded-xl p-3 space-y-2" style={{ backgroundColor: '#F9F8F6', border: '1px solid #E8E6E1' }}>
              <label className="block">
                <span className="block text-xs font-bold mb-1" style={{ color: '#6B7280' }}>What is the problem?</span>
                <input value={title} onChange={(e) => { setTitle(e.target.value.slice(0, 200)); setMsg(null); }} autoFocus
                  placeholder="e.g. Bathroom door sticks when closing" className="w-full text-sm px-2.5 py-1.5 rounded-lg focus:outline-none" style={box} />
              </label>
              <label className="block">
                <span className="block text-xs font-bold mb-1" style={{ color: '#6B7280' }}>Details (optional) — where, and since when</span>
                <textarea value={details} onChange={(e) => setDetails(e.target.value.slice(0, 2000))} rows={3}
                  className="w-full text-sm px-2.5 py-1.5 rounded-lg focus:outline-none" style={box} />
              </label>
              {askName && (
                <label className="block">
                  <span className="block text-xs font-bold mb-1" style={{ color: '#6B7280' }}>Your name</span>
                  <input value={name} onChange={(e) => setName(e.target.value.slice(0, 200))} className="w-full sm:w-72 text-sm px-2.5 py-1.5 rounded-lg focus:outline-none" style={box} />
                </label>
              )}
              <div className="flex gap-2">
                <button type="submit" disabled={busy} className="px-3 py-1.5 rounded-lg text-xs font-bold disabled:opacity-60" style={{ backgroundColor: NAVY, color: GOLD }}>
                  {busy ? 'Sending…' : 'Send request'}
                </button>
                <button type="button" onClick={() => { setOpen(false); setMsg(null); }} className="px-3 py-1.5 rounded-lg text-xs font-semibold" style={{ color: '#6B7280' }}>Cancel</button>
              </div>
            </form>
          )}
        </div>
      )}
    </div>
  );
}
