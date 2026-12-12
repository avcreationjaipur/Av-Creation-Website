# Module map (old app → new app)
| Old page | New | Status |
|---|---|---|
| Sign-in + PIN lock | `/login`, roles | scaffold (PIN lock → re-auth for rate chart: TODO) |
| Dashboard | `/dashboard`, `/api/dashboard` | basic counts |
| Generate | `/generate`, `/api/records` (+ `?next=` serial), `/api/stock` | scaffold: generate, auto/manual serial, MRP, separate "Add to stock", barcode |
| Decode | `/decode`, `/api/decode` | page written (untested build) |
| Stock | `/stock`, `/api/stock` | page written: list, search, In/Out |
| Bulk print (+MRP column) | – | TODO (needs label engine port) |
| Records | `/api/records` GET | API only, UI TODO |
| Labels (print/PDF, TVS printer) | – | TODO |
| BLACKSMITH rate chart (PIN) | – | TODO |
| Items | `/api/items` GET | create/edit TODO |
| Tests / Rate checks | `tests/` (node) | logic tests done; in-app page TODO |
| Settings (Sheet URL/SYNC_KEY) | `Setting` table | TODO (Sheet sync replaced by DB) |
Purchase / Sales / Payment: do not exist in the old tool → later phase (as agreed).

## UI note
`src/app/legacy.css` is copied from the original tool, so colours, sidebar, cards, result panel and tables look the same.
Ported screens in this look: Login, Dashboard, Generate, Decode (live), Stock In/Out (+ undo, CSV export), top-bar quick scan.
Also ported: Saved Codes (search, filter, MRP edit, delete, CSV), Item Name Master (add / remove / restore defaults).
Print label is ported (Generate, Saved Codes incl. print selected, Decode) using the original label engine (parity-tested). Bulk Print is ported (range / single, clash + already-saved detection, optional stock in, MRP update; planning logic unit-tested). Label & Barcode Settings page is ported (sizes, lines, barcode, live preview, test print; auto-saves; Owner/Admin edit). Also ported: PIN lock (server-enforced, optional hide-rates, auto-lock), BLACKSMITH Rate Chart, Sample Test Cases, Rate Code Checks, Settings. Not ported yet: Rate chart, Tests pages, Settings & Sync.
Role note: item add/remove needs OWNER or ADMIN (new; the old tool let anyone). Deleting a code or item keeps stock log / saved codes, as in the old tool (no DB foreign keys).
