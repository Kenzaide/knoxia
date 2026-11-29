// Shared guards for KNOXIA Edge Functions: origin-restricted CORS and per-user AI rate limiting.
//
// Secrets / config (Supabase Dashboard -> Edge Functions -> Secrets):
//   ALLOWED_ORIGINS   comma-separated production origins, e.g. "https://knoxia.vercel.app,https://www.knoxia.example.com".
//                     A "*" matches one hostname label only, so "https://knoxia-*.vercel.app" allows Vercel preview
//                     deployments of this project without opening the function to every *.vercel.app site.
//                     Local dev origins (http://localhost:5173, http://127.0.0.1:5173) are always allowed.
//                     Calls are still authenticated (Bearer token) and rate limited; CORS only controls which browsers may call.
//   AI_RATE_LIMIT_PER_HOUR  optional integer, default 30 requests per user per function per hour.

const DEV_ORIGINS = ['http://localhost:5173', 'http://127.0.0.1:5173'];

function allowedOrigins(): string[] {
  const raw = Deno.env.get('ALLOWED_ORIGINS') || '';
  const configured = raw.split(',').map((s) => s.trim().replace(/\/$/, '')).filter(Boolean);
  return [...DEV_ORIGINS, ...configured];
}

/** Exact match, or a pattern with "*" standing for one hostname label (letters, digits, hyphens). */
export function originAllowed(origin: string | null): boolean {
  if (!origin) return false;
  return allowedOrigins().some((rule) => {
    if (!rule.includes('*')) return rule === origin;
    const re = new RegExp('^' + rule.split('*').map((part) => part.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('[a-z0-9-]+') + '$', 'i');
    return re.test(origin);
  });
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
    const allowed = originAllowed(origin);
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
