import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { FileText, FileSpreadsheet, FileType2, Table2, Download, Check, X } from 'lucide-react';
import { FORMATS, buildExport, fileName } from './analyticsExport.js';

const ICONS = { pdf: FileText, docx: FileType2, xlsx: FileSpreadsheet, csv: Table2 };

/** Asks which file format to export the analytics report as, then builds and downloads it. */
export default function ExportDialog({ model, onClose, onDone, onError }) {
  const [fmt, setFmt] = useState('pdf'); const [busy, setBusy] = useState(false); const ref = useRef(null);
  const closeFn = useRef(onClose); closeFn.current = onClose;
  useEffect(() => {
    const prev = document.activeElement; ref.current && ref.current.querySelector('[aria-checked="true"]')?.focus();
    const key = (e) => {
      if (e.key === 'Escape') closeFn.current();
      if (e.key === 'Tab') { const f = [...ref.current.querySelectorAll('button:not(:disabled)')]; if (!f.length) return; const a = f[0], z = f[f.length - 1];
        if (e.shiftKey && document.activeElement === a) { e.preventDefault(); z.focus(); } else if (!e.shiftKey && document.activeElement === z) { e.preventDefault(); a.focus(); } }
    };
    document.addEventListener('keydown', key); return () => { document.removeEventListener('keydown', key); prev && prev.focus && prev.focus(); };
  }, []);
  const go = async () => {
    setBusy(true);
    try {
      const f = FORMATS.find((x) => x.id === fmt); const blob = await buildExport(fmt, model);
      const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = fileName(f.ext, model.generated); document.body.appendChild(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(a.href), 4000); onDone(f);
    } catch (e) { console.error('KNOXIA export', e); setBusy(false); onError(e); }
  };
  const onKey = (e) => { // radio-group arrow keys
    const i = FORMATS.findIndex((x) => x.id === fmt); const d = e.key === 'ArrowDown' || e.key === 'ArrowRight' ? 1 : e.key === 'ArrowUp' || e.key === 'ArrowLeft' ? -1 : 0;
    if (!d) return; e.preventDefault(); const n = FORMATS[(i + d + FORMATS.length) % FORMATS.length].id; setFmt(n);
    setTimeout(() => ref.current.querySelector('[aria-checked="true"]')?.focus(), 0);
  };
  return createPortal(<div className="dialog-overlay" onMouseDown={(e) => { if (e.target === e.currentTarget && !busy) onClose(); }}>
    <div ref={ref} className="dialog export-dialog" role="dialog" aria-modal="true" aria-labelledby="exp-title">
      <div className="dialog-icon info"><Download size={20} /></div>
      <h3 id="exp-title">Export analytics report</h3>
      <p>Choose a format. The report includes your summary, weekly activity and topic mastery.</p>
      <div className="export-options" role="radiogroup" aria-label="Export format" onKeyDown={onKey}>
        {FORMATS.map((f) => { const I = ICONS[f.id]; const on = fmt === f.id;
          return <button type="button" key={f.id} role="radio" aria-checked={on} tabIndex={on ? 0 : -1} className={`export-option${on ? ' on' : ''}`} onClick={() => setFmt(f.id)}>
            <span className="export-ico"><I size={20} /></span><span className="export-copy"><b>{f.label}</b><small>{f.blurb}</small></span><em>.{f.ext}</em>
            <span className="export-check" aria-hidden="true">{on && <Check size={14} />}</span></button>; })}
      </div>
      <div className="dialog-actions"><button type="button" className="btn outline" onClick={onClose} disabled={busy}><X size={16} /> Cancel</button>
        <button type="button" className="btn primary" onClick={go} disabled={busy} aria-busy={busy}><Download size={16} /> {busy ? 'Preparing…' : `Export .${FORMATS.find((x) => x.id === fmt).ext}`}</button></div>
    </div></div>, document.body);
}
