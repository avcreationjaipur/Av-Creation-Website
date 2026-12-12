# Data migration (additive only – never resets the DB)
1. In the OLD app, export a backup JSON (or copy localStorage `avc_data_v2`: `{items, records, stock, settings}`). If data is in Google Sheet, export tabs Items/Records/Stock to JSON the same shape.
2. `node --experimental-strip-types scripts/import-backup.ts backup.json --dry-run` → check counts.
3. Run without `--dry-run`. Items/Records are upserts (safe to re-run). **Stock rows are inserted → run once only.**
4. Compare totals (codes, stock per code) old vs new before cut-over. Keep the old HTML app as rollback.
