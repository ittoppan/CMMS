<?php
/**
 * scripts/test_spare_usage_add.php — focused tests for spare_usage.php 'add' action DB paths.
 *
 * Covers:
 *   - repair_spare_parts upsert (accumulate quantity on repeat)
 *   - spare_issue_request_items atomic upsert (INSERT ... ON DUPLICATE KEY UPDATE)
 *   - request totals recalc
 *   - repair.cost_parts sync via COALESCE(SUM)
 *   - dedup of duplicate parts in a single request
 *
 * Runs against a THROWAWAY database (live DB name + "_addtest").
 */
declare(strict_types=1);
error_reporting(E_ALL);
ini_set('display_errors', '1');

function parseDotEnv(string $path): array {
    $out = [];
    if (!is_file($path)) return $out;
    foreach (file($path, FILE_IGNORE_NEW_LINES | FILE_SKIP_EMPTY_LINES) as $line) {
        $line = trim($line);
        if ($line === '' || str_starts_with($line, '#') || !str_contains($line, '=')) continue;
        [$k, $v] = explode('=', $line, 2);
        $out[trim($k)] = trim(trim($v), "\"'");
    }
    return $out;
}

$env = parseDotEnv(dirname(__DIR__) . '/.env');
$host = $env['DB_HOST'] ?? '127.0.0.1';
$port = $env['DB_PORT'] ?? '3306';
$user = $env['DB_USER'] ?? 'root';
$pass = $env['DB_PASS'] ?? '';
$dbName = $env['DB_NAME'] ?? 'cmms_tpt';
$scratch = $dbName . '_addtest';

if ($scratch === $dbName || !str_ends_with($scratch, '_addtest')) {
    fwrite(STDERR, "refusing: scratch name unsafe\n");
    exit(1);
}

$pdo = new PDO("mysql:host=$host;port=$port;charset=utf8mb4", $user, $pass, [
    PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
]);
$pdo->exec("DROP DATABASE IF EXISTS `$scratch`");
$pdo->exec("CREATE DATABASE `$scratch` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci");
$pdo->exec("USE `$scratch`");

foreach (['repair', 'spare_parts', 'repair_spare_parts', 'spare_issue_requests', 'spare_issue_request_items', 'settings'] as $t) {
    $pdo->exec("CREATE TABLE `$t` LIKE `$dbName`.`$t`");
}

$passCount = 0; $failCount = 0;
function check(string $label, $cond, string $extra = ''): void {
    global $passCount, $failCount;
    if ($cond) { $passCount++; echo "  PASS  $label\n"; }
    else { $failCount++; echo "  FAIL  $label" . ($extra !== '' ? "  [$extra]" : '') . "\n"; }
}

// seed base data
$pdo->exec("INSERT INTO spare_parts (id, code, name, unit, stock_qty, reserved_qty, unit_price, sage_item_no) VALUES (1, 'SP-001', 'Bearing 6205', 'pcs', 10, 0, 5.00, 'SP-001')");
$pdo->exec("INSERT INTO spare_parts (id, code, name, unit, stock_qty, reserved_qty, unit_price, sage_item_no) VALUES (2, 'SP-002', 'Seal', 'pcs', 5, 0, 2.50, 'SP-002')");
$pdo->exec("INSERT INTO repair (id, work_order_no, title, cost_parts) VALUES (1, 'WO-TEST', 't', 0)");

$ensurePendingRequest = function (PDO $pdo, int $woId, string $woNo, int $uid, string $uName): int {
    $st = $pdo->prepare("SELECT id FROM spare_issue_requests WHERE work_order_id = ? AND status IN ('pending','Requested') ORDER BY id DESC LIMIT 1");
    $st->execute([$woId]);
    $rid = $st->fetchColumn();
    if ($rid) return (int)$rid;
    $pdo->prepare("INSERT INTO spare_issue_requests (work_order_id, work_order_no, request_type, status, technician_id, requested_by, created_by, total_qty, total_value) VALUES (?, ?, 'withdrawal', 'pending', ?, ?, ?, 0, 0)")
        ->execute([$woId, $woNo, $uid, $uid, $uid]);
    return (int)$pdo->lastInsertId();
};

// Simulate 'add' action for a single part
$addPart = function (PDO $pdo, int $woId, int $partId, float $qty, float $price) use ($ensurePendingRequest): void {
    $part = $pdo->query("SELECT id, code, name, unit, stock_qty, reserved_qty, unit_price, sage_item_no FROM spare_parts WHERE id = $partId")->fetch(PDO::FETCH_ASSOC);
    $itemCode = $part['sage_item_no'] ?: $part['code'];
    $reqId = $ensurePendingRequest($pdo, $woId, 'WO-TEST', 1, 'Tester');

    // upsert repair_spare_parts
    $ex = $pdo->prepare("SELECT id FROM repair_spare_parts WHERE repair_id = ? AND spare_part_id = ?");
    $ex->execute([$woId, $part['id']]);
    $rspId = (int)$ex->fetchColumn();
    if ($rspId) {
        $pdo->prepare("UPDATE repair_spare_parts SET quantity_used = quantity_used + ?, unit_price = ?, sage_item_code = ?, item_description = ?, unit = ? WHERE id = ?")
            ->execute([$qty, $price, $itemCode, $part['name'], $part['unit'] ?: 'pcs', $rspId]);
    } else {
        $pdo->prepare("INSERT INTO repair_spare_parts (repair_id, spare_part_id, quantity_used, unit_price, sage_item_code, item_description, unit) VALUES (?, ?, ?, ?, ?, ?, ?)")
            ->execute([$woId, (int)$part['id'], $qty, $price, $itemCode, $part['name'], $part['unit'] ?: 'pcs']);
    }

    // atomic upsert request item
    $pdo->prepare("INSERT INTO spare_issue_request_items (request_id, spare_part_id, part_code, part_name, qty, unit, unit_price, stock_qty_at_request)
                   VALUES (?, ?, ?, ?, ?, ?, ?, ?) AS new
                   ON DUPLICATE KEY UPDATE
                     qty = spare_issue_request_items.qty + new.qty,
                     part_code = new.part_code,
                     part_name = new.part_name,
                     unit = new.unit,
                     unit_price = new.unit_price,
                     stock_qty_at_request = new.stock_qty_at_request")
        ->execute([$reqId, (int)$part['id'], $itemCode, $part['name'], $qty, $part['unit'] ?: 'pcs', $price, (float)$part['stock_qty']]);

    // recalc totals
    $total = $pdo->prepare("SELECT SUM(qty), SUM(qty*unit_price) FROM spare_issue_request_items WHERE request_id = ?");
    $total->execute([$reqId]);
    $tt = $total->fetch(PDO::FETCH_NUM);
    $pdo->prepare("UPDATE spare_issue_requests SET total_qty = ?, total_value = ? WHERE id = ?")->execute([(float)$tt[0], (float)$tt[1], $reqId]);

    // sync cost_parts
    $pdo->prepare("UPDATE repair SET cost_parts = (SELECT COALESCE(SUM(quantity_used * unit_price), 0) FROM repair_spare_parts WHERE repair_id = ?) WHERE id = ?")
        ->execute([$woId, $woId]);
};

// Test 1: single add
$pdo->beginTransaction();
$addPart($pdo, 1, 1, 2, 5.00);
$pdo->commit();

$rsp = $pdo->query("SELECT COUNT(*) FROM repair_spare_parts WHERE repair_id = 1")->fetchColumn();
check('T1: one repair_spare_parts row', (int)$rsp === 1, (string)$rsp);
$qty = $pdo->query("SELECT quantity_used FROM repair_spare_parts WHERE repair_id = 1 AND spare_part_id = 1")->fetchColumn();
check('T1: qty = 2', (float)$qty === 2.0, (string)$qty);
$cp = $pdo->query("SELECT cost_parts FROM repair WHERE id = 1")->fetchColumn();
check('T1: cost_parts = 10.00', abs((float)$cp - 10.0) < 0.001, (string)$cp);
$req = $pdo->query("SELECT total_qty, total_value FROM spare_issue_requests WHERE work_order_id = 1")->fetch(PDO::FETCH_ASSOC);
check('T1: request total_qty = 2', abs((float)$req['total_qty'] - 2.0) < 0.001, (string)$req['total_qty']);
check('T1: request total_value = 10.00', abs((float)$req['total_value'] - 10.0) < 0.001, (string)$req['total_value']);

// Test 2: repeat add accumulates
$pdo->beginTransaction();
$addPart($pdo, 1, 1, 3, 6.00);
$pdo->commit();

$qty = $pdo->query("SELECT quantity_used FROM repair_spare_parts WHERE repair_id = 1 AND spare_part_id = 1")->fetchColumn();
check('T2: qty accumulated = 5', abs((float)$qty - 5.0) < 0.001, (string)$qty);
$cp = $pdo->query("SELECT cost_parts FROM repair WHERE id = 1")->fetchColumn();
// unit_price overwritten to 6.00, so cost = 5 * 6 = 30
check('T2: cost_parts = 30.00 (price overwritten)', abs((float)$cp - 30.0) < 0.001, (string)$cp);
$reqItem = $pdo->query("SELECT qty FROM spare_issue_request_items WHERE spare_part_id = 1")->fetchColumn();
check('T2: request item qty accumulated = 5', abs((float)$reqItem - 5.0) < 0.001, (string)$reqItem);

// Test 3: second distinct part
$pdo->beginTransaction();
$addPart($pdo, 1, 2, 1, 2.50);
$pdo->commit();

$rsp = $pdo->query("SELECT COUNT(*) FROM repair_spare_parts WHERE repair_id = 1")->fetchColumn();
check('T3: two distinct parts', (int)$rsp === 2, (string)$rsp);
$cp = $pdo->query("SELECT cost_parts FROM repair WHERE id = 1")->fetchColumn();
// part1: 5*6=30, part2: 1*2.5=2.5, total 32.5
check('T3: cost_parts = 32.50', abs((float)$cp - 32.5) < 0.001, (string)$cp);

// Tes

// T4: dedup join (ROW_NUMBER) - verify can_remove logic
$pdo->exec("INSERT INTO spare_issue_requests (id, work_order_id, work_order_no, request_type, status, technician_id, requested_by, created_by, total_qty, total_value) VALUES (999, 1, 'WO-TEST', 'withdrawal', 'pending', 1, 1, 1, 1, 2.5)");
$pdo->exec("INSERT INTO spare_issue_request_items (id, request_id, spare_part_id, part_code, part_name, qty, unit, unit_price, stock_qty_at_request) VALUES (999, 999, 2, 'SP-002', 'Seal', 1, 'pcs', 2.50, 5)");
$rows = $pdo->query("
    SELECT * FROM (
        SELECT siri.spare_part_id, sir.id AS request_id,
               ROW_NUMBER() OVER (PARTITION BY siri.spare_part_id ORDER BY sir.id DESC, siri.id DESC) AS rn
        FROM spare_issue_request_items siri
        JOIN spare_issue_requests sir ON sir.id = siri.request_id
        WHERE sir.work_order_id = 1
    ) t WHERE rn = 1
")->fetchAll(PDO::FETCH_ASSOC);
$part2Req = null;
foreach ($rows as $r) {
    if ((int)$r['spare_part_id'] === 2) $part2Req = (int)$r['request_id'];
}
check('T4: dedup picks latest request for part 2 (999)', $part2Req === 999, (string)$part2Req);

// cleanup
$pdo = null;
$drop = new PDO("mysql:host=$host;port=$port;charset=utf8mb4", $user, $pass, [PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION]);
$drop->exec("DROP DATABASE IF EXISTS `$scratch`");
echo "Dropped scratch DB $scratch\n";

echo "\n========================================\n";
printf("PASS %d  FAIL %d\n", $passCount, $failCount);
exit($failCount > 0 ? 1 : 0);
