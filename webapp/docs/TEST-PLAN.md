# Test plan / report
## Done (authoring session)
| Test | Result |
|---|---|
| Built-in code cases + rate cases (from original) | PASS |
| C128 table identical to original | PASS |
| 5000-input fuzz: generate / decode / encode+decode rate / code128 widths+values / barcode SVG / reader vs original | PASS (identical) |
| stock totals, nextSerial, parseMrp, ₹ formatting | PASS |
| `tsc --strict` on `src/lib/core` + tests | PASS |
## Not run yet (must run on a machine with npm)
`npm install`, `prisma migrate`, `next build`, `npm run typecheck` (full), login (right/wrong password, role limits), generate → save → duplicate code rejected, add stock (empty qty error, IN/OUT totals), decode, records list, print/PDF labels on TVS printer, image upload, mobile layout, PWA install, staging smoke test. Purchase/Sales/Payment: out of scope.
