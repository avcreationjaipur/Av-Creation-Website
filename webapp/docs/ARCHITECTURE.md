# Architecture
```
Browser (Next.js App Router, React, Tailwind/shadcn, PWA)
   │  fetch (JSON, httpOnly session cookie)
Next.js Route Handlers  /api/*   ← zod validation → requirePermission(role) → business logic
   │                                   src/lib/core (pure TS: codes, barcode, stock, serial, MRP)
Prisma ORM ──► MySQL (Hostinger, 127.0.0.1:3306)
```
- **Business logic** lives only in `src/lib/core` (pure functions, no DB/DOM) so UI, API, tests and future AI use one copy.
- **Auth**: login id = mobile number, bcrypt hash in DB, HS256 JWT in httpOnly+Secure+SameSite cookie (12 h). Roles OWNER/ADMIN/STAFF/VIEWER → permission map in `src/lib/auth/roles.ts`. Middleware is only a cheap gate; every API re-checks.
- **Audit log** for login success/fail, record create, stock moves.
- **Before production**: password-change for staff accounts, CSRF origin check for mutating routes, password-change screen, backup schedule (Neon point-in-time restore).
- **Files** (image/document upload): bytes go to object storage (S3-compatible / Supabase Storage); `Upload` table keeps metadata. Not implemented yet.
- Old Google Sheet sync (`Code.gs`) is replaced by the DB; the old app keeps working until cut-over.
