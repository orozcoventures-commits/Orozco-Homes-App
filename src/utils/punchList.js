// Punch list and warranty requests (migration 072).
// kind 'punch': final fixes before closing the job; 'warranty': a problem
// reported after the job (by the client in the portal, or by you).

export const PUNCH_STATUS = {
  open:      { label: 'To do',     color: '#92400E', bg: '#FFFBEB', border: '#FDE68A' },
  scheduled: { label: 'Scheduled', color: '#1E40AF', bg: '#EFF6FF', border: '#BFDBFE' },
  done:      { label: 'Done',      color: '#065F46', bg: '#ECFDF5', border: '#A7F3D0' },
};
export const punchStatus = (key) => PUNCH_STATUS[key] ?? PUNCH_STATUS.open;

export const PUNCH_KINDS = {
  punch:    { label: 'Punch list',        hint: 'Final fixes before you close the job.' },
  warranty: { label: 'Warranty requests', hint: 'Problems reported after the job — by the client in the portal, or by you after a call.' },
};

// Open first (oldest first), then scheduled, then done (newest done first).
const ORDER = { open: 0, scheduled: 1, done: 2 };
export function sortPunch(items) {
  return [...(items ?? [])].sort((a, b) => (ORDER[a.status] ?? 0) - (ORDER[b.status] ?? 0)
    || (a.status === 'done'
      ? String(b.done_at ?? '').localeCompare(String(a.done_at ?? ''))
      : String(a.created_at).localeCompare(String(b.created_at))));
}

export const fmtPunchDate = (iso) => (iso ? new Date(iso).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }) : '');
