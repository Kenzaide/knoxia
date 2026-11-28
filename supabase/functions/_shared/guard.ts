// Shared guards for KNOXIA Edge Functions: origin-restricted CORS and per-user AI rate limiting.
//
// Secrets / config (Supabase Dashboard -> Edge Functions -> Secrets):
//   ALLOWED_ORIGINS   comma-separated, e.g. "https://knoxia.example.com,https://www.knoxia.example.com"
//                     If unset, only local dev origins are allowed (http://localhost:5173, http://127.0.0.1:5173).
//   AI_RATE_LIMIT_PER_HOUR  optional integer, default 30 requests per user per function per hour.

const DEV_ORIGINS = ['http://localhost:5173', 'http://127.0.0.1:5173'];

function allowedOrigins(): string[] {
  const raw = Deno.env.get('ALLOWED_ORIGINS');
  if (!raw) return DEV_ORIGINS;
  return raw.split(',').map((s) => s.trim().replace(/\/$/, '')).filter(Boolean);
}

function corsHeaders(origin: string | null): Record<string, string> {
  const h: Record<string, string> = {
    'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    'Vary': 'Origin',
  };
  if (origin) h['Access-Control-Allow-Origin'] = origin;
  return h;
}

/** Wraps a handler: answers preflights and sets CORS headers only for allowed origins (replacing any set inside the handler). */
export function withCors(handler: (req: Request) => Promise<Response> | Response) {
  return async (req: Request): Promise<Response> => {
    const origin = req.headers.get('Origin');
    const allowed = !!origin && allowedOrigins().includes(origin);
    if (req.method === 'OPTIONS') {
      return new Response(null, { status: allowed || !origin ? 204 : 403, headers: corsHeaders(allowed ? origin : null) });
    }
    if (origin && !allowed) {
      return new Response(JSON.stringify({ error: 'Origin not allowed' }), {
        status: 403,
        headers: { ...corsHeaders(null), 'Content-Type': 'application/json' },
      });
    }
    const res = await handler(req);
    const headers = new Headers(res.headers);
    for (const k of ['Access-Control-Allow-Origin', 'Access-Control-Allow-Headers', 'Access-Control-Allow-Methods', 'Vary']) headers.delete(k);
    for (const [k, v] of Object.entries(corsHeaders(allowed ? origin : null))) headers.set(k, v);
    return new Response(res.body, { status: res.status, statusText: res.statusText, headers });
  };
}

/**
 * Per-user rate limit backed by public.knoxia_ai_rate_check (migration 202611200001).
 * `db` must be the client created with the caller's Authorization header so auth.uid() is the caller.
 * Returns null when allowed, or a Response to return immediately. Fails closed if the limiter is unavailable.
 */
export async function rateLimit(
  // deno-lint-ignore no-explicit-any
  db: any,
  fn: string,
  json: (body: unknown, status?: number) => Response,
): Promise<Response | null> {
  const limit = Math.max(1, Math.min(1000, Number(Deno.env.get('AI_RATE_LIMIT_PER_HOUR')) || 30));
  const { data, error } = await db.rpc('knoxia_ai_rate_check', { p_fn: fn, p_limit: limit, p_window_seconds: 3600 });
  if (error) {
    console.error('rate limiter', fn, error.message);
    return json({ error: 'Rate limiter unavailable. Apply the latest database migrations.' }, 503);
  }
  if (data !== true) return json({ error: 'Too many AI requests. Please try again later.' }, 429);
  return null;
}
