<?php
/* ───────────────────────── 6. TRAINING (บันทึกผลจริงเท่านั้น) ───────────────────────── */

function doc_training_add(PDO $pdo, int $documentId, int $revId, array $in, int $uid): array {
    $rev = doc_rev_get($pdo, $revId);
    if ((int)$rev['document_id'] !== $documentId) throw new DomainException('revision ไม่ตรงกับเอกสาร', 409);
    if (in_array($rev['status'], ['obsolete', 'rejected', 'superseded'], true)) {
        throw new DomainException('revision ปิดแล้ว — เพิ่มหลักสูตรไม่ได้', 409);
    }
    $code = trim((string)($in['course_code'] ?? ''));
    $title = trim((string)($in['title'] ?? ''));
    if ($code === '' || $title === '') throw new DomainException('ต้องระบุรหัสและชื่อหลักสูตร');
    $cfg = doc_config($pdo);
    $pass = isset($in['pass_score']) ? (int)$in['pass_score'] : $cfg['training_pass_score'];
    if ($pass < 0 || $pass > 100) throw new DomainException('คะแนนผ่านต้องอยู่ระหว่าง 0-100');
    $pdo->prepare('INSERT INTO document_training (document_id, revision_id, course_code, title, description, pass_score, due_days, validity_days, is_mandatory, created_by)
                   VALUES (?,?,?,?,?,?,?,?,?,?)
                   ON DUPLICATE KEY UPDATE title = VALUES(title), description = VALUES(description),
                     pass_score = VALUES(pass_score), due_days = VALUES(due_days), validity_days = VALUES(validity_days),
                     is_mandatory = VALUES(is_mandatory), updated_at = NOW()')
        ->execute([
            $documentId, $revId, $code, substr($title, 0, 255), substr((string)($in['description'] ?? ''), 0, 4000) ?: null,
            $pass, max(1, (int)($in['due_days'] ?? 30)), (int)($in['validity_days'] ?? 0) ?: $cfg['training_validity'],
            array_key_exists('is_mandatory', $in) ? (!empty($in['is_mandatory']) ? 1 : 0) : 1, $uid,
        ]);
    $sel = $pdo->prepare('SELECT id FROM document_training WHERE document_id = ? AND course_code = ?');
    $sel->execute([$documentId, $code]);
    $id = (int)$sel->fetchColumn();
    if ($id <= 0) throw new DomainException('บันทึกหลักสูตรไม่สำเร็จ', 409);
    $pdo->prepare('UPDATE controlled_documents SET requires_training = 1 WHERE id = ?')->execute([$documentId]);
    doc_activity($pdo, $documentId, $revId, 'training_added', 'กำหนดหลักสูตร ' . $code . ' — ' . $title, null, null, $uid);
    audit_log($pdo, 'document.training.add', 'document_training', $id, 'กำหนดหลักสูตร ' . $code . ' ให้ revision ' . $rev['revision_no'], null, $in, 'info');
    return ['id' => $id, 'course_code' => $code, 'pass_score' => $pass];
}

/** บันทึกผลการฝึกอบรม — ต้องมี action จริงจากผู้ใช้ (ไม่มีการ auto-pass) */
function doc_training_record(PDO $pdo, int $trainingId, int $userId, array $in, int $actorUid): array {
    $t = doc_training_get($pdo, $trainingId);
    $status = trim((string)($in['status'] ?? ''));
    if (!in_array($status, ['in_progress', 'passed', 'failed', 'not_required'], true)) {
        throw new DomainException('สถานะการอบรมไม่ถูกต้อง (ต้องเป็น in_progress / passed / failed / not_required)');
    }
    $score = isset($in['score']) && $in['score'] !== '' ? (int)$in['score'] : null;
    if ($score !== null && ($score < 0 || $score > 100)) throw new DomainException('คะแนนต้องอยู่ระหว่าง 0-100');
    if ($status === 'passed') {
        if ($score === null) throw new DomainException('ต้องบันทึกคะแนนเมื่อสถานะ = passed');
        $need = (int)($t['pass_score'] ?? 80);
        if ($score < $need) throw new DomainException('คะแนนต้ำกว่าเกณฑ์ผ่าน (' . $need . ') — บันทึกเป็น failed แทน', 409);
    }
    $rev = doc_rev_get($pdo, (int)$t['revision_id']);
    $doc = doc_get($pdo, (int)$t['document_id']);
    $validityDays = (int)($t['validity_days'] ?? 365);
    $expires = ($status === 'passed' && $validityDays > 0) ? date('Y-m-d', strtotime('+' . $validityDays . ' days')) : null;

    $pdo->prepare('INSERT INTO document_training_results (training_id, user_id, status, score, attempts, completed_at, expires_at, recorded_by, notes)
                   VALUES (?,?,?,?,1,?,?,?,?)
                   ON DUPLICATE KEY UPDATE status = VALUES(status), score = VALUES(score),
                     attempts = attempts + 1, completed_at = VALUES(completed_at), expires_at = VALUES(expires_at),
                     recorded_by = VALUES(recorded_by), notes = VALUES(notes), updated_at = NOW()')
        ->execute([
            $trainingId, $userId, $status, $score,
            $status === 'passed' ? date('Y-m-d H:i:s') : null,
            $expires, $actorUid, substr((string)($in['notes'] ?? ''), 0, 500) ?: null,
        ]);
    $sel = $pdo->prepare('SELECT id, attempts FROM document_training_results WHERE training_id = ? AND user_id = ?');
    $sel->execute([$trainingId, $userId]);
    $res = $sel->fetch(PDO::FETCH_ASSOC);
    $id = (int)($res['id'] ?? 0);
    if ($id <= 0) throw new DomainException('บันทึกผลการฝึกอบรมไม่สำเร็จ', 409);

    // ผ่านการอบรม = รับทราบได้ด้วยวิธี training (บันทึกจริงเท่านั้น)
    if ($status === 'passed' && $rev['status'] === 'effective' && (int)$doc['current_effective_revision_id'] === (int)$t['revision_id']) {
        $ch = $pdo->prepare('SELECT id FROM document_acknowledgements WHERE revision_id = ? AND user_id = ?');
        $ch->execute([(int)$t['revision_id'], $userId]);
        $ackId = $ch->fetchColumn();
        $now = date('Y-m-d H:i:s');
        if ($ackId) {
            $pdo->prepare('UPDATE document_acknowledgements SET status = \'acknowledged\', method = \'training\', acknowledged_at = ?, updated_at = NOW() WHERE id = ?')
                ->execute([$now, (int)$ackId]);
        } else {
            $pdo->prepare('INSERT INTO document_acknowledgements (document_id, revision_id, user_id, status, method, based_on_revision_id, acknowledged_at, assigned_by)
                           VALUES (?,?,?,\'acknowledged\',\'training\',?,?,?)')
                ->execute([(int)$t['document_id'], (int)$t['revision_id'], $userId, (int)$t['revision_id'], $now, $actorUid]);
        }
    }

    doc_activity($pdo, (int)$t['document_id'], (int)$t['revision_id'], 'training_recorded',
        'บันทึกผลอบรม ' . $t['course_code'] . ' ของ user#' . $userId . ' = ' . $status . ($score !== null ? ' (' . $score . ')' : ''), null, $status, $actorUid);
    audit_log($pdo, 'document.training.record', 'document_training_result', $id,
        'บันทึกผลอบรม ' . $t['course_code'] . ' ของ ' . $doc['doc_no'] . ' = ' . $status, null,
        ['user_id' => $userId, 'status' => $status, 'score' => $score, 'actor' => $actorUid], 'info');
    return ['id' => $id, 'status' => $status, 'score' => $score, 'expires_at' => $expires, 'attempts' => (int)($res['attempts'] ?? 1)];
}

function doc_training_get(PDO $pdo, int $id): array {
    $st = $pdo->prepare('SELECT * FROM document_training WHERE id = ?');
    $st->execute([$id]);
    $row = $st->fetch(PDO::FETCH_ASSOC);
    if (!$row) throw new DomainException('ไม่พบหลักสูตร', 404);
    return $row;
}

function doc_training_list(PDO $pdo, int $documentId): array {
    $st = $pdo->prepare('SELECT t.*,
            (SELECT COUNT(*) FROM document_training_results r WHERE r.training_id = t.id) AS result_count,
            (SELECT COUNT(*) FROM document_training_results r WHERE r.training_id = t.id AND r.status = \'passed\') AS passed_count,
            (SELECT COUNT(*) FROM document_training_results r WHERE r.training_id = t.id AND r.status <> \'passed\') AS not_passed_count
            FROM document_training t WHERE t.document_id = ? ORDER BY t.id');
    $st->execute([$documentId]);
    return $st->fetchAll(PDO::FETCH_ASSOC);
}

function doc_training_results(PDO $pdo, int $trainingId): array {
    $st = $pdo->prepare('SELECT r.*, u.full_name AS user_name, u.role_id FROM document_training_results r
                         LEFT JOIN users u ON u.id = r.user_id WHERE r.training_id = ? ORDER BY r.user_id');
    $st->execute([$trainingId]);
    return $st->fetchAll(PDO::FETCH_ASSOC);
}

function doc_training_progress(PDO $pdo, int $documentId): array {
    $st = $pdo->prepare('SELECT t.id, t.course_code, t.title, t.pass_score, t.due_days, t.is_mandatory,
            (SELECT COUNT(*) FROM document_training_results r WHERE r.training_id = t.id) AS assigned_count,
            (SELECT COUNT(*) FROM document_training_results r WHERE r.training_id = t.id AND r.status = \'passed\') AS passed_count,
            (SELECT COUNT(*) FROM document_training_results r WHERE r.training_id = t.id AND r.status = \'failed\') AS failed_count
            FROM document_training t WHERE t.document_id = ? ORDER BY t.id');
    $st->execute([$documentId]);
    $rows = $st->fetchAll(PDO::FETCH_ASSOC);
    $tot = ['courses' => count($rows), 'assigned' => 0, 'passed' => 0, 'failed' => 0];
    foreach ($rows as $r) {
        $tot['assigned'] += (int)$r['assigned_count'];
        $tot['passed'] += (int)$r['passed_count'];
        $tot['failed'] += (int)$r['failed_count'];
    }
    $tot['percent'] = $tot['assigned'] > 0 ? round(($tot['passed'] / $tot['assigned']) * 100, 1) : null;
    return ['summary' => $tot, 'courses' => $rows];
}

/* ───────────────────────── 7. TRACEABILITY LINKS (ไม่แก้ข้อมูลหลัก) ───────────────────────── */

function doc_link_add(PDO $pdo, int $documentId, ?int $revId, array $in, int $uid): array {
    doc_get($pdo, $documentId);
    if ($revId !== null && $revId > 0) {
        $r = doc_rev_get($pdo, $revId);
        if ((int)$r['document_id'] !== $documentId) throw new DomainException('revision ไม่ตรงกับเอกสาร', 409);
    }
    $type = trim((string)($in['entity_type'] ?? ''));
    $labels = doc_entity_labels();
    if (!array_key_exists($type, $labels)) throw new DomainException('ประเภทสิ่งที่อ้างอิงไม่ถูกต้อง');
    $entityId = (int)($in['entity_id'] ?? 0);
    if ($entityId <= 0) throw new DomainException('ต้องระบุ entity_id');
    doc_assert_entity_exists($pdo, $type, $entityId);
    $linkType = trim((string)($in['link_type'] ?? 'reference'));
    if (!array_key_exists($linkType, doc_link_types())) throw new DomainException('ประเภทความสัมพันธ์ไม่ถูกต้อง');
    $revRef = ($revId && $revId > 0) ? $revId : null;
    $pdo->prepare('INSERT INTO document_links (document_id, revision_id, entity_type, entity_id, link_type, note, created_by)
                   VALUES (?,?,?,?,?,?,?)
                   ON DUPLICATE KEY UPDATE note = VALUES(note), created_by = VALUES(created_by)')
        ->execute([$documentId, $revRef, $type, $entityId, $linkType, substr((string)($in['note'] ?? ''), 0, 500) ?: null, $uid]);
    // ON DUPLICATE KEY UPDATE ไม่คืน id ใหม่ -> อ่านกลับจาก business key เสมอ
    $sel = $pdo->prepare('SELECT id FROM document_links
                          WHERE document_id = ? AND COALESCE(revision_id, 0) = COALESCE(?, 0)
                            AND entity_type = ? AND entity_id = ? AND link_type = ?');
    $sel->execute([$documentId, $revRef, $type, $entityId, $linkType]);
    $id = (int)$sel->fetchColumn();
    if ($id <= 0) throw new DomainException('บันทึกลิงก์ไม่สำเร็จ', 409);
    doc_activity($pdo, $documentId, $revRef, 'link_added', 'ผูกลิงก์ ' . $labels[$type] . ' #' . $entityId . ' (' . $linkType . ')', null, null, $uid);
    audit_log($pdo, 'document.link.add', 'document_link', $id,
        'ผูกลิงก์เอกสารกับ ' . $type . '#' . $entityId, null, ['document_id' => $documentId, 'revision_id' => $revRef, 'link_type' => $linkType], 'info');
    return ['id' => $id, 'entity_type' => $type, 'entity_id' => $entityId, 'link_type' => $linkType];
}

function doc_link_remove(PDO $pdo, int $linkId, int $uid): array {
    $st = $pdo->prepare('SELECT * FROM document_links WHERE id = ?');
    $st->execute([$linkId]);
    $row = $st->fetch(PDO::FETCH_ASSOC);
    if (!$row) throw new DomainException('ไม่พบลิงก์', 404);
    $pdo->prepare('DELETE FROM document_links WHERE id = ?')->execute([$linkId]);
    doc_activity($pdo, (int)$row['document_id'], $row['revision_id'] !== null ? (int)$row['revision_id'] : null, 'link_removed',
        'ลบลิงก์ ' . $row['entity_type'] . ' #' . $row['entity_id'], null, null, $uid);
    audit_log($pdo, 'document.link.remove', 'document_link', $linkId, 'ลบลิงก์ ' . $row['entity_type'] . '#' . $row['entity_id'], $row, null, 'warning');
    return ['id' => $linkId, 'removed' => true];
}

/** ยืนยันว่า entity เป้าหมายมีอยู่จริง — ป้องกันลิงก์ข้อมูลไม่มี (orphan link) */
function doc_assert_entity_exists(PDO $pdo, string $type, int $id): void {
    $map = [
        'asset' => 'asset_registry', 'pm' => 'pm_am', 'work_order' => 'repair', 'rca' => 'rca',
        'bom' => 'machine_bom', 'spare_part' => 'spare_parts', 'failure_event' => 'failure_events',
        'manual' => 'manuals', 'engineering_change' => 'engineering_changes',
        'document' => 'controlled_documents', 'revision' => 'document_revisions', 'department' => 'departments',
    ];
    $table = $map[$type] ?? null;
    if ($table === null) return;
    try {
        $st = $pdo->prepare("SELECT id FROM `$table` WHERE id = ? LIMIT 1");
        $st->execute([$id]);
        if (!$st->fetchColumn()) throw new DomainException('ไม่พบ' . (doc_entity_labels()[$type] ?? $type) . ' #' . $id, 404);
    } catch (PDOException $e) {
        throw new DomainException('ไม่สามารถตรวจสอบ' . ($type) . ' ได้ (ตารางไม่พร้อมใช้งาน)', 409);
    }
}

function doc_links_list(PDO $pdo, ?int $documentId = null, ?string $entityType = null, ?int $entityId = null): array {
    $where = ['1=1'];
    $val = [];
    if ($documentId !== null) { $where[] = 'document_id = ?'; $val[] = $documentId; }
    if ($entityType !== null && $entityId !== null) { $where[] = 'entity_type = ? AND entity_id = ?'; $val[] = $entityType; $val[] = $entityId; }
    $st = $pdo->prepare('SELECT * FROM document_links WHERE ' . implode(' AND ', $where) . ' ORDER BY id');
    $st->execute($val);
    return $st->fetchAll(PDO::FETCH_ASSOC);
}

/* ───────────────────────── 8. QUICK-FIND / QU (ใช้ scan.php ฝั่ง server) ───────────────────────── */

function doc_qr_token(PDO $pdo, int $documentId, bool $create = true): string {
    $st = $pdo->prepare('SELECT qr_token FROM controlled_documents WHERE id = ?');
    $st->execute([$documentId]);
    $token = (string)($st->fetchColumn() ?: '');
    if ($token !== '' || !$create) return $token;
    for ($i = 0; $i < 5; $i++) {
        $cand = strtoupper(bin2hex(random_bytes(8)));
        try {
            $up = $pdo->prepare('UPDATE controlled_documents SET qr_token = ? WHERE id = ? AND (qr_token IS NULL OR qr_token = \'\')');
            $up->execute([$cand, $documentId]);
            if ($up->rowCount() > 0) return $cand;
            $st->execute([$documentId]);
            $token = (string)($st->fetchColumn() ?: '');
            if ($token !== '') return $token;
        } catch (Throwable $e) {
            // ชน unique — ลองใหม่
        }
    }
    return '';
}

/** สร้าง/อ่าน payload สำหรับพิมพ์ QR — เป็น write จริง ต้องเรียกผ่าน POST เท่านั้น (doc_detail จะไม่สร้างให้) */
function doc_qr_payload(PDO $pdo, int $documentId): string {
    $cfg = doc_config($pdo);
    $token = doc_qr_token($pdo, $documentId, true);
    if ($token === '') throw new DomainException('สร้าง QR token ไม่สำเร็จ', 409);
    return $cfg['qr_prefix'] . $token;
}

/* ───────────────────────── 9. QUERY / DASHBOARD / REPORT ───────────────────────── */

function doc_list(PDO $pdo, array $f = []): array {
    $where = ['1=1'];
    $val = [];
    if (!empty($f['status'])) { $where[] = 'd.status = ?'; $val[] = (string)$f['status']; }
    if (!empty($f['doc_type'])) { $where[] = 'd.doc_type = ?'; $val[] = (string)$f['doc_type']; }
    if (!empty($f['department_id'])) { $where[] = 'd.department_id = ?'; $val[] = (int)$f['department_id']; }
    if (!empty($f['owner_id'])) { $where[] = 'd.owner_id = ?'; $val[] = (int)$f['owner_id']; }
    if (!empty($f['asset_id'])) { $where[] = 'd.asset_id = ?'; $val[] = (int)$f['asset_id']; }
    if (!empty($f['confidentiality'])) { $where[] = 'd.confidentiality = ?'; $val[] = (string)$f['confidentiality']; }
    if (!empty($f['search'])) {
        $where[] = '(d.doc_no LIKE ? OR d.title LIKE ? OR d.description LIKE ?)';
        $s = '%' . (string)$f['search'] . '%';
        array_push($val, $s, $s, $s);
    }
    if (!empty($f['effective_only'])) { $where[] = 'd.current_effective_revision_id IS NOT NULL'; }
    if (!empty($f['review_overdue'])) { $where[] = 'd.next_review_date IS NOT NULL AND d.next_review_date < CURDATE() AND d.status <> \'obsolete\''; }
    $limit = max(1, min(500, (int)($f['limit'] ?? 100)));
    $offset = max(0, (int)($f['offset'] ?? 0));
    $st = $pdo->prepare('SELECT d.*, r.revision_no AS effective_revision_no, r.effective_date AS effective_date,
            u.full_name AS owner_name, a.code AS asset_code, a.name AS asset_name, dep.name AS department_name,
            (SELECT COUNT(*) FROM document_revisions x WHERE x.document_id = d.id) AS revision_count
            FROM controlled_documents d
            LEFT JOIN document_revisions r ON r.id = d.current_effective_revision_id
            LEFT JOIN users u ON u.id = d.owner_id
            LEFT JOIN asset_registry a ON a.id = d.asset_id
            LEFT JOIN departments dep ON dep.id = d.department_id
            WHERE ' . implode(' AND ', $where) . '
            ORDER BY (d.status = \'active\') DESC, d.updated_at DESC, d.id DESC LIMIT ' . $limit . ' OFFSET ' . $offset);
    $st->execute($val);
    return $st->fetchAll(PDO::FETCH_ASSOC);
}

function doc_revisions(PDO $pdo, int $documentId): array {
    $st = $pdo->prepare('SELECT r.*, cu.full_name AS created_name, au.full_name AS approved_name, eu.full_name AS effective_name,
            (SELECT COUNT(*) FROM document_approvals ap WHERE ap.revision_id = r.id) AS approval_total,
            (SELECT COUNT(*) FROM document_approvals ap WHERE ap.revision_id = r.id AND ap.decision = \'approved\') AS approval_done,
            (SELECT COUNT(*) FROM document_impacts i WHERE i.revision_id = r.id) AS impact_count,
            (SELECT COUNT(*) FROM document_impacts i WHERE i.revision_id = r.id AND i.status = \'open\') AS impact_open,
            (SELECT COUNT(*) FROM document_acknowledgements ak WHERE ak.revision_id = r.id) AS ack_total,
            (SELECT COUNT(*) FROM document_acknowledgements ak WHERE ak.revision_id = r.id AND ak.status = \'acknowledged\') AS ack_done
            FROM document_revisions r
            LEFT JOIN users cu ON cu.id = r.created_by
            LEFT JOIN users au ON au.id = r.approved_by
            LEFT JOIN users eu ON eu.id = r.effective_by
            WHERE r.document_id = ? ORDER BY r.revision_major DESC, r.revision_minor DESC, r.id DESC');
    $st->execute([$documentId]);
    return $st->fetchAll(PDO::FETCH_ASSOC);
}

function doc_approvals(PDO $pdo, int $revId): array {
    $st = $pdo->prepare('SELECT ap.*, u.full_name AS approver_name FROM document_approvals ap
                         LEFT JOIN users u ON u.id = ap.decided_by
                         WHERE ap.revision_id = ? ORDER BY ap.step');
    $st->execute([$revId]);
    return $st->fetchAll(PDO::FETCH_ASSOC);
}

function doc_detail(PDO $pdo, int $id): ?array {
    $st = $pdo->prepare('SELECT d.*, r.revision_no AS effective_revision_no, r.effective_date, r.file_path AS effective_file_path,
            r.file_name AS effective_file_name, r.content_hash AS effective_hash, r.change_summary AS effective_change_summary,
            u.full_name AS owner_name, a.code AS asset_code, a.name AS asset_name, dep.name AS department_name
            FROM controlled_documents d
            LEFT JOIN document_revisions r ON r.id = d.current_effective_revision_id
            LEFT JOIN users u ON u.id = d.owner_id
            LEFT JOIN asset_registry a ON a.id = d.asset_id
            LEFT JOIN departments dep ON dep.id = d.department_id
            WHERE d.id = ?');
    $st->execute([$id]);
    $doc = $st->fetch(PDO::FETCH_ASSOC);
    if (!$doc) return null;
    $doc['revisions'] = doc_revisions($pdo, $id);
    $doc['links'] = doc_links_list($pdo, $id);
    $doc['training'] = doc_training_list($pdo, $id);
    $doc['ack_progress'] = doc_ack_progress($pdo, $id);
    $imp = [];
    foreach ($doc['revisions'] as $rv) {
        $imp[(int)$rv['id']] = doc_impact_list($pdo, (int)$rv['id']);
    }
    $doc['impacts_by_revision'] = $imp;
    $effId = (int)($doc['current_effective_revision_id'] ?? 0);
    $doc['approvals'] = $effId > 0 ? doc_approvals($pdo, $effId) : [];
    // อ่านอย่างเดียว: แสดง payload เฉพาะเมื่อมี token อยู่แล้ว (สร้าง token ผ่าน POST เท่านั้น)
    $token = doc_qr_token($pdo, $id, false);
    $doc['qr_token'] = $token;
    $doc['qr_payload'] = $token !== '' ? doc_config($pdo)['qr_prefix'] . $token : null;
    $doc['activity'] = doc_activity_timeline($pdo, $id, null, 60);
    return $doc;
}

function doc_activity_timeline(PDO $pdo, ?int $documentId = null, ?int $revId = null, int $limit = 100): array {
    $where = ['1=1'];
    $val = [];
    if ($documentId !== null) { $where[] = 'a.document_id = ?'; $val[] = $documentId; }
    if ($revId !== null) { $where[] = 'a.revision_id = ?'; $val[] = $revId; }
    $st = $pdo->prepare('SELECT a.*, u.full_name AS actor_name FROM document_activity a
                         LEFT JOIN users u ON u.id = a.performed_by
                         WHERE ' . implode(' AND ', $where) . '
                         ORDER BY a.id DESC LIMIT ' . max(1, min(500, $limit)));
    $st->execute($val);
    return $st->fetchAll(PDO::FETCH_ASSOC);
}

/** เอกสารควบคุมที่มีผลบังคับใช้สำหรับเครื่องจักร — ใช้เป็น reference ในหน้า asset/PM/WO */
function doc_effective_for_asset(PDO $pdo, int $assetId, ?int $departmentId = null): array {
    $st = $pdo->prepare('SELECT DISTINCT d.id, d.doc_no, d.title, d.doc_type, d.requires_acknowledgement, d.requires_training,
            r.id AS revision_id, r.revision_no, r.effective_date, r.file_path, r.file_name, l.link_type
            FROM controlled_documents d
            JOIN document_revisions r ON r.id = d.current_effective_revision_id
            LEFT JOIN document_links l ON l.document_id = d.id AND l.entity_type = \'asset\' AND l.entity_id = ?
            WHERE d.status = \'active\'
              AND (d.asset_id = ? OR l.entity_id IS NOT NULL
                   OR (? IS NOT NULL AND d.department_id = ?))
            ORDER BY d.doc_type, d.doc_no');
    $st->execute([$assetId, $assetId, $departmentId, $departmentId]);
    return $st->fetchAll(PDO::FETCH_ASSOC);
}

function doc_dashboard(PDO $pdo): array {
    $q = function (string $sql, array $v = []) use ($pdo) { $s = $pdo->prepare($sql); $s->execute($v); return $s->fetchAll(PDO::FETCH_ASSOC); };
    $one = function (string $sql, array $v = []) use ($pdo) { $s = $pdo->prepare($sql); $s->execute($v); return (int)$s->fetchColumn(); };

    $byStatus = $q('SELECT status, COUNT(*) AS n FROM controlled_documents GROUP BY status');
    $byType = $q('SELECT doc_type, COUNT(*) AS n FROM controlled_documents GROUP BY doc_type ORDER BY n DESC');
    $byRevStatus = $q('SELECT status, COUNT(*) AS n FROM document_revisions GROUP BY status');

    $pendingApproval = $q('SELECT r.id, r.revision_no, r.status, d.id AS document_id, d.doc_no, d.title, ap.step, ap.step_key, ap.due_at
                            FROM document_approvals ap
                            JOIN document_revisions r ON r.id = ap.revision_id
                            JOIN controlled_documents d ON d.id = r.document_id
                            WHERE ap.decision = \'pending\' AND r.status IN (\'under_review\',\'pending_approval\')
                            ORDER BY ap.due_at IS NULL, ap.due_at ASC LIMIT 20');
    $myPending = [];
    if (!empty($_SESSION['role_id'])) {
        $roleId = (int)$_SESSION['role_id'];
        $st = $pdo->prepare('SELECT r.id AS revision_id, r.revision_no, d.id AS document_id, d.doc_no, d.title, ap.step, ap.step_key, ap.due_at
                            FROM document_approvals ap
                            JOIN document_revisions r ON r.id = ap.revision_id
                            JOIN controlled_documents d ON d.id = r.document_id
                            WHERE ap.decision = \'pending\' AND r.status IN (\'under_review\',\'pending_approval\') AND ap.approver_role_id = ?
                            ORDER BY ap.due_at IS NULL, ap.due_at ASC LIMIT 20');
        $st->execute([$roleId]);
        $myPending = $st->fetchAll(PDO::FETCH_ASSOC);
    }

    $ack = $q('SELECT
            COUNT(*) AS total,
            SUM(status = \'acknowledged\') AS acked,
            SUM(status = \'pending\') AS pending,
            SUM(status = \'pending\' AND due_at IS NOT NULL AND due_at < NOW()) AS overdue,
            SUM(status = \'exception\') AS exception
            FROM document_acknowledgements');
    $ackRow = $ack[0] ?? [];

    $myAcks = [];
    if (!empty($_SESSION['user_id'])) {
        $st = $pdo->prepare('SELECT a.id, a.document_id, a.revision_id, a.due_at, d.doc_no, d.title, r.revision_no,
                                    (a.due_at IS NOT NULL AND a.due_at < NOW()) AS overdue
                             FROM document_acknowledgements a
                             JOIN controlled_documents d ON d.id = a.document_id
                             JOIN document_revisions r ON r.id = a.revision_id
                             WHERE a.user_id = ? AND a.status = \'pending\' AND r.status = \'effective\'
                             ORDER BY a.due_at IS NULL, a.due_at ASC LIMIT 20');
        $st->execute([(int)$_SESSION['user_id']]);
        $myAcks = $st->fetchAll(PDO::FETCH_ASSOC);
    }

    $reviewSoon = $q('SELECT d.id, d.doc_no, d.title, d.next_review_date,
                             DATEDIFF(d.next_review_date, CURDATE()) AS days_left
                      FROM controlled_documents d
                      WHERE d.next_review_date IS NOT NULL AND d.status <> \'obsolete\'
                        AND d.next_review_date <= DATE_ADD(CURDATE(), INTERVAL 60 DAY)
                      ORDER BY d.next_review_date ASC LIMIT 20');

    $trainingDue = $q('SELECT t.id, t.course_code, t.title, d.id AS document_id, d.doc_no,
                              SUM(r.status = \'failed\') AS failed_count,
                              SUM(r.status = \'pending\') AS pending_count,
                              SUM(r.expires_at IS NOT NULL AND r.expires_at < DATE_ADD(CURDATE(), INTERVAL 30 DAY)) AS expiring_count
                       FROM document_training t
                       JOIN controlled_documents d ON d.id = t.document_id
                       LEFT JOIN document_training_results r ON r.training_id = t.id
                       WHERE t.is_mandatory = 1
                       GROUP BY t.id, t.course_code, t.title, d.id, d.doc_no
                       HAVING failed_count > 0 OR pending_count > 0 OR expiring_count > 0
                       ORDER BY failed_count DESC LIMIT 20');

    $st = $pdo->prepare('SELECT severity, COUNT(*) AS n FROM document_impacts WHERE status = \'open\' GROUP BY severity');
    $st->execute();
    $impactOpen = $st->fetchAll(PDO::FETCH_ASSOC);

    return [
        'totals' => [
            'documents'        => $one('SELECT COUNT(*) FROM controlled_documents'),
            'active'           => $one('SELECT COUNT(*) FROM controlled_documents WHERE status = \'active\''),
            'with_effective'   => $one('SELECT COUNT(*) FROM controlled_documents WHERE current_effective_revision_id IS NOT NULL'),
            'no_effective'     => $one('SELECT COUNT(*) FROM controlled_documents WHERE current_effective_revision_id IS NULL AND status <> \'obsolete\''),
            'obsolete'         => $one('SELECT COUNT(*) FROM controlled_documents WHERE status = \'obsolete\''),
            'revisions'        => $one('SELECT COUNT(*) FROM document_revisions'),
            'pending_approval' => $one('SELECT COUNT(*) FROM document_approvals WHERE decision = \'pending\''),
            'open_impacts'     => $one('SELECT COUNT(*) FROM document_impacts WHERE status = \'open\''),
            'review_overdue'   => $one('SELECT COUNT(*) FROM controlled_documents WHERE next_review_date IS NOT NULL AND next_review_date < CURDATE() AND status <> \'obsolete\''),
            'ack_pending'      => (int)($ackRow['pending'] ?? 0),
            'ack_overdue'      => (int)($ackRow['overdue'] ?? 0),
            'ack_exception'    => (int)($ackRow['exception'] ?? 0),
            'training_courses' => $one('SELECT COUNT(*) FROM document_training'),
        ],
        'by_status' => $byStatus,
        'by_type' => $byType,
        'by_revision_status' => $byRevStatus,
        'pending_approvals' => $pendingApproval,
        'my_pending_approvals' => $myPending,
        'my_pending_acks' => $myAcks,
        'review_soon' => $reviewSoon,
        'training_due' => $trainingDue,
        'open_impacts_by_severity' => $impactOpen,
        'generated_at' => date('Y-m-d H:i:s'),
    ];
}

function doc_options(PDO $pdo): array {
    $cfg = doc_config($pdo);
    $q = function (string $sql) use ($pdo) { return $pdo->query($sql)->fetchAll(PDO::FETCH_ASSOC); };
    return [
        'doc_types' => $cfg['doc_types'],
        'impact_areas' => $cfg['impact_areas'],
        'revision_statuses' => doc_rev_statuses(),
        'document_statuses' => doc_statuses(),
        'confidentiality' => doc_confidentiality(),
        'severities' => doc_severities(),
        'impact_statuses' => doc_impact_statuses(),
        'ack_methods' => $cfg['ack_methods'],
        'link_types' => doc_link_types(),
        'entity_labels' => doc_entity_labels(),
        'approval_chain' => $cfg['approval_chain'],
        'approval_roles' => $cfg['approval_roles'],
        'review_cycle' => $cfg['review_cycle'],
        'ack_due_days' => $cfg['ack_due_days'],
        'max_file_mb' => $cfg['max_file_mb'],
        'allowed_file_types' => $cfg['allowed_file_types'],
        'qr_prefix' => $cfg['qr_prefix'],
        'users' => $q('SELECT id, full_name, role_id, department_id FROM users WHERE is_active = 1 ORDER BY full_name'),
        'departments' => $q('SELECT id, name, code FROM departments ORDER BY name'),
        'assets' => $q('SELECT id, code, name FROM asset_registry ORDER BY code LIMIT 500'),
        'training_courses' => $q('SELECT id, course_code, title, pass_score, due_days FROM document_training ORDER BY id DESC LIMIT 200'),
    ];
}

function doc_data_quality(PDO $pdo, string $check = ''): array {
    $q = function (string $sql) use ($pdo) { return $pdo->query($sql)->fetchAll(PDO::FETCH_ASSOC); };
    $items = [
        'no_owner' => ['label' => 'เอกสารไม่มีผู้รับผิดชอบ', 'rows' => $q('SELECT id, doc_no, title FROM controlled_documents WHERE owner_id IS NULL')],
        'no_effective' => ['label' => 'เอกสารใช้งานอยู่แต่ไม่มี revision ที่มีผล', 'rows' => $q('SELECT id, doc_no, title FROM controlled_documents WHERE status = \'active\' AND current_effective_revision_id IS NULL')],
        'no_file' => ['label' => 'revision ที่มีผลแต่ไม่มีไฟล์', 'rows' => $q('SELECT r.id, r.revision_no, d.doc_no FROM document_revisions r JOIN controlled_documents d ON d.id = r.document_id WHERE r.status = \'effective\' AND (r.file_path IS NULL OR r.file_path = \'\')')],
        'review_overdue' => ['label' => 'เอกสารเกินกำหนดทบทวน', 'rows' => $q('SELECT id, doc_no, title, next_review_date FROM controlled_documents WHERE next_review_date IS NOT NULL AND next_review_date < CURDATE() AND status <> \'obsolete\'')],
        'ack_overdue' => ['label' => 'รับทราบเกินกำหนด', 'rows' => $q('SELECT a.id, d.doc_no, a.user_id, a.due_at FROM document_acknowledgements a JOIN controlled_documents d ON d.id = a.document_id WHERE a.status = \'pending\' AND a.due_at IS NOT NULL AND a.due_at < NOW()')],
        'ack_exception' => ['label' => 'มีผู้แจ้งไม่สามารถปฏิบัติตาม', 'rows' => $q('SELECT a.id, d.doc_no, a.user_id, a.exception_reason FROM document_acknowledgements a JOIN controlled_documents d ON d.id = a.document_id WHERE a.status = \'exception\'')],
        'orphan_link' => ['label' => 'ลิงก์ที่ชี้ไปยัง entity ที่ไม่มีอยู่', 'rows' => $q('SELECT l.id, l.entity_type, l.entity_id FROM document_links l WHERE (l.entity_type = \'asset\' AND NOT EXISTS (SELECT 1 FROM asset_registry a WHERE a.id = l.entity_id)) OR (l.entity_type = \'work_order\' AND NOT EXISTS (SELECT 1 FROM repair r WHERE r.id = l.entity_id)) OR (l.entity_type = \'spare_part\' AND NOT EXISTS (SELECT 1 FROM spare_parts s WHERE s.id = l.entity_id))')],
        'training_no_result' => ['label' => 'หลักสูตรที่ยังไม่มีผลบันทึกเลย', 'rows' => $q('SELECT t.id, t.course_code, t.title FROM document_training t WHERE NOT EXISTS (SELECT 1 FROM document_training_results r WHERE r.training_id = t.id)')],
    ];
    if ($check !== '') {
        return $items[$check] ?? ['label' => 'ไม่พบ check ที่ระบุ', 'rows' => []];
    }
    $out = [];
    foreach ($items as $k => $v) {
        $out[$k] = ['label' => $v['label'], 'count' => count($v['rows'])];
    }
    return $out;
}

function doc_reports(PDO $pdo, string $report = 'summary', string $from = '', string $to = ''): array {
    if ($from === '' || $to === '') {
        $to = date('Y-m-d');
        $from = date('Y-m-d', strtotime('-180 days'));
    }
    switch ($report) {
        case 'revision_history':
            $st = $pdo->prepare('SELECT d.doc_no, d.title, d.doc_type, r.revision_no, r.status, r.submitted_at, r.approved_at,
                    r.effective_at, r.superseded_at, r.effective_date, u.full_name AS approved_name
                    FROM document_revisions r JOIN controlled_documents d ON d.id = r.document_id
                    LEFT JOIN users u ON u.id = r.approved_by
                    WHERE (r.effective_at IS NOT NULL AND DATE(r.effective_at) BETWEEN ? AND ?)
                       OR (r.submitted_at IS NOT NULL AND DATE(r.submitted_at) BETWEEN ? AND ?)
                    ORDER BY COALESCE(r.effective_at, r.submitted_at) DESC LIMIT 500');
            $st->execute([$from, $to, $from, $to]);
            return $st->fetchAll(PDO::FETCH_ASSOC);

        case 'ack_status':
            $st = $pdo->prepare('SELECT d.doc_no, d.title, r.revision_no,
                    COUNT(*) AS total,
                    SUM(a.status = \'acknowledged\') AS acked,
                    SUM(a.status = \'pending\') AS pending,
                    SUM(a.status = \'pending\' AND a.due_at IS NOT NULL AND a.due_at < NOW()) AS overdue,
                    SUM(a.status = \'exception\') AS exception
                    FROM document_acknowledgements a
                    JOIN controlled_documents d ON d.id = a.document_id
                    JOIN document_revisions r ON r.id = a.revision_id
                    GROUP BY a.revision_id, d.doc_no, d.title, r.revision_no
                    ORDER BY overdue DESC, pending DESC LIMIT 500');
            $st->execute();
            return $st->fetchAll(PDO::FETCH_ASSOC);

        case 'training_status':
            $st = $pdo->prepare('SELECT t.course_code, t.title, t.pass_score, d.doc_no, d.title AS doc_title,
                    COUNT(r.id) AS assigned_count,
                    SUM(r.status = \'passed\') AS passed_count,
                    SUM(r.status = \'failed\') AS failed_count,
                    SUM(r.status IN (\'pending\',\'in_progress\')) AS pending_count,
                    SUM(r.expires_at IS NOT NULL AND r.expires_at < CURDATE()) AS expired_count
                    FROM document_training t
                    JOIN controlled_documents d ON d.id = t.document_id
                    LEFT JOIN document_training_results r ON r.training_id = t.id
                    GROUP BY t.id, t.course_code, t.title, t.pass_score, d.doc_no, d.title
                    ORDER BY failed_count DESC, expired_count DESC LIMIT 500');
            $st->execute();
            return $st->fetchAll(PDO::FETCH_ASSOC);

        case 'impact_summary':
            $st = $pdo->prepare('SELECT i.impact_area, i.severity, i.status, COUNT(*) AS n,
                    SUM(i.status = \'open\') AS open_n
                    FROM document_impacts i GROUP BY i.impact_area, i.severity, i.status
                    ORDER BY FIELD(i.severity,\'critical\',\'high\',\'medium\',\'low\'), i.impact_area');
            $st->execute();
            return $st->fetchAll(PDO::FETCH_ASSOC);

        case 'review_schedule':
            $st = $pdo->prepare('SELECT d.doc_no, d.title, d.doc_type, d.status, d.next_review_date,
                    DATEDIFF(d.next_review_date, CURDATE()) AS days_left, u.full_name AS owner_name
                    FROM controlled_documents d LEFT JOIN users u ON u.id = d.owner_id
                    WHERE d.status <> \'obsolete\' ORDER BY d.next_review_date IS NULL, d.next_review_date ASC LIMIT 500');
            $st->execute();
            return $st->fetchAll(PDO::FETCH_ASSOC);

        case 'summary':
        default:
            $st = $pdo->prepare('SELECT d.doc_type, d.status, COUNT(*) AS documents,
                    SUM(d.current_effective_revision_id IS NOT NULL) AS with_effective
                    FROM controlled_documents d
                    WHERE d.created_at IS NULL OR DATE(d.created_at) BETWEEN ? AND ?
                    GROUP BY d.doc_type, d.status ORDER BY d.doc_type, d.status');
            $st->execute([$from, $to]);
            return $st->fetchAll(PDO::FETCH_ASSOC);
    }
}
