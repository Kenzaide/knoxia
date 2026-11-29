<div align="center">

<img src="public/logo.png" alt="KNOXIA logo" width="120" />

# KNOXIA

**Turn your study materials into reviewers, flashcards and quizzes, then study with friends.**

A React + Vite study platform backed by Supabase and Gemini.

[Features](#features) · [Quick start](#quick-start) · [Documentation](#documentation) · [Architecture](#architecture) · [Roadmap](#known-limitations--roadmap)

</div>

---

## What is KNOXIA?

KNOXIA is a study platform for students. You upload your own lecture notes, slides and handouts (PDF, DOCX, PPTX), and KNOXIA helps you turn them into things you can actually study from: reviewers, flashcards, quizzes and a chat companion that answers questions about your files.

Around that core sits a social and motivational layer. Share progress in a feed, add friends, join study rooms, play material-based challenges, earn XP and badges, and keep a planner and focus timer so studying becomes a habit.

> **Status:** active development. Some features are fully server-backed; others still store data in the browser. See [Known limitations](#known-limitations--roadmap) for the honest picture before using it with real users.

## Features

### Study tools

| Feature | What it does |
| --- | --- |
| **Materials library** | Upload, preview, download and delete PDF, DOCX and PPTX files. Text is extracted in the browser (pdf.js, mammoth, JSZip). Stored in Supabase Storage. |
| **Reviewers** | Generate a reviewer from a material in four formats: *Quick summary*, *Detailed reviewer*, *Exam cram* and *Topic-by-topic*. Save, edit, reopen and print. Generation is rule-based and only reuses sentences from your material, so it does not invent facts. |
| **AI flashcards** | Gemini-generated decks from a material, with a study mode, self-rating and saved mastery progress. |
| **AI quizzes** | Generate multiple-choice, true/false and identification questions at easy, medium or hard difficulty, from a material or pasted notes. Preview, save, take, review explanations and **retake only missed questions**. Grading is deterministic against the saved answer key. |
| **Knowl, the study companion** | A chat assistant powered by Gemini. Pick a material and ask questions about it; Knowl says so when something is not covered rather than inventing facts. Conversations persist and can be reopened or deleted. |
| **Study planner and calendar** | Create, complete, edit and delete tasks; see them on the dashboard and calendar. |
| **Focus timer** | A global focus session you can pause, resume and finish; time feeds into your progress stats. |

### Community

| Feature | What it does |
| --- | --- |
| **Feed** | Post short updates, react (like, insightful, celebrate, motivated) and comment. |
| **Friends** | Send, accept and manage friend requests. |
| **Study rooms** | Live rooms with members, messages and shared group activities. |
| **Challenges** | Generate a quiz challenge from a material, invite friends and compare results. |
| **Leaderboards** | Rankings backed by real data. |
| **Profiles** | Public profiles at `/profile/:username` with stats and badges. |
| **Notifications** | In-app notifications for social and challenge activity. |

### Motivation and insight

- **XP and levels**: earned from quiz attempts, flashcard sessions, completed reviewers, group activities and posts.
- **Achievements and badges**: milestones across study habits, quizzes, library, community and levels (for example a 7-day streak).
- **Progress and analytics**: streaks, activity history and score trends.

### Platform

- **Authentication**: Supabase Auth with email and one-time code.
- **Admin area**: dashboard, user management, content moderation, activity logs and platform analytics, gated by `public.admin_roles` and enforced with Row Level Security.
- **Themes**: light, dark and system, with responsive layouts for desktop and mobile.
- **Server-side safeguards**: CORS allowlist and per-user, per-function AI rate limiting shared across all Edge Functions.

## Quick start

**Prerequisites:** Node.js 20 or newer, and a Supabase project (use a development project first).

```bash
git clone https://github.com/Kenzaide/knoxia.git
cd knoxia
npm install
cp .env.example .env.local   # fill in your Supabase URL and publishable key
npm run dev                  # http://localhost:5173
```

Before the app is fully usable you also need to [set up the Supabase backend](#backend-setup-supabase).

### Scripts

| Command | Description |
| --- | --- |
| `npm run dev` | Start the Vite dev server |
| `npm test` | Run unit tests (Node's built-in test runner) |
| `npm run build` | Production build into `dist/` |
| `npm run preview` | Serve the production build locally |
| `npm run check` | Tests + build (what CI runs) |

`node_modules/`, `dist/` and `.env*` are git-ignored. Never commit them.

## Configuration

### Frontend (`.env.local`)

| Variable | Purpose |
| --- | --- |
| `VITE_SUPABASE_URL` | Your Supabase project URL |
| `VITE_SUPABASE_PUBLISHABLE_KEY` | Publishable (anon) key. **Never** put a service-role key in any `VITE_` variable |
| `VITE_ALLOW_DEMO_LOGIN` | Legacy browser-only demo sign-in. Leave `false` (default); never enable in production |

### Edge Function secrets (Supabase)

| Secret | Purpose |
| --- | --- |
| `GEMINI_API_KEY` | Gemini API key used for AI generation |
| `GEMINI_MODEL` | Optional model override. Takes priority over each function's default |
| `ALLOWED_ORIGINS` | Comma-separated site origins allowed to call the functions. Unset means local dev only |
| `AI_RATE_LIMIT_PER_HOUR` | Optional per-user, per-function limit (default `30`) |

Supabase injects `SUPABASE_URL`, `SUPABASE_ANON_KEY` and `SUPABASE_SERVICE_ROLE_KEY` into Edge Functions automatically. The service-role key must only ever be used server-side.

## Backend setup (Supabase)

1. **Use a development project first** and back it up before applying changes.
2. **Apply migrations** in `supabase/migrations/` in filename order (SQL editor or CLI). Apply `202611200001_ai_rate_limit.sql` *before* deploying the updated Edge Functions, or they return `503`. `202611290001_leaderboard_privacy.sql` adds the "Appear on leaderboards" opt-out; until it is applied, that toggle in Settings > Privacy stays disabled and says so.
3. **Deploy the Edge Functions** from `supabase/functions/` and set the secrets above.
4. **Set up auth.** Sign-in is Supabase Auth (email + one-time code).
5. **Grant admin access** by having a trusted operator insert a row into `public.admin_roles`. The UI reads it, but Row Level Security is the real authorization.

### Edge Functions

| Function | Used by |
| --- | --- |
| `generate-flashcards` | AI flashcard decks |
| `generate-quiz` | AI quiz generator |
| `generate-challenge` | Material-based quiz challenges |
| `study-companion` | Knowl chat |
| `_shared/guard.ts` | Shared CORS allowlist and rate limiter (not a deployable function) |

## Architecture

```
┌────────────────────────┐        ┌──────────────────────────────┐
│  React 18 + Vite SPA   │──────▶ │ Supabase                     │
│  react-router-dom      │  RLS   │  • Auth (email + OTP)        │
│  in-browser file       │        │  • Postgres + Row Level Sec. │
│  extraction            │        │  • Storage (materials)       │
└───────────┬────────────┘        │  • Realtime (rooms, social)  │
            │ invoke()            └──────────────▲───────────────┘
            ▼                                    │
┌────────────────────────┐                       │
│ Edge Functions (Deno)  │───────────────────────┘
│ guard.ts: CORS + limit │
└───────────┬────────────┘
            ▼
      Gemini API
```

- **Frontend:** React 18, React Router 7, Vite 6, `lucide-react` icons. Vendor code is split into separate chunks, and pdf.js is lazy-loaded on first preview.
- **File handling:** PDF via `pdfjs-dist`, DOCX via `mammoth`, PPTX via `jszip`. Extracted text is sent to the Edge Functions (the companion caps source text at 28,000 characters).
- **Backend:** Supabase Postgres with Row Level Security on user-owned tables. AI calls go through authenticated Edge Functions, so secrets never reach the browser.
- **Logic separation:** business rules live in pure `*Calc.js` modules (XP, achievements, progress, feed, friends, rooms, profile) that are unit tested; `*Store.js` files hold storage hooks; `*.jsx` files are the screens.

### Project structure

```
knoxia/
├── src/
│   ├── App.jsx              # routes, layout, sidebar
│   ├── *.jsx                # screens (materials, reviewers, flashcards, quizzes, feed, rooms, ...)
│   ├── *Calc.js             # pure, tested logic (xp, achievements, progress, ...)
│   ├── *Store.js            # storage hooks
│   └── lib/                 # Supabase client and API helpers
├── supabase/
│   ├── migrations/          # SQL schema, RLS policies, buckets
│   └── functions/           # Edge Functions + shared guard
├── test/                    # unit tests (*.test.mjs)
├── docs/                    # deployment guides and QA checklist
├── public/                  # icons, logo, Knowl mascot images
└── .github/workflows/       # CI (npm run check on pull requests)
```

## Documentation

| Document | Contents |
| --- | --- |
| [`supabase/README.md`](supabase/README.md) | Safe migration steps and integration notes for the Supabase foundation |
| [`docs/ai-quiz-deployment.md`](docs/ai-quiz-deployment.md) | Deploying the AI quiz generator, manual acceptance tests and limits |
| [`docs/ai-study-companion-deployment.md`](docs/ai-study-companion-deployment.md) | Deploying Knowl, acceptance checks and notes |
| [`docs/patch-50-qa.md`](docs/patch-50-qa.md) | Release acceptance checklist across every area of the app |

## Testing

```bash
npm test         # unit tests
npm run check    # tests + production build
```

Tests cover the calculation modules (XP, achievements, activities, progress, feed, friends, rooms, profile), session handling and the Edge Function guard. CI (`.github/workflows/patch52-check.yml`) runs `npm ci && npm run check` on Node 22 for every pull request to `main`.

For manual verification, follow the checklist in [`docs/patch-50-qa.md`](docs/patch-50-qa.md) using two separate test accounts.

## Security notes

- Authorization is enforced by **Row Level Security**, not the UI. Browser storage is not a trust boundary.
- Only the publishable key belongs in the frontend. Gemini keys and the service-role key stay in Edge Function secrets.
- Edge Functions only accept requests from `ALLOWED_ORIGINS` and apply per-user rate limits.
- Quiz answer keys must not be exposed to test-takers in any future shared-quiz feature.
- Use dedicated test accounts and non-sensitive materials when testing.

## Known limitations / roadmap

- Several features (feed, friends, rooms, planner and parts of the admin UI) still keep some data in the browser (`localStorage` / IndexedDB) and are not yet fully multi-user.
- Row-level policies need testing with two real accounts before any public launch.
- Reviewer generation is rule-based, not AI-powered. A reviewer Edge Function would be a natural next step.
- Identification-question grading uses normalized exact matching, so synonyms are not accepted automatically.
- Knowl responses are plain text (not rendered Markdown), not streamed, and include no citations or page numbers.
- Two pairs of migration files share a version prefix (`…180002`, `…180003`, `…180004`). They are not renamed because that would desync a database that already applied them. If you use `supabase db push`, rename the duplicates and run `supabase migration repair`.
- There are no browser or end-to-end tests yet.

## Contributing

1. Create a branch from `main`.
2. Make your change and run `npm run check`.
3. Open a pull request. CI must pass before merging.

Please do not commit `.env*` files, secrets or `node_modules/`.
