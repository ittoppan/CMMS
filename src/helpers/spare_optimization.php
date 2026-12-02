<?php
/**
 * spare_optimization.php — Spare Parts Optimization & Warehouse Maintenance (Phase 33)
 *
 * DESIGN CONTRACT (read before changing anything in this file)
 * =====================================================================
 * 1) DATA OWNERSHIP
 *    Sage 300 is authoritative for: item code, description, warehouse/location,
 *    on-hand quantity, average cost, and inventory documents.
 *    This engine NEVER authors a Sage figure. It reads the CMMS cache
 *    (`spare_parts.stock_qty` / `unit_price`, refreshed by Sage sync) and
 *    always surfaces `last_synced_at` so the UI can label stale data.
 *
 * 2) THE FIVE DISTINCT STATES (never collapse these)
 *      planned     — someone intends to use it (a work order / PM requirement)
 *      reserved    — a CMMS HOLD, `spare_part_reservations` (NOT a stock movement)
 *      issued      — physically left the warehouse (ledger `type` = withdrawal)
 *      used        — consumed on the machine (`repair_spare_parts` / `pm_am_spare_parts`)
 *      returned    — came back (ledger `type` = return)
 *    A reservation NEVER deducts stock. `phase33_reservation_deducts_stock` is
 *    hard-wired to 0 and the code below does not implement the alternative.
 *
 * 3) NO FABRICATED NUMBERS
 *    Demand, reorder points, EOQ and criticality scores are only produced from
 *    REAL recorded movements (`spare_part_transactions`) and APPROVED inputs.
 *    When the ledger has too little history, the engine returns
 *    `reliable => false` plus the reason — it never falls back to a guess and
 *    it never uses `rand()`. `spare_part_transactions` is currently EMPTY in
 *    this deployment, so most derived values are legitimately unavailable until
 *    the ledger starts being written; that is the correct, honest answer.
 *
 * 4) PROPOSAL ≠ COMMIT
 *    Every derived value is a PROPOSAL. Writes to `spare_parts` / `spare_part_criticality`
 *    require an explicit `confirm` flag from a human and are recorded in
 *    `spare_minmax_history` with the exact inputs used. `phase33_auto_minmax_write`
 *    and `phase33_auto_criticality` are hard-wired to 0.
 *
 * 5) NO PROCUREMENT
 *    Nothing here creates a PO, requisition, or purchase order. There is no
 *    requisition API in this codebase. `phase33_auto_procurement` is 0 and the
 *    engine only ever returns a suggested quantity.
 *
 * 6) OBSOLESCENCE IS A REVIEW, NOT A VERDICT
 *    "Dead stock" means "no movement for N days" — a review trigger. Nothing is
 *    ever written off, and critical (level A) parts are exempt by default.
 *
 * 7) FRESHNESS
 *    Cached/offline stock is always reported with `as_of` and a
 *    `last_known_data` flag once it exceeds `sp_stale_sync_hours`. Derived
 *    min/max proposals are withheld from stale data when
 *    `sp_stale_sync_blocks_minmax` is on.
 *
 * Usage:
 *   require_once __DIR__ . '/spare_optimization.php';
 *   $cfg = spO_getConfig($pdo);
 *   $rows = spO_availabilityRows($pdo, $cfg, ['limit' => 200]);
 */

require_once __DIR__ . '/audit.php';
require_once __DIR__ . '/api.php';

if (!defined('SPO_MODULE')) {
    define('SPO_MODULE', 'spare_optimization');
}
if (!defined('SPO_RES_ACTIVE')) {
    // Statuses that still hold stock. `consumed`/`released`/`expired`/`cancelled` do not.
    define('SPO_RES_ACTIVE', ['held', 'partially_consumed']);
}


require_once __DIR__ . '/spare_optimization_stock.php';
require_once __DIR__ . '/spare_optimization_reorder.php';
require_once __DIR__ . '/spare_optimization_issue.php';
