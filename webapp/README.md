# AV Creation – Web App (Next.js) · DEV SCAFFOLD

Conversion of the **Barcode & Item Code tool** (old single-file HTML app) to Next.js + TypeScript + MySQL (Prisma).
**The public website (`/index.html`) is not touched.** Branch: `dev/webapp-nextjs`. Staging only; production is untouched.

## Status (honest, 12 Dec 2026)
| Area | State |
|---|---|
| Core logic (coding, labels, bulk, QR) | **Done & verified**: 22 automated tests incl. 5000-input parity fuzz vs the original JS; `tsc --strict` OK |
| All old modules (Generate, Decode, Stock, Saved Codes, Item Master, Bulk Print, Label settings, Rate Chart + PIN, Sample Tests, Rate Checks, Settings) | **Built, deployed to staging, builds pass**. NOT yet checked by a person in a browser |
| New: login + roles (Owner/Admin/Staff/Viewer), Users & Roles, password change, role-based rate access, camera scan, item photos, Print/PDF reports, QR on labels (optional), PWA install, logo | Built, deployed to staging, not browser-tested |
| Staging | `evident-mediumseagreen-partridge-51.hostingersite.com` (auto-deploys from this branch) |
| Production (`avcreation.cloud`) | **Not deployed** – only after the owner's approval, see `docs/PRODUCTION-CHECKLIST.md` |
| Real printing on TVS LP 46 Dlite, phone camera / QR scan, mobile look | **Not tested yet** |
See `docs/TESTING-REPORT.md` for what was run and what was not.

## Run locally
```bash
cd webapp
cp .env.example .env        # fill DATABASE_URL (mysql://…), AUTH_SECRET, SEED_OWNER_PASSWORD
npm install
npx prisma migrate dev --name init   # creates tables (does not touch any other DB)
npm run db:seed                       # creates owner login + default items; never deletes
npm run typecheck && npm test
npm run dev
```
Parity tests against the original app: `ORIGINAL_HTML=/path/AV-Creation-Item-Code-System.html npm run test:original`
(without it, the parity fuzz test is skipped and only built-in cases run).

## Docs
`docs/ARCHITECTURE.md` · `docs/MODULES.md` · `docs/MIGRATION.md` · `docs/DEPLOY-HOSTINGER.md` · `docs/TEST-PLAN.md` · `docs/AI-READY.md` · `docs/TESTING-REPORT.md` · `docs/PRODUCTION-CHECKLIST.md`

## Known issue found in the original (kept for parity)
`code128Read` (self-test reader) treats a data pair "99" in Code-C as a switch code, so a round-trip read of codes containing that pair returns a shorter string. The **barcode encoding itself is unaffected** (identical output). Fix after sign-off.
