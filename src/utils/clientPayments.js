// Client payments (Projects → Payments, migration 063): the payment schedule
// from the signed Construction Agreement, plus approved change orders. Invoices
// and payments are made in QuickBooks; the app tracks what is left to collect.

export const PAYMENT_STATUS = {
  not_due:  { label: 'Not due',  color: '#6B7280', bg: '#F9F8F6', border: '#E8E6E1' },
  invoiced: { label: 'Invoiced', color: '#92400E', bg: '#FFFBEB', border: '#FDE68A' },
  paid:     { label: 'Paid',     color: '#166534', bg: '#F0FDF4', border: '#BBF7D0' },
};

export const toMoney = (v) => {
  const n = Number(String(v ?? '').replace(/[^0-9.-]/g, ''));
  return Number.isFinite(n) ? Math.round(n * 100) / 100 : 0;
};
const isoDate = (v) => (/^\d{4}-\d{2}-\d{2}$/.test(String(v ?? '')) ? v : null);
// Past its due date and not paid yet. `today` is YYYY-MM-DD.
export const isOverdue = (row, today) => row.status !== 'paid' && !!row.due_on && row.due_on < today;
export const coDelta = (co) => (Number(co.new_cost) || 0) - (Number(co.original_cost) || 0);

// The latest signed contract (client-signed or fully signed) → its values.
export const contractValues = (c) => c?.sent_snapshot ?? c?.form_data ?? {};

// Schedule rows from a contract: deposit, draw 1, draw 2, final payment.
export function rowsFromContract(contract, projectId) {
  const v = contractValues(contract);
  const rows = [
    { kind: 'deposit', label: 'Deposit', amount: toMoney(v.deposit_amount), due_on: isoDate(v.deposit_due_date) },
    { kind: 'draw', label: v.milestone_1_desc ? `Draw 1 – ${v.milestone_1_desc}` : 'Draw 1', amount: toMoney(v.milestone_1_amount) },
    { kind: 'draw', label: v.milestone_2_desc ? `Draw 2 – ${v.milestone_2_desc}` : 'Draw 2', amount: toMoney(v.milestone_2_amount) },
    { kind: 'final', label: 'Final payment (substantial completion)', amount: toMoney(v.final_payment_amount) },
  ];
  // due_on is only sent when the contract has one (works before migration 064).
  return rows.filter((r) => r.amount > 0).map(({ due_on, ...r }, i) => ({
    ...r, ...(due_on && { due_on }), label: r.label.slice(0, 200), project_id: projectId, contract_id: contract.id, sort: (i + 1) * 10,
  }));
}

// A row for an approved change order (a credit is a negative amount).
export const rowFromChangeOrder = (co, projectId) => ({
  kind: 'change_order', project_id: projectId, change_work_id: co.id, sort: 500,
  label: `Change order – ${co.title}`.slice(0, 200), amount: Math.round(coDelta(co) * 100) / 100,
});

export function paymentTotals(rows, today = '') {
  const sum = (f) => rows.filter(f).reduce((s, r) => s + (Number(r.amount) || 0), 0);
  const total = sum(() => true);
  const paid = sum((r) => r.status === 'paid');
  const invoiced = sum((r) => r.status === 'invoiced');
  const overdue = today ? sum((r) => isOverdue(r, today)) : 0;
  return { total, paid, invoiced, overdue, notInvoiced: total - paid - invoiced, left: total - paid };
}
