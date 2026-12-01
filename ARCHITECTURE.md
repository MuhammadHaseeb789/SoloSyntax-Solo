# Architecture: OBE & FYP Milestone Verification Hub

The live version of this document is the **`/architecture` page** inside the app, which is public with no login required. Both are generated from the same source, `src/lib/architecture.ts`. A unit test (`src/lib/architecture.test.ts`) fails the build if the frontend calls an endpoint that is not documented there.

---

## 1. System & request flow

```
┌──────────────────────────┐   HTTPS    ┌──────────────────────┐        ┌───────────────────────────────┐        ┌──────────────────────────┐
│ BROWSER (untrusted)      │ ─────────► │ VERCEL EDGE CDN      │ ─────► │ VERCEL FUNCTIONS /api (trusted)│ ─────► │ SUPABASE                 │
│ React 19 SPA             │            │ HSTS, CSP, XFO,      │        │ verify JWT → role from DB      │  SQL   │ Postgres + Row-Level Sec.│
│ Route guards             │ ◄───────── │ nosniff, 1y immutable│ ◄───── │ ownership + state machine      │ ◄───── │ Auth (JWT issuer)        │
│ zod validation           │   JSON     │ asset cache, SPA     │        │ rubric + CLO/PLO engine        │        │ Private Storage bucket   │
│ API interceptors         │            │ rewrites             │        │ SHA-256 hash-chain signer      │        │ append-only signoffs     │
└──────────────────────────┘            └──────────────────────┘        │ server-only secrets            │        └──────────────────────────┘
        ▲  VITE_* (public) env only                                     └───────────────────────────────┘
        └── Day 1: the same API contract is served by an in-browser mock (src/services/mock/server.ts)
```

**Frontend middleware pipeline** (`src/middleware/`):

```
form ─► zod schema ─► endpoint fn ─► [req interceptors] ─► transport ─► [error interceptors] ─► TanStack Query ─► UI state
         validation.ts               auth header            mock | http   retry GET (5xx/network)   loading / empty / error
                                     expired-session block                401 → clear session → /login
                                     X-Request-Id                         403 → toast
                                     Idempotency-Key (writes)             normalise → ApiError
```

---

## 2. API endpoints

The Day 1 mock serves these paths, and the Day 2 Vercel Functions serve the same paths under `/api`.

| Method | Path | Roles | Purpose | Guards & rules |
|---|---|---|---|---|
| POST | `/api/auth/login` | public | Sign in → short-lived JWT | Rate-limited, `.edu.pk` only, generic error |
| GET | `/api/auth/me` | all | Current profile + role | Role read from DB, never from client |
| GET | `/api/dashboard/summary` | all | KPIs, pipeline, deadlines, activity | Aggregates visible rows only |
| GET | `/api/projects` | all | Projects with derived stage | Coordinator all / Supervisor assigned / Student own |
| GET | `/api/projects/:id` | all | Project + milestone timeline | Out of scope → **404** |
| PATCH | `/api/projects/:id/stage` | supervisor | Kanban: Submitted → Under Review | Any other move → **409** |
| GET | `/api/submissions` | all | List (`status`, `projectId` filters) | Scoped |
| GET | `/api/submissions/:id` | all | Submission + comments + signed file URL | URL valid 60 s |
| POST | `/api/projects/:id/milestones/:key/submissions` | student | Submit / resubmit (new version) | Own group, sequential, file rules, late flag, revision limit |
| POST | `/api/submissions/:id/start-review` | supervisor | Claim review | Assigned supervisor |
| POST | `/api/submissions/:id/review` | supervisor | Revise / reject + comment | Comment ≥ 20, state machine |
| POST | `/api/submissions/:id/signoff` | supervisor | Approve + digital sign-off | Typed name, full rubric, **server-computed** score, hash chain |
| GET | `/api/signoffs` | coordinator, supervisor | Ledger | Supervisor: own groups |
| GET | `/api/signoffs/verify` | coordinator | Recompute the hash chain | Read-only |
| GET | `/api/rubrics/:key` | all | Rubric criteria, weights, CLO map | Weights sum = 100 |
| GET | `/api/obe/attainment` | coordinator, supervisor | CLO & PLO attainment | Threshold 50 / target 70 |
| GET | `/api/health` | public | Liveness + DB ping (daily Vercel Cron keeps the Supabase free tier awake) | No data |

Error contract: `{ "error": { "code": "VALIDATION_FAILED", "message": "…", "details": { "field": "msg" } } }` with status `401/403/404/409/422/5xx`, plus an `x-request-id` header.

---

## 3. Security boundaries

### 3.1 `.env` & secret isolation
- `.env`, `.env.*`, keys and service-account files are **git-ignored**. Only `.env.example` (placeholders) is committed.
- **Browser-visible** (`VITE_*`): `VITE_API_MODE`, `VITE_API_BASE_URL`, `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`. The anon key is public by design and is only safe because RLS is on.
- **Server-only** (Vercel → Project → Settings → Environment Variables): `SUPABASE_SERVICE_ROLE_KEY`, `SIGNOFF_HMAC_SECRET`. These are never prefixed `VITE_` and never imported in `src/`.
- `npm run check:secrets` scans tracked files for `.env` files, JWTs, Supabase/Stripe/AWS/GitHub keys and private keys. It runs in CI on every push.

### 3.2 Auth guards
| Layer | Guard |
|---|---|
| Router | `RequireAuth` → `/login?next=…`; `RequireRole` → `/403`; `RedirectIfAuthed` with **open-redirect protection** |
| Components | `<Can roles>` hides actions the role cannot perform |
| Interceptor | Blocks calls when the session is missing or expired (never hits the network), attaches `Bearer` token, 401 → logout |
| Session | Token in `sessionStorage` (dies with the tab), auto-logout timer at `expiresAt` |
| API (Day 2) | Verify the Supabase JWT on **every** request; load `role` from `profiles`; ownership checks (assigned supervisor / group member) |

### 3.3 Database access rules (Supabase, Day 2)
```sql
alter table projects enable row level security;
create policy "project scope" on projects for select using (
  exists (select 1 from profiles p where p.id = auth.uid() and p.role = 'coordinator')
  or supervisor_id = auth.uid()
  or exists (select 1 from project_members m where m.project_id = id and m.user_id = auth.uid())
);
-- submissions / milestones / review_comments: same predicate through project_id
-- signoffs: append-only
revoke update, delete on signoffs from authenticated, anon;
create trigger signoffs_no_update before update or delete on signoffs
  for each row execute function raise_immutable();
-- rubrics: weights must sum to 100 (check via trigger), write = coordinator only
-- storage: bucket 'evidence' is PRIVATE; reads only via 60-second signed URLs issued by /api
```

### 3.4 Input validation (defence in depth)
- The client uses zod schemas (`src/middleware/validation.ts`): email domain, password length, file type/size/name, notes length, comment length, rubric completeness and signer name.
- The server re-validates with the **same shared rules** (`src/lib/domain/`) and returns `422` with field details, which the forms map back onto inputs.
- Free text is sanitised (tags and control characters stripped); React escapes all output.
- Every write carries an `Idempotency-Key`, so double-clicks do not create duplicate submissions.

### 3.5 Transport & headers (`vercel.json`)
`Strict-Transport-Security`, `Content-Security-Policy` (`script-src 'self'`, `frame-ancestors 'none'`, `object-src 'none'`), `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `Referrer-Policy`, `Permissions-Policy`.

### 3.6 Audit integrity
`payloadHash = SHA-256(canonical JSON of {submission, version, file, rubric levels, score, supervisor, time})`
`hash = SHA-256(prevHash + ":" + payloadHash)`, with a genesis hash of 64 zeros.
The coordinator's **Verify chain integrity** button recomputes the whole chain. A unit test proves that tampering with any entry is detected.

---

## 4. Freemium cloud stack

| Layer | Service | Free tier | Why |
|---|---|---|---|
| Frontend hosting | **Vercel** | Hobby | CDN, preview deploys per push, headers, SPA rewrites |
| API | **Vercel Functions** (`/api`) | Hobby | Same repo and domain, shared TS rules, Cron for keep-alive |
| Database | **Supabase Postgres** | Free: 500 MB | RLS, SQL constraints, triggers |
| Auth | **Supabase Auth** | Free: 50k MAU | JWT, email/password |
| Files | **Supabase Storage** | Free: 1 GB, private bucket | Signed URLs |
| Alt. hosts | Netlify / Cloudflare Pages | Free | `netlify.toml`, `public/_redirects` included |
| CI | GitHub Actions | Free for public repos | Typecheck, tests, build, secret scan |

Free-tier caveats we planned for: Supabase pauses free projects after a week of inactivity, so a daily Vercel Cron pings `/api/health`. The Vercel Hobby plan is for non-commercial use, which fits a competition prototype.

**Performance:** routes are lazy-loaded and the chart library sits in its own chunk that only chart pages download. Vendor chunks (`react`, `radix`, `charts`) cache independently, hashed assets get `Cache-Control: immutable`, fonts are self-hosted (no third-party requests), and there is no SSR cold start for the UI.

---

## 5. Data model (Day 2)

| Table | Key columns | Access |
|---|---|---|
| `profiles` | id (= auth.uid), name, email, role, department | self; coordinator all |
| `projects` | id, code, title, program, batch, supervisor_id | project scope |
| `project_members` | project_id, user_id, roll_no | project scope |
| `milestones` | project_id, key, status, due_date, revisions, score | project scope; writes via API |
| `submissions` | id, project_id, milestone_key, version, file_path, notes, late, status | project scope; student insert own |
| `review_comments` | submission_id, author_id, text, created_at | project scope |
| `signoffs` | seq, submission_id, supervisor_id, score, rubric_levels, payload_hash, prev_hash, hash, signed_at | append-only |
| `rubrics`, `clos`, `clo_plo_map` | criteria, weights, mapping strength | read authenticated; write coordinator |

---

## 6. Source layout

```
src/
  lib/domain/        constants.ts (milestones, rubrics, CLOs, PLOs, RULES) · rules.ts (pure business rules, shared with /api)
  lib/architecture.ts  manifest rendered on /architecture
  middleware/        apiClient.ts · interceptors.ts · validation.ts · guards.tsx · session.ts · simulator.ts
  services/          api.ts (client + interceptors) · endpoints.ts (typed API) · mock/ (Day 1 server)
  pages/             one lazy chunk per route
  components/        ui/ (shadcn-style) · common/ (states, stepper, badges) · charts/ · layout/
tests/e2e/           Playwright (desktop + mobile)
scripts/             check-secrets.mjs · verify-day1.mjs
```
