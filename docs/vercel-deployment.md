# Deploying KNOXIA on Vercel + Supabase

Vercel only hosts the React app. Auth, uploads, the database and **all AI features** run on Supabase,
so a Vercel deploy needs four things configured outside the code.

## 1. Vercel environment variables (Project → Settings → Environment Variables)

| Name | Value |
| --- | --- |
| `VITE_SUPABASE_URL` | `https://YOUR-PROJECT-REF.supabase.co` |
| `VITE_SUPABASE_PUBLISHABLE_KEY` | your Supabase publishable (anon) key |

Enable them for **Production and Preview**, then **redeploy** (Deployments → ⋯ → Redeploy). Vite bakes
`VITE_*` values in at build time, so they have no effect until a new build. If they are missing the app has no
Supabase client and uploads, sign-in and AI all fail ("Supabase is not configured").
Never add a service-role key or `GEMINI_API_KEY` to Vercel.

## 2. Supabase Edge Function secrets (Dashboard → Edge Functions → Secrets)

| Secret | Value |
| --- | --- |
| `GEMINI_API_KEY` | your Gemini key |
| `ALLOWED_ORIGINS` | `https://YOUR-APP.vercel.app` (plus your custom domain, comma-separated) |
| `GEMINI_MODEL` | optional, e.g. `gemini-2.5-flash` |

`ALLOWED_ORIGINS` is the most common cause of "AI works locally but not on Vercel": without it the functions
accept only `localhost`. To also allow Vercel preview deployments use a pattern, e.g.
`https://YOUR-APP.vercel.app,https://YOUR-APP-*.vercel.app` (`*` matches one hostname label).

## 3. Deploy the Edge Functions

Each folder in `supabase/functions` is one function and must be deployed (they all import `_shared/guard.ts`):
`generate-quiz`, `generate-flashcards`, `generate-challenge`, `study-companion`, **`generate-reviewer`** (new).

```bash
npx supabase login
npx supabase link --project-ref YOUR-PROJECT-REF
npx supabase functions deploy generate-reviewer
npx supabase functions deploy generate-quiz generate-flashcards generate-challenge study-companion
```

Redeploy all of them after changing `_shared/guard.ts`.

## 4. Supabase project settings

- **SQL:** all files in `supabase/migrations` applied, including `202611200001_ai_rate_limit.sql` (without it AI calls return 503) and the foundation migration that creates the private `learning-materials` bucket and its policies (without it uploads fail).
- **Authentication → URL Configuration:** set **Site URL** to your Vercel URL and add it (and `https://YOUR-APP-*.vercel.app` if you use previews) to **Redirect URLs**, so confirmation and password-reset emails link to the live site.

## Quick diagnosis

Open the browser DevTools → Network tab and retry the failing action.

| You see | Cause |
| --- | --- |
| Message "Supabase is not configured" | Step 1 missing or not redeployed |
| Request to `…/functions/v1/…` shows CORS error / "Could not reach the AI service" | Step 2 `ALLOWED_ORIGINS`, or function not deployed (step 3) |
| 401 "Please sign in" / "Session expired" | Signed out; sign in again |
| 503 "Rate limiter unavailable" | Missing migration `202611200001` |
| 503 "…secrets are missing" | `GEMINI_API_KEY` secret not set |
| 502 "Gemini failed (4xx)" | Wrong key or `GEMINI_MODEL`; check the function logs |
| Upload error mentioning bucket / row-level security | Foundation migration or storage policies not applied |
