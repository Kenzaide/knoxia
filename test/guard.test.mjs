import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { transform } from 'esbuild';

// Edge Functions run on Deno; transpile the shared guard and run it here with a stubbed Deno.env.
const src = readFileSync(new URL('../supabase/functions/_shared/guard.ts', import.meta.url), 'utf8');
const { code } = await transform(src, { loader: 'ts', format: 'esm' });
const env = {};
globalThis.Deno = { env: { get: (k) => env[k] } };
const mod = await import('data:text/javascript;base64,' + Buffer.from(code).toString('base64'));
const ok = () => new Response('{}', { status: 200, headers: { 'Access-Control-Allow-Origin': '*' } });
const req = (origin, method = 'POST') => new Request('https://x.test/fn', { method, headers: origin ? { Origin: origin } : {} });

test('CORS: wildcard from the handler is replaced; only allowed origins are echoed', async () => {
  env.ALLOWED_ORIGINS = 'https://knoxia.example.com/, https://www.knoxia.example.com';
  const h = mod.withCors(ok);
  const good = await h(req('https://knoxia.example.com'));
  assert.equal(good.status, 200);
  assert.equal(good.headers.get('Access-Control-Allow-Origin'), 'https://knoxia.example.com');
  const bad = await h(req('https://evil.example'));
  assert.equal(bad.status, 403);
  assert.equal(bad.headers.get('Access-Control-Allow-Origin'), null);
});

test('CORS: preflight, no-Origin server calls, and dev default', async () => {
  delete env.ALLOWED_ORIGINS;
  const h = mod.withCors(ok);
  assert.equal((await h(req('http://localhost:5173', 'OPTIONS'))).status, 204);
  assert.equal((await h(req('https://evil.example', 'OPTIONS'))).status, 403);
  const server = await h(req(null));
  assert.equal(server.status, 200);
  assert.equal(server.headers.get('Access-Control-Allow-Origin'), null);
});

const json = (b, s = 200) => new Response(JSON.stringify(b), { status: s });
test('rateLimit: allows, blocks, and fails closed', async () => {
  assert.equal(await mod.rateLimit({ rpc: async () => ({ data: true, error: null }) }, 'f', json), null);
  assert.equal((await mod.rateLimit({ rpc: async () => ({ data: false, error: null }) }, 'f', json)).status, 429);
  assert.equal((await mod.rateLimit({ rpc: async () => ({ data: null, error: { message: 'no fn' } }) }, 'f', json)).status, 503);
  env.AI_RATE_LIMIT_PER_HOUR = '5';
  let seen; await mod.rateLimit({ rpc: async (_n, a) => { seen = a; return { data: true, error: null }; } }, 'f', json);
  assert.deepEqual(seen, { p_fn: 'f', p_limit: 5, p_window_seconds: 3600 });
});

test('CORS: wildcard patterns match one hostname label; dev origins stay allowed', () => {
  env.ALLOWED_ORIGINS = 'https://knoxia.vercel.app, https://knoxia-*.vercel.app';
  assert.equal(mod.originAllowed('https://knoxia.vercel.app'), true);
  assert.equal(mod.originAllowed('https://knoxia-git-main-kenzaide.vercel.app'), true);
  assert.equal(mod.originAllowed('https://other-app.vercel.app'), false);
  assert.equal(mod.originAllowed('https://knoxia-x.evil.com'), false);
  assert.equal(mod.originAllowed('https://knoxia-a.b.vercel.app'), false);
  assert.equal(mod.originAllowed('http://knoxia.vercel.app'), false);
  assert.equal(mod.originAllowed('http://localhost:5173'), true);
  assert.equal(mod.originAllowed(null), false);
  delete env.ALLOWED_ORIGINS;
});
