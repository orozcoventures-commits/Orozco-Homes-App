// Follow-ups for paused and unanswered projects (Dashboard → "Follow up",
// migration 070). A project is due when its follow-up date has come:
//   - the next follow-up date typed at the last follow-up, if there is one;
//   - otherwise N days after the later of: the stage change, the last follow-up.

export const FOLLOW_UP_DAYS = { 'on-hold': 60, potential: 14 };

const DAY = 24 * 60 * 60 * 1000;
const localDay = (d) => new Date(d).toLocaleDateString('en-CA'); // YYYY-MM-DD, local time
export const addDays = (date, days) => localDay(new Date(new Date(date).getTime() + days * DAY));
export const daysSince = (date, now = new Date()) => Math.max(0, Math.floor((now - new Date(date)) / DAY));

/**
 * project: { stage, stage_changed_at, created_at }; last: latest follow-up row or null.
 * Returns null for stages without follow-ups, else { dueOn, due, since, days, waitDays }.
 */
export function followUpStatus(project, last, now = new Date()) {
  const waitDays = FOLLOW_UP_DAYS[project?.stage];
  if (!waitDays) return null;
  const stageAt = project.stage_changed_at ?? project.created_at;
  // A follow-up logged before the latest stage change doesn't count for this stage.
  const lastCounts = last && new Date(last.followed_up_at) >= new Date(stageAt);
  const since = lastCounts ? last.followed_up_at : stageAt;
  const dueOn = lastCounts && last.next_follow_up_on ? last.next_follow_up_on : addDays(since, waitDays);
  return { dueOn, due: localDay(now) >= dueOn, since, days: daysSince(stageAt, now), waitDays, last: lastCounts ? last : null };
}
