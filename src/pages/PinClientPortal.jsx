import { useState, useEffect, useRef, useMemo } from 'react';
import { supabase } from '../lib/supabase';
import { useAuth } from '../context/AuthContext';
import { PortalProposals, PortalContracts } from '../components/PortalSignables';
import ClientSchedule from '../components/ClientSchedule';
import ClientPunchList from '../components/ClientPunchList';
import ClientSelections from '../components/ClientSelections';
import { MESSAGE_PHOTO_ACCEPT, checkMessagePhoto, uploadPinMessagePhoto, messagePhotoUrl } from '../lib/messagePhotos';

const STATUS_CFG = {
  'on-track': { label: 'On Track',       dot: '#10B981', bg: '#ECFDF5', text: '#065F46' },
  attention:  { label: 'Needs Attention', dot: '#F59E0B', bg: '#FFFBEB', text: '#92400E' },
  delayed:    { label: 'Delayed',         dot: '#EF4444', bg: '#FEF2F2', text: '#991B1B' },
};

const CHANGE_STATUS = {
  pending:  { label: 'Pending Approval', bg: '#FFFBEB', text: '#92400E', border: '#FCD34D' },
  approved: { label: 'Approved',         bg: '#ECFDF5', text: '#065F46', border: '#6EE7B7' },
  declined: { label: 'Declined',         bg: '#FEF2F2', text: '#991B1B', border: '#FECACA' },
};

function fmt(n) {
  return '$' + Math.abs(Number(n) || 0).toLocaleString('en-US', { minimumFractionDigits: 2 });
}

function fmtDate(iso) {
  if (!iso) return '';
  return new Date(iso).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
}

function Section({ title, children }) {
  return (
    <div className="mb-8">
      <h3 className="text-xs font-bold tracking-[0.14em] uppercase mb-3" style={{ color: '#D4AF37' }}>{title}</h3>
      {children}
    </div>
  );
}

// ── Lightbox ──────────────────────────────────────────────────────────────────
function Lightbox({ src, caption, onClose }) {
  useEffect(() => {
    const onKey = (e) => { if (e.key === 'Escape') onClose(); };
    document.addEventListener('keydown', onKey);
    document.body.style.overflow = 'hidden';
    return () => { document.removeEventListener('keydown', onKey); document.body.style.overflow = ''; };
  }, [onClose]);

  return (
    <div className="fixed inset-0 z-50 flex flex-col items-center justify-center p-4"
      style={{ backgroundColor: 'rgba(0,0,0,0.9)' }} onClick={onClose}>
      <button onClick={onClose} className="absolute top-4 right-4 w-9 h-9 rounded-full flex items-center justify-center"
        style={{ backgroundColor: 'rgba(255,255,255,0.15)', color: '#fff' }}>
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round">
          <line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/>
        </svg>
      </button>
      <img src={src} alt={caption} onClick={(e) => e.stopPropagation()}
        className="max-w-full max-h-[80vh] rounded-2xl object-contain shadow-2xl" />
      {caption && <p className="mt-4 text-sm text-center max-w-lg px-4" style={{ color: 'rgba(255,255,255,0.7)' }}
        onClick={(e) => e.stopPropagation()}>{caption}</p>}
    </div>
  );
}

export default function PinClientPortal() {
  const { pinSession, exitPinMode } = useAuth();
  const [data, setData]       = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError]     = useState('');
  const [lightbox, setLightbox] = useState(null);
  const [schedule, setSchedule] = useState(null); // null = not available (migration 067 not run)
  const [punch, setPunch] = useState(null);       // null = not available (migration 072 not run)
  const [selections, setSelections] = useState(null); // { specs, allowances } — null before migration 068
  const [coSign, setCoSign] = useState(null);         // { id, action } while the client signs a change order
  const [coName, setCoName] = useState('');
  const [coBusy, setCoBusy] = useState(false);
  const [coMsg, setCoMsg]   = useState('');

  // Message state
  const [msgInput, setMsgInput]   = useState('');
  const [sending, setSending]     = useState(false);
  const [localMsgs, setLocalMsgs] = useState([]);
  const [msgPhotos, setMsgPhotos] = useState({}); // message id → photo path
  const photoCheckedIds = useRef(new Set());
  const msgEndRef = useRef(null);
  const [photo, setPhoto]           = useState(null); // File waiting to be sent
  const [photoError, setPhotoError] = useState('');
  const photoInputRef = useRef(null);
  const photoPreview = useMemo(() => (photo ? URL.createObjectURL(photo) : null), [photo]);
  useEffect(() => () => { if (photoPreview) URL.revokeObjectURL(photoPreview); }, [photoPreview]);

  useEffect(() => {
    if (!pinSession) return;
    fetchData();
  }, [pinSession]);

  useEffect(() => {
    msgEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [localMsgs, data?.messages]);

  // Poll for new messages every 5 s — PIN clients have no Supabase auth session
  // so Realtime cannot deliver events to them via RLS-gated postgres_changes.
  useEffect(() => {
    if (!pinSession || !data) return;

    const poll = async () => {
      // Find the latest confirmed (non-optimistic) message timestamp
      const confirmed = localMsgs.filter((m) => !String(m.id).startsWith('tmp-'));
      const after = confirmed.length > 0
        ? confirmed[confirmed.length - 1].created_at
        : new Date(0).toISOString();

      const { data: fresh } = await supabase.rpc('get_new_pin_messages', {
        p_project_id: pinSession.projectId,
        p_pin:        pinSession.pin,
        p_after:      after,
      });

      if (fresh && fresh.length > 0) {
        setLocalMsgs((prev) => {
          const existingIds = new Set(prev.map((m) => m.id));
          const added = fresh.filter((m) => !existingIds.has(m.id));
          if (added.length === 0) return prev;
          // Replace our own optimistic copies with the saved messages.
          let kept = prev;
          added.filter((m) => m.sender_role === 'client').forEach((m) => {
            const i = kept.findIndex((t) => String(t.id).startsWith('tmp-') && t.content === m.content);
            if (i >= 0) kept = kept.filter((_, j) => j !== i);
          });
          return [...kept, ...added];
        });
      }
    };

    const timer = setInterval(poll, 5000);
    return () => clearInterval(timer);
  }, [pinSession, data, localMsgs]);

  // Look up photos whenever messages we have not checked yet arrive.
  useEffect(() => {
    if (!pinSession) return;
    const unchecked = localMsgs.filter((m) => !String(m.id).startsWith('tmp-') && !photoCheckedIds.current.has(m.id));
    if (unchecked.length === 0) return;
    unchecked.forEach((m) => photoCheckedIds.current.add(m.id));
    supabase.rpc('get_pin_message_photos', {
      p_project_id: pinSession.projectId,
      p_pin:        pinSession.pin,
    }).then(({ data: map, error: err }) => {
      // Before migration 045 the function is missing; messages still show as text.
      if (!err && map && typeof map === 'object') setMsgPhotos(map);
    });
  }, [pinSession, localMsgs]);

  async function reportWarranty(title, details, name) {
    const args = { p_project_id: String(pinSession.projectId ?? '').trim(), p_pin: String(pinSession.pin ?? '').trim() };
    const { data, error } = await supabase.rpc('pin_report_warranty_issue', { ...args, p_title: title, p_details: details, p_name: name || pinSession.clientName || '' });
    if (error) return error.message;
    if (!data) return 'Could not send — please call us.';
    const { data: pl } = await supabase.rpc('get_pin_project_punch', args);
    if (pl && Array.isArray(pl.items)) setPunch(pl);
    return null;
  }

  async function fetchData() {
    setLoading(true);
    setError('');

    const pin        = String(pinSession.pin ?? '').trim();
    const projectId  = String(pinSession.projectId ?? '').trim();


    const [{ data: result, error: err }, { data: sched }, { data: sel }, { data: pl }] = await Promise.all([
      supabase.rpc('get_pin_portal_data', { p_project_id: projectId, p_pin: pin }),
      supabase.rpc('get_pin_project_schedule', { p_project_id: projectId, p_pin: pin }),
      supabase.rpc('get_pin_selections', { p_project_id: projectId, p_pin: pin }),
      supabase.rpc('get_pin_project_punch', { p_project_id: projectId, p_pin: pin }),
    ]);
    setSchedule(Array.isArray(sched) ? sched : null);
    setSelections(sel && Array.isArray(sel.specs) ? sel : null);
    setPunch(pl && Array.isArray(pl.items) ? pl : null);

    setLoading(false);

    if (err) {
      const isNotFound = err.code === 'PGRST202' || err.code === '42883';
      if (isNotFound) {
        setError('Portal not configured yet (function missing). Contractor: run migration 017 in Supabase SQL Editor.');
      } else {
        setError(`Error ${err.code || 'unknown'}: ${err.message}`);
      }
      return;
    }

    if (!result) {
      setError('Your PIN session no longer matches the project record. Please sign out and sign in again.');
      return;
    }

    setData(result);
    setLocalMsgs(result.messages ?? []);
  }

  // Approve / decline a design selection (migration 068).
  async function respondToSpec(specId, status, feedback = '') {
    const { data: ok, error: err } = await supabase.rpc('pin_respond_to_spec', {
      p_project_id: pinSession.projectId, p_pin: pinSession.pin, p_spec_id: specId, p_status: status, p_feedback: feedback,
    });
    if (err) return { error: err.message };
    if (!ok) return { error: 'This selection was already answered. Refresh the page.' };
    setSelections((prev) => ({ ...prev, specs: prev.specs.map((sp) => (sp.id === specId ? { ...sp, status, client_feedback: feedback } : sp)) }));
    return {};
  }

  // Approve / decline a change order, signed with the typed name (migration 068).
  async function signChangeOrder() {
    if (!coSign || coName.trim().length < 2) { setCoMsg('Type your full name to sign.'); return; }
    setCoBusy(true); setCoMsg('');
    const { data: ok, error: err } = await supabase.rpc('pin_respond_to_change_order', {
      p_project_id: pinSession.projectId, p_pin: pinSession.pin, p_change_id: coSign.id, p_action: coSign.action, p_signed_name: coName.trim(),
    });
    setCoBusy(false);
    if (err) { setCoMsg(/function|schema cache/i.test(err.message) ? 'Approving here is not set up yet — please message us.' : err.message); return; }
    if (!ok) { setCoMsg('This change order was already answered. Refresh the page.'); return; }
    const now = new Date().toISOString();
    setData((prev) => ({ ...prev, change_orders: (prev.change_orders ?? []).map((o) => (o.id === coSign.id
      ? { ...o, status: coSign.action, ...(coSign.action === 'approved' ? { approved_at: now, approved_by: coName.trim() } : { declined_at: now }) }
      : o)) }));
    setCoSign(null); setCoName('');
  }

  function clearPhoto() {
    setPhoto(null);
    if (photoInputRef.current) photoInputRef.current.value = '';
  }

  function handlePhotoChosen(e) {
    const file = e.target.files?.[0] ?? null;
    const problem = file ? checkMessagePhoto(file) : null;
    setPhotoError(problem ?? '');
    if (problem) { clearPhoto(); return; }
    setPhoto(file);
  }

  async function handleSendPhoto() {
    const file = photo;
    const input = msgInput.trim();
    setSending(true);
    setPhotoError('');
    const up = await uploadPinMessagePhoto(pinSession, file);
    if (up.error) { setPhotoError(up.error); setSending(false); return; }
    const optimistic = {
      id: `tmp-${Date.now()}`,
      sender_role: 'client',
      content: input,
      created_at: new Date().toISOString(),
      localPhoto: URL.createObjectURL(file),
    };
    setLocalMsgs((prev) => [...prev, optimistic]);
    setMsgInput('');
    clearPhoto();
    const { data: ok } = await supabase.rpc('send_pin_photo_message', {
      p_project_id: pinSession.projectId,
      p_pin:        pinSession.pin,
      p_content:    input,
      p_path:       up.path,
    });
    if (!ok) {
      setLocalMsgs((prev) => prev.filter((m) => m.id !== optimistic.id));
      setMsgInput(input);
      setPhoto(file);
      setPhotoError('The photo could not be sent. Please try again.');
    }
    setSending(false);
  }

  async function handleSend(e) {
    e.preventDefault();
    if (sending) return;
    if (photo) { await handleSendPhoto(); return; }
    if (!msgInput.trim()) return;
    setSending(true);
    const optimistic = {
      id: `tmp-${Date.now()}`,
      sender_role: 'client',
      content: msgInput.trim(),
      created_at: new Date().toISOString(),
    };
    setLocalMsgs((prev) => [...prev, optimistic]);
    const input = msgInput.trim();
    setMsgInput('');

    const { data: ok } = await supabase.rpc('send_pin_message', {
      p_project_id: pinSession.projectId,
      p_pin:        pinSession.pin,
      p_content:    input,
    });
    if (!ok) {
      setLocalMsgs((prev) => prev.filter((m) => m.id !== optimistic.id));
      setMsgInput(input);
    }
    setSending(false);
  }

  const project   = data?.project ?? {};
  const weekly    = data?.weekly_update;
  const orders    = data?.change_orders ?? [];
  const photos    = data?.photo_logs ?? [];
  // projects table has no 'status' column — status always comes from weekly_update
  const statusCfg = STATUS_CFG[weekly?.status] ?? STATUS_CFG['on-track'];

  return (
    <>
      {lightbox && <Lightbox src={lightbox.image_url} caption={lightbox.caption} onClose={() => setLightbox(null)} />}

      <div className="min-h-screen" style={{ backgroundColor: '#F5F4F0' }}>

        {/* Top bar */}
        <div className="sticky top-0 z-30 flex items-center justify-between px-4 sm:px-6 py-4"
          style={{ backgroundColor: '#002147', boxShadow: '0 2px 12px rgba(0,0,0,0.18)' }}>
          <div className="flex items-center gap-3">
            <img src="/orozco-homes-logo.png" alt="Orozco Homes" className="h-8 rounded-lg w-auto shrink-0 object-contain" />
            <div>
              <p className="text-xs font-bold text-white leading-none">{pinSession?.projectName ?? 'My Project'}</p>
              <p className="text-xs mt-0.5" style={{ color: 'rgba(255,255,255,0.45)' }}>
                {pinSession?.clientName}
              </p>
            </div>
          </div>
          <button onClick={exitPinMode}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold"
            style={{ backgroundColor: 'rgba(255,255,255,0.1)', color: 'rgba(255,255,255,0.7)' }}>
            <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round">
              <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/>
              <polyline points="16 17 21 12 16 7"/><line x1="21" y1="12" x2="9" y2="12"/>
            </svg>
            Sign Out
          </button>
        </div>

        <div className="max-w-2xl mx-auto px-4 sm:px-6 py-8">

          {loading && (
            <div className="flex items-center justify-center gap-3 py-24">
              <svg className="animate-spin" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#D4AF37" strokeWidth="2.5" strokeLinecap="round">
                <circle cx="12" cy="12" r="10" strokeOpacity="0.2"/><path d="M12 2a10 10 0 0 1 10 10"/>
              </svg>
              <span className="text-sm" style={{ color: '#9CA3AF' }}>Loading your project…</span>
            </div>
          )}

          {error && !loading && (
            <div className="flex flex-col items-center gap-4 py-24 text-center px-4">
              <div className="w-12 h-12 rounded-2xl flex items-center justify-center"
                style={{ backgroundColor: '#FEF2F2' }}>
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#DC2626" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/>
                </svg>
              </div>
              <p className="text-sm max-w-xs" style={{ color: '#374151' }}>{error}</p>
              <div className="flex gap-3">
                <button onClick={fetchData} className="px-5 py-2.5 rounded-xl text-sm font-bold"
                  style={{ backgroundColor: '#F5F4F0', color: '#374151', border: '1px solid #E8E6E1' }}>
                  Try Again
                </button>
                <button onClick={exitPinMode} className="px-5 py-2.5 rounded-xl text-sm font-bold"
                  style={{ backgroundColor: '#002147', color: '#D4AF37' }}>
                  Back to Login
                </button>
              </div>
            </div>
          )}

          {!loading && !error && data && (
            <>
              {/* Project header */}
              <div className="rounded-2xl p-6 mb-6"
                style={{ backgroundColor: '#002147', boxShadow: '0 4px 20px rgba(0,33,71,0.18)' }}>
                <p className="text-xs font-bold tracking-[0.16em] uppercase mb-1"
                  style={{ color: '#D4AF37' }}>{project.label}</p>
                <h1 className="text-xl font-bold text-white mb-3">{project.project_name}</h1>

                {weekly && (
                  <>
                    {/* Status pill */}
                    <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold mb-4"
                      style={{ backgroundColor: statusCfg.bg, color: statusCfg.text }}>
                      <span className="w-1.5 h-1.5 rounded-full" style={{ backgroundColor: statusCfg.dot }} />
                      {statusCfg.label}
                    </span>

                    {/* Progress bar */}
                    <div className="mb-3">
                      <div className="flex justify-between text-xs mb-1.5">
                        <span style={{ color: 'rgba(255,255,255,0.55)' }}>{weekly.current_phase || 'In Progress'}</span>
                        <span className="font-bold" style={{ color: '#D4AF37' }}>{weekly.progress_percent ?? 0}%</span>
                      </div>
                      <div className="h-2 rounded-full overflow-hidden" style={{ backgroundColor: 'rgba(255,255,255,0.12)' }}>
                        <div className="h-full rounded-full transition-all duration-700"
                          style={{ width: `${weekly.progress_percent ?? 0}%`, backgroundColor: '#D4AF37' }} />
                      </div>
                    </div>

                    {weekly.contractor_note && (
                      <p className="text-sm mt-3 leading-relaxed"
                        style={{ color: 'rgba(255,255,255,0.65)', borderLeft: '2px solid #D4AF37', paddingLeft: '12px' }}>
                        {weekly.contractor_note}
                      </p>
                    )}
                  </>
                )}
              </div>

              {schedule && (
                <Section title="Schedule">
                  <div className="rounded-2xl px-4 pb-4 pt-1" style={{ backgroundColor: '#fff', border: '1.5px solid #E8E6E1' }}>
                    <ClientSchedule items={schedule} />
                  </div>
                </Section>
              )}

              {/* Proposals sent for review & signature */}
              <PortalProposals session={pinSession} Section={Section} />
              <PortalContracts session={pinSession} Section={Section} />

              {/* Change orders */}
              {orders.length > 0 && (
                <Section title="Change Orders">
                  <div className="space-y-3">
                    {orders.map((o) => {
                      const cfg = CHANGE_STATUS[o.status] ?? CHANGE_STATUS.pending;
                      const delta = Number(o.new_cost) - Number(o.original_cost);
                      return (
                        <div key={o.id} className="rounded-2xl overflow-hidden"
                          style={{ backgroundColor: '#fff', border: '1.5px solid #E8E6E1', boxShadow: '0 2px 8px rgba(0,33,71,0.05)' }}>
                          <div className="h-1" style={{ backgroundColor: cfg.text === '#991B1B' ? '#EF4444' : cfg.text === '#065F46' ? '#10B981' : '#F59E0B' }} />
                          <div className="p-4">
                            <div className="flex items-start justify-between gap-3 mb-1">
                              <p className="text-sm font-bold" style={{ color: '#002147' }}>{o.title}</p>
                              <span className="text-xs px-2 py-0.5 rounded-full font-semibold shrink-0"
                                style={{ backgroundColor: cfg.bg, color: cfg.text, border: `1px solid ${cfg.border}` }}>
                                {cfg.label}
                              </span>
                            </div>
                            {o.description && <p className="text-xs mb-2" style={{ color: '#6B7280' }}>{o.description}</p>}
                            <div className="flex items-center gap-4 text-xs">
                              <span style={{ color: '#9CA3AF' }}>Original: <strong style={{ color: '#374151' }}>{fmt(o.original_cost)}</strong></span>
                              <span style={{ color: '#9CA3AF' }}>→ Revised: <strong style={{ color: '#002147' }}>{fmt(o.new_cost)}</strong></span>
                              <span className="ml-auto font-bold" style={{ color: delta >= 0 ? '#D97706' : '#059669' }}>
                                {delta >= 0 ? '+' : ''}{fmt(delta)}
                              </span>
                            </div>
                            {o.status === 'approved' && o.approved_by && (
                              <p className="text-xs mt-2" style={{ color: '#065F46' }}>Approved by {o.approved_by}</p>
                            )}
                            {o.status === 'pending' && coSign?.id !== o.id && (
                              <div className="flex gap-2 mt-3">
                                <button type="button" onClick={() => { setCoSign({ id: o.id, action: 'approved' }); setCoMsg(''); }}
                                  className="flex-1 rounded-xl text-sm font-bold" style={{ backgroundColor: '#065F46', color: '#fff', minHeight: '44px' }}>
                                  ✓ Approve
                                </button>
                                <button type="button" onClick={() => { setCoSign({ id: o.id, action: 'declined' }); setCoMsg(''); }}
                                  className="flex-1 rounded-xl text-sm font-bold" style={{ backgroundColor: '#FEF2F2', color: '#DC2626', border: '1px solid #FECACA', minHeight: '44px' }}>
                                  ✕ Decline
                                </button>
                              </div>
                            )}
                            {o.status === 'pending' && coSign?.id === o.id && (
                              <div className="mt-3 rounded-xl p-3" style={{ backgroundColor: '#F9F8F6', border: '1px solid #E8E6E1' }}>
                                <p className="text-xs font-semibold mb-2" style={{ color: '#374151' }}>
                                  {coSign.action === 'approved'
                                    ? `To approve this change of ${delta >= 0 ? '+' : ''}${fmt(delta)}, type your full name. It is added to your project.`
                                    : 'To decline this change order, type your full name.'}
                                </p>
                                <input value={coName} onChange={(e) => { setCoName(e.target.value.slice(0, 120)); setCoMsg(''); }} placeholder="Your full name"
                                  aria-label="Your full name" autoComplete="name"
                                  className="w-full px-3 py-2.5 rounded-xl text-sm focus:outline-none mb-2" style={{ backgroundColor: '#fff', border: '1.5px solid #E5E7EB', color: '#374151' }} />
                                {coMsg && <p role="alert" className="text-xs font-semibold mb-2" style={{ color: '#DC2626' }}>{coMsg}</p>}
                                <div className="grid grid-cols-2 gap-2">
                                  <button type="button" onClick={() => { setCoSign(null); setCoName(''); setCoMsg(''); }}
                                    className="rounded-xl text-sm font-bold" style={{ backgroundColor: '#fff', color: '#374151', border: '1px solid #E8E6E1', minHeight: '44px' }}>
                                    Back
                                  </button>
                                  <button type="button" onClick={signChangeOrder} disabled={coBusy}
                                    className="rounded-xl text-sm font-bold disabled:opacity-60"
                                    style={{ backgroundColor: coSign.action === 'approved' ? '#065F46' : '#DC2626', color: '#fff', minHeight: '44px' }}>
                                    {coBusy ? 'Saving…' : coSign.action === 'approved' ? 'Sign & approve' : 'Decline'}
                                  </button>
                                </div>
                              </div>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </Section>
              )}

              {/* Design selections + allowances */}
              {selections?.specs?.length > 0 && (
                <Section title="Design Selections">
                  <ClientSelections specs={selections.specs} allowances={selections.allowances ?? []} onRespond={respondToSpec} />
                </Section>
              )}

              {/* Punch list + warranty requests */}
              {punch && (punch.items.length > 0 || punch.stage === 'completed') && (
                <Section title="Punch List & Warranty">
                  <div className="rounded-2xl px-4 py-4" style={{ backgroundColor: '#fff', border: '1.5px solid #E8E6E1' }}>
                    <ClientPunchList data={punch} onReport={reportWarranty} askName />
                  </div>
                </Section>
              )}

              {/* Photo log */}
              {photos.length > 0 && (
                <Section title="Progress Photos">
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                    {photos.map((p) => (
                      <button key={p.id} onClick={() => p.image_url && setLightbox(p)}
                        className="relative rounded-xl overflow-hidden focus:outline-none group"
                        style={{ aspectRatio: '1', backgroundColor: '#E8E6E1' }}>
                        {p.image_url ? (
                          <img src={p.image_url} alt={p.caption}
                            className="w-full h-full object-cover transition-transform duration-200 group-hover:scale-105" />
                        ) : (
                          <div className="w-full h-full flex items-center justify-center"
                            style={{ background: 'linear-gradient(135deg,#002147,#1B4F6B)' }}>
                            <svg width="20" height="20" viewBox="0 0 24 24" fill="none"
                              stroke="rgba(255,255,255,0.4)" strokeWidth="1.5" strokeLinecap="round">
                              <path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z"/>
                              <circle cx="12" cy="13" r="4"/>
                            </svg>
                          </div>
                        )}
                        {/* Category badge */}
                        <div className="absolute top-1.5 left-1.5">
                          <span className="text-xs font-bold px-1.5 py-0.5 rounded"
                            style={{ backgroundColor: '#D4AF37', color: '#002147', fontSize: '0.6rem' }}>
                            {p.category}
                          </span>
                        </div>
                      </button>
                    ))}
                  </div>
                </Section>
              )}

              {/* Messages */}
              <Section title="Messages">
                <div className="rounded-2xl overflow-hidden"
                  style={{ backgroundColor: '#fff', border: '1.5px solid #E8E6E1', boxShadow: '0 2px 8px rgba(0,33,71,0.05)' }}>

                  {/* Message thread */}
                  <div className="p-4 space-y-3 max-h-72 overflow-y-auto">
                    {localMsgs.length === 0 ? (
                      <p className="text-xs text-center py-6" style={{ color: '#9CA3AF' }}>
                        No messages yet. Send one below to start the conversation.
                      </p>
                    ) : (
                      localMsgs.map((m) => {
                        const isClient = m.sender_role === 'client';
                        return (
                          <div key={m.id} className={`flex ${isClient ? 'justify-end' : 'justify-start'}`}>
                            <div className="max-w-[80%]">
                              <div className="px-3 py-2 rounded-2xl text-sm"
                                style={isClient
                                  ? { backgroundColor: '#002147', color: '#fff', borderBottomRightRadius: '4px' }
                                  : { backgroundColor: '#F5F4F0', color: '#002147', borderBottomLeftRadius: '4px' }
                                }>
                                {(m.localPhoto || msgPhotos[m.id]) && (
                                  <button type="button" onClick={() => setLightbox({ image_url: m.localPhoto || messagePhotoUrl(msgPhotos[m.id]), caption: m.content })}
                                    className="block mb-1.5" aria-label="Open photo">
                                    <img src={m.localPhoto || messagePhotoUrl(msgPhotos[m.id])} alt={isClient ? 'Your photo' : 'Photo from your contractor'} loading="lazy"
                                      className="rounded-xl max-h-56 max-w-full object-cover" />
                                  </button>
                                )}
                                {m.content && <span className="whitespace-pre-wrap">{m.content}</span>}
                              </div>
                              <p className="text-xs mt-1 px-1"
                                style={{ color: '#9CA3AF', textAlign: isClient ? 'right' : 'left' }}>
                                {isClient ? 'You' : 'Contractor'} · {fmtDate(m.created_at)}
                              </p>
                            </div>
                          </div>
                        );
                      })
                    )}
                    <div ref={msgEndRef} />
                  </div>

                  {/* Message input */}
                  {(photoPreview || photoError) && (
                    <div className="flex items-center gap-3 px-3 pt-3" style={{ borderTop: '1px solid #F3F2EE' }}>
                      {photoPreview && (
                        <div className="relative shrink-0">
                          <img src={photoPreview} alt="Photo to send" className="h-14 w-14 rounded-lg object-cover" style={{ border: '1.5px solid #E8E6E1' }} />
                          <button type="button" onClick={clearPhoto} aria-label="Remove photo"
                            className="absolute -top-2 -right-2 w-5 h-5 rounded-full text-xs font-bold flex items-center justify-center"
                            style={{ backgroundColor: '#002147', color: '#fff' }}>×</button>
                        </div>
                      )}
                      {photoError && <p role="alert" className="text-xs font-semibold" style={{ color: '#DC2626' }}>{photoError}</p>}
                    </div>
                  )}
                  <form onSubmit={handleSend} className="flex gap-2 p-3"
                    style={{ borderTop: photoPreview || photoError ? 'none' : '1px solid #F3F2EE' }}>
                    <input ref={photoInputRef} type="file" accept={MESSAGE_PHOTO_ACCEPT} onChange={handlePhotoChosen}
                      className="hidden" aria-label="Photo to attach" />
                    <button type="button" onClick={() => photoInputRef.current?.click()} disabled={sending}
                      title="Attach a photo" aria-label="Attach a photo"
                      className="w-10 shrink-0 rounded-xl flex items-center justify-center"
                      style={{ backgroundColor: '#F0EEE9', color: '#002147' }}>
                      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                        <path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z" /><circle cx="12" cy="13" r="4" />
                      </svg>
                    </button>
                    <input
                      type="text"
                      value={msgInput}
                      onChange={(e) => setMsgInput(e.target.value)}
                      placeholder="Type a message…"
                      className="flex-1 min-w-0 text-sm rounded-xl px-3 py-2 focus:outline-none"
                      style={{ border: '1.5px solid #E8E6E1', color: '#002147', backgroundColor: '#F9F8F6' }}
                      onFocus={(e) => { e.target.style.borderColor = '#D4AF37'; }}
                      onBlur={(e)  => { e.target.style.borderColor = '#E8E6E1'; }}
                    />
                    <button type="submit" disabled={(!msgInput.trim() && !photo) || sending}
                      className="px-4 py-2 rounded-xl text-sm font-bold transition-all duration-150"
                      style={{
                        backgroundColor: (msgInput.trim() || photo) && !sending ? '#002147' : '#E5E3DF',
                        color: (msgInput.trim() || photo) && !sending ? '#D4AF37' : '#9CA3AF',
                      }}>
                      {sending ? '…' : 'Send'}
                    </button>
                  </form>
                </div>
              </Section>
            </>
          )}
        </div>
      </div>
    </>
  );
}
