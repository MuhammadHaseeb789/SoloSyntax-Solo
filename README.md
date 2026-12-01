# OBE & FYP Milestone Verification Hub

> **IntraTech 3.0 · Web Design & Development**
> **Sector 3: University Education, EdTech & Research**
> **Selected Problem #5: HEC / PEC OBE & FYP Milestone Verification Hub**

| | |
|---|---|
| **Team** | `<SoloSyntax>` (repo: `<SoloSyntax>-<Solo>`) |
| **Format** | `<Solo>` |
| **Live staging** | `<https://solosyntax-solo.vercel.app/>` |
| **Architecture view** | `<https://solosyntax-solo.vercel.app/architecture>` (public, no login) |
| **Freemium stack** | React + Vite on **Vercel** (Hobby) · **Supabase** (Postgres + RLS, Auth, Storage) · Vercel Functions for `/api` |

---

## 1. Problem statement

Pakistani universities prepare for **HEC** (and NCEAC) and **PEC** accreditation visits by compiling evidence by hand. Coordinators spend weeks collecting FYP deliverables, supervisor feedback logs and CLO/PLO attainment sheets from emails, WhatsApp groups and Excel files. The evidence that results is incomplete, hard to verify and out of date by the time auditors arrive.

**Our solution** is an academic tracking portal that turns this work into a **live, verifiable system of record**:

- FYP milestone **submission and revision APIs** with version history
- **Server-side** rubric scoring and **CLO → PLO attainment** calculation
- **Digital supervisor sign-offs**, stored in a tamper-evident, hash-chained ledger
- **Role-guarded access** for FYP Coordinator, Supervisor and Student Group accounts

---

## 2. Scope

### In scope
| Area | Day 1 (frontend + middlewares) | Day 2 (backend) |
|---|---|---|
| Authentication | Login UI, zod validation, session handling, route guards | Supabase Auth, JWT verification in `/api` |
| FYP milestones | Stepper timeline, submission form with file validation, version history | `submissions` table, private Storage bucket, signed URLs |
| Reviews | Review queue, document viewer, rubric scoring, revise/reject | State machine enforced in API + DB constraints |
| Sign-off | Typed-name signature dialog, receipt with hash | SHA-256 hash chain, append-only `signoffs` table |
| OBE | CLO/PLO bar chart, radar, heatmap, CSV export | `/api/obe/attainment` from real rubric scores |
| Dashboards | Bento dashboards per role, Kanban board | Live aggregates |
| Architecture | Public `/architecture` page + `ARCHITECTURE.md` | Live endpoints |

### Out of scope (explicitly)
- Student enrolment and course registration (assumed to exist in the university's LMS/ERP)
- Plagiarism checking (the Turnitin report is uploaded as evidence, not computed)
- Email/SMS notifications (in-app activity feed only)
- Payment or any paid third-party API

---

## 3. User roles

| Role | Who | Can do | Cannot do |
|---|---|---|---|
| **FYP Coordinator** | Departmental FYP / OBE coordinator | See **all** cohort projects, Kanban board, compliance KPIs, CLO/PLO attainment, export the OBE CSV, view the sign-off ledger and **verify the hash chain**; (Day 2) configure deadlines, rubrics and CLO→PLO map | Submit deliverables; review or sign off on a supervisor's behalf |
| **Supervisor** | Faculty member assigned to groups | See **only assigned groups**, claim reviews, score rubrics, request revisions, reject, and **digitally sign off** milestones; view attainment and own ledger entries | See or act on other supervisors' groups; verify the full ledger |
| **Student Group** | One account per FYP group | See **own project only**, submit or resubmit milestone deliverables, track the timeline, read feedback | See other groups, attainment reports, the ledger, or any review actions |

Demo accounts (Day 1 mock mode, password `Demo@1234`):
`coordinator@lgu.edu.pk` · `supervisor@lgu.edu.pk` · `student@lgu.edu.pk` (also `supervisor2@…`, `supervisor3@…`, `student2@…`)

---

## 4. Workflows

### 4.1 Milestone lifecycle (per group)

```
Proposal (10%) → Design SRS/SDS (20%) → Implementation (30%) → Testing & Validation (15%) → Final Evaluation (25%)
```

Each milestone moves through this state machine (enforced in one shared module, `src/lib/domain/rules.ts`):

```
locked ──(previous milestone verified)──► open
open / revision_requested ──(student submits vN)──► submitted
submitted ──(supervisor claims review)──► under_review
under_review ──(request revision + comment)──► revision_requested   (max 3 per milestone)
under_review ──(reject + comment)──► rejected                        (coordinator intervention)
under_review ──(rubric scored + digital sign-off)──► verified        (next milestone unlocks)
```

### 4.2 Student group: submit a deliverable
1. Open **Submit Milestone**. Only the current unlocked milestone can be selected.
2. Attach a PDF, DOCX or ZIP of 10 MB or less, add notes (10–1000 characters) and tick the originality declaration.
3. Client-side validation runs instantly, then the API re-validates and stores the file as version *N*.
4. If the due date has passed, the submission is accepted but flagged **Late**.
5. Feedback and the score appear on the project timeline.

### 4.3 Supervisor: review and sign off
1. **Review Queue** lists the assigned groups' submissions (Needs review / Awaiting resubmission / Completed).
2. **Start review** claims the submission. The Kanban card moves Submitted → Under Review.
3. In the document-centric workspace, preview the file and score each rubric criterion (levels 1–4).
4. Decide:
   - **Request revision** or **Reject**: requires a comment of at least 20 characters.
   - **Approve & sign off**: requires all criteria scored, the supervisor's full name typed and the declaration ticked. The server recomputes the score and writes a **hash-chained ledger entry**.

### 4.4 Coordinator: accreditation evidence
1. The **Dashboard** shows compliance %, pending verifications, overdue groups, CLO snapshot, pipeline, deadlines and activity.
2. The **FYP Board** (Kanban) shows every group by stage. It can be filtered by supervisor and searched.
3. **OBE Attainment** shows CLO bars against the target, a PLO radar, a CLO→PLO heatmap, rubric mappings and the **CSV export** for the OBE file.
4. The **Sign-off Ledger** lets the coordinator **verify chain integrity** before an audit.

---

## 5. Business rules

| # | Rule | Enforced in |
|---|---|---|
| BR-1 | Milestones are strictly sequential; a milestone unlocks only when the previous one is **verified** | `canSubmitMilestone()` (client + API) |
| BR-2 | Only one pending submission per milestone; each resubmission is a new **version**, and old versions are kept | API |
| BR-3 | Accepted files: **PDF, DOCX, ZIP**, at most **10 MB**, non-empty, safe file name | zod (client) + API |
| BR-4 | Submissions after the due date are accepted but flagged **Late** | API (server clock) |
| BR-5 | A supervisor can request at most **3 revisions** per milestone; after that they must approve or reject | API |
| BR-6 | Revision and rejection comments must be at least **20 characters** (after HTML is stripped) | zod + API |
| BR-7 | Only the **assigned supervisor** can review or sign off; the coordinator cannot sign off on their behalf | API + RLS |
| BR-8 | Sign-off requires **every rubric criterion scored**, the **typed full name** matching the signer, and the declaration | zod + API |
| BR-9 | The rubric score is **computed on the server**: Σ (level ÷ 4 × weight). Rubric weights must total 100. Any client value is ignored | `computeRubricScore()` |
| BR-10 | **CLO attainment:** a student attains a CLO at ≥ **50%**; a CLO is attained when ≥ **70%** of assessed students attain it | `computeCloAttainment()` |
| BR-11 | **PLO attainment** = mapping-strength (1–3) weighted mean of contributing CLO attainments | `computePloAttainment()` |
| BR-12 | The Kanban stage is **derived** from milestone state. The only manual move is Submitted → Under Review; "Verified" is reachable only through sign-off | API (409 otherwise) |
| BR-13 | The sign-off ledger is **append-only**: `hash = SHA-256(prevHash : SHA-256(canonical payload))` | API + DB trigger |
| BR-14 | Data is scoped: Coordinator sees all; Supervisor sees assigned groups; Student sees own group. An out-of-scope id returns **404** | API + Supabase RLS |
| BR-15 | Sessions expire after 8 hours; the token lives in `sessionStorage` and auto-logout happens at expiry | interceptors + AuthProvider |

---

## 6. Tech stack & why

| Layer | Choice | Why |
|---|---|---|
| UI | React 19, TypeScript, Vite, Tailwind CSS v4, shadcn/ui-style components (Radix) | Fast builds, small code-split bundles, accessible primitives |
| Data fetching | TanStack Query | Caching plus built-in loading and error states |
| Forms & validation | react-hook-form + zod | The same schemas are reusable on the server |
| Charts | Recharts (bars, lazy-loaded) + custom SVG radar | The chart code is only downloaded on chart pages |
| Hosting | Vercel Hobby (free) | Global CDN, Git → preview deployments, `vercel.json` security headers |
| Backend (Day 2) | Vercel Functions `/api` + Supabase (Postgres, RLS, Auth, Storage) | All free tier, same domain (no CORS) |

---

## 7. Run locally

```bash
npm install
npm run dev            # http://localhost:5173  (mock API, no backend needed)
npm run check:all      # typecheck + unit tests + build + secret scan + Day 1 checklist
npm run test:e2e       # Playwright: desktop + mobile (run `npx playwright install chromium` once)
```

More documents: [`ARCHITECTURE.md`](./ARCHITECTURE.md) · [`docs/PLAN.md`](./docs/PLAN.md) · [`docs/TESTING.md`](./docs/TESTING.md) · [`docs/SUBMISSION.md`](./docs/SUBMISSION.md)
