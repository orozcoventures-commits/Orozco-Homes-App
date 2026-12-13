import { compareAllowances } from '../utils/allowances';

// Allowances vs. selections (material price = unit price × quantity).
export default function AllowancePanel({ allowances, specs, forClient }) {
  if (!allowances.length) return null;
  const rows = compareAllowances(allowances, specs);
  const money = (n) => '$' + Math.round(Math.abs(n)).toLocaleString('en-US');
  return (
    <div className="rounded-2xl p-5 mb-6" style={{ backgroundColor: '#fff', border: '1.5px solid #DDD6FE', boxShadow: '0 2px 12px rgba(124,58,237,0.06)' }}>
      <div className="flex items-baseline justify-between flex-wrap gap-2 mb-3">
        <p className="text-xs font-bold tracking-[0.14em] uppercase" style={{ color: '#7C3AED' }}>{forClient ? 'Your Allowances' : 'Allowances'}</p>
        <p className="text-xs" style={{ color: '#9CA3AF' }}>
          {forClient ? 'Included in your price — compared with your selections' : 'From the Remodel Budget — compared with material prices of selections'}
        </p>
      </div>
      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="text-xs uppercase tracking-wide" style={{ color: '#9CA3AF' }}>
              <th className="text-left font-semibold pb-1.5">Allowance</th>
              <th className="text-right font-semibold pb-1.5">Amount</th>
              <th className="text-right font-semibold pb-1.5">Selected</th>
              <th className="text-right font-semibold pb-1.5">Over / Under</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.key} style={{ borderTop: '1px solid #F3F4F6' }}>
                <td className="py-2 font-semibold" style={{ color: '#374151' }}>{r.label}</td>
                <td className="py-2 text-right font-bold" style={{ color: '#002147' }}>{money(r.amount)}</td>
                <td className="py-2 text-right" style={{ color: '#0369A1' }}>
                  {r.count ? money(r.selected) : <span style={{ color: '#9CA3AF' }}>—</span>}
                  {r.pending > 0 && <span className="block text-xs" style={{ color: '#92400E' }}>{money(r.pending)} pending</span>}
                </td>
                <td className="py-2 text-right font-extrabold"
                  style={{ color: !r.count ? '#9CA3AF' : r.diff < 0 ? '#DC2626' : '#059669' }}>
                  {!r.count ? 'Not selected' : r.diff < 0 ? `${money(r.diff)} over` : r.diff > 0 ? `${money(r.diff)} under` : 'On budget'}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="text-xs mt-3" style={{ color: '#9CA3AF' }}>
        {forClient
          ? 'If your selections cost more than an allowance, the difference is added by change order; if they cost less, it is credited. Declined selections are not counted.'
          : 'Selected = material price (unit price × quantity) of approved and pending selections linked to the allowance; declined ones are not counted. Overages go to a change order.'}
      </p>
    </div>
  );
}
