<?php
/**
 * fix_repair_spare_parts_duplicates.php
 *
 * Repairs duplicate repair_spare_parts rows (same repair_id + spare_part_id).
 * The application model is ONE row per work order + part; duplicate rows made
 * the parts total depend on how many times the same line was written.
 *
 * - Keeps the earliest row (oldest created_at, then smallest id).
 * - Assumes duplicates are duplicate writes, not separate issue events; it
 *   does NOT sum their quantities. The dry run prints discarded_qty so this
 *   assumption can be checked before applying.
 * - Copies every duplicate row to a backup table before deleting extras.
 * - Recomputes repair.cost_parts from the remaining rows.
 * - Adds UNIQUE (repair_id, spare_part_id) so the issue cannot recur.
 *
 * The SQL migration database/migration_20261128_repair_spare_parts_unique.sql
 * is schema-only and does not clean data, so this script is the single cleanup
 * path.
 *
 * Usage:
 *   php scripts/fix_repair_spare_parts_duplicates.php            # dry run
 *   php scripts/fix_repair_spare_parts_duplicates.php --apply    # apply
 */
require __DIR__ . '/../src/config/db.php';

$pdo = getDb();
$apply = in_array('--apply', $argv, true);
$backupTable = 'repair_spare_parts_dedupe_backup_20261128';
$indexName = 'uk_rsp_repair_part';

$rows = $pdo->query("
    SELECT id, repair_id, spare_part_id, quantity_used, unit_price, created_at
    FROM repair_spare_parts
    ORDER BY repair_id, spare_part_id, created_at ASC, id ASC
")->fetchAll(PDO::FETCH_ASSOC);

$byGroup = [];
foreach ($rows as $row) {
    $byGroup[$row['repair_id'] . ':' . $row['spare_part_id']][] = $row;
}
$groups = array_values(array_filter($byGroup, static fn(array $g): bool => count($g) > 1));

$indexExists = (int)$pdo->query("
    SELECT COUNT(*) FROM information_schema.statistics
    WHERE table_schema = DATABASE() AND table_name = 'repair_spare_parts' AND index_name = " . $pdo->quote($indexName)
)->fetchColumn() > 0;

echo "duplicate groups: " . count($groups) . "\n";
foreach ($groups as $g) {
    $ids = array_map(static fn(array $r): int => (int)$r['id'], $g);
    $totalQty = array_sum(array_map(static fn(array $r): float => (float)$r['quantity_used'], $g));
    $keepQty = (float)$g[0]['quantity_used'];
    echo "  repair={$g[0]['repair_id']} part={$g[0]['spare_part_id']} rows=" . count($g)
        . " ids=" . implode(',', $ids)
        . " keep_id={$g[0]['id']} total_qty=" . rtrim(rtrim(number_format($totalQty, 2, '.', ''), '0'), '.')
        . " discarded_qty=" . rtrim(rtrim(number_format($totalQty - $keepQty, 2, '.', ''), '0'), '.')
        . "\n";
}
echo "unique key {$indexName}: " . ($indexExists ? 'present' : 'missing') . "\n";

if (!$groups && $indexExists) {
    echo "nothing to do\n";
    exit(0);
}

if (!$apply) {
    echo "\ndry run — re-run with --apply to back up duplicates, remove extras, recompute cost_parts, and add the unique key\n";
    exit(0);
}

$pdo->exec("CREATE TABLE IF NOT EXISTS `$backupTable` LIKE `repair_spare_parts`");

$affected = [];
$removed = 0;
$pdo->beginTransaction();
try {
    foreach ($groups as $g) {
        $keep = (int)$g[0]['id'];
        $extras = array_slice($g, 1);
        $ids = array_map(static fn(array $r): int => (int)$r['id'], $extras);
        if (!$ids) continue;

        $in = implode(',', array_fill(0, count($ids), '?'));
        $pdo->prepare("INSERT IGNORE INTO `$backupTable` SELECT * FROM repair_spare_parts WHERE id IN ($in)")
            ->execute($ids);
        $pdo->prepare("DELETE FROM repair_spare_parts WHERE id IN ($in)")->execute($ids);

        $removed += count($ids);
        $affected[(int)$g[0]['repair_id']] = true;
        echo "  kept repair={$g[0]['repair_id']} part={$g[0]['spare_part_id']} id={$keep}; removed ids=" . implode(',', $ids) . "\n";
    }

    foreach (array_keys($affected) as $repairId) {
        $pdo->prepare("
            UPDATE repair
            SET cost_parts = (
                SELECT COALESCE(SUM(quantity_used * unit_price), 0)
                FROM repair_spare_parts
                WHERE repair_id = ?
            )
            WHERE id = ?
        ")->execute([$repairId, $repairId]);
    }

    $pdo->commit();
} catch (Throwable $e) {
    if ($pdo->inTransaction()) $pdo->rollBack();
    fwrite(STDERR, "failed: " . $e->getMessage() . "\n");
    exit(1);
}

if (!$indexExists) {
    $pdo->exec("ALTER TABLE repair_spare_parts ADD UNIQUE KEY `$indexName` (repair_id, spare_part_id)");
}

echo "removed duplicate rows: $removed\n";
echo "recomputed cost_parts for repairs: " . implode(',', array_keys($affected)) . "\n";
echo "duplicates backed up in: $backupTable\n";
echo ($indexExists ? "unique key already present: $indexName\n" : "unique key added: $indexName\n");
