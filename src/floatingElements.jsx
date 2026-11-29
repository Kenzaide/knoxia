import React from 'react';
import { useLocation } from 'react-router-dom';
import './floating.css';

/**
 * Decorative floating illustrations (public/elements/*.webp) that drift slowly behind the pages.
 * Purely visual: hidden from assistive tech, never clickable, still for people who prefer reduced motion.
 *
 * Each item is [image, x, y, size px, rotate deg, drift px, duration s, delay s, opacity, blur px].
 * x and y place the centre of the illustration (a number is a percentage, a string is any CSS length).
 * Depth comes from mixing two kinds: big, soft, blurred ones far back, and a few small crisp ones up front.
 */
const SETS = {
  // behind every signed-in page; the page's own illustration is added in front (see AppBackdrop)
  app: [
    ['trophy', 97, 90, 300, 10, 22, 15, 0, 0.3, 8],
    ['brain', 3, 42, 280, -10, 20, 14, 1, 0.26, 8],
    ['flame', 62, 98, 240, 8, 20, 16, 2, 0.22, 7],
    ['bolt', 40, 96, 76, 14, 12, 9.5, 1.6, 0.7, 0],
    ['crown', 99, 62, 92, -10, 12, 10.5, 0.7, 0.75, 0],
  ],
  // the marketing page: big soft ones down the margins; the crisp ones live in the hero and the closing card
  landing: [
    ['brain', 96, 7, 320, 10, 22, 14, 0, 0.3, 7],
    ['book', 2, 28, 280, -10, 20, 13, 1, 0.28, 7],
    ['trophy', 97, 54, 300, 8, 22, 15, 0.5, 0.26, 8],
    ['flame', 3, 76, 260, -8, 20, 14, 1.5, 0.28, 7],
    ['shield', 94, 92, 280, 10, 20, 13, 2, 0.28, 7],
  ],
  // sign in / register / reset / 404: crisp icons frame the card, two big soft ones sit behind
  auth: [
    ['book', 13, 26, 150, -10, 16, 10, 0, 0.95, 0],
    ['brain', 87, 22, 160, 8, 18, 11, 0.7, 0.95, 0],
    ['flame', 11, 76, 130, -8, 16, 10.5, 0.4, 0.95, 0],
    ['trophy', 89, 78, 140, 10, 16, 9.5, 1.3, 0.95, 0],
    ['crown', 97, 48, 300, 8, 20, 14, 1, 0.24, 8],
    ['flashcards', 2, 52, 280, -8, 20, 15, 2, 0.24, 8],
  ],
  // inside the dashboard welcome card: around the owl and the gap beside the text
  dash: [
    ['trophy', 60, 22, 96, 12, 12, 9, 0, 0.95, 0],
    ['book', 93, 14, 104, 8, 12, 11, 0.5, 0.9, 0],
    ['brain', 72, 88, 92, -8, 12, 10, 1.4, 0.85, 0],
    ['shield', 98, 84, 84, 10, 12, 11, 0.3, 0.85, 0],
    ['bolt', 52, 82, 64, -12, 10, 9.5, 1.1, 0.6, 0],
  ],
  // stickers on the corners of the landing hero's example card
  hero: [
    ['trophy', 97, 1, 124, 12, 14, 8, 0, 1, 0],
    ['brain', 2, 9, 104, -8, 12, 9.5, 0.8, 1, 0],
    ['flame', 99, 93, 100, 8, 12, 9, 0.5, 1, 0],
    ['bolt', 1, 95, 90, -12, 12, 10, 1.1, 1, 0],
  ],
  // stickers on the corners of the landing page's closing card
  cta: [
    ['book', 1, 4, 88, -12, 10, 9, 0, 1, 0],
    ['shield', 99, 96, 92, 10, 10, 10, 0.9, 1, 0],
  ],
};
const FRONT = ['hero', 'cta']; // layers drawn on top of a card instead of behind the page

// the page's own illustration, drifting in the empty space next to its heading
const PAGE_ICON = [
  ['/materials', 'book'], ['/reviewers', 'brain'], ['/study-companion', 'brain'], ['/flashcards', 'flashcards'],
  ['/quizzes', 'bolt'], ['/challenges', 'bolt'], ['/progress', 'trophy'], ['/leaderboards', 'trophy'], ['/achievements', 'trophy'],
  ['/analytics', 'trophy'], ['/missions', 'trophy'], ['/streaks', 'flame'], ['/study-planner', 'flame'], ['/study-calendar', 'flame'],
  ['/study-hub', 'flame'], ['/friends', 'crown'], ['/feed', 'crown'], ['/study-rooms', 'crown'], ['/study-community', 'crown'],
  ['/profile', 'crown'], ['/notifications', 'crown'], ['/settings', 'shield'], ['/admin', 'shield'],
];
const pageIcon = (path) => (path === '/dashboard' ? null : (PAGE_ICON.find(([p]) => path === p || path.startsWith(p + '/')) || [0, 'book'])[1]);

const len = (v) => (typeof v === 'number' ? `${v}%` : v);
const style = ([, x, y, s, r, amp, dur, delay, o, b], i) => ({
  '--fx-x': len(x), '--fx-y': len(y), '--fx-s': `${s}px`, '--fx-r': `${r}deg`, '--fx-amp': `${amp}px`,
  '--fx-dx': `${(i % 2 ? -1 : 1) * Math.round(amp / 2)}px`, '--fx-sway': `${i % 2 ? -4 : 4}deg`,
  '--fx-dur': `${dur}s`, '--fx-delay': `${delay}s`, '--fx-o': o, '--fx-b': `${b}px`,
});

export function FloatingElements({ variant = 'app', items }) {
  const set = items || SETS[variant] || SETS.app;
  return <div className={`fx fx-${variant}${FRONT.includes(variant) ? ' fx-front' : ''}`} aria-hidden="true">
    {set.map((it, i) => <span key={it[0]} className={`fx-i ${i % 2 ? 'b' : 'a'}${it.lead ? ' lead' : ''}`} style={style(it, i)}><img src={`/elements/${it[0]}.webp`} alt="" width="210" height="210" decoding="async" draggable="false" /></span>)}
  </div>;
}

export const HeroOrbit = () => <FloatingElements variant="hero" />;

/** Background for every signed-in page: the shared layer plus an illustration that matches the page. */
export function AppBackdrop() {
  const { pathname } = useLocation();
  const icon = pageIcon(pathname);
  const lead = icon && Object.assign(['', 63, '132px', 138, 8, 14, 9, 0, 1, 0], { lead: true });
  if (lead) lead[0] = icon;
  const rest = SETS.app.filter((it) => it[0] !== icon);
  return <FloatingElements variant="app" items={lead ? [lead, ...rest] : rest} />;
}
