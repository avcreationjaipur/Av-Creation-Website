# AV Creation – Web App (Next.js) · DEV SCAFFOLD

Conversion of the **Barcode & Item Code tool** (old single-file HTML app) to Next.js + TypeScript + PostgreSQL.
**The public website (`/index.html`) is not touched.** Branch: `dev/webapp-nextjs`. Nothing here is deployed.

## Status (honest)
| Area | State |
|---|---|
| Core coding logic (`src/lib/core`) – TS port, strict types | **Done & verified** (9 tests incl. 5000-input parity fuzz vs the original JS, `tsc --strict` OK) |
| Prisma schema, auth/RBAC, API routes, login/dashboard/generate pages | **Written, NOT compiled or run** (no `npm install` possible in the authoring session) |
| Tailwind theme (green / rose / white), PWA manifest | Basic; icons + service worker TODO |
| shadcn/ui | Not initialised – run `npx shadcn@latest init` |
| Remaining modules (decode, stock, bulk, records, labels, chart, items, tests, rate checks, settings) | **Not ported yet** – see `docs/MODULES.md`. Not shown in the UI as fake buttons. |
| Print / PDF labels, image upload | Not ported yet (label engine from the old app is the next task) |
| Staging deploy | **Not done** (needs your approval) |

## Run locally
```bash
cd webapp
cp .env.example .env        # fill DATABASE_URL, DIRECT_URL (Neon/Supabase), AUTH_SECRET, SEED_OWNER_PASSWORD
npm install
npx prisma migrate dev --name init   # creates tables (does not touch any other DB)
npm run db:seed                       # creates owner login + default items; never deletes
npm run typecheck && npm test
npm run dev
```
Parity tests against the original app: `ORIGINAL_HTML=/path/AV-Creation-Item-Code-System.html npm run test:original`
(without it, the parity fuzz test is skipped and only built-in cases run).

## Docs
`docs/ARCHITECTURE.md` · `docs/MODULES.md` · `docs/MIGRATION.md` · `docs/DEPLOY-HOSTINGER.md` · `docs/TEST-PLAN.md` · `docs/AI-READY.md`

## Known issue found in the original (kept for parity)
`code128Read` (self-test reader) treats a data pair "99" in Code-C as a switch code, so a round-trip read of codes containing that pair returns a shorter string. The **barcode encoding itself is unaffected** (identical output). Fix after sign-off.
