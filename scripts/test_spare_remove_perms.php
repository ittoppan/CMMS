<?php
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
$scratch = $dbName . '_removetest';

if ($scratch === $dbName || !str_ends_with($scratch, '_removetest')) {
    fwrite(STDERR, "refusing: scratch name unsafe\n");
    exit(1);
}

$pdo = new PDO("mysql:host=$host;port=$port;charset=utf8mb4", $user, $pass, [
    PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
]);
$pdo->exec("DROP DATABASE IF EXISTS `$scratch`");
$pdo->exec("CREATE DATABASE `$scratch` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci");
$pdo->exec("USE `$scratch`");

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

// seed base data: 5 distinct spare parts (avoid uk_rsp_repair_part collisions)
for ($i = 1; $i <= 5; $i++) {
    $pdo->exec("INSERT INTO spare_parts (id, code, name, unit, stock_qty, reserved_qty) VALUES ($i, 'SP-00$i', 'Bearing$i', 'pcs', 10, 0)");
}
$pdo->exec("INSERT INTO repair (id, work_order_no, title, cost_parts) VALUES (2, 'WO-TEST', 't', 0)");

function seedLine(PDO $pdo, int $lineId, int $spareId, int $techId, string $status, float $issuedQty = 0.0): void {
    $pdo->exec("INSERT INTO repair_spare_parts (id, repair_id, spare_part_id, quantity_used, unit_price, sage_item_code, item_description, unit) VALUES ($lineId, 2, $spareId, 2, 15.50, 'SP-00$spareId', 'Bearing', 'pcs')");
    $pdo->exec("INSERT INTO spare_issue_requests (id, work_order_id, work_order_no, request_type, status, technician_id, requested_by, total_qty, total_value, created_by) VALUES (" . (1000+$lineId) . ", 2, 'WO-TEST', 'withdrawal', '$status', $techId, 1, 2, 31, 1)");
    $pdo->exec("INSERT INTO spare_issue_request_items (id, request_id, spare_part_id, part_code, part_name, qty, unit, unit_price, stock_qty_at_request, issued_qty) VALUES (" . (2000+$lineId) . ", " . (1000+$lineId) . ", $spareId, 'SP-00$spareId', 'Bearing', 2, 'pcs', 15.50, 10, $issuedQty)");
}

// Case 1: own pending succeeds
$pdo->beginTransaction();
seedLine($pdo, 10, 1, 5, 'pending', 0.0);
$pdo->commit();
$res = removeRepairSparePart($pdo, 10, 5, false, false);
assertEq('case1 ok', $res['ok'], true);
assertEq('case1 http', $res['http'], 200);
$line = $pdo->query("SELECT COUNT(*) FROM repair_spare_parts WHERE id = 10")->fetchColumn();
assertEq('case1 line removed', (int)$line, 0);
$req = $pdo->query("SELECT COUNT(*) FROM spare_issue_requests WHERE id = 1010")->fetchColumn();
assertEq('case1 request cleaned', (int)$req, 0);

// Case 2: another user's line denied
$pdo->beginTransaction();
seedLine($pdo, 20, 2, 5, 'pending', 0.0);
$pdo->commit();
$res = removeRepairSparePart($pdo, 20, 9, false, false);
assertEq('case2 denied http', $res['http'], 403);
$line = $pdo->query("SELECT COUNT(*) FROM repair_spare_parts WHERE id = 20")->fetchColumn();
assertEq('case2 line remains', (int)$line, 1);

// Case 3: issued blocked
$pdo->beginTransaction();
seedLine($pdo, 30, 3, 5, 'Issued', 2.0);
$pdo->commit();
$res = removeRepairSparePart($pdo, 30, 5, false, false);
assertEq('case3 blocked http', $res['http'], 400);
$line = $pdo->query("SELECT COUNT(*) FROM repair_spare_parts WHERE id = 30")->fetchColumn();
assertEq('case3 line remains', (int)$line, 1);

// Case 4: Approved request cleaned up
$pdo->beginTransaction();
seedLine($pdo, 40, 4, 5, 'Approved', 0.0);
$pdo->commit();
$res = removeRepairSparePart($pdo, 40, 5, false, false);
assertEq('case4 ok', $res['ok'], true);
assertEq('case4 http', $res['http'], 200);
$req = $pdo->query("SELECT COUNT(*) FROM spare_issue_requests WHERE id = 1040")->fetchColumn();
assertEq('case4 request cleaned', (int)$req, 0);

// Case 5: canIssue removes another user's line
$pdo->beginTransaction();
seedLine($pdo, 50, 5, 7, 'pending', 0.0);
$pdo->commit();
$res = removeRepairSparePart($pdo, 50, 99, true, false);
assertEq('case5 canIssue ok', $res['ok'], true);
assertEq('case5 canIssue http', $res['http'], 200);

echo "\nPASS: $passCount, FAIL: $failCount\n";
exit($failCount > 0 ? 1 : 0);
