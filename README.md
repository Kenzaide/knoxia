# KNOXIA

A React + Vite study platform backed by Supabase: materials upload and preview (PDF, DOCX, PPTX), AI-generated reviewers, flashcards and quizzes, a study companion ("Knowl"), feed, friends, study rooms, challenges, leaderboards, achievements, planner and an admin area.

## Quick start

```bash
npm install
cp .env.example .env.local   # then fill in your Supabase URL and publishable key
npm run dev                  # http://localhost:5173
```

Other scripts: `npm test` (unit tests), `npm run build`, `npm run check` (tests + build), `npm run preview`.

Requires Node.js 20 or newer. `node_modules/`, `dist/` and `.env*` are git-ignored; never commit them.

## Configuration

| Variable | Where | Purpose |
| --- | --- | --- |
| `VITE_SUPABASE_URL` | `.env.local` | Your Supabase project URL |
| `VITE_SUPABASE_PUBLISHABLE_KEY` | `.env.local` | Publishable (anon) key. Never put a service-role key in any `VITE_` variable |
| `VITE_ALLOW_DEMO_LOGIN` | `.env.local` | Legacy browser-only demo sign-in. Leave `false` (default) |
| `GEMINI_API_KEY`, `GEMINI_MODEL` | Supabase Edge Function secrets | AI generation |
| `ALLOWED_ORIGINS` | Supabase Edge Function secrets | Comma-separated site origins allowed to call the functions. Unset = local dev only |
| `AI_RATE_LIMIT_PER_HOUR` | Supabase Edge Function secrets | Optional per-user, per-function limit (default 30) |

## Backend (Supabase)

1. Use a development project first and back it up before applying changes.
2. Apply `supabase/migrations/*` in filename order (SQL editor or CLI). `202611200001_ai_rate_limit.sql` must be applied before deploying the updated Edge Functions, or they return 503.
3. Deploy the functions in `supabase/functions/` and set the secrets above. `supabase/functions/_shared/guard.ts` holds the shared CORS allowlist and rate limiter.
4. Sign-in is Supabase Auth (email + one-time code). Admin access is granted by a trusted operator inserting a row into `public.admin_roles`; the UI reads it, but Row Level Security is the real authorization.

See `supabase/README.md` and `docs/` for deployment notes.

## Known limitations

- Several features (feed, friends, rooms, planner, parts of the admin UI) still keep data in the browser (`localStorage` / IndexedDB) and are not yet multi-user. Browser storage is not a trust boundary.
- Row-level policies need testing with two real accounts before any public launch.
- Two migration files share a version prefix (`…180002`, `…180003`, `…180004`). They are not renamed here because that would desync a database that already applied them; if you use `supabase db push`, rename the duplicates and run `supabase migration repair`.
- There are no browser/E2E tests yet; `npm test` covers the calculation modules, routing helpers and the Edge Function guard.
