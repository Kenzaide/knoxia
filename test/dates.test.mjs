import test from 'node:test';
import assert from 'node:assert/strict';
import { toDate, formatDate, formatTime, formatDateTime, formatRelative, formatStamp } from '../src/dates.js';

const T = new Date(2026, 10, 25, 5, 10, 10).getTime(); // Nov 25, 2026, 5:10:10 AM local

test('one absolute date format', () => {
  assert.equal(formatDate(T), 'Nov 25, 2026');
  assert.equal(formatDate(new Date(T)), 'Nov 25, 2026');
  assert.equal(formatDate('2026-11-25'), 'Nov 25, 2026'); // day-only strings stay on that local day
  assert.equal(formatTime(T), '5:10 AM');
  assert.equal(formatDateTime(T), 'Nov 25, 2026, 5:10 AM');
});

test('invalid input gives an empty string', () => {
  for (const v of [undefined, null, '', 'nope', NaN]) { assert.equal(formatDate(v), ''); assert.equal(formatDateTime(v), ''); assert.equal(formatRelative(v), ''); }
  assert.equal(toDate('x'), null);
});

test('relative labels fall back to the same absolute format', () => {
  assert.equal(formatRelative(T, T + 10_000), 'just now');
  assert.equal(formatRelative(T, T + 30 * 60_000), '30 minutes ago');
  assert.equal(formatRelative(T, T + 2 * 3600e3), '2 hours ago');
  assert.equal(formatRelative(T, T + 30 * 3600e3), 'Yesterday');
  assert.equal(formatRelative(T, T + 3 * 86400e3), '3 days ago');
  assert.equal(formatRelative(T, T + 9 * 86400e3), 'Nov 25, 2026');
});

test('chat stamps show only the time for today', () => {
  assert.equal(formatStamp(T, new Date(T)), '5:10 AM');
  assert.equal(formatStamp(T, new Date(T + 2 * 86400e3)), 'Nov 25, 2026, 5:10 AM');
});
