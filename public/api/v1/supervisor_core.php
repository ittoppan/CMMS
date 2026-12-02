<?php
/**
 * supervisor_core.php — Phase 14 shared helpers (p14_*)
 * Split out of supervisor.php (verbatim move, no logic change).
 */
function p14_uid(): int {
    return (int)($_SESSION['user_id'] ?? 0);
}

function p14_input(): array {
    $d = json_decode(file_get_contents('php://input'), true);
    return is_array($d) ? $d : [];
}

function p14_name(PDO $pdo, int $uid): string {
    if (!$uid) return '-';
    $st = $pdo->prepare('SELECT full_name FROM users WHERE id = ?');
    $st->execute([$uid]);
    return (string)($st->fetchColumn() ?: '-');
}

function p14_active_statuses(): array {
    return ['open', 'acknowledged', 'draft', 'pending_approval', 'approved', 'assigned', 'accepted',
        'in_progress', 'paused', 'waiting_parts', 'pending_parts', 'waiting_external', 'waiting_approval',
        'completed', 'pending_verification', 'resolved'];
}

function p14_done_statuses(): array {
    return ['closed', 'cancelled', 'rejected', 'verified', 'done', 'skipped'];
}

function p14_is_overdue(array $r): bool {
    return kpi_is_overdue($r);
}

function p14_overdue_days(array $r): int {
    return kpi_overdue_days($r);
}

function p14_log_repair(PDO $pdo, int $id, string $action, string $desc, $oldValue, $newValue, ?int $uid = null): void {
    try {
        $st = $pdo->prepare('INSERT INTO repair_activity_log (repair_id, user_id, action, description, old_value, new_value, created_at)
                             VALUES (?,?,?,?,?,?,NOW())');
        $desc = pii_mask_text((string)$desc, []);
        $oldValue = pii_mask_value($oldValue, null, []);
        $newValue = pii_mask_value($newValue, null, []);
        $st->execute([$id, $uid ?? p14_uid(), $action, $desc, $oldValue, $newValue]);
    } catch (Exception $e) {
        error_log('[supervisor.php] repair_activity_log: ' . pii_mask_text($e->getMessage()));
    }
}

function p14_log_mr(PDO $pdo, int $reqId, string $action, string $desc, $oldValue, $newValue): void {
    try {
        $st = $pdo->prepare('INSERT INTO maintenance_request_activity (request_id, user_id, action, description, old_value, new_value, created_at)
                             VALUES (?,?,?,?,?,?,NOW())');
        $desc = pii_mask_text((string)$desc, []);
        $oldValue = pii_mask_value($oldValue, null, []);
        $newValue = pii_mask_value($newValue, null, []);
        $st->execute([$reqId, p14_uid(), $action, $desc, $oldValue, $newValue]);
    } catch (Exception $e) {
        error_log('[supervisor.php] maintenance_request_activity: ' . pii_mask_text($e->getMessage()));
    }
}

function p14_set_status(PDO $pdo, int $id, string $newStatus, array $extra = []): void {
    $fields = ['status = ?', 'status_changed_at = NOW()'];
    $values = [$newStatus];
    foreach ($extra as $col => $val) {
        if ($val === null) {
            $fields[] = "$col = NULL";
        } else {
            $fields[] = "$col = ?";
            $values[] = $val;
        }
    }
    $values[] = $id;
    $pdo->prepare('UPDATE repair SET ' . implode(', ', $fields) . ' WHERE id = ?')->execute($values);
}

function p14_fetch_wo(PDO $pdo, int $id): array {
    $st = $pdo->prepare('SELECT r.*, a.code AS asset_code, a.name AS asset_name,
                                u.full_name AS assigned_name,
                                (SELECT mr.request_code FROM maintenance_requests mr WHERE mr.work_order_id = r.id) AS request_code
                         FROM repair r
                         LEFT JOIN asset_registry a ON a.id = r.asset_id
                         LEFT JOIN users u ON u.id = r.assigned_to
                         WHERE r.id = ?');
    $st->execute([$id]);
    $row = $st->fetch(PDO::FETCH_ASSOC);
    if (!$row) {
        http_response_code(404);
        echo json_encode(['error' => 'ไม่พบใบสั่งงาน'], JSON_UNESCAPED_UNICODE);
        exit;
    }
    return $row;
}

function p14_tech_ok(PDO $pdo, int $id): bool {
    if (canSupervisor()) return true;
    return isTechnician() && isWorkAssignee($pdo, 'repair', $id);
}

function p14_conflicts(PDO $pdo, array $userIds, ?string $start, ?string $end, int $excludeRepairId): array {
    if (!$start || !$end || $start >= $end) return [];
    $out = [];
    foreach (array_values(array_unique(array_filter($userIds, fn($u) => (int)$u > 0))) as $uid) {
        $st = $pdo->prepare(
            'SELECT r.work_order_no, r.title, r.planned_start_at, r.planned_end_at
             FROM repair r
             WHERE r.id != ? AND r.status NOT IN ("closed","cancelled","rejected","verified","done","skipped")
               AND r.planned_start_at IS NOT NULL AND r.planned_end_at IS NOT NULL
               AND r.planned_start_at < ? AND r.planned_end_at > ?
               AND (r.assigned_to = ? OR EXISTS (
                     SELECT 1 FROM work_assignees wa WHERE wa.ref_type="repair" AND wa.ref_id=r.id AND wa.user_id=?
                   ))
             LIMIT 20');
        $st->execute([$excludeRepairId, $end, $start, (int)$uid, (int)$uid]);
        foreach ($st->fetchAll(PDO::FETCH_ASSOC) as $row) {
            $out[] = ['user_id' => (int)$uid, 'user_name' => p14_name($pdo, (int)$uid), 'wo' => $row['work_order_no'], 'title' => $row['title']];
        }
    }
    return $out;
}

function p14_notify_user(PDO $pdo, int $uid, string $title, string $message, string $url): void {
    if (!$uid) return;
    try {
        sendNotificationToUser($uid, $title, $message, $url);
    } catch (Exception $e) {
        error_log('[supervisor.php] notify: ' . $e->getMessage());
    }
}

/** ลง Notification Center (inbox) — channels=['app'] เสมอ (external channel ยังใช้ workflow เดิม) */
function p14_center(PDO $pdo, string $module, string $event, string $type, array $vars = [], array $users = [], array $roles = [1, 2, 6], ?string $url = null, int $refId = 0, string $refType = ''): void {
    try {
        $reasonLabels = ['waiting_parts' => 'รออะไหล่', 'waiting_spare' => 'รออะไหล่', 'production_stop' => 'หยุดผลิต', 'contractor' => 'รอผู้รับเหมา', 'waiting_approval' => 'รอการอนุมัติ', 'other' => 'อื่น ๆ'];
        if (!empty($vars['reason'])) $vars['reason'] = $reasonLabels[$vars['reason']] ?? $vars['reason'];
        NotificationCenterService::notify($pdo, [
            'module' => $module, 'event' => $event, 'type' => $type,
            'ref_type' => $refType, 'ref_id' => $refId,
            'template' => $module . ':' . $event,
            'vars' => $vars,
            'users' => $users,
            'roles' => $roles,
            'exclude_users' => [p14_uid()],
            'channels' => ['app'],
            'dedup_hours' => 1,
            'url' => (string)($url ?? ''),
        ]);
    } catch (Exception $e) {
        error_log('[supervisor.php] center notify: ' . $e->getMessage());
    }
}

function p14_require_mr_open(PDO $pdo, int $id): array {
    $st = $pdo->prepare('SELECT mr.*, u.full_name AS requested_name, a.code AS asset_code, a.name AS asset_name
                         FROM maintenance_requests mr
                         LEFT JOIN users u ON u.id = mr.requested_by
                         LEFT JOIN asset_registry a ON a.id = mr.asset_id
                         WHERE mr.id = ?');
    $st->execute([$id]);
    $mr = $st->fetch(PDO::FETCH_ASSOC);
    if (!$mr) {
        http_response_code(404);
        echo json_encode(['error' => 'ไม่พบคำขอ'], JSON_UNESCAPED_UNICODE);
        exit;
    }
    if (in_array($mr['status'], ['approved', 'rejected', 'cancelled'], true)) {
        http_response_code(409);
        echo json_encode(['error' => 'คำขอนี้ถูกจัดการไปแล้ว (สถานะ: ' . $mr['status'] . ')'], JSON_UNESCAPED_UNICODE);
        exit;
    }
    return $mr;
}

function p14_sync_mr_status(PDO $pdo, int $woId, string $status): void {
    $pdo->prepare('UPDATE maintenance_requests SET status = ?, updated_at = NOW()
                   WHERE work_order_id = ? AND status NOT IN ("rejected","cancelled","closed")')
        ->execute([$status, $woId]);
}/* ─────────────────────────── GET ─────────────────────────── */

