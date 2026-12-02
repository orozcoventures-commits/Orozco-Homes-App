// Photos shown with a weekly progress update (rows of photo_logs). Click a
// photo to see it large; Esc or a click closes it.
import { useEffect, useState } from 'react';

export default function UpdatePhotos({ photos, onRemove, size = 96 }) {
  const [open, setOpen] = useState(null);
  useEffect(() => {
    if (!open) return undefined;
    const onKey = (e) => e.key === 'Escape' && setOpen(null);
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open]);
  const list = (photos ?? []).filter((p) => p?.image_url);
  if (!list.length) return null;
  return (
    <>
      <div className="flex flex-wrap gap-2" data-testid="update-photos">
        {list.map((p) => (
          <div key={p.id} className="relative">
            <button type="button" onClick={() => setOpen(p)} aria-label={`Open photo${p.caption ? `: ${p.caption}` : ''}`}
              className="block rounded-lg overflow-hidden focus:outline-none focus:ring-2 focus:ring-yellow-300"
              style={{ width: size, height: size, backgroundColor: '#F0EEE9' }}>
              <img src={p.image_url} alt={p.caption || 'Progress photo'} loading="lazy" className="w-full h-full object-cover" />
            </button>
            {onRemove && (
              <button type="button" onClick={() => onRemove(p)} aria-label="Remove photo from this update"
                className="absolute -top-1.5 -right-1.5 w-5 h-5 rounded-full text-[11px] font-bold leading-none"
                style={{ backgroundColor: '#002147', color: '#fff' }}>×</button>
            )}
          </div>
        ))}
      </div>
      {open && (
        <div role="dialog" aria-label="Photo" onClick={() => setOpen(null)}
          className="fixed inset-0 z-[60] flex flex-col items-center justify-center p-4 cursor-zoom-out" style={{ backgroundColor: 'rgba(0,0,0,0.85)' }}>
          <img src={open.image_url} alt={open.caption || 'Progress photo'} className="max-w-full max-h-[85vh] rounded-lg" />
          {open.caption && <p className="text-sm mt-3 text-center" style={{ color: '#fff' }}>{open.caption}</p>}
        </div>
      )}
    </>
  );
}
