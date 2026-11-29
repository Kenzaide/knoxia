/* Rules for the top-bar search. Pure functions, so `npm test` covers them.
   Results are a flat, ordered list: { id, group, label, sub, to }. */

export const STUDENT_PAGES = [
  ['Dashboard', '/dashboard', 'home overview'], ['My Materials', '/materials', 'library files notes pdf'], ['Upload Materials', '/materials/upload', 'add file'],
  ['My Reviewers', '/reviewers', 'reviewer notes summary'], ['Create AI Reviewer', '/reviewers/create', 'generate summary'],
  ['Ask Knowl', '/study-companion', 'knowl study companion ai chat help tutor'], ['Flashcard Library', '/flashcards', 'decks cards'],
  ['Create Quiz', '/quizzes/create', 'new quiz'], ['AI Quizzes', '/quizzes/ai', 'generated'], ['Quiz History', '/quizzes/attempts', 'results scores'],
  ['Community', '/study-community', 'study community feed rooms posts'], ['Planner', '/study-hub', 'study hub calendar streaks tasks schedule'], ['Friends', '/friends', 'people'],
  ['Progress', '/progress', 'study progress stats'], ['Leaderboards', '/leaderboards', 'rank xp'], ['Achievements & Badges', '/achievements', 'awards'],
  ['Learning Analytics', '/analytics', 'insights'], ['Missions', '/missions', 'goals'], ['Challenges', '/challenges', 'friend battle quiz'],
  ['Notifications', '/notifications', 'alerts'], ['Settings', '/settings', 'account preferences'], ['Profile', '/profile', 'me'],
].map(([label, to, keys]) => ({ label, to, keys }));

export const ADMIN_PAGES = [
  ['Platform overview', '/admin/dashboard', 'admin dashboard'], ['User management', '/admin/users', 'users accounts people'], ['Content moderation', '/admin/moderation', 'reports'],
  ['Reports & audit logs', '/admin/logs', 'activity'], ['Platform analytics', '/admin/analytics', 'stats'], ['Settings', '/settings', 'account preferences'],
].map(([label, to, keys]) => ({ label, to, keys }));

export const MAX_RESULTS = 8, PER_GROUP = 4;

const norm = (s) => String(s == null ? '' : s).toLowerCase().replace(/\s+/g, ' ').trim();
export const queryWords = (q) => norm(q).split(' ').filter(Boolean);

/** 0 = no match; higher is better. Every word of the query has to appear. */
export function score(text, words) {
  const t = norm(text); if (!words.length || !t) return 0;
  let total = 0;
  for (const w of words) {
    const i = t.indexOf(w); if (i < 0) return 0;
    total += i === 0 ? 3 : t[i - 1] === ' ' ? 2 : 1;
  }
  return total;
}

function pick(group, items, words, make) {
  return items.map((x) => { const r = make(x); return { ...r, group, rank: Math.max(score(r.label, words) * 2, score(r.hay, words)) }; })
    .filter((r) => r.rank > 0).sort((a, b) => b.rank - a.rank || a.label.localeCompare(b.label)).slice(0, PER_GROUP);
}

export function buildResults({ q, admin = false, materials = [], reviewers = [], decks = [], quizzes = [] }) {
  const words = queryWords(q); if (!words.length) return [];
  const groups = [
    pick('Pages', admin ? ADMIN_PAGES : STUDENT_PAGES, words, (p) => ({ id: `p:${p.to}`, label: p.label, sub: '', to: p.to, hay: `${p.label} ${p.keys}` })),
  ];
  if (!admin) {
    groups.push(
      pick('Materials', materials, words, (m) => ({ id: `m:${m.id}`, label: m.name || 'Untitled', sub: [m.type, m.subject].filter(Boolean).join(' · '), to: `/materials/${m.id}`, hay: [m.name, m.subject, m.type, ...(m.tags || [])].join(' ') })),
      pick('Reviewers', reviewers, words, (r) => ({ id: `r:${r.id}`, label: r.title || 'Untitled', sub: r.folder || '', to: `/reviewers/${r.id}`, hay: [r.title, r.file, r.folder].filter(Boolean).join(' ') })),
      pick('Flashcard decks', decks, words, (d) => ({ id: `d:${d.id}`, label: d.title || 'Untitled', sub: d.subject || '', to: `/flashcards/${d.id}`, hay: [d.title, d.subject].filter(Boolean).join(' ') })),
      pick('Quizzes', quizzes, words, (z) => ({ id: `z:${z.id}`, label: z.title || 'Untitled', sub: '', to: `/quizzes/${z.id}/take`, hay: z.title || '' })),
    );
  }
  // Keep every group represented before filling up to the overall cap.
  const out = []; const lists = groups.filter((g) => g.length);
  for (let i = 0; out.length < MAX_RESULTS && lists.some((g) => g[i]); i++) lists.forEach((g) => { if (g[i] && out.length < MAX_RESULTS) out.push(g[i]); });
  const order = groups.map((g) => g[0] && g[0].group);
  return out.map(({ rank, hay, ...r }) => r).sort((a, b) => order.indexOf(a.group) - order.indexOf(b.group));
}
