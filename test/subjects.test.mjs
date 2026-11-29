import test from 'node:test';
import assert from 'node:assert/strict';
import { SUBJECT_OPTIONS, MAX_SUBJECTS, MAX_SUBJECT_LENGTH, cleanSubjects, addSubject, removeSubject } from '../src/subjects.js';

test('cleanSubjects trims, drops blanks and duplicates, ignores non-strings', () => {
  assert.deepEqual(cleanSubjects(['  Networks ', 'networks', '', '   ', 42, null, 'Cybersecurity']), ['Networks', 'Cybersecurity']);
  assert.deepEqual(cleanSubjects(undefined), []);
  assert.deepEqual(cleanSubjects('Networks'), []);
});

test('cleanSubjects caps the count and the length of each subject', () => {
  const many = Array.from({ length: 40 }, (_, i) => `Subject ${i}`);
  assert.equal(cleanSubjects(many).length, MAX_SUBJECTS);
  assert.equal(cleanSubjects(['x'.repeat(100)])[0].length, MAX_SUBJECT_LENGTH);
});

test('addSubject adds, de-duplicates and enforces the limit', () => {
  assert.deepEqual(addSubject(['Networks'], ' Calculus ').subjects, ['Networks', 'Calculus']);
  assert.deepEqual(addSubject(['Networks'], 'NETWORKS'), { subjects: ['Networks'] });
  assert.match(addSubject([], '   ').error, /subject name/i);
  const full = Array.from({ length: MAX_SUBJECTS }, (_, i) => `S${i}`);
  const r = addSubject(full, 'One more');
  assert.equal(r.subjects.length, MAX_SUBJECTS);
  assert.match(r.error, /up to/);
});

test('removeSubject ignores case and leaves the rest', () => {
  assert.deepEqual(removeSubject(['Networks', 'Cybersecurity'], 'networks'), ['Cybersecurity']);
});

test('the preset list is already clean and unique', () => {
  assert.deepEqual(cleanSubjects(SUBJECT_OPTIONS), SUBJECT_OPTIONS);
});
