import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';

/**
 * Global custom tooltips. One listener for the whole app, no per-component wiring:
 *  - any element with data-tip="…" shows that text,
 *  - any element with title="…" is upgraded (the native browser tooltip is swapped for this one),
 *  - icon-only buttons and links (an aria-label but no visible text) show their label.
 * Tooltips show on hover (after a short delay) and on keyboard focus, never move the page, and
 * disappear on scroll, click and Escape.
 */
const SELECTOR = '[data-tip],[title],button[aria-label],a[aria-label],[role="button"][aria-label]';
const DELAY = 350;
const GAP = 10;

function textFor(el) {
  if (el.hasAttribute('data-tip')) return el.getAttribute('data-tip');
  if (el.dataset && el.dataset.knTitle) return el.dataset.knTitle;
  const label = el.getAttribute('aria-label');
  if (!label) return '';
  const visible = (el.textContent || '').replace(/\s+/g, ' ').trim();
  return /[A-Za-z]{2,}/.test(visible) ? '' : label; // buttons that already show words don't need a tooltip; bare counts (badges) don't count as words
}

/** Swap a native title for data-kn-title so the browser's own (unstyled) tooltip never competes with ours. */
function adopt(el) {
  const t = el.getAttribute && el.getAttribute('title');
  if (t) { el.dataset.knTitle = t; el.removeAttribute('title'); }
}

export default function Tooltips() {
  const [tip, setTip] = useState(null); // { text, x, y, place }
  const timer = useRef(0); const target = useRef(null); const box = useRef(null);

  useEffect(() => {
    const hide = () => { clearTimeout(timer.current); target.current = null; setTip(null); };
    const show = (el) => {
      adopt(el);
      const text = textFor(el);
      if (!text || el.disabled && !el.hasAttribute('data-tip')) return;
      const r = el.getBoundingClientRect();
      setTip({ text, cx: r.left + r.width / 2, top: r.top, bottom: r.bottom, left: r.left, right: r.right, id: Math.random() });
    };
    const find = (node) => (node && node.closest ? node.closest(SELECTOR) : null);
    const over = (e) => {
      const el = find(e.target); if (!el || el === target.current) return;
      if (el.closest('[data-no-tip]')) return;
      hide(); target.current = el; adopt(el);
      if (!textFor(el)) { target.current = null; return; }
      timer.current = setTimeout(() => show(el), DELAY);
    };
    const out = (e) => { if (target.current && !target.current.contains(e.relatedTarget)) hide(); };
    const focus = (e) => {
      const el = find(e.target); if (!el || !e.target.matches || !e.target.matches(':focus-visible')) return;
      hide(); target.current = el; show(el);
    };
    const opts = { capture: true, passive: true };
    document.addEventListener('pointerover', over, opts); document.addEventListener('pointerout', out, opts);
    document.addEventListener('focusin', focus, opts); document.addEventListener('focusout', hide, opts);
    document.addEventListener('pointerdown', hide, opts); window.addEventListener('scroll', hide, opts); window.addEventListener('resize', hide);
    const key = (e) => { if (e.key === 'Escape') hide(); }; document.addEventListener('keydown', key);
    return () => {
      clearTimeout(timer.current);
      document.removeEventListener('pointerover', over, opts); document.removeEventListener('pointerout', out, opts);
      document.removeEventListener('focusin', focus, opts); document.removeEventListener('focusout', hide, opts);
      document.removeEventListener('pointerdown', hide, opts); window.removeEventListener('scroll', hide, opts); window.removeEventListener('resize', hide);
      document.removeEventListener('keydown', key);
    };
  }, []);

  // Position after measuring: above the element by default, below when there is no room, kept inside the viewport.
  const [pos, setPos] = useState(null);
  useEffect(() => {
    if (!tip || !box.current) { setPos(null); return; }
    const w = box.current.offsetWidth, h = box.current.offsetHeight, vw = window.innerWidth;
    const above = tip.top - h - GAP >= 8;
    const x = Math.min(Math.max(tip.cx - w / 2, 8), vw - w - 8);
    setPos({ x, y: above ? tip.top - h - GAP : tip.bottom + GAP, above, arrow: Math.min(Math.max(tip.cx - x, 12), w - 12) });
  }, [tip]);

  if (!tip) return null;
  return createPortal(
    <div ref={box} className={`kn-tip${pos ? ' on' : ''}${pos && !pos.above ? ' below' : ''}`} role="tooltip" style={{ left: pos ? pos.x : 0, top: pos ? pos.y : 0, '--arrow': pos ? pos.arrow + 'px' : '50%' }}>{tip.text}</div>,
    document.body);
}
