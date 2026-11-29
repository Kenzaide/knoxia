import test from 'node:test';
import assert from 'node:assert/strict';
import { isValidEmail, normalizeEmail } from '../src/emailRules.js';

test('sign-up accepts school, work and personal addresses, not only Gmail', () => {
  for (const e of ['student@gmail.com', 'juan.delacruz@dlsu.edu.ph', 'kenneth@school.edu', 'a+tag@sub.example.co.uk', ' Mixed.Case@Example.ORG ']) assert.equal(isValidEmail(e), true, e);
});

test('sign-up rejects things that are not email addresses', () => {
  for (const e of ['', 'plain', 'no@domain', 'two@@example.com', 'sp ace@example.com', 'a@b.', 'a@.com', '@example.com', 'a@b..com', null, undefined]) assert.equal(isValidEmail(e), false, String(e));
});

test('normalizeEmail trims and lowercases', () => {
  assert.equal(normalizeEmail('  A@B.Com '), 'a@b.com');
});
