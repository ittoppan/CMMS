<?php
/* ═══════════════════════════════════════════════════════════════════════════
 * 7. Shifts, calendar, availability  (PLANNED — there is no attendance table)
 * ═══════════════════════════════════════════════════════════════════════════ */

/**
 * The planned shift for a user on a date.
 * @return array{start:string,end:string,break_minutes:int,work_minutes:int,work_days:array<int>,
 *               source:string,basis:string}
 *   source = 'shift_assignment' when a wf_shift_assignments row applies,
 *            'global_planning_settings' when it does not (and that is stated, not hidden).
 */
function wf_shift_for(PDO $pdo, int $userId, string $date, ?array $cfg = null): array {
    $cfg = $cfg ?? wf_config($pdo);
    $st = $pdo->prepare('SELECT * FROM wf_shift_assignments
        WHERE user_id = ? AND is_active = 1
          AND (effective_from IS NULL OR effective_from <= ?)
          AND (effective_to IS NULL OR effective_to >= ?)
        ORDER BY effective_from DESC LIMIT 1');
    $st->execute([$userId, $date, $date]);
    $row = $st->fetch(PDO::FETCH_ASSOC);

    if ($row) {
        $days = array_values(array_filter(array_map('intval', explode(',', (string)$row['work_days']))));
        $break = (int)$row['break_minutes'];
        $workMinutes = wf_shift_minutes((string)$row['shift_start'], (string)$row['shift_end'], $break);
        return [
            'start' => substr((string)$row['shift_start'], 0, 5),
            'end' => substr((string)$row['shift_end'], 0, 5),
            'break_minutes' => $break,
            'work_minutes' => $workMinutes,
            'work_days' => $days,
            'source' => 'shift_assignment',
            'basis' => 'กะที่กำหนดไว้ในระบบ (wf_shift_assignments)',
        ];
    }

    $start = substr((string)$cfg['default_shift_start'], 0, 5);
    $hours = (int)$cfg['default_shift_hours'];
    $end = date('H:i', strtotime($start . ' +' . max(1, $hours) . ' hours'));
    $break = 0;
    $workMinutes = wf_shift_minutes($start . ':00', $end . ':00', $break);
    return [
        'start' => $start,
        'end' => $end,
        'break_minutes' => $break,
        'work_minutes' => $workMinutes,
        'work_days' => $cfg['default_working_days'] ?: [1, 2, 3, 4, 5],
        'source' => 'global_planning_settings',
        'basis' => 'ค่าเริ่มต้นจาก settings planning_shift_start/planning_shift_hours (ยังไม่ได้กำหนดกะรายบุคคล)',
    ];
}

/** Shift length in minutes, handling overnight shifts. */
function wf_shift_minutes(string $start, string $end, int $breakMinutes): int {
    $s = strtotime($start);
    $e = strtotime($end);
    if ($s === false || $e === false) return 0;
    $diff = ($e - $s) / 60;
    if ($diff < 0) $diff += 24 * 60;      // overnight shift
    return max(0, (int)$diff - $breakMinutes);
}

/** Non-working days: recurring holidays in the year plus working days from settings.
 *  Delegates to src/helpers/calendar.php (single source of truth, shared with PM scheduling). */
function wf_is_working_day(PDO $pdo, string $date, ?array $cfg = null): bool {
    require_once __DIR__ . '/calendar.php';
    $cfg = $cfg ?? wf_config($pdo);
    return workday_is_working_day($pdo, $date, $cfg['default_working_days'] ?: [1, 2, 3, 4, 5]);
}

/** Approved/planned leave overlapping a date. */
function wf_on_leave(PDO $pdo, int $userId, string $date): ?array {
    $st = $pdo->prepare("SELECT * FROM wf_leave
        WHERE user_id = ? AND status IN ('planned','approved')
          AND start_date <= ? AND end_date >= ?
        ORDER BY start_date LIMIT 1");
    $st->execute([$userId, $date, $date]);
    $r = $st->fetch(PDO::FETCH_ASSOC);
    return $r ?: null;
}

/** Inclusive calendar-day count of a leave span. Guards against reversed ranges. */
function wf_leave_days(string $start, string $end): int {
    $s = DateTimeImmutable::createFromFormat('Y-m-d', substr(trim($start), 0, 10));
    $e = DateTimeImmutable::createFromFormat('Y-m-d', substr(trim($end), 0, 10));
    if (!$s || !$e) return 0;
    if ($e < $s) return 0;
    return (int)$s->diff($e)->days + 1;
}

/** In-progress or imminent training that blocks a date. */
function wf_in_training(PDO $pdo, int $userId, string $date): ?array {
    $st = $pdo->prepare("SELECT r.*, c.name_th AS course_name FROM wf_training_records r
        JOIN wf_courses c ON c.id = r.course_id
        WHERE r.user_id = ? AND r.status IN ('planned','in_progress')
          AND (r.scheduled_date IS NULL OR r.scheduled_date = ?)
        LIMIT 1");
    $st->execute([$userId, $date]);
    $r = $st->fetch(PDO::FETCH_ASSOC);
    return $r ?: null;
}

/**
 * Availability of one user on one date. This is PLANNED availability, never attendance.
 * @return array{available:bool,reasons:array<int,string>,shift:array,working_day:bool,leave:?array,
 *               training:?array,basis:string}
 */
function wf_availability(PDO $pdo, int $userId, string $date, ?array $cfg = null): array {
    $cfg = $cfg ?? wf_config($pdo);
    $reasons = [];

    $shift = wf_shift_for($pdo, $userId, $date, $cfg);
    $workingDay = wf_is_working_day($pdo, $date, $cfg);
    $leave = wf_on_leave($pdo, $userId, $date);
    $training = wf_in_training($pdo, $userId, $date);

    if (!$workingDay) $reasons[] = 'OUTSIDE_SHIFT';
    elseif (!in_array((int)date('N', strtotime($date)), $shift['work_days'], true)) $reasons[] = 'OUTSIDE_SHIFT';
    if ($leave !== null) $reasons[] = 'ON_LEAVE';
    if ($training !== null) $reasons[] = 'IN_TRAINING';

    return [
        'available'    => empty($reasons),
        'reasons'      => $reasons,
        'shift'        => $shift,
        'working_day'  => $workingDay,
        'leave'        => $leave ? ['type' => (string)$leave['leave_type'], 'start' => (string)$leave['start_date'], 'end' => (string)$leave['end_date']] : null,
        'training'     => $training ? ['course' => (string)$training['course_name'], 'date' => (string)$training['scheduled_date']] : null,
        'basis'        => 'วางแผน (ไม่มีระบบบันทึกเวลาเข้า-ออกในระบบนี้) — ' . $shift['basis'],
    ];
}

/** Save a per-user shift assignment. */
function wf_save_shift(PDO $pdo, array $data, int $actorId): array {
    $cfg = wf_config($pdo);
    $reason = trim((string)($data['reason'] ?? ''));
    if ($cfg['require_reason'] && $reason === '') wf_abort('ต้องระบุเหตุผลที่กำหนดกะ');

    $userId = (int)($data['user_id'] ?? 0);
    wf_require_staff($pdo, $userId);
    $start = trim((string)($data['shift_start'] ?? ''));
    $end = trim((string)($data['shift_end'] ?? ''));
    if (!preg_match('/^\d{2}:\d{2}(:\d{2})?$/', $start) || !preg_match('/^\d{2}:\d{2}(:\d{2})?$/', $end)) {
        wf_abort('เวลากะต้องเป็นรูปแบบ HH:MM');
    }
    $days = array_values(array_filter(array_map('intval', explode(',', (string)($data['work_days'] ?? '1,2,3,4,5')))));
    $days = array_values(array_unique(array_filter($days, fn($d) => $d >= 1 && $d <= 7)));
    if (!$days) wf_abort('ต้องเลือกวันทำงานอย่างน้อย 1 วัน');

    $fields = [
        'shift_start' => strlen($start) === 5 ? $start . ':00' : $start,
        'shift_end' => strlen($end) === 5 ? $end . ':00' : $end,
        'break_minutes' => max(0, (int)($data['break_minutes'] ?? 60)),
        'work_days' => implode(',', $days),
        'effective_from' => trim((string)($data['effective_from'] ?? '')) ?: null,
        'effective_to' => trim((string)($data['effective_to'] ?? '')) ?: null,
        'overtime_allowed' => !empty($data['overtime_allowed']) ? 1 : 0,
        'is_active' => array_key_exists('is_active', $data) ? (!empty($data['is_active']) ? 1 : 0) : 1,
    ];

    $cols = implode(', ', array_map(fn($k) => "`$k`", array_keys($fields)));
    $ph   = implode(', ', array_map(fn($k) => ":$k", array_keys($fields)));
    $ins  = $pdo->prepare("INSERT INTO wf_shift_assignments (user_id, $cols, created_by)
                            VALUES (:user_id, $ph, :created_by)");
    $set = implode(', ', array_map(fn($k) => "`$k` = :$k", array_keys($fields)));
    $upd = $pdo->prepare("UPDATE wf_shift_assignments SET $set WHERE id = :id");

    $exists = $pdo->prepare('SELECT id FROM wf_shift_assignments WHERE user_id = ? AND is_active = 1 LIMIT 1');
    $exists->execute([$userId]);
    $existingId = (int)($exists->fetchColumn() ?: 0);

    if ($existingId > 0) {
        foreach ($fields as $k => $v) $upd->bindValue(":$k", $v);
        $upd->bindValue(':id', $existingId, PDO::PARAM_INT);
        $upd->execute();
        audit_log($pdo, 'WORKFORCE_SHIFT_UPDATE', 'wf_shift_assignments', $existingId,
            'แก้ไขกะของ user #' . $userId, null, array_merge($fields, ['reason' => $reason]));
        wf_add_evidence($pdo, 'user', $userId, 'shift', 'wf_shift_assignments', $existingId, 'info', $reason, $actorId);
        return ['id' => $existingId, 'created' => false];
    }

    $ins->execute(array_merge($fields, ['user_id' => $userId, 'created_by' => $actorId]));
    $newId = (int)$pdo->lastInsertId();
    audit_log($pdo, 'WORKFORCE_SHIFT_CREATE', 'wf_shift_assignments', $newId,
        'กำหนดกะให้ user #' . $userId, null, array_merge($fields, ['reason' => $reason]));
    wf_add_evidence($pdo, 'user', $userId, 'shift', 'wf_shift_assignments', $newId, 'info', $reason, $actorId);
    return ['id' => $newId, 'created' => true];
}

/** Save planned leave. */
function wf_save_leave(PDO $pdo, array $data, int $actorId): array {
    $userId = (int)($data['user_id'] ?? 0);
    wf_require_staff($pdo, $userId);
    $start = trim((string)($data['start_date'] ?? ''));
    $end = trim((string)($data['end_date'] ?? ''));
    if ($start === '' || $end === '') wf_abort('ต้องระบุช่วงวันลา');
    if ($end < $start) wf_abort('วันสิ้นสุดต้องไม่น้อยกว่าวันเริ่ม');
    $type = (string)($data['leave_type'] ?? 'other');
    if (!in_array($type, ['annual', 'sick', 'unpaid', 'training', 'other'], true)) wf_abort('ประเภทการลาไม่ถูกต้อง');
    $status = (string)($data['status'] ?? 'planned');
    if (!in_array($status, ['planned', 'approved', 'rejected', 'cancelled'], true)) wf_abort('สถานะการลาไม่ถูกต้อง');

    $id = (int)($data['id'] ?? 0);
    if ($id > 0) {
        $before = $pdo->prepare('SELECT * FROM wf_leave WHERE id = ?');
        $before->execute([$id]);
        $beforeRow = $before->fetch(PDO::FETCH_ASSOC);
        if (!$beforeRow) wf_abort('ไม่พบรายการลา', 404);
        $pdo->prepare('UPDATE wf_leave SET user_id=?, leave_type=?, start_date=?, end_date=?,
            reason=?, status=? WHERE id=?')
            ->execute([$userId, $type, $start, $end, trim((string)($data['reason'] ?? '')), $status, $id]);
        audit_log($pdo, 'WORKFORCE_LEAVE_UPDATE', 'wf_leave', $id, 'แก้ไขการลา', $beforeRow, [
            'user_id' => $userId, 'status' => $status,
        ], 'warning');
        return ['id' => $id, 'created' => false];
    }

    $pdo->prepare('INSERT INTO wf_leave (user_id, leave_type, start_date, end_date, reason, status, created_by)
        VALUES (?,?,?,?,?,?,?)')
        ->execute([$userId, $type, $start, $end, trim((string)($data['reason'] ?? '')), $status, $actorId]);
    $newId = (int)$pdo->lastInsertId();
    audit_log($pdo, 'WORKFORCE_LEAVE_CREATE', 'wf_leave', $newId,
        'บันทึกการลา user #' . $userId, null, ['type' => $type, 'start' => $start, 'end' => $end]);
    return ['id' => $newId, 'created' => true];
}

/* ═══════════════════════════════════════════════════════════════════════════
 * 8. Capacity, workload, actual vs planned
 * ═══════════════════════════════════════════════════════════════════════════ */

/**
 * Capacity and workload for one user in a date range.
 * capacity  = sum of PLANNED shift minutes on working days (shift rows, else global settings)
 * planned   = minutes booked in repair.planned_start_at/planned_end_at
 * actual    = minutes from repair.actual_start_at/completed_at ONLY (never estimated)
 * @return array{user_id:int,full_name:string,capacity_minutes:int,planned_minutes:int,
 *               actual_minutes:int,active_jobs:int,utilization_pct:int,basis:string,
 *               has_shift_data:bool,working_days:int}
 */
function wf_capacity(PDO $pdo, int $userId, string $from, string $to, ?array $cfg = null): array {
    $cfg = $cfg ?? wf_config($pdo);
    $u = $pdo->prepare('SELECT id, full_name, position, department_id FROM users WHERE id = ?');
    $u->execute([$userId]);
    $user = $u->fetch(PDO::FETCH_ASSOC);
    if (!$user) wf_abort('ไม่พบผู้ใช้', 404);

    $days = [];
    $cursor = new DateTimeImmutable($from);
    $end = new DateTimeImmutable($to);
    $workDays = 0;       // shift-working days before unavailability is applied
    $capacityDays = 0;   // days that actually contribute capacity
    $capacity = 0;
    $leaveDays = 0;
    $trainingDays = 0;
    $pendingLeaveDays = 0;
    $hasShift = false;
    while ($cursor <= $end) {
        $d = $cursor->format('Y-m-d');
        // Approved leave removes capacity; planned-but-unapproved leave is only
        // counted as a warning, never deducted, because it is not yet a commitment.
        $leave = wf_on_leave($pdo, $userId, $d);
        $leaveStatus = $leave !== null ? (string)$leave['status'] : '';
        if ($leaveStatus === 'approved') $leaveDays++;
        elseif ($leaveStatus === 'planned') $pendingLeaveDays++;

        if (wf_is_working_day($pdo, $d, $cfg)) {
            $shift = wf_shift_for($pdo, $userId, $d, $cfg);
            if ($shift['source'] === 'shift_assignment') $hasShift = true;
            if (in_array((int)$cursor->format('N'), $shift['work_days'], true)) {
                $workDays++;
                if ($leaveStatus === 'approved') {
                    // no capacity today — the person is on approved leave
                } elseif (wf_in_training($pdo, $userId, $d) !== null) {
                    $trainingDays++;
                } else {
                    $capacityDays++;
                    $capacity += (int)$shift['work_minutes'];
                }
            }
        }
        $days[] = $d;
        $cursor = $cursor->modify('+1 day');
    }

    $active = pln_active_statuses();
    $in = implode(',', array_fill(0, count($active), '?'));

    $planned = $pdo->prepare("SELECT COALESCE(SUM(TIMESTAMPDIFF(MINUTE,
                        GREATEST(r.planned_start_at, ?), LEAST(COALESCE(r.planned_end_at, r.planned_start_at), ?))), 0) m,
                        COUNT(DISTINCT r.id) jobs
        FROM repair r
        WHERE r.status IN ($in) AND r.planned_start_at IS NOT NULL
          AND r.planned_start_at < ? AND COALESCE(r.planned_end_at, r.planned_start_at) > ?
          AND (r.assigned_to = ? OR EXISTS (SELECT 1 FROM work_assignees wa
                WHERE wa.ref_type='repair' AND wa.ref_id=r.id AND wa.user_id=?))");
    $planned->execute(array_merge([$from . ' 00:00:00', $to . ' 23:59:59'], $active,
        [$to . ' 23:59:59', $from . ' 00:00:00', $userId, $userId]));
    $pr = $planned->fetch(PDO::FETCH_ASSOC);

    // ACTUAL hours come only from recorded execution, never from estimates, and
    // exclude time the job sat paused so a production stop is not read as labour.
    $actual = $pdo->prepare("SELECT r.id, TIMESTAMPDIFF(MINUTE, r.actual_start_at, r.completed_at) wall
        FROM repair r
        WHERE r.actual_start_at IS NOT NULL AND r.completed_at IS NOT NULL
          AND r.actual_start_at >= ? AND r.completed_at <= ?
          AND (r.assigned_to = ? OR EXISTS (SELECT 1 FROM work_assignees wa
                WHERE wa.ref_type='repair' AND wa.ref_id=r.id AND wa.user_id=?))");
    $actual->execute([$from . ' 00:00:00', $to . ' 23:59:59', $userId, $userId]);
    $executed = $actual->fetchAll(PDO::FETCH_ASSOC);
    $pausedByRepair = wf_paused_minutes($pdo, array_map(fn($r) => (int)$r['id'], $executed));
    $actualMin = 0;
    $pausedMin = 0;
    foreach ($executed as $r) {
        $pause = (int)($pausedByRepair[(int)$r['id']] ?? 0);
        $pausedMin += $pause;
        $actualMin += max(0, (int)$r['wall'] - $pause);
    }

    $plannedMin = (int)($pr['m'] ?? 0);
    $util = $capacity > 0 ? (int)round($plannedMin / $capacity * 100) : 0;

    return [
        'user_id' => $userId,
        'full_name' => (string)$user['full_name'],
        'position' => (string)($user['position'] ?? ''),
        'department_id' => $user['department_id'] !== null ? (int)$user['department_id'] : 0,
        'capacity_minutes' => $capacity,
        'planned_minutes' => $plannedMin,
        'actual_minutes' => $actualMin,
        'paused_minutes' => $pausedMin,
        'active_jobs' => (int)($pr['jobs'] ?? 0),
        'utilization_pct' => $util,
        'working_days' => $workDays,
        'capacity_days' => $capacityDays,
        'approved_leave_days' => $leaveDays,
        'training_days' => $trainingDays,
        'pending_leave_days' => $pendingLeaveDays,
        'capacity_at_risk' => $pendingLeaveDays > 0,
        'has_shift_data' => $hasShift,
        'basis' => ($hasShift
            ? 'capacity จากกะรายบุคคล (wf_shift_assignments)'
            : 'capacity จากค่าเริ่มต้น planning_shift_hours (ยังไม่ได้กำหนดกะรายบุคคล)')
            . ' × วันทำงานจริง โดยหักวันลาอนุมัติแล้ว (' . $leaveDays . ' วัน)'
            . ' และวันอบรม (' . $trainingDays . ' วัน)'
            . ' — ลาที่ยังไม่อนุมัติ (' . $pendingLeaveDays . ' วัน) ไม่ถูกหัก แต่ทำเครื่องหมายไว้',
    ];
}

/**
 * Paused minutes per repair, taken from the existing work_pause_logs trail.
 * A pause only counts once a resume closes it, so a job that is still paused is
 * never silently shortened. Pauses outside the execution window cannot happen
 * here because the caller only passes repairs with a start and a completion.
 * @return array<int,int> repair_id => paused minutes
 */
function wf_paused_minutes(PDO $pdo, array $repairIds): array {
    $ids = array_values(array_unique(array_filter(array_map('intval', $repairIds))));
    if (!$ids) return [];
    $ph = implode(',', array_fill(0, count($ids), '?'));
    $st = $pdo->prepare("SELECT repair_id, action, created_at FROM work_pause_logs
        WHERE repair_id IN ($ph) AND action IN ('pause','resume')
        ORDER BY repair_id, created_at, id");
    $st->execute($ids);
    $out = [];
    $open = [];
    foreach ($st->fetchAll(PDO::FETCH_ASSOC) as $e) {
        $rid = (int)$e['repair_id'];
        if ($e['action'] === 'pause') { $open[$rid] = (string)$e['created_at']; continue; }
        if (!isset($open[$rid])) continue;   // resume without a pause: ignore
        $mins = (int)round((strtotime((string)$e['created_at']) - strtotime($open[$rid])) / 60);
        if ($mins > 0) $out[$rid] = ($out[$rid] ?? 0) + $mins;
        unset($open[$rid]);
    }
    return $out;
}

/** Capacity for many users at once. */
function wf_capacity_board(PDO $pdo, string $from, string $to, ?array $userIds = null, ?array $cfg = null): array {
    $cfg = $cfg ?? wf_config($pdo);
    $sql = 'SELECT id FROM users WHERE ' . wf_staff_where();
    $params = [];
    if ($userIds) {
        $ids = array_values(array_unique(array_filter(array_map('intval', $userIds))));
        if (!$ids) return [];
        $sql .= ' AND id IN (' . implode(',', $ids) . ')';
    }
    $sql .= ' ORDER BY full_name';
    $st = $pdo->prepare($sql);
    $st->execute($params);
    $out = [];
    foreach ($st->fetchAll(PDO::FETCH_COLUMN) as $id) {
        $out[] = wf_capacity($pdo, (int)$id, $from, $to, $cfg);
    }
    return $out;
}

/** Actual vs planned hours for a user — the two are never merged. */
function wf_actual_vs_planned(PDO $pdo, int $userId, string $from, string $to): array {
    $cap = wf_capacity($pdo, $userId, $from, $to);
    return [
        'user_id' => $userId,
        'full_name' => $cap['full_name'],
        'planned_minutes' => $cap['planned_minutes'],
        'actual_minutes' => $cap['actual_minutes'],
        'variance_minutes' => $cap['actual_minutes'] - $cap['planned_minutes'],
        'capacity_minutes' => $cap['capacity_minutes'],
        'planned_source' => 'repair.planned_start_at / planned_end_at',
        'actual_source' => 'repair.actual_start_at / completed_at (เฉพาะงานที่บันทึกจริง)',
        'actual_recorded' => $cap['actual_minutes'] > 0,
    ];
}

