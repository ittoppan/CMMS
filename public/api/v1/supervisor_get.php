<?php
/**
 * supervisor_get.php — Phase 14 read endpoints (GET actions)
 * Split out of supervisor.php (verbatim move, no logic change).
 */
function supGetKpis(PDO $pdo): void {
    // KPI ทั้งหมดคำนวณจากสูตรกลางใน src/helpers/kpi.php (ห้าม replicate)
    $opts = [
        'role_id' => currentRoleId(),
        'user_id' => (int)($_SESSION['user_id'] ?? 0),
        'range' => (string)($_GET['range'] ?? ''),
        'range_start' => (string)($_GET['range_start'] ?? ''),
        'range_end' => (string)($_GET['range_end'] ?? ''),
        'department_id' => '',
        'location_id' => '',
        'asset_id' => '',
        'asset_category' => '',
        'technician_id' => '',
        'source_type' => '',
        'priority' => '',
        'status' => '',
    ];
    $core = kpi_core_metrics($pdo, $opts);

    echo json_encode([
        'counts' => $core['counts'],
        'mttr_hours' => $core['mttr_hours'],
        'mtbf_hours' => $core['mtbf_hours'],
        'avg_response_minutes' => $core['avg_response_minutes'],
        'sla_compliance_pct' => $core['sla_compliance_pct'],
        'pm_compliance_pct' => $core['pm_compliance_pct'],
        'top_overdue' => kpi_top_overdue($pdo, $opts, 5),
        'can' => [
            'review' => canReviewRequest(),
            'plan' => canPlanWork(),
            'verify' => canVerifyWork(),
            'tech' => isTechnician(),
            'role_id' => currentRoleId(),
        ],
    ], JSON_UNESCAPED_UNICODE);
}

function supGetQueue(PDO $pdo): void {
    $g = (string)($_GET['group'] ?? 'all');
    $search = trim((string)($_GET['search'] ?? ''));
    $priority = trim((string)($_GET['priority'] ?? ''));
    $assetId = (int)($_GET['asset_id'] ?? 0);
    $assigneeId = (int)($_GET['assignee_id'] ?? 0);
    $sort = (string)($_GET['sort'] ?? 'priority');
    $dir = (($_GET['order'] ?? 'desc') === 'asc') ? 'ASC' : 'DESC';
    $limit = min(300, max(1, (int)($_GET['limit'] ?? 100)));
    $offset = max(0, (int)($_GET['offset'] ?? 0));

    $items = [];

    $wos = $pdo->query('SELECT r.*, a.code AS asset_code, a.name AS asset_name,
                                u.full_name AS assigned_name
                         FROM repair r
                         LEFT JOIN asset_registry a ON a.id = r.asset_id
                         LEFT JOIN users u ON u.id = r.assigned_to
                         WHERE r.status NOT IN ("cancelled","rejected","draft","done","skipped")
                         ORDER BY r.created_at DESC')->fetchAll(PDO::FETCH_ASSOC);
    foreach ($wos as $r) {
        $team = getWorkAssignees($pdo, 'repair', (int)$r['id']);
        $items[] = [
            'kind' => 'workorder',
            'ref_id' => (int)$r['id'],
            'code' => (string)$r['work_order_no'],
            'title' => (string)$r['title'],
            'asset_id' => (int)($r['asset_id'] ?? 0),
            'asset_code' => (string)($r['asset_code'] ?? ''),
            'asset_name' => (string)($r['asset_name'] ?? ''),
            'priority' => (string)$r['priority'],
            'status' => (string)$r['status'],
            'severity' => (string)$r['priority'],
            'assignee_id' => (int)($r['assigned_to'] ?? 0),
            'assignee_name' => (string)($r['assigned_name'] ?? ''),
            'team' => $team,
            'planned_start_at' => $r['planned_start_at'],
            'planned_end_at' => $r['planned_end_at'],
            'sla_due_at' => $r['sla_due_at'],
            'estimated_completion_date' => $r['estimated_completion_date'],
            'created_at' => (string)$r['created_at'],
            'source' => (string)($r['source_type'] ?? 'breakdown'),
            'request_code' => '',
            'overdue' => p14_is_overdue($r),
            'overdue_days' => p14_overdue_days($r),
        ];
    }

    $mrs = $pdo->query('SELECT mr.*, a.code AS asset_code, a.name AS asset_name, u.full_name AS requested_name
                        FROM maintenance_requests mr
                        LEFT JOIN asset_registry a ON a.id = mr.asset_id
                        LEFT JOIN users u ON u.id = mr.requested_by
                        WHERE mr.status NOT IN ("cancelled")
                        ORDER BY mr.created_at DESC')->fetchAll(PDO::FETCH_ASSOC);
    foreach ($mrs as $m) {
        $woNo = '';
        if (!empty($m['work_order_id'])) {
            $q = $pdo->prepare('SELECT work_order_no FROM repair WHERE id = ?');
            $q->execute([(int)$m['work_order_id']]);
            $woNo = (string)$q->fetchColumn();
        }
        $items[] = [
            'kind' => 'request',
            'ref_id' => (int)$m['id'],
            'code' => (string)$m['request_code'],
            'title' => (string)$m['title'],
            'asset_id' => (int)($m['asset_id'] ?? 0),
            'asset_code' => (string)($m['asset_code'] ?? ''),
            'asset_name' => (string)($m['asset_name'] ?? ''),
            'priority' => (string)$m['priority'],
            'status' => (string)$m['status'],
            'severity' => (string)($m['severity'] ?? 'medium'),
            'assignee_id' => (int)($m['requested_by'] ?? 0),
            'assignee_name' => (string)($m['requested_name'] ?? ''),
            'team' => [],
            'planned_start_at' => null,
            'planned_end_at' => null,
            'sla_due_at' => null,
            'estimated_completion_date' => null,
            'created_at' => (string)$m['created_at'],
            'source' => 'request',
            'request_code' => $woNo,
            'overdue' => p14_is_overdue($m),
            'overdue_days' => p14_overdue_days($m),
        ];
    }

    if ($g !== 'all') {
        $items = array_filter($items, function ($it) use ($g) {
            $s = $it['status'];
            switch ($g) {
                case 'new_requests':     return $it['kind'] === 'request' && $s === 'open';
                case 'pending_review':   return $it['kind'] === 'request' && in_array($s, ['open', 'in_progress', 'waiting_parts', 'waiting_approval'], true);
                case 'pending_approval': return $it['kind'] === 'workorder' && in_array($s, ['pending_approval', 'approved'], true) && !$it['assignee_id'];
                case 'unassigned':       return $it['kind'] === 'workorder' && in_array($s, ['open', 'acknowledged'], true) && !$it['assignee_id'];
                case 'assigned':         return $it['kind'] === 'workorder' && in_array($s, ['assigned', 'accepted'], true);
                case 'active':           return $it['kind'] === 'workorder' && in_array($s, ['in_progress', 'paused'], true);
                case 'waiting':          return $it['kind'] === 'workorder' && in_array($s, ['waiting_parts', 'waiting_external', 'waiting_approval'], true);
                case 'verification':     return $it['kind'] === 'workorder' && in_array($s, ['completed', 'pending_verification', 'resolved'], true);
                case 'verified':         return $it['kind'] === 'workorder' && in_array($s, ['verified', 'closed'], true);
                case 'overdue':          return (bool)$it['overdue'];
                case 'requests_approved': return $it['kind'] === 'request' && in_array($s, ['approved', 'in_progress', 'waiting_parts', 'waiting_approval', 'resolved', 'closed'], true);
                case 'requests_rejected': return $it['kind'] === 'request' && $s === 'rejected';
            }
            return false;
        });
    }

    if ($search !== '') {
        $q = mb_strtolower($search);
        $items = array_values(array_filter($items, function ($it) use ($q) {
            return mb_strpos(mb_strtolower((string)$it['code']), $q) !== false
                || mb_strpos(mb_strtolower((string)$it['title']), $q) !== false
                || mb_strpos(mb_strtolower((string)$it['asset_code']), $q) !== false
                || mb_strpos(mb_strtolower((string)$it['asset_name']), $q) !== false
                || mb_strpos(mb_strtolower((string)$it['assignee_name']), $q) !== false;
        }));
    }
    if ($priority !== '' && $priority !== 'all') {
        $items = array_values(array_filter($items, fn($it) => $it['priority'] === $priority));
    }
    if ($assetId) {
        $items = array_values(array_filter($items, fn($it) => $it['asset_id'] === $assetId));
    }
    if ($assigneeId) {
        $items = array_values(array_filter($items, fn($it) => $it['assignee_id'] === $assigneeId));
    }

    usort($items, function ($a, $b) use ($sort, $dir) {
        $cmp = 0;
        if ($sort === 'created') {
            $cmp = strtotime((string)$a['created_at']) <=> strtotime((string)$b['created_at']);
        } elseif ($sort === 'sla') {
            $ta = strtotime((string)$a['sla_due_at']);
            $tb = strtotime((string)$b['sla_due_at']);
            $ta = $ta ?: PHP_INT_MAX;
            $tb = $tb ?: PHP_INT_MAX;
            $cmp = $ta <=> $tb;
        } else {
            $pr = ['critical' => 0, 'high' => 1, 'normal' => 1, 'medium' => 2, 'low' => 3];
            $pa = $pr[$a['priority']] ?? 4;
            $pb = $pr[$b['priority']] ?? 4;
            $cmp = $pa <=> $pb;
        }
        return $dir === 'ASC' ? $cmp : -$cmp;
    });

    $total = count($items);
    $pageItems = array_slice($items, $offset, $limit);

    $buckets = [
        'all' => $total,
        'new_requests' => 0, 'pending_review' => 0, 'pending_approval' => 0, 'unassigned' => 0,
        'assigned' => 0, 'active' => 0, 'waiting' => 0, 'verification' => 0, 'verified' => 0, 'overdue' => 0,
    ];
    foreach ($items as $it) {
        $s = $it['status'];
        if ($it['kind'] === 'request' && $s === 'open') $buckets['new_requests']++;
        if ($it['kind'] === 'request' && in_array($s, ['open', 'in_progress', 'waiting_parts', 'waiting_approval'], true)) $buckets['pending_review']++;
        if ($it['kind'] === 'workorder' && in_array($s, ['pending_approval', 'approved'], true) && !$it['assignee_id']) $buckets['pending_approval']++;
        if ($it['kind'] === 'workorder' && in_array($s, ['open', 'acknowledged'], true) && !$it['assignee_id']) $buckets['unassigned']++;
        if ($it['kind'] === 'workorder' && in_array($s, ['assigned', 'accepted'], true)) $buckets['assigned']++;
        if ($it['kind'] === 'workorder' && in_array($s, ['in_progress', 'paused'], true)) $buckets['active']++;
        if ($it['kind'] === 'workorder' && in_array($s, ['waiting_parts', 'waiting_external', 'waiting_approval'], true)) $buckets['waiting']++;
        if ($it['kind'] === 'workorder' && in_array($s, ['completed', 'pending_verification', 'resolved'], true)) $buckets['verification']++;
        if ($it['kind'] === 'workorder' && in_array($s, ['verified', 'closed'], true)) $buckets['verified']++;
        if ($it['overdue']) $buckets['overdue']++;
    }

    echo json_encode([
        'items' => array_values($pageItems),
        'total' => $total,
        'offset' => $offset,
        'limit' => $limit,
        'buckets' => $buckets,
        'can' => [
            'review' => canReviewRequest(),
            'plan' => canPlanWork(),
            'verify' => canVerifyWork(),
            'tech' => isTechnician(),
            'role_id' => currentRoleId(),
        ],
    ], JSON_UNESCAPED_UNICODE);
}

function apiGetRequests(PDO $pdo): void {
    $id = (int)($_GET['id'] ?? 0);
    if ($id) {
        $st = $pdo->prepare('SELECT mr.*, u.full_name AS requested_name, a.code AS asset_code, a.name AS asset_name,
                                    (SELECT work_order_no FROM repair WHERE id = mr.work_order_id) AS work_order_no
                             FROM maintenance_requests mr
                             LEFT JOIN users u ON u.id = mr.requested_by
                             LEFT JOIN asset_registry a ON a.id = mr.asset_id
                             WHERE mr.id = ?');
        $st->execute([$id]);
        $row = $st->fetch(PDO::FETCH_ASSOC);
        if (!$row) { http_response_code(404); echo json_encode(['error' => 'Not found'], JSON_UNESCAPED_UNICODE); exit; }
        $log = $pdo->prepare('SELECT r.id, r.action, r.description, r.old_value, r.new_value, r.created_at, u.full_name AS user_name
                              FROM maintenance_request_activity r LEFT JOIN users u ON u.id = r.user_id
                              WHERE r.request_id = ? ORDER BY r.created_at ASC, r.id ASC');
        $log->execute([$id]);
        $row['activity'] = $log->fetchAll();
        echo json_encode($row, JSON_UNESCAPED_UNICODE);
        exit;
    }

    $status = trim((string)($_GET['status'] ?? ''));
    $priority = trim((string)($_GET['priority'] ?? ''));
    $search = trim((string)($_GET['search'] ?? ''));
    $assetId = (int)($_GET['asset_id'] ?? 0);
    $sql = 'SELECT mr.*, u.full_name AS requested_name, a.code AS asset_code, a.name AS asset_name,
                   (SELECT work_order_no FROM repair WHERE id = mr.work_order_id) AS work_order_no
            FROM maintenance_requests mr
            LEFT JOIN users u ON u.id = mr.requested_by
            LEFT JOIN asset_registry a ON a.id = mr.asset_id
            WHERE 1=1';
    $params = [];
    if ($status !== '' && $status !== 'all') { $sql .= ' AND mr.status = ?'; $params[] = $status; }
    if ($priority !== '' && $priority !== 'all') { $sql .= ' AND mr.priority = ?'; $params[] = $priority; }
    if ($assetId) { $sql .= ' AND mr.asset_id = ?'; $params[] = $assetId; }
    if ($search !== '') {
        $sql .= ' AND (mr.request_code LIKE ? OR mr.title LIKE ? OR a.code LIKE ? OR a.name LIKE ?)';
        $s = "%$search%";
        array_push($params, $s, $s, $s, $s);
    }
    $sql .= ' ORDER BY CASE mr.priority WHEN "critical" THEN 0 WHEN "high" THEN 1 WHEN "normal" THEN 2 ELSE 3 END ASC, mr.created_at DESC';
    $st = $pdo->prepare($sql);
    $st->execute($params);
    echo json_encode(['items' => $st->fetchAll(), 'can' => ['review' => canReviewRequest()]], JSON_UNESCAPED_UNICODE);
}

function apiGetWorkOrders(PDO $pdo): void {
    $id = (int)($_GET['id'] ?? 0);
    if ($id) {
        $row = p14_fetch_wo($pdo, $id);
        $team = getWorkAssignees($pdo, 'repair', $id);
        $row['team'] = $team;
        $row['team_ids'] = array_map('intval', array_column($team, 'user_id'));
        $pause = $pdo->prepare('SELECT p.*, u.full_name AS user_name FROM work_pause_logs p LEFT JOIN users u ON u.id = p.user_id WHERE p.repair_id = ? ORDER BY p.created_at ASC, p.id ASC');
        $pause->execute([$id]);
        $row['pause_log'] = $pause->fetchAll();
        echo json_encode($row, JSON_UNESCAPED_UNICODE);
        exit;
    }

    $status = trim((string)($_GET['status'] ?? ''));
    $search = trim((string)($_GET['search'] ?? ''));
    $assetId = (int)($_GET['asset_id'] ?? 0);
    $sql = 'SELECT r.*, a.code AS asset_code, a.name AS asset_name, u.full_name AS assigned_name
            FROM repair r
            LEFT JOIN asset_registry a ON a.id = r.asset_id
            LEFT JOIN users u ON u.id = r.assigned_to
            WHERE 1=1';
    $params = [];
    if ($status !== '' && $status !== 'all') { $sql .= ' AND r.status = ?'; $params[] = $status; }
    if ($assetId) { $sql .= ' AND r.asset_id = ?'; $params[] = $assetId; }
    if ($search !== '') {
        $sql .= ' AND (r.work_order_no LIKE ? OR r.title LIKE ? OR a.code LIKE ?)';
        $s = "%$search%";
        array_push($params, $s, $s, $s);
    }
    $sql .= ' ORDER BY r.created_at DESC';
    $st = $pdo->prepare($sql);
    $st->execute($params);
    $rows = $st->fetchAll();
    attachWorkTeams($rows, 'repair');
    echo json_encode(['items' => $rows, 'can' => ['plan' => canPlanWork(), 'verify' => canVerifyWork()]], JSON_UNESCAPED_UNICODE);
}

function apiGetSchedule(PDO $pdo): void {
    $view = (string)($_GET['view'] ?? 'week');
    if (!in_array($view, ['day', 'week', 'month'], true)) $view = 'week';
    $today = new DateTime('today');
    if ($view === 'day') {
        $from = clone $today;
        $to = (clone $today)->modify('+1 day');
    } elseif ($view === 'month') {
        $from = (clone $today)->setDate($today->format('Y'), $today->format('m'), 1);
        $to = (clone $from)->modify('+1 month');
    } else {
        $from = (clone $today)->modify('-' . max(0, $today->format('N') - 1) . ' days');
        $to = (clone $from)->modify('+7 days');
    }
    $fromStr = $from->format('Y-m-d 00:00:00');
    $toStr = $to->format('Y-m-d 00:00:00');

    $st = $pdo->prepare('SELECT r.id, r.work_order_no, r.title, r.priority, r.status, r.asset_id, r.assigned_to,
                                r.planned_start_at, r.planned_end_at, r.estimated_duration_minutes, r.sla_due_at,
                                a.code AS asset_code, u.full_name AS assigned_name
                         FROM repair r
                         LEFT JOIN asset_registry a ON a.id = r.asset_id
                         LEFT JOIN users u ON u.id = r.assigned_to
                         WHERE r.planned_start_at IS NOT NULL
                           AND r.status NOT IN ("closed","cancelled","rejected","verified","done","skipped")
                           AND r.planned_start_at >= ? AND r.planned_start_at < ?
                         ORDER BY r.planned_start_at ASC');
    $st->execute([$fromStr, $toStr]);
    $rows = $st->fetchAll();
    attachWorkTeams($rows, 'repair');
    echo json_encode([
        'view' => $view,
        'from' => $from->format('Y-m-d'),
        'to' => $to->format('Y-m-d'),
        'items' => $rows,
    ], JSON_UNESCAPED_UNICODE);
}

function supGetTechnicians(PDO $pdo): void {
    $rows = $pdo->query('SELECT u.id, u.full_name, u.role_id, r.name AS role_name
                         FROM users u
                         LEFT JOIN roles r ON r.id = u.role_id
                         WHERE u.is_active = 1 AND u.role_id IN (1,2,3,6,7)
                         ORDER BY (u.role_id = 3) DESC, u.full_name ASC')->fetchAll(PDO::FETCH_ASSOC);
    $active = p14_active_statuses();
    $in = implode(',', array_fill(0, count($active), '?'));
    foreach ($rows as &$t) {
        $uid = (int)$t['id'];
        $own = $pdo->prepare("SELECT COUNT(*) FROM repair WHERE assigned_to = ? AND status IN ($in)");
        $own->execute(array_merge([$uid], $active));
        $teamSt = $pdo->prepare("SELECT COUNT(DISTINCT wa.ref_id) FROM work_assignees wa JOIN repair r ON r.id = wa.ref_id
                                 WHERE wa.ref_type='repair' AND wa.user_id = ? AND r.status IN ($in)");
        $teamSt->execute(array_merge([$uid], $active));
        $todaySt = $pdo->prepare('SELECT COUNT(*) FROM repair WHERE status IN (' . implode(',', array_fill(0, count($active), '?')) . ')
                                  AND planned_start_at >= CURDATE() AND planned_start_at < DATE_ADD(CURDATE(), INTERVAL 1 DAY)
                                  AND (assigned_to = ? OR EXISTS (SELECT 1 FROM work_assignees wa WHERE wa.ref_type="repair" AND wa.ref_id = repair.id AND wa.user_id = ?))');
        $todaySt->execute(array_merge($active, [$uid, $uid]));
        $sched = $pdo->prepare("SELECT COALESCE(SUM(TIMESTAMPDIFF(MINUTE, planned_start_at, planned_end_at)), 0)
                                FROM repair WHERE status IN ($in)
                                  AND planned_start_at >= CURDATE() AND planned_start_at < DATE_ADD(CURDATE(), INTERVAL 1 DAY)
                                  AND (assigned_to = ? OR EXISTS (SELECT 1 FROM work_assignees wa WHERE wa.ref_type='repair' AND wa.ref_id = repair.id AND wa.user_id = ?))");
        $sched->execute(array_merge($active, [$uid, $uid]));
        $plannedMin = (int)$sched->fetchColumn();
        $t['open_count'] = (int)$own->fetchColumn() + (int)$teamSt->fetchColumn();
        $t['today_count'] = (int)$todaySt->fetchColumn();
        $t['planned_hours_today'] = round($plannedMin / 60, 1);
        $t['available_hours_today'] = round(max(0, 8 - $plannedMin / 60), 1);
    }
    echo json_encode(['items' => $rows], JSON_UNESCAPED_UNICODE);
}

function apiGetPauseLog(PDO $pdo): void {
    $id = (int)($_GET['id'] ?? 0);
    if (!$id) { echo json_encode([]); exit; }
    $st = $pdo->prepare('SELECT p.*, u.full_name AS user_name FROM work_pause_logs p LEFT JOIN users u ON u.id = p.user_id WHERE p.repair_id = ? ORDER BY p.created_at ASC, p.id ASC');
    $st->execute([$id]);
    echo json_encode($st->fetchAll(), JSON_UNESCAPED_UNICODE);
}

function apiGetRequestLog(PDO $pdo): void {
    $id = (int)($_GET['id'] ?? 0);
    if (!$id) { echo json_encode([]); exit; }
    $st = $pdo->prepare('SELECT r.*, u.full_name AS user_name FROM maintenance_request_activity r LEFT JOIN users u ON u.id = r.user_id WHERE r.request_id = ? ORDER BY r.created_at ASC, r.id ASC');
    $st->execute([$id]);
    echo json_encode($st->fetchAll(), JSON_UNESCAPED_UNICODE);
}/* ─────────────────────────── POST ─────────────────────────── */

