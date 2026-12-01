<?php
// E2E: transient admin + completed repair used by repair-edit-contaminate-combobox.spec.ts
// usage: php repair-edit-contaminate-fixture.php up <username> <password> <work_order_no>
//        php repair-edit-contaminate-fixture.php down <username>
require_once 'C:/inetpub/wwwroot/cmms-tpt/src/config/db.php';
$pdo = getDb();
$cmd = $argv[1] ?? '';
$user = $argv[2] ?? 'e2e_contam_combo';
$marker = 'e2e-repair-edit-contaminate';

if ($cmd === 'up') {
    $pw = $argv[3] ?? 'x';
    $woNo = $argv[4] ?? '';
    if ($woNo === '') {
        fwrite(STDERR, "missing work order number\n");
        exit(1);
    }

    $pdo->prepare('DELETE FROM repair WHERE notes = ?')->execute([$marker]);
    $pdo->prepare('DELETE FROM users WHERE username = ?')->execute([$user]);

    $assetId = (int) $pdo->query('SELECT id FROM asset_registry ORDER BY id LIMIT 1')->fetchColumn();
    if (!$assetId) {
        fwrite(STDERR, "no asset available\n");
        exit(1);
    }

    $hash = password_hash($pw, PASSWORD_BCRYPT);
    $pdo->prepare("INSERT INTO users (role_id, role, username, email, password, full_name, is_active, must_change_password) VALUES (1,'admin',?,'e2e_contam_combo@cmms.local',?,'E2E Contam Combo',1,0)")
        ->execute([$user, $hash]);
    $userId = (int) $pdo->lastInsertId();

    $pdo->prepare("INSERT INTO repair
        (work_order_no, asset_id, assigned_to, created_by, priority, status, source_type, work_order_type,
         title, description, root_cause, solution, contaminate_checking, actual_start_at, completed_at,
         downtime_start, downtime_end, downtime_minutes, notes, created_at)
        VALUES (?,?,?,?, 'medium','completed','breakdown','corrective',
                'E2E contamination combobox', 'งานทดสอบ combobox การปนเปื้อน', 'E2E root cause', 'E2E solution',
                'not_checked', DATE_SUB(NOW(), INTERVAL 1 HOUR), NOW(),
                DATE_SUB(NOW(), INTERVAL 1 HOUR), NOW(), 60, ?, DATE_SUB(NOW(), INTERVAL 2 HOUR))")
        ->execute([$woNo, $assetId, $userId, $userId, $marker]);
    $repairId = (int) $pdo->lastInsertId();

    echo "id={$repairId} user_id={$userId}\n";
} elseif ($cmd === 'down') {
    $st = $pdo->prepare('DELETE FROM repair WHERE notes = ?');
    $st->execute([$marker]);
    $repairs = $st->rowCount();
    $st = $pdo->prepare('DELETE FROM users WHERE username = ?');
    $st->execute([$user]);
    echo "repair_deleted={$repairs} user_deleted={$st->rowCount()}\n";
} else {
    fwrite(STDERR, "usage: repair-edit-contaminate-fixture.php up|down\n");
    exit(1);
}
