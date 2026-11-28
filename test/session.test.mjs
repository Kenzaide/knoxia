import test from 'node:test';
import assert from 'node:assert/strict';
import { accessFor, safeRedirect, normalizePath, isAdminSession } from '../src/session.js';

test('route access classes', () => {
  assert.equal(accessFor('/'), 'public');
  assert.equal(accessFor('/login/'), 'guest');
  assert.equal(accessFor('/register'), 'guest');
  assert.equal(accessFor('/dashboard'), 'private');
  assert.equal(accessFor('/admin/users'), 'private');
  assert.equal(normalizePath('/dashboard///'), '/dashboard');
});

test('safeRedirect only follows internal private paths', () => {
  assert.equal(safeRedirect(undefined), '/dashboard');
  assert.equal(safeRedirect({ pathname: '//evil.com' }), '/dashboard');
  assert.equal(safeRedirect({ pathname: 'https://evil.com' }), '/dashboard');
  assert.equal(safeRedirect({ pathname: '/login' }), '/dashboard');
  assert.equal(safeRedirect({ pathname: '/materials', search: '?a=1', hash: '#x' }), '/materials?a=1#x');
  assert.equal(safeRedirect({ pathname: 'javascript:alert(1)' }), '/dashboard');
});

test('nobody is admin without a Supabase session carrying an admin_roles row', () => {
  assert.equal(isAdminSession(), false);
});
