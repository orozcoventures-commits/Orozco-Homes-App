import { useMemo, useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { useProject } from '../context/ProjectContext';
import { GUIDE_GROUPS, guideSectionsFor, searchGuide, wordStartRegex } from '../utils/userGuide';

// User Guide (Help → User Guide). The content lives in utils/userGuide.js,
// grouped like the sidebar. Each reader sees only the sections for their role.

const NAVY = '#002147';
const GOLD = '#D4AF37';

// Marks the searched words in a piece of text.
function Hl({ text, words }) {
  if (!words?.length || typeof text !== 'string') return text;
  const re = new RegExp(`(${words.map((w) => wordStartRegex(w).source).join('|')})`, 'gi');
  return text.split(re).map((part, i) => (i % 2
    ? <mark key={i} style={{ backgroundColor: '#FDE68A', color: 'inherit', borderRadius: 3, padding: '0 1px' }}>{part}</mark>
    : part));
}

function Steps({ steps, words }) {
  return (
    <ol className="space-y-2">
      {steps.map((step, i) => (
        <li key={i} className="flex items-start gap-3">
          <span className="w-5 h-5 rounded-full flex items-center justify-center text-xs font-bold shrink-0 mt-0.5"
            style={{ backgroundColor: NAVY, color: GOLD }}>{i + 1}</span>
          <span className="text-sm leading-relaxed" style={{ color: '#374151' }}><Hl text={step} words={words} /></span>
        </li>
      ))}
    </ol>
  );
}

function List({ items, words }) {
  return (
    <div className="space-y-2">
      {items.map((item, i) => (
        <div key={i} className="flex items-start gap-2">
          <span className="mt-2 shrink-0 w-1.5 h-1.5 rounded-full" style={{ backgroundColor: GOLD }} />
          <span className="text-sm leading-relaxed" style={{ color: '#374151' }}>
            {item.term && <span className="font-semibold" style={{ color: NAVY }}><Hl text={item.term} words={words} />: </span>}
            <Hl text={item.desc} words={words} />
          </span>
        </div>
      ))}
    </div>
  );
}

function ContentBlock({ block, words }) {
  if (block.tip || block.warn) {
    const warn = !!block.warn;
    return (
      <div className="mb-4 rounded-xl px-4 py-3 text-sm leading-relaxed"
        style={warn
          ? { backgroundColor: '#FEF2F2', border: '1px solid #FECACA', color: '#991B1B' }
          : { backgroundColor: '#FFFBEB', border: '1px solid #FDE68A', color: '#78350F' }}>
        <span className="font-bold">{warn ? 'Watch out: ' : 'Tip: '}</span><Hl text={block.warn ?? block.tip} words={words} />
      </div>
    );
  }
  return (
    <div className="mb-4">
      {block.heading && <p className="text-sm font-bold mb-2" style={{ color: NAVY }}><Hl text={block.heading} words={words} /></p>}
      {block.body && <p className="text-sm leading-relaxed mb-2" style={{ color: '#374151' }}><Hl text={block.body} words={words} /></p>}
      {block.steps && <Steps steps={block.steps} words={words} />}
      {block.list && <List items={block.list} words={words} />}
    </div>
  );
}

function AccordionSection({ section, isOpen, onToggle, onGo, words, snippet }) {
  return (
    <div id={`guide-${section.id}`} className="guide-section rounded-2xl overflow-hidden"
      style={{
        scrollMarginTop: '88px',   // stays clear of the top bar when jumped to
        border: isOpen ? `1.5px solid ${GOLD}` : '1.5px solid #E8E6E1',
        backgroundColor: '#fff',
        boxShadow: isOpen ? '0 4px 20px rgba(212,175,55,0.12)' : '0 1px 4px rgba(0,33,71,0.04)',
      }}>
      <button type="button" onClick={onToggle} aria-expanded={isOpen}
        className="w-full flex items-center gap-4 px-5 py-4 text-left focus:outline-none focus:ring-2 focus:ring-yellow-300"
        style={{ minHeight: '60px' }}>
        <div className="flex-1 min-w-0">
          <p className="text-sm font-bold" style={{ color: NAVY }}><Hl text={section.title} words={words} /></p>
          {section.summary && <p className="text-xs mt-0.5" style={{ color: '#6B7280' }}><Hl text={section.summary} words={words} /></p>}
          {!isOpen && snippet && (
            <p className="text-xs mt-2 leading-relaxed rounded-lg px-2.5 py-1.5" style={{ color: '#374151', backgroundColor: '#F9F8F6' }}>
              <Hl text={snippet} words={words} />
            </p>
          )}
        </div>
        <svg className="shrink-0 print:hidden" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke={isOpen ? GOLD : '#9CA3AF'}
          strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"
          style={{ transition: 'transform 0.2s', transform: isOpen ? 'rotate(180deg)' : 'none' }}>
          <polyline points="6 9 12 15 18 9" />
        </svg>
      </button>
      {isOpen && (
        <div className="px-5 pb-5 pt-4" style={{ borderTop: '1px solid #F3F2EF' }}>
          {section.content.map((block, i) => <ContentBlock key={i} block={block} words={words} />)}
          {section.page && onGo && (
            <button type="button" onClick={() => onGo(section.page)}
              className="print:hidden text-xs font-bold px-3 py-1.5 rounded-lg focus:outline-none focus:ring-2 focus:ring-yellow-300"
              style={{ backgroundColor: NAVY, color: GOLD }}>
              Open {section.pageLabel ?? section.title} →
            </button>
          )}
        </div>
      )}
    </div>
  );
}

export default function ReadMe() {
  const { profile } = useAuth();
  const { dispatch } = useProject();
  const role = profile?.role ?? 'client';
  const sections = useMemo(() => guideSectionsFor(role), [role]);
  const [openSections, setOpenSections] = useState(() => new Set([sections[0]?.id]));
  const [search, setSearch] = useState('');

  const words = search.trim().toLowerCase().split(/\s+/).filter(Boolean);
  // While searching: matching sections only, best match first, closed, each
  // showing the sentence with the word — click one to read it.
  const results = words.length ? searchGuide(sections, words) : [];
  const isOpen = (id) => openSections.has(id);

  function changeSearch(text) {
    setSearch(text);
    setOpenSections(new Set());
  }

  function toggleSection(id) {
    setOpenSections((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id); else next.add(id);
      return next;
    });
  }
  function jumpTo(id) {
    setSearch('');
    setOpenSections(new Set([id]));
    requestAnimationFrame(() => document.getElementById(`guide-${id}`)?.scrollIntoView({ behavior: 'smooth', block: 'start' }));
  }
  function printGuide() {
    setSearch('');
    setOpenSections(new Set(sections.map((s) => s.id)));
    setTimeout(() => window.print(), 300);
  }
  const go = role === 'admin' ? (page) => dispatch({ type: 'SET_PAGE', page }) : null;

  const groups = GUIDE_GROUPS
    .map((g) => ({ ...g, sections: sections.filter((s) => s.group === g.key) }))
    .filter((g) => g.sections.length > 0);
  const smallBtn = 'text-xs font-semibold px-3 py-1.5 rounded-lg focus:outline-none focus:ring-2 focus:ring-yellow-300';

  return (
    <div className="guide-print max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
      {/* Print only the guide — not the menu or the top bar. */}
      <style>{`@media print {
        body * { visibility: hidden; }
        .guide-print, .guide-print * { visibility: visible; }
        .guide-print { position: absolute; left: 0; top: 0; width: 100%; max-width: none; padding: 0 12px; }
        .guide-section { box-shadow: none !important; break-inside: avoid; }
      }`}</style>
      <div className="mb-6">
        <p className="text-xs font-bold tracking-[0.18em] uppercase mb-1" style={{ color: GOLD }}>Help</p>
        <h2 className="text-2xl font-bold mb-1" style={{ color: NAVY }}>User Guide</h2>
        <p className="text-sm" style={{ color: '#6B7280' }}>
          {role === 'admin'
            ? 'How to use every part of the Orozco Homes app, step by step. New here? Start with “New client, start to finish”.'
            : 'Everything you need to know about your Orozco Homes project portal.'}
        </p>
      </div>

      {/* Search + controls */}
      <div className="print:hidden rounded-2xl p-3 mb-5 flex flex-wrap items-center gap-2"
        style={{ backgroundColor: '#fff', border: '1.5px solid #E8E6E1' }}>
        <input type="text" enterKeyHint="search" value={search} onChange={(e) => changeSearch(e.target.value)}
          onKeyDown={(e) => { if (e.key === 'Escape') changeSearch(''); }}
          aria-label="Search the user guide" placeholder="Search the guide — e.g. proposal, template, PIN, overdue…"
          className="flex-1 min-w-[200px] px-3 py-2.5 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-yellow-300"
          style={{ border: `1.5px solid ${GOLD}`, color: NAVY }} />
        {search && <button type="button" onClick={() => changeSearch('')} className={smallBtn} style={{ backgroundColor: '#F3F4F6', color: '#6B7280' }}>✕ Clear</button>}
        <button type="button" onClick={() => setOpenSections(new Set(sections.map((s) => s.id)))} className={smallBtn}
          style={{ backgroundColor: 'rgba(0,33,71,0.07)', color: NAVY }}>Expand all</button>
        <button type="button" onClick={() => setOpenSections(new Set())} className={smallBtn}
          style={{ backgroundColor: 'rgba(0,33,71,0.07)', color: NAVY }}>Collapse all</button>
        <button type="button" onClick={printGuide} className={smallBtn} style={{ backgroundColor: NAVY, color: GOLD }}>Print / save as PDF</button>
      </div>

      {/* Contents */}
      {!words.length && (
        <nav aria-label="Guide contents" className="print:hidden rounded-2xl p-4 mb-6 grid sm:grid-cols-2 gap-x-6 gap-y-3"
          style={{ backgroundColor: '#F9F8F6', border: '1px solid #E8E6E1' }}>
          {GUIDE_GROUPS.map((g) => {
            const list = sections.filter((s) => s.group === g.key);
            if (!list.length) return null;
            return (
              <div key={g.key}>
                <p className="text-xs font-bold tracking-[0.14em] uppercase mb-1" style={{ color: GOLD }}>{g.label}</p>
                {list.map((s) => (
                  <button key={s.id} type="button" onClick={() => jumpTo(s.id)}
                    className="block text-left text-sm hover:underline focus:outline-none focus:underline" style={{ color: NAVY }}>
                    {s.title}
                  </button>
                ))}
              </div>
            );
          })}
        </nav>
      )}

      {words.length > 0 && (
        <p className="text-sm font-semibold mb-3" style={{ color: NAVY }} role="status">
          {results.length
            ? `${results.length} section${results.length === 1 ? '' : 's'} mention “${search.trim()}” — best match first. Click one to read it.`
            : `Nothing in the guide mentions “${search.trim()}”. Try another word.`}
        </p>
      )}

      {words.length > 0 ? (
        <div className="space-y-3">
          {results.map(({ section, snippet }) => (
            <AccordionSection key={section.id} section={section} isOpen={isOpen(section.id)} onToggle={() => toggleSection(section.id)}
              onGo={go} words={words} snippet={snippet} />
          ))}
        </div>
      ) : (
      <div className="space-y-8">
        {groups.map((g) => (
          <section key={g.key}>
            <p className="text-xs font-bold tracking-[0.18em] uppercase mb-3" style={{ color: GOLD }}>{g.label}</p>
            <div className="space-y-3">
              {g.sections.map((s) => (
                <AccordionSection key={s.id} section={s} isOpen={isOpen(s.id)} onToggle={() => toggleSection(s.id)} onGo={go} />
              ))}
            </div>
          </section>
        ))}
      </div>
      )}

      <p className="mt-10 text-center text-xs" style={{ color: '#9CA3AF' }}>Orozco Homes · Virginia Beach, VA</p>
    </div>
  );
}
