import React from 'react';
import './floating.css';

/**
 * Decorative floating illustrations (public/elements/*.webp) that drift slowly behind the page.
 * They are purely visual: hidden from assistive tech, never clickable, paused for people who prefer reduced motion.
 *
 * Each item is [image, x%, y%, size px, rotate deg, drift px, duration s, delay s, opacity, blur px].
 * x/y are the centre of the illustration, so values near 0 or 100 make it peek in from the edge.
 */
const SETS = {
  // behind the signed-in pages: sits mostly in the margins and around headings, cards cover the rest for a layered look
  app: [
    ['trophy', 97, 20, 190, 12, 18, 9, 0, 0.5, 0],
    ['flame', 3, 86, 150, -8, 16, 8, 1.2, 0.46, 0],
    ['book', 91, 92, 210, 6, 20, 11, 0.6, 0.42, 0],
    ['crown', 2, 34, 130, -14, 14, 10, 2.1, 0.4, 1],
    ['brain', 66, 4, 120, 8, 12, 12, 0.3, 0.3, 2],
    ['bolt', 46, 97, 110, 14, 14, 9.5, 1.7, 0.34, 2],
    ['shield', 20, 5, 100, -10, 12, 11, 2.6, 0.26, 3],
    ['flashcards', 99, 58, 130, 10, 14, 10.5, 0.9, 0.34, 1],
  ],
  // the marketing page: spread down the whole page height
  landing: [
    ['book', 5, 13, 170, -8, 20, 10, 0, 0.9, 0],
    ['brain', 95, 9, 190, 8, 22, 11, 0.8, 0.9, 0],
    ['bolt', 39, 41, 96, 14, 16, 9, 1.4, 0.6, 2],
    ['flashcards', 6, 58, 150, 10, 18, 10, 0.4, 0.8, 0],
    ['crown', 94, 62, 140, -12, 18, 12, 1.9, 0.8, 0],
    ['trophy', 53, 52, 110, 8, 16, 9.5, 2.3, 0.5, 2],
    ['flame', 13, 89, 140, -6, 18, 10.5, 1.1, 0.85, 0],
    ['shield', 88, 88, 160, 9, 20, 11.5, 0.2, 0.85, 0],
  ],
  // sign in / register / reset: icons frame the card
  auth: [
    ['book', 11, 22, 170, -10, 18, 10, 0, 0.85, 0],
    ['brain', 89, 18, 180, 8, 20, 11, 0.7, 0.85, 0],
    ['trophy', 8, 74, 160, 10, 18, 9.5, 1.3, 0.8, 0],
    ['flame', 91, 76, 150, -8, 18, 10.5, 0.4, 0.8, 0],
    ['flashcards', 24, 8, 100, 12, 14, 12, 1.8, 0.5, 2],
    ['bolt', 74, 90, 100, 14, 14, 9, 2.2, 0.5, 2],
    ['shield', 27, 92, 100, -12, 14, 11, 1, 0.5, 2],
    ['crown', 73, 6, 100, 10, 14, 10, 2.6, 0.5, 2],
  ],
  // inside the dashboard's welcome card: drifts around the owl and the gap beside the text
  dash: [
    ['trophy', 55, 24, 104, 12, 12, 9, 0, 0.95, 0],
    ['bolt', 47, 80, 82, -12, 10, 9.5, 1.1, 0.8, 1],
    ['book', 93, 16, 112, 8, 12, 11, 0.5, 0.9, 0],
    ['brain', 70, 88, 104, -8, 12, 10, 1.6, 0.85, 0],
    ['crown', 4, 88, 80, -10, 10, 10.5, 2, 0.5, 2],
    ['shield', 98, 82, 96, 10, 12, 11, 0.3, 0.85, 0],
    ['flashcards', 40, 10, 76, 10, 10, 12, 2.4, 0.45, 2],
  ],
  // the card in the landing hero: a few illustrations orbiting it, in front
  hero: [
    ['trophy', 96, 4, 128, 12, 14, 8, 0, 1, 0],
    ['bolt', 1, 94, 100, -12, 12, 9, 1.1, 1, 0],
    ['flame', 98, 96, 96, 8, 12, 9.5, 0.5, 1, 0],
  ],
};

const toStyle = ([, x, y, s, r, amp, dur, delay, o, b], i) => ({
  '--fx-x': `${x}%`, '--fx-y': `${y}%`, '--fx-s': `${s}px`, '--fx-r': `${r}deg`, '--fx-amp': `${amp}px`,
  '--fx-dx': `${(i % 2 ? -1 : 1) * Math.round(amp / 2)}px`, '--fx-sway': `${i % 2 ? -4 : 4}deg`,
  '--fx-dur': `${dur}s`, '--fx-delay': `${delay}s`, '--fx-o': o, '--fx-b': `${b}px`,
});

export function FloatingElements({ variant = 'app' }) {
  const set = SETS[variant] || SETS.app;
  return <div className={`fx fx-${variant}`} aria-hidden="true">
    {set.map((it, i) => <span key={it[0]} className={`fx-i ${i % 2 ? 'b' : 'a'}`} style={toStyle(it, i)}><img src={`/elements/${it[0]}.webp`} alt="" width="210" height="210" decoding="async" draggable="false" /></span>)}
  </div>;
}

export function HeroOrbit() {
  return <div className="fx fx-hero" aria-hidden="true">
    {SETS.hero.map((it, i) => <span key={it[0]} className={`fx-i ${i % 2 ? 'b' : 'a'}`} style={toStyle(it, i)}><img src={`/elements/${it[0]}.webp`} alt="" width="128" height="128" decoding="async" draggable="false" /></span>)}
  </div>;
}
