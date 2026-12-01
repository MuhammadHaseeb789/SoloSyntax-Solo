# Day 1 submission runbook (Windows / PowerShell)

## 1. First run (once)
```powershell
cd D:\Intratech
npm install
npm run dev                 # open http://localhost:5173 and try all 3 demo accounts
npm run check:all           # typecheck + unit tests + build + secret scan + checklist
npx playwright install chromium
npm run test:e2e            # desktop + mobile browser tests
```

## 2. GitHub repo + the three tagged commits
Create an **empty public** repo named `<TeamName>-<Solo|Duo>` on github.com, with no README or .gitignore.

```powershell
cd D:\Intratech
git init
git branch -M main
git config user.name  "Your Name"
git config user.email "the-email-on-your-github-account"
git remote add origin https://github.com/<your-username>/<TeamName>-<Solo|Duo>.git

node scripts/day1-commit.mjs P1     # [Day1-P1] README: problem, roles, workflows, rules
git push -u origin main
node scripts/day1-commit.mjs P2     # [Day1-P2] ARCHITECTURE.md + /architecture + security + stack
git push
node scripts/day1-commit.mjs P3     # [Day1-P3] UI, states, middlewares, tests
git push origin main
npm run verify:day1 -- --strict     # must print "All Day 1 requirement checks passed"
```
The helper runs the secret scan before each commit and stages only that phase's files. **Duo:** the second member clones the repo, sets their own `user.email`, and runs P3 from their account.

## 3. Deploy the live staging link (Vercel, free)
1. Go to vercel.com → **Add New → Project** → import the GitHub repo.
2. The framework is auto-detected as **Vite**; build `npm run build`, output `dist` (already set in `vercel.json`).
3. Environment variables: none needed for Day 1. Optionally add `VITE_API_MODE=mock`.
4. Click **Deploy**, then open `https://<project>.vercel.app/architecture` and `/login`.
5. Optional: `$env:E2E_BASE_URL="https://<project>.vercel.app"; npm run test:e2e` runs the suite against the live site.

*Fallback:* Netlify → "Import from Git" (uses `netlify.toml`) or Cloudflare Pages (build `npm run build`, output `dist`).

## 4. Architecture proof (PNG/PDF)
Open `/architecture` on the live URL and use Chrome DevTools (`Ctrl+Shift+P` → "Capture full size screenshot"), or use **Print → Save as PDF**.

## 5. Google Classroom: private comment template
```
Team Name: <Your Team Name>
Format: <Solo / Duo>
Member(s) & Roll No(s): <Name 1 - Roll No | Name 2 - Roll No>
Selected Problem #: Problem #5 - HEC / PEC OBE & FYP Milestone Verification Hub
GitHub Repo URL: https://github.com/<user>/<TeamName>-<Solo|Duo>
Live Staging URL or Demo Video Link: https://<project>.vercel.app
Freemium Stack Planned: React + Vite on Vercel (Hobby) + Vercel Functions (/api) + Supabase (Postgres with RLS, Auth, Storage)
```

## 6. After Turn In
- Call the Floor Marshal and lock the root folder with **trustme** using the Day 1 password.
- **No commits or file edits** until the Day 2 unlock. The organisers record the 2:00 PM commit hash.
