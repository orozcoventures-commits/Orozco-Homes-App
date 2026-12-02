// Progress Updates as a weekly log (migration 065): one entry per week, kept
// for the client to look back on, with photos from the Photo Log.

export const PHOTO_CATEGORIES = ['Demo', 'Framing', 'Plumbing', 'Electrical', 'Tile', 'Cabinets', 'Finishing'];

const iso = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

// Monday of the week that contains `date` (YYYY-MM-DD, local time).
export function mondayOf(date = new Date()) {
  const d = typeof date === 'string' ? new Date(`${date}T12:00:00`) : new Date(date);
  d.setDate(d.getDate() - ((d.getDay() + 6) % 7));
  return iso(d);
}

export function weekLabel(weekOf, { year = true } = {}) {
  if (!weekOf) return '';
  const d = new Date(`${String(weekOf).slice(0, 10)}T12:00:00`);
  return `Week of ${d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', ...(year && { year: 'numeric' }) })}`;
}

// "week of Nov 30" inside a sentence.
const weekPhrase = (weekOf, opts) => weekLabel(weekOf, opts).replace(/^Week/, 'week');

// Newest week first; two entries in the same week → the later one first.
export const sortLog = (list) => [...(list ?? [])].sort((a, b) =>
  String(b.week_of ?? b.updated_at ?? '').slice(0, 10).localeCompare(String(a.week_of ?? a.updated_at ?? '').slice(0, 10))
  || String(b.created_at ?? b.updated_at ?? '').localeCompare(String(a.created_at ?? a.updated_at ?? '')));

// Photo category that best fits the current phase (for photos added to an update).
export function guessCategory(phase = '') {
  const p = phase.toLowerCase();
  const map = [['demo', 'Demo'], ['fram', 'Framing'], ['plumb', 'Plumbing'], ['rough', 'Plumbing'], ['mep', 'Plumbing'], ['electr', 'Electrical'], ['tile', 'Tile'],
    ['waterproof', 'Tile'], ['cabinet', 'Cabinets'], ['counter', 'Cabinets']];
  return map.find(([k]) => p.includes(k))?.[1] ?? 'Finishing';
}

const firstName = (name) => (name ?? '').trim().split(/\s+/)[0] || '';

// In-app message to the client when an update is posted.
export function notifyMessage(u) {
  const parts = [`Your progress update for the ${weekPhrase(u.weekOf, { year: false })} is posted`];
  const where = [u.currentPhase && `current phase: ${u.currentPhase}`, `${u.progressPercent ?? 0}% complete`].filter(Boolean).join(', ');
  return `${parts[0]} (${where}). Open Project Overview to see this week's work${u.photoIds?.length ? ' and photos' : ''}.`;
}

// Email to the client (opened in the user's email app).
export function notifyEmail(u, { clientName, url, senderName = 'Orozco Homes' }) {
  const first = firstName(clientName);
  const lines = [
    first ? `Hi ${first},` : 'Hello,',
    '',
    `Here is your progress update for the ${weekPhrase(u.weekOf)} — ${u.project}.`,
    '',
    `Current phase: ${u.currentPhase || '—'} (${u.progressPercent ?? 0}% complete)`,
  ];
  if (u.thisWeek?.length) lines.push('', 'Completed this week:', ...u.thisWeek.map((t) => `• ${t}`));
  if (u.nextWeekGoal) lines.push('', `Next week: ${u.nextWeekGoal}`);
  if (u.contractorNote) lines.push('', u.contractorNote);
  lines.push('', `See the details${u.photoIds?.length ? ' and photos' : ''} in your client portal:`, url, '', 'Thank you,', senderName);
  return {
    subject: `Orozco Homes — Progress update, ${weekPhrase(u.weekOf, { year: false })}`,
    body: lines.join('\n'),
  };
}
