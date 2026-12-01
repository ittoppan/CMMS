<?php
/**
 * E2E fixture for AnimatedDialog accessible-name tests.
 * Creates a temporary admin user and an in-progress work order assigned to that
 * user, so /repair/my_tasks can open the close-work-order dialog without
 * touching real rows.
 *
 * usage: php animated-dialog-a11y-fixture.php up <username> <password> <work_order_no>
 *        php animated-dialog-a11y-fixture.php down <username> <work_order_no>
 */
require_once 'C:/inetpub/wwwroot/cmms-tpt/src/config/db.php';

$pdo = getDb();
$cmd = $argv[1] ?? '';
$user = $argv[2] ?? 'e2e_dialog_a11y';
$password = $argv[3] ?? 'x';
$woNo = $argv[4] ?? '';

if ($cmd === 'down') {
    // down <username> <work_order_no> — keep the same argv shape as the JS caller.
    $woNo = $argv[3] ?? '';
}

if ($cmd === 'up') {
    if ($woNo === '') {
        fwrite(STDERR, "missing work order number\n");
        exit(1);
    }

    // Clean leftovers from a previous interrupted run.
    $pdo->prepare("DELETE FROM repair WHERE work_order_no = ?")->execute([$woNo]);
    $pdo->prepare("DELETE FROM users WHERE username = ?")->execute([$user]);

    $assetId = (int) $pdo->query("SELECT id FROM asset_registry ORDER BY id LIMIT 1")->fetchColumn();
    if ($assetId <= 0) {
        fwrite(STDERR, "no asset_registry row\n");
        exit(1);
    }

    $hash = password_hash($password, PASSWORD_BCRYPT);
    $pdo->prepare(
        "INSERT INTO users (role_id, role, username, email, password, full_name, is_active, must_change_password)
         VALUES (1, 'admin', ?, 'e2e_dialog_a11y@cmms.local', ?, 'E2E AnimatedDialog A11y', 1, 0)"
    )->execute([$user, $hash]);
    $userId = (int) $pdo->lastInsertId();

    $now = date('Y-m-d H:i:s');
    $pdo->prepare(
        "INSERT INTO repair
         (work_order_no, asset_id, assigned_to, created_by, priority, status, source_type,
          work_order_type, title, description, actual_start_at, notes, created_at)
         VALUES (?, ?, ?, ?, 'high', 'in_progress', 'breakdown', 'corrective', ?, ?, ?, 'e2e-dialog-a11y', ?)"
    )->execute([
        $woNo,
        $assetId,
        $userId,
        $userId,
        'E2E-DIALOG close work order',
        'ข้อมูลทดสอบ accessible name ของ AnimatedDialog (ลบอัตโนมัติ)',
        $now,
        $now,
    ]);

    echo json_encode([
        'user_id' => $userId,
        'work_order_id' => (int) $pdo->lastInsertId(),
        'work_order_no' => $woNo,
    ], JSON_UNESCAPED_UNICODE);
    exit(0);
}

if ($cmd === 'down') {
    // This spec never submits the dialog, so the work order has no child rows.
    $pdo->prepare("DELETE FROM repair WHERE work_order_no = ?")->execute([$woNo]);
    $st = $pdo->prepare("DELETE FROM users WHERE username = ?");
    $st->execute([$user]);
    echo 'user_deleted:' . $st->rowCount();
    exit(0);
}

fwrite(STDERR, "usage: up <username> <password> <work_order_no> | down <username> <work_order_no>\n");
exit(2);
