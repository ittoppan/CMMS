<?php
/* ───────────────────────── 1. CONFIG / สถานะ / helper ───────────────────────── */

function doc_config(PDO $pdo): array {
    $get = function (string $k, string $d) use ($pdo): string {
        static $cache = [];
        if (array_key_exists($k, $cache)) return $cache[$k];
        $st = $pdo->prepare('SELECT setting_value FROM settings WHERE setting_key = ?');
        $st->execute([$k]);
        $v = $st->fetchColumn();
        $cache[$k] = ($v === null || $v === false || $v === '') ? $d : (string)$v;
        return $cache[$k];
    };
    $json = function (string $v, array $d) { $x = json_decode($v, true); return is_array($x) ? $x : $d; };
    $bool = function (string $v): bool { return in_array(mb_strtolower(trim($v)), ['1', 'true', 'yes', 'on'], true); };
    return [
        'doc_types'            => $json($get('document_types', '[]'), []),
        'impact_areas'         => $json($get('impact_areas', '[]'), []),
        'revision_labels'      => $json($get('document_revision_status_labels', '{}'), []),
        'status_labels'        => $json($get('document_status_labels', '{}'), []),
        'confidentiality_labels' => $json($get('document_confidentiality_labels', '{}'), []),
        'approval_chain'       => $json($get('document_approval_chain', '[]'), []),
        'approval_roles'       => $json($get('document_approval_roles', '{}'), []),
        'effective_rules'      => $json($get('document_effective_date_rules', '{}'), []),
        'review_cycle'         => $json($get('document_review_cycle_days', '{}'), []),
        'review_due_days'      => max(1, (int)$get('document_review_due_days', '30')),
        'ack_methods'          => $json($get('document_ack_methods', '[]'), []),
        'ack_due_days'         => max(1, (int)$get('document_ack_default_due_days', '14')),
        'ack_reminder_days'    => $json($get('document_ack_overdue_reminder_days', '[3,7,14]'), [3, 7, 14]),
        'training_pass_score'  => max(0, min(100, (int)$get('document_training_pass_score', '80'))),
        'training_validity'    => max(1, (int)$get('document_training_default_validity_days', '365')),
        'ack_assign_roles'     => $json($get('document_ack_assign_roles', '[3,4]'), [3, 4]),
        'ack_assign_extra'     => $json($get('document_ack_assign_extra_users', '[]'), []),
        'max_file_mb'          => max(1, (int)$get('document_max_file_size_mb', '25')),
        'allowed_file_types'   => $json($get('document_allowed_file_types', '[]'), []),
        'qr_prefix'            => $get('document_qr_prefix', 'CMMS-D-'),
        'default_confidentiality' => $get('document_default_confidentiality', 'internal'),
        'require_impacts_closed' => $bool($get('document_effective_requires_impacts_closed', '1')),
        'require_training'     => $bool($get('document_effective_requires_training', '0')),
    ];
}

function doc_statuses(): array {
    return [
        'draft' => 'ร่าง', 'active' => 'ใช้งาน', 'superseded_partially' => 'บางส่วนถูกแทนที่',
        'obsolete' => 'เลิกใช้', 'archived' => 'เก็บถาวร',
    ];
}

function doc_rev_statuses(): array {
    return [
        'draft' => 'ร่าง', 'under_review' => 'อยู่ระหว่างตรวจทาน', 'pending_approval' => 'รออนุมัติ',
        'approved' => 'อนุมัติแล้ว (ยังไม่มีผล)', 'effective' => 'มีผลบังคับใช้',
        'superseded' => 'ถูกแทนที่', 'obsolete' => 'เลิกใช้', 'rejected' => 'ไม่ผ่าน',
    ];
}

function doc_impact_areas(): array {
    return [
        'safety' => 'ความปลอดภัย', 'quality' => 'คุณภาพ', 'production' => 'การผลิต',
        'maintenance' => 'การบำรุงรักษา', 'cost' => 'ต้นทุน', 'document' => 'เอกสาร/มาตรฐาน',
        'training' => 'การฝึกอบรม', 'spare_parts' => 'อะไหล่/เครื่องมือ',
        'layout' => 'ผังพื้นที่/ตำแหน่งเครื่อง', 'utilities' => 'ระบบสาธารณูปโภค',
        'other' => 'อื่น ๆ',
    ];
}

function doc_severities(): array {
    return ['low' => 'ต่ำ', 'medium' => 'กลาง', 'high' => 'สูง', 'critical' => 'วิกฤต'];
}

function doc_confidentiality(): array {
    return ['internal' => 'ภายใน', 'restricted' => 'จำกัดการเข้าถึง', 'confidential' => 'ลับมาก'];
}

function doc_impact_statuses(): array {
    return ['open' => 'ยังไม่ดำเนินการ', 'in_progress' => 'กำลังดำเนินการ', 'completed' => 'เสร็จแล้ว', 'not_applicable' => 'ไม่เกี่ยวข้อง'];
}

function doc_link_types(): array {
    return [
        'governs' => 'ควบคุม', 'supersedes' => 'แทนที่', 'implements' => 'ดำเนินการตาม',
        'affects' => 'มีผลต่อ', 'evidenced_by' => 'มีหลักฐานจาก', 'reference' => 'อ้างอิง',
    ];
}

function doc_entity_labels(): array {
    return [
        'asset' => 'เครื่องจักร', 'pm' => 'แผน PM', 'work_order' => 'ใบสั่งงาน', 'rca' => 'RCA',
        'bom' => 'BOM', 'spare_part' => 'อะไหล่', 'engineering_change' => 'ECR',
        'failure_event' => 'เหตุขัดข้อง', 'manual' => 'คู่มือ (legacy)',
        'document' => 'เอกสารควบคุม', 'revision' => 'revision เอกสาร', 'department' => 'แผนก',
    ];
}

function doc_activity(PDO $pdo, ?int $docId, ?int $revId, string $action, string $desc = '', ?string $old = null, ?string $new = null, ?int $uid = null): void {
    $st = $pdo->prepare('INSERT INTO document_activity (document_id, revision_id, action, description, old_status, new_status, performed_by) VALUES (?,?,?,?,?,?,?)');
    $st->execute([$docId, $revId, substr($action, 0, 60), substr($desc, 0, 1000), $old, $new, $uid]);
}

/**
 * ส่ง notification ผ่าน NotificationCenterService (Phase 30) — ช่องทางเดียวกับทั้งระบบ
 * ไม่สร้าง pipeline ใหม่ และไม่อ้าง settings.line_tpl_* ซึ่งไม่เกี่ยวกับ notification_templates
 */
function doc_notify(PDO $pdo, string $module, string $event, array $vars, array $opts = []): void {
    if (!class_exists('\App\Services\NotificationCenterService')) {
        if (file_exists(__DIR__ . '/../services/NotificationCenterService.php')) {
            require_once __DIR__ . '/../services/NotificationCenterService.php';
        }
    }
    if (!class_exists('\App\Services\NotificationCenterService')) return;
    try {
        \App\Services\NotificationCenterService::notify($pdo, array_merge([
            'module'    => $module,
            'event'     => $event,
            'type'      => $module,
            'template'  => $module . ':' . $event,
            'vars'      => $vars,
            'users'     => $opts['users'] ?? [],
            'roles'     => $opts['roles'] ?? [],
            'exclude_users' => $opts['exclude_users'] ?? [],
            'channels'  => $opts['channels'] ?? ['app'],
            'ref_type'  => $opts['ref_type'] ?? '',
            'ref_id'    => (int)($opts['ref_id'] ?? 0),
            'source_user_id' => (int)($opts['source_user_id'] ?? 0),
            'dedup_hours' => (int)($opts['dedup_hours'] ?? 24),
            'force'     => !empty($opts['force']),
            'payload'   => $opts['payload'] ?? null,
        ], isset($opts['priority']) ? ['priority' => $opts['priority']] : []));
    } catch (Throwable $e) {
        error_log('[doc_notify] ' . $e->getMessage());
    }
}

function doc_get(PDO $pdo, int $id): array {
    $st = $pdo->prepare('SELECT * FROM controlled_documents WHERE id = ?');
    $st->execute([$id]);
    $row = $st->fetch(PDO::FETCH_ASSOC);
    if (!$row) throw new DomainException('ไม่พบเอกสารควบคุม', 404);
    return $row;
}

function doc_rev_get(PDO $pdo, int $id): array {
    $st = $pdo->prepare('SELECT * FROM document_revisions WHERE id = ?');
    $st->execute([$id]);
    $row = $st->fetch(PDO::FETCH_ASSOC);
    if (!$row) throw new DomainException('ไม่พบ revision ของเอกสาร', 404);
    return $row;
}

/** เลขเอกสาร {PREFIX}-{YYYY}-{NNN} — prefix มาจาก doc_type */
function doc_next_no(PDO $pdo, string $docType): string {
    $year = (int)date('Y');
    $prefix = strtoupper(substr(preg_replace('/[^a-z0-9]+/i', '', $docType) ?: 'DOC', 0, 4));
    for ($i = 0; $i < 12; $i++) {
        $st = $pdo->prepare('SELECT COUNT(*) FROM controlled_documents WHERE doc_no LIKE ?');
        $st->execute([$prefix . '-' . $year . '-%']);
        $no = sprintf('%s-%s-%03d', $prefix, $year, ((int)$st->fetchColumn()) + 1 + $i);
        $chk = $pdo->prepare('SELECT COUNT(*) FROM controlled_documents WHERE doc_no = ?');
        $chk->execute([$no]);
        if ((int)$chk->fetchColumn() === 0) return $no;
    }
    throw new DomainException('สร้างเลขเอกสารไม่สำเร็จ กรุณาลองใหม่', 409);
}

/** เลข revision แบบความหมาย (semantic): คืน [major, minor, "major.minor"] */
function doc_rev_next_number(PDO $pdo, int $documentId, int $bumpMajor = 0): array {
    $st = $pdo->prepare('SELECT revision_major, revision_minor FROM document_revisions WHERE document_id = ? ORDER BY revision_major DESC, revision_minor DESC LIMIT 1');
    $st->execute([$documentId]);
    $row = $st->fetch(PDO::FETCH_ASSOC);
    if (!$row) return [1, 0, '1.0'];
    $major = (int)$row['revision_major'];
    $minor = (int)$row['revision_minor'];
    if ($bumpMajor > 0) {
        $major += $bumpMajor;
        $minor = 0;
    } else {
        $minor += 1;
    }
    return [$major, $minor, $major . '.' . $minor];
}

function doc_validate_file(PDO $pdo, array $in, int $revId = 0): array {
    $cfg = doc_config($pdo);
    $path = trim((string)($in['file_path'] ?? ''));
    $out = ['file_path' => null, 'file_name' => null, 'file_type' => null, 'file_size' => null, 'content_hash' => null];
    if ($path === '') return $out;
    if (strlen($path) > 500) throw new DomainException('พาธไฟล์ยาวเกินกำหนด (500 ตัวอักษร)');
    if (preg_match('~^https?://~i', $path) || strpos($path, '..') !== false || strpos($path, '\\') !== false) {
        throw new DomainException('พาธไฟล์ต้องเป็นพาธภายในระบบเท่านั้น (ห้ามใช้ URL, backslash หรือ path traversal)');
    }
    // ต้องเป็นไฟล์ที่อัปโหลดผ่าน POST /api/v1/upload.php เท่านั้น -> /uploads/documents/<file>
    $rel = ltrim($path, '/');
    if (strpos($rel, 'uploads/') !== 0) {
        throw new DomainException('ต้องแนบไฟล์ที่อัปโหลดผ่านระบบ (พาธต้องขึ้นต้นด้วย uploads/documents/)');
    }
    $sub = substr($rel, strlen('uploads/'));
    $folder = strtok($sub, '/');
    if ($folder !== 'documents' || strpos($sub, '/') === false || substr_count($sub, '/') !== 1) {
        throw new DomainException('เอกสารต้องอยู่ในโฟลเดอร์ uploads/documents เท่านั้น');
    }
    $abs = dirname(__DIR__, 2) . '/public/' . $rel;
    $real = realpath($abs);
    $uploadRoot = realpath(dirname(__DIR__, 2) . '/public/uploads/documents');
    if ($real === false || $uploadRoot === false || strpos($real, $uploadRoot . DIRECTORY_SEPARATOR) !== 0) {
        throw new DomainException('ไฟล์ไม่พบใน uploads/documents ของระบบ');
    }
    $ext = strtolower((string)pathinfo($real, PATHINFO_EXTENSION));
    if ($ext === '' || strlen($ext) > 8) throw new DomainException('นามสกุลไฟล์ไม่ถูกต้อง');
    $out['file_path'] = $rel;
    $out['file_name'] = basename($real);
    $out['file_type'] = function_exists('mime_content_type') ? (mime_content_type($real) ?: null) : null;
    $out['file_size'] = (int)filesize($real);
    $out['content_hash'] = hash_file('sha256', $real) ?: null;
    if ($cfg['max_file_mb'] > 0 && $out['file_size'] > $cfg['max_file_mb'] * 1024 * 1024) {
        throw new DomainException('ไฟล์ใหญ่เกินกำหนด (' . $cfg['max_file_mb'] . ' MB)');
    }
    if (!empty($cfg['allowed_file_types']) && $out['file_type'] && !in_array($out['file_type'], $cfg['allowed_file_types'], true)) {
        throw new DomainException('ชนิดไฟล์ไม่ถูกต้อง (' . $out['file_type'] . ') — อนุญาตเฉพาะ: ' . implode(', ', $cfg['allowed_file_types']));
    }
    if ($revId > 0) {
        $dupe = $pdo->prepare('SELECT id FROM document_revisions WHERE content_hash = ? AND id <> ? AND file_path IS NOT NULL LIMIT 1');
        $dupe->execute([$out['content_hash'], $revId]);
        if ($dupe->fetchColumn()) {
            throw new DomainException('ไฟล์นี้ถูกใช้เป็น revision อื่นแล้ว (content_hash ซ้ำ) — กรุณาอัปโหลดไฟล์ที่แตกต่างจริง', 409);
        }
    }
    return $out;
}

function doc_review_date(PDO $pdo, string $docType, ?string $from = null): ?string {
    $cfg = doc_config($pdo);
    $days = (int)($cfg['review_cycle'][$docType] ?? 365);
    if ($days <= 0) return null;
    $base = $from ?: date('Y-m-d');
    return date('Y-m-d', strtotime($base . ' +' . $days . ' days'));
}

/* ───────────────────────── 2. DOCUMENT MASTER ───────────────────────── */

function doc_valid_transitions(): array {
    return [
        'draft'    => ['active', 'obsolete', 'archived'],
        'active'   => ['superseded_partially', 'obsolete', 'archived'],
        'superseded_partially' => ['active', 'obsolete', 'archived'],
        'obsolete' => ['archived'],
        'archived' => [],
    ];
}

function doc_create(PDO $pdo, array $in, int $uid): array {
    $cfg = doc_config($pdo);
    $title = trim((string)($in['title'] ?? ''));
    if ($title === '') throw new DomainException('ต้องระบุชื่อเอกสาร');
    if (mb_strlen($title) > 255) throw new DomainException('ชื่อเอกสารยาวเกิน 255 ตัวอักษร');
    $type = trim((string)($in['doc_type'] ?? 'other'));
    $validTypes = array_column($cfg['doc_types'], 'key');
    if (!empty($validTypes) && !in_array($type, $validTypes, true)) {
        throw new DomainException('ประเภทเอกสารไม่ถูกต้อง (' . $type . ')');
    }
    $conf = trim((string)($in['confidentiality'] ?? $cfg['default_confidentiality']));
    if (!array_key_exists($conf, doc_confidentiality())) $conf = 'internal';

    $docNo = trim((string)($in['doc_no'] ?? ''));
    if ($docNo !== '') {
        $chk = $pdo->prepare('SELECT COUNT(*) FROM controlled_documents WHERE doc_no = ?');
        $chk->execute([$docNo]);
        if ((int)$chk->fetchColumn() > 0) throw new DomainException('เลขเอกสารนี้มีอยู่แล้ว', 409);
    } else {
        $docNo = doc_next_no($pdo, $type);
    }

    $manualId = (int)($in['source_manual_id'] ?? 0);
    if ($manualId > 0) {
        try {
            $mchk = $pdo->prepare('SELECT id, title FROM manuals WHERE id = ?');
            $mchk->execute([$manualId]);
            if (!$mchk->fetch()) throw new DomainException('ไม่พบคู่มือ (manuals) ที่เลือก', 404);
        } catch (PDOException $e) {
            throw new DomainException('ตารางคู่มือ (manuals) ไม่พร้อมใช้งาน', 409);
        }
        $dup = $pdo->prepare('SELECT id FROM controlled_documents WHERE source_manual_id = ? LIMIT 1');
        $dup->execute([$manualId]);
        if ($dup->fetchColumn()) throw new DomainException('คู่มือรายการนี้ถูกนำเข้าเป็นเอกสารควบคุมแล้ว', 409);
    }

    $ownerId = (int)($in['owner_id'] ?? $uid) ?: $uid;
    $pdo->beginTransaction();
    try {
        $st = $pdo->prepare('INSERT INTO controlled_documents
            (doc_no, title, doc_type, description, owner_id, department_id, asset_id, status,
             confidentiality, requires_acknowledgement, requires_training, review_cycle_days,
             next_review_date, source_manual_id, created_by)
            VALUES (?,?,?,?,?,?,?,\'draft\',?,?,?,?,?,?,?)');
        $st->execute([
            $docNo, $title, $type, substr((string)($in['description'] ?? ''), 0, 4000) ?: null,
            $ownerId,
            (int)($in['department_id'] ?? 0) ?: null,
            (int)($in['asset_id'] ?? 0) ?: null,
            $conf,
            !empty($in['requires_acknowledgement']) ? 1 : 0,
            !empty($in['requires_training']) ? 1 : 0,
            (int)($in['review_cycle_days'] ?? 0) ?: null,
            doc_review_date($pdo, $type),
            $manualId > 0 ? $manualId : null,
            $uid,
        ]);
        $id = (int)$pdo->lastInsertId();
        // revision แรกเริ่มเป็น 1.0 (DRAFT) เสมอ — เอกสารควบคุมต้องมี revision
        [$maj, $min, $label] = doc_rev_next_number($pdo, $id);
        $pdo->prepare('INSERT INTO document_revisions (document_id, revision_no, revision_major, revision_minor, status, change_summary, created_by)
                       VALUES (?,?,?,?,\'draft\',?,?)')
            ->execute([$id, $label, $maj, $min, 'Revision แรกของเอกสาร', $uid]);
        $revId = (int)$pdo->lastInsertId();
        $pdo->commit();
    } catch (Throwable $e) {
        if ($pdo->inTransaction()) $pdo->rollBack();
        if ($e instanceof DomainException) throw $e;
        throw new DomainException('สร้างเอกสารไม่สำเร็จ: ' . $e->getMessage(), 409);
    }

    doc_activity($pdo, $id, $revId, 'document_created', 'สร้างเอกสารควบคุม ' . $docNo . ' (rev ' . $label . ')', null, 'draft', $uid);
    audit_log($pdo, 'document.create', 'document', $id, 'สร้างเอกสารควบคุม ' . $docNo, null, ['doc_no' => $docNo, 'doc_type' => $type], 'info');
    return [
        'id' => $id, 'doc_no' => $docNo, 'doc_type' => $type, 'title' => $title,
        'status' => 'draft', 'revision_id' => $revId, 'revision_no' => $label,
        'next_review_date' => doc_get($pdo, $id)['next_review_date'],
        'requires_acknowledgement' => !empty($in['requires_acknowledgement']) ? 1 : 0,
        'requires_training' => !empty($in['requires_training']) ? 1 : 0,
    ];
}

function doc_update(PDO $pdo, int $id, array $in, int $uid): array {
    $doc = doc_get($pdo, $id);
    if (in_array($doc['status'], ['obsolete', 'archived'], true)) {
        throw new DomainException('เอกสารเลิกใช้/เก็บถาวรแล้ว — แก้ไขข้อมูลหลักไม่ได้ (สร้าง revision ใหม่แทน)', 409);
    }
    $set = [];
    $val = [];
    $map = [
        'title' => 'title', 'description' => 'description', 'owner_id' => 'owner_id',
        'department_id' => 'department_id', 'asset_id' => 'asset_id', 'confidentiality' => 'confidentiality',
        'review_cycle_days' => 'review_cycle_days',
    ];
    foreach ($map as $inKey => $col) {
        if (!array_key_exists($inKey, $in)) continue;
        $raw = $in[$inKey];
        if ($col === 'confidentiality' && !array_key_exists((string)$raw, doc_confidentiality())) {
            throw new DomainException('ระดับการเข้าถึงไม่ถูกต้อง');
        }
        $set[] = "`$col` = ?";
        $val[] = ($raw === '' || $raw === null) ? null : (in_array($col, ['owner_id', 'department_id', 'asset_id', 'review_cycle_days'], true) ? (int)$raw : substr((string)$raw, 0, 4000));
    }
    if (array_key_exists('requires_acknowledgement', $in)) { $set[] = 'requires_acknowledgement = ?'; $val[] = !empty($in['requires_acknowledgement']) ? 1 : 0; }
    if (array_key_exists('requires_training', $in)) { $set[] = 'requires_training = ?'; $val[] = !empty($in['requires_training']) ? 1 : 0; }
    if (!$set) throw new DomainException('ไม่มีข้อมูลที่จะแก้ไข');
    $val[] = $id;
    $pdo->prepare('UPDATE controlled_documents SET ' . implode(', ', $set) . ' WHERE id = ?')->execute($val);

    doc_activity($pdo, $id, null, 'document_updated', 'แก้ไขข้อมูลหลักเอกสาร', null, null, $uid);
    audit_log($pdo, 'document.update', 'document', $id, 'แก้ไขข้อมูลหลักเอกสาร ' . $doc['doc_no'], $doc, $in, 'info');
    return ['id' => $id, 'updated' => count($set)];
}

function doc_set_status(PDO $pdo, int $id, string $to, int $uid, string $reason = ''): array {
    $doc = doc_get($pdo, $id);
    $to = trim($to);
    $allowed = doc_valid_transitions();
    if (!array_key_exists($to, doc_statuses())) throw new DomainException('สถานะเอกสารไม่ถูกต้อง');
    if (!in_array($to, $allowed[$doc['status']] ?? [], true)) {
        throw new DomainException('เปลี่ยนสถานะเอกสารไม่ได้: ' . $doc['status'] . ' → ' . $to, 409);
    }
    if ($to === 'active' && (int)($doc['current_effective_revision_id'] ?? 0) <= 0) {
        throw new DomainException('เอกสารยังไม่มี revision ที่มีผลบังคับใช้ — ใช้งานไม่ได้จนกว่าจะมี revision สถานะ effective', 409);
    }
    $extra = '';
    if ($to === 'obsolete') {
        if (trim($reason) === '') throw new DomainException('ต้องระบุเหตุผลที่เลิกใช้เอกสาร');
        $extra = ', obsolete_on = CURDATE(), obsolete_reason = ?';
    }
    $sql = 'UPDATE controlled_documents SET status = ?' . $extra . ' WHERE id = ?';
    $params = $extra ? [$to, substr($reason, 0, 500), $id] : [$to, $id];
    $pdo->prepare($sql)->execute($params);

    if ($to === 'obsolete') {
        $pdo->prepare('UPDATE document_revisions SET status = \'obsolete\', obsolete_at = NOW(), obsolete_reason = ? WHERE document_id = ? AND status IN (\'effective\',\'approved\')')
            ->execute([substr($reason, 0, 500), $id]);
        $pdo->prepare('UPDATE controlled_documents SET current_effective_revision_id = NULL WHERE id = ?')->execute([$id]);
    }

    doc_activity($pdo, $id, null, 'document_status', 'สถานะเอกสาร: ' . $doc['status'] . ' → ' . $to . ($reason ? ' (' . $reason . ')' : ''), $doc['status'], $to, $uid);
    audit_log($pdo, 'document.status', 'document', $id, 'เปลี่ยนสถานะเอกสาร ' . $doc['doc_no'] . ' → ' . $to, ['status' => $doc['status']], ['status' => $to, 'reason' => $reason], 'info');
    return ['id' => $id, 'status' => $to];
}

/* ───────────────────────── 3. REVISIONS (append-only) ───────────────────────── */

function doc_rev_valid_transitions(): array {
    return [
        'draft'          => ['under_review', 'obsolete'],
        'under_review'   => ['pending_approval', 'draft', 'rejected', 'obsolete'],
        'pending_approval' => ['approved', 'rejected', 'obsolete'],
        'approved'       => ['effective', 'obsolete'],
        'effective'      => ['superseded', 'obsolete'],
        'superseded'     => ['obsolete'],
        'obsolete'       => [],
        'rejected'       => ['obsolete'],
    ];
}

function doc_rev_assert_status(array $rev, string $to): void {
    $allowed = doc_rev_valid_transitions();
    if (!in_array($to, $allowed[$rev['status']] ?? [], true)) {
        throw new DomainException('เปลี่ยนสถานะ revision ไม่ได้: ' . $rev['status'] . ' → ' . $to, 409);
    }
}

/** เพิ่ม revision ใหม่ (เลขอัตโนมัติ) — bump_major=1 เมื่อเปลี่ยนรุนแรง */
function doc_rev_create(PDO $pdo, int $documentId, array $in, int $uid): array {
    $doc = doc_get($pdo, $documentId);
    if (in_array($doc['status'], ['obsolete', 'archived'], true)) {
        throw new DomainException('เอกสารเลิกใช้/เก็บถาวรแล้ว — สร้าง revision ใหม่ไม่ได้', 409);
    }
    $st = $pdo->prepare('SELECT COUNT(*) FROM document_revisions WHERE document_id = ? AND status IN (\'under_review\',\'pending_approval\')');
    $st->execute([$documentId]);
    if ((int)$st->fetchColumn() > 0) {
        throw new DomainException('มี revision ที่อยู่ระหว่างตรวจทาน/รออนุมัติอยู่แล้ว — ปิดงานนั้นก่อนสร้าง revision ใหม่', 409);
    }
    $file = doc_validate_file($pdo, $in);
    $summary = trim((string)($in['change_summary'] ?? ''));
    if ($summary === '') throw new DomainException('ต้องระบุสรุปการเปลี่ยนแปลง (change_summary)');
    if ($file['file_path'] === null) throw new DomainException('ต้องแนบไฟล์ของ revision');
    // ไฟล์เดิมห้ามถูกใช้ซ้ำในเอกสารเดียวกัน (content_hash ซ้ำ = ไม่ใช่การเปลี่ยนแปลงจริง)
    if (!empty($file['content_hash'])) {
        $dupe = $pdo->prepare('SELECT id, revision_no FROM document_revisions
                               WHERE document_id = ? AND content_hash = ? LIMIT 1');
        $dupe->execute([$documentId, $file['content_hash']]);
        $dupRow = $dupe->fetch(PDO::FETCH_ASSOC);
        if ($dupRow) {
            throw new DomainException('ไฟล์นี้ถูกใช้เป็น revision ' . (string)$dupRow['revision_no'] . ' ของเอกสารนี้แล้ว (content_hash ซ้ำ) — กรุณาอัปโหลดไฟล์ที่แตกต่างจริง', 409);
        }
    }
    [$maj, $min, $label] = doc_rev_next_number($pdo, $documentId, !empty($in['bump_major']) ? 1 : 0);

    $pdo->prepare('INSERT INTO document_revisions
        (document_id, revision_no, revision_major, revision_minor, status, title, change_summary, change_reason,
         file_path, file_name, file_type, file_size, content_hash, next_review_date, created_by)
        VALUES (?,?,?,?,\'draft\',?,?,?,?,?,?,?,?,?,?)')
        ->execute([
            $documentId, $label, $maj, $min,
            substr((string)($in['title'] ?? ''), 0, 255) ?: null,
            substr($summary, 0, 4000),
            substr((string)($in['change_reason'] ?? ''), 0, 500) ?: null,
            $file['file_path'], $file['file_name'], $file['file_type'], $file['file_size'], $file['content_hash'],
            doc_review_date($pdo, (string)$doc['doc_type']),
            $uid,
        ]);
    $revId = (int)$pdo->lastInsertId();

    doc_activity($pdo, $documentId, $revId, 'revision_created', 'สร้าง revision ' . $label . ' — ' . $summary, null, 'draft', $uid);
    audit_log($pdo, 'document.revision.create', 'document_revision', $revId,
        'สร้าง revision ' . $label . ' ของ ' . $doc['doc_no'], null,
        ['document_id' => $documentId, 'revision_no' => $label, 'content_hash' => $file['content_hash']], 'info');
    return [
        'id' => $revId, 'document_id' => $documentId, 'revision_no' => $label, 'status' => 'draft',
        'file_path' => $file['file_path'], 'file_name' => $file['file_name'], 'file_type' => $file['file_type'],
        'file_size' => $file['file_size'], 'content_hash' => $file['content_hash'],
    ];
}

/** แก้ไข revision ได้เฉพาะ DRAFT เท่านั้น (approved history immutable) */
function doc_rev_update(PDO $pdo, int $revId, array $in, int $uid): array {
    $rev = doc_rev_get($pdo, $revId);
    if ($rev['status'] !== 'draft') {
        throw new DomainException('แก้ไข revision ไม่ได้หลังส่งตรวจทานแล้ว (สถานะ: ' . $rev['status'] . ') — ประวัติที่ส่งแล้วต้องคงเดิม', 409);
    }
    $set = [];
    $val = [];
    foreach (['title' => 255, 'change_summary' => 4000, 'change_reason' => 500] as $col => $maxLen) {
        if (!array_key_exists($col, $in)) continue;
        $set[] = "`$col` = ?";
        $val[] = substr((string)$in[$col], 0, $maxLen) ?: null;
    }
    if (array_key_exists('file_path', $in) || array_key_exists('file_name', $in)) {
        $file = doc_validate_file($pdo, $in, $revId);
        foreach (['file_path', 'file_name', 'file_type', 'file_size', 'content_hash'] as $col) {
            $set[] = "`$col` = ?";
            $val[] = $file[$col];
        }
    }
    if (!$set) throw new DomainException('ไม่มีข้อมูลที่จะแก้ไข');
    $val[] = $revId;
    $pdo->prepare('UPDATE document_revisions SET ' . implode(', ', $set) . ' WHERE id = ?')->execute($val);
    doc_activity($pdo, (int)$rev['document_id'], $revId, 'revision_updated', 'แก้ไข revision ' . $rev['revision_no'], null, null, $uid);
    audit_log($pdo, 'document.revision.update', 'document_revision', $revId, 'แก้ไข revision ' . $rev['revision_no'], null, $in, 'info');
    return ['id' => $revId, 'revision_no' => $rev['revision_no'], 'status' => 'draft'];
}

function doc_rev_submit(PDO $pdo, int $revId, int $uid): array {
    $rev = doc_rev_get($pdo, $revId);
    doc_rev_assert_status($rev, 'under_review');
    if (trim((string)($rev['change_summary'] ?? '')) === '') {
        throw new DomainException('ต้องระบุสรุปการเปลี่ยนแปลงก่อนส่งตรวจทาน');
    }
    $pdo->prepare('UPDATE document_revisions SET status = \'under_review\', submitted_at = NOW(), submitted_by = ? WHERE id = ?')
        ->execute([$uid, $revId]);
    doc_rev_ensure_approvals($pdo, $revId);
    $doc = doc_get($pdo, (int)$rev['document_id']);
    doc_activity($pdo, (int)$rev['document_id'], $revId, 'revision_submitted', 'ส่งตรวจทาน revision ' . $rev['revision_no'], $rev['status'], 'under_review', $uid);
    audit_log($pdo, 'document.revision.submit', 'document_revision', $revId, 'ส่งตรวจทาน revision ' . $rev['revision_no'], null, ['status' => 'under_review'], 'info');

    $step1 = $pdo->prepare('SELECT step_key FROM document_approvals WHERE revision_id = ? ORDER BY step ASC LIMIT 1');
    $step1->execute([$revId]);
    $firstKey = (string)($step1->fetchColumn() ?: 'author_review');
    $map = ['author_review' => 'review_required', 'technical_review' => 'review_required', 'approver' => 'approval_required', 'final_approval' => 'approval_required'];
    doc_notify($pdo, 'document', $map[$firstKey] ?? 'review_required', [
        'doc_no' => $doc['doc_no'], 'title' => $doc['title'], 'revision_no' => $rev['revision_no'],
        'document_id' => (int)$rev['document_id'], 'effective_date' => (string)($rev['effective_date'] ?? '-'),
        'step_key' => $firstKey, 'requester' => (string)($doc['owner_id'] ?? ''),
    ], ['roles' => doc_roles_for_step($pdo, $firstKey), 'exclude_users' => [$uid],
        'ref_type' => 'document', 'ref_id' => (int)$rev['document_id'], 'source_user_id' => $uid]);

    return ['id' => $revId, 'status' => 'under_review', 'first_step' => $firstKey];
}

function doc_roles_for_step(PDO $pdo, string $stepKey): array {
    $cfg = doc_config($pdo);
    $roles = $cfg['approval_roles'][$stepKey] ?? [1, 2, 6];
    return array_map('intval', (array)$roles);
}

function doc_rev_ensure_approvals(PDO $pdo, int $revId): void {
    $cfg = doc_config($pdo);
    $ex = $pdo->prepare('SELECT COUNT(*) FROM document_approvals WHERE revision_id = ?');
    $ex->execute([$revId]);
    if ((int)$ex->fetchColumn() > 0) return;
    $chain = $cfg['approval_chain'] ?: [
        ['step' => 1, 'key' => 'technical_review', 'label' => 'ผู้ตรวจทานด้านเทคนิค', 'due_days' => 3],
        ['step' => 2, 'key' => 'approver', 'label' => 'ผู้อนุมัติเอกสาร', 'due_days' => 5],
    ];
    $ins = $pdo->prepare('INSERT INTO document_approvals (revision_id, step, step_key, approver_role_id, decision, due_at) VALUES (?,?,?,?,\'pending\',?)');
    foreach ($chain as $i => $step) {
        $key = (string)($step['key'] ?? 'approver');
        $roles = doc_roles_for_step($pdo, $key);
        $dueDays = max(1, (int)($step['due_days'] ?? 5));
        $ins->execute([
            $revId,
            (int)($step['step'] ?? ($i + 1)),
            $key,
            $roles[0] ?? null,
            date('Y-m-d H:i:s', strtotime('+' . $dueDays . ' days')),
        ]);
    }
}

function doc_rev_can_approve_step(PDO $pdo, int $userId, string $stepKey): bool {
    $roleId = (int)($_SESSION['role_id'] ?? 0);
    if ($roleId === 1) return true;
    if (!function_exists('canPerm')) {
        require_once __DIR__ . '/permissions.php';
    }
    $action = match ($stepKey) {
        'author_review'  => 'revise',
        'technical_review' => 'review',
        'approver', 'final_approval' => 'publish',
        default => 'review',
    };
    return in_array($roleId, doc_roles_for_step($pdo, $stepKey), true)
        && canPerm($pdo, 'document', $action);
}

function doc_rev_approve_step(PDO $pdo, int $userId, int $revId, int $step, string $decision, ?string $comment = null): array {
    $rev = doc_rev_get($pdo, $revId);
    if (!in_array($decision, ['approved', 'rejected'], true)) {
        throw new DomainException('decision ต้องเป็น approved หรือ rejected');
    }
    if (!in_array($rev['status'], ['under_review', 'pending_approval'], true)) {
        throw new DomainException('อนุมัติได้เฉพาะช่วง under_review / pending_approval (สถานะปัจจุบัน: ' . $rev['status'] . ')', 409);
    }
    $sp = $pdo->prepare('SELECT * FROM document_approvals WHERE revision_id = ? AND step = ?');
    $sp->execute([$revId, $step]);
    $row = $sp->fetch(PDO::FETCH_ASSOC);
    if (!$row) throw new DomainException('ไม่พบขั้นอนุมัติที่ระบุ', 404);
    if ($row['decision'] !== 'pending') throw new DomainException('ขั้นนี้ตัดสินใจไปแล้ว', 409);
    if (!doc_rev_can_approve_step($pdo, $userId, (string)$row['step_key'])) {
        throw new DomainException('บทบาทของคุณอนุมัติขั้นนี้ไม่ได้', 403);
    }
    $prev = $pdo->prepare('SELECT COUNT(*) FROM document_approvals WHERE revision_id = ? AND step < ? AND decision <> \'approved\'');
    $prev->execute([$revId, $step]);
    if ((int)$prev->fetchColumn() > 0) {
        throw new DomainException('ยังอนุมัติขั้นก่อนหน้าไม่ครบ — ห้ามข้ามลำดับ', 409);
    }

    $doc = doc_get($pdo, (int)$rev['document_id']);
    $pdo->prepare('UPDATE document_approvals SET decision = ?, comment = ?, approver_user_id = ?, decided_by = ?, decided_at = NOW() WHERE id = ?')
        ->execute([$decision, $comment, $userId, $userId, (int)$row['id']]);

    if ($decision === 'rejected') {
        $pdo->prepare('UPDATE document_revisions SET status = \'rejected\', rejected_at = NOW(), reject_reason = ? WHERE id = ?')
            ->execute([substr((string)$comment, 0, 500), $revId]);
        doc_activity($pdo, (int)$rev['document_id'], $revId, 'revision_rejected', 'ไม่ผ่านการอนุมัติ: ' . (string)$comment, 'under_review', 'rejected', $userId);
        audit_log($pdo, 'document.revision.reject', 'document_revision', $revId,
            'revision ' . $rev['revision_no'] . ' ของ ' . $doc['doc_no'] . ' ไม่ผ่านการอนุมัติ', null, ['comment' => $comment], 'warning');
        doc_notify($pdo, 'document', 'revision_rejected', [
            'doc_no' => $doc['doc_no'], 'title' => $doc['title'], 'revision_no' => $rev['revision_no'],
            'document_id' => (int)$rev['document_id'], 'reason' => (string)$comment,
        ], ['users' => array_values(array_filter([(int)($doc['owner_id'] ?? 0)])), 'ref_type' => 'document',
            'ref_id' => (int)$rev['document_id'], 'source_user_id' => $userId, 'priority' => 'high']);
        return ['id' => $revId, 'status' => 'rejected', 'step' => $step];
    }

    $tot = $pdo->prepare('SELECT COUNT(*) AS total, SUM(decision = \'approved\') AS ok FROM document_approvals WHERE revision_id = ?');
    $tot->execute([$revId]);
    $t = $tot->fetch(PDO::FETCH_ASSOC);
    $allApproved = ((int)$t['total'] > 0) && ((int)$t['total'] === (int)$t['ok']);

    $newStatus = $rev['status'];
    if ($allApproved) {
        $pdo->prepare('UPDATE document_revisions SET status = \'approved\', approved_at = NOW(), approved_by = ? WHERE id = ?')
            ->execute([$userId, $revId]);
        $newStatus = 'approved';
        $doc = doc_get($pdo, (int)$rev['document_id']);
        doc_activity($pdo, (int)$rev['document_id'], $revId, 'revision_approved', 'ผ่านการอนุมัติครบทุกขั้น (ยังไม่มีผลบังคับใช้)', $rev['status'], 'approved', $userId);
        audit_log($pdo, 'document.revision.approve', 'document_revision', $revId,
            'อนุมัติ revision ' . $rev['revision_no'] . ' ของ ' . $doc['doc_no'], null, ['status' => 'approved'], 'info');
        doc_notify($pdo, 'document', 'revision_approved', [
            'doc_no' => $doc['doc_no'], 'title' => $doc['title'], 'revision_no' => $rev['revision_no'],
            'document_id' => (int)$rev['document_id'], 'effective_date' => (string)($rev['effective_date'] ?? 'ยังไม่กำหนด'),
        ], ['users' => array_values(array_filter([(int)($doc['owner_id'] ?? 0)])),
            'ref_type' => 'document', 'ref_id' => (int)$rev['document_id'], 'source_user_id' => $userId]);
    } else {
        $pdo->prepare('UPDATE document_revisions SET status = \'pending_approval\' WHERE id = ?')->execute([$revId]);
        $newStatus = 'pending_approval';
        doc_activity($pdo, (int)$rev['document_id'], $revId, 'revision_step_approved', 'อนุมัติขั้น ' . $row['step_key'] . ' แล้ว', $rev['status'], $newStatus, $userId);
        $next = $pdo->prepare('SELECT step, step_key FROM document_approvals WHERE revision_id = ? AND decision = \'pending\' ORDER BY step ASC LIMIT 1');
        $next->execute([$revId]);
        $n = $next->fetch(PDO::FETCH_ASSOC);
        if ($n) {
            doc_notify($pdo, 'document', 'approval_required', [
                'doc_no' => $doc['doc_no'], 'title' => $doc['title'], 'revision_no' => $rev['revision_no'],
                'document_id' => (int)$rev['document_id'], 'step_key' => (string)$n['step_key'],
            ], ['roles' => doc_roles_for_step($pdo, (string)$n['step_key']), 'exclude_users' => [$userId],
                'ref_type' => 'document', 'ref_id' => (int)$rev['document_id'], 'source_user_id' => $userId, 'priority' => 'high']);
        }
    }
    return ['id' => $revId, 'status' => $newStatus, 'step' => $step, 'all_approved' => $allApproved];
}

/** กำหนด effective_date ล่วงหน้า (ยังไม่มีผล) — ต้องผ่านทุกกฎวันที่ */
function doc_rev_schedule(PDO $pdo, int $revId, int $uid, string $effectiveDate): array {
    $rev = doc_rev_get($pdo, $revId);
    if ($rev['status'] !== 'approved') {
        throw new DomainException('กำหนดวันที่มีผลได้เฉพาะ revision ที่อนุมัติแล้ว (สถานะ: ' . $rev['status'] . ')', 409);
    }
    $d = doc_validate_effective_date($pdo, $rev, $effectiveDate);
    $pdo->prepare('UPDATE document_revisions SET effective_date = ? WHERE id = ?')->execute([$d, $revId]);
    doc_activity($pdo, (int)$rev['document_id'], $revId, 'revision_scheduled', 'กำหนดวันที่มีผล ' . $d, null, $effectiveDate, $uid);
    audit_log($pdo, 'document.revision.schedule', 'document_revision', $revId,
        'กำหนดวันที่มีผล revision ' . $rev['revision_no'] . ' = ' . $d, null, ['effective_date' => $d], 'info');
    return ['id' => $revId, 'effective_date' => $d, 'status' => 'approved'];
}

/**
 * ตรวจวันที่มีผล
 * $mode = 'user'    -> ผู้ใช้กำหนดเอง (ห้ามย้อน/อนาคตเกินกำหนดตาม config)
 * $mode = 'system'  -> cron ประยกต์วันที่ที่อนุมัติและผ่านการตรวจไว้แล้ว (ย้อนหลังได้ เพราะเลยกำหนดไปแล้ว)
 */
function doc_validate_effective_date(PDO $pdo, array $rev, string $effectiveDate, string $mode = 'user'): string {
    $cfg = doc_config($pdo);
    $rules = $cfg['effective_rules'];
    $d = trim($effectiveDate);
    if ($d === '') $d = date('Y-m-d');
    $ts = strtotime($d);
    if ($ts === false || date('Y-m-d', $ts) !== $d) throw new DomainException('รูปแบบวันที่ไม่ถูกต้อง (ต้องเป็น YYYY-MM-DD)');
    $approvedAt = substr((string)($rev['approved_at'] ?? ''), 0, 10);
    if ($approvedAt !== '' && $d < $approvedAt) {
        throw new DomainException('วันที่มีผลต้องไม่ย้อนหลังกว่าวันที่อนุมัติ (' . $approvedAt . ')', 409);
    }
    if ($mode === 'system') return $d;
    if (empty($rules['allow_backdate']) && $d < date('Y-m-d')) {
        throw new DomainException('ไม่อนุญาตให้ย้อนวันที่มีผลก่อนวันนี้ (ตั้งค่า allow_backdate ได้ถ้าจำเป็น)', 409);
    }
    if (empty($rules['allow_future']) && $d > date('Y-m-d')) {
        throw new DomainException('ไม่อนุญาตให้กำหนดวันที่มีผลในอนาคต', 409);
    }
    $maxFuture = (int)($rules['max_future_days'] ?? 365);
    if ($maxFuture > 0 && $d > date('Y-m-d', strtotime('+' . $maxFuture . ' days'))) {
        throw new DomainException('กำหนดวันที่มีผลได้ไม่เกิน ' . $maxFuture . ' วันนับจากวันนี้', 409);
    }
    return $d;
}

/**
 * approved → effective (มีผลบังคับใช้)
 * - supersede revision ที่มีผลอยู่เดิมใน transaction เดียวกัน
 * - บังคับ schema (uk_dr_effective) + engine ให้มี effective ได้ 1 ฉบับต่อเอกสาร
 * - ต้องปิดผลกระทบของ revision ให้ครบก่อน (ตาม config)
 */
function doc_rev_effective(PDO $pdo, int $revId, int $uid, string $effectiveDate = '', string $mode = 'user'): array {
    $cfg = doc_config($pdo);
    $rev = doc_rev_get($pdo, $revId);
    doc_rev_assert_status($rev, 'effective');
    $doc = doc_get($pdo, (int)$rev['document_id']);
    $d = doc_validate_effective_date($pdo, $rev, $effectiveDate, $mode);

    if ($cfg['require_impacts_closed']) {
        // ต้องมีผลกระทบอย่างน้อย 1 รายการ (ไม่ใช่แค่ "ไม่มีรายการที่ค้าง") — การประเมินผลกระทบต้องเป็น action จริง
        $cntQ = $pdo->prepare('SELECT COUNT(*) FROM document_impacts WHERE revision_id = ?');
        $cntQ->execute([$revId]);
        if ((int)$cntQ->fetchColumn() === 0) {
            throw new DomainException('ยังไม่มีการประเมินผลกระทบของ revision นี้ — ต้องบันทึกผลกระทบอย่างน้อย 1 รายการ (ระบุ not_applicable ได้ถ้าไม่มีผลกระทบ)', 409);
        }
        // setting = ปิดผลกระทบได้เฉพาะ completed / not_applicable เท่านั้น (in_progress ยังไม่ผ่าน)
        $st = $pdo->prepare('SELECT impact_area, status, description FROM document_impacts
                             WHERE revision_id = ? AND status NOT IN (\'completed\',\'not_applicable\') LIMIT 5');
        $st->execute([$revId]);
        $blocking = $st->fetchAll(PDO::FETCH_ASSOC);
        if ($blocking) {
            $msg = [];
            foreach ($blocking as $b) {
                $msg[] = $b['impact_area'] . ' [' . $b['status'] . '] ' . (string)$b['description'];
            }
            throw new DomainException('ยังมีผลกระทบที่ปิดไม่ได้ ต้องดำเนินการให้เป็น completed หรือ not_applicable ก่อนประกาศใช้: ' . implode(' | ', $msg), 409);
        }
    }
    if ($cfg['require_training'] && (int)$doc['requires_training'] === 1) {
        $tc = $pdo->prepare('SELECT COUNT(*) FROM document_training WHERE revision_id = ?');
        $tc->execute([$revId]);
        if ((int)$tc->fetchColumn() === 0) {
            throw new DomainException('เอกสารนี้กำหนดให้มีการฝึกอบรม แต่ยังไม่ได้กำหนดหลักสูตรของ revision นี้', 409);
        }
    }

    $pdo->beginTransaction();
    try {
        $cur = $pdo->prepare('SELECT id, revision_no FROM document_revisions WHERE document_id = ? AND status = \'effective\' FOR UPDATE');
        $cur->execute([(int)$rev['document_id']]);
        $current = $cur->fetch(PDO::FETCH_ASSOC);
        $supersededNo = null;
        if ($current && (int)$current['id'] !== $revId) {
            $supersededNo = (string)$current['revision_no'];
            $pdo->prepare('UPDATE document_revisions SET status = \'superseded\', superseded_at = NOW(), superseded_by_revision_id = ? WHERE id = ?')
                ->execute([$revId, (int)$current['id']]);
            doc_activity($pdo, (int)$rev['document_id'], (int)$current['id'], 'revision_superseded',
                'ถูกแทนที่โดย rev.' . $rev['revision_no'], 'effective', 'superseded', $uid);
        }
        $pdo->prepare('UPDATE document_revisions SET status = \'effective\', effective_at = NOW(), effective_by = ?, effective_date = ? WHERE id = ?')
            ->execute([$uid, $d, $revId]);
        $docStatus = $doc['status'] === 'draft' ? 'active' : $doc['status'];
        $pdo->prepare('UPDATE controlled_documents SET current_effective_revision_id = ?, status = ?, next_review_date = COALESCE(next_review_date, ?) WHERE id = ?')
            ->execute([$revId, $docStatus, doc_review_date($pdo, (string)$doc['doc_type'], $d), (int)$rev['document_id']]);
        $pdo->commit();
    } catch (Throwable $e) {
        if ($pdo->inTransaction()) $pdo->rollBack();
        if ($e instanceof DomainException) throw $e;
        throw new DomainException('ประกาศใช้ revision ไม่สำเร็จ: ' . $e->getMessage(), 409);
    }

    $ackInfo = ['assigned' => 0];
    if ((int)$doc['requires_acknowledgement'] === 1) {
        $ackInfo = doc_ack_sync_assignment($pdo, (int)$rev['document_id'], $revId, $uid);
    }
    doc_activity($pdo, (int)$rev['document_id'], $revId, 'revision_effective',
        'ประกาศใช้ rev.' . $rev['revision_no'] . ' มีผล ' . $d . ($supersededNo ? ' (แทนที่ rev.' . $supersededNo . ')' : ''),
        'approved', 'effective', $uid);
    audit_log($pdo, 'document.revision.effective', 'document_revision', $revId,
        'ประกาศใช้ revision ' . $rev['revision_no'] . ' ของ ' . $doc['doc_no'] . ' เมื่อ ' . $d,
        ['status' => 'approved'], ['status' => 'effective', 'effective_date' => $d, 'superseded_revision_no' => $supersededNo], 'info');

    doc_notify($pdo, 'document', 'revision_effective', [
        'doc_no' => $doc['doc_no'], 'title' => $doc['title'], 'revision_no' => $rev['revision_no'],
        'document_id' => (int)$rev['document_id'], 'effective_date' => $d, 'superseded_revision_no' => (string)($supersededNo ?? '-'),
    ], ['roles' => $cfg['ack_assign_roles'], 'ref_type' => 'document', 'ref_id' => (int)$rev['document_id'],
        'source_user_id' => $uid, 'priority' => 'high', 'dedup_hours' => 6]);

    if ($supersededNo) {
        doc_notify($pdo, 'document', 'revision_superseded', [
            'doc_no' => $doc['doc_no'], 'title' => $doc['title'], 'revision_no' => $supersededNo,
            'new_revision_no' => $rev['revision_no'], 'document_id' => (int)$rev['document_id'],
            'superseded_at' => date('Y-m-d H:i'),
        ], ['ref_type' => 'document', 'ref_id' => (int)$rev['document_id'], 'source_user_id' => $uid]);
    }

    return [
        'id' => $revId, 'status' => 'effective', 'revision_no' => $rev['revision_no'],
        'effective_date' => $d, 'superseded_revision_no' => $supersededNo,
        'acknowledgement_assigned' => $ackInfo['assigned'] ?? 0,
    ];
}

/** เอาการ์ดตามกำหนดของ revision ที่ approved แล้วถึงวัน — เรียกจาก cron */
function doc_rev_apply_scheduled(PDO $pdo, int $uid = 0): array {
    $st = $pdo->prepare('SELECT id, revision_no, document_id FROM document_revisions
                          WHERE status = \'approved\' AND effective_date IS NOT NULL AND effective_date <= CURDATE()
                          ORDER BY effective_date ASC LIMIT 50');
    $st->execute();
    $rows = $st->fetchAll(PDO::FETCH_ASSOC);
    $done = [];
    $skipped = [];
    foreach ($rows as $r) {
        try {
            $res = doc_rev_effective($pdo, (int)$r['id'], $uid, (string)$r['effective_date'], 'system');
            $done[] = $res;
        } catch (DomainException $e) {
            $skipped[] = ['id' => (int)$r['id'], 'revision_no' => (string)$r['revision_no'], 'reason' => $e->getMessage()];
        }
    }
    return ['applied' => $done, 'skipped' => $skipped];
}

function doc_rev_obsolete(PDO $pdo, int $revId, int $uid, string $reason): array {
    $rev = doc_rev_get($pdo, $revId);
    doc_rev_assert_status($rev, 'obsolete');
    if (trim($reason) === '') throw new DomainException('ต้องระบุเหตุผลที่เลิกใช้ revision');
    $pdo->prepare('UPDATE document_revisions SET status = \'obsolete\', obsolete_at = NOW(), obsolete_reason = ? WHERE id = ?')
        ->execute([substr($reason, 0, 500), $revId]);
    if ($rev['status'] === 'effective') {
        // ไม่เดา status ของเอกสาร — ล้าง pointer ทิ้งให้สถานะ "ไม่มี revision ที่มีผล" โผล่ใน data-quality ตามจริง
        $pdo->prepare('UPDATE controlled_documents SET current_effective_revision_id = NULL WHERE id = ?')
            ->execute([(int)$rev['document_id']]);
    }
    $doc = doc_get($pdo, (int)$rev['document_id']);
    doc_activity($pdo, (int)$rev['document_id'], $revId, 'revision_obsolete', 'เลิกใช้ rev.' . $rev['revision_no'] . ': ' . $reason, $rev['status'], 'obsolete', $uid);
    audit_log($pdo, 'document.revision.obsolete', 'document_revision', $revId,
        'เลิกใช้ revision ' . $rev['revision_no'] . ' ของ ' . $doc['doc_no'], ['status' => $rev['status']], ['status' => 'obsolete', 'reason' => $reason], 'warning');
    doc_notify($pdo, 'document', 'revision_obsolete', [
        'doc_no' => $doc['doc_no'], 'title' => $doc['title'], 'document_id' => (int)$rev['document_id'], 'reason' => $reason,
    ], ['roles' => [1, 2, 6], 'ref_type' => 'document', 'ref_id' => (int)$rev['document_id'], 'source_user_id' => $uid]);
    return ['id' => $revId, 'status' => 'obsolete'];
}

