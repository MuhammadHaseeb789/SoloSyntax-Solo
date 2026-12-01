# Delivery Plan: Problem #5, OBE & FYP Milestone Verification Hub

## 0. Goal & judging lens
The judges check three things on Day 1: that the **commits exist in order** (`[Day1-P1]` → `[Day1-P2]` → `[Day1-P3]`), that a **live `/architecture` view** is present, and that a **working responsive UI with frontend middlewares** is deployed. On Day 2 they check **live database operations on free tiers** with **application- and architecture-level security**. Every decision below serves one of those checks.

---

## 1. Day 1 timeline (submission window 1:40 to 2:00 PM)

| Time | Task | Output |
|---|---|---|
| Now → +10 min | `npm install`, `npm run dev`, click through all three demo roles | App runs locally |
| +10 min | Fill in team name / format in `README.md` and `docs/SUBMISSION.md` | |
| +15 min | Create public GitHub repo **`<TeamName>-<Solo|Duo>`**, `git init`, commit **P1** | `[Day1-P1]` |
| +20 min | Commit **P2** | `[Day1-P2]` |
| +25 min | Import the repo into **Vercel**, deploy, open `/architecture` on the live URL | Live staging link |
| +35 min | Commit **P3**, push, confirm the Vercel redeploy is green | `[Day1-P3]` |
| +45 min | `npm run check:all`, `npm run test:e2e`, plus the e2e suite against the live URL | All green |
| +55 min | Screenshot `/architecture` (full page) → PNG/PDF | Architecture proof |
| 1:40 PM | Final `git push origin main` | |
| ≤ 2:00 PM | Attach the 3 proofs, paste the template, **Turn In**, call the Floor Marshal → trustme lock | Done |

> **Duo teams:** both members must push from their own GitHub accounts. For example, member A makes P1 + P2 and member B makes P3. Each sets `git config user.email` to the email on their GitHub account.

---

## 2. Phase breakdown

### P1: Problem & Scope (`README.md`)
- Problem statement, in-scope and out-of-scope
- 3 roles with "can / cannot" tables
- Workflows: milestone state machine, student, supervisor and coordinator flows
- 15 numbered business rules, each with **where it is enforced**

### P2: Architecture, Security & Freemium Stack
- `ARCHITECTURE.md` plus the in-app `/architecture` page, both generated from `src/lib/architecture.ts`
- 17 API endpoints with roles and guards; an automated test keeps the page in sync with the code
- Security boundaries: `.env` isolation, auth guards (client + server), RLS policies, validation, headers, audit hash chain
- Freemium stack: Vercel (Hobby) + Vercel Functions + Supabase (DB, Auth, Storage), with Netlify/Cloudflare as fallbacks

### P3: UI, frontend & middlewares
| Requirement | Implementation |
|---|---|
| Bento grid dashboard | Coordinator and Supervisor: compliance %, pending, overdue, sign-offs, CLO snapshot, pipeline, deadlines, activity. Student: project hero + stepper |
| Stepper / timeline | `MilestoneStepper`: horizontal on desktop, vertical on mobile, compact in Kanban cards |
| Document-centric verification | Review workspace: PDF/preview pane, feedback thread, rubric scoring, decision panel, sign-off dialog with receipt |
| Data visualisation | CLO bars vs target, PLO radar, CLO→PLO heatmap, progress bars, stacked pipeline bar |
| Kanban | Not Started → In Progress → Submitted → Under Review → Verified, drag & drop plus a touch button; illegal moves rejected (409) |
| Collapsible sidebar | Desktop collapse to icons (remembered), mobile drawer |
| Theme | Navy / white / light grey; green = verified, amber = pending, red = rejected (always with icon + label) |
| Loading / empty / error | Skeletons, `EmptyState`, `ErrorState` with retry + request ID; built-in **state simulator** to demo each |
| Client-side validation | zod + react-hook-form on login, submission (file type/size), review comments, rubric completeness, sign-off |
| Interceptors | Bearer token, expired-session block, `X-Request-Id`, `Idempotency-Key`, GET retry with backoff, 401 → logout, 403 → toast, error normalisation, timeout |
| Route guards | `RequireAuth`, `RequireRole`, `RedirectIfAuthed` (open-redirect safe), `<Can>` |

---

## 3. Day 2 backend plan (after unlock)

1. **Supabase project** (free): create tables from ARCHITECTURE.md §5, enable RLS, add policies and the append-only trigger, and create a private bucket `evidence`.
2. **Seed:** insert profiles (Auth users), projects, milestones, rubrics, CLOs and the CLO-PLO map.
3. **Vercel Functions** in `/api/*.ts`:
   - `_lib/auth.ts`: verify the JWT with `supabase.auth.getUser(token)` and load the role from `profiles`
   - `_lib/http.ts`: JSON error contract, request ID, zod parsing, per-IP rate limiting on login
   - One file per route in the endpoint table, **importing `src/lib/domain/rules.ts`**, so the rules run identically on both sides
   - Sign-off: run inside one Postgres function (`rpc('sign_off', …)`) so the ledger insert and state change are atomic
   - `/api/health` + a `vercel.json` cron (daily) to keep Supabase awake
4. Set Vercel env vars: `VITE_API_MODE=http`, the `VITE_SUPABASE_*` pair, and server-only `SUPABASE_SERVICE_ROLE_KEY` / `SIGNOFF_HMAC_SECRET`.
5. Switch the frontend with the single env var `VITE_API_MODE=http`. No UI code changes are needed.
6. Re-run the e2e suite against the live URL (`E2E_BASE_URL=…`). The same tests prove that the real backend enforces the rules.

---

## 4. Best practices applied

**Design / UX**
- An enterprise dashboard look: neutral surfaces, one brand colour (navy), status colours reserved for status only and never used alone (always icon + text).
- Tabular numerals for figures, a recessive grid on charts, a single y-axis, direct titles.
- Mobile-first layouts: bento collapses to 2 columns, Kanban becomes horizontal snap-scroll, tables scroll inside their cards and the page never scrolls sideways (tested).
- Accessible: semantic landmarks, labelled inputs, `role="alert"` on errors, radiogroups for rubric levels, focus rings, `prefers-reduced-motion` respected.

**Security**
- The server is the source of truth. Client checks exist for UX; every rule is re-enforced by the API and RLS.
- Out-of-scope ids return 404 (no existence leaks); generic login errors; open-redirect protection.
- No secrets in the repo (scanner + CI); only public `VITE_*` values reach the browser.
- Strict CSP and security headers at the edge; private storage with short-lived signed URLs.
- An append-only, hash-chained audit trail.

**Performance (fast on free tiers)**
- A static SPA on the CDN: no server render and no cold start for pages.
- Per-route code splitting; chart code is a separate chunk loaded only on chart pages; the mock API is its own chunk.
- Immutable caching for hashed assets; self-hosted fonts.
- TanStack Query cache (30 s stale time) avoids refetch storms; retries are centralised in the interceptor.

**Code quality**
- TypeScript strict mode; one shared domain module for rules; typed endpoint map.
- Tests at every level (see `docs/TESTING.md`); CI on every push.

---

## 5. Risks & mitigations

| Risk | Mitigation |
|---|---|
| Vercel build fails on the event Wi-Fi | Netlify (`netlify.toml`) and Cloudflare Pages (`_redirects`) configs are ready. Option B is a 60–90 s screen recording |
| `.env` accidentally committed | `.gitignore`, `check:secrets` runs inside the commit helper, CI |
| Supabase free project pauses | Daily cron to `/api/health` |
| Judges try to break the guards | e2e tests cover 403, redirect, open redirect, validation and illegal Kanban moves |
| Commits made after 2:00 PM | Final push by 1:55 PM; no commits after; organisers record the hash |
