<?php
/* ═══════════════════════════════════════════════════════════════════════════
 * 14. Crews (planning groups — distinct from per-work-order work_assignees)
 * ═══════════════════════════════════════════════════════════════════════════ */

function wf_crews(PDO $pdo, bool $activeOnly = false): array {
    $sql = 'SELECT c.*, d.name AS department_name, u.full_name AS lead_name,
                   (SELECT COUNT(*) FROM wf_crew_members m WHERE m.crew_id = c.id AND m.is_active = 1) AS member_count
            FROM wf_crews c
            LEFT JOIN departments d ON d.id = c.department_id
            LEFT JOIN users u ON u.id = c.lead_user_id'
         . ($activeOnly ? ' WHERE c.is_active = 1' : '')
         . ' ORDER BY c.name_th';
    return $pdo->query($sql)->fetchAll(PDO::FETCH_ASSOC);
}

function wf_crew(PDO $pdo, int $crewId): ?array {
    $st = $pdo->prepare('SELECT c.*, d.name AS department_name, u.full_name AS lead_name
        FROM wf_crews c
        LEFT JOIN departments d ON d.id = c.department_id
        LEFT JOIN users u ON u.id = c.lead_user_id
        WHERE c.id = ?');
    $st->execute([$crewId]);
    $r = $st->fetch(PDO::FETCH_ASSOC);
    if (!$r) return null;
    $m = $pdo->prepare('SELECT m.*, u.full_name, u.position FROM wf_crew_members m
        JOIN users u ON u.id = m.user_id WHERE m.crew_id = ? AND m.is_active = 1 ORDER BY m.member_role DESC, u.full_name');
    $m->execute([$crewId]);
    $r['members'] = $m->fetchAll(PDO::FETCH_ASSOC);
    return $r;
}

function wf_save_crew(PDO $pdo, array $data, int $actorId): array {
    $code = strtoupper(trim((string)($data['code'] ?? '')));
    $name = trim((string)($data['name_th'] ?? ''));
    if ($code === '' || $name === '') wf_abort('ต้องระบุรหัสและชื่อทีม');

    $id = (int)($data['id'] ?? 0);
    $fields = [
        'code' => $code,
        'name_th' => $name,
        'name_en' => trim((string)($data['name_en'] ?? '')),
        'department_id' => (int)($data['department_id'] ?? 0) ?: null,
        'lead_user_id' => (int)($data['lead_user_id'] ?? 0) ?: null,
        'default_shift_start' => substr((string)($data['default_shift_start'] ?? '08:00:00'), 0, 8),
        'default_shift_end' => substr((string)($data['default_shift_end'] ?? '17:00:00'), 0, 8),
        'notes' => trim((string)($data['notes'] ?? '')),
        'is_active' => array_key_exists('is_active', $data) ? (!empty($data['is_active']) ? 1 : 0) : 1,
    ];
    if ($id > 0) {
        $set = implode(', ', array_map(fn($k) => "`$k` = :$k", array_keys($fields)));
        $st = $pdo->prepare("UPDATE wf_crews SET $set WHERE id = :id");
        foreach ($fields as $k => $v) $st->bindValue(":$k", $v);
        $st->bindValue(':id', $id, PDO::PARAM_INT);
        $st->execute();
        audit_log($pdo, 'WORKFORCE_CREW_UPDATE', 'wf_crews', $id, 'แก้ไขทีม ' . $code, null, $fields);
        return ['id' => $id, 'created' => false];
    }
    $cols = implode(', ', array_map(fn($k) => "`$k`", array_keys($fields)));
    $ph = implode(', ', array_map(fn($k) => ":$k", array_keys($fields)));
    $st = $pdo->prepare("INSERT INTO wf_crews ($cols, created_by) VALUES ($ph, :created_by)");
    foreach ($fields as $k => $v) $st->bindValue(":$k", $v);
    $st->bindValue(':created_by', $actorId, PDO::PARAM_INT);
    $st->execute();
    $newId = (int)$pdo->lastInsertId();
    audit_log($pdo, 'WORKFORCE_CREW_CREATE', 'wf_crews', $newId, 'สร้างทีม ' . $code, null, $fields);
    return ['id' => $newId, 'created' => true];
}

function wf_set_crew_members(PDO $pdo, int $crewId, array $userIds, ?int $leadId, string $reason, int $actorId): array {
    $userIds = array_values(array_unique(array_filter(array_map('intval', $userIds))));
    if (!$userIds) wf_abort('ต้องเลือกสมาชิกทีมอย่างน้อย 1 คน');
    foreach ($userIds as $uid) wf_require_staff($pdo, $uid, 'สมาชิกทีม');
    if ($leadId !== null && $leadId > 0) wf_require_staff($pdo, $leadId, 'หัวหน้าทีม');
    if (trim($reason) === '') wf_abort('ต้องระบุเหตุผลที่ปรับสมาชิกทีม');
    $c = $pdo->prepare('SELECT * FROM wf_crews WHERE id = ?');
    $c->execute([$crewId]);
    if (!$c->fetch()) wf_abort('ไม่พบทีม', 404);

    $pdo->prepare('UPDATE wf_crew_members SET is_active = 0, left_at = CURDATE() WHERE crew_id = ? AND is_active = 1')
        ->execute([$crewId]);

    foreach ($userIds as $uid) {
        $role = ($leadId !== null && $uid === $leadId) ? 'lead' : 'member';
        $pdo->prepare('INSERT INTO wf_crew_members (crew_id, user_id, member_role, joined_at, is_active)
            VALUES (?,?,?,CURDATE(),1)
            ON DUPLICATE KEY UPDATE member_role = VALUES(member_role), is_active = 1, left_at = NULL')
            ->execute([$crewId, $uid, $role]);
    }
    if ($leadId) $pdo->prepare('UPDATE wf_crews SET lead_user_id = ? WHERE id = ?')->execute([$leadId, $crewId]);

    audit_log($pdo, 'WORKFORCE_CREW_MEMBERS', 'wf_crews', $crewId,
        'ปรับสมาชิกทีมเป็น ' . count($userIds) . ' คน: ' . $reason, null, $userIds);
    return ['crew_id' => $crewId, 'user_ids' => $userIds, 'lead_user_id' => $leadId];
}

/* ═══════════════════════════════════════════════════════════════════════════
 * 15. Contractor workforce (Phase 31 reuse — never inserted into users)
 * ═══════════════════════════════════════════════════════════════════════════ */

/**
 * Contractor personnel with their certifications, read from contractor_workers +
 * worker_certifications(subject_type='contractor'). No user rows are created.
 */
function wf_contractor_workforce(PDO $pdo, ?int $contractorId = null): array {
    $sql = 'SELECT w.*, c.company_name, c.status AS contractor_status
            FROM contractor_workers w JOIN contractors c ON c.id = w.contractor_id';
    $params = [];
    if ($contractorId) { $sql .= ' WHERE w.contractor_id = ?'; $params[] = $contractorId; }
    $sql .= ' ORDER BY c.company_name, w.full_name';
    $st = $pdo->prepare($sql);
    $st->execute($params);

    $out = [];
    foreach ($st->fetchAll(PDO::FETCH_ASSOC) as $w) {
        $certs = wf_certifications($pdo, (int)$w['id'], 'contractor');
        $expired = array_values(array_filter($certs, fn($c) => $c['expired']));
        $out[] = [
            'id' => (int)$w['id'],
            'contractor_id' => (int)$w['contractor_id'],
            'company_name' => (string)$w['company_name'],
            'contractor_status' => (string)$w['contractor_status'],
            'full_name' => (string)$w['full_name'],
            'role' => (string)($w['role'] ?? ''),
            'is_active' => (int)$w['is_active'] === 1,
            'certifications' => $certs,
            'certification_count' => count($certs),
            'expired_certifications' => count($expired),
            'blocked' => (int)$w['is_active'] !== 1 || (string)$w['contractor_status'] === 'blocked',
            'note' => 'บุคคลผู้รับเหมาอยู่ใน contractor_workers — ไม่ถูกสร้างเป็น user',
        ];
    }
    return $out;
}

/* ═══════════════════════════════════════════════════════════════════════════
 * 16. Dashboard, analytics, expiring
 * ═══════════════════════════════════════════════════════════════════════════ */

function wf_dashboard(PDO $pdo, ?string $from = null, ?string $to = null): array {
    $cfg = wf_config($pdo);
    $to = $to ?: date('Y-m-d');
    $from = $from ?: date('Y-m-d', strtotime($to . ' -6 days'));

    $people = (int)$pdo->query('SELECT COUNT(*) FROM users WHERE is_active = 1 AND ' . wf_staff_where())->fetchColumn();
    $withSkill = (int)$pdo->query('SELECT COUNT(DISTINCT user_id) FROM technician_skills')->fetchColumn();
    $withCert = (int)$pdo->query('SELECT COUNT(DISTINCT user_id) FROM worker_certifications
        WHERE subject_type = "internal" AND is_active = 1 AND (expiry_date IS NULL OR expiry_date >= CURDATE())')->fetchColumn();
    $withAuth = (int)$pdo->query('SELECT COUNT(DISTINCT user_id) FROM wf_authorizations
        WHERE status = "active" AND (valid_until IS NULL OR valid_until >= CURDATE())')->fetchColumn();
    $withShift = (int)$pdo->query('SELECT COUNT(DISTINCT user_id) FROM wf_shift_assignments WHERE is_active = 1')->fetchColumn();

    $warn = $cfg['expiry_warning_days'];
    $expiring = $pdo->prepare('SELECT certification_code, certification_name, user_id, expiry_date
        FROM worker_certifications
        WHERE subject_type = "internal" AND is_active = 1 AND expiry_date IS NOT NULL
          AND expiry_date >= CURDATE() AND expiry_date <= DATE_ADD(CURDATE(), INTERVAL ? DAY)
        ORDER BY expiry_date LIMIT 50');
    $expiring->execute([$warn]);

    $board = wf_capacity_board($pdo, $from, $to, null, $cfg);
    $over = array_values(array_filter($board, fn($c) => $c['utilization_pct'] > $cfg['capacity_over_pct']));
    $near = array_values(array_filter($board, fn($c) => $c['utilization_pct'] > $cfg['capacity_warn_pct']
        && $c['utilization_pct'] <= $cfg['capacity_over_pct']));

    $dataCoverage = $people > 0 ? [
        'skill_records_pct' => (int)round($withSkill / $people * 100),
        'certification_pct' => (int)round($withCert / $people * 100),
        'authorization_pct' => (int)round($withAuth / $people * 100),
        'shift_pct' => (int)round($withShift / $people * 100),
    ] : [];

    $skillsTotal = (int)$pdo->query('SELECT COUNT(*) FROM wf_skills WHERE is_active = 1')->fetchColumn();
    $skillsCert = (int)$pdo->query('SELECT COUNT(*) FROM wf_skills WHERE is_active = 1 AND required_certification_code IS NOT NULL AND required_certification_code <> ""')->fetchColumn();
    $skillsAuth = (int)$pdo->query('SELECT COUNT(*) FROM wf_skills WHERE is_active = 1 AND required_authorization_code IS NOT NULL AND required_authorization_code <> ""')->fetchColumn();
    $trainingDue = (int)$pdo->query('SELECT COUNT(*) FROM wf_training_records WHERE status IN ("assigned","scheduled")')->fetchColumn();
    $trainingOverdue = (int)$pdo->query('SELECT COUNT(*) FROM wf_training_records
        WHERE status IN ("assigned","scheduled")
          AND (expires_at IS NOT NULL AND expires_at < CURDATE() OR (expires_at IS NULL AND scheduled_date IS NOT NULL AND scheduled_date < CURDATE()))')->fetchColumn();
    $expiringCerts = 0;
    $stExp = $pdo->prepare('SELECT COUNT(*) FROM worker_certifications
        WHERE subject_type = "internal" AND is_active = 1 AND expiry_date IS NOT NULL
          AND expiry_date >= CURDATE() AND expiry_date <= DATE_ADD(CURDATE(), INTERVAL ? DAY)');
    $stExp->execute([$warn]);
    $expiringCerts = (int)$stExp->fetchColumn();
    $stExpAuth = $pdo->prepare('SELECT COUNT(*) FROM wf_authorizations
        WHERE status = "active" AND valid_until IS NOT NULL
          AND valid_until >= CURDATE() AND valid_until <= DATE_ADD(CURDATE(), INTERVAL ? DAY)');
    $stExpAuth->execute([$warn]);
    $expiringAuths = (int)$stExpAuth->fetchColumn();
    $expiringRecs = (int)$pdo->query('SELECT COUNT(*) FROM technician_skills
        WHERE valid_until IS NOT NULL AND valid_until >= CURDATE() AND valid_until <= DATE_ADD(CURDATE(), INTERVAL ' . (int)$warn . ' DAY)')->fetchColumn();

    return [
        'range' => ['from' => $from, 'to' => $to],
        'people' => [
            'active_technicians' => $people,
            'with_skill_records' => $withSkill,
            'with_valid_certifications' => $withCert,
            'with_active_authorizations' => $withAuth,
            'with_shift_assignment' => $withShift,
            'without_skill_records' => max(0, $people - $withSkill),
        ],
        'data_coverage' => $dataCoverage,
        'capacity' => [
            'over_capacity' => count($over),
            'near_capacity' => count($near),
            'over_list' => array_slice($over, 0, 10),
            'near_list' => array_slice($near, 0, 10),
        ],
        'expiring_certifications' => $expiring->fetchAll(PDO::FETCH_ASSOC),
        'skills' => [
            'total' => $skillsTotal,
            'cert_required' => $skillsCert,
            'auth_required' => $skillsAuth,
        ],
        'expiring' => [
            'certificates' => $expiringCerts,
            'authorizations' => $expiringAuths,
            'skill_records' => $expiringRecs,
        ],
        'training' => [
            'due' => $trainingDue,
            'overdue' => $trainingOverdue,
        ],
        'crews' => count(wf_crews($pdo, true)),
        'courses' => count(wf_courses($pdo, true)),
        'contractor_workers' => (int)$pdo->query('SELECT COUNT(*) FROM contractor_workers WHERE is_active = 1')->fetchColumn(),
        'honesty' => ['ไม่มีระบบบันทึกเวลาเข้า-ออก (attendance) ในฐานข้อมูลนี้ — ความพร้อมทั้งหมดเป็น "ตามแผน" ไม่ใช่การมาทำงานจริง'],
    ];
}

/** Certifications expiring within the warning window. */
function wf_expiring_certifications(PDO $pdo, ?int $days = null): array {
    $cfg = wf_config($pdo);
    $days = $days ?? $cfg['expiry_warning_days'];
    $st = $pdo->prepare('SELECT wc.*, u.full_name FROM worker_certifications wc
        JOIN users u ON u.id = wc.user_id
        WHERE wc.subject_type = "internal" AND wc.is_active = 1 AND wc.expiry_date IS NOT NULL
          AND wc.expiry_date <= DATE_ADD(CURDATE(), INTERVAL ? DAY)
        ORDER BY wc.expiry_date');
    $st->execute([$days]);
    $today = date('Y-m-d');
    $out = [];
    foreach ($st->fetchAll(PDO::FETCH_ASSOC) as $r) {
        $out[] = [
            'id' => (int)$r['id'],
            'user_id' => (int)$r['user_id'],
            'full_name' => (string)$r['full_name'],
            'code' => (string)$r['certification_code'],
            'name' => (string)$r['certification_name'],
            'expiry_date' => (string)$r['expiry_date'],
            'days_left' => (int)floor((strtotime((string)$r['expiry_date']) - strtotime($today)) / 86400),
            'expired' => (string)$r['expiry_date'] < $today,
        ];
    }
    return $out;
}

/* ═══════════════════════════════════════════════════════════════════════════
 * 17. Evidence trail, date helper, error helper
 * ═══════════════════════════════════════════════════════════════════════════ */

/** Inclusive list of dates between two Y-m-d strings (capped to protect the API). */
function wf_date_range(string $from, string $to, int $maxDays = 62): array {
    $out = [];
    try {
        $cur = new DateTimeImmutable($from);
        $end = new DateTimeImmutable($to);
    } catch (Throwable $e) {
        return $out;
    }
    while ($cur <= $end && count($out) < $maxDays) {
        $out[] = $cur->format('Y-m-d');
        $cur = $cur->modify('+1 day');
    }
    return $out;
}

function wf_add_evidence(PDO $pdo, string $subjectType, int $subjectId, string $kind, string $refTable, ?int $refId, string $result, string $detail, ?int $actorId): void {
    try {
        $pdo->prepare('INSERT INTO wf_qualification_evidence
            (subject_type, subject_id, kind, ref_table, ref_id, result, detail, evidence_by)
            VALUES (?,?,?,?,?,?,?,?)')
            ->execute([$subjectType, $subjectId, $kind, $refTable, $refId, $result, $detail, $actorId]);
    } catch (Throwable $e) {
        error_log('[workforce] evidence insert failed: ' . $e->getMessage());
    }
}

/** Raise a domain error the API layer turns into a JSON response. */
function wf_abort(string $message, int $status = 400): void {
    throw new RuntimeException($message, $status);
}
