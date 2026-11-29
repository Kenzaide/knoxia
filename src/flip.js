import { useLayoutEffect, useRef } from 'react';

/** Stable "starred first": favourites rise to the top, everything else keeps the order the current sort gave it. */
export const favoritesFirst = (list) => [...list.filter((x) => x.favorite), ...list.filter((x) => !x.favorite)];

/**
 * FLIP reorder animation. Give each card/row `data-flip="<id>"`; when `order` (e.g. the ids joined) changes while
 * `resetKey` stays the same, items glide from their old position to the new one instead of teleporting.
 * A changed `resetKey` (a filter was switched) skips it, because the results area replays its own fade-in then.
 */
export function useFlip(order, resetKey) {
  const root = useRef(null); const prev = useRef({ rects: new Map(), resetKey });
  useLayoutEffect(() => {
    const el = root.current; if (!el) return;
    const nodes = [...el.querySelectorAll('[data-flip]')];
    const next = new Map(nodes.map((n) => [n.dataset.flip, n.getBoundingClientRect()]));
    const animate = prev.current.resetKey === resetKey && !window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (animate) nodes.forEach((n) => {
      const a = prev.current.rects.get(n.dataset.flip), b = next.get(n.dataset.flip); if (!a || !b) return;
      const dx = a.left - b.left, dy = a.top - b.top; if (!dx && !dy) return;
      n.animate([{ transform: `translate(${dx}px,${dy}px)` }, { transform: 'none' }], { duration: 380, easing: 'cubic-bezier(.2,.7,.3,1)' });
    });
    prev.current = { rects: next, resetKey };
  }, [order, resetKey]);
  return root;
}
