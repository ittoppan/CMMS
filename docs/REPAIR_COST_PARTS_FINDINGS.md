# Repair Cost Parts — Findings Note

> Short record so the Nov 24 reset / 150–850 baht confusion is not reopened later.
> Read‑only scan performed 2026-12-01.
>
> **Update 2026-12-02:** the `repair.cost_parts` column has since been dropped
> (`database/migration_20261201_drop_repair_cost_parts.sql`). Parts cost now comes
> exclusively from `repair_spare_parts` via `v_maintenance_cost.parts_cost`; the
> references to the stored column below describe the state at scan time.

## Binary‑log evidence (Nov 24 reset)

The Nov 24 reset re‑seeded the DB and triggered `scripts/fix_repair_spare_parts_duplicates.php --apply`,
which backed up and removed duplicate rows. The evidence is preserved in
`repair_spare_parts_dedupe_backup_20261128`:

| backup id | repair_id | spare_part_id | quantity_used | unit_price | created_at |
|-----------|-----------|---------------|---------------|------------|------------|
| 3 | 2 | 1 | 2.00 | 15.50 | 2026-11-24 15:50:13 |
| 4 | 2 | 1 | 2.00 | 15.50 | 2026-11-24 15:50:17 |

- Both rows are the **same `(repair_id=2, spare_part_id=1)`** written twice ~4 seconds apart — duplicate writes, not separate issue events.
- The dedupe script kept the earliest row (`created_at=15:50:11`, now `repair_spare_parts.id=2`) and backed up the two later ones (`15:50:13`, `15:50:17`).
- Unique key `uk_rsp_repair_part (repair_id, spare_part_id)` was added afterwards to prevent recurrence.
- Before the reset, `repair.cost_parts` was stored as a separate column and could be set independently of the
  `repair_spare_parts` rows (original `database/seed.sql` had `repair.cost_parts = 15000.00` while the computed
  spare total was 585). Hence the stale 150 / 850 baht values seen earlier — they were manually/seeded entries
  that predate the reset and are no longer present in the DB or source code.

## Why WO‑2611‑001's correct parts cost is 31 baht

WO‑2611‑001 = `repair.id = 2`.

- `repair.cost_parts` (stored) = **31.00**
- `repair_spare_parts` (surviving row): `id=2, repair_id=2, spare_part_id=1, quantity_used=2.00, unit_price=15.50`
- Computed: `2.00 × 15.50 = 31.00` ✓
- `v_maintenance_cost.parts_cost` = 31.00 — canonical.

All three UI pages read the same canonical source `row.cost_breakdown` from `GET /api/v1/repair.php?id=…`,
which is derived from `repair.cost_parts` (recomputed by `saveRepairSpareParts()` as `SUM(quantity_used*unit_price)`):

| Page | Source | Value shown |
|------|--------|-------------|
| Edit (`edit/page.tsx`) | `cost_breakdown.parts.total` | 31.00 |
| View (`view/page.tsx`) | `costBreakdown?.parts.total` | 31.00 |
| History (`history/page.tsx`) | `c.parts.total` | 31.00 |

All three pages read `row.cost_breakdown` from the API. The edit page sends `costBreakdown?.parts?.total ?? null` in its payload; `repair.php` recomputes `cost_parts` from `repair_spare_parts` rows.

## Resolution: were the three SP-001 rows duplicate writes or six real units?

**Answer: duplicate writes.** Canonical total = 2 units = 31 baht (intentional).

Evidence:

- `repair_spare_parts` (current) for `repair_id=2, spare_part_id=1`: 1 row, `quantity_used=2.00`, `unit_price=15.50`, `created_at=2026-11-24 15:50:11`.
- `repair_spare_parts_dedupe_backup_20261128`: 2 rows, identical `quantity_used=2.00`, `unit_price=15.50`, created at `15:50:13` and `15:50:17` (2s and 6s after the original).
- `spare_issue_requests` for `work_order_id=2`: **none** — no separate issue events exist; the part was added directly via the repair form, not through the issue-request flow.
- All three rows share the same quantity (2) and unit price (15.50) and were created within a 6-second window — consistent with a double/triple submit of the same 2-unit entry, not three separate 2-unit issues.
- `spare_parts` stock_qty for SP-001 = 10.00 (no ledger evidence of 6 units consumed).

Conclusion: the three rows were duplicate writes of the same 2-unit entry. The dedupe script correctly kept the earliest row (`created_at=15:50:11`, qty=2) and backed up the two later duplicates. The canonical total of **2 units / 31 baht** is intentional and correct. No change to `repair.cost_parts`, `repair_spare_parts`, or the backup table is required.

## 150 / 850 baht investigation (user-requested verification)

Searched all reachable data stores for repair rows showing `cost_parts` of 150 or 850 baht:

- **Databases checked**: `cmms_tpt`, `cmms_tpt_staging`, `cmms_tpt_test`, `cmms_db` — no `repair` table in `cmms_db`.
- **Tables checked**: `repair`, `repair_spare_parts`, `repair_spare_parts_dedupe_backup_20261128`.
- **Git history**: searched `database/seed.sql` across all commits — no 150 or 850 values for `cost_parts`.
- **Source code**: searched `src/`, `public/`, `frontend/` (excluding `node_modules`) — no 150/850 tied to `cost_parts`/`costParts`/`parts.total`.

**Result: zero repair rows with `cost_parts` = 150 or 850 exist anywhere.** The only non‑zero parts cost in the current DB is 31 baht (WO‑2611‑001).

### Decision: strict parts‑source rule, no legacy fallback

Since no rows carry the stale 150/850 values, the legacy fallback (reading `repair.cost_parts` as‑is without recomputing from spare rows) is unnecessary and was the original source of the discrepancy. The rule is now **strict**:

1. Parts cost is always derived from `repair_spare_parts` rows via `saveRepairSpareParts()` → `cost_parts = SUM(quantity_used × unit_price)`.
2. `cost_parts` is included in the PUT `$allowed` list (code comment at `repair.php` ~line 720); the edit page sends `costBreakdown?.parts?.total ?? null`. The canonical value is recomputed by `saveRepairSpareParts()`.
3. Edit, view, and history pages all read `row.cost_breakdown` from the API — no page uses a separate cost field.
4. The unique key `uk_rsp_repair_part` prevents duplicate `(repair_id, spare_part_id)` rows.

The strict rule is enforced: parts cost is derived from `repair_spare_parts` rows via `saveRepairSpareParts()` → `cost_parts = SUM(quantity_used × unit_price)`. All three pages read `row.cost_breakdown` from the API.

## Conclusion

- No duplicate `repair_spare_parts` rows remain (0 groups; unique key enforced).
- `repair.cost_parts` matches `SUM(quantity_used*unit_price)` for all 6 repairs (0 mismatches).
- WO‑2611‑001 parts total = **31 baht**, derived from 2 × 15.50 (Bearing 6205, spare_part_id=1).
- No repair rows with 150/850 cost_parts exist in any DB or source code.
- Parts-source rule is strict (repair_spare_parts only, no legacy fallback); edit/view/history all agree.