<?php
require_once __DIR__ . '/../../../src/config/db.php';
require_once __DIR__ . '/../../../src/auth.php';
require_once __DIR__ . '/../../../src/helpers/analytics_provenance.php';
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

    $kind = (string)($_GET['kind'] ?? 'cost');
    $year = isset($_GET['year']) ? (int)$_GET['year'] : (int)date('Y');
    $month = isset($_GET['month']) ? (int)$_GET['month'] : (int)date('n');
    $ym = (string)($_GET['ym'] ?? '');
    $status = (string)($_GET['status'] ?? 'overdue');

    $page = max(1, (int)($_GET['page'] ?? 1));
    $limit = (int)($_GET['limit'] ?? 50);
    if ($limit < 1) $limit = 50;
    if ($limit > 200) $limit = 200;
    $offset = ($page - 1) * $limit;

    $generatedAt = date('c');

    if ($kind === 'cost') {
        $countSql = "SELECT COUNT(*) AS c FROM repair r WHERE YEAR(r.created_at)=? AND MONTH(r.created_at)=?";
        $cst = $pdo->prepare($countSql); $cst->execute([$year, $month]);
        $total = (int)($cst->fetch(PDO::FETCH_ASSOC)['c'] ?? 0);

        $sql = "SELECT r.id, r.work_order_no, r.title, a.code AS asset_code,
                       r.cost_labor, r.cost_outsource, COALESCE(vmc.parts_cost,0) AS parts_cost,
                       r.created_at, r.status
                FROM repair r
                LEFT JOIN v_maintenance_cost vmc ON vmc.repair_id = r.id
                LEFT JOIN asset_registry a ON a.id = r.asset_id
                WHERE YEAR(r.created_at)=? AND MONTH(r.created_at)=?
                ORDER BY r.created_at DESC
                LIMIT ? OFFSET ?";
        $st = $pdo->prepare($sql);
        $st->execute([$year, $month, $limit, $offset]);
        $rows = $st->fetchAll(PDO::FETCH_ASSOC);

        $sumSql = "SELECT COALESCE(SUM(COALESCE(vmc.parts_cost,0) + r.cost_labor + r.cost_outsource),0) AS s
                   FROM repair r LEFT JOIN v_maintenance_cost vmc ON vmc.repair_id = r.id
                   WHERE YEAR(r.created_at)=? AND MONTH(r.created_at)=?";
        $sst = $pdo->prepare($sumSql); $sst->execute([$year, $month]);
        $sum = (float)($sst->fetch(PDO::FETCH_ASSOC)['s'] ?? 0);

        echo json_encode([
            'status' => 'success', 'kind' => 'cost', 'year' => $year, 'month' => $month,
            'page' => $page, 'limit' => $limit, 'total' => $total, 'sum' => $sum,
            'rows' => $rows, 'generated_at' => $generatedAt,
            'source_tables' => ['repair', 'v_maintenance_cost', 'asset_registry'],
        ], JSON_UNESCAPED_UNICODE);
        return;
    }

    if ($kind === 'downtime') {
        $countSql = "SELECT COUNT(*) AS c FROM repair r WHERE YEAR(r.created_at)=? AND MONTH(r.created_at)=? AND COALESCE(r.downtime_minutes,0) > 0";
        $cst = $pdo->prepare($countSql); $cst->execute([$year, $month]);
        $total = (int)($cst->fetch(PDO::FETCH_ASSOC)['c'] ?? 0);

        $sql = "SELECT r.id, r.work_order_no, r.title, a.code AS asset_code,
                       r.downtime_minutes, r.created_at, r.completed_at, r.status
                FROM repair r
                LEFT JOIN asset_registry a ON a.id = r.asset_id
                WHERE YEAR(r.created_at)=? AND MONTH(r.created_at)=? AND COALESCE(r.downtime_minutes,0) > 0
                ORDER BY r.downtime_minutes DESC
                LIMIT ? OFFSET ?";
        $st = $pdo->prepare($sql);
        $st->execute([$year, $month, $limit, $offset]);
        $rows = $st->fetchAll(PDO::FETCH_ASSOC);

        $sumSql = "SELECT COALESCE(SUM(r.downtime_minutes),0) AS s FROM repair r WHERE YEAR(r.created_at)=? AND MONTH(r.created_at)=? AND COALESCE(r.downtime_minutes,0) > 0";
        $sst = $pdo->prepare($sumSql); $sst->execute([$year, $month]);
        $sum = (int)($sst->fetch(PDO::FETCH_ASSOC)['s'] ?? 0);

        echo json_encode([
            'status' => 'success', 'kind' => 'downtime', 'year' => $year, 'month' => $month,
            'page' => $page, 'limit' => $limit, 'total' => $total, 'sum_minutes' => $sum,
            'rows' => $rows, 'generated_at' => $generatedAt,
            'source_tables' => ['repair', 'asset_registry'],
        ], JSON_UNESCAPED_UNICODE);
        return;
    }

    if ($kind === 'pm') {
        if ($status === 'overdue') {
            $where = "pm.status='pending' AND pm.due_date < CURDATE()";
        } elseif ($status === 'completed') {
            $where = "pm.status='completed'";
        } elseif ($status === 'pending') {
            $where = "pm.status='pending'";
        } else {
            $where = "1=1";
        }
        $yearFilter = $year > 0 ? " AND YEAR(pm.created_at)=? " : "";
        $params = [];
        if ($year > 0) $params[] = $year;

        $countSql = "SELECT COUNT(*) AS c FROM pm_am pm WHERE $where $yearFilter";
        $cst = $pdo->prepare($countSql); $cst->execute($params);
        $total = (int)($cst->fetch(PDO::FETCH_ASSOC)['c'] ?? 0);

        $sql = "SELECT pm.id, pm.asset_id, a.code AS asset_code, a.name AS asset_name,
                       pm.due_date, pm.completed_at, pm.status, pm.created_at
                FROM pm_am pm
                LEFT JOIN asset_registry a ON a.id = pm.asset_id
                WHERE $where $yearFilter
                ORDER BY pm.due_date ASC
                LIMIT ? OFFSET ?";
        $st = $pdo->prepare($sql);
        $exec = array_merge($params, [$limit, $offset]);
        $st->execute($exec);
        $rows = $st->fetchAll(PDO::FETCH_ASSOC);

        echo json_encode([
            'status' => 'success', 'kind' => 'pm', 'status_filter' => $status, 'year' => $year,
            'page' => $page, 'limit' => $limit, 'total' => $total,
            'rows' => $rows, 'generated_at' => $generatedAt,
            'source_tables' => ['pm_am', 'asset_registry'],
        ], JSON_UNESCAPED_UNICODE);
        return;
    }

    if ($kind === 'mtbf') {
        if ($ym === '' || !preg_match('/^\d{4}-\d{2}$/', $ym)) {
            $ym = sprintf('%d-%02d', $year, $month);
        }
        [$y, $m] = explode('-', $ym);
        $y = (int)$y; $m = (int)$m;

        $mtbfRow = null;
        try {
            $st = $pdo->prepare("SELECT * FROM mtbf_mttr WHERE year=? AND month=?");
            $st->execute([$y, $m]);
            $mtbfRow = $st->fetch(PDO::FETCH_ASSOC) ?: null;
        } catch (Throwable $e) { $mtbfRow = null; }

        // source failure WOs in that month
        $countSql = "SELECT COUNT(*) AS c FROM repair r WHERE YEAR(r.created_at)=? AND MONTH(r.created_at)=? AND (r.source_type='breakdown' OR r.rca_category IS NOT NULL)";
        $cst = $pdo->prepare($countSql); $cst->execute([$y, $m]);
        $total = (int)($cst->fetch(PDO::FETCH_ASSOC)['c'] ?? 0);

        $sql = "SELECT r.id, r.work_order_no, r.title, a.code AS asset_code,
                       r.created_at, r.completed_at, r.status, r.rca_category, r.source_type
                FROM repair r
                LEFT JOIN asset_registry a ON a.id = r.asset_id
                WHERE YEAR(r.created_at)=? AND MONTH(r.created_at)=? AND (r.source_type='breakdown' OR r.rca_category IS NOT NULL)
                ORDER BY r.created_at DESC
                LIMIT ? OFFSET ?";
        $st = $pdo->prepare($sql);
        $st->execute([$y, $m, $limit, $offset]);
        $rows = $st->fetchAll(PDO::FETCH_ASSOC);

        echo json_encode([
            'status' => 'success', 'kind' => 'mtbf', 'ym' => sprintf('%d-%02d', $y, $m),
            'mtbf_row' => $mtbfRow, 'page' => $page, 'limit' => $limit, 'total' => $total,
            'rows' => $rows, 'generated_at' => $generatedAt,
            'source_tables' => ['mtbf_mttr', 'repair', 'asset_registry'],
        ], JSON_UNESCAPED_UNICODE);
        return;
    }

    http_response_code(400);
    echo json_encode(['status' => 'error', 'error' => 'Unknown kind: ' . $kind]);
} catch (Throwable $e) {
    api_safe_catch($e);
}
?>
