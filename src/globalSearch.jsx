import React, { useEffect, useId, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Search, X, CornerDownLeft } from 'lucide-react';
import { useMaterials } from './materials.jsx';
import { useReviewerLibrary } from './reviewerLib.js';
import { useDeckLibrary } from './flashcards.js';
import { useQuizLibrary } from './quizzes.js';
import { buildResults } from './searchCalc.js';

/* Loads the searchable data only while the search box is in use, so ordinary page views
   do not pay for it (the deck library fetches from Supabase). Renders nothing. */
function SearchSource({ q, admin, onResults }) {
  const materials = useMaterials().items; const reviewers = useReviewerLibrary().items;
  const decks = useDeckLibrary().items; const quizzes = useQuizLibrary().items;
  const list = useMemo(() => buildResults({ q, admin, materials, reviewers, decks, quizzes }), [q, admin, materials, reviewers, decks, quizzes]);
  const key = list.map((r) => r.id).join('|');
  useEffect(() => { onResults(list); }, [key]); // eslint-disable-line react-hooks/exhaustive-deps
  return null;
}

/** Top-bar search. Type to see matching pages and your saved items; Arrow keys and Enter open one. Ctrl/Cmd+K or / focuses it. */
export default function TopSearch({ admin = false }) {
  const nav = useNavigate(); const id = useId(); const box = useRef(null); const input = useRef(null);
  const [q, setQ] = useState(''); const [results, setResults] = useState([]); const [active, setActive] = useState(0);
  const [used, setUsed] = useState(false); const [open, setOpen] = useState(false); const [wide, setWide] = useState(false);
  const term = q.trim(); const showList = open && term.length > 0;
  const status = !term ? '' : results.length ? `${results.length} result${results.length === 1 ? '' : 's'}` : 'No results';

  useEffect(() => { setActive(0); }, [results]);
  useEffect(() => {
    const key = (e) => {
      const typing = /^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement && document.activeElement.tagName) || (document.activeElement && document.activeElement.isContentEditable);
      if ((e.key === 'k' && (e.ctrlKey || e.metaKey)) || (e.key === '/' && !typing && !e.ctrlKey && !e.metaKey && !e.altKey)) { e.preventDefault(); setWide(true); setUsed(true); setOpen(true); setTimeout(() => input.current && input.current.focus(), 0); }
    };
    document.addEventListener('keydown', key); return () => document.removeEventListener('keydown', key);
  }, []);
  useEffect(() => {
    if (!open) return undefined;
    const away = (e) => { if (box.current && !box.current.contains(e.target)) { setOpen(false); setWide(false); } };
    document.addEventListener('mousedown', away); return () => document.removeEventListener('mousedown', away);
  }, [open]);

  const go = (to) => { nav(to); setQ(''); setOpen(false); setWide(false); if (input.current) input.current.blur(); };
  const close = () => { setOpen(false); setWide(false); };
  const onKey = (e) => {
    if (e.key === 'ArrowDown') { e.preventDefault(); setOpen(true); setActive((a) => (results.length ? (a + 1) % results.length : 0)); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); setActive((a) => (results.length ? (a - 1 + results.length) % results.length : 0)); }
    else if (e.key === 'Escape') { if (q) setQ(''); else { close(); input.current.blur(); } }
  };
  const submit = (e) => { e.preventDefault(); if (results[active]) go(results[active].to); };

  let lastGroup = '';
  return <form ref={box} role="search" className={`top-search${wide ? ' expanded' : ''}`} onSubmit={submit}>
    <button type="button" className="top-search-toggle" aria-label="Search KNOXIA" aria-expanded={wide} onClick={() => { setWide(true); setUsed(true); setOpen(true); setTimeout(() => input.current && input.current.focus(), 0); }}><Search size={18} /></button>
    <Search size={16} className="top-search-icon" aria-hidden="true" />
    <input ref={input} type="text" role="combobox" aria-label="Search KNOXIA" aria-autocomplete="list" aria-expanded={showList} aria-controls={`${id}-list`}
      aria-activedescendant={showList && results[active] ? `${id}-${active}` : undefined} autoComplete="off" spellCheck="false" enterKeyHint="search"
      placeholder={admin ? 'Search admin pages…' : 'Search materials, quizzes, pages…'} value={q}
      onChange={(e) => { setQ(e.target.value); setOpen(true); }} onFocus={() => { setUsed(true); setOpen(true); }} onKeyDown={onKey} />
    {q ? <button type="button" className="top-search-clear" aria-label="Clear search" onClick={() => { setQ(''); input.current.focus(); }}><X size={14} /></button> : <kbd className="top-search-key" aria-hidden="true">Ctrl K</kbd>}
    {used && <SearchSource q={term} admin={admin} onResults={setResults} />}
    <span className="sr-only" role="status" aria-live="polite">{status}</span>
    {showList && <div className="top-search-panel">
      {results.length > 0
        ? <ul id={`${id}-list`} role="listbox" aria-label="Search results">
          {results.map((r, i) => { const head = r.group !== lastGroup; lastGroup = r.group;
            return <React.Fragment key={r.id}>
              {head && <li role="presentation" className="top-search-group">{r.group}</li>}
              <li id={`${id}-${i}`} role="option" aria-selected={i === active} className={`top-search-item${i === active ? ' active' : ''}`}
                onMouseEnter={() => setActive(i)} onMouseDown={(e) => e.preventDefault()} onClick={() => go(r.to)}>
                <span className="top-search-label">{r.label}</span>{r.sub && <small>{r.sub}</small>}{i === active && <CornerDownLeft size={14} aria-hidden="true" />}
              </li></React.Fragment>; })}
        </ul>
        : <div id={`${id}-list`} className="top-search-empty" role="group" aria-label="No results">
          <p>No matches for “{term}”.</p>
          {!admin && <div className="top-search-fallback"><button type="button" onMouseDown={(e) => e.preventDefault()} onClick={() => go(`/materials?q=${encodeURIComponent(term)}`)}>Search all materials</button><button type="button" onMouseDown={(e) => e.preventDefault()} onClick={() => go(`/reviewers?q=${encodeURIComponent(term)}`)}>Search all reviewers</button></div>}
        </div>}
    </div>}
  </form>;
}
