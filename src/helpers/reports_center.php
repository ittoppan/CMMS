<?php
/* ═══════════ CENTER (Report Center summary) ═══════════ */

function rpt_build_center(PDO $pdo, array $user, array $opts): array {
    $roleId = kpi_resolve_role($pdo, $user);
    $canCost = kpi_can_see_cost($roleId);
    $core = kpi_core_metrics($pdo, $opts);
    $pm = kpi_pm_metrics($pdo, $opts);
    $assets = kpi_asset_health($pdo);
    $range = kpi_parse_range($opts);

    $req = rpt_request_where($pdo, $opts);
    $reqWhere = $req['where'];
    $reqParams = $req['params'];
    $reqRange = kpi_range_sql($range, 'mr.created_at');
    $reqParams = array_merge($reqParams, $range ? [$range['start'], $range['end']] : []);
    $st = $pdo->prepare('SELECT COUNT(*) AS total,
            SUM(CASE WHEN mr.status = "open" THEN 1 ELSE 0 END) AS open_cnt,
            SUM(CASE WHEN mr.work_order_id IS NOT NULL THEN 1 ELSE 0 END) AS converted
        FROM maintenance_requests mr' . $reqWhere . $reqRange);
    $st->execute($reqParams);
    $reqAgg = $st->fetch(PDO::FETCH_ASSOC) ?: ['total' => 0, 'open_cnt' => 0, 'converted' => 0];

    $insp = [];
    try {
        $insp = $pdo->query('SELECT * FROM v_inspection_dashboard_kpis')->fetch(PDO::FETCH_ASSOC) ?: [];
    } catch (Throwable $e) { $insp = []; }
    $passWithWarning = 0;
    try {
        $passWithWarning = (int)$pdo->query("SELECT COUNT(*) FROM inspection_schedules WHERE result = 'pass_with_warning'")->fetchColumn();
    } catch (Throwable $e) {}

    // K3c: เดือนล่าสุดใช้ยอดดิบรวม (SUM/SUM) ไม่ใช่เฉลี่ยค่าเฉลี่ยรายเครื่อง (mean-of-means)
    $mtbfLatest = $pdo->query("SELECT year, month,
            ROUND(SUM(operating_hours) / NULLIF(SUM(total_failures),0), 1) AS mtbf,
            ROUND(SUM(total_downtime_minutes) / NULLIF(SUM(total_failures),0), 1) AS mttr
        FROM mtbf_mttr GROUP BY year, month ORDER BY year DESC, month DESC LIMIT 1")->fetch() ?: null;

    $kpi = [
        rpt_kpi('open_wo', 'งานค้างเปิด', (int)($core['open_wo'] ?? 0), 'ใบ', ((int)($core['open_wo'] ?? 0)) > 0 ? 'amber' : '', 'number'),
        rpt_kpi('overdue_wo', 'ค้างเกินกำหนด', (int)($core['overdue_wo'] ?? 0), 'ใบ', ($core['overdue_wo'] ?? 0) > 0 ? 'red' : 'green', 'number'),
        rpt_kpi('completion', 'อัตราปิดงาน', $core['wo_completion_rate'], '%', 'blue', 'pct'),
        rpt_kpi('pm_compliance', 'PM ทันกำหนด', $pm['on_time_pct'], '%', 'green', 'pct'),
        rpt_kpi('requests', 'คำขอแจ้งซ่อม', (int)$reqAgg['total'], 'รายการ', '', 'number'),
        if_e($canCost, rpt_kpi('cost_total', 'ค่าใช้จ่ายรวม', $core['cost_total'], 'บาท', 'cyan', 'money')),
        rpt_kpi('downtime', 'เวลาหยุดรวม', round(((float)($core['downtime_minutes'] ?? 0)) / 60, 1), 'ชม.', 'amber', 'number'),
        rpt_kpi('mttr', 'MTTR', $core['mttr_hours'], 'ชม.', 'blue', 'number'),
        rpt_kpi('mtbf', 'MTBF', $core['mtbf_hours'], 'ชม.', 'green', 'number'),
        rpt_kpi('tangassets', 'เครื่องจักรทั้งหมด', (int)($assets['total_assets'] ?? 0), 'เครื่อง', '', 'number'),
    ];

    $charts = [
        rpt_chart('wo_status', 'สถานะงานซ่อมปัจจุบัน', 'bar', 'key', [['key' => 'cnt', 'name' => 'จำนวนใบ', 'tone' => 'primary']], cf_status_counts($pdo, $opts)),
        rpt_chart('pm_status', 'สถานะ PM/AM', 'bar', 'key', [['key' => 'cnt', 'name' => 'จำนวน', 'tone' => 'info']], cf_pm_status_counts($pdo, $opts)),
        rpt_chart('inspection', 'ผลการตรวจเช็ค (สะสม)', 'bar', 'key', [
            ['key' => 'pass', 'name' => 'ผ่าน', 'tone' => 'success'],
            ['key' => 'warning', 'name' => 'ผ่านมีข้อสังเกต', 'tone' => 'warning'],
            ['key' => 'fail', 'name' => 'ไม่ผ่าน', 'tone' => 'danger'],
        ], [
            ['key' => 'ผ่าน', 'pass' => (int)($insp['passed'] ?? 0), 'warning' => $passWithWarning, 'fail' => (int)($insp['failed'] ?? 0)],
        ]),
    ];

    return [
        'resource' => 'center',
        'title_th' => 'ภาพรวมระบบซ่อมบำรุง (Report Center)', 'title_en' => 'Maintenance Report Center Overview',
        'kpi' => array_values(array_filter($kpi)),
        'charts' => $charts,
        'table' => null,
        'meta' => [
            'requests' => ['total' => (int)$reqAgg['total'], 'open' => (int)$reqAgg['open_cnt'], 'converted' => (int)$reqAgg['converted']],
            'inspection' => $insp,
            'mtbf_mttr_latest' => $mtbfLatest,
            'assets' => $assets,
            'stock_source_label' => 'Stock from Sage 300',
        ],
    ];
}

/** ตัด item ที่มีค่า null/ว่างออกจาก array ตามเงื่อนไข */
function if_e(bool $cond, array $item): ?array { return $cond ? $item : null; }

function cf_status_counts(PDO $pdo, array $opts): array {
    $w = rpt_repair_where($pdo, $opts);
    $range = kpi_parse_range($opts);
    $rangeSql = kpi_range_sql($range, 'r.created_at');
    $params = array_merge($w['params'], $range ? [$range['start'], $range['end']] : []);
    $st = $pdo->prepare('SELECT r.status AS `key`, COUNT(*) AS cnt FROM repair r' . $w['where'] . $rangeSql . ' GROUP BY r.status ORDER BY cnt DESC');
    $st->execute($params);
    return $st->fetchAll(PDO::FETCH_ASSOC);
}

function cf_pm_status_counts(PDO $pdo, array $opts): array {
    $st = $pdo->query("SELECT p.status AS `key`, COUNT(*) AS cnt FROM pm_am p GROUP BY p.status ORDER BY cnt DESC");
    return $st->fetchAll(PDO::FETCH_ASSOC);
}

/* ═══════════ WORK ORDERS ═══════════ */

function rpt_build_work_orders(PDO $pdo, array $user, array $opts): array {
    $roleId = kpi_resolve_role($pdo, $user);
    $canCost = kpi_can_see_cost($roleId);
    $core = kpi_core_metrics($pdo, $opts);
    $range = kpi_parse_range($opts);
    $w = rpt_repair_where($pdo, $opts);
    $rangeSql = kpi_range_sql($range, 'r.created_at');
    $params = array_merge($w['params'], $range ? [$range['start'], $range['end']] : []);

    $kpi = [
        rpt_kpi('total', 'ใบสั่งงานสร้าง', (int)$core['total_wo_created'], 'ใบ', '', 'number'),
        rpt_kpi('open', 'ค้างเปิด', (int)$core['open_wo'], 'ใบ', '', 'number'),
        rpt_kpi('overdue', 'ค้างเกินกำหนด', (int)$core['overdue_wo'], 'ใบ', (int)$core['overdue_wo'] > 0 ? 'red' : 'green', 'number'),
        rpt_kpi('completion', 'อัตราปิดงาน', $core['wo_completion_rate'], '%', 'blue', 'pct'),
        rpt_kpi('breakdown', 'งาน Breakdown', (int)$core['breakdown_count'], 'ใบ', '', 'number'),
        rpt_kpi('downtime', 'เวลาหยุดรวม', round(((float)($core['downtime_minutes'] ?? 0)) / 60, 1), 'ชม.', 'amber', 'number'),
        if_e($canCost, rpt_kpi('cost', 'ค่าใช้จ่ายรวม', $core['cost_total'], 'บาท', 'cyan', 'money')),
        rpt_kpi('mttr', 'MTTR', $core['mttr_hours'], 'ชม.', '', 'number'),
    ];

    $charts = [
        rpt_chart('status', 'แยกตามสถานะ', 'bar', 'key', [['key' => 'cnt', 'name' => 'จำนวนใบ', 'tone' => 'primary']], cf_status_counts($pdo, $opts)),
        rpt_chart('source', 'แยกตามประเภทงาน', 'bar', 'key', [['key' => 'cnt', 'name' => 'จำนวนใบ', 'tone' => 'info']],
            cf_group($pdo, $w, $range, $params, 'r.source_type', 'key', 'cnt')),
        rpt_chart('priority', 'แยกตามความเร่งด่วน', 'bar', 'key', [['key' => 'cnt', 'name' => 'จำนวนใบ', 'tone' => 'warning']],
            cf_group($pdo, $w, $range, $params, 'r.priority', 'key', 'cnt')),
        rpt_chart('monthly', 'เปิดใหม่ vs ปิด (รายเดือน)', 'bar', 'label', [
            ['key' => 'created', 'name' => 'เปิดใหม่', 'tone' => 'primary'],
            ['key' => 'closed', 'name' => 'ปิดงาน', 'tone' => 'success'],
        ], cf_monthly_wo($pdo, $w, $range, $params, $range)),
    ];

    $pg = rpt_page_params($opts);
    $table = null;

    if ($pg['group_by'] !== '') {
        $dimSql = [
            'asset' => 'a.code AS dim_label',
            'department' => 'd.name AS dim_label',
            'technician' => 'u.full_name AS dim_label',
            'status' => 'r.status AS dim_label',
            'priority' => 'r.priority AS dim_label',
            'type' => 'r.source_type AS dim_label',
            'location' => 'l.name AS dim_label',
        ][$pg['group_by']] ?? 'r.id AS dim_label';
        $join = ' LEFT JOIN asset_registry a ON a.id = r.asset_id' .
            ' LEFT JOIN departments d ON d.id = r.department_id' .
            ' LEFT JOIN users u ON u.id = r.assigned_to' .
            ' LEFT JOIN locations l ON l.id = r.location_id';
        $order = 'cnt DESC';
        $st = $pdo->prepare('SELECT ' . $dimSql . ', COUNT(*) AS cnt,
                COALESCE(SUM(CASE WHEN r.downtime_minutes > 0 THEN 1 ELSE 0 END),0) AS dt_events,
                COALESCE(SUM(COALESCE(r.downtime_minutes,0)),0) AS dt_minutes,
                COALESCE(SUM(COALESCE(r.cost_labor,0)+COALESCE((SELECT COALESCE(SUM(quantity_used*unit_price),0) FROM repair_spare_parts WHERE repair_id=r.id),0)+COALESCE(r.cost_outsource,0)),0) AS cost,
                ROUND(COALESCE(AVG(NULLIF(r.repair_time_minutes,0)),0),0) AS avg_repair_min
            FROM repair r' . $join . $w['where'] . $rangeSql . ' GROUP BY dim_label ORDER BY ' . $order);
        $st->execute($params);
        $rows = $st->fetchAll(PDO::FETCH_ASSOC);
        $cols = [
            rpt_col('dim_label', 'กลุ่ม', 'left', 'text'),
            rpt_col('cnt', 'จำนวนใบ', 'center', 'number'),
            rpt_col('dt_events', 'งานมี Downtime', 'center', 'number'),
            rpt_col('dt_minutes', 'Downtime (ชม.)', 'right', 'hours'),
            rpt_col('avg_repair_min', 'เวลาซ่อมเฉลี่ย (นาที)', 'right', 'number'),
            if_e($canCost, rpt_col('cost', 'ค่าใช้จ่าย', 'right', 'money')),
        ];
        $table = ['columns' => array_values(array_filter($cols)), 'rows' => $rows, 'total' => count($rows), 'page' => 0, 'page_size' => count($rows)];
    } else {
        $cols = [
            rpt_col('work_order_no', 'เลขที่ใบสั่งงาน', 'left', 'link'),
            rpt_col('asset_code', 'เครื่องจักร', 'left', 'text'),
            rpt_col('title', 'ปัญหา / หัวข้อ', 'left', 'text'),
            rpt_col('priority', 'ความสำคัญ', 'center', 'status'),
            rpt_col('assigned_name', 'ช่าง', 'left', 'text'),
            rpt_col('status', 'สถานะ', 'center', 'status'),
            rpt_col('created_at', 'วันที่แจ้ง', 'center', 'datetime'),
            rpt_col('started_at', 'เริ่มงาน', 'center', 'datetime'),
            rpt_col('completed_at', 'เสร็จงาน', 'center', 'datetime'),
            rpt_col('dt_h', 'Downtime (ชม.)', 'right', 'hours'),
            if_e($canCost, rpt_col('cost', 'ค่าใช้จ่าย', 'right', 'money')),
        ];
        $sel = 'SELECT r.id, r.work_order_no, a.code AS asset_code, a.name AS asset_name, r.title,
                r.priority, r.status, r.source_type, u.full_name AS assigned_name,
                r.created_at, r.actual_start_at AS started_at, r.completed_at,
                ROUND(COALESCE(r.downtime_minutes,0)/60,2) AS dt_h,
                COALESCE(r.cost_labor,0)+COALESCE((SELECT COALESCE(SUM(quantity_used*unit_price),0) FROM repair_spare_parts WHERE repair_id=r.id),0)+COALESCE(r.cost_outsource,0) AS cost
            FROM repair r
            LEFT JOIN asset_registry a ON a.id = r.asset_id
            LEFT JOIN users u ON u.id = r.assigned_to' . $w['where'] . $rangeSql . '
            ORDER BY r.created_at DESC LIMIT ' . $pg['limit'] . ' OFFSET ' . $pg['offset'];
        $st = $pdo->prepare($sel);
        $st->execute($params);
        $rows = $st->fetchAll(PDO::FETCH_ASSOC);
        foreach ($rows as &$r) $r['_href'] = '/repair/view?id=' . (int)$r['id'];
        unset($r);

        $cnt = $pdo->prepare('SELECT COUNT(*) FROM repair r' . $w['where'] . $rangeSql);
        $cnt->execute($params);
        $total = (int)$cnt->fetchColumn();

        $cols = array_values(array_filter($cols));
        foreach ($cols as &$c) if ($c['key'] === 'work_order_no') $c['type'] = 'link';
        $table = ['columns' => $cols, 'rows' => $rows, 'total' => $total, 'page' => (int)($pg['offset'] / max(1, $pg['limit'])), 'page_size' => $pg['limit']];
    }

    return [
        'resource' => 'work-orders',
        'title_th' => 'รายงานใบสั่งซ่อม (Work Order)', 'title_en' => 'Work Order Report',
        'kpi' => array_values(array_filter($kpi)), 'charts' => $charts, 'table' => $table,
        'groupByOptions' => [
            ['value' => 'asset', 'label' => 'ตามเครื่องจักร'], ['value' => 'department', 'label' => 'ตามแผนก'],
            ['value' => 'technician', 'label' => 'ตามช่าง'], ['value' => 'location', 'label' => 'ตามสถานที่'],
            ['value' => 'status', 'label' => 'ตามสถานะ'], ['value' => 'priority', 'label' => 'ตามความเร่งด่วน'],
            ['value' => 'type', 'label' => 'ตามประเภทงาน'],
        ],
    ];
}

/** GROUP BY ง่าย ๆ (key => label mapping ผ่าน alias) */
function cf_group(PDO $pdo, array $w, ?array $range, array $params, string $expr, string $alias, string $cntAlias): array {
    $rangeSql = kpi_range_sql($range, 'r.created_at');
    $st = $pdo->prepare('SELECT ' . $expr . ' AS `' . $alias . '`, COUNT(*) AS `' . $cntAlias . '` FROM repair r' . $w['where'] . $rangeSql . ' GROUP BY ' . $expr . ' ORDER BY `' . $cntAlias . '` DESC');
    $st->execute($params);
    return $st->fetchAll(PDO::FETCH_ASSOC);
}

/** เทรนด์เปิด/ปิดงานรายเดือน */
function cf_monthly_wo(PDO $pdo, array $w, ?array $range, array $params, ?array $rangeFull): array {
    $buckets = rpt_month_buckets($rangeFull);
    $createdSql = kpi_range_sql($range, 'r.created_at');
    $closedSql = kpi_range_sql($range, 'r.completed_at');
    $stC = $pdo->prepare('SELECT DATE_FORMAT(r.created_at, "%Y-%m") AS ym, COUNT(*) AS cnt FROM repair r' . $w['where'] . $createdSql . ' GROUP BY ym');
    $stC->execute($params);
    $cMap = [];
    foreach ($stC->fetchAll(PDO::FETCH_ASSOC) as $r) $cMap[$r['ym']] = (int)$r['cnt'];
    $stD = $pdo->prepare('SELECT DATE_FORMAT(r.completed_at, "%Y-%m") AS ym, COUNT(*) AS cnt FROM repair r' . $w['where'] . ' AND r.completed_at IS NOT NULL' . $closedSql . ' GROUP BY ym');
    $stD->execute($params);
    $dMap = [];
    foreach ($stD->fetchAll(PDO::FETCH_ASSOC) as $r) $dMap[$r['ym']] = (int)$r['cnt'];
    $out = [];
    foreach ($buckets as $ym => $b) {
        $out[] = ['label' => $b['label'], 'created' => $cMap[$ym] ?? 0, 'closed' => $dMap[$ym] ?? 0];
    }
    return $out;
}

/* ═══════════ REQUESTS (Maintenance Request) ═══════════ */

function rpt_build_requests(PDO $pdo, array $user, array $opts): array {
    $range = kpi_parse_range($opts);
    $w = rpt_request_where($pdo, $opts);
    $rangeSql = kpi_range_sql($range, 'mr.created_at');
    $params = array_merge($w['params'], $range ? [$range['start'], $range['end']] : []);
    $whereFull = $w['where'] . $rangeSql;

    $aggSql = 'SELECT COUNT(*) AS total,
        SUM(CASE WHEN mr.status = "open" THEN 1 ELSE 0 END) AS new_cnt,
        SUM(CASE WHEN mr.status = "approved" THEN 1 ELSE 0 END) AS approved_cnt,
        SUM(CASE WHEN mr.status = "rejected" THEN 1 ELSE 0 END) AS rejected_cnt,
        SUM(CASE WHEN mr.work_order_id IS NOT NULL THEN 1 ELSE 0 END) AS converted_cnt,
        SUM(CASE WHEN mr.status IN ("resolved","completed","closed") THEN 1 ELSE 0 END) AS completed_cnt,
        SUM(CASE WHEN mr.status = "closed" THEN 1 ELSE 0 END) AS closed_cnt,
        ROUND(AVG(CASE WHEN mr.reviewed_at IS NOT NULL THEN TIMESTAMPDIFF(MINUTE, mr.created_at, mr.reviewed_at) END),0) AS avg_response_min
        FROM maintenance_requests mr' . $whereFull;
    $st = $pdo->prepare($aggSql);
    $st->execute($params);
    $a = $st->fetch(PDO::FETCH_ASSOC) ?: [];
    $total = (int)($a['total'] ?? 0);
    $converted = (int)($a['converted_cnt'] ?? 0);

    $kpi = [
        rpt_kpi('total', 'คำขอทั้งหมด', $total, 'รายการ', '', 'number'),
        rpt_kpi('new', 'รอพิจารณา (New)', (int)($a['new_cnt'] ?? 0), 'รายการ', '', 'number'),
        rpt_kpi('approved', 'อนุมัติแล้ว', (int)($a['approved_cnt'] ?? 0), 'รายการ', '', 'number'),
        rpt_kpi('rejected', 'ไม่ผ่าน', (int)($a['rejected_cnt'] ?? 0), 'รายการ', (int)($a['rejected_cnt'] ?? 0) > 0 ? 'red' : '', 'number'),
        rpt_kpi('converted', 'เปลี่ยนเป็นใบสั่งงาน', $converted, 'รายการ', 'blue', 'number'),
        rpt_kpi('conversion', 'Conversion Rate', $total > 0 ? round($converted / $total * 100, 1) : null, '%', 'green', 'pct'),
        rpt_kpi('completed', 'เสร็จสิ้น', (int)($a['completed_cnt'] ?? 0), 'รายการ', '', 'number'),
        rpt_kpi('avg_response', 'เวลาตอบสนองเฉลี่ย', ($a['avg_response_min'] ?? null) !== null ? (int)$a['avg_response_min'] : null, 'นาที', '', 'number'),
    ];

    $statusMap = ['open' => 'รอพิจารณา', 'in_progress' => 'กำลังดำเนินการ', 'waiting_parts' => 'รออะไหล่', 'waiting_approval' => 'รออนุมัติ',
        'approved' => 'อนุมัติแล้ว', 'rejected' => 'ไม่ผ่าน', 'resolved' => 'แก้ไขแล้ว', 'closed' => 'ปิด', 'cancelled' => 'ยกเลิก'];
    $charts = [
        rpt_chart('status', 'แยกตามสถานะ', 'bar', 'key', [['key' => 'cnt', 'name' => 'จำนวน', 'tone' => 'primary']], cf_req_group($pdo, $w, $range, $params, 'mr.status', 'key')),
    ];

    $pg = rpt_page_params($opts);
    $sel = 'SELECT mr.id, mr.request_code, mr.title, mr.priority, mr.status,
                a.code AS asset_code, a.name AS asset_name, d.name AS department,
                u.full_name AS requested_by, mr.created_at, mr.reviewed_at,
                wo.work_order_no, wo.id AS wo_id
            FROM maintenance_requests mr
            LEFT JOIN asset_registry a ON a.id = mr.asset_id
            LEFT JOIN departments d ON d.id = mr.department_id
            LEFT JOIN users u ON u.id = mr.requested_by
            LEFT JOIN repair wo ON wo.id = mr.work_order_id' . $whereFull . '
            ORDER BY mr.created_at DESC LIMIT ' . $pg['limit'] . ' OFFSET ' . $pg['offset'];
    $st = $pdo->prepare($sel);
    $st->execute($params);
    $rows = $st->fetchAll(PDO::FETCH_ASSOC);
    foreach ($rows as &$r) {
        $r['priority_lbl'] = $r['priority'];
        $r['_href'] = $r['wo_id'] ? '/repair/view?id=' . (int)$r['wo_id'] : null;
    }
    unset($r);
    $cnt = $pdo->prepare('SELECT COUNT(*) FROM maintenance_requests mr' . $whereFull);
    $cnt->execute($params);
    $totalAll = (int)$cnt->fetchColumn();

    $cols = [
        rpt_col('request_code', 'รหัสคำขอ', 'left', 'link'),
        rpt_col('title', 'หัวข้อ', 'left', 'text'),
        rpt_col('asset_code', 'เครื่องจักร', 'left', 'text'),
        rpt_col('priority', 'ความสำคัญ', 'center', 'status'),
        rpt_col('status', 'สถานะ', 'center', 'status'),
        rpt_col('requested_by', 'ผู้แจ้ง', 'left', 'text'),
        rpt_col('department', 'แผนก', 'left', 'text'),
        rpt_col('created_at', 'วันที่แจ้ง', 'center', 'datetime'),
        rpt_col('reviewed_at', 'วันที่พิจารณา', 'center', 'datetime'),
        rpt_col('work_order_no', 'WO ที่แปลง', 'left', 'link'),
    ];
    foreach ($cols as &$c) $c['type'] = $c['key'] === 'request_code' || $c['key'] === 'work_order_no' ? 'link' : $c['type'];

    return [
        'resource' => 'requests',
        'title_th' => 'รายงานคำขอแจ้งซ่อม (Maintenance Request)', 'title_en' => 'Maintenance Request Report',
        'kpi' => $kpi, 'charts' => $charts,
        'table' => ['columns' => $cols, 'rows' => $rows, 'total' => $totalAll, 'page' => (int)($pg['offset'] / max(1, $pg['limit'])), 'page_size' => $pg['limit']],
        'note' => 'Conversion Rate = คำขอที่ถูกแปลงเป็นใบสั่งงาน ÷ คำขอทั้งหมดในช่วงนี้ — ใช้ร่วมกับ New/Rejected ในการประเมินกระบวนการรับงาน',
    ];
}

function cf_req_group(PDO $pdo, array $w, ?array $range, array $params, string $expr, string $alias): array {
    $rangeSql = kpi_range_sql($range, 'mr.created_at');
    $st = $pdo->prepare('SELECT ' . $expr . ' AS `' . $alias . '`, COUNT(*) AS cnt FROM maintenance_requests mr' . $w['where'] . $rangeSql . ' GROUP BY ' . $expr . ' ORDER BY cnt DESC');
    $st->execute($params);
    return $st->fetchAll(PDO::FETCH_ASSOC);
}

