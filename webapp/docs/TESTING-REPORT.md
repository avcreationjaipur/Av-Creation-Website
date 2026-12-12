# Testing Report – AV Creation Web App (dev/webapp-nextjs, staging)

Date: 2026-12-12. Honest status: what was run, and what was NOT.

## Automated (run locally: `node --test webapp/tests/*.test.ts`) – 34 tests, 0 failed (code format, stock rules, label engine and templates, role permissions)
| Area | What is checked | Result |
|---|---|---|
| Code logic parity | Rate encode/decode, code generate/decode, Code128 values/widths/barcode SVG vs the ORIGINAL tool's JavaScript, 5000 random inputs | PASS |
| Label engine | 10 presets, default label config, 800 random `labelHTML` outputs identical to the original; print sheet | PASS |
| Helpers | Stock totals, next serial, MRP parsing | PASS |
| Bulk planning | Serial width kept, max 500, clash detection, copies, validation | PASS |
| Sample cases | 7 sample codes + 7 rate cases (same as the original "Sample Test Cases" / "Rate Code Checks" screens) | PASS |
| Types | strict `tsc` on core + tests | PASS |

## Staging build (Hostinger)
Latest staging build (12 Dec 2026, commit 629bdc6): compiled, types OK, 31 pages/routes, deployed. (Builds between Round D2 and the fix 88f341c had failed on one type error and one temporary clone failure; fixed and redeployed.) Runtime log: no ERROR/WARN. Hostinger vulnerability list: empty after the zod / postcss / deepmerge-ts update.

## NOT verified yet (needs a person in a browser)
- Login, Generate, Decode, Stock, Saved Codes, Item Master, Bulk Print, Label settings, Rate Chart, Settings – page behaviour and look on desktop and mobile.
- Real printing on the TVS LP 46 Dlite (size, offsets, barcode scanning).
- PIN lock flow (unlock, auto-lock, hide rates), login lockout.
- Import of the old tool's backup into the new DB.
- PDF export, image/document upload (not built yet).

- PWA: icons, manifest and an install-only service worker were added (no offline mode); install on a phone not tested.

- Camera scanner (📷 Scan in the top bar) uses the browser's BarcodeDetector: needs Chrome/Edge/Android; not available on iPhone Safari or Firefox. Not tested on a real phone. USB/Bluetooth scanners work through the Scan box.
- Role-based rate access (Settings → Who can see actual rates; default Owner + Admin): not tested with a Staff login yet.

- Users & Roles screen (Owner only: add user, change role, switch off, reset password) and "My password" in Settings: new, not tested in a browser. Sessions now re-check the database, so a switched-off user is blocked at once.
- Old tool backup: not needed (fresh start, decided by the shop owner).

- Print / PDF button on Stock and Saved Codes (browser print dialog → Save as PDF, A4 landscape; respects the filters and hidden rates): new, not tested in a browser.

- Item photos: one photo per saved code (Decode page: add via camera/gallery, change, remove; thumbnail in Saved Codes). Photo is shrunk in the browser to a JPEG under 400 KB and stored in the database (MEDIUMBLOB). New, not tested in a browser; the `ItemPhoto` table is created at server start.

- QR on labels (optional, Label & Barcode Settings → QR code on the label): the QR generator was checked by decoding 5 sample links and a rendered 50 × 25 mm label with OpenCV (all read correctly) and by unit tests. NOT tested with a real phone camera or on the TVS printer. On 50 × 25 mm the barcode gets narrower (1-dot bars): do a barcode-scanner test print before using it.
- Scanning the QR opens `/decode?code=…`; if the phone is not signed in it asks for login and then returns to that page.

- Link inside the barcode (optional, off by default; Label & Barcode Settings): barcode text becomes `host/d/CODE`; `/d/CODE` redirects to Decode (login first if needed); Scan boxes and the camera scan accept both the plain code and the link. Encoder checked identical to the original's for 12 link strings; extractCode unit-tested. NOT tested with a real scanner, phone or printer. Needs a wide label (about 94 mm at 2-dot bars). Print link labels only after the final address is live.

## Known differences from the old tool (intentional)
- Item add/remove needs Owner/Admin.
- Data lives in MySQL on the server (replaces Google Sheet sync).
- Default PIN is still 1234 (as in the old tool); the app nags until it is changed.
- The original Code128 self-check bug (a "99" pair) is kept for parity; it never affects printed barcodes.

## Safety
Public website and the old HTML tool are untouched. No production deploy, no DB reset. Rollback = redeploy a previous Hostinger build or switch off the branch deploy.

## Rounds 1–3 (UI + integrity) – what was and was not checked
- Automated: `node --test` 24 pass / 0 fail (code logic, barcode, label fit). Hostinger staging builds compiled and type-checked; runtime ERROR/WARN logs empty after each deploy.
- NOT verified: visual match with mock-ups, mobile layout, real label printing (TVS LP 46 Dlite 50×25), camera scan, PWA install, Staff/scan-only login, stock-out limit and Reverse live, Reports/Activity filters with real data. These need a manual pass on staging before any production decision.

## Rounds A–D status
- Unit tests: 34 pass / 0 fail (`node --test webapp/tests/*.test.ts`), incl. label templates and role permissions.
- Hostinger builds: compile + type check pass for every round pushed so far (see deployment log); runtime ERROR/WARN logs were empty after each deploy.
- **Not verified**: visual match with the mock-ups, mobile layout, live camera, real 50x25 printing, new DB tables/columns with real data (CustomRole, AuditLog.ip/device, User.email/customRole), CSV import, backup download. These need a browser test on staging.


## Owner acceptance (12 Dec 2026)
The owner tested the staging site in a browser and reported it **OK** ("test sahi hai"). The owner did not itemise the checks, so the list under "NOT verified yet" above is only partly confirmed: anything not named explicitly (real TVS 50x25 print, phone camera scan, Staff / custom-role logins, mobile layout) should still be ticked off by the owner before production.

## Not built (by decision, needs outside accounts or a later phase)
OTP / 2-factor login, WhatsApp / SMS / Email alerts, TallyPrime, auto/restore backup (manual download exists), logo upload, making / job-work rate entries, Sub Category, Purchase / Sales / Payment modules, deleting users (they are locked instead).
