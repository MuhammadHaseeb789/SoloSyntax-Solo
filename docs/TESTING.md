# Testing strategy & requirement traceability

| Level | Tool | Command | What it proves |
|---|---|---|---|
| Static | TypeScript strict | `npm run typecheck` | No type errors across UI, middleware and domain |
| Unit | Vitest + Testing Library | `npm test` | Business rules, validation, interceptors, guards, mock API rules, architecture sync (40 tests) |
| E2E | Playwright (desktop 1440×900 + Pixel 7) | `npm run test:e2e` | Real browser flows, guards, states, responsiveness (21 tests × 2 viewports) |
| Security | `scripts/check-secrets.mjs` | `npm run check:secrets` | No `.env` files or keys/JWTs/private keys in tracked files |
| Compliance | `scripts/verify-day1.mjs` | `npm run verify:day1 -- --strict` | Every organiser Day 1 requirement + commit order |
| Live | Playwright against staging | `E2E_BASE_URL=https://… npm run test:e2e` | The deployed site passes the same suite |

Run everything: `npm run check:all && npm run test:e2e`

> First time on your PC: `npx playwright install chromium`

## Traceability matrix

| Organiser requirement | Automated check |
|---|---|
| **P1** problem, roles, workflows, business rules in README | `verify-day1` P1 block |
| **P2** ARCHITECTURE.md | `verify-day1` P2 block |
| **P2** visible `/architecture` page mapping endpoints, security boundaries, freemium stack | `architecture.spec.ts` (public access, endpoint table, 3 boundary cards, stack table, role filter) + `architecture.test.ts` (every called endpoint documented) |
| **P2** `.env` isolation | `check-secrets` + `verify-day1` ("Zero .env files tracked") |
| **P2** auth guards | `guards.test.tsx` (5) + `auth-guards.spec.ts` (redirect to login with `next`, 403 for wrong role, open-redirect blocked, role-specific nav) |
| **P2** database access rules | `server.test.ts`: student sees only own project, out-of-scope → 404, supervisor cannot touch another's group, role 403s |
| **P3** responsive desktop & mobile | Every e2e test runs on both viewports; `states-responsive.spec.ts` checks no horizontal overflow on 5 pages, sidebar vs drawer |
| **P3** loading / empty / error states | `states-responsive.spec.ts`: slow → skeleton, empty → EmptyState, 503 → ErrorState + recovery, offline → network error |
| **P3** client-side validation | `validation.test.ts` (7) + e2e: login without network calls, file type, required fields, review comment length, signer name |
| **P3** interceptors | `interceptors.test.ts` (7): token, request ID, idempotency key, expired session blocked, GET retry/backoff, no write retry, 401 → logout, 403 hook, network normalisation |
| **P3** route guards | `guards.test.tsx` + `auth-guards.spec.ts` |
| Problem #5: rubric & CLO attainment server-side | `rules.test.ts` (weights = 100, exact weighted score, CLO threshold/target, PLO weighted mean) + `server.test.ts` (server ignores client score) |
| Problem #5: verifiable sign-off logs | `server.test.ts` (valid chain after sign-off, **tampering detected**) + `workflow.spec.ts` (coordinator verifies chain) |
| Problem #5: submission & revision APIs | `server.test.ts` (sequential lock 409, version 2 created) + `workflow.spec.ts` (full student → supervisor → coordinator flow) |
| Duo: multi-role dashboards | `verify-day1` + e2e logins for all three roles |

## Manual demo script (60–90 s video, Option B)
1. `/architecture` without login: scroll through endpoints, security boundaries and the stack.
2. Log in as **Student**: dashboard stepper → Submit Milestone → click Submit empty (validation errors) → attach PDF → submit.
3. Log in as **Supervisor**: Review Queue → open → Start review → score the rubric → Approve & sign off → receipt with hash.
4. Log in as **Coordinator**: bento dashboard → Kanban → OBE radar/heatmap → Ledger → **Verify chain integrity**.
5. Simulate menu → Slow / Empty / Error to show the states. Resize to mobile (DevTools) to show the drawer and stacked layout.
6. Visit `/reviews` as Student to show the 403 guard.
