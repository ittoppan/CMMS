<?php
/* ═══════════════════════════════════════════════════════════════════════════
 * 0. Who counts as assignable staff
 * ═══════════════════════════════════════════════════════════════════════════ */

/**
 * SQL predicate for users who may be staffed on work: admin, manager, ASST
 * manager, foreman and technician roles. Excludes operator (4) and viewer (5).
 *
 * Legacy rows carry role_id = NULL with a populated `role` string (e.g. the
 * technician user #61), so both columns are accepted. A role_id filter alone
 * would silently hide real technicians.
 */
function wf_staff_where(string $alias = ''): string {
    $p = $alias === '' ? '' : $alias . '.';
    return "{$p}is_active = 1 AND ({$p}role_id IN (1,2,3,6,7)"
         . " OR ({$p}role_id IS NULL AND {$p}role IN ('technician','foreman','manager','admin','asst_manager')))";
}

/** Active, assignable user ids. */
function wf_staff_ids(PDO $pdo): array {
    $st = $pdo->prepare('SELECT id FROM users WHERE ' . wf_staff_where());
    $st->execute();
    return array_map('intval', $st->fetchAll(PDO::FETCH_COLUMN));
}

/**
 * Assert an id belongs to a real, active, assignable technician.
 * Several Phase 34 tables have no FK to users, so every writer calls this first
 * to avoid manufacturing orphan competence records.
 * @return string the user's full name
 */
function wf_require_staff(PDO $pdo, int $userId, string $label = 'ช่าง'): string {
    if ($userId <= 0) wf_abort('ต้องระบุ ' . $label . ' (user_id)');
    $st = $pdo->prepare('SELECT full_name FROM users WHERE id = ? AND ' . wf_staff_where());
    $st->execute([$userId]);
    $name = $st->fetchColumn();
    if ($name === false) {
        wf_abort('ไม่พบ' . $label . 'ที่เป็นบุคลากรงานซ่อมบำรุง (user_id=' . $userId . ')', 404);
    }
    return (string)$name;
}

/* ═══════════════════════════════════════════════════════════════════════════
 * 1. Configuration
 * ═══════════════════════════════════════════════════════════════════════════ */

/** Phase 34 config, read from settings with documented defaults. */
function wf_config(PDO $pdo): array {
    return [
        'auto_assign'            => getSettingValue('workforce_auto_assign', '0') === '1',
        'block_unqualified'      => getSettingValue('workforce_block_unqualified', '1') === '1',
        'require_reason'         => getSettingValue('workforce_require_reason', '1') === '1',
        'expiry_warning_days'    => max(0, (int)getSettingValue('workforce_expiry_warning_days', '30')),
        'capacity_warn_pct'      => (int)getSettingValue('workforce_capacity_warn_pct', '85'),
        'capacity_over_pct'      => (int)getSettingValue('workforce_capacity_over_pct', '100'),
        'overtime_requires_reason' => getSettingValue('workforce_overtime_requires_reason', '1') === '1',
        'lead_in_trend_days'     => (int)getSettingValue('workforce_lead_in_trend_days', '5'),
        // reused global planning settings — a per-user wf_shift_assignments row wins
        'default_shift_start'    => getSettingValue('planning_shift_start', '08:00'),
        'default_shift_hours'    => (int)getSettingValue('planning_shift_hours', '8'),
        'default_working_days'   => array_values(array_filter(array_map(
            'intval', explode(',', getSettingValue('planning_working_days', '1,2,3,4,5'))
        ))),
    ];
}

/** Skill level labels, from settings when present. */
function wf_skill_levels(PDO $pdo): array {
    $raw = getSettingValue('workforce_skill_levels', '');
    $out = [];
    if ($raw !== '') {
        $decoded = json_decode($raw, true);
        if (is_array($decoded)) {
            foreach ($decoded as $row) {
                if (isset($row['key'], $row['label'])) {
                    $out[(int)$row['key']] = (string)$row['label'];
                }
            }
        }
    }
    return $out ?: [1 => 'มีความรู้', 2 => 'ทำได้ภายใต้การดูแล', 3 => 'ทำได้ด้วยตัวเอง', 4 => 'ชำนาญ', 5 => 'ผู้เชี่ยวชาญ'];
}

/* ═══════════════════════════════════════════════════════════════════════════
 * 2. Skill catalog
 * ═══════════════════════════════════════════════════════════════════════════ */

/** All active skills. @return array<int,array> */
function wf_skills(PDO $pdo, bool $activeOnly = true): array {
    $sql = 'SELECT * FROM wf_skills' . ($activeOnly ? ' WHERE is_active = 1' : '') . ' ORDER BY category, name_th';
    return $pdo->query($sql)->fetchAll(PDO::FETCH_ASSOC);
}

/** One skill by id. */
function wf_skill(PDO $pdo, int $id): ?array {
    $st = $pdo->prepare('SELECT * FROM wf_skills WHERE id = ?');
    $st->execute([$id]);
    $r = $st->fetch(PDO::FETCH_ASSOC);
    return $r ?: null;
}

/**
 * Create or update a skill in the catalog.
 * A skill is NOT a certification and NOT a training course — it is a competency.
 */
function wf_save_skill(PDO $pdo, array $data, int $actorId): array {
    $code = strtoupper(trim((string)($data['code'] ?? '')));
    if ($code === '') wf_abort('ต้องระบุรหัสทักษะ (code)');
    if (!preg_match('/^[A-Z0-9_\-]{2,40}$/', $code)) {
        wf_abort('รหัสทักษะต้องเป็น A-Z 0-9 _ - ความยาว 2-40');
    }
    $nameTh = trim((string)($data['name_th'] ?? ''));
    if ($nameTh === '') wf_abort('ต้องระบุชื่อทักษะ (name_th)');

    $id = (int)($data['id'] ?? 0);
    $fields = [
        'code' => $code,
        'name_th' => $nameTh,
        'name_en' => trim((string)($data['name_en'] ?? '')),
        'category' => trim((string)($data['category'] ?? 'general')),
        'description' => trim((string)($data['description'] ?? '')),
        'min_level' => max(1, min(5, (int)($data['min_level'] ?? 1))),
        'is_certification_required' => !empty($data['is_certification_required']) ? 1 : 0,
        'is_authorization_required' => !empty($data['is_authorization_required']) ? 1 : 0,
        'required_certification_code' => trim((string)($data['required_certification_code'] ?? '')),
        'required_authorization_code' => trim((string)($data['required_authorization_code'] ?? '')),
        'is_active' => array_key_exists('is_active', $data) ? (!empty($data['is_active']) ? 1 : 0) : 1,
    ];

    if ($id > 0) {
        $before = wf_skill($pdo, $id);
        if (!$before) wf_abort('ไม่พบทักษะที่ต้องการแก้ไข', 404);
        $set = implode(', ', array_map(fn($k) => "`$k` = :$k", array_keys($fields)));
        $st = $pdo->prepare("UPDATE wf_skills SET $set WHERE id = :id");
        foreach ($fields as $k => $v) $st->bindValue(":$k", $v);
        $st->bindValue(':id', $id, PDO::PARAM_INT);
        $st->execute();
        audit_log($pdo, 'WORKFORCE_SKILL_UPDATE', 'wf_skills', $id,
            'แก้ไขทักษะ ' . $code, $before, $fields);
        return ['id' => $id, 'created' => false];
    }

    // duplicate code guard
    $dup = $pdo->prepare('SELECT id FROM wf_skills WHERE code = ?');
    $dup->execute([$code]);
    if ((int)$dup->fetchColumn() > 0) wf_abort('มีทักษะรหัสนี้อยู่แล้ว', 409);

    $cols = implode(', ', array_map(fn($k) => "`$k`", array_keys($fields)));
    $ph = implode(', ', array_map(fn($k) => ":$k", array_keys($fields)));
    $st = $pdo->prepare("INSERT INTO wf_skills ($cols, created_by) VALUES ($ph, :created_by)");
    foreach ($fields as $k => $v) $st->bindValue(":$k", $v);
    $st->bindValue(':created_by', $actorId, PDO::PARAM_INT);
    $st->execute();
    $newId = (int)$pdo->lastInsertId();
    audit_log($pdo, 'WORKFORCE_SKILL_CREATE', 'wf_skills', $newId, 'สร้างทักษะ ' . $code, null, $fields);
    return ['id' => $newId, 'created' => true];
}

/* ═══════════════════════════════════════════════════════════════════════════
 * 3. Technician skill records (extend the live technician_skills table)
 * ═══════════════════════════════════════════════════════════════════════════ */

/**
 * Skills held by a user, read from technician_skills and enriched from wf_skills.
 * @return array<int,array{skill_id:int,skill_code:string,skill_name:string,level:int,level_label:string,
 *                 valid_until:?string,expired:bool,evidence_type:string,cert_required:bool,auth_required:bool}>
 */
function wf_user_skills(PDO $pdo, int $userId, ?string $asOf = null): array {
    $asOf = $asOf ?: date('Y-m-d');
    $st = $pdo->prepare(
        'SELECT ts.id, ts.user_id, ts.skill_name, ts.skill_level, ts.skill_id, ts.valid_until,
                ts.area, ts.notes, ts.evidence_type, ts.evidence_note, ts.verified_at,
                s.code AS skill_code, s.name_th AS skill_name_th, s.min_level,
                s.is_certification_required, s.is_authorization_required,
                s.required_certification_code, s.required_authorization_code
         FROM technician_skills ts
         LEFT JOIN wf_skills s ON s.id = ts.skill_id
         WHERE ts.user_id = ?
         ORDER BY ts.skill_name'
    );
    $st->execute([$userId]);
    $levels = wf_skill_levels($pdo);
    $out = [];
    foreach ($st->fetchAll(PDO::FETCH_ASSOC) as $r) {
        $level = (int)($r['skill_level'] ?? 1);
        $validUntil = $r['valid_until'] ?: null;
        $out[] = [
            'record_id'        => (int)$r['id'],
            'skill_id'         => $r['skill_id'] !== null ? (int)$r['skill_id'] : 0,
            'skill_code'       => (string)($r['skill_code'] ?? ''),
            'skill_name'       => (string)($r['skill_name'] ?? ''),
            'skill_name_th'    => (string)($r['skill_name_th'] ?? ''),
            'level'            => $level,
            'level_label'      => $levels[$level] ?? ('ระดับ ' . $level),
            'catalog_min_level'=> (int)($r['min_level'] ?? 1),
            'meets_min_level'  => $r['min_level'] !== null && $level >= (int)$r['min_level'],
            'valid_until'      => $validUntil,
            'expired'          => $validUntil !== null && $validUntil < $asOf,
            'evidence_type'    => (string)($r['evidence_type'] ?? 'assessed'),
            'evidence_note'    => (string)($r['evidence_note'] ?? ''),
            'area'             => (string)($r['area'] ?? ''),
            'verified_at'      => $r['verified_at'] ?: null,
            'cert_required'    => (int)($r['is_certification_required'] ?? 0) === 1,
            'auth_required'    => (int)($r['is_authorization_required'] ?? 0) === 1,
            'required_certification_code' => (string)($r['required_certification_code'] ?? ''),
            'required_authorization_code' => (string)($r['required_authorization_code'] ?? ''),
        ];
    }
    return $out;
}

/**
 * Record that a user holds a skill. Writes technician_skills (the live table) and
 * keeps skill_id in sync so the catalog and the matrix never diverge.
 */
function wf_assign_skill(PDO $pdo, int $userId, array $data, int $actorId): array {
    $cfg = wf_config($pdo);
    $reason = trim((string)($data['reason'] ?? ''));
    if ($cfg['require_reason'] && $reason === '') {
        wf_abort('ต้องระบุเหตุผลที่บันทึกทักษะ');
    }

    // Refuse unknown or non-staff users: technician_skills has no FK to users, so
    // an unvalidated id would silently create an orphan competence record.
    wf_require_staff($pdo, $userId);

    $skillId = (int)($data['skill_id'] ?? 0);
    $skillName = trim((string)($data['skill_name'] ?? ''));
    if ($skillId <= 0 && $skillName !== '') {
        $skillId = wf_resolve_skill_id($pdo, $skillName);
    }
    $skill = $skillId > 0 ? wf_skill($pdo, $skillId) : null;
    if ($skill === null && $skillName === '') {
        wf_abort('ต้องระบุ skill_id หรือ skill_name');
    }
    $resolvedName = $skill['name_th'] ?? $skillName;

    $level = max(1, min(5, (int)($data['skill_level'] ?? 3)));
    $validUntil = trim((string)($data['valid_until'] ?? '')) ?: null;
    $evidenceType = (string)($data['evidence_type'] ?? 'assessed');
    if (!in_array($evidenceType, ['assessed', 'certified', 'trained', 'experience'], true)) {
        wf_abort('ชนิดหลักฐานทักษะไม่ถูกต้อง');
    }

    $exists = $pdo->prepare('SELECT id FROM technician_skills WHERE user_id = ? AND skill_name = ?');
    $exists->execute([$userId, $resolvedName]);
    $existingId = (int)($exists->fetchColumn() ?: 0);

    if ($existingId > 0) {
        $before = $pdo->prepare('SELECT * FROM technician_skills WHERE id = ?');
        $before->execute([$existingId]);
        $beforeRow = $before->fetch(PDO::FETCH_ASSOC);
        $st = $pdo->prepare('UPDATE technician_skills
            SET skill_id = :skill_id, skill_level = :skill_level, valid_until = :valid_until,
                area = :area, notes = :notes, evidence_type = :evidence_type,
                evidence_note = :evidence_note, verified_by = :verified_by, verified_at = NOW()
            WHERE id = :id');
        $st->execute([
            'skill_id' => $skillId > 0 ? $skillId : null,
            'skill_level' => $level,
            'valid_until' => $validUntil,
            'area' => trim((string)($data['area'] ?? '')),
            'notes' => trim((string)($data['notes'] ?? '')),
            'evidence_type' => $evidenceType,
            'evidence_note' => $reason,
            'verified_by' => $actorId,
            'id' => $existingId,
        ]);
        audit_log($pdo, 'WORKFORCE_SKILL_ASSIGN', 'technician_skills', $existingId,
            'ปรับทักษะ ' . pii_mask_name($resolvedName) . ' ของ user #' . $userId, $beforeRow, [
                'skill_level' => $level, 'valid_until' => $validUntil, 'reason' => $reason,
            ]);
        return ['id' => $existingId, 'created' => false];
    }

    $st = $pdo->prepare('INSERT INTO technician_skills
        (user_id, skill_name, skill_id, skill_level, valid_until, area, notes,
         evidence_type, evidence_note, verified_by, verified_at, created_by)
        VALUES (:user_id, :skill_name, :skill_id, :skill_level, :valid_until, :area, :notes,
                :evidence_type, :evidence_note, :verified_by, NOW(), :created_by)');
    $st->execute([
        'user_id' => $userId,
        'skill_name' => $resolvedName,
        'skill_id' => $skillId > 0 ? $skillId : null,
        'skill_level' => $level,
        'valid_until' => $validUntil,
        'area' => trim((string)($data['area'] ?? '')),
        'notes' => trim((string)($data['notes'] ?? '')),
        'evidence_type' => $evidenceType,
        'evidence_note' => $reason,
        'verified_by' => $actorId,
        'created_by' => $actorId,
    ]);
    $newId = (int)$pdo->lastInsertId();
    audit_log($pdo, 'WORKFORCE_SKILL_ASSIGN', 'technician_skills', $newId,
        'บันทึกทักษะ ' . pii_mask_name($resolvedName) . ' ให้ user #' . $userId, null, [
            'skill_level' => $level, 'evidence_type' => $evidenceType, 'reason' => $reason,
        ]);
    wf_add_evidence($pdo, 'user', $userId, 'skill', 'technician_skills', $newId, 'info',
        'ระดับ ' . $level . ' — ' . $reason, $actorId);
    return ['id' => $newId, 'created' => true];
}

/** Remove a technician_skills row (the skill record only, never the person). */
function wf_remove_skill(PDO $pdo, int $recordId, string $reason, int $actorId): void {
    $cfg = wf_config($pdo);
    if ($cfg['require_reason'] && trim($reason) === '') wf_abort('ต้องระบุเหตุผลที่ลบทักษะ');
    $st = $pdo->prepare('SELECT * FROM technician_skills WHERE id = ?');
    $st->execute([$recordId]);
    $row = $st->fetch(PDO::FETCH_ASSOC);
    if (!$row) wf_abort('ไม่พบบันทึกทักษะ', 404);
    $pdo->prepare('DELETE FROM technician_skills WHERE id = ?')->execute([$recordId]);
    audit_log($pdo, 'WORKFORCE_SKILL_REMOVE', 'technician_skills', $recordId,
        'ลบทักษะ ' . $row['skill_name'] . ' ของ user #' . $row['user_id'], $row, ['reason' => $reason], 'warning');
    wf_add_evidence($pdo, 'user', (int)$row['user_id'], 'skill', 'technician_skills', $recordId, 'fail',
        'ลบทักษะ: ' . $reason, $actorId);
}

/**
 * Resolve free text (repair.required_skill, or a skill_name being entered) to wf_skills.id.
 * Matches code or Thai name, case-insensitive. Returns 0 when nothing matches —
 * the caller must then report UNMAPPED_REQUIREMENT rather than guessing.
 */
function wf_resolve_skill_id(PDO $pdo, string $text): int {
    $t = trim($text);
    if ($t === '') return 0;
    $st = $pdo->prepare('SELECT id FROM wf_skills
        WHERE UPPER(code) = UPPER(:a) OR LOWER(name_th) = LOWER(:b) OR LOWER(name_en) = LOWER(:b)
        LIMIT 1');
    $st->execute(['a' => $t, 'b' => $t]);
    return (int)($st->fetchColumn() ?: 0);
}

/* ═══════════════════════════════════════════════════════════════════════════
 * 4. Certifications (reuse worker_certifications — internal + contractor)
 * ═══════════════════════════════════════════════════════════════════════════ */

/**
 * Certifications held by a user or a contractor worker.
 * worker_certifications.subject_type already distinguishes 'internal' from 'contractor',
 * so contractor personnel are certified through this same table.
 */
/**
 * Certifications held by an internal user or a contractor worker.
 * worker_certifications.subject_type is ENUM('internal','contractor'); the value
 * here only selects which foreign key column to match.
 */
function wf_certifications(PDO $pdo, int $subjectId, string $subjectType = 'internal', ?string $asOf = null): array {
    $asOf = $asOf ?: date('Y-m-d');
    $col = $subjectType === 'contractor' ? 'contractor_worker_id' : 'user_id';
    $st = $pdo->prepare("SELECT * FROM worker_certifications
                         WHERE `$col` = ? AND is_active = 1
                         ORDER BY certification_name");
    $st->execute([$subjectId]);
    $out = [];
    foreach ($st->fetchAll(PDO::FETCH_ASSOC) as $r) {
        $expiry = $r['expiry_date'] ?: null;
        $status = (string)($r['status'] ?? 'active');
        $expired = $expiry !== null && $expiry < $asOf;
        if ($expired && $status === 'active') $status = 'expired';
        $out[] = [
            'id'              => (int)$r['id'],
            'subject_type'    => (string)$r['subject_type'],
            'code'            => (string)$r['certification_code'],
            'name'            => (string)$r['certification_name'],
            'certificate_no'  => (string)($r['certificate_no'] ?? ''),
            'issuing_body'    => (string)($r['issuing_body'] ?? ''),
            'issued_date'     => $r['issued_date'] ?: null,
            'expiry_date'     => $expiry,
            'status'          => $status,
            'expired'         => $expired,
            'days_to_expiry'  => $expiry !== null ? (int)floor((strtotime($expiry) - strtotime($asOf)) / 86400) : null,
            'evidence_path'   => (string)($r['evidence_path'] ?? ''),
            'verified_at'     => $r['verified_at'] ?: null,
            'notes'           => (string)($r['notes'] ?? ''),
        ];
    }
    return $out;
}

/** Save a certification. Never creates a user; a contractor worker stays a contractor worker. */
function wf_save_certification(PDO $pdo, array $data, int $actorId): array {
    $cfg = wf_config($pdo);
    $reason = trim((string)($data['reason'] ?? ''));
    if ($cfg['require_reason'] && $reason === '') wf_abort('ต้องระบุเหตุผลที่บันทึกใบรับรอง');

    // worker_certifications.subject_type is an ENUM('internal','contractor') — 'user' is not a legal value.
    $subjectType = (string)($data['subject_type'] ?? 'internal') === 'contractor' ? 'contractor' : 'internal';
    $userId = (int)($data['user_id'] ?? 0);
    $contractorWorkerId = (int)($data['contractor_worker_id'] ?? 0);
    if ($subjectType === 'internal' && $userId <= 0) wf_abort('ต้องระบุ user_id');
    if ($subjectType === 'contractor' && $contractorWorkerId <= 0) wf_abort('ต้องระบุ contractor_worker_id');
    if ($subjectType === 'internal') wf_require_staff($pdo, $userId);

    $code = trim((string)($data['certification_code'] ?? ''));
    $name = trim((string)($data['certification_name'] ?? ''));
    if ($code === '') wf_abort('ต้องระบุรหัสใบรับรอง (certification_code)');
    if ($name === '') wf_abort('ต้องระบุชื่อใบรับรอง (certification_name)');

    $status = (string)($data['status'] ?? 'active');
    if (!in_array($status, ['active', 'expired', 'revoked', 'pending_verification'], true)) {
        wf_abort('สถานะใบรับรองไม่ถูกต้อง');
    }

    $id = (int)($data['id'] ?? 0);
    $fields = [
        'subject_type' => $subjectType,
        'user_id' => $subjectType === 'internal' ? $userId : null,
        'contractor_worker_id' => $subjectType === 'contractor' ? $contractorWorkerId : null,
        'certification_code' => $code,
        'certification_name' => $name,
        'certificate_no' => trim((string)($data['certificate_no'] ?? '')),
        'issued_date' => trim((string)($data['issued_date'] ?? '')) ?: null,
        'expiry_date' => trim((string)($data['expiry_date'] ?? '')) ?: null,
        'issuing_body' => trim((string)($data['issuing_body'] ?? '')),
        'status' => $status,
        'evidence_path' => trim((string)($data['evidence_path'] ?? '')),
        'notes' => trim((string)($data['notes'] ?? $reason)),
        'verified_by' => $actorId,
        'verified_at' => date('Y-m-d H:i:s'),
        'is_active' => 1,
    ];

    if ($id > 0) {
        $before = wf_cert_row($pdo, $id);
        if (!$before) wf_abort('ไม่พบใบรับรอง', 404);
        $set = implode(', ', array_map(fn($k) => "`$k` = :$k", array_keys($fields)));
        $st = $pdo->prepare("UPDATE worker_certifications SET $set WHERE id = :id");
        foreach ($fields as $k => $v) $st->bindValue(":$k", $v);
        $st->bindValue(':id', $id, PDO::PARAM_INT);
        $st->execute();
        audit_log($pdo, 'WORKFORCE_CERT_UPDATE', 'worker_certifications', $id,
            'แก้ไขใบรับรอง ' . $code, $before, $fields);
        wf_add_evidence($pdo, $subjectType === 'user' ? 'user' : 'contractor_worker',
            $subjectType === 'user' ? $userId : $contractorWorkerId,
            'certification', 'worker_certifications', $id, $status === 'active' ? 'pass' : 'info', $reason, $actorId);
        return ['id' => $id, 'created' => false];
    }

    $cols = implode(', ', array_map(fn($k) => "`$k`", array_keys($fields)));
    $ph = implode(', ', array_map(fn($k) => ":$k", array_keys($fields)));
    $st = $pdo->prepare("INSERT INTO worker_certifications ($cols) VALUES ($ph)");
    foreach ($fields as $k => $v) $st->bindValue(":$k", $v);
    $st->execute();
    $newId = (int)$pdo->lastInsertId();
    audit_log($pdo, 'WORKFORCE_CERT_CREATE', 'worker_certifications', $newId,
        'บันทึกใบรับรอง ' . $code, null, $fields);
    wf_add_evidence($pdo, $subjectType === 'user' ? 'user' : 'contractor_worker',
        $subjectType === 'user' ? $userId : $contractorWorkerId,
        'certification', 'worker_certifications', $newId, 'pass', $reason, $actorId);
    return ['id' => $newId, 'created' => true];
}

function wf_cert_row(PDO $pdo, int $id): ?array {
    $st = $pdo->prepare('SELECT * FROM worker_certifications WHERE id = ?');
    $st->execute([$id]);
    $r = $st->fetch(PDO::FETCH_ASSOC);
    return $r ?: null;
}

/* ═══════════════════════════════════════════════════════════════════════════
 * 5. Authorizations (company permission to act — not a credential)
 * ═══════════════════════════════════════════════════════════════════════════ */

function wf_user_authorizations(PDO $pdo, int $userId, ?string $asOf = null): array {
    $asOf = $asOf ?: date('Y-m-d');
    $st = $pdo->prepare('SELECT * FROM wf_authorizations WHERE user_id = ? ORDER BY code');
    $st->execute([$userId]);
    $out = [];
    foreach ($st->fetchAll(PDO::FETCH_ASSOC) as $r) {
        $validUntil = $r['valid_until'] ?: null;
        $status = (string)$r['status'];
        if ($status === 'active' && $validUntil !== null && $validUntil < $asOf) $status = 'expired';
        $out[] = [
            'id' => (int)$r['id'],
            'code' => (string)$r['code'],
            'name' => (string)$r['name_th'],
            'status' => $status,
            'valid_until' => $validUntil,
            'expired' => $status === 'expired',
            'granted_at' => $r['granted_at'] ?: null,
            'notes' => (string)($r['notes'] ?? ''),
        ];
    }
    return $out;
}

function wf_save_authorization(PDO $pdo, array $data, int $actorId): array {
    $cfg = wf_config($pdo);
    wf_require_staff($pdo, (int)($data['user_id'] ?? 0));
    $reason = trim((string)($data['reason'] ?? ''));
    if ($cfg['require_reason'] && $reason === '') wf_abort('ต้องระบุเหตุผลที่บันทึกสิทธิ์');

    $userId = (int)($data['user_id'] ?? 0);
    if ($userId <= 0) wf_abort('ต้องระบุ user_id');
    $code = strtoupper(trim((string)($data['code'] ?? '')));
    if ($code === '') wf_abort('ต้องระบุรหัสสิทธิ์ (code)');
    $nameTh = trim((string)($data['name_th'] ?? ''));
    if ($nameTh === '') wf_abort('ต้องระบุชื่อสิทธิ์ (name_th)');

    $status = (string)($data['status'] ?? 'active');
    if (!in_array($status, ['active', 'expired', 'revoked', 'suspended'], true)) {
        wf_abort('สถานะสิทธิ์ไม่ถูกต้อง');
    }

    $existing = $pdo->prepare('SELECT id FROM wf_authorizations WHERE user_id = ? AND code = ?');
    $existing->execute([$userId, $code]);
    $existingId = (int)($existing->fetchColumn() ?: 0);

    $fields = [
        'name_th' => $nameTh,
        'name_en' => trim((string)($data['name_en'] ?? '')),
        'granted_by' => $actorId,
        'granted_at' => trim((string)($data['granted_at'] ?? '')) ?: date('Y-m-d'),
        'valid_until' => trim((string)($data['valid_until'] ?? '')) ?: null,
        'status' => $status,
        'notes' => trim((string)($data['notes'] ?? $reason)),
    ];

    if ($existingId > 0) {
        $set = implode(', ', array_map(fn($k) => "`$k` = :$k", array_keys($fields)));
        $st = $pdo->prepare("UPDATE wf_authorizations SET $set WHERE id = :id");
        foreach ($fields as $k => $v) $st->bindValue(":$k", $v);
        $st->bindValue(':id', $existingId, PDO::PARAM_INT);
        $st->execute();
        audit_log($pdo, 'WORKFORCE_AUTH_UPDATE', 'wf_authorizations', $existingId,
            'แก้ไขสิทธิ์ ' . $code . ' ของ user #' . $userId, null, $fields);
        wf_add_evidence($pdo, 'user', $userId, 'authorization', 'wf_authorizations', $existingId,
            $status === 'active' ? 'pass' : 'fail', $reason, $actorId);
        return ['id' => $existingId, 'created' => false];
    }

    $st = $pdo->prepare('INSERT INTO wf_authorizations (user_id, code, name_th, name_en, granted_by,
        granted_at, valid_until, status, notes) VALUES (:user_id, :code, :name_th, :name_en,
        :granted_by, :granted_at, :valid_until, :status, :notes)');
    $st->execute(array_merge($fields, ['user_id' => $userId, 'code' => $code]));
    $newId = (int)$pdo->lastInsertId();
    audit_log($pdo, 'WORKFORCE_AUTH_CREATE', 'wf_authorizations', $newId,
        'ให้สิทธิ์ ' . $code . ' แก่ user #' . $userId, null, array_merge($fields, ['code' => $code]));
    wf_add_evidence($pdo, 'user', $userId, 'authorization', 'wf_authorizations', $newId, 'pass', $reason, $actorId);
    return ['id' => $newId, 'created' => true];
}

/* ═══════════════════════════════════════════════════════════════════════════
 * 6. Training (workforce courses — document training stays separate)
 * ═══════════════════════════════════════════════════════════════════════════ */

function wf_courses(PDO $pdo, bool $activeOnly = true): array {
    $sql = 'SELECT c.*, s.code AS grants_skill_code, s.name_th AS grants_skill_name
            FROM wf_courses c LEFT JOIN wf_skills s ON s.id = c.grants_skill_id'
         . ($activeOnly ? ' WHERE c.is_active = 1' : '')
         . ' ORDER BY c.name_th';
    return $pdo->query($sql)->fetchAll(PDO::FETCH_ASSOC);
}

/**
 * Create or update a training course.
 * A course may grant one skill on a passing result; the grant is applied by
 * wf_maybe_grant_skill_from_training, never here, so the evidence is auditable.
 */
function wf_save_course(PDO $pdo, array $data, int $actorId): array {
    $id = (int)($data['id'] ?? 0);
    $code = trim((string)($data['code'] ?? ''));
    $nameTh = trim((string)($data['name_th'] ?? ''));
    if ($code === '') wf_abort('ต้องระบุรหัสหลักสูตร (code)');
    if ($nameTh === '') wf_abort('ต้องระบุชื่อหลักสูตร (name_th)');

    $grantsSkillId = (int)($data['grants_skill_id'] ?? 0);
    if ($grantsSkillId > 0 && wf_skill($pdo, $grantsSkillId) === null) {
        wf_abort('ไม่พบทักษะที่หลักสูตรนี้ให้สิทธิ์ (skill_id)');
    }

    $fields = [
        'code' => $code,
        'name_th' => $nameTh,
        'name_en' => trim((string)($data['name_en'] ?? '')),
        'description' => trim((string)($data['description'] ?? '')) ?: null,
        'provider' => trim((string)($data['provider'] ?? '')),
        'duration_hours' => max(0, (float)($data['duration_hours'] ?? 0)),
        'pass_score' => max(0, min(100, (int)($data['pass_score'] ?? 80))),
        'validity_days' => max(0, (int)($data['validity_days'] ?? 0)),
        'grants_skill_id' => $grantsSkillId > 0 ? $grantsSkillId : null,
        'grants_level' => max(0, min(5, (int)($data['grants_level'] ?? 0))),
        'is_mandatory' => !empty($data['is_mandatory']) ? 1 : 0,
        'is_active' => array_key_exists('is_active', $data) ? (!empty($data['is_active']) ? 1 : 0) : 1,
    ];
    if ($fields['grants_skill_id'] === null) $fields['grants_level'] = 0;

    if ($id > 0) {
        $before = $pdo->prepare('SELECT * FROM wf_courses WHERE id = ?');
        $before->execute([$id]);
        if (!$before->fetch()) wf_abort('ไม่พบหลักสูตรที่ต้องการแก้ไข', 404);
        $dup = $pdo->prepare('SELECT id FROM wf_courses WHERE code = ? AND id <> ?');
        $dup->execute([$code, $id]);
        if ((int)$dup->fetchColumn() > 0) wf_abort('มีหลักสูตรรหัสนี้อยู่แล้ว', 409);

        $set = implode(', ', array_map(fn($k) => "`$k` = :$k", array_keys($fields)));
        $st = $pdo->prepare("UPDATE wf_courses SET $set WHERE id = :id");
        foreach ($fields as $k => $v) $st->bindValue(":$k", $v);
        $st->bindValue(':id', $id, PDO::PARAM_INT);
        $st->execute();
        audit_log($pdo, 'WORKFORCE_COURSE_UPDATE', 'wf_courses', $id, 'แก้ไขหลักสูตร ' . $code, null, $fields);
        return ['id' => $id, 'created' => false];
    }

    $dup = $pdo->prepare('SELECT id FROM wf_courses WHERE code = ?');
    $dup->execute([$code]);
    if ((int)$dup->fetchColumn() > 0) wf_abort('มีหลักสูตรรหัสนี้อยู่แล้ว', 409);

    $cols = implode(', ', array_map(fn($k) => "`$k`", array_keys($fields)));
    $ph = implode(', ', array_map(fn($k) => ":$k", array_keys($fields)));
    $st = $pdo->prepare("INSERT INTO wf_courses ($cols, created_by) VALUES ($ph, :created_by)");
    foreach ($fields as $k => $v) $st->bindValue(":$k", $v);
    $st->bindValue(':created_by', $actorId, PDO::PARAM_INT);
    $st->execute();
    $newId = (int)$pdo->lastInsertId();
    audit_log($pdo, 'WORKFORCE_COURSE_CREATE', 'wf_courses', $newId, 'สร้างหลักสูตร ' . $code, null, $fields);
    return ['id' => $newId, 'created' => true];
}

function wf_training_records(PDO $pdo, ?int $userId = null, ?string $asOf = null): array {
    $asOf = $asOf ?: date('Y-m-d');
    $sql = 'SELECT r.*, c.name_th AS course_name, c.code AS course_code, c.validity_days,
                   c.grants_skill_id, c.grants_level, u.full_name
            FROM wf_training_records r
            JOIN wf_courses c ON c.id = r.course_id
            JOIN users u ON u.id = r.user_id';
    $params = [];
    if ($userId !== null) { $sql .= ' WHERE r.user_id = ?'; $params[] = $userId; }
    $sql .= ' ORDER BY r.updated_at DESC';
    $st = $pdo->prepare($sql);
    $st->execute($params);
    $out = [];
    foreach ($st->fetchAll(PDO::FETCH_ASSOC) as $r) {
        $status = (string)$r['status'];
        $expires = $r['expires_at'] ?: null;
        $expired = $expires !== null && $expires < $asOf;
        if ($expired && $status === 'passed') $status = 'expired';
        $out[] = [
            'id' => (int)$r['id'],
            'user_id' => (int)$r['user_id'],
            'full_name' => (string)$r['full_name'],
            'course_id' => (int)$r['course_id'],
            'course_code' => (string)$r['course_code'],
            'course_name' => (string)$r['course_name'],
            'status' => $status,
            'expired' => $expired,
            'score' => $r['score'] !== null ? (int)$r['score'] : null,
            'scheduled_date' => $r['scheduled_date'] ?: null,
            'completed_at' => $r['completed_at'] ?: null,
            'expires_at' => $expires,
            'grants_skill_id' => $r['grants_skill_id'] !== null ? (int)$r['grants_skill_id'] : 0,
            'grants_level' => (int)($r['grants_level'] ?? 0),
        ];
    }
    return $out;
}

function wf_save_training(PDO $pdo, array $data, int $actorId): array {
    $cfg = wf_config($pdo);
    $reason = trim((string)($data['reason'] ?? ''));
    if ($cfg['require_reason'] && $reason === '') wf_abort('ต้องระบุเหตุผลที่บันทึกผลการอบรม');

    $userId = (int)($data['user_id'] ?? 0);
    wf_require_staff($pdo, $userId);
    $courseId = (int)($data['course_id'] ?? 0);
    if ($userId <= 0) wf_abort('ต้องระบุ user_id');
    if ($courseId <= 0) wf_abort('ต้องระบุ course_id');

    $status = (string)($data['status'] ?? 'planned');
    if (!in_array($status, ['planned', 'in_progress', 'passed', 'failed', 'expired', 'cancelled'], true)) {
        wf_abort('สถานะการอบรมไม่ถูกต้อง');
    }

    $completedAt = trim((string)($data['completed_at'] ?? '')) ?: null;
    $expiresAt = trim((string)($data['expires_at'] ?? '')) ?: null;
    if ($expiresAt === null && $completedAt !== null) {
        $c = $pdo->prepare('SELECT validity_days FROM wf_courses WHERE id = ?');
        $c->execute([$courseId]);
        $validity = (int)($c->fetchColumn() ?: 0);
        if ($validity > 0 && $status === 'passed') {
            $expiresAt = date('Y-m-d', strtotime($completedAt . ' +' . $validity . ' days'));
        }
    }

    $exists = $pdo->prepare('SELECT id FROM wf_training_records WHERE user_id = ? AND course_id = ?');
    $exists->execute([$userId, $courseId]);
    $existingId = (int)($exists->fetchColumn() ?: 0);

    $fields = [
        'status' => $status,
        'score' => ($data['score'] ?? '') === '' ? null : (int)$data['score'],
        'scheduled_date' => trim((string)($data['scheduled_date'] ?? '')) ?: null,
        'completed_at' => $completedAt,
        'expires_at' => $expiresAt,
        'evidence_path' => trim((string)($data['evidence_path'] ?? '')),
        'instructor' => trim((string)($data['instructor'] ?? '')),
        'notes' => trim((string)($data['notes'] ?? $reason)),
        'recorded_by' => $actorId,
    ];

    if ($existingId > 0) {
        $set = implode(', ', array_map(fn($k) => "`$k` = :$k", array_keys($fields)));
        $st = $pdo->prepare("UPDATE wf_training_records SET $set WHERE id = :id");
        foreach ($fields as $k => $v) $st->bindValue(":$k", $v);
        $st->bindValue(':id', $existingId, PDO::PARAM_INT);
        $st->execute();
        audit_log($pdo, 'WORKFORCE_TRAINING_UPDATE', 'wf_training_records', $existingId,
            'แก้ไขผลอบรม user #' . $userId, null, $fields);
        wf_maybe_grant_skill_from_training($pdo, $userId, $courseId, $status, $actorId);
        return ['id' => $existingId, 'created' => false];
    }

    $cols = implode(', ', array_map(fn($k) => "`$k`", array_keys($fields)));
    $ph = implode(', ', array_map(fn($k) => ":$k", array_keys($fields)));
    $st = $pdo->prepare("INSERT INTO wf_training_records (user_id, course_id, $cols) VALUES (:user_id, :course_id, $ph)");
    foreach ($fields as $k => $v) $st->bindValue(":$k", $v);
    $st->bindValue(':user_id', $userId, PDO::PARAM_INT);
    $st->bindValue(':course_id', $courseId, PDO::PARAM_INT);
    $st->execute();
    $newId = (int)$pdo->lastInsertId();
    audit_log($pdo, 'WORKFORCE_TRAINING_CREATE', 'wf_training_records', $newId,
        'บันทึกผลอบรม user #' . $userId, null, $fields);
    wf_add_evidence($pdo, 'user', $userId, 'training', 'wf_training_records', $newId,
        $status === 'passed' ? 'pass' : 'info', $reason, $actorId);
    wf_maybe_grant_skill_from_training($pdo, $userId, $courseId, $status, $actorId);
    return ['id' => $newId, 'created' => true];
}

/**
 * A passed course that declares grants_skill_id is training EVIDENCE for that skill.
 * It is recorded as evidence_type='trained' in technician_skills — which is exactly
 * why training and skill are tracked separately: one is the course, the other the competency.
 */
function wf_maybe_grant_skill_from_training(PDO $pdo, int $userId, int $courseId, string $status, int $actorId): void {
    if ($status !== 'passed') return;
    $st = $pdo->prepare('SELECT grants_skill_id, grants_level FROM wf_courses WHERE id = ?');
    $st->execute([$courseId]);
    $c = $st->fetch(PDO::FETCH_ASSOC);
    if (!$c || $c['grants_skill_id'] === null) return;
    $skillId = (int)$c['grants_skill_id'];
    $level = max(1, (int)($c['grants_level'] ?: 3));
    $skill = wf_skill($pdo, $skillId);
    if (!$skill) return;

    $name = (string)$skill['name_th'];
    $exists = $pdo->prepare('SELECT id, skill_level FROM technician_skills WHERE user_id = ? AND skill_name = ?');
    $exists->execute([$userId, $name]);
    $row = $exists->fetch(PDO::FETCH_ASSOC);
    if ($row) {
        if ((int)$row['skill_level'] < $level) {
            $pdo->prepare('UPDATE technician_skills SET skill_id = ?, skill_level = ?, evidence_type = ?
                           WHERE id = ?')->execute([$skillId, $level, 'trained', (int)$row['id']]);
            audit_log($pdo, 'WORKFORCE_SKILL_UPGRADE', 'technician_skills', (int)$row['id'],
                'อบรมผ่านจึงยกระดับทักษะ ' . $name, null, ['level' => $level]);
        }
        return;
    }
    $pdo->prepare('INSERT INTO technician_skills
        (user_id, skill_name, skill_id, skill_level, evidence_type, evidence_note, verified_by, verified_at, created_by)
        VALUES (?,?,?,?,?,?,?,NOW(),?)')
        ->execute([$userId, $name, $skillId, $level, 'trained', 'ผ่านหลักสูตรอบรม', $actorId, $actorId]);
    $newId = (int)$pdo->lastInsertId();
    audit_log($pdo, 'WORKFORCE_SKILL_FROM_TRAINING', 'technician_skills', $newId,
        'อบรมผ่านจึงบันทึกทักษะ ' . $name, null, ['level' => $level, 'course_id' => $courseId]);
}

