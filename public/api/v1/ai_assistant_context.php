<?php
function ai_sessions(PDO $pdo, int $userId): array {
    $st = $pdo->prepare('SELECT id, title, scope, created_at, updated_at FROM ai_chat_sessions WHERE user_id = ? ORDER BY updated_at DESC, id DESC');
    $st->execute([$userId]);
    return $st->fetchAll(PDO::FETCH_ASSOC);
}

function ai_messages(PDO $pdo, int $sessionId): array {
    $st = $pdo->prepare('SELECT id, role, content, created_at FROM ai_chat_messages WHERE session_id = ? ORDER BY id ASC');
    $st->execute([$sessionId]);
    return $st->fetchAll(PDO::FETCH_ASSOC);
}

function ai_technician_summary(PDO $pdo, int $technicianId): array {
    $counts = [];
    $st = $pdo->prepare('SELECT status, COUNT(*) AS c FROM repair WHERE assigned_to = ? GROUP BY status');
    $st->execute([$technicianId]);
    foreach ($st->fetchAll(PDO::FETCH_ASSOC) as $row) {
        $counts[$row['status']] = (int)$row['c'];
    }
    $overdue = 0;
    try {
        $st = $pdo->prepare("SELECT COUNT(*) FROM repair WHERE assigned_to = ? AND sla_due_at IS NOT NULL AND sla_due_at < NOW() AND status NOT IN ('completed','cancelled','closed')");
        $st->execute([$technicianId]);
        $overdue = (int)$st->fetchColumn();
    } catch (Throwable $e) {
        $overdue = 0;
    }
    $recent = [];
    try {
        $st = $pdo->prepare('SELECT id, work_order_no, title, status, priority, created_at FROM repair WHERE assigned_to = ? ORDER BY id DESC LIMIT 5');
        $st->execute([$technicianId]);
        $recent = $st->fetchAll(PDO::FETCH_ASSOC);
    } catch (Throwable $e) {
        $recent = [];
    }
    $open = 0;
    foreach ($counts as $s => $c) {
        if (!in_array($s, ['completed', 'cancelled', 'closed'], true)) $open += $c;
    }
    return [
        'technician_id' => $technicianId,
        'counts' => $counts,
        'open' => $open,
        'overdue' => $overdue,
        'recent' => $recent,
    ];
}

function ai_system_open_stats(PDO $pdo): array {
    // สถานะงานที่ยังไม่ปิดของระบบทั้งหมด (status NOT IN closed-ish) + งานเกิน SLA + งานล่าสุด
    $stats = ['open' => 0, 'overdue' => 0, 'recent' => []];
    try {
        $st = $pdo->query("SELECT COUNT(*) AS c FROM repair WHERE status NOT IN ('completed','cancelled','closed')");
        $stats['open'] = (int)$st->fetchColumn();
        $st = $pdo->query("SELECT COUNT(*) AS c FROM repair WHERE sla_due_at IS NOT NULL AND sla_due_at < NOW() AND status NOT IN ('completed','cancelled','closed')");
        $stats['overdue'] = (int)$st->fetchColumn();
        $st = $pdo->prepare("SELECT id, work_order_no, title, status, priority, assigned_to, created_at FROM repair WHERE status NOT IN ('completed','cancelled','closed') ORDER BY id DESC LIMIT 5");
        $st->execute();
        $stats['recent'] = $st->fetchAll(PDO::FETCH_ASSOC);
    } catch (Throwable $e) {
        // ignore — ไม่ให้ stats helper พังทำให้ flow หลักหยุด
    }
    return $stats;
}

function ai_context_overview(PDO $pdo): array {
    // ภาพรวมข้อมูลสำคัญของระบบสำหรับ AI Assistant context
    $ov = [
        'open_repairs' => 0,
        'overdue' => 0,
        'job_types' => [],
        'job_statuses' => [],
        'failure_codes' => [],
        'spare_parts' => [],
    ];
    try {
        $ov['open_repairs'] = (int)$pdo->query("SELECT COUNT(*) AS c FROM repair WHERE status NOT IN ('completed','cancelled','closed')")->fetchColumn();
        $ov['overdue'] = (int)$pdo->query("SELECT COUNT(*) AS c FROM repair WHERE sla_due_at IS NOT NULL AND sla_due_at < NOW() AND status NOT IN ('completed','cancelled','closed')")->fetchColumn();
    } catch (Throwable $e) { /* ignore */ }
    try {
        $st = $pdo->prepare("SELECT option_value, option_label, option_label_en, option_emoji FROM repair_options WHERE option_type = 'job_type' AND is_active = 1 ORDER BY sort_order ASC");
        $st->execute();
        $ov['job_types'] = $st->fetchAll(PDO::FETCH_ASSOC);
    } catch (Throwable $e) { /* ignore */ }
    try {
        $st = $pdo->prepare("SELECT option_value, option_label, option_label_en, option_emoji FROM repair_options WHERE option_type = 'job_status' AND is_active = 1 ORDER BY sort_order ASC");
        $st->execute();
        $ov['job_statuses'] = $st->fetchAll(PDO::FETCH_ASSOC);
    } catch (Throwable $e) { /* ignore */ }
    try {
        $st = $pdo->prepare("SELECT id, code, name, category, description, is_active FROM failure_codes ORDER BY id ASC LIMIT 50");
        $st->execute();
        $ov['failure_codes'] = $st->fetchAll(PDO::FETCH_ASSOC);
    } catch (Throwable $e) { /* ignore */ }
    try {
        $st = $pdo->prepare("SELECT id, code, name, category, stock_qty, reorder_qty, unit_price FROM spare_parts ORDER BY id ASC LIMIT 50");
        $st->execute();
        $ov['spare_parts'] = $st->fetchAll(PDO::FETCH_ASSOC);
    } catch (Throwable $e) { /* ignore */ }
    // Module-level counts — ให้ AI เห็นภาพรวมสิ่งที่มีในแต่ละโมดูล
    foreach ([
        'maintenance_requests' => 'maintenance_requests',
        'asset_registry' => 'asset_registry',
        'pm_am_plans' => 'pm_am_plans',
    ] as $key => $table) {
        try {
            $ov[$key] = (int)$pdo->query("SELECT COUNT(*) FROM " . $table)->fetchColumn();
        } catch (Throwable $e) { $ov[$key] = 0; }
    }
    return $ov;
}

