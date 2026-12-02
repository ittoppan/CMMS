<?php
/**
 * supervisor_actions.php — Phase 14 write endpoints (POST/PUT actions)
 * Split out of supervisor.php (verbatim move, no logic change).
 */
function apiCreateRequest(PDO $pdo): void {
    requireRole(canRequest(), 'ไม่มีสิทธิ์แจ้งงาน');
    $d = p14_input();
    $title = trim((string)($d['title'] ?? ''));
    $assetId = (int)($d['asset_id'] ?? 0);
    if ($title === '' || !$assetId) {
        http_response_code(400);
        echo json_encode(['error' => 'ต้องระบุชื่อเรื่องและเครื่องจักร'], JSON_UNESCAPED_UNICODE);
        exit;
    }
    $priority = in_array($d['priority'] ?? '', ['low', 'normal', 'high', 'critical'], true) ? $d['priority'] : 'normal';
    $severity = in_array($d['severity'] ?? '', ['low', 'medium', 'high', 'critical'], true) ? $d['severity'] : 'medium';
    $desc = trim((string)($d['description'] ?? ''));
    $finding = trim((string)($d['finding'] ?? $desc));
    $dept = (int)($d['department_id'] ?? 0) ?: null;
    $loc = (int)($d['location_id'] ?? 0) ?: null;

    $stmt = $pdo->prepare('SELECT CONCAT("RQ-", DATE_FORMAT(NOW(), "%y%m%d"), "-", LPAD(COALESCE(MAX(id),0)+1, 4, "0")) FROM maintenance_requests');
    $stmt->execute();
    $code = $stmt->fetchColumn();

    $ins = $pdo->prepare('INSERT INTO maintenance_requests
        (request_code, asset_id, title, description, priority, status, requested_by, department_id, location_id, finding, severity)
        VALUES (?,?,?,?,?,?,?,?,?,?,?)');
    $ins->execute([$code, $assetId, $title, $desc ?: $finding, $priority, 'open', p14_uid(), $dept, $loc, $finding, $severity]);
    $reqId = (int)$pdo->lastInsertId();
    p14_log_mr($pdo, $reqId, 'created', 'แจ้งงานใหม่เข้าคิว', null, $code);

    $asset = $pdo->prepare('SELECT code, name FROM asset_registry WHERE id = ?');
    $asset->execute([$assetId]);
    $a = $asset->fetch();
    $subject = 'คำขอใหม่ ' . $code . ': ' . mb_substr($title, 0, 120);
    $message = 'เครื่อง: ' . ($a['code'] ?? '-') . ' ' . ($a['name'] ?? '') . "\npriority: $priority\n" . $finding;
    $url = publicBaseUrl() . '/supervisor/review?id=' . $reqId;
    foreach ($pdo->query('SELECT id FROM users WHERE is_active = 1 AND role_id IN (1,2,6)')->fetchAll(PDO::FETCH_COLUMN) as $su) {
        p14_notify_user($pdo, (int)$su, $subject, $message, $url);
    }
    p14_center($pdo, 'maintenance_requests', 'created', 'request', [
        'request_code' => $code, 'title' => $title, 'asset_code' => (string)($a['code'] ?? ''),
        'asset_name' => (string)($a['name'] ?? ''), 'priority' => $priority,
    ], [], [1, 2, 6], '/supervisor/review?id=' . $reqId, $reqId, 'maintenance_requests');

    echo json_encode(['success' => true, 'id' => $reqId, 'code' => $code], JSON_UNESCAPED_UNICODE);
}

/* ─────────────────────────── PUT ─────────────────────────── */

function apiApproveRequest(PDO $pdo): void {
    $d = p14_input();
    $id = (int)($d['id'] ?? 0);
    if (!$id) { http_response_code(400); echo json_encode(['error' => 'Missing id'], JSON_UNESCAPED_UNICODE); exit; }
    $mr = p14_require_mr_open($pdo, $id);

    $note = trim((string)($d['note'] ?? ''));
    $title = trim((string)($d['title'] ?? $mr['title']));
    if ($title === '') { http_response_code(400); echo json_encode(['error' => 'ต้องมีชื่อเรื่อง'], JSON_UNESCAPED_UNICODE); exit; }
    $assetId = (int)($d['asset_id'] ?? $mr['asset_id']);
    if (!$assetId) { http_response_code(400); echo json_encode(['error' => 'ต้องมีเครื่องจักร'], JSON_UNESCAPED_UNICODE); exit; }
    $priority = in_array($d['priority'] ?? '', ['low', 'normal', 'high', 'critical'], true) ? $d['priority'] : ($mr['priority'] ?: 'normal');
    $description = trim((string)($d['description'] ?? $mr['description'] ?? $mr['finding']));

    $upd = $pdo->prepare('UPDATE maintenance_requests SET status = "approved", review_note = ?, reviewed_by = ?, reviewed_at = NOW(),
                           title = ?, priority = ?, asset_id = ?, description = ?, assigned_to = ? WHERE id = ?');
    $upd->execute([$note, p14_uid(), $title, $priority, $assetId, $description, $mr['assigned_to'], $id]);

    $woNo = generateWorkOrderNo($pdo);
    $woDesc = 'สร้างจากคำขอ: ' . $mr['request_code'] . ($note !== '' ? "\nหมายเหตุหัวหน้า: {$note}" : '') . "\n" . $description;
    $ins = $pdo->prepare('INSERT INTO repair (work_order_no, asset_id, assigned_to, created_by, priority, status, title, description, failure_report, source_type, location_id, department_id)
                          VALUES (?,?,?,?,?,?,?,?,?,?,?,?)');
    $ins->execute([
        $woNo, $assetId, $mr['assigned_to'], p14_uid(), $priority, 'pending_approval',
        $title, $woDesc, ($description ?: $mr['finding']), 'breakdown', $mr['location_id'], $mr['department_id'],
    ]);
    $repairId = (int)$pdo->lastInsertId();
    $pdo->prepare('UPDATE maintenance_requests SET work_order_id = ? WHERE id = ?')->execute([$repairId, $id]);

    p14_log_mr($pdo, $id, 'approve', 'อนุมัติคำขอ → สร้างใบสั่งงาน ' . $woNo, $mr['status'], 'approved');
    p14_log_repair($pdo, $repairId, 'created', 'สร้างจากคำขอ ' . $mr['request_code'], null, 'pending_approval');

    $sub = 'คำขอ ' . $mr['request_code'] . ' อนุมัติแล้ว';
    $msg = 'สร้างใบสั่งงาน: ' . $woNo . "\nเครื่อง: " . $mr['asset_code'] . ($note ? "\nหมายเหตุ: {$note}" : '');
    p14_notify_user($pdo, (int)$mr['requested_by'], $sub, $msg, publicBaseUrl() . '/repair/view?id=' . $repairId);
    p14_center($pdo, 'maintenance_requests', 'approved', 'request', [
        'request_code' => $mr['request_code'], 'asset_code' => (string)($mr['asset_code'] ?? ''),
        'work_order_no' => $woNo, 'repair_id' => $repairId, 'title' => $title,
    ], [(int)$mr['requested_by']], [], '/repair/view?id=' . $repairId, $repairId, 'repair');

    echo json_encode(['success' => true, 'request_id' => $id, 'repair_id' => $repairId, 'work_order_no' => $woNo], JSON_UNESCAPED_UNICODE);
    audit_log($pdo, 'REQUEST_APPROVE', 'request', (string)$id, 'อนุมัติคำขอ #' . $id . ' → ใบสั่งงาน ' . $woNo, ['status' => 'approved'], ['repair_id' => $repairId, 'work_order_no' => $woNo], 'info');
}

function apiRejectRequest(PDO $pdo): void {
    $d = p14_input();
    $id = (int)($d['id'] ?? 0);
    $reason = trim((string)($d['reason'] ?? ''));
    if (!$id || $reason === '') {
        http_response_code(400);
        echo json_encode(['error' => 'ต้องระบุเหตุผลที่ไม่อนุมัติ'], JSON_UNESCAPED_UNICODE);
        exit;
    }
    $mr = p14_require_mr_open($pdo, $id);
    $pdo->prepare('UPDATE maintenance_requests SET status = "rejected", rejected_reason = ?, reviewed_by = ?, reviewed_at = NOW(), review_note = ? WHERE id = ?')
        ->execute([$reason, p14_uid(), $reason, $id]);
    p14_log_mr($pdo, $id, 'reject', 'ไม่อนุมัติคำขอ', $mr['status'], 'rejected');
    p14_notify_user($pdo, (int)$mr['requested_by'], 'คำขอ ' . $mr['request_code'] . ' ไม่อนุมัติ', $reason, publicBaseUrl() . '/supervisor/review?id=' . $id);
    p14_center($pdo, 'maintenance_requests', 'rejected', 'request', [
        'request_code' => $mr['request_code'], 'asset_code' => (string)($mr['asset_code'] ?? ''),
        'title' => (string)($mr['title'] ?? ''), 'reason' => $reason,
    ], [(int)$mr['requested_by']], [], '/supervisor/review?id=' . $id, $id, 'maintenance_requests');
    echo json_encode(['success' => true], JSON_UNESCAPED_UNICODE);
    audit_log($pdo, 'REQUEST_REJECT', 'request', (string)$id, 'ไม่อนุมัติคำขอ #' . $id . ' — ' . mb_substr($reason, 0, 200), ['status' => 'rejected'], ['reason' => $reason], 'warning');
}

function apiCancelRequest(PDO $pdo): void {
    $d = p14_input();
    $id = (int)($d['id'] ?? 0);
    if (!$id) { http_response_code(400); echo json_encode(['error' => 'Missing id'], JSON_UNESCAPED_UNICODE); exit; }
    $st = $pdo->prepare('SELECT status, request_code FROM maintenance_requests WHERE id = ?');
    $st->execute([$id]);
    $mr = $st->fetch();
    if (!$mr) { http_response_code(404); echo json_encode(['error' => 'Not found'], JSON_UNESCAPED_UNICODE); exit; }
    if (in_array($mr['status'], ['approved', 'rejected', 'cancelled'], true)) {
        http_response_code(409);
        echo json_encode(['error' => 'จัดการคำขอนี้ไปแล้ว'], JSON_UNESCAPED_UNICODE);
        exit;
    }
    $pdo->prepare('UPDATE maintenance_requests SET status = "cancelled", review_note = ? WHERE id = ?')->execute([trim((string)($d['note'] ?? '')), $id]);
    p14_log_mr($pdo, $id, 'cancel', 'ยกเลิกคำขอ', $mr['status'], 'cancelled');
    echo json_encode(['success' => true], JSON_UNESCAPED_UNICODE);
    audit_log($pdo, 'REQUEST_CANCEL', 'request', (string)$id, 'ยกเลิกคำขอ #' . $id, ['status' => $mr['status']], ['status' => 'cancelled'], 'info');
}

function apiSavePlan(PDO $pdo): void {
    $d = p14_input();
    $id = (int)($d['id'] ?? 0);
    if (!$id) { http_response_code(400); echo json_encode(['error' => 'Missing id'], JSON_UNESCAPED_UNICODE); exit; }
    $wo = p14_fetch_wo($pdo, $id);

    $start = trim((string)($d['planned_start_at'] ?? ''));
    $end = trim((string)($d['planned_end_at'] ?? ''));
    if ($start !== '' && $end !== '' && $end <= $start) {
        http_response_code(422);
        echo json_encode(['error' => 'ช่วงเวลาวางแผนไม่ถูกต้อง (สิ้นสุดต้องอยู่หลังเริ่ม)'], JSON_UNESCAPED_UNICODE);
        exit;
    }

    $fields = [];
    $values = [];
    $map = [
        'work_order_type' => null, 'planned_start_at' => null, 'planned_end_at' => null,
        'estimated_duration_minutes' => 'int', 'required_skill' => null, 'required_tools' => null,
        'safety_requirement' => null, 'instructions' => null, 'sla_due_at' => null, 'priority' => null,
        'asset_id' => 'int', 'location_id' => 'int', 'department_id' => 'int',
    ];
    foreach ($map as $col => $type) {
        if (!array_key_exists($col, $d)) continue;
        $v = $d[$col];
        if ($type === 'int') $v = (int)$v ?: null;
        elseif ($v === '' || $v === null) $v = null;
        $fields[] = "$col = ?";
        $values[] = $v;
    }
    if (!$fields) { http_response_code(400); echo json_encode(['error' => 'ไม่มีข้อมูล'], JSON_UNESCAPED_UNICODE); exit; }

    $newStatus = null;
    if ($wo['status'] === 'draft' || $wo['status'] === '') $newStatus = 'pending_approval';

    $sql = 'UPDATE repair SET ' . implode(', ', $fields) . ', planner_id = ?';
    if ($newStatus !== null) $sql .= ', status = ?, status_changed_at = NOW()';
    $sql .= ' WHERE id = ?';
    $values[] = p14_uid();
    if ($newStatus !== null) $values[] = $newStatus;
    $values[] = $id;
    $pdo->prepare($sql)->execute($values);

    p14_log_repair($pdo, $id, 'planned', 'บันทึกแผนงาน (เวลา/ทักษะ/เครื่องมือ/ความปลอดภัย/คำแนะนำ)', null, $newStatus);
    echo json_encode(['success' => true, 'status' => $newStatus ?? $wo['status']], JSON_UNESCAPED_UNICODE);
}

/**
 * มอบหมายงาน (assign / bulk_assign)
 * - เช็คสถานะที่ assign ได้ + ห้าม assign ซ้ำ (double-assign guard)
 * - เช็ค workload/conflict ช่วงเวลาวางแผนของผู​้ถูกมอบหมาย (409 ถ้าชน เว้น force=1)
 */
function apiAssignWork(PDO $pdo, bool $bulk): void {
    $d = p14_input();
    $ids = $bulk ? array_values(array_filter(array_map('intval', (array)($d['ids'] ?? [])))) : [(int)($d['id'] ?? 0)];
    if (!$ids || ($bulk && count($ids) > 100)) {
        http_response_code(400);
        echo json_encode(['error' => 'Missing ids'], JSON_UNESCAPED_UNICODE);
        exit;
    }
    $leadId = (int)($d['lead_id'] ?? $d['assigned_to'] ?? 0);
    $teamIds = array_values(array_unique(array_filter(array_map('intval', (array)($d['team_ids'] ?? [])), fn($u) => $u > 0)));
    if ($leadId) $teamIds[] = $leadId;
    $teamIds = array_values(array_unique($teamIds));
    if (!$leadId && $teamIds) $leadId = $teamIds[0];
    if (!$leadId) {
        http_response_code(400);
        echo json_encode(['error' => 'ต้องระบุผู้รับผิดชอบ (lead)'], JSON_UNESCAPED_UNICODE);
        exit;
    }
    $start = trim((string)($d['planned_start_at'] ?? ''));
    $end = trim((string)($d['planned_end_at'] ?? ''));
    $note = trim((string)($d['note'] ?? ''));
    $force = !empty($d['force']);
    $allowFrom = ['open', 'acknowledged', 'draft', 'pending_approval', 'approved', 'assigned', 'accepted'];
    $needForceFor = ['in_progress', 'paused', 'waiting_parts', 'waiting_external', 'waiting_approval'];

    $assigner = p14_uid();
    $results = [];
    $wfCfg = wf_config($pdo);
    $wfBlock = !empty($wfCfg['block_unqualified']);
    foreach ($ids as $rid) {
        try {
            $wo = p14_fetch_wo($pdo, $rid);
            $from = $wo['status'];
            // Competency/certification gate (per work order)
            $woRequired = function_exists('wf_required_skills_for_work_order') ? wf_required_skills_for_work_order($pdo, $rid) : [];
            if ($woRequired) {
                $woCandidates = wf_candidates($pdo, $woRequired, $wo['planned_start_at'] ?? null, $wo['planned_end_at'] ?? null, $wfCfg);
                $woCandidateMap = [];
                foreach ($woCandidates as $c) $woCandidateMap[(int)$c['user_id']] = $c;
                $gateErrors = [];
                foreach ($teamIds as $uid) {
                    $cand = $woCandidateMap[(int)$uid] ?? null;
                    if (!$cand) {
                        $gateErrors[] = 'user_id ' . $uid . ' ไม่อยู่ในกลุ่มช่างที่ตรวจสอบได้';
                        continue;
                    }
                    if ($wfBlock && empty($cand['eligible'])) {
                        $reasons = array_filter((array)($cand['reasons'] ?? []));
                        $gateErrors[] = ($cand['full_name'] ?? ('user_id ' . $uid)) . ': ' . implode('; ', $reasons ?: ['ไม่ผ่านคุณสมบัติ/ทักษะที่กำหนด']);
                    }
                }
                if ($gateErrors) {
                    $results[] = ['id' => $rid, 'success' => false, 'code' => $wo['work_order_no'], 'error' => 'ไม่ผ่านเกณฑ์ทักษะ/ใบรับรอง: ' . implode(' | ', $gateErrors), 'qualification_errors' => $gateErrors];
                    continue;
                }
            }
            if (in_array($from, p14_done_statuses(), true)) {
                $results[] = ['id' => $rid, 'success' => false, 'code' => $wo['work_order_no'], 'error' => 'งานจบแล้ว ไม่สามารถมอบหมายได้'];
                continue;
            }
            if (!in_array($from, $allowFrom, true) && !(in_array($from, $needForceFor, true) && $force)) {
                $results[] = ['id' => $rid, 'success' => false, 'code' => $wo['work_order_no'], 'error' => "สถานะ {$from} ไม่อนุญาตให้มอบหมาย (ต้องยกเลิกงานที่กำลังทำก่อน / Assign ซ้ำ)"];
                continue;
            }
            if (!empty($wo['assigned_to']) && (int)$wo['assigned_to'] === $leadId && in_array($from, ['assigned', 'accepted'], true)) {
                $results[] = ['id' => $rid, 'success' => false, 'code' => $wo['work_order_no'], 'error' => 'งานนี้ถูกมอบหมายให้ผู้รับผิดชอบคนนี้แล้ว'];
                continue;
            }

            $conflicts = $start !== '' && $end !== '' ? p14_conflicts($pdo, $teamIds, $start, $end, $rid) : [];
            if ($conflicts && !$force) {
                $results[] = [
                    'id' => $rid, 'success' => false, 'code' => $wo['work_order_no'],
                    'error' => 'ขัดกับงานที่วางแผนไว้ในช่วงเวลาเดียวกัน', 'conflicts' => $conflicts,
                ];
                continue;
            }

            $newStart = $start !== '' ? $start : $wo['planned_start_at'];
            $newEnd = $end !== '' ? $end : $wo['planned_end_at'];
            $sla = !empty($wo['sla_due_at']) ? $wo['sla_due_at'] : ($newEnd ?: null);

            $set = setWorkAssignees($pdo, 'repair', $rid, $teamIds, $leadId, $assigner);
            $pdo->prepare('UPDATE repair SET assigned_to = ?, status = "assigned", status_changed_at = NOW(),
                            planned_start_at = ?, planned_end_at = ?, planner_id = ?,
                            sla_due_at = COALESCE(sla_due_at, ?)
                            WHERE id = ?')
                ->execute([$leadId, $newStart, $newEnd, $assigner, $sla, $rid]);

            // SLA/เวลาคาดเสร็จ: ถ้าใบงานยังไม่มี estimated_completion_date ให้ใช้เวลาที่สัญญาไว้ (sla/planned end)
            try {
                sla_apply_to_work_order($pdo, (int)$rid);
            } catch (Throwable $e) {
                error_log('[supervisor.php] sla_apply (assign): ' . $e->getMessage());
            }

            p14_log_repair($pdo, $rid, 'assigned', 'มอบหมายงานให้ ' . p14_name($pdo, $leadId) . ($note !== '' ? ' — ' . $note : ''), $from, 'assigned');
            foreach ($set['added'] as $uid) {
                p14_notify_user($pdo, (int)$uid, 'คุณได้รับมอบหมายงาน ' . $wo['work_order_no'], $wo['title'], publicBaseUrl() . '/repair/view?id=' . $rid);
                p14_center($pdo, 'repair', 'assigned', 'work_order', [
                    'work_order_no' => $wo['work_order_no'], 'title' => (string)$wo['title'],
                    'asset_code' => (string)$wo['asset_code'], 'asset_name' => (string)$wo['asset_name'],
                    'priority' => (string)$wo['priority'], 'assigner_name' => p14_name($pdo, $assigner),
                ], [(int)$uid], [], '/repair/view?id=' . $rid, $rid, 'repair');
            }
            p14_sync_mr_status($pdo, $rid, 'in_progress');
            $results[] = [
                'id' => $rid, 'success' => true, 'code' => $wo['work_order_no'], 'status' => 'assigned',
                'added' => $set['added'], 'conflicts' => $conflicts,
            ];
        } catch (Exception $e) {
            error_log('[supervisor.php] batch assign WO ' . $rid . ': ' . $e->getMessage());
            $results[] = ['id' => $rid, 'success' => false, 'error' => 'ดำเนินการไม่สำเร็จ'];
        }
    }

    $allOk = count(array_filter($results, fn($r) => !empty($r['success']))) === count($results);
    if (!$allOk) http_response_code(409);
    echo json_encode(['success' => $allOk, 'results' => $results], JSON_UNESCAPED_UNICODE);
}

function apiRescheduleWork(PDO $pdo): void {
    $d = p14_input();
    $id = (int)($d['id'] ?? 0);
    $start = (string)($d['planned_start_at'] ?? '');
    $end = (string)($d['planned_end_at'] ?? '');
    if (!$id || $start === '' || $end === '') {
        http_response_code(400);
        echo json_encode(['error' => 'ต้องระบุช่วงเวลาใหม่'], JSON_UNESCAPED_UNICODE);
        exit;
    }
    if ($end <= $start) {
        http_response_code(422);
        echo json_encode(['error' => 'ช่วงเวลาไม่ถูกต้อง'], JSON_UNESCAPED_UNICODE);
        exit;
    }
    $wo = p14_fetch_wo($pdo, $id);
    if (in_array($wo['status'], p14_done_statuses(), true)) {
        http_response_code(409);
        echo json_encode(['error' => 'งานจบแล้ว ไม่สามารถเลื่อนกำหนดได้'], JSON_UNESCAPED_UNICODE);
        exit;
    }
    $teamIds = array_map('intval', array_column(getWorkAssignees($pdo, 'repair', $id), 'user_id'));
    $conflicts = p14_conflicts($pdo, $teamIds, $start, $end, $id);
    if ($conflicts && empty($d['force'])) {
        http_response_code(409);
        echo json_encode(['error' => 'ขัดกับงานอื่นในช่วงเวลาเดียวกัน', 'conflicts' => $conflicts], JSON_UNESCAPED_UNICODE);
        exit;
    }
    $pdo->prepare('UPDATE repair SET planned_start_at = ?, planned_end_at = ?, planner_id = ?,
                    sla_due_at = COALESCE(sla_due_at, ?) WHERE id = ?')
        ->execute([$start, $end, p14_uid(), $end, $id]);
    try {
        sla_apply_to_work_order($pdo, (int)$id);
    } catch (Throwable $e) {
        error_log('[supervisor.php] sla_apply (reschedule): ' . $e->getMessage());
    }
    p14_log_repair($pdo, $id, 'rescheduled', 'เลื่อนกำหนดงาน', "{$wo['planned_start_at']} → {$wo['planned_end_at']}", "{$start} → {$end}");
    echo json_encode(['success' => true, 'conflicts' => $conflicts], JSON_UNESCAPED_UNICODE);
}

/**
 * หยุดพักงานชั่วคราวพร้อมเหตุผล (บังคับ) — บันทึกงาน pause ลง work_pause_logs
 * reason: waiting_parts|waiting_spare|production_stop|contractor|waiting_approval|other
 */
function apiPauseWork(PDO $pdo): void {
    $d = p14_input();
    $id = (int)($d['id'] ?? 0);
    $reason = trim((string)($d['reason'] ?? ''));
    $note = trim((string)($d['note'] ?? ''));
    if (!$id || $reason === '') {
        http_response_code(400);
        echo json_encode(['error' => 'ต้องระบุเหตุผลการหยุดพักงาน'], JSON_UNESCAPED_UNICODE);
        exit;
    }
    $reasonMap = [
        'waiting_parts' => 'waiting_parts',
        'waiting_spare' => 'waiting_parts',
        'production_stop' => 'paused',
        'contractor' => 'waiting_external',
        'waiting_approval' => 'waiting_external',
        'other' => 'paused',
    ];
    $newStatus = $reasonMap[$reason] ?? 'paused';
    $wo = p14_fetch_wo($pdo, $id);
    if (!p14_tech_ok($pdo, $id)) requireRole(false, 'เฉพาะช่างผู้รับงานหรือหัวหน้างานเท่านั้น');
    if (in_array($wo['status'], p14_done_statuses(), true) || $wo['status'] === '') {
        http_response_code(409);
        echo json_encode(['error' => 'ไม่สามารถหยุดงานที่จบแล้ว'], JSON_UNESCAPED_UNICODE);
        exit;
    }
    p14_set_status($pdo, $id, $newStatus, ['paused_at' => date('Y-m-d H:i:s'), 'pause_reason' => $reason, 'wait_reason' => $reason]);
    $pdo->prepare('INSERT INTO work_pause_logs (repair_id, user_id, action, reason, note) VALUES (?,?,?,?,?)')
        ->execute([$id, p14_uid(), 'pause', $reason, $note]);
    p14_sync_mr_status($pdo, $id, $newStatus === 'paused' ? 'in_progress' : 'waiting_parts');
    p14_log_repair($pdo, $id, 'paused', 'หยุดพักงาน: ' . $reason . ($note !== '' ? ' — ' . $note : ''), $wo['status'], $newStatus);
    p14_center($pdo, 'repair', 'paused', 'work_order', [
        'work_order_no' => $wo['work_order_no'], 'title' => (string)$wo['title'],
        'asset_code' => (string)$wo['asset_code'], 'reason' => $reason,
    ], [], [1, 2, 6], '/repair/view?id=' . $id, $id, 'repair');
    echo json_encode(['success' => true, 'status' => $newStatus], JSON_UNESCAPED_UNICODE);
}

function apiResumeWork(PDO $pdo): void {
    $d = p14_input();
    $id = (int)($d['id'] ?? 0);
    $note = trim((string)($d['note'] ?? ''));
    if (!$id) { http_response_code(400); echo json_encode(['error' => 'Missing id'], JSON_UNESCAPED_UNICODE); exit; }
    if (!p14_tech_ok($pdo, $id)) requireRole(false, 'เฉพาะช่างผู้รับงานหรือหัวหน้างานเท่านั้น');
    $wo = p14_fetch_wo($pdo, $id);
    if (!in_array($wo['status'], ['paused', 'waiting_parts', 'waiting_external'], true)) {
        http_response_code(409);
        echo json_encode(['error' => 'งานนี้ไม่ได้อยู่ในสถานะหยุดพัก'], JSON_UNESCAPED_UNICODE);
        exit;
    }
    p14_set_status($pdo, $id, 'in_progress', ['paused_at' => null, 'pause_reason' => null, 'wait_reason' => null]);
    $pdo->prepare('INSERT INTO work_pause_logs (repair_id, user_id, action, reason, note) VALUES (?,?,?,?,?)')
        ->execute([$id, p14_uid(), 'resume', $d['reason'] ?? 'resumed', $note]);
    p14_log_repair($pdo, $id, 'resumed', 'กลับมาทำงานต่อ' . ($note !== '' ? ' — ' . $note : ''), $wo['status'], 'in_progress');
    p14_center($pdo, 'repair', 'resumed', 'work_order', [
        'work_order_no' => $wo['work_order_no'], 'title' => (string)$wo['title'],
        'asset_code' => (string)$wo['asset_code'],
    ], [], [1, 2, 6], '/repair/view?id=' . $id, $id, 'repair');
    echo json_encode(['success' => true, 'status' => 'in_progress'], JSON_UNESCAPED_UNICODE);
}

function apiCompleteWork(PDO $pdo): void {
    $d = p14_input();
    $id = (int)($d['id'] ?? 0);
    if (!$id) { http_response_code(400); echo json_encode(['error' => 'Missing id'], JSON_UNESCAPED_UNICODE); exit; }
    if (!p14_tech_ok($pdo, $id)) requireRole(false, 'เฉพาะช่างผู้รับงานหรือหัวหน้างานเท่านั้น');
    $wo = p14_fetch_wo($pdo, $id);
    if (!in_array($wo['status'], ['in_progress', 'paused', 'waiting_parts', 'waiting_external', 'assigned', 'accepted'], true)) {
        http_response_code(409);
        echo json_encode(['error' => "สถานะ {$wo['status']} ยังไม่พร้อมปิดงาน ช่างต้องเริ่มงานก่อน"], JSON_UNESCAPED_UNICODE);
        exit;
    }

    // บังคับผลตรวจการปนเปื้อน (เหมือน repair.php)
    $cc = strtolower((string)($d['contaminate_checking'] ?? 'not_checked'));
    if (!in_array($cc, ['clean', 'contaminated', 'not_applicable'], true)) {
        http_response_code(400);
        echo json_encode(['error' => 'ต้องระบุผลตรวจการปนเปื้อนก่อนปิดใบงานซ่อม', 'code' => 'CONTAM_REQUIRED'], JSON_UNESCAPED_UNICODE);
        exit;
    }
    // บังคับข้อมูลสำหรับวิเคราะห์สาเหตุ/ปิดงาน
    $needRoot = function_exists('getSettingValue') && getSettingValue('require_root_cause', '1') === '1';
    $needFail = function_exists('getSettingValue') && getSettingValue('require_failure_code', '0') === '1';
    $rc = trim((string)($d['root_cause'] ?? $wo['root_cause'] ?? ''));
    $sol = trim((string)($d['solution'] ?? $d['resolution'] ?? $wo['solution'] ?? $wo['resolution'] ?? ''));
    $fc = isset($d['failure_code_id']) ? (int)$d['failure_code_id'] : (int)($wo['failure_code_id'] ?? 0);
    $errs = [];
    if ($needRoot && $rc === '') $errs[] = 'ต้องระบุสาเหตุรากก่อนปิดงาน';
    if ($sol === '') $errs[] = 'ต้องระบุวิธีแก้ไขก่อนปิดงาน';
    if ($needFail && $fc <= 0) $errs[] = 'ต้องเลือกรหัสการเสีย (Failure Code) ก่อนปิดงาน';
    if (function_exists('failure_repair_close_blockers')) {
        $errs = array_merge($errs, failure_repair_close_blockers($pdo, $id));
    }
    if ($errs) {
        http_response_code(400);
        echo json_encode(['error' => implode(' ', $errs), 'code' => 'CLOSURE_INCOMPLETE', 'errors' => $errs], JSON_UNESCAPED_UNICODE);
        exit;
    }

    $updates = ['status = "completed"', 'completed_at = NOW()', 'contaminate_checking = ?', 'status_changed_at = NOW()'];
    $vals = [$cc];
    foreach (['resolution', 'root_cause', 'solution', 'downtime_start', 'downtime_end', 'before_image_path', 'after_image_path'] as $f) {
        if (isset($d[$f]) && trim((string)$d[$f]) !== '') {
            $updates[] = "$f = ?";
            $vals[] = trim((string)$d[$f]);
        }
    }
    $vals[] = $id;
    $pdo->prepare('UPDATE repair SET ' . implode(', ', $updates) . ' WHERE id = ?')->execute($vals);

    if (!empty($d['spare_parts']) && is_array($d['spare_parts'])) {
        try {
            saveRepairSpareParts($pdo, $id, $d['spare_parts'], true);
        } catch (Exception $e) {
            error_log('[supervisor.php] spare_parts: ' . $e->getMessage());
        }
    }
    p14_sync_mr_status($pdo, $id, 'resolved');

    // เวลาซ่อมจริง — สูตรเดียวกับตอนช่างปิดงานเอง (helper กลาง: actual_start_at → completed_at หักเวลาหยุดงาน)
    try {
        repair_time_stamp($pdo, (int)$id);
    } catch (Throwable $e) {
        error_log('[supervisor.php] repair_time_stamp: ' . $e->getMessage());
    }
    p14_log_repair($pdo, $id, 'completed', 'ช่างทำงานเสร็จ รอหัวหน้าตรวจรับ', $wo['status'], 'completed');
    p14_center($pdo, 'repair', 'completed', 'work_order', [
        'work_order_no' => $wo['work_order_no'], 'title' => (string)$wo['title'],
        'asset_code' => (string)$wo['asset_code'], 'downtime_hours' => number_format(isset($dur) && $dur > 0 ? $dur / 60 : 0, 1),
    ], [], [1, 2, 6], '/repair/view?id=' . $id, $id, 'repair');
    echo json_encode(['success' => true, 'status' => 'completed'], JSON_UNESCAPED_UNICODE);
    audit_log($pdo, 'WORK_ORDER_COMPLETE', 'repair', (string)$id, 'ช่างปิดงานซ่อม ' . $wo['work_order_no'], ['status' => $wo['status']], ['status' => 'completed'], 'info');
}

function apiVerifyWork(PDO $pdo): void {
    $d = p14_input();
    $id = (int)($d['id'] ?? 0);
    $decision = (string)($d['decision'] ?? 'approved');
    $note = trim((string)($d['note'] ?? ''));
    if (!$id) { http_response_code(400); echo json_encode(['error' => 'Missing id'], JSON_UNESCAPED_UNICODE); exit; }
    $wo = p14_fetch_wo($pdo, $id);

    if ($decision === 'reopen') {
        $reason = trim((string)($d['reopen_reason'] ?? $note));
        if ($reason === '') {
            http_response_code(400);
            echo json_encode(['error' => 'ต้องระบุเหตุผลที่ต้องเปิดงานใหม่'], JSON_UNESCAPED_UNICODE);
            exit;
        }
        if (!in_array($wo['status'], ['completed', 'pending_verification', 'resolved', 'verified'], true)) {
            http_response_code(409);
            echo json_encode(['error' => "สถานะ {$wo['status']} ไม่สามารถเปิดงานใหม่ได้"], JSON_UNESCAPED_UNICODE);
            exit;
        }
        p14_set_status($pdo, $id, 'in_progress', [
            'reopened' => 1, 'verified_by' => null, 'verified_at' => null,
            'verify_note' => $reason, 'closed_by' => null, 'closed_at' => null,
        ]);
        p14_sync_mr_status($pdo, $id, 'in_progress');
        p14_log_repair($pdo, $id, 'reopened', 'เปิดงานใหม่: ' . $reason, $wo['status'], 'in_progress');
        p14_center($pdo, 'repair', 'reopened', 'work_order', [
            'work_order_no' => $wo['work_order_no'], 'title' => (string)$wo['title'],
            'asset_code' => (string)$wo['asset_code'], 'reason' => $reason,
        ], [], [1, 2, 6], '/repair/view?id=' . $id, $id, 'repair');
        echo json_encode(['success' => true, 'status' => 'in_progress', 'reopened' => true], JSON_UNESCAPED_UNICODE);
        exit;
    }

    // approved — double-verify guard
    if ($wo['status'] === 'verified') {
        http_response_code(409);
        echo json_encode(['error' => 'งานนี้ตรวจรับแล้ว ไม่ตรวจซ้ำ'], JSON_UNESCAPED_UNICODE);
        exit;
    }
    if (!in_array($wo['status'], ['completed', 'pending_verification', 'resolved'], true)) {
        http_response_code(409);
        echo json_encode(['error' => "สถานะ {$wo['status']} ยังไม่พร้อมตรวจรับ (ช่างต้องปิดงานก่อน)"], JSON_UNESCAPED_UNICODE);
        exit;
    }

    $autoClose = !empty($d['auto_close']);
    $finalStatus = $autoClose ? 'closed' : 'verified';
    if ($autoClose && function_exists('failure_repair_close_blockers')) {
        $rcaBlockers = failure_repair_close_blockers($pdo, $id);
        if ($rcaBlockers) {
            http_response_code(400);
            echo json_encode(['error' => implode(' ', $rcaBlockers), 'code' => 'CLOSURE_INCOMPLETE', 'errors' => $rcaBlockers], JSON_UNESCAPED_UNICODE);
            exit;
        }
    }
    p14_set_status($pdo, $id, $finalStatus, [
        'verified_by' => p14_uid(),
        'verified_at' => date('Y-m-d H:i:s'),
        'verify_note' => $note,
        'closed_by' => $autoClose ? p14_uid() : null,
        'closed_at' => $autoClose ? date('Y-m-d H:i:s') : null,
    ]);
    p14_sync_mr_status($pdo, $id, $autoClose ? 'closed' : 'resolved');
    p14_log_repair($pdo, $id, 'verified', 'ตรวจรับงานผ่าน' . ($note !== '' ? ': ' . $note : ''), $wo['status'], $finalStatus);
    p14_center($pdo, 'repair', 'verified', 'work_order', [
        'work_order_no' => $wo['work_order_no'], 'title' => (string)$wo['title'],
        'asset_code' => (string)$wo['asset_code'], 'verified_by_name' => p14_name($pdo, p14_uid()),
    ], [], [1, 2, 6], '/repair/view?id=' . $id, $id, 'repair');
    echo json_encode(['success' => true, 'status' => $finalStatus], JSON_UNESCAPED_UNICODE);
    audit_log($pdo, 'WORK_ORDER_VERIFY', 'repair', (string)$id, 'ตรวจรับงาน ' . $wo['work_order_no'] . ' (' . $finalStatus . ')', ['status' => $wo['status']], ['status' => $finalStatus, 'auto_close' => $autoClose], 'info');
}

function apiCloseWork(PDO $pdo): void {
    $d = p14_input();
    $id = (int)($d['id'] ?? 0);
    if (!$id) { http_response_code(400); echo json_encode(['error' => 'Missing id'], JSON_UNESCAPED_UNICODE); exit; }
    $wo = p14_fetch_wo($pdo, $id);
    if ($wo['status'] !== 'verified') {
        http_response_code(409);
        echo json_encode(['error' => 'ต้องตรวจรับงาน (Verify) ก่อนปิดใบงาน — ไม่ข้ามขั้นตอน'], JSON_UNESCAPED_UNICODE);
        exit;
    }
    if (function_exists('failure_repair_close_blockers')) {
        $rcaBlockers = failure_repair_close_blockers($pdo, $id);
        if ($rcaBlockers) {
            http_response_code(400);
            echo json_encode(['error' => implode(' ', $rcaBlockers), 'code' => 'CLOSURE_INCOMPLETE', 'errors' => $rcaBlockers], JSON_UNESCAPED_UNICODE);
            exit;
        }
    }
    p14_set_status($pdo, $id, 'closed', ['closed_by' => p14_uid(), 'closed_at' => date('Y-m-d H:i:s')]);
    p14_sync_mr_status($pdo, $id, 'closed');
    p14_log_repair($pdo, $id, 'closed', 'ปิดใบงานเรียบร้อย', 'verified', 'closed');
    p14_center($pdo, 'repair', 'closed', 'work_order', [
        'work_order_no' => $wo['work_order_no'], 'title' => (string)$wo['title'],
        'asset_code' => (string)$wo['asset_code'],
    ], [], [1, 2, 6], '/repair/view?id=' . $id, $id, 'repair');
    echo json_encode(['success' => true, 'status' => 'closed'], JSON_UNESCAPED_UNICODE);
    audit_log($pdo, 'WORK_ORDER_CLOSE', 'repair', (string)$id, 'ปิดใบงาน ' . $wo['work_order_no'], ['status' => 'verified'], ['status' => 'closed'], 'info');
}

function apiCloseStaleWork(PDO $pdo): void {
    $d = p14_input();
    $id = (int)($d['id'] ?? 0);
    $reason = trim((string)($d['reason'] ?? $d['close_reason'] ?? ''));
    if (!$id) { http_response_code(400); echo json_encode(['error' => 'Missing id'], JSON_UNESCAPED_UNICODE); exit; }
    if ($reason === '') {
        http_response_code(400);
        echo json_encode(['error' => 'ต้องระบุเหตุผลที่ปิดงานค้าง'], JSON_UNESCAPED_UNICODE); exit;
    }
    $wo = p14_fetch_wo($pdo, $id);
    if (empty($wo) || !is_array($wo)) {
        http_response_code(404);
        echo json_encode(['error' => 'ไม่พบใบสั่งงาน'], JSON_UNESCAPED_UNICODE);
        exit;
    }

    $staleDays = (int)(getSettingValue('stale_wo_close_days', '30') ?: 30);
    if ($staleDays < 1) $staleDays = 30;
    $createdAt = $wo['created_at'] ?? null;
    $isStale = $createdAt && strtotime((string)$createdAt) < strtotime("-{$staleDays} days");
    $activeStatuses = ['open','acknowledged','draft','pending_approval','approved','assigned','accepted','in_progress','paused','waiting_parts','pending_parts','waiting_external','waiting_approval','pending_verification','resolved'];
    if (!$isStale) {
        http_response_code(409);
        echo json_encode(['error' => "ใบงานนี้ยังไม่ถึงเกณฑ์งานค้าง ({$staleDays} วัน) — ใช้ขั้นตอนตรวจรับ/ปิดปกติ"], JSON_UNESCAPED_UNICODE); exit;
    }
    if (!in_array($wo['status'], $activeStatuses, true)) {
        http_response_code(409);
        echo json_encode(['error' => "สถานะ {$wo['status']} ปิดด้วยวิธีนี้ไม่ได้"], JSON_UNESCAPED_UNICODE); exit;
    }
    if (function_exists('failure_repair_close_blockers')) {
        $rcaBlockers = failure_repair_close_blockers($pdo, $id);
        if ($rcaBlockers) {
            http_response_code(400);
            echo json_encode(['error' => implode(' ', $rcaBlockers), 'code' => 'CLOSURE_INCOMPLETE', 'errors' => $rcaBlockers], JSON_UNESCAPED_UNICODE); exit;
        }
    }
    p14_set_status($pdo, $id, 'closed', [
        'closed_by' => p14_uid(),
        'closed_at' => date('Y-m-d H:i:s'),
        'closed_reason' => $reason,
        'verify_note' => $reason,
    ]);
    p14_sync_mr_status($pdo, $id, 'closed');
    p14_log_repair($pdo, $id, 'closed', 'ปิดงานค้าง (stale) พร้อมเหตุผล: ' . $reason, $wo['status'], 'closed');
    p14_center($pdo, 'repair', 'closed', 'work_order', [
        'work_order_no' => $wo['work_order_no'], 'title' => (string)$wo['title'],
        'asset_code' => (string)$wo['asset_code'], 'reason' => $reason,
    ], [], [1, 2, 6], '/repair/view?id=' . $id, $id, 'repair');
    echo json_encode(['success' => true, 'status' => 'closed', 'stale' => true], JSON_UNESCAPED_UNICODE);
    audit_log($pdo, 'WORK_ORDER_CLOSE_STALE', 'repair', (string)$id, 'ปิดงานค้าง ' . $wo['work_order_no'] . ' — ' . $reason, ['status' => $wo['status']], ['status' => 'closed', 'closed_reason' => $reason], 'info');
}


function apiReopenWork(PDO $pdo): void {
    $d = p14_input();
    $id = (int)($d['id'] ?? 0);
    $reason = trim((string)($d['reason'] ?? ''));
    if (!$id || $reason === '') {
        http_response_code(400);
        echo json_encode(['error' => 'ต้องระบุเหตุผลที่เปิดงานใหม่'], JSON_UNESCAPED_UNICODE);
        exit;
    }
    $wo = p14_fetch_wo($pdo, $id);
    if (!in_array($wo['status'], ['closed', 'verified'], true)) {
        http_response_code(409);
        echo json_encode(['error' => "สถานะ {$wo['status']} เปิดงานใหม่ไม่ได้"], JSON_UNESCAPED_UNICODE);
        exit;
    }
    p14_set_status($pdo, $id, 'in_progress', [
        'reopened' => 1, 'verify_note' => $reason, 'verified_by' => null, 'verified_at' => null,
        'closed_by' => null, 'closed_at' => null,
    ]);
    p14_sync_mr_status($pdo, $id, 'in_progress');
    p14_log_repair($pdo, $id, 'reopened', 'เปิดงานใหม่ (ปิดแล้ว): ' . $reason, $wo['status'], 'in_progress');
    p14_center($pdo, 'repair', 'reopened', 'work_order', [
        'work_order_no' => $wo['work_order_no'], 'title' => (string)$wo['title'],
        'asset_code' => (string)$wo['asset_code'], 'reason' => $reason,
    ], [], [1, 2, 6], '/repair/view?id=' . $id, $id, 'repair');
    echo json_encode(['success' => true, 'status' => 'in_progress'], JSON_UNESCAPED_UNICODE);
}