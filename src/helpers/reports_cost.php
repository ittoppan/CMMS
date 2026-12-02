<?php
/* ═══════════ COST ═══════════ */

function rpt_build_cost(PDO $pdo, array $user, array $opts): array {
    $c = kpi_cost($pdo, $opts);
    $range = kpi_parse_range($opts);
    $w = rpt_repair_where($pdo, $opts);
    $rangeSql = kpi_range_sql($range, 'r.created_at');
    $params = array_merge($w['params'], $range ? [$range['start'], $range['end']] : []);

    $kpi = [
        rpt_kpi('total', 'ค่าใช้จ่ายรวม', round((float)$c['total'], 2), 'บาท', 'cyan', 'money'),
        rpt_kpi('labor', 'ค่าแรง', round((float)$c['labor'], 2), 'บาท', 'blue', 'money'),
        rpt_kpi('parts', 'ค่าอะไหล่ (บันทึก)', round((float)$c['parts'], 2), 'บาท', 'green', 'money'),
        rpt_kpi('material', 'ค่าวัสดุ (จากใบเบิก)', round((float)$c['material_cost'], 2), 'บาท', 'amber', 'money'),
        rpt_kpi('outsource', 'งานภายนอก', round((float)$c['outsource'], 2), 'บาท', 'red', 'money'),
    ];

    $monthly = rpt_cost_monthly($pdo, $w, $range, $params);
    $charts = [
        rpt_chart('monthly', 'แนวโน้มค่าใช้จ่ายรายเดือน', 'stacked', 'label', [
            ['key' => 'parts', 'name' => 'ค่าอะไหล่', 'tone' => 'primary'],
            ['key' => 'labor', 'name' => 'ค่าแรง', 'tone' => 'info'],
            ['key' => 'outsource', 'name' => 'งานภายนอก', 'tone' => 'warning'],
        ], $monthly),
        rpt_chart('top_asset', 'เครื่องจักรค่าใช้จ่ายสูงสุด', 'bar', 'label', [['key' => 'cost', 'name' => 'บาท', 'tone' => 'danger']],
            array_map(fn($r) => ['label' => ($r['code'] ?? '-'), 'cost' => (float)$r['cost']], array_slice($c['by_asset'], 0, 10))),
    ];

    $pg = rpt_page_params($opts);
    $groupBy = $pg['group_by'];
    if ($groupBy === 'department') {
        $sel = 'SELECT COALESCE(d.name, "ไม่ระบุ") AS dim_label, COUNT(*) AS cnt,
                COALESCE(SUM(COALESCE(r.cost_labor,0)),0) AS labor, COALESCE(SUM(COALESCE((SELECT COALESCE(SUM(quantity_used*unit_price),0) FROM repair_spare_parts WHERE repair_id=r.id),0)),0) AS parts,
                COALESCE(SUM(COALESCE(r.cost_outsource,0)),0) AS outsource
            FROM repair r LEFT JOIN departments d ON d.id = r.department_id' . $w['where'] . $rangeSql . '
            GROUP BY d.name ORDER BY (labor+parts+outsource) DESC LIMIT ' . $pg['limit'];
        $cols = [rpt_col('dim_label', 'แผนก', 'left', 'text'), rpt_col('cnt', 'ใบงาน', 'center', 'number'),
            rpt_col('labor', 'ค่าแรง', 'right', 'money'), rpt_col('parts', 'ค่าอะไหล่', 'right', 'money'), rpt_col('outsource', 'งานภายนอก', 'right', 'money')];
        $st = $pdo->prepare($sel);
        $st->execute($params);
        $rows = $st->fetchAll(PDO::FETCH_ASSOC);
        $table = ['columns' => $cols, 'rows' => $rows, 'total' => count($rows), 'page' => 0, 'page_size' => count($rows)];
    } elseif ($groupBy === 'technician') {
        $sel = 'SELECT COALESCE(u.full_name, "ไม่ระบุ") AS dim_label, COUNT(*) AS cnt,
                COALESCE(SUM(COALESCE(r.cost_labor,0)),0) AS labor, COALESCE(SUM(COALESCE((SELECT COALESCE(SUM(quantity_used*unit_price),0) FROM repair_spare_parts WHERE repair_id=r.id),0)),0) AS parts,
                COALESCE(SUM(COALESCE(r.cost_outsource,0)),0) AS outsource
            FROM repair r LEFT JOIN users u ON u.id = r.assigned_to' . $w['where'] . $rangeSql . '
            GROUP BY u.full_name ORDER BY (labor+parts+outsource) DESC LIMIT ' . $pg['limit'];
        $cols = [rpt_col('dim_label', 'ช่าง', 'left', 'text'), rpt_col('cnt', 'ใบงาน', 'center', 'number'),
            rpt_col('labor', 'ค่าแรง', 'right', 'money'), rpt_col('parts', 'ค่าอะไหล่', 'right', 'money'), rpt_col('outsource', 'งานภายนอก', 'right', 'money')];
        $st = $pdo->prepare($sel);
        $st->execute($params);
        $rows = $st->fetchAll(PDO::FETCH_ASSOC);
        $table = ['columns' => $cols, 'rows' => $rows, 'total' => count($rows), 'page' => 0, 'page_size' => count($rows)];
    } elseif ($groupBy === 'month') {
        $rows = array_map(fn($r) => ['dim_label' => $r['label'], 'cnt' => (int)$r['cnt'], 'labor' => $r['labor'], 'parts' => $r['parts'], 'outsource' => $r['outsource']], $monthly);
        $cols = [rpt_col('dim_label', 'เดือน', 'left', 'text'), rpt_col('cnt', 'ใบงาน', 'center', 'number'),
            rpt_col('labor', 'ค่าแรง', 'right', 'money'), rpt_col('parts', 'ค่าอะไหล่', 'right', 'money'), rpt_col('outsource', 'งานภายนอก', 'right', 'money')];
        $table = ['columns' => $cols, 'rows' => $rows, 'total' => count($rows), 'page' => 0, 'page_size' => count($rows)];
    } else {
        $sel = 'SELECT r.id, r.work_order_no, a.code AS asset_code, a.name AS asset_name,
                COALESCE(r.cost_labor,0) AS labor, COALESCE((SELECT COALESCE(SUM(quantity_used*unit_price),0) FROM repair_spare_parts WHERE repair_id=r.id),0) AS parts, COALESCE(r.cost_outsource,0) AS outsource,
                COALESCE(r.cost_labor,0)+COALESCE((SELECT COALESCE(SUM(quantity_used*unit_price),0) FROM repair_spare_parts WHERE repair_id=r.id),0)+COALESCE(r.cost_outsource,0) AS total,
                r.created_at
            FROM repair r LEFT JOIN asset_registry a ON a.id = r.asset_id' . $w['where'] . $rangeSql . '
            ORDER BY total DESC LIMIT ' . $pg['limit'] . ' OFFSET ' . $pg['offset'];
        $cols = [
            rpt_col('work_order_no', 'ใบสั่งงาน', 'left', 'link'),
            rpt_col('asset_code', 'เครื่องจักร', 'left', 'text'),
            rpt_col('labor', 'ค่าแรง', 'right', 'money'), rpt_col('parts', 'ค่าอะไหล่', 'right', 'money'),
            rpt_col('outsource', 'งานภายนอก', 'right', 'money'), rpt_col('total', 'รวม', 'right', 'money'),
            rpt_col('created_at', 'วันที่แจ้ง', 'center', 'datetime'),
        ];
        $st = $pdo->prepare($sel);
        $st->execute($params);
        $rows = $st->fetchAll(PDO::FETCH_ASSOC);
        foreach ($rows as &$r) $r['_href'] = '/repair/view?id=' . (int)$r['id'];
        unset($r);
        $cnt = $pdo->prepare('SELECT COUNT(*) FROM repair r' . $w['where'] . $rangeSql);
        $cnt->execute($params);
        $table = ['columns' => $cols, 'rows' => $rows, 'total' => (int)$cnt->fetchColumn(), 'page' => (int)($pg['offset'] / max(1, $pg['limit'])), 'page_size' => $pg['limit']];
    }

    return [
        'resource' => 'cost',
        'title_th' => 'รายงานค่าใช้จ่ายซ่อมบำรุง (Maintenance Cost)', 'title_en' => 'Maintenance Cost Report',
        'kpi' => $kpi, 'charts' => $charts, 'table' => $table,
        'groupByOptions' => [
            ['value' => 'asset', 'label' => 'ตามใบสั่งงาน'], ['value' => 'department', 'label' => 'ตามแผนก'],
            ['value' => 'technician', 'label' => 'ตามช่าง'], ['value' => 'month', 'label' => 'ตามเดือน'],
        ],
    ];
}

function rpt_cost_monthly(PDO $pdo, array $w, ?array $range, array $params): array {
    $rangeSql = kpi_range_sql($range, 'r.created_at');
    $st = $pdo->prepare('SELECT DATE_FORMAT(r.created_at, "%Y-%m") AS ym, COUNT(*) AS cnt,
            COALESCE(SUM(COALESCE((SELECT COALESCE(SUM(quantity_used*unit_price),0) FROM repair_spare_parts WHERE repair_id=r.id),0)),0) AS parts,
            COALESCE(SUM(COALESCE(r.cost_labor,0)),0) AS labor,
            COALESCE(SUM(COALESCE(r.cost_outsource,0)),0) AS outsource
        FROM repair r' . $w['where'] . $rangeSql . ' GROUP BY ym ORDER BY ym');
    $st->execute($params);
    $map = [];
    foreach ($st->fetchAll(PDO::FETCH_ASSOC) as $r) $map[$r['ym']] = $r;
    $out = [];
    foreach (rpt_month_buckets($range) as $ym => $b) {
        $r = $map[$ym] ?? ['cnt' => 0, 'parts' => 0, 'labor' => 0, 'outsource' => 0];
        $out[] = ['label' => $b['label'], 'cnt' => (int)$r['cnt'], 'parts' => (float)$r['parts'], 'labor' => (float)$r['labor'], 'outsource' => (float)$r['outsource']];
    }
    return $out;
}

/* ═══════════ DOWNTIME ═══════════ */

function rpt_build_downtime(PDO $pdo, array $user, array $opts): array {
    $d = kpi_downtime($pdo, $opts);
    $core = kpi_core_metrics($pdo, $opts);
    $range = kpi_parse_range($opts);
    $w = rpt_repair_where($pdo, $opts);
    $rangeSql = kpi_range_sql($range, 'r.created_at');
    $params = array_merge($w['params'], $range ? [$range['start'], $range['end']] : []);

    $hours = round(((float)($d['total_minutes'] ?? 0)) / 60, 1);
    $kpi = [
        rpt_kpi('total', 'เวลาหยุดรวม', $hours, 'ชม.', 'amber', 'number'),
        rpt_kpi('events', 'รอบที่หยุด', (int)($d['events'] ?? 0), 'ครั้ง', '', 'number'),
        rpt_kpi('critical', 'Downtime เครื่องวิกฤต', round(((float)($core['critical_asset_downtime_minutes'] ?? 0)) / 60, 1), 'ชม.', 'red', 'number'),
        rpt_kpi('mttr', 'MTTR (เวลาซ่อมเฉลี่ย)', $core['mttr_hours'], 'ชม.', 'blue', 'number'),
        rpt_kpi('avy', 'เฉลี่ยต่อรอบ', (int)($d['events'] ?? 0) > 0 ? round(((float)($d['total_minutes'] ?? 0)) / (int)$d['events'], 0) : null, 'นาที/ครั้ง', '', 'number'),
    ];

    $monthlyMap = [];
    $st = $pdo->prepare('SELECT DATE_FORMAT(r.created_at, "%Y-%m") AS ym, COALESCE(SUM(COALESCE(r.downtime_minutes,0)),0) AS minutes FROM repair r' . $w['where'] . $rangeSql . ' GROUP BY ym');
    $st->execute($params);
    foreach ($st->fetchAll(PDO::FETCH_ASSOC) as $r) $monthlyMap[$r['ym']] = (float)$r['minutes'];
    $monthly = [];
    foreach (rpt_month_buckets($range) as $ym => $b) $monthly[] = ['label' => $b['label'], 'hours' => round(($monthlyMap[$ym] ?? 0) / 60, 1)];

    $charts = [
        rpt_chart('monthly', 'Downtime รายเดือน (ชม.)', 'bar', 'label', [['key' => 'hours', 'name' => 'ชั่วโมง', 'tone' => 'danger']], $monthly),
        rpt_chart('asset', 'เครื่องจักร Downtime สูงสุด', 'bar', 'label', [['key' => 'dt', 'name' => 'ชั่วโมง', 'tone' => 'warning']],
            array_map(fn($r) => ['label' => ($r['code'] ?? '-'), 'dt' => round((float)$r['dt'] / 60, 1)], array_slice($d['by_asset'], 0, 10))),
        rpt_chart('failure', 'แยกตามประเภทความเสียหาย', 'bar', 'label', [['key' => 'dt', 'name' => 'ชั่วโมง', 'tone' => 'info']],
            array_map(fn($r) => ['label' => ($r['failure_code'] ?? $r['failure_name'] ?? '-'), 'dt' => round((float)$r['dt'] / 60, 1)], array_slice($d['by_failure_type'], 0, 8))),
    ];

    $pg = rpt_page_params($opts);
    $groupBy = $pg['group_by'];
    if ($groupBy === 'asset') {
        $st = $pdo->prepare('SELECT a.id AS asset_id, a.code AS code, a.name AS name, COALESCE(SUM(COALESCE(r.downtime_minutes,0)),0) AS minutes,
                SUM(CASE WHEN r.downtime_minutes > 0 THEN 1 ELSE 0 END) AS events
            FROM repair r LEFT JOIN asset_registry a ON a.id = r.asset_id' . $w['where'] . $rangeSql . '
            GROUP BY a.id, a.code, a.name HAVING minutes > 0 ORDER BY minutes DESC LIMIT ' . $pg['limit'] . ' OFFSET ' . $pg['offset']);
        $st->execute($params);
        $rows = $st->fetchAll(PDO::FETCH_ASSOC);
        foreach ($rows as &$r) { $r['dt_hours'] = round((float)$r['minutes'] / 60, 1); $r['_href'] = '/reports/downtime?asset_id=' . (int)($r['asset_id'] ?? 0); }
        unset($r);
        $cols = [rpt_col('code', 'รหัสเครื่อง', 'left', 'link'), rpt_col('name', 'ชื่อ', 'left', 'text'),
            rpt_col('events', 'รอบที่หยุด', 'center', 'number'), rpt_col('dt_hours', 'Downtime (ชม.)', 'right', 'hours')];
        $table = ['columns' => $cols, 'rows' => $rows, 'total' => count($rows), 'page' => 0, 'page_size' => count($rows)];
    } else {
        $sel = 'SELECT r.id, r.work_order_no, a.code AS asset_code, a.name AS asset_name, r.title,
                ROUND(COALESCE(r.downtime_minutes,0)/60,2) AS dt_hours,
                fc.code AS failure_code, fc.name AS failure_name, r.rca_category AS root_cause,
                LEFT(r.description, 120) AS maintenance_action, r.created_at, r.status
            FROM repair r
            LEFT JOIN asset_registry a ON a.id = r.asset_id
            LEFT JOIN failure_codes fc ON fc.id = r.failure_code_id' . $w['where'] . ' AND r.downtime_minutes > 0' . $rangeSql . '
            ORDER BY r.downtime_minutes DESC LIMIT ' . $pg['limit'] . ' OFFSET ' . $pg['offset'];
        $st = $pdo->prepare($sel);
        $st->execute($params);
        $rows = $st->fetchAll(PDO::FETCH_ASSOC);
        foreach ($rows as &$r) $r['_href'] = '/repair/view?id=' . (int)$r['id'];
        unset($r);
        $cnt = $pdo->prepare('SELECT COUNT(*) FROM repair r' . $w['where'] . ' AND r.downtime_minutes > 0' . $rangeSql);
        $cnt->execute($params);
        $cols = [
            rpt_col('work_order_no', 'ใบสั่งงาน', 'left', 'link'),
            rpt_col('asset_code', 'เครื่องจักร', 'left', 'text'),
            rpt_col('title', 'หัวข้อ', 'left', 'text'),
            rpt_col('dt_hours', 'Downtime (ชม.)', 'right', 'hours'),
            rpt_col('failure_code', 'Failure Code', 'center', 'text'),
            rpt_col('root_cause', 'Root Cause', 'left', 'text'),
            rpt_col('maintenance_action', 'การแก้ไข', 'left', 'text'),
            rpt_col('created_at', 'วันที่แจ้ง', 'center', 'datetime'),
        ];
        $table = ['columns' => $cols, 'rows' => $rows, 'total' => (int)$cnt->fetchColumn(), 'page' => (int)($pg['offset'] / max(1, $pg['limit'])), 'page_size' => $pg['limit']];
    }

    return [
        'resource' => 'downtime',
        'title_th' => 'รายงาน Downtime / เวลาหยุดเครื่องจักร', 'title_en' => 'Downtime Report',
        'kpi' => $kpi, 'charts' => $charts, 'table' => $table,
        'groupByOptions' => [
            ['value' => 'work_order', 'label' => 'ตามใบสั่งงาน'], ['value' => 'asset', 'label' => 'ตามเครื่องจักร'],
        ],
    ];
}

/* ═══════════ TECHNICIANS ═══════════ */

function rpt_build_technicians(PDO $pdo, array $user, array $opts): array {
    $range = kpi_parse_range($opts);
    $rangeSql = kpi_range_sql($range, 'r.created_at');
    $params = $range ? [$range['start'], $range['end']] : [];

    $techSt = $pdo->query('SELECT id, full_name FROM users WHERE is_active = 1 AND (role_id IN (3,7) OR LOWER(role) IN ("technician","operate","foreman")) ORDER BY full_name')->fetchAll(PDO::FETCH_ASSOC);
    $techIds = array_column($techSt, 'id');
    $idList = $techIds ? implode(',', array_map('intval', $techIds)) : '0';

    $doneSql = kpi_range_sql($range, 'r.completed_at');
    $safeRange = $range ? ' AND r.created_at BETWEEN ? AND ?' : '';
    $safeDone = $range ? ' AND r.completed_at BETWEEN ? AND ?' : '';
    $safeParams = $range ? [$range['start'], $range['end']] : [];

    $sel = 'SELECT r.assigned_to AS uid, u.full_name,
            COUNT(*) AS assigned,
            SUM(CASE WHEN r.status IN ("closed","verified","done","completed","resolved") OR r.completed_at IS NOT NULL THEN 1 ELSE 0 END) AS done,
            SUM(CASE WHEN r.status NOT IN ("closed","cancelled","rejected","draft","done","skipped","verified") THEN 1 ELSE 0 END) AS workload_open,
            ROUND(AVG(CASE WHEN r.response_time_minutes > 0 THEN r.response_time_minutes END),0) AS avg_response_min,
            ROUND(AVG(CASE WHEN r.repair_time_minutes > 0 THEN r.repair_time_minutes END),0) AS avg_repair_min,
            COALESCE(SUM(COALESCE(r.downtime_minutes,0)),0) AS dt_minutes
        FROM repair r
        LEFT JOIN users u ON u.id = r.assigned_to
        WHERE r.assigned_to IN (' . $idList . ')' . $safeRange . '
        GROUP BY r.assigned_to, u.full_name';
    $st = $pdo->prepare($sel);
    $st->execute($safeParams);
    $agg = $st->fetchAll(PDO::FETCH_ASSOC);
    $byId = [];
    foreach ($agg as $r) $byId[(int)$r['uid']] = $r;

    // overdue — ใช้ kpi_is_overdue เดียวกับระบบ (ดึงเฉพาะใบที่ยังไม่จบ)
    $odList = $pdo->prepare('SELECT id, status, created_at, sla_due_at, estimated_completion_date, planned_end_at, assigned_to FROM repair WHERE assigned_to IN (' . $idList . ')' . $safeRange);
    $odList->execute($safeParams);
    $overdue = [];
    foreach ($odList->fetchAll(PDO::FETCH_ASSOC) as $r) {
        if (kpi_is_overdue($r)) $overdue[(int)$r['assigned_to']] = ($overdue[(int)$r['assigned_to']] ?? 0) + 1;
    }

    // PM + inspection completion
    $pmDone = $pdo->query('SELECT assigned_to, COUNT(*) AS cnt FROM pm_am WHERE status = "completed" AND assigned_to IS NOT NULL GROUP BY assigned_to')->fetchAll(PDO::FETCH_ASSOC);
    $pmMap = [];
    foreach ($pmDone as $r) $pmMap[(int)$r['assigned_to']] = (int)$r['cnt'];
    $inspDone = $pdo->query('SELECT inspector_id, COUNT(*) AS cnt FROM inspection_schedules WHERE status = "completed" AND inspector_id IS NOT NULL GROUP BY inspector_id')->fetchAll(PDO::FETCH_ASSOC);
    $inspMap = [];
    foreach ($inspDone as $r) $inspMap[(int)$r['inspector_id']] = (int)$r['cnt'];

    $rows = [];
    $tot = ['assigned' => 0, 'done' => 0, 'overdue' => 0];
    foreach ($techSt as $t) {
        $id = (int)$t['id'];
        $a = $byId[$id] ?? null;
        $assigned = (int)($a['assigned'] ?? 0);
        $done = (int)($a['done'] ?? 0);
        $od = (int)($overdue[$id] ?? 0);
        $tot['assigned'] += $assigned;
        $tot['done'] += $done;
        $tot['overdue'] += $od;
        $rows[] = [
            'name' => (string)($a['full_name'] ?? $t['full_name']),
            'assigned' => $assigned,
            'done' => $done,
            'overdue' => $od,
            'workload_open' => (int)($a['workload_open'] ?? 0),
            'avg_response_min' => isset($a['avg_response_min']) && $a['avg_response_min'] !== null ? (int)$a['avg_response_min'] : null,
            'avg_repair_min' => isset($a['avg_repair_min']) && $a['avg_repair_min'] !== null ? (int)$a['avg_repair_min'] : null,
            'pm_done' => (int)($pmMap[$id] ?? 0),
            'inspection_done' => (int)($inspMap[$id] ?? 0),
            'downtime_hours' => round(((float)($a['dt_minutes'] ?? 0)) / 60, 1),
        ];
    }
    usort($rows, fn($x, $y) => $y['assigned'] <=> $x['assigned']);

    $avgResp = null;
    $st = $pdo->prepare('SELECT ROUND(AVG(CASE WHEN response_time_minutes > 0 THEN response_time_minutes END)) FROM repair WHERE assigned_to IN (' . $idList . ')' . $safeRange);
    $st->execute($safeParams);
    $avgResp = $st->fetchColumn();

    $kpi = [
        rpt_kpi('techs', 'ช่างทั้งหมด', count($rows), 'คน', '', 'number'),
        rpt_kpi('assigned', 'งานที่มอบหมาย', $tot['assigned'], 'ใบ', 'blue', 'number'),
        rpt_kpi('completed', 'งานเสร็จ', $tot['done'], 'ใบ', 'green', 'number'),
        rpt_kpi('overdue', 'งานค้างเกินกำหนด', $tot['overdue'], 'ใบ', $tot['overdue'] > 0 ? 'red' : '', 'number'),
        rpt_kpi('avg_response', 'เวลาตอบสนองเฉลี่ย', $avgResp !== null ? (int)$avgResp : null, 'นาที', '', 'number'),
    ];

    $charts = [
        rpt_chart('workload', 'ภาระงานค้างรายช่าง', 'bar', 'label', [['key' => 'open', 'name' => 'ใบ', 'tone' => 'primary']],
            array_map(fn($r) => ['label' => $r['name'], 'open' => (int)$r['workload_open']], array_slice(array_filter($rows, fn($r) => $r['workload_open'] > 0), 0, 10))),
        rpt_chart('repair', 'เวลาซ่อมเฉลี่ยรายช่าง (นาที)', 'bar', 'label', [['key' => 'v', 'name' => 'นาที', 'tone' => 'info']],
            array_map(fn($r) => ['label' => $r['name'], 'v' => (int)$r['avg_repair_min']], array_filter($rows, fn($r) => $r['avg_repair_min'] !== null))),
    ];

    $cols = [
        rpt_col('name', 'ช่าง', 'left', 'text'),
        rpt_col('assigned', 'งานที่มอบหมาย', 'center', 'number'),
        rpt_col('done', 'เสร็จแล้ว', 'center', 'number'),
        rpt_col('overdue', 'เกินกำหนด', 'center', 'number'),
        rpt_col('workload_open', 'ภาระงานค้าง', 'center', 'number'),
        rpt_col('avg_response_min', 'ตอบสนองเฉลี่ย (นาที)', 'right', 'number'),
        rpt_col('avg_repair_min', 'ซ่อมเฉลี่ย (นาที)', 'right', 'number'),
        rpt_col('pm_done', 'PM เสร็จ', 'center', 'number'),
        rpt_col('inspection_done', 'ตรวจเสร็จ', 'center', 'number'),
        rpt_col('downtime_hours', 'Downtime (ชม.)', 'right', 'hours'),
    ];

    return [
        'resource' => 'technicians',
        'title_th' => 'รายงานสมรรถนะช่างซ่อมบำรุง (Operational Performance)', 'title_en' => 'Technician Performance Report',
        'kpi' => $kpi, 'charts' => $charts,
        'table' => ['columns' => $cols, 'rows' => $rows, 'total' => count($rows), 'page' => 0, 'page_size' => count($rows)],
        'note' => 'ข้อมูลนี้คือ Operational Performance สำหรับผู้บริหารใช้ประเมินภาพรวมร่วมกับ Workload และความซับซ้อนของงาน ห้ามใช้เป็นเครื่องลงโทษรายบุคคลอัตโนมัติ',
    ];
}

/* ═══════════ SLA ═══════════ */

function rpt_build_sla(PDO $pdo, array $user, array $opts): array {
    $core = kpi_core_metrics($pdo, $opts);
    $alerts = kpi_alerts($pdo, $opts);
    $range = kpi_parse_range($opts);
    $w = rpt_repair_where($pdo, $opts);
    $doneSql = kpi_range_sql($range, 'r.completed_at');
    $params = array_merge($w['params'], $range ? [$range['start'], $range['end']] : []);

    $br = 0;
    $st = $pdo->prepare('SELECT r.completed_at, COALESCE(r.sla_due_at, r.estimated_completion_date, r.planned_end_at) AS due FROM repair r' . $w['where'] . ' AND r.completed_at IS NOT NULL' . $doneSql);
    $st->execute($params);
    foreach ($st->fetchAll(PDO::FETCH_ASSOC) as $r) {
        if (!$r['due']) continue;
        if (strtotime((string)$r['completed_at']) > strtotime((string)$r['due'])) $br++;
    }

    $resSql = 'SELECT ROUND(AVG(TIMESTAMPDIFF(MINUTE, r.created_at, r.completed_at)),1) FROM repair r' . $w['where'] . ' AND r.completed_at IS NOT NULL' . $doneSql;
    $st = $pdo->prepare($resSql);
    $st->execute($params);
    $avgRes = $st->fetchColumn();

    $kpi = [
        rpt_kpi('compliance', 'SLA Compliance (ปิดทันกำหนด)', $core['sla_compliance_pct'], '%', 'green', 'pct'),
        rpt_kpi('at_risk', 'ตามเสี่ยง (due ใน 24 ชม.)', (int)($alerts['sla_at_risk'] ?? 0), 'ใบ', (int)($alerts['sla_at_risk'] ?? 0) > 0 ? 'amber' : '', 'number'),
        rpt_kpi('breached', 'เกินกำหนด (Breached)', $br, 'ใบ', $br > 0 ? 'red' : '', 'number'),
        rpt_kpi('avg_response', 'เวลาตอบสนองเฉลี่ย', $core['avg_response_minutes'], 'นาที', 'blue', 'number'),
        rpt_kpi('avg_resolution', 'เวลาสำเร็จงานเฉลี่ย', $avgRes !== null ? (float)$avgRes : null, 'นาที', '', 'number'),
    ];

    $dim = (string)($_GET['dim'] ?? 'priority');
    $dimExpr = [
        'priority' => 'r.priority',
        'department' => 'COALESCE(d.name, "ไม่ระบุ")',
        'asset' => 'COALESCE(a.code, "ไม่ระบุ")',
        'technician' => 'COALESCE(u.full_name, "ไม่ระบุ")',
        'month' => 'DATE_FORMAT(r.completed_at, "%Y-%m")',
    ][$dim] ?? 'r.priority';
    $join = ' LEFT JOIN departments d ON d.id = r.department_id LEFT JOIN asset_registry a ON a.id = r.asset_id LEFT JOIN users u ON u.id = r.assigned_to';

    $sel = 'SELECT ' . $dimExpr . ' AS dim_label,
            COUNT(*) AS done_total,
            SUM(CASE WHEN r.completed_at <= COALESCE(r.sla_due_at, r.estimated_completion_date, r.planned_end_at) THEN 1 ELSE 0 END) AS on_time,
            SUM(CASE WHEN r.completed_at > COALESCE(r.sla_due_at, r.estimated_completion_date, r.planned_end_at) THEN 1 ELSE 0 END) AS breached,
            ROUND(AVG(CASE WHEN r.response_time_minutes > 0 THEN r.response_time_minutes END),0) AS avg_response_min,
            ROUND(AVG(CASE WHEN r.completed_at IS NOT NULL THEN TIMESTAMPDIFF(MINUTE, r.created_at, r.completed_at) END),0) AS avg_resolution_min
        FROM repair r' . $join . $w['where'] . ' AND r.completed_at IS NOT NULL' . $doneSql . '
        GROUP BY dim_label ORDER BY done_total DESC';
    $st = $pdo->prepare($sel);
    $st->execute($params);
    $rows = $st->fetchAll(PDO::FETCH_ASSOC);
    foreach ($rows as &$r) {
        $r['compliance_pct'] = (int)$r['done_total'] > 0 ? round(100 * (int)$r['on_time'] / (int)$r['done_total'], 1) : null;
    }
    unset($r);

    $cols = [
        rpt_col('dim_label', 'กลุ่ม', 'left', 'text'),
        rpt_col('done_total', 'ปิดงาน', 'center', 'number'),
        rpt_col('on_time', 'ทันกำหนด', 'center', 'number'),
        rpt_col('breached', 'เกินกำหนด', 'center', 'number'),
        rpt_col('compliance_pct', 'Compliance (%)', 'center', 'pct'),
        rpt_col('avg_response_min', 'ตอบสนองเฉลี่ย (นาที)', 'right', 'number'),
        rpt_col('avg_resolution_min', 'สำเร็จเฉลี่ย (นาที)', 'right', 'number'),
    ];

    $monthly = [];
    $st = $pdo->prepare('SELECT DATE_FORMAT(r.completed_at, "%Y-%m") AS ym,
            COUNT(*) AS total,
            SUM(CASE WHEN r.completed_at <= COALESCE(r.sla_due_at, r.estimated_completion_date, r.planned_end_at) THEN 1 ELSE 0 END) AS on_time
        FROM repair r' . $w['where'] . ' AND r.completed_at IS NOT NULL' . $doneSql . ' GROUP BY ym ORDER BY ym');
    $st->execute($params);
    foreach ($st->fetchAll(PDO::FETCH_ASSOC) as $r) {
        [$y, $m] = array_map('intval', explode('-', $r['ym']));
        $monthly[] = ['label' => __rpt_month_th((string)$m) . ' ' . $y, 'value' => (int)$r['total'] > 0 ? round(100 * (int)$r['on_time'] / (int)$r['total'], 1) : 0];
    }
    $charts = [
        rpt_chart('monthly', 'SLA Compliance รายเดือน (%)', 'line', 'label', [['key' => 'value', 'name' => '%', 'tone' => 'success']], $monthly),
    ];

    return [
        'resource' => 'sla',
        'title_th' => 'รายงานการปฏิบัติตาม SLA', 'title_en' => 'SLA Report',
        'kpi' => $kpi, 'charts' => $charts,
        'table' => ['columns' => $cols, 'rows' => $rows, 'total' => count($rows), 'page' => 0, 'page_size' => count($rows)],
        'dimOptions' => [
            ['value' => 'priority', 'label' => 'ตามความสำคัญ'], ['value' => 'department', 'label' => 'ตามแผนก'],
            ['value' => 'asset', 'label' => 'ตามเครื่องจักร'], ['value' => 'technician', 'label' => 'ตามช่าง'],
            ['value' => 'month', 'label' => 'ตามเดือน'],
        ],
        'note' => 'นิยามเดียวกับ Dashboard: due = COALESCE(sla_due_at, estimated_completion_date, planned_end_at); compliance = ปิดงานทันกำหนด ÷ งานปิดทั้งหมดในช่วง',
    ];
}

/* ═══════════ MTTR / MTBF ═══════════ */

function rpt_build_mttr_mtbf(PDO $pdo, array $user, array $opts): array {
    $core = kpi_core_metrics($pdo, $opts);
    $latest = $pdo->query("SELECT year, month, ROUND(AVG(mtbf_hours),1) AS mtbf, ROUND(AVG(mttr_minutes),1) AS mttr,
            SUM(total_failures) AS failures, SUM(total_downtime_minutes) AS downtime
        FROM mtbf_mttr GROUP BY year, month ORDER BY year DESC, month DESC LIMIT 1")->fetch() ?: null;
    $trend = $pdo->query("SELECT CONCAT(year, '-', LPAD(month, 2, '0')) AS ym,
            ROUND(AVG(mtbf_hours),1) AS mtbf, ROUND(AVG(mttr_minutes),1) AS mttr
        FROM mtbf_mttr GROUP BY year, month ORDER BY year ASC, month ASC LIMIT 12")->fetchAll(PDO::FETCH_ASSOC);
    foreach ($trend as &$t) {
        [$y, $m] = explode('-', $t['ym']);
        $t['label'] = __rpt_month_th($m) . ' ' . $y;
    }
    unset($t);

    $kpi = [
        rpt_kpi('mtbf', 'MTBF (เฉลี่ย 180 วัน)', $core['mtbf_hours'], 'ชม.', 'green', 'number'),
        rpt_kpi('mttr', 'MTTR (เฉลี่ย)', $core['mttr_hours'], 'ชม.', 'blue', 'number'),
        rpt_kpi('mtbf_latest', 'MTBF รายเดือนล่าสุด', ($latest['mtbf'] ?? null) !== null ? (float)$latest['mtbf'] : null, 'ชม.', '', 'number'),
        rpt_kpi('mttr_latest', 'MTTR รายเดือนล่าสุด', ($latest['mttr'] ?? null) !== null ? (float)$latest['mttr'] : null, 'นาที', '', 'number'),
        rpt_kpi('failures', 'จำนวนเหตุการณ์ล่าสุด', (int)($latest['failures'] ?? 0), 'ครั้ง', '', 'number'),
        rpt_kpi('downtime', 'Downtime ล่าสุด', round(((float)($latest['downtime'] ?? 0)) / 60, 1), 'ชม.', 'amber', 'number'),
    ];

    $charts = [
        rpt_chart('trend', 'แนวโน้ม MTBF / MTTR รายเดือน (ข้อมูล mtbf_mttr)', 'composed', 'label', [
            ['key' => 'mtbf', 'name' => 'MTBF (ชม.)', 'tone' => 'primary', 'axis' => 'l'],
            ['key' => 'mttr', 'name' => 'MTTR (นาที)', 'tone' => 'danger', 'axis' => 'r'],
        ], $trend),
    ];

    $year = (int)($_GET['year'] ?? date('Y'));
    $sel = 'SELECT m.asset_id, a.code, a.name,
            COALESCE(SUM(m.operating_hours),0) AS operating_hours,
            COALESCE(SUM(m.total_failures),0) AS failures,
            COALESCE(SUM(m.total_downtime_minutes),0) AS dt_min,
            ROUND(AVG(m.mtbf_hours),1) AS mtbf, ROUND(AVG(m.mttr_minutes),1) AS mttr
        FROM mtbf_mttr m LEFT JOIN asset_registry a ON a.id = m.asset_id
        WHERE m.year = ? GROUP BY m.asset_id, a.code, a.name ORDER BY failures DESC LIMIT 50';
    $st = $pdo->prepare($sel);
    $st->execute([$year]);
    $rows = $st->fetchAll(PDO::FETCH_ASSOC);
    foreach ($rows as &$r) {
        $op = (float)$r['operating_hours'];
        $dt = (float)$r['dt_min'];
        $r['availability_pct'] = round(($op + $dt) > 0 ? 100 * $op / ($op + $dt) : 0, 2);
        $r['dt_hours'] = round($dt / 60, 1);
        $r['mtbf_text'] = $r['mtbf'] !== null ? $r['mtbf'] : '-';
    }
    unset($r);

    $cols = [
        rpt_col('code', 'รหัสเครื่อง', 'left', 'text'),
        rpt_col('name', 'ชื่อ', 'left', 'text'),
        rpt_col('operating_hours', 'ชั่วโมงเดินเครื่อง', 'right', 'number'),
        rpt_col('failures', 'จำนวนเสีย', 'center', 'number'),
        rpt_col('mtbf', 'MTBF (ชม.)', 'right', 'number'),
        rpt_col('mttr', 'MTTR (นาที)', 'right', 'number'),
        rpt_col('dt_hours', 'Downtime (ชม.)', 'right', 'hours'),
        rpt_col('availability_pct', 'ความพร้อมใช้งาน (%)', 'center', 'pct'),
    ];

    return [
        'resource' => 'mttr-mtbf',
        'title_th' => 'รายงานความเชื่อถือได้ของเครื่องจักร (MTTR / MTBF)', 'title_en' => 'MTTR / MTBF Reliability Report',
        'kpi' => $kpi, 'charts' => $charts,
        'table' => ['columns' => $cols, 'rows' => $rows, 'total' => count($rows), 'page' => 0, 'page_size' => count($rows)],
        'year' => $year,
        'note' => 'MTTR = AVG(repair_time_minutes)/60 ชม. (งานปิด 30 วัน/ตามช่วง), MTBF = ค่าเฉลี่ยช่วงระหว่างรอบซ่อมของเครื่องเดียวกัน (breakdown, 180 วัน) — สูตรเดียวกับ Dashboard',
    ];
}

/* ───────────────────────── 4. Export ───────────────────────── */

/** คอลัมน์ที่ต้องการส่งออก (รองรับ type ต่าง ๆ → ลำดับ/หัวเรื่องของ CSV/XLSX) */
function rpt_export_columns(array $table): array {
    if (!$table || empty($table['columns'])) return [];
    $out = [];
    foreach ($table['columns'] as $c) {
        if ($c['key'] === '_href') continue;
        $out[] = $c;
    }
    return $out;
}

function rpt_export_rows(array $rows, array $cols): array {
    $out = [];
    foreach ($rows as $r) {
        $row = [];
        foreach ($cols as $c) {
            $k = $c['key'];
            $v = $r[$k] ?? null;
            if ($v === null) { $row[] = ''; continue; }
            switch ($c['type'] ?? 'text') {
                case 'money': $row[] = rpt_num($v); break;
                case 'pct':   $row[] = rpt_num($v) . '%'; break;
                case 'hours': $row[] = rpt_num($v); break;
                case 'datetime':
                case 'date':  $row[] = $v; break;
                default: $row[] = $v;
            }
        }
        $out[] = $row;
    }
    return $out;
}

function rpt_num($v): string {
    return is_numeric($v) ? rtrim(rtrim(number_format((float)$v, 2, '.', ''), '0'), '.') : (string)$v;
}

/** CSV แบบ stream ฝั่ง server — เคารพ scope/filters เดียวกับตอนแสดงผล */
function rpt_export_csv(PDO $pdo, array $user, string $resource, array $opts, string $titleTh): void {
    $data = rpt_dispatch($pdo, $user, $resource, $opts);
    $table = $data['table'] ?? null;
    if (!$table) {
        http_response_code(400);
        header('Content-Type: application/json; charset=utf-8');
        echo json_encode(['error' => 'รายงานนี้ไม่มีตารางสำหรับส่งออก'], JSON_UNESCAPED_UNICODE);
        exit;
    }
    $cols = rpt_export_columns($table);
    $rows = rpt_export_rows($table['rows'], $cols);
    rpt_log_audit($pdo, (int)$user['id'], $user['full_name'] ?? '', $resource, 'csv', count($rows));

    header('Content-Type: text/csv; charset=utf-8');
    $rangeTag = (!empty($opts['range_start']) || !empty($opts['range_end'])) ? '_' . (string)($opts['range_start'] ?? '') . '_' . (string)($opts['range_end'] ?? '') : '';
    header('Content-Disposition: attachment; filename="' . $resource . $rangeTag . '_' . date('Ymd_His') . '.csv"');
    $out = fopen('php://output', 'w');
    fprintf($out, chr(0xEF) . chr(0xBB) . chr(0xBF));
    fputcsv($out, array_column($cols, 'label'));
    foreach ($rows as $row) fputcsv($out, $row);
    fclose($out);
    exit;
}

function rpt_export_xlsx(PDO $pdo, array $user, string $resource, array $opts, string $titleTh): void {
    $data = rpt_dispatch($pdo, $user, $resource, $opts);
    $table = $data['table'] ?? null;
    if (!$table) {
        http_response_code(400);
        header('Content-Type: application/json; charset=utf-8');
        echo json_encode(['error' => 'รายงานนี้ไม่มีตารางสำหรับส่งออก'], JSON_UNESCAPED_UNICODE);
        exit;
    }
    $cols = rpt_export_columns($table);
    $headers = array_column($cols, 'label');
    $rows = rpt_export_rows($table['rows'], $cols);
    rpt_log_audit($pdo, (int)$user['id'], $user['full_name'] ?? '', $resource, 'xlsx', count($rows));
    $rangeTag = (!empty($opts['range_start']) || !empty($opts['range_end'])) ? '_' . (string)($opts['range_start'] ?? '') . '_' . (string)($opts['range_end'] ?? '') : '';
    xlsx_download($resource . $rangeTag . '_' . date('Ymd_His') . '.xlsx', $headers, $rows);
}

/* ───────────────────────── 5. Dispatch ───────────────────────── */

function rpt_dispatch(PDO $pdo, array $user, string $resource, array $opts): array {
    $roleId = kpi_resolve_role($pdo, $user);
    if (!rpt_permitted($resource, $roleId, $pdo)) {
        http_response_code(403);
        header('Content-Type: application/json; charset=utf-8');
        echo json_encode(['error' => 'ไม่มีสิทธิ์ดูรายงานนี้ (Report Permission)'], JSON_UNESCAPED_UNICODE);
        exit;
    }
    switch ($resource) {
        case 'center':       return rpt_build_center($pdo, $user, $opts);
        case 'work-orders':  return rpt_build_work_orders($pdo, $user, $opts);
        case 'requests':     return rpt_build_requests($pdo, $user, $opts);
        case 'pm':           return rpt_build_pm($pdo, $user, $opts);
        case 'inspections':  return rpt_build_inspections($pdo, $user, $opts);
        case 'assets':       return rpt_build_assets($pdo, $user, $opts);
        case 'spare-parts':  return rpt_build_spare_parts($pdo, $user, $opts);
        case 'cost':         return rpt_build_cost($pdo, $user, $opts);
        case 'downtime':     return rpt_build_downtime($pdo, $user, $opts);
        case 'technicians':  return rpt_build_technicians($pdo, $user, $opts);
        case 'sla':          return rpt_build_sla($pdo, $user, $opts);
        case 'mttr-mtbf':    return rpt_build_mttr_mtbf($pdo, $user, $opts);
        default:
            http_response_code(400);
            header('Content-Type: application/json; charset=utf-8');
            echo json_encode(['error' => 'Unknown report resource'], JSON_UNESCAPED_UNICODE);
            exit;
    }
}