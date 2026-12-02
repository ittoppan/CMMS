<?php
/**
 * scripts/test_spare_issue_setqty.php — focused tests for setRepairSparePartQty().
 *
 * Covers src/helpers/spare_issue.php:
 *   - transaction: repair line + request item + request totals all updated
 *   - cross-work-order rejection
 *   - issued-state blocking
 *   - legacy no-request path (editable)
 *
 * Runs against a THROWAWAY database (live DB name + "_setqtytest").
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
$scratch = $dbName . '_setqtytest';

if ($scratch === $dbName || !str_ends_with($scratch, '_setqtytest')) {
    fwrite(STDERR, "refusing: scratch name unsafe\n");
    exit(1);
}

$pdo = new PDO("mysql:host=$host;port=$port;charset=utf8mb4", $user, $pass, [
    PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
]);
$pdo->exec("DROP DATABASE IF EXISTS `$scratch`");
$pdo->exec("CREATE DATABASE `$scratch` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci");
$pdo->exec("USE `$scratch`");

// clone structure for needed tables
foreach (['repair', 'repair_spare_parts', 'spare_parts', 'spare_issue_requests', 'spare_issue_request_items'] as $t) {
    $pdo->exec("CREATE TABLE `$t` LIKE `$dbName`.`$t`");
}

require_once dirname(__DIR__) . '/src/helpers/spare_issue.php';

$passCount = 0; $failCount = 0;
function assertEq(string $label, $actual, $expected): void {
    global $passCount, $failCount;
    if ($actual === $expected || (is_numeric($actual) && is_numeric($expected) && (float)$actual === (float)$expected)) {
        echo "  PASS  $label\n"; $passCount++;
    } else {
        echo "  FAIL  $label  (got " . var_export($actual, true) . ", expected " . var_export($expected, true) . ")\n"; $failCount++;
    }
}

// seed base data
$pdo->exec("INSERT INTO spare_parts (id, code, name, unit, stock_qty, reserved_qty) VALUES (1, 'SP-001', 'Bearing', 'pcs', 10, 0)");
$pdo->exec("INSERT INTO repair (id, work_order_no, title) VALUES (2, 'WO-TEST', 't')");
$pdo->exec("INSERT INTO repair_spare_parts (id, repair_id, spare_part_id, quantity_used, unit_price, sage_item_code, item_description, unit) VALUES (10, 2, 1, 2, 15.50, 'SP-001', 'Bearing', 'pcs')");

// Case 1: transaction — repair line + request item + request totals
$pdo->exec("INSERT INTO spare_issue_requests (id, work_order_id, work_order_no, request_type, status, requested_by, total_qty, total_value, created_by) VALUES (100, 2, 'WO-TEST', 'withdrawal', 'Approved', 1, 2, 31, 1)");
$pdo->exec("INSERT INTO spare_issue_request_items (id, request_id, spare_part_id, part_code, part_name, qty, unit, unit_price, stock_qty_at_request) VALUES (200, 100, 1, 'SP-001', 'Bearing', 2, 'pcs', 15.50, 10)");

$res = setRepairSparePartQty($pdo, 10, 5, 2);
assertEq('case1 ok', $res['ok'], true);
assertEq('case1 http', $res['http'], 200);
assertEq('case1 request_id', $res['request_id'], 100);
assertEq('case1 total_qty', $res['total_qty'], 5.0);
assertEq('case1 total_value', $res['total_value'], 77.5);

$rp = $pdo->query("SELECT quantity_used FROM repair_spare_parts WHERE id=10")->fetchColumn();
assertEq('case1 repair line qty', (float)$rp, 5.0);
$ri = $pdo->query("SELECT qty FROM spare_issue_request_items WHERE id=200")->fetchColumn();
assertEq('case1 request item qty', (float)$ri, 5.0);
$rq = $pdo->query("SELECT total_qty, total_value FROM spare_issue_requests WHERE id=100")->fetch(PDO::FETCH_ASSOC);
assertEq('case1 request total_qty', (float)$rq['total_qty'], 5.0);
assertEq('case1 request total_value', (float)$rq['total_value'], 77.5);
$cp = $pdo->query("SELECT COALESCE(SUM(quantity_used * unit_price), 0) FROM repair_spare_parts WHERE repair_id = 2")->fetchColumn();
assertEq('case1 parts cost (derived)', (float)$cp, 77.5);

// Case 2: cross-WO rejection
$res = setRepairSparePartQty($pdo, 10, 3, 999);
assertEq('case2 ok', $res['ok'], false);
assertEq('case2 http', $res['http'], 404);

// Case 3: issued-state blocking
$pdo->exec("UPDATE spare_issue_requests SET status='Issued' WHERE id=100");
$pdo->exec("UPDATE spare_issue_request_items SET issued_qty=5 WHERE id=200");
$res = setRepairSparePartQty($pdo, 10, 4, 2);
assertEq('case3 ok', $res['ok'], false);
assertEq('case3 http', $res['http'], 409);
// ensure no partial write
$rp = $pdo->query("SELECT quantity_used FROM repair_spare_parts WHERE id=10")->fetchColumn();
assertEq('case3 repair line unchanged', (float)$rp, 5.0);

// reset for case 4
$pdo->exec("UPDATE spare_issue_requests SET status='Approved' WHERE id=100");
$pdo->exec("UPDATE spare_issue_request_items SET issued_qty=0 WHERE id=200");

// Case 4: legacy no-request path (new repair line with no issue item)
$pdo->exec("INSERT INTO repair (id, work_order_no, title) VALUES (3, 'WO-LEGACY', 't')");
$pdo->exec("INSERT INTO repair_spare_parts (id, repair_id, spare_part_id, quantity_used, unit_price, sage_item_code, item_description, unit) VALUES (11, 3, 1, 1, 10.00, 'SP-001', 'Bearing', 'pcs')");
$res = setRepairSparePartQty($pdo, 11, 7, 3);
assertEq('case4 ok', $res['ok'], true);
assertEq('case4 request_id', $res['request_id'], null);
assertEq('case4 total_qty', $res['total_qty'], null);
$rp = $pdo->query("SELECT quantity_used FROM repair_spare_parts WHERE id=11")->fetchColumn();
assertEq('case4 repair line qty', (float)$rp, 7.0);
$cp = $pdo->query("SELECT COALESCE(SUM(quantity_used * unit_price), 0) FROM repair_spare_parts WHERE repair_id = 3")->fetchColumn();
assertEq('case4 parts cost (derived)', (float)$cp, 70.0);


// missing id
$res = setRepairSparePartQty($pdo, 0, 5, 2);
assertEq('missing id http', $res['http'], 400);

echo "\nPASS $passCount  FAIL $failCount\n";

$pdo->exec("DROP DATABASE `$scratch`");
echo "Dropped scratch DB $scratch\n";
