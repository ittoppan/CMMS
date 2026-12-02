<?php
require_once __DIR__ . '/../../../src/config/db.php';
require_once __DIR__ . '/../../../src/auth.php';
header('Content-Type: application/json; charset=utf-8');
session_start();
if (!in_array(($_SERVER['REQUEST_METHOD'] ?? 'GET'), ['GET', 'HEAD', 'OPTIONS'], true)) {
    require_once __DIR__ . '/../../../src/csrf.php';
    enforceCsrf();
}

try {
    $pdo = getDb();
    requireLogin($pdo);
    if (($_SERVER['REQUEST_METHOD'] ?? 'GET') !== 'GET') { http_response_code(405); echo json_encode(['error' => 'Method not allowed']); return; }

    $year = isset($_GET['year']) ? (int)$_GET['year'] : (int)date('Y');

    // dashboard total cost (same aggregation as analytics_monthly cost tile, summed across months)
    $dashSql = "SELECT COALESCE(SUM(COALESCE(vmc.parts_cost,0) + r.cost_labor + r.cost_outsource),0) AS total
                FROM repair r LEFT JOIN v_maintenance_cost vmc ON vmc.repair_id = r.id
                WHERE YEAR(r.created_at) = ?";
    $dst = $pdo->prepare($dashSql); $dst->execute([$year]);
    $dashboardTotal = (float)($dst->fetch(PDO::FETCH_ASSOC)['total'] ?? 0);

    // summed per-WO cost
    $woSql = "SELECT r.id, r.work_order_no, COALESCE(vmc.parts_cost,0) AS parts_cost, r.cost_labor, r.cost_outsource
              FROM repair r LEFT JOIN v_maintenance_cost vmc ON vmc.repair_id = r.id
              WHERE YEAR(r.created_at) = ?";
    $wst = $pdo->prepare($woSql); $wst->execute([$year]);
    $woRows = $wst->fetchAll(PDO::FETCH_ASSOC);
    $summed = 0.0;
    $unrecorded = [];
    foreach ($woRows as $w) {
        $c = (float)$w['parts_cost'] + (float)$w['cost_labor'] + (float)$w['cost_outsource'];
        $summed += $c;
        if ($c <= 0) {
            $unrecorded[] = ['id' => (int)$w['id'], 'work_order_no' => $w['work_order_no']];
        }
    }

    $delta = round($dashboardTotal - $summed, 2);
    $ok = (abs($delta) < 0.005);

    // mismatches: WOs with unrecorded cost (cost gap), capped
    $mismatches = array_slice($unrecorded, 0, 50);

    echo json_encode([
        'status' => 'success', 'year' => $year,
        'dashboard_total_cost' => round($dashboardTotal, 2),
        'summed_wo_cost' => round($summed, 2),
        'delta' => $delta,
        'ok' => $ok,
        'wo_count' => count($woRows),
        'unrecorded_cost_count' => count($unrecorded),
        'mismatches' => $mismatches,
        'generated_at' => date('c'),
        'source_tables' => ['repair', 'v_maintenance_cost'],
    ], JSON_UNESCAPED_UNICODE);
} catch (Throwable $e) {
    api_safe_catch($e);
}
?>
