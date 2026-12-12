# Module map (old app → new app)
| Old page | New | Status |
|---|---|---|
| Sign-in + PIN lock | `/login`, `/api/pin`, top-bar lock chip | done (server-enforced PIN, auto-lock, optional hide-rates) |
| Dashboard | `/dashboard` | done |
| Generate | `/generate`, `/api/records` | done |
| Decode | `/decode`, `/api/decode` | done (+ photo, role-aware rate) |
| Stock | `/stock`, `/api/stock` | done (+ Print/PDF) |
| Bulk print | `/bulk`, `/api/bulk` | done |
| Saved codes | `/records` | done (+ thumbnails, Print/PDF) |
| Labels (print, TVS printer) | `/labels`, label engine | done (+ optional QR); real-printer test pending |
| BLACKSMITH rate chart (PIN) | `/rate-chart` | done |
| Items | `/items` | done |
| Tests / Rate checks | `/tests`, `/rate-checks` | done |
| Settings | `/settings` | shop name, PIN, hide-rates, auto-lock, who sees rates, my password (Google Sheet sync replaced by the DB) |
| New: users & roles | `/users`, `/api/users` | done (Owner only) |
| New: camera scan, photos, PWA | top bar, `/api/photos`, manifest | done, not phone-tested |
Purchase / Sales / Payment: do not exist in the old tool → later phase (as agreed).

## UI note
`src/app/legacy.css` is copied from the original tool, so colours, sidebar, cards, result panel and tables look the same.
Ported screens in this look: Login, Dashboard, Generate, Decode (live), Stock In/Out (+ undo, CSV export), top-bar quick scan.
Also ported: Saved Codes (search, filter, MRP edit, delete, CSV), Item Name Master (add / remove / restore defaults).
Print label is ported (Generate, Saved Codes incl. print selected, Decode) using the original label engine (parity-tested). Bulk Print is ported (range / single, clash + already-saved detection, optional stock in, MRP update; planning logic unit-tested). Label & Barcode Settings page is ported (sizes, lines, barcode, live preview, test print; auto-saves; Owner/Admin edit). Also ported: PIN lock (server-enforced, optional hide-rates, auto-lock), BLACKSMITH Rate Chart, Sample Test Cases, Rate Code Checks, Settings. Not ported yet: Rate chart, Tests pages, Settings & Sync.
Role note: item add/remove needs OWNER or ADMIN (new; the old tool let anyone). Deleting a code or item keeps stock log / saved codes, as in the old tool (no DB foreign keys).

## New UI rounds (Dec 2026) – status
Round 1: Dashboard, Generate, Bulk, Decode/Scan, Stock In/Out (+Reverse), Current Stock. Round 2: Saved Codes, Item Master, Category & Design. Round 3: Reports & Analytics (date range, KPIs, charts, CSV/PDF), Activity Log (filters, details panel, export), Users & Roles (KPIs, filters), Rate Chart (rate code reader), Sample Tests (KPIs, CSV).
**Not built (needs outside services or is a later phase):** SMS/WhatsApp/Email alerts, OTP/2FA, TallyPrime, branch/location-wise stock, drag-drop Label Designer canvas, Purchase/Sales/Payment, native .xlsx (CSV is used), IP/device columns in Activity Log (not captured).
**Not yet checked in a real browser:** all new screens (layout/mobile), real 50×25 label print, phone camera scan.

## Rounds A–D (mock-up rebuild)

Built (code written, type-checked by the Hostinger build; **not yet clicked through in a browser by me**):
- **Shell**: new sidebar order, Jaipur skyline, topbar search/scan pill, Owner menu.
- **Generate / Bulk / Decode / Stock / Current Stock**: mock-up layout, live camera scan (Code128 + QR), Location/Store per stock entry.
- **Category & Design**: code, status, description, image; design linked to category.
- **Item Master**: code-wise master, image/label/info tabs, min stock, unit, remark, duplicate, CSV import/export.
- **Label Designer**: drag/resize canvas, elements (text, barcode, QR, logo, image, shape, line, rectangle), templates saved in Settings, print history. Real 50x25 mm printing still to be test-printed by the user.
- **Activity Logs**: 6 KPIs, 6 tabs, IP + device captured for new entries (older entries show "not recorded"), details panel + user timeline, PDF / CSV exports.
- **Users & Roles**: custom roles with module-wise permissions, enforced on the server (`canS`); a custom role can never exceed its base role and never gets `user.manage`.
- **Settings**: tabs; Business profile, Branch/Store management, Data & Backup (JSON download, no passwords/PIN/photos), Numbering (info), Security.
- **Rate Chart**: KPIs, category summary, donut, item-wise rates from saved codes.
- **Tests**: code tests, real system health checks (`/api/health`), QR creation check, test log.
- **Reports**: tabs, Stock by Category donut, custom report export.

Deliberately NOT built (needs outside accounts or a new data model): OTP/2FA, WhatsApp/SMS/Email alerts, TallyPrime, auto/restore backup, logo upload, making/job-work rate entries, Sub Category, deleting users (users are locked instead so the audit trail stays).
