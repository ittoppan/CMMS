<?php
if (!function_exists('setting_value')) {
    @require_once __DIR__ . '/settings.php';
}
if (!function_exists('getSettingValue')) {
    @require_once __DIR__ . '/notification.php';
}
/**
 * analytics_provenance.php — shared provenance envelope for analytics/KPI endpoints.
 *
 * Single source of truth for the "_provenance" + "data_quality" blocks returned by
 * analytics_monthly.php and kpi_dashboard.php, so definitions cannot drift between them.
 *
 * Usage:
 *   require_once __DIR__ . '/analytics_provenance.php';
 *   $provenance = analytics_provenance($pdo, [
 *       'endpoint' => 'analytics_monthly',
 *       'year'     => 2026,
 *   ]);
 *
 * Returns an array safe to merge into the JSON response as "_provenance".
 */
function analytics_provenance(PDO $pdo, array $params = []): array {
    $endpoint = (string)($params['endpoint'] ?? 'unknown');
    $year     = isset($params['year'])   ? (int)$params['year']   : (int)date('Y');
    $months   = isset($params['months']) ? (int)$params['months'] : 12;

    $warnDays = (int)(getSettingValue('stale_data_warn_days', '7') ?: 7);
    if ($warnDays < 1) $warnDays = 7;

    // Source row counts for the period
    $repairTotal = 0;
    $repairCostRecorded = 0;
    $repairDowntimeRecorded = 0;
    $repairCreatedMin = null;
    $repairCreatedMax = null;
    try {
        $st = $pdo->prepare("SELECT COUNT(*) AS c,
                                    SUM(CASE WHEN (COALESCE(cost_labor,0) + COALESCE(cost_outsource,0)) > 0 THEN 1 ELSE 0 END) AS cost_rec,
                                    SUM(CASE WHEN COALESCE(downtime_minutes,0) > 0 THEN 1 ELSE 0 END) AS dt_rec,
                                    MIN(created_at) AS mn, MAX(created_at) AS mx
                             FROM repair WHERE YEAR(created_at) = ?");
        $st->execute([$year]);
        $r = $st->fetch(PDO::FETCH_ASSOC) ?: [];
        $repairTotal = (int)($r['c'] ?? 0);
        $repairCostRecorded = (int)($r['cost_rec'] ?? 0);
        $repairDowntimeRecorded = (int)($r['dt_rec'] ?? 0);
        $repairCreatedMin = $r['mn'] ?? null;
        $repairCreatedMax = $r['mx'] ?? null;
    } catch (Throwable $e) { /* leave zeros */ }

    $pmTotal = 0; $pmCompleted = 0; $pmOnTime = 0; $pmOverdue = 0; $pmMax = null;
    try {
        $st = $pdo->prepare("SELECT COUNT(*) AS c,
                                    SUM(CASE WHEN status='completed' THEN 1 ELSE 0 END) AS comp,
                                    SUM(CASE WHEN status='completed' AND completed_at IS NOT NULL AND DATE(completed_at) <= due_date THEN 1 ELSE 0 END) AS ontime,
                                    SUM(CASE WHEN status='pending' AND due_date < CURDATE() THEN 1 ELSE 0 END) AS overdue,
                                    MAX(COALESCE(completed_at, created_at)) AS mx
                             FROM pm_am WHERE YEAR(created_at) = ?");
        $st->execute([$year]);
        $r = $st->fetch(PDO::FETCH_ASSOC) ?: [];
        $pmTotal = (int)($r['c'] ?? 0);
        $pmCompleted = (int)($r['comp'] ?? 0);
        $pmOnTime = (int)($r['ontime'] ?? 0);
        $pmOverdue = (int)($r['overdue'] ?? 0);
        $pmMax = $r['mx'] ?? null;
    } catch (Throwable $e) { /* leave zeros */ }

    $mtbfMonths = 0; $mtbfMax = null;
    try {
        $st = $pdo->prepare("SELECT COUNT(DISTINCT month) AS m, MAX(CONCAT(year,'-',LPAD(month,2,'0'))) AS mx FROM mtbf_mttr WHERE year = ?");
        $st->execute([$year]);
        $r = $st->fetch(PDO::FETCH_ASSOC) ?: [];
        $mtbfMonths = (int)($r['m'] ?? 0);
        $mtbfMax = $r['mx'] ?? null;
    } catch (Throwable $e) { /* leave zeros */ }

    $spareMax = null;
    try {
        $r = $pdo->query("SELECT MAX(updated_at) AS mx FROM spare_parts")->fetch(PDO::FETCH_ASSOC);
        $spareMax = $r['mx'] ?? null;
    } catch (Throwable $e) { /* leave null */ }

    // Freshness: newest row per source table
    $freshness = [
        'repair'    => $repairCreatedMax,
        'pm_am'     => $pmMax,
        'mtbf_mttr' => $mtbfMax,
        'spare_parts' => $spareMax,
    ];
    $staleTables = [];
    $now = time();
    foreach ($freshness as $tbl => $ts) {
        if ($ts === null) { $staleTables[] = $tbl . ' (no data)'; continue; }
        $ageDays = ($now - strtotime((string)$ts)) / 86400;
        if ($ageDays > $warnDays) $staleTables[] = $tbl;
    }

    $costCoveragePct = $repairTotal > 0 ? round($repairCostRecorded / $repairTotal * 100, 1) : 0.0;
    $downtimeCoveragePct = $repairTotal > 0 ? round($repairDowntimeRecorded / $repairTotal * 100, 1) : 0.0;
    $pmOnTimePct = $pmCompleted > 0 ? round($pmOnTime / $pmCompleted * 100, 1) : null;
    $mtbfCoveragePct = round($mtbfMonths / 12 * 100, 1);

    return [
        'endpoint'      => $endpoint,
        'generated_at'  => date('c'),
        'params'        => ['year' => $year, 'months' => $months],
        'source_tables' => ['repair', 'v_maintenance_cost', 'pm_am', 'mtbf_mttr', 'spare_parts', 'asset_registry', 'users'],
        'row_counts'    => [
            'repair'     => $repairTotal,
            'pm_am'      => $pmTotal,
            'mtbf_mttr_months' => $mtbfMonths,
        ],
        'freshness'     => $freshness,
        'stale_warning' => count($staleTables) > 0,
        'stale_tables'  => $staleTables,
        'stale_threshold_days' => $warnDays,
        'data_quality'  => [
            'repair_cost_coverage_pct'      => $costCoveragePct,
            'repair_cost_recorded'         => $repairCostRecorded,
            'repair_cost_total'            => $repairTotal,
            'repair_downtime_coverage_pct'  => $downtimeCoveragePct,
            'repair_downtime_recorded'     => $repairDowntimeRecorded,
            'pm_on_time_pct'               => $pmOnTimePct,
            'pm_completed'                 => $pmCompleted,
            'pm_overdue'                   => $pmOverdue,
            'mtbf_coverage_months'         => $mtbfMonths,
            'mtbf_coverage_pct'            => $mtbfCoveragePct,
            'note' => 'ตัวเลขทั้งหมดคำนวณจากข้อมูลจริงในตารางต้นทาง ไม่มีการประมาณค่า; ใบงานที่ยังไม่บันทึก cost/downtime จะไม่ถูกนับ',
        ],
    ];
}
?>
