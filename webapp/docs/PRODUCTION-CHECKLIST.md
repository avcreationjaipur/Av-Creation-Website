# Before production (avcreation.cloud) – checklist and rollback

Nothing here has been done on production. Production is deployed ONLY after the owner says so.

## Must do first
1. **Owner tests staging** (login, Generate, Decode, Stock, Bulk Print, Labels + a real TVS LP 46 Dlite test print, Rate Chart/PIN, Users & Roles, photos, phone camera scan, install as app). Every problem fixed.
2. **Change passwords**: the Owner password and the PIN (default 1234) must be changed; never reuse the staging ones.
3. **Next.js security update**: staging runs Next.js 15.5.29 (the latest 15.5 patch at the November 2026 release). Next.js has announced another scheduled security release for **15 December 2026** (8 high, 1 medium, 1 low; the patch is expected on the 16.5.x line). The app does not use Cache Components or Edge routes, but upgrade to the patched version (re-run the tests and the staging build first) before going live. Hostinger's build also prints "3 high severity vulnerabilities" from `npm install`; the source could not be listed from the build environment, so run `npm audit` on a machine with network access and fix before production.
4. **Login lockout** is 15 seconds after 5 wrong tries (owner's choice for staging); use 1 to 2 minutes in production.
5. **Production database**: a separate MySQL database, with its own env vars (DATABASE_URL, AUTH_SECRET, SEED_OWNER_*). Tables are created automatically at first start; nothing is reset or deleted.

6. **New in Rounds A–D** (all additive, nothing existing is altered): tables `Location`, `CustomRole`; columns on `User` (email, customRole), `AuditLog` (ip, device), `Item`/`Design`/`ItemRecord`/`StockMove` (see bootstrap). They are created automatically on first start. Older Activity Log entries have no IP/device.
7. **Backup before go-live**: Settings → Data & Backup → Download Backup (Owner) on staging for the test data, and a phpMyAdmin export of the production database before the first production start.
8. **Create the production roles/users** again (nothing is copied from staging): Owner login, any custom roles (Settings → Users & Roles), locations (Settings → Branch / Store).
9. **Final label test**: print one 50 x 25 mm label from the Label Designer on the TVS LP 46 Dlite and scan it with the shop's scanner before printing a batch.

## Go-live needs the owner's explicit "yes"
Production (avcreation.cloud) is not touched until the owner says so in writing in this chat. The old tool and the public website stay as they are until then.

## Rollback
- The old single-file HTML tool and the public website stay untouched until the owner decides.
- Hostinger keeps previous builds: redeploy the previous successful build (or point the branch deploy back to the last good commit) – takes about 2 minutes.
- Database changes are additive only (new tables / columns), so an older build still runs on the same database.
- Take a database export (Hostinger hPanel → Databases → phpMyAdmin → Export) before the first production start.

## Label size note
The shop prints on **50 × 25 mm** labels (TVS LP 46 Dlite). On this size: the link-in-barcode option does not fit (the app prints the plain barcode instead and warns), and the optional QR makes the barcode thinner (2 dots → 1 dot). Keep both OFF on 50 × 25 unless a test print scans well; use the app's 📷 Scan button on the phone instead.
