<?php
/* ═══════════ PM ═══════════ */

function rpt_build_pm(PDO $pdo, array $user, array $opts): array {
    $ctx = rpt_context($pdo, $user, $opts, ['where' => '', 'params' => []], 'p.due_date');
    $pm = kpi_pm_metrics($pdo, $opts);
    $range = $ctx['range'];

    $kpi = [
        rpt_kpi('due', 'ถึงกำหนด (Due)', (int)$pm['due_total'], 'รายการ', '', 'number'),
        rpt_kpi('completed', 'ทำเสร็จ', (int)$pm['completed'], 'รายการ', '', 'number'),
        rpt_kpi('on_time', 'เสร็จตามกำหนด', (int)$pm['on_time'], 'รายการ', 'green', 'number'),
        rpt_kpi('late', 'เสร็จช้า', (int)$pm['late'], 'รายการ', 'amber', 'number'),
        rpt_kpi('overdue', 'ค้างเกินกำหนด', (int)$pm['overdue_pending'], 'รายการ', (int)$pm['overdue_pending'] > 0 ? 'red' : '', 'number'),
        rpt_kpi('compliance', 'PM Compliance (ทันกำหนด)', $pm['on_time_pct'], '%', 'blue', 'pct'),
        rpt_kpi('completion', 'Completion Rate', $pm['completion_rate'], '%', 'green', 'pct'),
    ];

    $st = $pdo->query("SELECT p.status AS `key`, COUNT(*) AS cnt FROM pm_am p GROUP BY p.status");
    $statusDist = $st->fetchAll(PDO::FETCH_ASSOC);
    $charts = [
        rpt_chart('status', 'แยกตามสถานะ', 'bar', 'key', [['key' => 'cnt', 'name' => 'จำนวน', 'tone' => 'info']], $statusDist),
        rpt_chart('freq', 'แยกตามรอบ PM', 'bar', 'key', [['key' => 'cnt', 'name' => 'จำนวน', 'tone' => 'primary']],
            $pdo->query("SELECT p.frequency_type AS `key`, COUNT(*) AS cnt FROM pm_am p GROUP BY p.frequency_type ORDER BY cnt DESC")->fetchAll(PDO::FETCH_ASSOC)),
    ];

    $pg = $ctx['pageParams'];
    $groupBy = $pg['group_by'];

    if ($groupBy !== '') {
        $dimSql = [
            'asset' => 'COALESCE(a.code, "ไม่ระบุ") AS dim_label',
            'status' => 'p.status AS dim_label',
            'pm_type' => 'p.frequency_type AS dim_label',
            'technician' => 'COALESCE(u.full_name, "ไม่ระบุ") AS dim_label',
            'department' => 'COALESCE(a.department, "ไม่ระบุ") AS dim_label',
            'period' => 'DATE_FORMAT(p.due_date, "%Y-%m") AS dim_label',
        ][$groupBy] ?? 'p.status AS dim_label';
        $st = $pdo->prepare('SELECT ' . $dimSql . ',
                COUNT(*) AS cnt,
                SUM(CASE WHEN p.status = "completed" THEN 1 ELSE 0 END) AS done_cnt,
                SUM(CASE WHEN p.status = "completed" AND p.completed_at IS NOT NULL AND DATE(p.completed_at) <= p.due_date THEN 1 ELSE 0 END) AS on_time,
                SUM(CASE WHEN p.status IN ("pending","in_progress") AND p.due_date < CURDATE() THEN 1 ELSE 0 END) AS overdue
            FROM pm_am p
            LEFT JOIN asset_registry a ON a.id = p.asset_id
            LEFT JOIN users u ON u.id = p.assigned_to
            GROUP BY dim_label ORDER BY cnt DESC');
        $st->execute();
        $rows = $st->fetchAll(PDO::FETCH_ASSOC);
        $cols = [
            rpt_col('dim_label', 'กลุ่ม', 'left', 'text'),
            rpt_col('cnt', 'ทั้งหมด', 'center', 'number'),
            rpt_col('done_cnt', 'ทำเสร็จ', 'center', 'number'),
            rpt_col('on_time', 'ทันกำหนด', 'center', 'number'),
            rpt_col('overdue', 'ค้างเกินกำหนด', 'center', 'number'),
        ];
        $table = ['columns' => $cols, 'rows' => $rows, 'total' => count($rows), 'page' => 0, 'page_size' => count($rows)];
    } else {
        $sel = 'SELECT p.id, p.title, p.frequency_type, p.priority, p.status, p.due_date, p.completed_at,
                    a.code AS asset_code, a.name AS asset_name, u.full_name AS assigned_name
                FROM pm_am p
                LEFT JOIN asset_registry a ON a.id = p.asset_id
                LEFT JOIN users u ON u.id = p.assigned_to' . $ctx['rangeSql'] . '
                ORDER BY p.due_date ASC LIMIT ' . $pg['limit'] . ' OFFSET ' . $pg['offset'];
        $pms = [];
        if ($range) {
            $st = $pdo->prepare($sel);
            $st->execute([$range['start'], $range['end']]);
            $pms = $st->fetchAll(PDO::FETCH_ASSOC);
        } else {
            $pms = $pdo->query($sel)->fetchAll(PDO::FETCH_ASSOC);
        }
        $cols = [
            rpt_col('title', 'งาน PM/AM', 'left', 'text'),
            rpt_col('asset_code', 'เครื่องจักร', 'left', 'text'),
            rpt_col('frequency_type', 'รอบ', 'center', 'text'),
            rpt_col('priority', 'ความสำคัญ', 'center', 'status'),
            rpt_col('status', 'สถานะ', 'center', 'status'),
            rpt_col('due_date', 'กำหนดเสร็จ', 'center', 'date'),
            rpt_col('completed_at', 'เสร็จจริง', 'center', 'date'),
            rpt_col('assigned_name', 'ผู้รับผิดชอบ', 'left', 'text'),
        ];
        $total = (int)$pdo->query('SELECT COUNT(*) FROM pm_am')->fetchColumn();
        $table = ['columns' => $cols, 'rows' => $pms, 'total' => $total, 'page' => (int)($pg['offset'] / max(1, $pg['limit'])), 'page_size' => $pg['limit']];
    }

    return [
        'resource' => 'pm',
        'title_th' => 'รายงาน PM / AM', 'title_en' => 'Preventive Maintenance Report',
        'kpi' => $kpi, 'charts' => $charts, 'table' => $table,
        'groupByOptions' => [
            ['value' => 'asset', 'label' => 'ตามเครื่องจักร'], ['value' => 'department', 'label' => 'ตามแผนก (เครื่องจักร)'],
            ['value' => 'technician', 'label' => 'ตามช่าง'], ['value' => 'pm_type', 'label' => 'ตามรอบ PM'],
            ['value' => 'status', 'label' => 'ตามสถานะ'], ['value' => 'period', 'label' => 'ตามเดือนกำหนด'],
        ],
    ];
}

/* ═══════════ INSPECTIONS ═══════════ */

function rpt_build_inspections(PDO $pdo, array $user, array $opts): array {
    $ctx = rpt_context($pdo, $user, $opts, ['where' => '', 'params' => []], 's.completed_at');
    $doneSql = $ctx['rangeSql'];
    $params = $ctx['params'];

    $assetWhere = '';
    $assetParams = [];
    if (!empty($opts['asset_id']) && (int)$opts['asset_id'] > 0) {
        $assetWhere = ' AND s.asset_id = ?';
        $assetParams = [(int)$opts['asset_id']];
    }
    $aggSql = 'SELECT COUNT(*) AS total,
            SUM(CASE WHEN s.status = "completed" THEN 1 ELSE 0 END) AS completed_cnt,
            SUM(CASE WHEN s.status = "completed" AND s.result = "pass" THEN 1 ELSE 0 END) AS pass_cnt,
            SUM(CASE WHEN s.status = "completed" AND s.result = "pass_with_warning" THEN 1 ELSE 0 END) AS warn_cnt,
            SUM(CASE WHEN s.status = "completed" AND s.result = "fail" THEN 1 ELSE 0 END) AS fail_cnt,
            SUM(CASE WHEN s.status = "completed" AND s.result = "critical_fail" THEN 1 ELSE 0 END) AS critical_cnt,
            ROUND(100 * SUM(CASE WHEN s.status = "completed" AND s.result = "pass" THEN 1 ELSE 0 END) / NULLIF(SUM(CASE WHEN s.status = "completed" THEN 1 ELSE 0 END),0),1) AS avg_score
        FROM inspection_schedules s WHERE 1=1' . $assetWhere . $doneSql;
    $st = $pdo->prepare($aggSql);
    $st->execute(array_merge($assetParams, $params));
    $a = $st->fetch(PDO::FETCH_ASSOC) ?: [];
    $completed = (int)($a['completed_cnt'] ?? 0);
    $fail = (int)($a['fail_cnt'] ?? 0);
    $critical = (int)($a['critical_cnt'] ?? 0);

    $kpi = [
        rpt_kpi('completed', 'ตรวจแล้ว (Completed)', $completed, 'ครั้ง', '', 'number'),
        rpt_kpi('pass', 'ผ่าน', (int)($a['pass_cnt'] ?? 0), 'ครั้ง', 'green', 'number'),
        rpt_kpi('warning', 'ผ่านมีข้อสังเกต', (int)($a['warn_cnt'] ?? 0), 'ครั้ง', 'amber', 'number'),
        rpt_kpi('fail', 'ไม่ผ่าน', $fail, 'ครั้ง', ($fail > 0 ? 'red' : ''), 'number'),
        rpt_kpi('critical', 'วิกฤต (Critical Fail)', $critical, 'ครั้ง', $critical > 0 ? 'red' : '', 'number'),
        rpt_kpi('avg_score', 'คะแนนเฉลี่ย (ผ่าน/ทั้งหมด)', $completed > 0 ? round(100 * (int)($a['pass_cnt'] ?? 0) / $completed, 1) : null, '%', 'blue', 'pct'),
    ];

    $monthly = [];
    $st = $pdo->prepare('SELECT DATE_FORMAT(s.completed_at, "%Y-%m") AS ym,
            SUM(CASE WHEN s.result = "pass" THEN 1 ELSE 0 END) AS pass,
            SUM(CASE WHEN s.result = "pass_with_warning" THEN 1 ELSE 0 END) AS warning,
            SUM(CASE WHEN s.result = "fail" THEN 1 ELSE 0 END) AS fail,
            SUM(CASE WHEN s.result = "critical_fail" THEN 1 ELSE 0 END) AS critical
        FROM inspection_schedules s WHERE s.status = "completed" AND s.completed_at IS NOT NULL' . $assetWhere . $doneSql . ' GROUP BY ym ORDER BY ym');
    $st->execute(array_merge($assetParams, $params));
    foreach ($st->fetchAll(PDO::FETCH_ASSOC) as $r) {
        [$y, $m] = array_map('intval', explode('-', $r['ym']));
        $monthly[] = ['label' => __rpt_month_th((string)$m) . ' ' . $y, 'pass' => (int)$r['pass'], 'warning' => (int)$r['warning'], 'fail' => (int)$r['fail'], 'critical' => (int)$r['critical']];
    }
    $charts = [
        rpt_chart('monthly', 'ผลตรวจรายเดือน', 'stacked', 'label', [
            ['key' => 'pass', 'name' => 'ผ่าน', 'tone' => 'success'],
            ['key' => 'warning', 'name' => 'ข้อสังเกต', 'tone' => 'warning'],
            ['key' => 'fail', 'name' => 'ไม่ผ่าน', 'tone' => 'danger'],
        ], $monthly),
        rpt_chart('result', 'ผลรวม', 'bar', 'key', [['key' => 'cnt', 'name' => 'จำนวน', 'tone' => 'info']], [
            ['key' => 'ผ่าน', 'cnt' => (int)($a['pass_cnt'] ?? 0)],
            ['key' => 'ข้อสังเกต', 'cnt' => (int)($a['warn_cnt'] ?? 0)],
            ['key' => 'ไม่ผ่าน', 'cnt' => $fail],
            ['key' => 'วิกฤต', 'cnt' => $critical],
        ]),
    ];

    $pg = $ctx['pageParams'];
    $sel = 'SELECT s.id, a.code AS asset_code, a.name AS asset_name, t.code AS template_code, t.title AS template_title,
                s.due_date, s.started_at, s.completed_at, s.status, s.result, s.fail_count,
                u.full_name AS inspector_name,
                (SELECT COUNT(*) FROM inspection_results ir WHERE ir.schedule_id = s.id AND ir.status = "fail") AS failed_items,
                wo.work_order_no, wo.id AS wo_id, mr.request_code, mr.id AS mr_id
            FROM inspection_schedules s
            LEFT JOIN asset_registry a ON a.id = s.asset_id
            LEFT JOIN inspection_templates t ON t.id = s.template_id
            LEFT JOIN users u ON u.id = s.inspector_id
            LEFT JOIN inspection_fail_actions ifa ON ifa.schedule_id = s.id
            LEFT JOIN repair wo ON wo.id = ifa.repair_id
            LEFT JOIN maintenance_requests mr ON mr.id = ifa.maintenance_request_id
            WHERE 1=1' . $assetWhere . $doneSql . '
            ORDER BY s.completed_at DESC LIMIT ' . $pg['limit'] . ' OFFSET ' . $pg['offset'];
    $st = $pdo->prepare($sel);
    $st->execute(array_merge($assetParams, $params));
    $rows = $st->fetchAll(PDO::FETCH_ASSOC);
    foreach ($rows as &$r) $r['_href'] = $r['wo_id'] ? '/repair/view?id=' . (int)$r['wo_id'] : null;
    unset($r);
    $cnt = $pdo->prepare('SELECT COUNT(*) FROM inspection_schedules s WHERE 1=1' . $assetWhere . $doneSql);
    $cnt->execute(array_merge($assetParams, $params));
    $cols = [
        rpt_col('asset_code', 'เครื่องจักร', 'left', 'text'),
        rpt_col('template_title', 'รายการตรวจ', 'left', 'text'),
        rpt_col('result', 'ผล', 'center', 'status'),
        rpt_col('fail_count', 'รายการไม่ผ่าน', 'center', 'number'),
        rpt_col('inspector_name', 'ผู้ตรวจ', 'left', 'text'),
        rpt_col('due_date', 'กำหนด', 'center', 'date'),
        rpt_col('completed_at', 'ตรวจเสร็จ', 'center', 'datetime'),
        rpt_col('work_order_no', 'WO ที่สร้าง', 'left', 'link'),
    ];
    return [
        'resource' => 'inspections',
        'title_th' => 'รายงานการตรวจเช็ค (Inspection)', 'title_en' => 'Inspection Report',
        'kpi' => $kpi, 'charts' => $charts,
        'table' => ['columns' => $cols, 'rows' => $rows, 'total' => (int)$cnt->fetchColumn(), 'page' => (int)($pg['offset'] / max(1, $pg['limit'])), 'page_size' => $pg['limit']],
        'note' => 'คำเตือน: ผล "ไม่ผ่าน" และ "Critical" ควรถูกติดตามด้วยใบสั่งงาน/คำขอที่สร้างต่อทันที (ดูคอลัมน์ WO ที่สร้าง)',
    ];
}

/* ═══════════ ASSETS ═══════════ */

function rpt_build_assets(PDO $pdo, array $user, array $opts): array {
    $ctx = rpt_context($pdo, $user, $opts, ['where' => '', 'params' => []]);
    $h = kpi_asset_health($pdo);
    $rangeSql = $ctx['rangeSql'];
    // $rangeSql sits in three per-asset subqueries (failures, downtime, cost), so its two
    // placeholders must be bound three times; one pair raises HY093 as soon as a range is set.
    $params = array_merge($ctx['params'], $ctx['params'], $ctx['params']);
    $canCost = $ctx['canCost'];

    $kpi = [
        rpt_kpi('total', 'เครื่องจักรทั้งหมด', (int)$h['total_assets'], 'เครื่อง', '', 'number'),
        rpt_kpi('running', 'เดินปกติ', (int)$h['running'], 'เครื่อง', 'green', 'number'),
        rpt_kpi('down', 'มีงานค้าง', (int)$h['down'], 'เครื่อง', (int)$h['down'] > 0 ? 'amber' : '', 'number'),
        rpt_kpi('under_maint', 'ระหว่างซ่อม', (int)$h['under_maintenance'], 'เครื่อง', 'red', 'number'),
        rpt_kpi('critical', 'ชั้นวิกฤต A', (int)$h['critical_assets'], 'เครื่อง', '', 'number'),
        rpt_kpi('repeated_fail', 'เสียซ้ำ (90 วัน)', (int)$h['repeated_failure_assets'], 'เครื่อง', (int)$h['repeated_failure_assets'] > 0 ? 'red' : '', 'number'),
    ];

    $statusChart = $pdo->query("SELECT status AS `key`, COUNT(*) AS cnt FROM asset_registry GROUP BY status ORDER BY cnt DESC")->fetchAll(PDO::FETCH_ASSOC);
    $critChart = $pdo->query("SELECT criticality AS `key`, COUNT(*) AS cnt FROM asset_registry WHERE criticality IS NOT NULL GROUP BY criticality ORDER BY cnt DESC")->fetchAll(PDO::FETCH_ASSOC);
    $charts = [
        rpt_chart('status', 'แยกตามสถานะ', 'bar', 'key', [['key' => 'cnt', 'name' => 'จำนวน', 'tone' => 'primary']], $statusChart),
        rpt_chart('criticality', 'แยกตามความวิกฤต', 'bar', 'key', [['key' => 'cnt', 'name' => 'จำนวน', 'tone' => 'warning']], $critChart),
    ];

    $pg = rpt_page_params($opts, 50, 200);
    $sel = 'SELECT a.id, a.code, a.name, a.criticality, a.status, a.category, a.location, a.department,
                (SELECT COUNT(*) FROM repair r WHERE r.asset_id = a.id AND r.source_type = "breakdown"' . $rangeSql . ') AS failure_cnt,
                (SELECT COALESCE(SUM(COALESCE(r.downtime_minutes,0)),0) FROM repair r WHERE r.asset_id = a.id' . $rangeSql . ') AS dt_minutes,
                (SELECT COALESCE(SUM(COALESCE(r.cost_labor,0)+COALESCE((SELECT COALESCE(SUM(quantity_used*unit_price),0) FROM repair_spare_parts WHERE repair_id=r.id),0)+COALESCE(r.cost_outsource,0)),0) FROM repair r WHERE r.asset_id = a.id' . $rangeSql . ') AS cost,
                (SELECT COUNT(*) FROM pm_am p WHERE p.asset_id = a.id AND p.status = "completed") AS pm_done,
                (SELECT COUNT(*) FROM pm_am p WHERE p.asset_id = a.id AND p.status = "completed" AND DATE(p.completed_at) <= p.due_date) AS pm_ontime,
                (SELECT isc.result FROM inspection_schedules isc WHERE isc.asset_id = a.id AND isc.status = "completed" ORDER BY isc.completed_at DESC LIMIT 1) AS last_insp
            FROM asset_registry a
            ORDER BY a.code ASC LIMIT ' . $pg['limit'] . ' OFFSET ' . $pg['offset'];
    $st = $pdo->prepare($sel);
    $st->execute($params);
    $rows = $st->fetchAll(PDO::FETCH_ASSOC);
    foreach ($rows as &$r) {
        $r['failure_cnt'] = (int)$r['failure_cnt'];
        $r['dt_hours'] = round(((float)$r['dt_minutes']) / 60, 1);
        $r['pm_compliance'] = ($r['pm_done'] > 0) ? round(100 * (int)$r['pm_ontime'] / (int)$r['pm_done']) : null;
        $score = 100;
        if ((int)$r['failure_cnt'] > 1) $score -= 25;
        if ((float)$r['dt_hours'] >= 24) $score -= 20;
        if (in_array($r['last_insp'], ['fail', 'critical_fail'], true)) $score -= 25;
        $r['health'] = $score >= 80 ? 'แข็งแรง' : ($score >= 50 ? 'เฝ้าระวัง' : 'เสี่ยง');
        $r['_href'] = '/asset_registry/view?id=' . (int)($r['id'] ?? 0);
    }
    unset($r);
    $total = (int)$pdo->query('SELECT COUNT(*) FROM asset_registry')->fetchColumn();
    $cols = array_values(array_filter([
        rpt_col('code', 'รหัส', 'left', 'link'),
        rpt_col('name', 'ชื่อเครื่อง', 'left', 'text'),
        rpt_col('criticality', 'วิกฤต', 'center', 'status'),
        rpt_col('status', 'สถานะ', 'center', 'status'),
        rpt_col('failure_cnt', 'เสีย (ครั้ง)', 'center', 'number'),
        rpt_col('dt_hours', 'Downtime (ชม.)', 'right', 'hours'),
        if_e($canCost, rpt_col('cost', 'ค่าซ่อม', 'right', 'money')),
        rpt_col('pm_compliance', 'PM ทันกำหนด (%)', 'center', 'pct'),
        rpt_col('last_insp', 'ตรวจล่าสุด', 'center', 'status'),
        rpt_col('health', 'สถานะสุขภาพ', 'center', 'status'),
    ]));
    return [
        'resource' => 'assets',
        'title_th' => 'รายงานสถานะเครื่องจักร / Asset Health', 'title_en' => 'Asset Report',
        'kpi' => $kpi, 'charts' => $charts,
        'table' => ['columns' => $cols, 'rows' => $rows, 'total' => $total, 'page' => (int)($pg['offset'] / max(1, $pg['limit'])), 'page_size' => $pg['limit']],
        'note' => 'Asset Health (คะแนน 100) ประเมินจาก จำนวน Breakdown, ชั่วโมง Downtime และผลการตรวจล่าสุด — ใช้เพื่อจัดลำดับการดูแล ไม่ใช่การประเมินบุคคล',
    ];
}

/* ═══════════ SPARE PARTS USAGE ═══════════ */

function rpt_build_spare_parts(PDO $pdo, array $user, array $opts): array {
    $ctx = rpt_context($pdo, $user, $opts);
    $range = $ctx['range'];
    $w = $ctx['where'];
    $rangeSql = $ctx['rangeSql'];
    $params = $ctx['params'];
    $canCost = kpi_can_see_cost(kpi_resolve_role($pdo, $user));

    $agg = 'SELECT COUNT(DISTINCT sp.id) AS parts_used,
            COALESCE(SUM(rsp.quantity_used),0) AS qty_used,
            COALESCE(SUM(rsp.quantity_used * rsp.unit_price),0) AS material_cost,
            COUNT(rsp.id) AS line_count
        FROM repair_spare_parts rsp
        JOIN repair r ON r.id = rsp.repair_id
        LEFT JOIN spare_parts sp ON sp.id = rsp.spare_part_id' . $w['where'] . $rangeSql;
    $st = $pdo->prepare($agg);
    $st->execute($params);
    $a = $st->fetch(PDO::FETCH_ASSOC) ?: [];

    $stockSummary = $pdo->query('SELECT COUNT(*) AS items, COALESCE(SUM(stock_qty * unit_price),0) AS value, MAX(last_synced_at) AS last_synced FROM spare_parts')->fetch() ?: [];

    $kpi = [
        rpt_kpi('parts_used', 'อะไหล่ที่ใช้', (int)($a['parts_used'] ?? 0), 'รายการ', '', 'number'),
        rpt_kpi('qty_used', 'จำนวนที่ใช้', (float)($a['qty_used'] ?? 0), 'หน่วย', '', 'number'),
        if_e($canCost, rpt_kpi('material_cost', 'ค่าวัสดุ', round((float)($a['material_cost'] ?? 0), 2), 'บาท', 'cyan', 'money')),
        rpt_kpi('stock_items', 'รายการสต็อก (ยอดปัจจุบัน)', (int)($stockSummary['items'] ?? 0), 'รายการ', '', 'number'),
        rpt_kpi('stock_value', 'มูลค่าสต็อก (ยอดปัจจุบัน)', round((float)($stockSummary['value'] ?? 0), 2), 'บาท', '', 'money'),
    ];

    $charts = [
        rpt_chart('top_used', 'อะไหล่ถูกใช้มากสุด', 'bar', 'label', [['key' => 'qty', 'name' => 'จำนวน', 'tone' => 'primary']],
            rpt_top_parts($pdo, $w, $range, $params, 'qty')),
        rpt_chart('top_cost', 'อะไหล่ค่าวัสดุสูงสุด', 'bar', 'label', [['key' => 'cost', 'name' => 'บาท', 'tone' => 'danger']],
            rpt_top_parts($pdo, $w, $range, $params, 'cost')),
    ];

    $pg = $ctx['pageParams'];
    $groupBy = $pg['group_by'];
    if ($groupBy === 'asset') {
        $sel = 'SELECT a.code AS asset_code, a.name AS asset_name,
                COUNT(DISTINCT rsp.spare_part_id) AS parts_cnt, COALESCE(SUM(rsp.quantity_used),0) AS qty,
                COALESCE(SUM(rsp.quantity_used*rsp.unit_price),0) AS cost
            FROM repair_spare_parts rsp
            JOIN repair r ON r.id = rsp.repair_id
            LEFT JOIN asset_registry a ON a.id = r.asset_id' . $w['where'] . $rangeSql . '
            GROUP BY a.id, a.code, a.name ORDER BY qty DESC LIMIT ' . $pg['limit'] . ' OFFSET ' . $pg['offset'];
        $cols = [rpt_col('asset_code', 'เครื่องจักร', 'left', 'text'), rpt_col('parts_cnt', 'ประเภทอะไหล่', 'center', 'number'), rpt_col('qty', 'จำนวนใช้', 'right', 'number'),
            if_e($canCost, rpt_col('cost', 'ค่าวัสดุ', 'right', 'money'))];
    } elseif ($groupBy === 'work_order') {
        $sel = 'SELECT r.work_order_no, a.code AS asset_code, COUNT(DISTINCT rsp.spare_part_id) AS parts_cnt,
                COALESCE(SUM(rsp.quantity_used),0) AS qty, COALESCE(SUM(rsp.quantity_used*rsp.unit_price),0) AS cost
            FROM repair_spare_parts rsp
            JOIN repair r ON r.id = rsp.repair_id
            LEFT JOIN asset_registry a ON a.id = r.asset_id' . $w['where'] . $rangeSql . '
            GROUP BY r.id, r.work_order_no, a.code ORDER BY qty DESC LIMIT ' . $pg['limit'] . ' OFFSET ' . $pg['offset'];
        $cols = [rpt_col('work_order_no', 'ใบสั่งงาน', 'left', 'link'), rpt_col('asset_code', 'เครื่องจักร', 'left', 'text'),
            rpt_col('parts_cnt', 'ประเภทอะไหล่', 'center', 'number'), rpt_col('qty', 'จำนวนใช้', 'right', 'number'),
            if_e($canCost, rpt_col('cost', 'ค่าวัสดุ', 'right', 'money'))];
    } else {
        $sel = 'SELECT COALESCE(rsp.sage_item_code, sp.sage_item_no, sp.code, CONCAT("#", rsp.spare_part_id)) AS item_code,
                COALESCE(rsp.item_description, sp.name, "-") AS description,
                COALESCE(rsp.unit, sp.unit) AS unit,
                SUM(rsp.quantity_used) AS qty,
                SUM(rsp.quantity_used*rsp.unit_price) AS cost,
                COUNT(DISTINCT r.id) AS wo_cnt,
                MAX(rsp.created_at) AS last_used
            FROM repair_spare_parts rsp
            JOIN repair r ON r.id = rsp.repair_id
            LEFT JOIN spare_parts sp ON sp.id = rsp.spare_part_id' . $w['where'] . $rangeSql . '
            GROUP BY rsp.sage_item_code, sp.sage_item_no, sp.code, rsp.spare_part_id, rsp.item_description, sp.name, rsp.unit, sp.unit
            ORDER BY qty DESC LIMIT ' . $pg['limit'] . ' OFFSET ' . $pg['offset'];
        $cols = [rpt_col('item_code', 'รหัสอะไหล่', 'left', 'text'), rpt_col('description', 'ชื่อ', 'left', 'text'),
            rpt_col('unit', 'หน่วย', 'center', 'text'), rpt_col('qty', 'จำนวนใช้', 'right', 'number'),
            rpt_col('wo_cnt', 'จำนวนใบงาน', 'center', 'number'), rpt_col('last_used', 'ใช้ล่าสุด', 'center', 'date'),
            if_e($canCost, rpt_col('cost', 'ค่าวัสดุ', 'right', 'money'))];
    }
    $st = $pdo->prepare($sel);
    $st->execute($params);
    $rows = $st->fetchAll(PDO::FETCH_ASSOC);
    foreach ($rows as &$r) if (!empty($r['work_order_no'])) { /* link หา work_order ไม่ได้จาก id ในกลุ่มนี้ */ }
    unset($r);

    return [
        'resource' => 'spare-parts',
        'title_th' => 'รายงานการใช้อะไหล่บำรุงรักษา (Spare Parts Usage)', 'title_en' => 'Spare Parts Usage Report',
        'kpi' => array_values(array_filter($kpi)),
        'charts' => $charts,
        'table' => ['columns' => array_values(array_filter($cols)), 'rows' => $rows, 'total' => count($rows), 'page' => (int)($pg['offset'] / max(1, $pg['limit'])), 'page_size' => $pg['limit']],
        'groupByOptions' => [
            ['value' => 'part', 'label' => 'ตามอะไหล่'], ['value' => 'asset', 'label' => 'ตามเครื่องจักร'],
            ['value' => 'work_order', 'label' => 'ตามใบสั่งงาน'],
        ],
        'stock_note' => ['label' => 'Stock from Sage 300', 'detail' => 'ข้อมูลคลัง (ยอดคงเหลือ/ราคา) เป็นข้อมูลต้นทางจาก Sage 300 — CMMS ใช้เพื่อวิเคราะห์การใช้งานในการบำรุงรักษา ไม่ใช่ Stock Master', 'last_synced' => (string)($stockSummary['last_synced'] ?? '')],
    ];
}

function rpt_top_parts(PDO $pdo, array $w, ?array $range, array $params, string $by): array {
    $rangeSql = kpi_range_sql($range, 'r.created_at');
    $st = $pdo->prepare('SELECT COALESCE(rsp.item_description, sp.name, "-") AS label,
            SUM(rsp.quantity_used) AS qty, SUM(rsp.quantity_used*rsp.unit_price) AS cost
        FROM repair_spare_parts rsp
        JOIN repair r ON r.id = rsp.repair_id
        LEFT JOIN spare_parts sp ON sp.id = rsp.spare_part_id' . $w['where'] . $rangeSql . '
        GROUP BY rsp.item_description, sp.name, rsp.spare_part_id
        ORDER BY ' . ($by === 'qty' ? 'qty' : 'cost') . ' DESC LIMIT 10');
    $st->execute($params);
    return $st->fetchAll(PDO::FETCH_ASSOC);
}

