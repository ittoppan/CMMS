<?php
require __DIR__ . '/../src/config/db.php';
$pdo = getDb();
$pdo->setAttribute(PDO::ATTR_ERRMODE, PDO::ERRMODE_EXCEPTION);

$adminId = 1;
$now = date('Y-m-d H:i:s');

$pdo->exec("DELETE FROM repair WHERE work_order_no LIKE 'UAT-%'");
$pdo->exec("DELETE FROM pm_am WHERE title LIKE 'UAT-%'");

function ins(PDO $pdo, string $table, array $data): void {
    $cols = array_keys($data);
    $ph = implode(',', array_fill(0, count($cols), '?'));
    $sql = "INSERT INTO {$table} (" . implode(',', $cols) . ") VALUES ({$ph})";
    $st = $pdo->prepare($sql);
    $st->execute(array_values($data));
}

$wos = [
  ['UAT-WO-001','CNC Lathe bearing replacement',1,120,450.00,1200.00,'completed'],
  ['UAT-WO-002','Forklift hydraulic leak',2,240,300.00,800.00,'closed'],
  ['UAT-WO-003','Water pump seal failure',3,90,200.00,500.00,'completed'],
  ['UAT-WO-004','CNC alignment correction',1,60,150.00,0.00,'closed'],
  ['UAT-WO-005','Forklift tyre replacement',2,30,0.00,3500.00,'completed'],
];
foreach ($wos as $w) {
  [$wo,$title,$asset,$mins,$labor,$outsource,$status] = $w;
  $completed = date('Y-m-d H:i:s', strtotime('-'.rand(1,14).' days'));
  $closed = $status === 'closed' ? $completed : null;
  ins($pdo, 'repair', [
    'work_order_no' => $wo,
    'asset_id' => $asset,
    'assigned_to' => $adminId,
    'created_by' => $adminId,
    'priority' => 'medium',
    'status' => $status,
    'title' => $title,
    'description' => 'UAT seed',
    'contaminate_checking' => 'not_applicable',
    'downtime_minutes' => $mins,
    'cost_labor' => $labor,
    'cost_outsource' => $outsource,
    'completed_at' => $completed,
    'closed_at' => $closed,
    'closed_by' => $closed ? $adminId : null,
    'verified_by' => $adminId,
    'verified_at' => $completed,
    'created_at' => $completed,
    'updated_at' => $now,
  ]);
}
echo "inserted ".count($wos)." WOs\n";

$pms = [
  ['UAT-PM CNC monthly check',1,'monthly'],
  ['UAT-PM Forklift weekly check',2,'weekly'],
  ['UAT-PM Pump quarterly check',3,'quarterly'],
];
foreach ($pms as $p) {
  [$title,$asset,$freq] = $p;
  $due = date('Y-m-d', strtotime('-'.rand(1,10).' days'));
  $done = $due.' 08:00:00';
  ins($pdo, 'pm_am', [
    'asset_id' => $asset,
    'assigned_to' => $adminId,
    'title' => $title,
    'description' => 'UAT seed',
    'frequency_type' => $freq,
    'priority' => 'medium',
    'due_date' => $due,
    'status' => 'completed',
    'completed_at' => $done,
    'completed_by' => $adminId,
    'created_at' => $now,
    'updated_at' => $now,
  ]);
}
echo "inserted ".count($pms)." PM runs\n";
echo "UAT seed complete\n";
?>