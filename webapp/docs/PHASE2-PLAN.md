# Phase 2 plan – Purchase / Sales / Payment (draft, not built)

Rules carried over: no DB reset (additive tables only), unique numbers, no deleting records with history,
every action in AuditLog, role-gated, staging first, no production without owner approval.

1. Party master: Supplier / Customer (name, mobile, GST, address, opening balance).
2. Purchase: bill no, supplier, date, items (existing Item Master + barcode serial), qty, cost, total.
   Saving a purchase auto-does Stock IN to the chosen location. Wrong bill -> reverse entry, not delete.
3. Sales: invoice no, customer, items by barcode scan, qty, rate (from Rate Chart), discount, total.
   Saving does Stock OUT (checked per location). Wrong invoice -> reverse entry.
4. Payment: receipt/payment against a bill, mode (cash/UPI/bank), partial allowed, outstanding per party.
5. Reports: purchase register, sales register, party ledger, outstanding.

Open questions for owner: GST invoice needed? Invoice number format? Discount allowed to which roles?
