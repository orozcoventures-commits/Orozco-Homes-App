import { useState } from 'react';

// The project schedule as the client sees it: task name, dates and status only.
// Rows come from get_project_schedule / get_pin_project_schedule (migration 067),
// which never return the subcontractor, equipment or notes.

const NAVY = '#002147';

const STATUS = {
  pending:     { label: 'Scheduled',   bg: '#EFF6FF', color: '#1D4ED8' },
  in_progress: { label: 'In progress', bg: '#FFFBEB', color: '#B45309' },
  completed:   { label: 'Done',        bg: '#ECFDF5', color: '#047857' },
  delayed:     { label: 'Delayed',     bg: '#FEF2F2', color: '#B91C1C' },
};

function dateRange(startIso, endIso) {
  const start = new Date(startIso);
  const end = new Date(endIso);
  const day = (d, withYear) => d.toLocaleDateString('en-US', {
    weekday: 'short', month: 'short', day: 'numeric', ...(withYear ? { year: 'numeric' } : {}),
  });
  const sameYear = start.getFullYear() === end.getFullYear();
  const thisYear = start.getFullYear() === new Date().getFullYear();
  if (start.toDateString() === end.toDateString()) return day(start, !thisYear);
  return `${day(start, !sameYear || !thisYear)} – ${day(end, !thisYear)}`;
}

function Row({ item, first }) {
  const s = STATUS[item.status] ?? STATUS.pending;
  return (
    <li className="flex items-center gap-3 py-2.5" style={{ borderTop: first ? 'none' : '1px solid #F3F2EF' }}>
      <div className="flex-1 min-w-0">
        <p className="text-sm font-semibold truncate" style={{ color: NAVY }}>{item.task_name}</p>
        <p className="text-xs" style={{ color: '#6B7280' }}>{dateRange(item.start, item.end)}</p>
      </div>
      <span className="shrink-0 text-xs font-semibold px-2 py-0.5 rounded-full" style={{ backgroundColor: s.bg, color: s.color }}>
        {s.label}
      </span>
    </li>
  );
}

export default function ClientSchedule({ items }) {
  const [showDone, setShowDone] = useState(false);
  if (!items?.length) {
    return <p className="text-sm" style={{ color: '#9CA3AF' }}>Your schedule will appear here once the work dates are set.</p>;
  }
  const done = items.filter((i) => i.status === 'completed');
  const upcoming = items.filter((i) => i.status !== 'completed');
  return (
    <div>
      {upcoming.length > 0
        ? <ul>{upcoming.map((i, n) => <Row key={i.id} item={i} first={n === 0} />)}</ul>
        : <p className="text-sm" style={{ color: '#6B7280' }}>All scheduled work is done.</p>}
      {done.length > 0 && (
        <div className="mt-2">
          <button type="button" onClick={() => setShowDone((v) => !v)}
            className="text-xs font-semibold focus:outline-none focus:underline" style={{ color: NAVY }}>
            {showDone ? 'Hide' : 'Show'} finished work ({done.length})
          </button>
          {showDone && <ul className="mt-1">{done.map((i) => <Row key={i.id} item={i} />)}</ul>}
        </div>
      )}
      <p className="text-xs mt-3" style={{ color: '#9CA3AF' }}>Dates can change with weather, inspections and materials — we’ll keep this up to date.</p>
    </div>
  );
}
