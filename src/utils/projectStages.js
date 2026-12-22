// Project stage (migrations 055, 071): where a project is in its life. Separate from
// a weekly update's On Track / Needs Attention / Delayed, which describes how
// an active job is going. Projects without a stage (before 055) count as Active.

export const STAGES = [
  { key: 'active',    label: 'Active',    color: '#065F46', bg: '#ECFDF5', border: '#A7F3D0', hint: 'Approved — work is happening' },
  { key: 'potential', label: 'Potential', color: '#1E40AF', bg: '#EFF6FF', border: '#BFDBFE', hint: 'Not approved yet' },
  { key: 'on-hold',   label: 'On Hold',   color: '#92400E', bg: '#FFFBEB', border: '#FDE68A', hint: 'Approved but paused' },
  { key: 'completed', label: 'Completed', color: '#4B5563', bg: '#F3F4F6', border: '#E5E7EB', hint: 'Finished' },
  { key: 'lost',      label: 'Lost',      color: '#991B1B', bg: '#FEF2F2', border: '#FECACA', hint: 'Client decided not to work with us' },
];
// Stages hidden on the Dashboard until "Show …" is clicked.
export const HIDDEN_STAGES = ['completed', 'lost'];

// Why a project was lost (migration 071, admin only).
export const LOST_REASONS = [
  { key: 'other-contractor', label: 'Went with another contractor' },
  { key: 'price',            label: 'Price / budget' },
  { key: 'timing',           label: 'Timing' },
  { key: 'not-doing',        label: 'Decided not to do the project' },
  { key: 'other',            label: 'Other' },
];
export const lostReasonLabel = (key) => LOST_REASONS.find((r) => r.key === key)?.label ?? 'Other';
export const STAGE_KEYS = STAGES.map((s) => s.key);
export const stageOf = (project) => (STAGE_KEYS.includes(project?.stage) ? project.stage : 'active');
export const stageInfo = (key) => STAGES.find((s) => s.key === key) ?? STAGES[0];

// [{ stage, projects }] in stage order, keeping each list's own order; empty groups left out.
export function groupByStage(projects) {
  return STAGES
    .map((stage) => ({ stage, projects: (projects ?? []).filter((p) => stageOf(p) === stage.key) }))
    .filter((g) => g.projects.length > 0);
}
