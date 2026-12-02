<?php
require __DIR__ . '/../src/config/db.php';
$pdo = getDb();
$pdo->setAttribute(PDO::ATTR_ERRMODE, PDO::ERRMODE_EXCEPTION);
$pdo->exec("DELETE FROM repair WHERE work_order_no LIKE 'UAT-STALE-%'");
$adminId = 1;
$created = date('Y-m-d H:i:s', strtotime('-60 days'));
$pdo->prepare("INSERT INTO repair (work_order_no, asset_id, assigned_to, created_by, priority, status, title, description, contaminate_checking, created_at, updated_at) VALUES (?,?,?,?, 'medium','open','UAT-STALE-001','stale e2e','not_applicable',?,?)")
    ->execute(['UAT-STALE-001',1,$adminId,$adminId,$created,$created]);
$id = $pdo->lastInsertId();
echo "stale wo id=$id created_at=$created\n";
?>