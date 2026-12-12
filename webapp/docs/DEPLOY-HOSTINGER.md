# Staging on Hostinger (needs approval – NOT done)
- Target: free subdomain `evident-mediumseagreen-partridge-51.hostingersite.com` (empty). **Not** `avcreation.cloud`.
- Business plan = Node.js yes and MySQL yes → DB is the Hostinger MySQL on the same server (`DATABASE_URL`, host 127.0.0.1). Tables are created at server start (`src/instrumentation.ts`, additive only).
- Next.js is supported on Hostinger Node.js hosting; verify Node version ≥ 20.9 and `output: 'standalone'` build on first deploy.
- Env vars (set in hPanel / API, full replace): DATABASE_URL, DIRECT_URL, AUTH_SECRET.
- Deploy archive: exclude `node_modules`, `.next` (unless prebuilt), `.env*`. Or connect GitHub branch `dev/webapp-nextjs`.
- Order: create MySQL DB + env vars → push branch (auto-deploy; tables + first owner are created at start) → run TEST-PLAN → show you → only then plan production.
- Rollback: old app = untouched HTML (`/index.html` tool + repo tag). Production deploy only after your written OK.
