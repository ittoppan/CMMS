<?php
/* ───────────────────────── 4. IMPACT ASSESSMENT (ต่อ revision) ───────────────────────── */

function doc_impact_add(PDO $pdo, int $revId, array $in, int $uid): array {
    $rev = doc_rev_get($pdo, $revId);
    if (in_array($rev['status'], ['obsolete', 'rejected', 'superseded'], true)) {
        throw new DomainException('revision ปิดแล้ว — เพิ่มผลกระทบไม่ได้', 409);
    }
    $area = trim((string)($in['impact_area'] ?? ''));
    if (!array_key_exists($area, doc_impact_areas())) throw new DomainException('ด้านผลกระทบไม่ถูกต้อง');
    $sev = trim((string)($in['severity'] ?? 'medium'));
    if (!array_key_exists($sev, doc_severities())) throw new DomainException('ระดับความรุนแรงไม่ถูกต้อง');
    $desc = trim((string)($in['description'] ?? ''));
    if ($desc === '') throw new DomainException('ต้องระบุรายละเอียดผลกระทบ');
    $status = trim((string)($in['status'] ?? 'open'));
    if (!array_key_exists($status, doc_impact_statuses())) $status = 'open';
    $pdo->prepare('INSERT INTO document_impacts (revision_id, impact_area, severity, description, required_action, owner_id, due_date, status, completed_at, created_by)
                   VALUES (?,?,?,?,?,?,?,?,?,?)')
        ->execute([
            $revId, $area, $sev, substr($desc, 0, 1000),
            substr((string)($in['required_action'] ?? ''), 0, 1000) ?: null,
            (int)($in['owner_id'] ?? 0) ?: null,
            substr((string)($in['due_date'] ?? ''), 0, 10) ?: null,
            $status,
            $status === 'completed' ? date('Y-m-d H:i:s') : null,
            $uid,
        ]);
    $id = (int)$pdo->lastInsertId();
    doc_activity($pdo, (int)$rev['document_id'], $revId, 'impact_added',
        'เพิ่มผลกระทบ: ' . doc_impact_areas()[$area] . ' (' . doc_severities()[$sev] . ') — ' . $desc, null, $status, $uid);
    audit_log($pdo, 'document.impact.add', 'document_impact', $id,
        'เพิ่มผลกระทบ ' . $area . '/' . $sev . ' ให้ revision ' . $rev['revision_no'], null, $in, 'info');
    return ['id' => $id, 'status' => $status];
}

function doc_impact_update(PDO $pdo, int $impactId, array $in, int $uid): array {
    $row = doc_impact_get($pdo, $impactId);
    $rev = doc_rev_get($pdo, (int)$row['revision_id']);
    if (in_array($rev['status'], ['obsolete', 'rejected', 'superseded'], true)) {
        throw new DomainException('revision ปิดแล้ว — แก้ไขผลกระทบไม่ได้', 409);
    }
    $set = [];
    $val = [];
    if (array_key_exists('severity', $in)) {
        if (!array_key_exists((string)$in['severity'], doc_severities())) throw new DomainException('ระดับความรุนแรงไม่ถูกต้อง');
        $set[] = 'severity = ?'; $val[] = $in['severity'];
    }
    foreach (['description' => 1000, 'required_action' => 1000] as $col => $max) {
        if (array_key_exists($col, $in)) { $set[] = "`$col` = ?"; $val[] = substr((string)$in[$col], 0, $max) ?: null; }
    }
    if (array_key_exists('owner_id', $in)) { $set[] = 'owner_id = ?'; $val[] = (int)$in['owner_id'] ?: null; }
    if (array_key_exists('due_date', $in)) { $set[] = 'due_date = ?'; $val[] = substr((string)$in['due_date'], 0, 10) ?: null; }
    $st = trim((string)($in['status'] ?? ''));
    if ($st !== '') {
        if (!array_key_exists($st, doc_impact_statuses())) throw new DomainException('สถานะผลกระทบไม่ถูกต้อง');
        $set[] = 'status = ?'; $val[] = $st;
        $set[] = 'completed_at = ' . ($st === 'completed' ? 'NOW()' : 'NULL');
    }
    if (!$set) throw new DomainException('ไม่มีข้อมูลที่จะแก้ไข');
    $val[] = $impactId;
    $pdo->prepare('UPDATE document_impacts SET ' . implode(', ', $set) . ' WHERE id = ?')->execute($val);
    doc_activity($pdo, (int)$rev['document_id'], (int)$row['revision_id'], 'impact_updated',
        'อัปเดตผลกระทบ #' . $impactId . ($st ? ' → ' . $st : ''), $row['status'], $st ?: $row['status'], $uid);
    audit_log($pdo, 'document.impact.update', 'document_impact', $impactId, 'อัปเดตผลกระทบ #' . $impactId, $row, $in, 'info');
    return ['id' => $impactId, 'status' => $st ?: $row['status']];
}

function doc_impact_remove(PDO $pdo, int $impactId, int $uid): array {
    $row = doc_impact_get($pdo, $impactId);
    $rev = doc_rev_get($pdo, (int)$row['revision_id']);
    if (in_array($rev['status'], ['obsolete', 'rejected', 'superseded'], true)) {
        throw new DomainException('revision ปิดแล้ว - ลบผลกระทบไม่ได้', 409);
    }
    $pdo->prepare('DELETE FROM document_impacts WHERE id = ?')->execute([$impactId]);
    $areas = doc_impact_areas();
    $areaKey = (string)($row['impact_area'] ?? '');
    $areaLabel = $areas[$areaKey] ?? $areaKey;
    doc_activity($pdo, (int)$rev['document_id'], (int)$row['revision_id'], 'impact_removed',
        'ลบผลกระทบ: ' . $areaLabel, null, null, $uid);
    audit_log($pdo, 'document.impact.remove', 'document_impact', $impactId,
        'ลบผลกระทบ ' . $areaKey . '/' . ($row['severity'] ?? '') . ' ของ revision ' . ($rev['revision_no'] ?? ''),
        $row, null, 'warning');
    return ['id' => $impactId, 'removed' => true];
}

function doc_impact_get(PDO $pdo, int $id): array {
    $st = $pdo->prepare('SELECT * FROM document_impacts WHERE id = ?');
    $st->execute([$id]);
    $row = $st->fetch(PDO::FETCH_ASSOC);
    if (!$row) throw new DomainException('ไม่พบรายการผลกระทบ', 404);
    return $row;
}

function doc_impact_list(PDO $pdo, int $revId): array {
    $st = $pdo->prepare('SELECT i.*, u.full_name AS owner_name
                         FROM document_impacts i LEFT JOIN users u ON u.id = i.owner_id
                         WHERE i.revision_id = ? ORDER BY FIELD(i.severity,\'critical\',\'high\',\'medium\',\'low\'), i.id');
    $st->execute([$revId]);
    return $st->fetchAll(PDO::FETCH_ASSOC);
}

/* ───────────────────────── 5. ACKNOWLEDGEMENT (ผูกกับ revision) ───────────────────────── */

function doc_ack_sync_assignment(PDO $pdo, int $documentId, int $revId, int $uid): array {
    $cfg = doc_config($pdo);
    $doc = doc_get($pdo, $documentId);
    if ((int)$doc['requires_acknowledgement'] !== 1) return ['assigned' => 0];
    $revNo = (string)(doc_rev_get($pdo, $revId)['revision_no'] ?? '');
    $roles = array_map('intval', $cfg['ack_assign_roles']);
    $users = [];
    if ($roles) {
        $in = implode(',', array_fill(0, count($roles), '?'));
        $st = $pdo->prepare("SELECT id FROM users WHERE is_active = 1 AND role_id IN ($in)");
        $st->execute($roles);
        $users = array_map('intval', $st->fetchAll(PDO::FETCH_COLUMN));
    }
    foreach ((array)$cfg['ack_assign_extra'] as $x) {
        $x = (int)$x;
        if ($x > 0 && !in_array($x, $users, true)) $users[] = $x;
    }
    $users = array_values(array_unique(array_filter($users, fn($u) => $u !== $uid)));
    $dueAt = date('Y-m-d H:i:s', strtotime('+' . $cfg['ack_due_days'] . ' days'));
    $ins = $pdo->prepare('INSERT INTO document_acknowledgements (document_id, revision_id, user_id, status, method, due_at, assigned_by)
                          VALUES (?,?,?,\'pending\',\'read\',?,?)
                          ON DUPLICATE KEY UPDATE due_at = VALUES(due_at), assigned_by = VALUES(assigned_by)');
    $assigned = 0;
    foreach ($users as $u) {
        $ins->execute([$documentId, $revId, $u, $dueAt, $uid]);
        if ($ins->rowCount() > 0) $assigned++;
        doc_notify($pdo, 'document', 'ack_assigned', [
            'doc_no' => $doc['doc_no'], 'title' => $doc['title'], 'revision_no' => $revNo,
            'document_id' => $documentId, 'due_at' => date('Y-m-d', strtotime($dueAt)),
        ], ['users' => [$u], 'ref_type' => 'document', 'ref_id' => $documentId, 'source_user_id' => $uid, 'dedup_hours' => 12]);
    }
    return ['assigned' => $assigned, 'due_at' => $dueAt];
}

function doc_ack_assign(PDO $pdo, int $documentId, array $userIds, int $uid): array {
    $doc = doc_get($pdo, $documentId);
    $revId = (int)($doc['current_effective_revision_id'] ?? 0);
    if ($revId <= 0) throw new DomainException('เอกสารยังไม่มี revision ที่มีผลบังคับใช้ — กำหนดให้รับทราบไม่ได้', 409);
    $cfg = doc_config($pdo);
    $dueAt = date('Y-m-d H:i:s', strtotime('+' . $cfg['ack_due_days'] . ' days'));
    $ins = $pdo->prepare('INSERT INTO document_acknowledgements (document_id, revision_id, user_id, status, method, due_at, assigned_by)
                          VALUES (?,?,?,\'pending\',\'read\',?,?)
                          ON DUPLICATE KEY UPDATE due_at = VALUES(due_at), assigned_by = VALUES(assigned_by)');
    $n = 0;
    foreach (array_unique(array_map('intval', $userIds)) as $u) {
        if ($u <= 0) continue;
        $chk = $pdo->prepare('SELECT id FROM users WHERE id = ? AND is_active = 1');
        $chk->execute([$u]);
        if (!$chk->fetchColumn()) continue;
        $ins->execute([$documentId, $revId, $u, $dueAt, $uid]);
        $n++;
    }
    if ($n === 0) throw new DomainException('ไม่พบผู้ใช้ที่เลือก');
    doc_activity($pdo, $documentId, $revId, 'ack_assigned', 'กำหนดให้รับทราบ ' . $n . ' คน', null, null, $uid);
    audit_log($pdo, 'document.ack.assign', 'document', $documentId, 'กำหนดให้รับทราบ ' . $n . ' คน (rev ' . $revId . ')', null, ['users' => array_values($userIds)], 'info');
    return ['id' => $documentId, 'assigned' => $n, 'revision_id' => $revId];
}

/**
 * ผู้ใช้รับทราบ revision ที่อ่าน
 * - รับทราบได้เฉพาะ revision ที่ "มีผล" เท่านั้น
 * - based_on_revision_id ต้องตรงกับ revision ที่มีผล ณ ตอน replay (กัน offline แล้ว rev เปลี่ยน)
 */
/**
 * ผู้ใช้รับทราบเอกสาร
 * $basedOnRevisionId บังคับต้องส่งมาเสมอ (offline queue อ้างอิง revision ที่อ่านจริง)
 * ถ้า revision ที่อ่านไม่ตรงกับฉบับที่มีผลล่าสุด -> 409 ให้เปิดอ่านใหม่
 */
function doc_ack_acknowledge(PDO $pdo, int $documentId, int $userId, string $method = 'read', ?int $basedOnRevisionId = null, string $notes = ''): array {
    $doc = doc_get($pdo, $documentId);
    $revId = (int)($doc['current_effective_revision_id'] ?? 0);
    if ($revId <= 0) throw new DomainException('เอกสารยังไม่มี revision ที่มีผลบังคับใช้', 409);
    if ($basedOnRevisionId === null || $basedOnRevisionId <= 0) {
        throw new DomainException('ต้องระบุ revision ที่อ่าน (based_on_revision_id) — ป้องกันการรับทราบผิดฉบับเมื่อ sync', 400);
    }
    if ($basedOnRevisionId !== $revId) {
        throw new DomainException('revision ที่คุณอ่านไม่ใช่ฉบับที่มีผลล่าสุดแล้ว — กรุณาเปิดอ่านฉบับล่าสุดและรับทราบใหม่', 409);
    }
    $rev = doc_rev_get($pdo, $revId);
    if ($rev['status'] !== 'effective') {
        throw new DomainException('รับทราบได้เฉพาะ revision ที่มีผลบังคับใช้ (สถานะ: ' . $rev['status'] . ')', 409);
    }
    $cfg = doc_config($pdo);
    $validMethods = array_column($cfg['ack_methods'], 'key');
    if (!in_array($method, $validMethods, true)) throw new DomainException('วิธีรับทราบไม่ถูกต้อง');
    if ($method === 'training' || $method === 'quiz') {
        throw new DomainException('การรับทราบผ่าน ' . $method . ' ต้องบันทึกผลจากการฝึกอบรม/แบบทดสอบเท่านั้น (ห้ามรับทราบแทน)', 409);
    }
    $ch = $pdo->prepare('SELECT * FROM document_acknowledgements WHERE revision_id = ? AND user_id = ?');
    $ch->execute([$revId, $userId]);
    $row = $ch->fetch(PDO::FETCH_ASSOC);
    $now = date('Y-m-d H:i:s');
    if (!$row) {
        $pdo->prepare('INSERT INTO document_acknowledgements (document_id, revision_id, user_id, status, method, based_on_revision_id, notes, due_at, acknowledged_at, assigned_by)
                       VALUES (?,?,?,\'acknowledged\',?,?,?,NULL,?,?)')
            ->execute([$documentId, $revId, $userId, $method, $revId, substr($notes, 0, 500) ?: null, $now, $userId]);
        $ackId = (int)$pdo->lastInsertId();
    } else {
        if ($row['status'] === 'acknowledged') {
            return ['id' => (int)$row['id'], 'status' => 'acknowledged', 'already' => true, 'revision_id' => $revId];
        }
        $pdo->prepare('UPDATE document_acknowledgements SET status = \'acknowledged\', method = ?, based_on_revision_id = ?, notes = ?, acknowledged_at = ?, exception_reason = NULL, updated_at = NOW() WHERE id = ?')
            ->execute([$method, $revId, substr($notes, 0, 500) ?: null, $now, (int)$row['id']]);
        $ackId = (int)$row['id'];
    }
    doc_activity($pdo, $documentId, $revId, 'acknowledged', 'ผู้ใช้ #' . $userId . ' รับทราบ rev.' . $rev['revision_no'] . ' (วิธี: ' . $method . ')', 'pending', 'acknowledged', $userId);
    audit_log($pdo, 'document.ack.acknowledge', 'document_acknowledgement', $ackId,
        'รับทราบเอกสาร ' . $doc['doc_no'] . ' rev.' . $rev['revision_no'], ['status' => $row['status'] ?? 'pending'],
        ['status' => 'acknowledged', 'method' => $method, 'user_id' => $userId], 'info');

    $prog = doc_ack_progress($pdo, $documentId, $revId);
    if ($prog['pending'] === 0) {
        doc_notify($pdo, 'document', 'ack_completed', [
            'doc_no' => $doc['doc_no'], 'title' => $doc['title'], 'revision_no' => $rev['revision_no'],
            'document_id' => $documentId, 'acked' => $prog['acknowledged'], 'total' => $prog['total'],
        ], ['roles' => [1, 2, 6], 'ref_type' => 'document', 'ref_id' => $documentId, 'source_user_id' => $userId]);
    }
    return ['id' => $ackId, 'status' => 'acknowledged', 'revision_id' => $revId, 'progress' => $prog];
}

function doc_ack_exception(PDO $pdo, int $ackId, string $reason, int $uid): array {
    $st = $pdo->prepare('SELECT * FROM document_acknowledgements WHERE id = ?');
    $st->execute([$ackId]);
    $row = $st->fetch(PDO::FETCH_ASSOC);
    if (!$row) throw new DomainException('ไม่พบรายการรับทราบ', 404);
    if ($row['status'] === 'acknowledged') throw new DomainException('รายการนี้รับทราบแล้ว — เปลี่ยนเป็น exception ไม่ได้', 409);
    if (trim($reason) === '') throw new DomainException('ต้องระบุเหตุผลที่ไม่สามารถปฏิบัติตาม');
    $pdo->prepare('UPDATE document_acknowledgements SET status = \'exception\', exception_reason = ?, updated_at = NOW() WHERE id = ?')
        ->execute([substr($reason, 0, 500), $ackId]);
    $doc = doc_get($pdo, (int)$row['document_id']);
    $u = $pdo->prepare('SELECT full_name FROM users WHERE id = ?');
    $u->execute([(int)$row['user_id']]);
    $uname = (string)($u->fetchColumn() ?: ('user#' . $row['user_id']));
    doc_activity($pdo, (int)$row['document_id'], (int)$row['revision_id'], 'ack_exception',
        $uname . ' แจ้งว่าไม่สามารถปฏิบัติตาม: ' . $reason, $row['status'], 'exception', $uid);
    audit_log($pdo, 'document.ack.exception', 'document_acknowledgement', $ackId,
        'มีผู้ไม่สามารถปฏิบัติตามเอกสาร ' . $doc['doc_no'], ['status' => $row['status']], ['status' => 'exception', 'reason' => $reason, 'user_id' => (int)$row['user_id']], 'warning');
    doc_notify($pdo, 'document', 'ack_exception', [
        'doc_no' => $doc['doc_no'], 'title' => $doc['title'], 'document_id' => (int)$row['document_id'],
        'user' => $uname, 'reason' => $reason,
    ], ['roles' => [1, 2, 6], 'exclude_users' => [$uid], 'ref_type' => 'document', 'ref_id' => (int)$row['document_id'],
        'source_user_id' => $uid, 'priority' => 'high']);
    return ['id' => $ackId, 'status' => 'exception'];
}

function doc_ack_progress(PDO $pdo, int $documentId, ?int $revId = null): array {
    if ($revId === null) {
        $doc = doc_get($pdo, $documentId);
        $revId = (int)($doc['current_effective_revision_id'] ?? 0);
    }
    if ($revId <= 0) return ['total' => 0, 'acknowledged' => 0, 'pending' => 0, 'exception' => 0, 'overdue' => 0, 'percent' => null, 'revision_id' => 0];
    $st = $pdo->prepare('SELECT
            COUNT(*) AS total,
            SUM(status = \'acknowledged\') AS acked,
            SUM(status = \'pending\') AS pending,
            SUM(status = \'exception\') AS exc,
            SUM(status = \'pending\' AND due_at IS NOT NULL AND due_at < NOW()) AS overdue
            FROM document_acknowledgements WHERE revision_id = ?');
    $st->execute([$revId]);
    $r = $st->fetch(PDO::FETCH_ASSOC) ?: [];
    $total = (int)($r['total'] ?? 0);
    $acked = (int)($r['acked'] ?? 0);
    $pending = (int)($r['pending'] ?? 0);
    return [
        'revision_id' => $revId, 'total' => $total, 'acknowledged' => $acked, 'pending' => $pending,
        'exception' => (int)($r['exc'] ?? 0), 'overdue' => (int)($r['overdue'] ?? 0),
        'percent' => $total > 0 ? round(($acked / $total) * 100, 1) : null,
    ];
}

function doc_ack_list(PDO $pdo, array $f = []): array {
    $where = ['1=1'];
    $val = [];
    if (!empty($f['document_id'])) { $where[] = 'a.document_id = ?'; $val[] = (int)$f['document_id']; }
    if (!empty($f['revision_id'])) { $where[] = 'a.revision_id = ?'; $val[] = (int)$f['revision_id']; }
    if (!empty($f['user_id'])) { $where[] = 'a.user_id = ?'; $val[] = (int)$f['user_id']; }
    if (!empty($f['status'])) { $where[] = 'a.status = ?'; $val[] = (string)$f['status']; }
    if (!empty($f['overdue'])) { $where[] = 'a.status = \'pending\' AND a.due_at IS NOT NULL AND a.due_at < NOW()'; }
    $limit = max(1, min(500, (int)($f['limit'] ?? 100)));
    $st = $pdo->prepare('SELECT a.*, d.doc_no, d.title AS doc_title, r.revision_no, u.full_name AS user_name, u.role_id
                         FROM document_acknowledgements a
                         JOIN controlled_documents d ON d.id = a.document_id
                         JOIN document_revisions r ON r.id = a.revision_id
                         LEFT JOIN users u ON u.id = a.user_id
                         WHERE ' . implode(' AND ', $where) . '
                         ORDER BY (a.status = \'pending\') DESC, a.due_at IS NULL, a.due_at ASC, a.id DESC LIMIT ' . $limit);
    $st->execute($val);
    return $st->fetchAll(PDO::FETCH_ASSOC);
}

function doc_ack_pending_for_user(PDO $pdo, int $userId, int $limit = 50): array {
    $st = $pdo->prepare('SELECT a.id, a.document_id, a.revision_id, a.due_at, d.doc_no, d.title, d.doc_type,
                                r.revision_no, r.effective_date, r.file_path, r.file_name,
                                (a.due_at IS NOT NULL AND a.due_at < NOW()) AS overdue
                         FROM document_acknowledgements a
                         JOIN controlled_documents d ON d.id = a.document_id
                         JOIN document_revisions r ON r.id = a.revision_id
                         WHERE a.user_id = ? AND a.status = \'pending\' AND r.status = \'effective\'
                         ORDER BY a.due_at IS NULL, a.due_at ASC LIMIT ' . max(1, min(200, $limit)));
    $st->execute([$userId]);
    return $st->fetchAll(PDO::FETCH_ASSOC);
}

