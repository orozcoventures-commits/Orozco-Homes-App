// Projects → Payments: what is left to collect from the client on each project
// (migration 063). The schedule comes from the signed Construction Agreement
// (deposit, draws, final payment) plus approved change orders; each payment is
// marked Not due → Invoiced → Paid with dates and the QuickBooks invoice #.
// Invoicing and payments themselves stay in QuickBooks.
import { useEffect, useState } from 'react';
import { supabase } from '../lib/supabase';
import { useProject } from '../context/ProjectContext';
import { selectProjects } from '../lib/projectList';
import ProjectOptions from '../components/ProjectOptions';
import { fmtLongDate } from '../utils/proposalTemplate';
import {
  PAYMENT_STATUS, contractValues, paymentTotals, rowFromChangeOrder, rowsFromContract, toMoney,
} from '../utils/clientPayments';

const NAVY = '#002147';
const GOLD = '#D4AF37';
const card = { backgroundColor: '#fff', border: '1.5px solid #E8E6E1', boxShadow: '0 2px 12px rgba(0,33,71,0.05)' };
const box = { border: '1px solid #D1D5DB', color: '#1F2937', backgroundColor: '#fff' };
const fmt = (n) => `${n < 0 ? '−' : ''}$${Math.abs(Number(n) || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
const today = () => new Date().toLocaleDateString('en-CA');
const missingTable = (error) => /client_payments|schema cache|does not exist/i.test(error?.message ?? '');

function Stat({ label, value, color, testid }) {
  return (
    <div className="rounded-xl px-4 py-3" style={card} data-testid={testid}>
      <p className="text-[11px] font-bold uppercase tracking-wider" style={{ color: '#9CA3AF' }}>{label}</p>
      <p className="text-lg font-extrabold" style={{ color }}>{fmt(value)}</p>
    </div>
  );
}

function PaymentRow({ row, onSave, onDelete }) {
  const [label, setLabel] = useState(row.label);
  const [amount, setAmount] = useState(String(row.amount));
  const [qb, setQb] = useState(row.qb_ref ?? '');
  const st = PAYMENT_STATUS[row.status];
  const setStatus = (status) => onSave(row, {
    status,
    invoiced_on: status === 'not_due' ? null : row.invoiced_on || today(),
    paid_on: status === 'paid' ? row.paid_on || today() : null,
  });
  return (
    <tr style={{ borderTop: '1px solid #F3F4F6' }} data-testid="payment-row">
      <td className="py-2 pr-2 align-top">
        <textarea value={label} onChange={(e) => setLabel(e.target.value.replace(/\n/g, ' ').slice(0, 200))} aria-label="Payment description"
          onBlur={() => label.trim() && label !== row.label && onSave(row, { label: label.trim() })}
          rows={label.length > 28 ? 2 : 1}
          className="w-full text-sm font-semibold px-2 py-1 rounded-md resize-none focus:outline-none" style={{ ...box, color: NAVY, borderColor: 'transparent', minWidth: 200 }} />
        {row.kind === 'change_order' && <span className="block text-[11px] px-2" style={{ color: '#9CA3AF' }}>From an approved change order</span>}
      </td>
      <td className="py-2 pr-2 align-top w-28">
        <input value={amount} onChange={(e) => setAmount(e.target.value.replace(/[^0-9.-]/g, ''))} inputMode="decimal" aria-label={`Amount for ${row.label}`}
          onBlur={() => toMoney(amount) !== Number(row.amount) && onSave(row, { amount: toMoney(amount) })}
          className="w-full text-sm text-right px-2 py-1 rounded-md focus:outline-none" style={box} />
      </td>
      <td className="py-2 pr-2 align-top">
        <div className="flex gap-1" role="radiogroup" aria-label={`Status of ${row.label}`}>
          {Object.entries(PAYMENT_STATUS).map(([key, s]) => (
            <button key={key} type="button" role="radio" aria-checked={row.status === key} onClick={() => row.status !== key && setStatus(key)}
              className="px-2 py-1 rounded-md text-[11px] font-bold whitespace-nowrap"
              style={row.status === key ? { backgroundColor: s.bg, color: s.color, border: `1px solid ${s.border}` } : { color: '#9CA3AF', border: '1px solid #F3F4F6' }}>
              {s.label}
            </button>
          ))}
        </div>
      </td>
      <td className="py-2 pr-2 align-top text-xs" style={{ color: st.color }}>
        {row.status !== 'not_due' && (
          <label className="flex items-center gap-1 whitespace-nowrap">Invoiced
            <input type="date" value={row.invoiced_on ?? ''} onChange={(e) => onSave(row, { invoiced_on: e.target.value || null })} aria-label={`Invoiced date for ${row.label}`}
              className="px-1 py-0.5 rounded" style={box} />
          </label>
        )}
        {row.status === 'paid' && (
          <label className="flex items-center gap-1 whitespace-nowrap mt-1">Paid
            <input type="date" value={row.paid_on ?? ''} onChange={(e) => onSave(row, { paid_on: e.target.value || null })} aria-label={`Paid date for ${row.label}`}
              className="px-1 py-0.5 rounded" style={box} />
          </label>
        )}
      </td>
      <td className="py-2 pr-2 align-top w-28">
        <input value={qb} onChange={(e) => setQb(e.target.value.slice(0, 60))} placeholder="QB #" aria-label={`QuickBooks invoice number for ${row.label}`}
          onBlur={() => qb !== (row.qb_ref ?? '') && onSave(row, { qb_ref: qb.trim() })}
          className="w-full text-xs px-2 py-1 rounded-md focus:outline-none" style={box} />
      </td>
      <td className="py-2 align-top text-right">
        <button type="button" onClick={() => onDelete(row)} className="text-xs underline" style={{ color: '#9CA3AF' }} aria-label={`Remove ${row.label}`}>Remove</button>
      </td>
    </tr>
  );
}

export default function Payments() {
  const { state } = useProject();
  const [projects, setProjects] = useState(null);
  const [projectId, setProjectId] = useState(state.activeDbProject?.id ?? '');
  const [data, setData] = useState(null);   // { project, rows, contract, missing }
  const [msg, setMsg] = useState(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    selectProjects('id, project_name').then(({ data: list }) => setProjects(list ?? []));
  }, []);

  useEffect(() => {
    if (!projectId) return undefined;
    let live = true;
    (async () => {
      const [pay, con, cos] = await Promise.all([
        supabase.from('client_payments').select('*').eq('project_id', projectId).order('sort').order('created_at'),
        supabase.from('contracts').select('id, status, form_data, sent_snapshot, client_signed_at, contractor_signed_at, created_at')
          .eq('project_id', projectId).in('status', ['client_signed', 'signed']).order('created_at', { ascending: false }).limit(1),
        supabase.from('change_works').select('id, title, original_cost, new_cost, approved_at').eq('project_id', projectId).eq('status', 'approved'),
      ]);
      if (!live) return;
      if (pay.error) {
        setData({ project: projectId, rows: [], contract: null, missing: missingTable(pay.error) });
        if (!missingTable(pay.error)) setMsg({ status: 'error', text: `Could not load payments: ${pay.error.message}` });
        return;
      }
      let rows = pay.data ?? [];
      // Approved change orders are added to the schedule automatically.
      const have = new Set(rows.map((r) => r.change_work_id).filter(Boolean));
      const newCos = (cos.data ?? []).filter((co) => !have.has(co.id) && Math.round((Number(co.new_cost) || 0) - (Number(co.original_cost) || 0)) !== 0)
        .map((co) => rowFromChangeOrder(co, projectId));
      if (newCos.length) {
        const { data: added, error } = await supabase.from('client_payments').insert(newCos).select('*');
        if (!live) return;
        if (error) {
          // Another tab added them first (one row per change order) — reload.
          const again = await supabase.from('client_payments').select('*').eq('project_id', projectId);
          if (!live) return;
          rows = again.data ?? rows;
        } else rows = [...rows, ...(added ?? [])];
      }
      setData({ project: projectId, rows, contract: con.data?.[0] ?? null, missing: false });
      setMsg(newCos.length ? { status: 'ok', text: `Added ${newCos.length} approved change order${newCos.length > 1 ? 's' : ''} to the schedule.` } : null);
    })();
    return () => { live = false; };
  }, [projectId]);

  const current = data?.project === projectId ? data : null;
  const rows = current?.rows ?? [];
  const sorted = [...rows].sort((a, b) => a.sort - b.sort || String(a.created_at).localeCompare(String(b.created_at)));
  const t = paymentTotals(rows);
  const contract = current?.contract;
  const cv = contractValues(contract);
  const contractPrice = toMoney(cv.total_cost);
  const fromContract = rows.filter((r) => r.contract_id === contract?.id).reduce((s, r) => s + (Number(r.amount) || 0), 0);
  const scheduleOff = contract && rows.some((r) => r.contract_id === contract.id) && Math.abs(fromContract - contractPrice) > 0.5;

  const put = (row) => setData((d) => ({ ...d, rows: d.rows.some((r) => r.id === row.id) ? d.rows.map((r) => (r.id === row.id ? row : r)) : [...d.rows, row] }));
  async function save(row, patch) {
    const { data: saved, error } = await supabase.from('client_payments').update(patch).eq('id', row.id).select('*').single();
    if (error) { setMsg({ status: 'error', text: `Not saved: ${error.message}` }); return; }
    put(saved); setMsg(null);
  }
  async function remove(row) {
    if (!confirm(`Remove “${row.label}” from the schedule?`)) return;
    const { error } = await supabase.from('client_payments').delete().eq('id', row.id);
    if (error) { setMsg({ status: 'error', text: `Not removed: ${error.message}` }); return; }
    setData((d) => ({ ...d, rows: d.rows.filter((r) => r.id !== row.id) }));
  }
  async function insert(list, okText) {
    setBusy(true);
    const { data: added, error } = await supabase.from('client_payments').insert(list).select('*');
    setBusy(false);
    if (error) { setMsg({ status: 'error', text: missingTable(error) ? 'Not saved — run migration 063 in Supabase first.' : `Not saved: ${error.message}` }); return; }
    setData((d) => ({ ...d, rows: [...d.rows, ...(added ?? [])] }));
    setMsg({ status: 'ok', text: okText });
  }
  const fromContractRows = () => insert(rowsFromContract(contract, projectId), 'Payment schedule created from the contract.');
  const addRow = () => insert([{ project_id: projectId, kind: 'other', label: 'New payment', amount: 0, sort: 900 }], 'Payment added — type its description and amount.');

  const signedNote = contract && (contract.status === 'signed'
    ? `Construction Agreement fully signed${contract.contractor_signed_at ? ` on ${fmtLongDate(contract.contractor_signed_at.slice(0, 10))}` : ''}`
    : `Construction Agreement signed by the client${contract.client_signed_at ? ` on ${fmtLongDate(contract.client_signed_at.slice(0, 10))}` : ''} — waiting for your countersignature`);

  return (
    <div className="px-4 sm:px-6 py-8 max-w-5xl mx-auto" data-testid="payments-page">
      <p className="text-xs font-bold uppercase tracking-widest mb-1" style={{ color: GOLD }}>Projects</p>
      <h1 className="text-2xl font-bold" style={{ color: NAVY }}>Payments</h1>
      <p className="text-sm mt-0.5 mb-5" style={{ color: '#6B7280' }}>
        What is left to collect from the client. Invoice and receive payments in QuickBooks, then mark them here.
      </p>

      <select value={projectId} onChange={(e) => setProjectId(e.target.value)} aria-label="Project"
        className="w-full sm:w-96 text-sm px-3 py-2 rounded-xl mb-5 focus:outline-none" style={box}>
        <option value="">{projects ? 'Select a project…' : 'Loading projects…'}</option>
        {projects && <ProjectOptions projects={projects} />}
      </select>

      {!projectId ? null : !current ? (
        <p className="text-sm py-10 text-center" style={{ color: '#9CA3AF' }}>Loading…</p>
      ) : current.missing ? (
        <p role="alert" className="text-sm font-semibold" style={{ color: '#DC2626' }}>Payments are not set up yet — run migration 063 in Supabase first.</p>
      ) : (
        <div className="space-y-4">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <Stat label="Contract + change orders" value={t.total} color={NAVY} testid="pay-total" />
            <Stat label="Paid" value={t.paid} color="#166534" testid="pay-paid" />
            <Stat label="Invoiced, waiting" value={t.invoiced} color="#92400E" testid="pay-invoiced" />
            <Stat label="Left to collect" value={t.left} color={NAVY} testid="pay-left" />
          </div>

          <div className="rounded-2xl p-4" style={card}>
            <p className="text-xs mb-3" style={{ color: '#6B7280' }}>
              {contract ? <>{signedNote}. Contract price <b style={{ color: NAVY }}>{fmt(contractPrice)}</b>.</> : 'No signed Construction Agreement in the app for this project — add the payments by hand.'}
            </p>
            {scheduleOff && (
              <p role="alert" className="text-xs font-semibold mb-3" style={{ color: '#B45309' }}>
                The contract payments here add up to {fmt(fromContract)}, but the contract price is {fmt(contractPrice)}. Check the amounts.
              </p>
            )}
            {contract && !rows.some((r) => r.contract_id === contract.id) && (
              <button type="button" disabled={busy} onClick={fromContractRows} className="px-4 py-2 mb-3 rounded-xl text-sm font-bold disabled:opacity-60" style={{ backgroundColor: NAVY, color: GOLD }}>
                Create payment schedule from the contract
              </button>
            )}
            {sorted.length === 0 ? (
              !contract && <p className="text-sm py-2" style={{ color: '#6B7280' }}>No payments yet.</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm" style={{ minWidth: 760 }}>
                  <thead>
                    <tr className="text-[11px] uppercase tracking-wider" style={{ color: '#9CA3AF' }}>
                      <th className="text-left font-semibold pb-1.5">Payment</th>
                      <th className="text-right font-semibold pb-1.5 pr-2">Amount</th>
                      <th className="text-left font-semibold pb-1.5">Status</th>
                      <th className="text-left font-semibold pb-1.5">Dates</th>
                      <th className="text-left font-semibold pb-1.5">QuickBooks #</th>
                      <th />
                    </tr>
                  </thead>
                  <tbody>
                    {sorted.map((r) => <PaymentRow key={r.id} row={r} onSave={save} onDelete={remove} />)}
                  </tbody>
                </table>
              </div>
            )}
            <div className="flex flex-wrap items-center gap-3 mt-3">
              <button type="button" disabled={busy} onClick={addRow} className="text-xs font-bold underline disabled:opacity-60" style={{ color: '#0369A1' }}>+ Add a payment</button>
              {msg && <span role={msg.status === 'error' ? 'alert' : 'status'} className="text-xs font-semibold" style={{ color: msg.status === 'error' ? '#DC2626' : '#059669' }}>{msg.text}</span>}
            </div>
          </div>
          <p className="text-xs" style={{ color: '#9CA3AF' }}>
            Approved change orders are added automatically (a credit shows as a negative amount). Mark a payment Invoiced when you send the QuickBooks invoice and Paid when it is received.
          </p>
        </div>
      )}
    </div>
  );
}
