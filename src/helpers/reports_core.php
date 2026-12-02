<?php
/* ───────────────────────── 0. Indexes (performance) ───────────────────────── */

function rpt_ensure_indexes(PDO $pdo): void {
    // สร้าง index เฉพาะเมื่อสั่งผ่าน env (REPORTS_AUTO_INDEX=1) — ไม่รัน DDL ในทุก request
    // ค่าเริ่มต้น: index ถูกสร้างไว้แล้ว (8 ตัว) และตรวจสอบย้อนหลังผ่าน CLI:
    //   php -r 'require "src/helpers/reports.php"; $GLOBALS["REPORTS_FORCE_INDEX"]=1; rpt_ensure_indexes(getDb());'
    if (getenv('REPORTS_AUTO_INDEX') !== '1' && empty($GLOBALS['REPORTS_FORCE_INDEX'])) {
        return;
    }
    $want = [
        ['repair', ['status']],
        ['repair', ['created_at']],
        ['repair', ['completed_at']],
        ['maintenance_requests', ['created_at']],
        ['repair_spare_parts', ['created_at']],
        ['pm_am', ['due_date']],
        ['pm_am', ['completed_at']],
        ['inspection_schedules', ['completed_at']],
    ];
    foreach ($want as [$table, $cols]) {
        $name = 'idx_rpt_' . $table . '_' . implode('_', $cols);
        $st = $pdo->prepare("SELECT COUNT(*) FROM information_schema.statistics WHERE table_schema = DATABASE() AND table_name = ? AND index_name = ?");
        $st->execute([$table, $name]);
        if ((int)$st->fetchColumn() > 0) continue;
        try {
            $pdo->exec("ALTER TABLE `$table` ADD INDEX `$name` (`" . implode('`,`', $cols) . "`)");
        } catch (Throwable $e) {
            error_log('[reports] index skip: ' . $e->getMessage());
        }
    }
}

/* ───────────────────────── 1. Options / Scope ───────────────────────── */

/** แปลง $_GET เป็น opts สำหรับ kpi.php เดียวกับ dashboard (สูตรเดิมเป๊ะ) */
function rpt_opts(array $exclude = []): array {
    $out = [
        'role_id' => (int)($_SESSION['role_id'] ?? 0),
        'user_id' => (int)($_SESSION['user_id'] ?? 0),
        'range' => (string)($_GET['range'] ?? ''),
        'range_start' => (string)($_GET['range_start'] ?? ''),
        'range_end' => (string)($_GET['range_end'] ?? ''),
        'department_id' => (string)($_GET['department_id'] ?? ''),
        'location_id' => (string)($_GET['location_id'] ?? ''),
        'asset_id' => (string)($_GET['asset_id'] ?? ''),
        'asset_category' => (string)($_GET['asset_category'] ?? ''),
        'technician_id' => (string)($_GET['technician_id'] ?? ''),
        'source_type' => (string)($_GET['source_type'] ?? ''),
        'priority' => (string)($_GET['priority'] ?? ''),
        'status' => (string)($_GET['status'] ?? ''),
        // export ต้องได้ชุดข้อมูลครบตาม filter (rpt_page_params ใช้ flag นี้)
        'export' => (string)($_GET['export'] ?? ''),
    ];
    foreach ($exclude as $k) unset($out[$k]);
    return $out;
}

/** เงื่อนไข WHERE บน repair (r.) + params — ใช้ kpi_filters + kpi_scope เดียวกับ dashboard */
function rpt_repair_where(PDO $pdo, array $opts): array {
    $flt = kpi_filters($pdo, $opts);
    $scope = kpi_scope($pdo, (int)($opts['role_id'] ?? 0), (int)($opts['user_id'] ?? 0));
    $where = ' WHERE 1=1 ' . $flt['sql'] . $scope['sql'];
    $params = array_merge($flt['params'], $scope['params']);
    return ['where' => $where, 'params' => $params];
}

/** เงื่อนไข WHERE บน maintenance_requests (mr.) พร้อม scope: operator/technician เห็นเฉพาะที่ตนแจ้ง */
function rpt_request_where(PDO $pdo, array $opts): array {
    $roleId = (int)($opts['role_id'] ?? 0);
    $uid = (int)($opts['user_id'] ?? 0);
    $flt = kpi_filters($pdo, $opts);
    $parts = [];
    $params = [];
    if (isset($opts['department_id']) && (int)$opts['department_id'] > 0) {
        $parts[] = 'mr.department_id = ?';
        $params[] = (int)$opts['department_id'];
    }
    if (isset($opts['location_id']) && (int)$opts['location_id'] > 0) {
        $parts[] = 'mr.location_id = ?';
        $params[] = (int)$opts['location_id'];
    }
    if (isset($opts['asset_id']) && (int)$opts['asset_id'] > 0) {
        $parts[] = 'mr.asset_id = ?';
        $params[] = (int)$opts['asset_id'];
    }
    if (isset($opts['priority']) && $opts['priority'] !== '') {
        $parts[] = 'mr.priority = ?';
        $params[] = (string)$opts['priority'];
    }
    if (isset($opts['status']) && $opts['status'] !== '') {
        $parts[] = 'mr.status = ?';
        $params[] = (string)$opts['status'];
    }
    if ($roleId === 3 || $roleId === 4) {
        $parts[] = 'mr.requested_by = ?';
        $params[] = $uid;
    }
    $sql = $parts ? ' WHERE 1=1 AND ' . implode(' AND ', $parts) : ' WHERE 1=1 ';
    return ['where' => $sql, 'params' => $params];
}

/** กลุ่มเดือน x ใบสำหรับเทรนด์ (ตาม range หรือ 12 เดือนล่าสุด) */
function rpt_month_buckets(?array $range, int $n = 12): array {
    if ($range) {
        $start = date('Y-m', strtotime($range['start']));
        $end = date('Y-m', strtotime($range['end']));
    } else {
        $end = date('Y-m');
        $start = date('Y-m', strtotime('-' . ($n - 1) . ' months'));
    }
    $out = [];
    $cur = $start;
    while ($cur <= $end) {
        [$y, $m] = array_map('intval', explode('-', $cur));
        $out[$cur] = ['ym' => $cur, 'label' => sprintf('%s %04d', __rpt_month_th((string)$m), $y)];
        $cur = date('Y-m', strtotime($cur . '-01 +1 month'));
        if (count($out) > 60) break;
    }
    return $out;
}

function __rpt_month_th(string $m): string {
    static $map = ['1' => 'ม.ค.', '2' => 'ก.พ.', '3' => 'มี.ค.', '4' => 'เม.ย.', '5' => 'พ.ค.', '6' => 'มิ.ย.',
        '7' => 'ก.ค.', '8' => 'ส.ค.', '9' => 'ก.ย.', '10' => 'ต.ค.', '11' => 'พ.ย.', '12' => 'ธ.ค.'];
    return $map[ltrim($m, '0')] ?? $m;
}

/* ───────────────────────── 2. Permission / Meta ───────────────────────── */

function rpt_permitted(string $resource, int $roleId, ?PDO $pdo = null): bool {
    // R9-5: honor menu_permissions when PDO available (changes in /roles take effect)
    $menuKey = null;
    if ($resource === 'technicians') $menuKey = 'workforce';
    elseif ($resource === 'cost') $menuKey = null; // cost visibility is role-based business rule
    else $menuKey = 'reports';

    if ($pdo !== null && $menuKey !== null) {
        try {
            $st = $pdo->prepare('SELECT is_granted FROM menu_permissions WHERE role_id = ? AND menu_key = ?');
            $st->execute([$roleId, $menuKey]);
            $row = $st->fetchColumn();
            if ($row !== false) {
                if ((int)$row === 0) return false;
            }
        } catch (Throwable $e) {
            // fall through to role-based logic
        }
    }

    switch ($resource) {
        case 'cost':            return kpi_can_see_cost($roleId); // 1,2,6
        case 'technicians':     return in_array($roleId, [1, 2, 6, 7], true);
        default:                return true;
    }
}

function rpt_scope_label(int $roleId): string {
    switch ($roleId) {
        case 3:  return 'เฉพาะงานที่มอบหมาย / เข้าร่วม (Technician)';
        case 4:  return 'เฉพาะงานที่ตนเองแจ้ง (Operator)';
        case 5:  return 'ดูได้ทุกหน่วยงาน (อ่านอย่างเดียว)';
        default: return 'ภาพรวมทุกหน่วยงาน';
    }
}

function rpt_meta(PDO $pdo, array $user, string $resource): array {
    $roleId = kpi_resolve_role($pdo, $user);
    $roleName = (string)($_SESSION['role_name'] ?? $_SESSION['role'] ?? ($user['role'] ?? ''));
    return [
        'user' => ['id' => (int)$user['id'], 'full_name' => $user['full_name'], 'role_id' => $roleId, 'role_name' => $roleName],
        'scope' => ['label' => rpt_scope_label($roleId), 'can_cost' => kpi_can_see_cost($roleId)],
        'perm' => [
            'cost' => kpi_can_see_cost($roleId),
            'supervisor' => canSupervisor(),
            'plan' => canPlanWork(),
            'review' => canReviewRequest(),
        ],
        'generated_at' => date('Y-m-d H:i:s'),
    ];
}

function rpt_audit_filter_json(): string {
    $keys = ['range', 'range_start', 'range_end', 'department_id', 'location_id', 'asset_id', 'asset_category',
        'technician_id', 'source_type', 'priority', 'status', 'group_by', 'year', 'month'];
    $out = [];
    foreach ($keys as $k) {
        if (isset($_GET[$k]) && $_GET[$k] !== '') $out[$k] = $_GET[$k];
    }
    return json_encode($out, JSON_UNESCAPED_UNICODE);
}

function rpt_log_audit(PDO $pdo, int $uid, string $name, string $report, string $exportType, int $rows): void {
    try {
        $st = $pdo->prepare('INSERT INTO report_audit_log (user_id, user_name, report, filters, export_type, row_count) VALUES (?,?,?,?,?,?)');
        $st->execute([$uid ?: null, pii_mask_name($name), $report, rpt_audit_filter_json(), $exportType, $rows]);
    } catch (Throwable $e) {
        error_log('[reports] audit: ' . $e->getMessage());
    }
}

/* ───────────────────────── 3. Canonical builders ───────────────────────── */

function rpt_kpi(string $key, string $label, $value, string $unit = '', string $tone = '', string $fmt = 'number'): array {
    return ['key' => $key, 'label' => $label, 'value' => $value, 'unit' => $unit, 'tone' => $tone, 'fmt' => $fmt];
}

function rpt_chart(string $id, string $title, string $kind, string $xKey, array $keys, array $data, string $desc = ''): array {
    return ['id' => $id, 'title' => $title, 'kind' => $kind, 'xKey' => $xKey, 'keys' => $keys, 'data' => $data, 'desc' => $desc];
}

function rpt_col(string $key, string $label, string $align = 'left', string $type = 'text'): array {
    return ['key' => $key, 'label' => $label, 'align' => $align, 'type' => $type];
}

function rpt_page_params(array $opts, int $default = 50, int $max = 300): array {
    // export: ต้องได้ข้อมูลครบทั้งชุดตาม filter เดียวกับหน้าจอ ไม่ใช่แค่หน้าละ 50 แถว
    if (!empty($opts['export'])) {
        return ['limit' => 50000, 'offset' => 0, 'group_by' => (string)($_GET['group_by'] ?? '')];
    }
    $limit = min($max, max(1, (int)($_GET['limit'] ?? $default)));
    $offset = max(0, (int)($_GET['offset'] ?? 0));
    $groupBy = (string)($_GET['group_by'] ?? '');
    return ['limit' => $limit, 'offset' => $offset, 'group_by' => $groupBy];
}

