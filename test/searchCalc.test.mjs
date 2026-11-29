import test from 'node:test';
import assert from 'node:assert/strict';
import { buildResults, queryWords, score, MAX_RESULTS } from '../src/searchCalc.js';

const data = {
  materials: [{ id: '1', name: 'Neural Networks Lab Guide', type: 'DOCX', subject: 'AI', tags: ['lab'] }, { id: '2', name: 'Operating Systems Summary', type: 'PDF', subject: 'Systems' }],
  reviewers: [{ id: 'r1', title: 'Networks midterm', folder: 'Midterms' }], decks: [{ id: 'd1', title: 'Network protocols', subject: 'Networks' }], quizzes: [{ id: 'q1', title: 'Networks quiz' }],
};

test('empty or blank queries give no results', () => { assert.deepEqual(buildResults({ q: '', ...data }), []); assert.deepEqual(buildResults({ q: '   ', ...data }), []); assert.deepEqual(queryWords('  Hello   World '), ['hello', 'world']); });
test('every word has to match; word starts rank higher', () => { assert.equal(score('Neural Networks', ['neural', 'xyz']), 0); assert.ok(score('Neural Networks', ['net']) > score('Neural Networks', ['etwork'])); });
test('finds pages and saved items with the right links', () => {
  const r = buildResults({ q: 'network', ...data });
  const to = r.map((x) => x.to);
  assert.ok(to.includes('/materials/1') && to.includes('/reviewers/r1') && to.includes('/flashcards/d1') && to.includes('/quizzes/q1/take'));
  assert.ok(buildResults({ q: 'settings', ...data }).some((x) => x.to === '/settings'));
  assert.ok(r.length <= MAX_RESULTS);
});
test('matches tags and page keywords', () => { assert.equal(buildResults({ q: 'lab', ...data })[0].to, '/materials/1'); assert.ok(buildResults({ q: 'planner', ...data }).some((x) => x.to === '/study-hub')); });
test('admins only search admin pages', () => {
  const r = buildResults({ q: 'network', admin: true, ...data }); assert.ok(r.every((x) => x.group === 'Pages'));
  assert.ok(buildResults({ q: 'users', admin: true }).some((x) => x.to === '/admin/users'));
});
test('no match gives an empty list', () => assert.deepEqual(buildResults({ q: 'zzzqqq', ...data }), []));
