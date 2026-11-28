# Patch 50 — Release acceptance checklist

Run `npm ci`, `npm test`, `npm run build`, and `npm run preview` from a clean checkout. Record the commit, browser, date, and pass/fail evidence. Do not mark untested cases as passed.

| Area | Acceptance test |
|---|---|
| Authentication | Register, verify email, log in, refresh, log out, reset password; private routes reject signed-out users. |
| Materials | Upload readable PDF/DOCX/PPTX, open, download and delete; invalid files show a useful error. |
| Reviewers | Generate, scroll preview, save, edit, reopen, print and delete. |
| Flashcards | Generate, study, rate, reload and verify progress. |
| Quizzes | Generate, submit, inspect explanations and retake incorrect answers. |
| Companion | Start chat, select material, send, reopen and delete with themed confirmation. |
| Focus | Start, navigate, pause, refresh, resume and finish; compare elapsed time to dashboard and progress; check midnight and two tabs. |
| Account isolation | Switch between two test accounts; verify private data and timer state do not leak. |
| Social | Send and accept friend request, join room, generate material-based challenge and inspect results. |
| Planner | Create, complete, edit and delete a task; verify dashboard and calendar. |
| UI | Test desktop and mobile widths, light/dark/system themes, loading skeletons, keyboard navigation and back buttons. |
| Failure recovery | Test offline, expired session, AI quota errors and invalid routes; no blank screen or silent failure. |
| Admin | Verify real roles and data; non-admin cannot access admin operations. |

Use dedicated test accounts and non-sensitive materials. Never commit environment secrets. Live Supabase and Gemini checks require configured test credentials. Browser-side isolation is not a substitute for server-side authorization checks. Release only after critical cases pass and outstanding issues are documented.
