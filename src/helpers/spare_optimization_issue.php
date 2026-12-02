<?php
/* =============================================================================
 * 11) RESERVATIONS — a hold, never a stock movement
 * ========================================================================== */

/** Active (still-holding) reservations for a part. */
function spO_activeReservations(PDO $pdo, int $partId): array {
    $st = $pdo->prepare("SELECT r.*, u.full_name AS created_by_name, w.code AS warehouse_code
                         FROM spare_part_reservations r
                         LEFT JOIN users u ON u.id = r.created_by
                         LEFT JOIN spare_warehouses w ON w.id = r.warehouse_id
                         WHERE r.spare_part_id = ? AND r.status IN ('held','partially_consumed')
                         ORDER BY r.expires_at IS NULL, r.expires_at ASC, r.id ASC");
    $st->execute([$partId]);
    return $st->fetchAll(PDO::FETCH_ASSOC);
}

/**
 * Create a hold.
 *
 * Deliberately does NOT touch `spare_parts.stock_qty`. It only recomputes
 * `reserved_qty` (a derived cache) so availability math stays honest.
 */
function spO_reserve(PDO $pdo, array $cfg, array $input, int $userId): array {
    $partId = (int)($input['spare_part_id'] ?? 0);
    $qty = (float)($input['qty'] ?? 0);
    if ($partId <= 0) throw new DomainException('กรุณาระบุอะไหล่', 400);
    if ($qty <= 0) throw new DomainException('จำนวนที่จองต้องมากกว่า 0', 400);

    $st = $pdo->prepare('SELECT * FROM spare_parts WHERE id = ?');
    $st->execute([$partId]);
    $part = $st->fetch(PDO::FETCH_ASSOC);
    if (!$part) throw new DomainException("ไม่พบอะไหล่ #$partId", 404);

    $warehouseId = ($input['warehouse_id'] ?? null) !== null && $input['warehouse_id'] !== ''
        ? (int)$input['warehouse_id']
        : null;
    if ($warehouseId !== null) {
        $w = $pdo->prepare('SELECT code, is_quarantine, is_issue_point, is_active FROM spare_warehouses WHERE id = ?');
        $w->execute([$warehouseId]);
        $wh = $w->fetch(PDO::FETCH_ASSOC);
        if (!$wh) throw new DomainException("ไม่พบคลัง #$warehouseId", 404);
        if ((int)$wh['is_active'] !== 1) throw new DomainException("คลัง {$wh['code']} ไม่ได้เปิดใช้งาน", 409);
        if (spO_cfgBool($cfg, 'sp_warehouse_quarantine_blocks_issue', true) && (int)$wh['is_quarantine'] === 1) {
            throw new DomainException("คลัง {$wh['code']} เป็นคลังกักกัน — ไม่สามารถจองเพื่อเบิกได้", 409);
        }
    }

    $held = spO_heldQty($pdo, $partId);
    $reservedNow = $held['qty'];
    $onHand = (float)$part['stock_qty'];
    $available = $onHand - $reservedNow;

    if (!spO_cfgBool($cfg, 'sp_reservation_overdraw', false) && $qty > $available + 0.0001) {
        throw new DomainException(
            "จองไม่ได้: คงเหลือที่ใช้ได้ $available (สต็อก $onHand − จองอยู่ $reservedNow) แต่ขอ $qty — "
            . 'ตรวจสอบ/ซิงก์ Sage ก่อน หรือขออนุมัติให้จองเกิน',
            409
        );
    }

    $days = spO_cfgInt($cfg, 'sp_reservation_default_days', 30);
    $neededBy = trim((string)($input['needed_by'] ?? ''));
    if ($neededBy !== '' && !preg_match('/^\d{4}-\d{2}-\d{2}$/', $neededBy)) {
        throw new DomainException("วันที่ต้องการ '$neededBy' ไม่ถูกต้อง (ต้องเป็น YYYY-MM-DD)", 400);
    }
    $expiresAt = trim((string)($input['expires_at'] ?? ''));
    if ($expiresAt === '') {
        $expiresAt = date('Y-m-d H:i:s', strtotime("+{$days} days"));
    } else {
        $ts = strtotime($expiresAt);
        if ($ts === false) throw new DomainException("วันหมดอายุการจอง '$expiresAt' ไม่ถูกต้อง", 400);
        $expiresAt = date('Y-m-d H:i:s', $ts);
    }

    $reservationNo = 'RSV-' . date('ymd') . '-' . strtoupper(substr(bin2hex(random_bytes(3)), 0, 5));
    $sourceType = (string)($input['source_type'] ?? 'work_order');
    if (!in_array($sourceType, ['work_order', 'pm', 'project', 'other'], true)) {
        throw new DomainException("ประเภทงานอ้างอิง '$sourceType' ไม่ถูกต้อง", 400);
    }

    $pdo->beginTransaction();
    try {
        $ins = $pdo->prepare("INSERT INTO spare_part_reservations
            (reservation_no, spare_part_id, warehouse_id, source_type, source_id, source_no, qty, status,
             needed_by, expires_at, note, created_by)
            VALUES (?,?,?,?,?,?,?, 'held', ?,?,?,?)");
        $ins->execute([
            $reservationNo, $partId, $warehouseId, $sourceType,
            ($input['source_id'] ?? null) !== null && $input['source_id'] !== '' ? (int)$input['source_id'] : null,
            mb_substr((string)($input['source_no'] ?? ''), 0, 50) ?: null,
            $qty, $neededBy !== '' ? $neededBy : null, $expiresAt,
            mb_substr((string)($input['note'] ?? ''), 0, 500) ?: null, $userId ?: null,
        ]);
        $id = (int)$pdo->lastInsertId();
        $pdo->prepare("INSERT INTO spare_part_reservation_events
            (reservation_id, action, from_status, to_status, qty, description, performed_by)
            VALUES (?, 'create', NULL, 'held', ?, ?, ?)")
            ->execute([$id, $qty, 'สร้างการจอง (ไม่หักสต็อก — เป็นการกันไว้เท่านั้น)', $userId ?: null]);
        $pdo->commit();
    } catch (Throwable $e) {
        if ($pdo->inTransaction()) $pdo->rollBack();
        throw $e;
    }

    spO_recomputeReservedQty($pdo, $partId);
    $availStmt = $pdo->prepare('SELECT stock_qty, reserved_qty FROM spare_parts WHERE id = ?');
    $availStmt->execute([$partId]);
    $avail = $availStmt->fetch(PDO::FETCH_ASSOC) ?: ['stock_qty' => 0, 'reserved_qty' => 0];
    $availableAfter = spO_r((float)$avail['stock_qty'] - (float)$avail['reserved_qty']);

    audit_log($pdo, 'SPARE_RESERVATION_CREATE', 'spare_part_reservations', $id,
        "จองอะไหล่ {$part['code']} จำนวน $qty", null, [
            'part' => $part['code'], 'qty' => $qty, 'source_type' => $sourceType, 'source_no' => $input['source_no'] ?? null,
        ]);

    spO_notify($pdo, SPO_MODULE, 'reservation_created', [
        'reservation_no' => $reservationNo,
        'part_name'      => $part['name'],
        'part_code'      => $part['code'],
        'qty'            => (string)$qty,
        'unit'           => (string)($part['unit'] ?? 'หน่วย'),
        'source_no'      => (string)($input['source_no'] ?? '-'),
        'available'      => (string)$availableAfter,
    ], ['ref_type' => 'spare_part_reservations', 'ref_id' => $id, 'source_user_id' => $userId]);

    return [
        'id' => $id, 'reservation_no' => $reservationNo, 'status' => 'held',
        'qty' => $qty, 'available_after' => $availableAfter,
        'note' => 'การจองเป็นการกันสต็อก (hold) ไม่ใช่การตัดสต็อก — สต็อก Sage ลดจริงเมื่อเบิกจ่ายเท่านั้น',
    ];
}

/** Release a hold. The only states that can be released are active ones. */
function spO_reservationRelease(PDO $pdo, array $cfg, int $id, array $input, int $userId): array {
    $st = $pdo->prepare('SELECT * FROM spare_part_reservations WHERE id = ?');
    $st->execute([$id]);
    $row = $st->fetch(PDO::FETCH_ASSOC);
    if (!$row) throw new DomainException("ไม่พบการจอง #$id", 404);
    if (!in_array((string)$row['status'], SPO_RES_ACTIVE, true)) {
        throw new DomainException("ปล่อยการจองไม่ได้ — สถานะปัจจุบันคือ {$row['status']}", 409);
    }
    $reason = trim((string)($input['reason'] ?? ''));
    if ($reason === '') throw new DomainException('กรุณาระบุเหตุผลที่ปล่อยการจอง', 400);

    $pdo->beginTransaction();
    try {
        $pdo->prepare("UPDATE spare_part_reservations
                       SET status = 'released', released_by = ?, released_at = NOW(), release_reason = ?
                       WHERE id = ?")
            ->execute([$userId ?: null, mb_substr($reason, 0, 500), $id]);
        $pdo->prepare("INSERT INTO spare_part_reservation_events
            (reservation_id, action, from_status, to_status, qty, description, performed_by)
            VALUES (?, 'release', ?, 'released', ?, ?, ?)")
            ->execute([$id, $row['status'], (float)$row['qty'], mb_substr($reason, 0, 500), $userId ?: null]);
        $pdo->commit();
    } catch (Throwable $e) {
        if ($pdo->inTransaction()) $pdo->rollBack();
        throw $e;
    }

    spO_recomputeReservedQty($pdo, (int)$row['spare_part_id']);
    audit_log($pdo, 'SPARE_RESERVATION_RELEASE', 'spare_part_reservations', $id,
        "ปล่อยการจอง {$row['reservation_no']}", ['status' => $row['status']], ['status' => 'released', 'reason' => $reason]);

    spO_notify($pdo, SPO_MODULE, 'reservation_released', [
        'reservation_no' => (string)$row['reservation_no'],
        'qty'            => (string)$row['qty'],
        'reason'         => $reason,
    ], ['ref_type' => 'spare_part_reservations', 'ref_id' => $id, 'source_user_id' => $userId]);

    return ['id' => $id, 'status' => 'released'];
}

/** Record consumption against a hold (issued stock). Does not itself move stock. */
function spO_reservationConsume(PDO $pdo, array $cfg, int $id, float $qty, array $input, int $userId): array {
    if ($qty <= 0) throw new DomainException('จำนวนที่ใช้ต้องมากกว่า 0', 400);
    $st = $pdo->prepare('SELECT * FROM spare_part_reservations WHERE id = ?');
    $st->execute([$id]);
    $row = $st->fetch(PDO::FETCH_ASSOC);
    if (!$row) throw new DomainException("ไม่พบการจอง #$id", 404);
    if (!in_array((string)$row['status'], SPO_RES_ACTIVE, true)) {
        throw new DomainException("ใช้การจองไม่ได้ — สถานะปัจจุบันคือ {$row['status']}", 409);
    }
    $remaining = (float)$row['qty'] - (float)$row['qty_consumed'];
    if ($qty > $remaining + 0.0001) {
        throw new DomainException("ใช้ได้ไม่เกิน $remaining (การจองเหลือ)", 409);
    }
    $consumed = (float)$row['qty_consumed'] + $qty;
    $newStatus = $consumed + 0.0001 >= (float)$row['qty'] ? 'consumed' : 'partially_consumed';

    $pdo->beginTransaction();
    try {
        $pdo->prepare('UPDATE spare_part_reservations SET qty_consumed = ?, status = ? WHERE id = ?')
            ->execute([$consumed, $newStatus, $id]);
        $pdo->prepare("INSERT INTO spare_part_reservation_events
            (reservation_id, action, from_status, to_status, qty, description, performed_by)
            VALUES (?, 'consume', ?, ?, ?, ?, ?)")
            ->execute([$id, $row['status'], $newStatus, $qty, mb_substr((string)($input['note'] ?? 'ใช้ตามการจอง'), 0, 500), $userId ?: null]);
        $pdo->commit();
    } catch (Throwable $e) {
        if ($pdo->inTransaction()) $pdo->rollBack();
        throw $e;
    }

    spO_recomputeReservedQty($pdo, (int)$row['spare_part_id']);
    audit_log($pdo, 'SPARE_RESERVATION_CONSUME', 'spare_part_reservations', $id,
        "ใช้การจอง {$row['reservation_no']} จำนวน $qty", ['status' => $row['status']], ['status' => $newStatus]);

    return ['id' => $id, 'status' => $newStatus, 'qty_consumed' => $consumed, 'remaining' => spO_r((float)$row['qty'] - $consumed)];
}

/** Expire stale holds. Never deletes — flips status and records why. */
function spO_expireReservations(PDO $pdo, array $cfg, int $userId = 0): array {
    if (!spO_cfgBool($cfg, 'sp_reservation_auto_expire', true)) {
        return ['expired' => 0, 'skipped' => true];
    }
    $st = $pdo->prepare("SELECT id, reservation_no, spare_part_id, status FROM spare_part_reservations
                         WHERE status IN ('held','partially_consumed') AND expires_at IS NOT NULL AND expires_at < NOW()");
    $st->execute();
    $rows = $st->fetchAll(PDO::FETCH_ASSOC);
    $parts = [];
    $n = 0;
    foreach ($rows as $r) {
        $pdo->prepare("UPDATE spare_part_reservations SET status = 'expired', released_at = NOW(), release_reason = ? WHERE id = ?")
            ->execute(['หมดอายุอัตโนมัติ', (int)$r['id']]);
        $pdo->prepare("INSERT INTO spare_part_reservation_events
            (reservation_id, action, from_status, to_status, qty, description, performed_by)
            VALUES (?, 'expire', ?, 'expired', NULL, ?, ?)")
            ->execute([(int)$r['id'], $r['status'], 'หมดอายุตามกำหนดเวลา', $userId ?: null]);
        $parts[(int)$r['spare_part_id']] = true;
        $n++;
        spO_notify($pdo, SPO_MODULE, 'reservation_expired', [
            'reservation_no' => (string)$r['reservation_no'],
        ], ['ref_type' => 'spare_part_reservations', 'ref_id' => (int)$r['id']]);
    }
    foreach (array_keys($parts) as $pid) {
        spO_recomputeReservedQty($pdo, $pid);
    }
    if ($n > 0) {
        audit_log($pdo, 'SPARE_RESERVATION_EXPIRE', 'spare_part_reservations', '', "ปล่อยการจองหมดอายุ $n รายการ", null, null, 'warning');
    }
    return ['expired' => $n, 'skipped' => false];
}

/* =============================================================================
 * 12) MATERIAL READINESS
 * ========================================================================== */

/**
 * Is there enough of each part to start this job?
 *
 * Accepts EITHER a spare-issue-request id OR a work-order id, because a planner
 * thinks in work orders while the material list lives on the request.
 *
 * Readiness is advisory: it reports what the last-known Sage position implies.
 * It never blocks, reserves, or moves stock on its own.
 */
function spO_readiness(PDO $pdo, array $cfg, int $jobId): array {
    if ($jobId <= 0) throw new DomainException('กรุณาระบุ work order หรือ request', 400);

    $req = $pdo->prepare('SELECT id, work_order_id, work_order_no, status FROM spare_issue_requests WHERE id = ?');
    $req->execute([$jobId]);
    $request = $req->fetch(PDO::FETCH_ASSOC);
    if (!$request) {
        $byWo = $pdo->prepare('SELECT id, work_order_id, work_order_no, status FROM spare_issue_requests
                               WHERE work_order_id = ? ORDER BY id DESC LIMIT 1');
        $byWo->execute([$jobId]);
        $request = $byWo->fetch(PDO::FETCH_ASSOC);
    }
    if (!$request) {
        return [
            'work_order_id' => $jobId,
            'request_id'    => null,
            'request_status'=> null,
            'overall'       => 'unknown',
            'counts'        => ['ready' => 0, 'partial' => 0, 'short' => 0],
            'items'         => [],
            'note'          => 'ไม่พบใบขอเบิกอะไหล่ (spare issue request) ของงานนี้ — ยังประเมินความพร้อมไม่ได้',
        ];
    }

    $requestId = (int)$request['id'];
    $st = $pdo->prepare("SELECT si.*, p.code, p.name, p.unit, p.stock_qty, p.reserved_qty, p.unit_price,
                                p.last_synced_at, p.safety_stock, p.location,
                                COALESCE(r.held, 0) AS reserved_from_ledger
                         FROM spare_issue_request_items si
                         JOIN spare_parts p ON p.id = si.spare_part_id
                         LEFT JOIN (
                             SELECT spare_part_id, SUM(GREATEST(qty - qty_consumed, 0)) AS held
                             FROM spare_part_reservations WHERE status IN ('held','partially_consumed')
                             GROUP BY spare_part_id
                         ) r ON r.spare_part_id = p.id
                         WHERE si.request_id = ?");
    $st->execute([$requestId]);
    $rows = $st->fetchAll(PDO::FETCH_ASSOC);

    $items = [];
    $ready = 0;
    $partial = 0;
    $short = 0;
    foreach ($rows as $r) {
        $need = (float)$r['qty'];
        $onHand = (float)$r['stock_qty'];
        $reserved = (float)$r['reserved_from_ledger'];
        $available = spO_r($onHand - $reserved);
        $covered = min($need, max(0, $available));
        $gap = spO_r(max(0, $need - $available));
        $stale = spO_isStale(['last_synced_at' => $r['last_synced_at']], $cfg);
        if ($gap <= 0.0001) {
            $state = 'ready';
            $ready++;
        } elseif ($covered > 0) {
            $state = 'partial';
            $partial++;
        } else {
            $state = 'short';
            $short++;
        }
        $items[] = [
            'spare_part_id'   => (int)$r['spare_part_id'],
            'part_code'       => $r['part_code'] ?: $r['code'],
            'part_name'       => $r['part_name'] ?: $r['name'],
            'unit'            => $r['unit'],
            'required'        => spO_r($need),
            'issued_qty'      => spO_r((float)($r['issued_qty'] ?? 0)),
            'returned_qty'    => spO_r((float)($r['returned_qty'] ?? 0)),
            'outstanding'     => spO_r(max(0, $need - (float)($r['issued_qty'] ?? 0) + (float)($r['returned_qty'] ?? 0))),
            'on_hand'         => spO_r($onHand),
            'reserved'        => spO_r($reserved),
            'available'       => $available,
            'covered'         => $covered,
            'gap'             => $gap,
            'state'           => $state,
            'location'        => $r['location'],
            'as_of'           => $r['last_synced_at'],
            'last_known_data' => $stale,
        ];
    }

    $overall = $short > 0 ? 'not_ready' : ($partial > 0 ? 'partial' : ($rows ? 'ready' : 'unknown'));
    return [
        'work_order_id' => (int)$request['work_order_id'],
        'request_id'    => $requestId,
        'request_status'=> $request['status'],
        'overall'       => $overall,
        'counts'        => ['ready' => $ready, 'partial' => $partial, 'short' => $short],
        'items'         => $items,
        'note'          => 'อ้างอิงจากสต็อกค่าล่าสุดจาก Sage 300 (Last known data) — ต้องตรวจสอบก่อนเริ่มงานจริง',
    ];
}

/* =============================================================================
 * 13) DASHBOARD / ANALYTICS / DATA QUALITY
 * ========================================================================== */

/**
 * How many parts currently clear the REAL reliability bar (enough movements,
 * enough time span, inside the window).
 *
 * This single number decides whether derived min/max and EOQ may be offered at
 * all, so the dashboard and the data-quality report ask the same question
 * instead of each inventing a proxy.
 */
function spO_reliableDemandCount(PDO $pdo, array $cfg): int {
    $windowDays = spO_cfgInt($cfg, 'sp_demand_window_days', 365);
    $minMovements = spO_cfgInt($cfg, 'sp_demand_min_movements', 3);
    $minSpan = spO_cfgInt($cfg, 'sp_demand_min_days_span', 90);
    $since = date('Y-m-d H:i:s', time() - $windowDays * 86400);
    $st = $pdo->prepare("SELECT COUNT(*) FROM (
            SELECT spare_part_id
            FROM spare_part_transactions
            WHERE created_at >= ?
            GROUP BY spare_part_id
            HAVING COUNT(*) >= ?
               AND TIMESTAMPDIFF(DAY, MIN(COALESCE(movement_date, DATE(created_at))),
                                         MAX(COALESCE(movement_date, DATE(created_at)))) + 1 >= ?
        ) d");
    $st->execute([$since, $minMovements, $minSpan]);
    return (int)$st->fetchColumn();
}

/** Headline numbers for the optimization page. */
function spO_dashboard(PDO $pdo, array $cfg): array {
    $windowDays = spO_cfgInt($cfg, 'sp_demand_window_days', 365);
    $since = date('Y-m-d H:i:s', time() - $windowDays * 86400);

    $p = $pdo->query("SELECT COUNT(*) AS n, COALESCE(SUM(stock_qty * unit_price), 0) AS value,
                             COALESCE(SUM(CASE WHEN stock_qty <= 0 THEN 1 ELSE 0 END), 0) AS no_stock
                      FROM spare_parts");
    $base = $p ? $p->fetch(PDO::FETCH_ASSOC) : ['n' => 0, 'value' => 0, 'no_stock' => 0];

    $res = $pdo->query("SELECT COUNT(*) AS n FROM spare_part_reservations WHERE status IN ('held','partially_consumed')");
    $activeReservations = (int)(($res ? $res->fetchColumn() : 0) ?: 0);

    $led = $pdo->query("SELECT COUNT(*) AS n FROM spare_part_transactions");
    $ledgerRows = (int)(($led ? $led->fetchColumn() : 0) ?: 0);
    $ledSince = $pdo->prepare("SELECT COUNT(*) FROM spare_part_transactions WHERE created_at >= ?");
    $ledSince->execute([$since]);
    $ledgerWindow = (int)$ledSince->fetchColumn();
    $partsReliable = spO_reliableDemandCount($pdo, $cfg);

    $crit = $pdo->query("SELECT level, COUNT(*) AS n FROM spare_part_criticality WHERE is_current = 1 GROUP BY level");
    $critCounts = ['A' => 0, 'B' => 0, 'C' => 0, 'D' => 0];
    foreach (($crit ? $crit->fetchAll(PDO::FETCH_ASSOC) : []) as $r) {
        $critCounts[(string)$r['level']] = (int)$r['n'];
    }

    $abc = $pdo->query("SELECT COALESCE(abc_class, '?') AS c, COUNT(*) AS n, COALESCE(SUM(stock_qty * unit_price), 0) AS v
                        FROM spare_parts GROUP BY abc_class");
    $abcCounts = [];
    foreach (($abc ? $abc->fetchAll(PDO::FETCH_ASSOC) : []) as $r) {
        $abcCounts[(string)$r['c']] = ['count' => (int)$r['n'], 'value' => spO_r((float)$r['v'], 2)];
    }

    $stale = 0;
    $st = $pdo->query('SELECT last_synced_at FROM spare_parts');
    foreach (($st ? $st->fetchAll(PDO::FETCH_ASSOC) : []) as $r) {
        if (spO_isStale($r, $cfg)) $stale++;
    }

    $runs = $pdo->query("SELECT id, run_no, scope, status, started_at, finished_at, parts_analyzed,
                                parts_with_reliable_demand
                         FROM spare_optimization_runs ORDER BY id DESC LIMIT 5");
    $recentRuns = $runs ? $runs->fetchAll(PDO::FETCH_ASSOC) : [];

    return [
        'parts_total'          => (int)$base['n'],
        'stock_value_total'    => spO_r((float)$base['value'], 2),
        'parts_no_stock'       => (int)$base['no_stock'],
        'active_reservations'  => $activeReservations,
        'reserved_value'       => spO_r((float)($pdo->query("SELECT COALESCE(SUM(reserved_qty * unit_price), 0) FROM spare_parts")->fetchColumn() ?: 0), 2),
        'criticality_counts'   => $critCounts,
        'abc_counts'           => $abcCounts,
        'stale_parts'          => $stale,
        'ledger_rows_total'    => $ledgerRows,
        'ledger_rows_in_window'=> $ledgerWindow,
        'parts_with_reliable_demand' => $partsReliable,
        'demand_data_state'    => $ledgerRows === 0
            ? 'ไม่มีข้อมูลการเคลื่อนไหวเลย — ยังคำนวณความต้องการ/EOQ ไม่ได้ (ต้องเริ่มบันทึก ledger)'
            : ($partsReliable === 0
                ? "มี ledger $ledgerWindow แถวในหน้าต่าง แต่ยังไม่มีอะไหล่ที่ผ่านเกณฑ์ความน่าเชื่อถือ — ความต้องการ/EOQ ยังไม่คำนวณ"
                : "มีอะไหล่ที่ผ่านเกณฑ์ความน่าเชื่อถือ $partsReliable รายการ — คำนวณ Min/Max ได้เฉพาะรายการเหล่านี้"),
        'recent_runs'          => $recentRuns,
        'guards'               => spO_guards($cfg),
    ];
}

/** Aggregated analytics for a scope, with the inputs recorded for auditability. */
function spO_analytics(PDO $pdo, array $cfg, array $opts = []): array {
    $scope = (string)($opts['scope'] ?? 'full');
    $abc = spO_abcClassification($pdo, $cfg, $opts['category'] ?? null);
    $obsolescence = spO_obsolescence($pdo, $cfg, ['limit' => 100]);
    $demand = $pdo->query("SELECT COUNT(DISTINCT spare_part_id) AS n FROM spare_part_transactions");
    $partsWithMovement = (int)(($demand ? $demand->fetchColumn() : 0) ?: 0);
    $partsTotal = (int)$pdo->query('SELECT COUNT(*) FROM spare_parts')->fetchColumn();
    $partsReliable = spO_reliableDemandCount($pdo, $cfg);

    return [
        'scope'              => $scope,
        'generated_at'       => date('Y-m-d H:i:s'),
        'abc'                => $abc,
        'obsolescence'       => $obsolescence,
        'parts_total'        => $partsTotal,
        'parts_with_movement'=> $partsWithMovement,
        'parts_reliable'     => $partsReliable,
        'can_answer'         => [
            'minmax' => $partsReliable > 0,
            'eoq'    => $partsReliable > 0,
            'abc'    => true,
            'obsolescence' => true,
        ],
        'inputs'             => [
            'demand_window_days'     => spO_cfgInt($cfg, 'sp_demand_window_days', 365),
            'demand_min_movements'   => spO_cfgInt($cfg, 'sp_demand_min_movements', 3),
            'demand_min_days_span'   => spO_cfgInt($cfg, 'sp_demand_min_days_span', 90),
            'abc_a_pct'              => spO_cfgFloat($cfg, 'sp_abc_a_pct', 80.0),
            'abc_b_pct'              => spO_cfgFloat($cfg, 'sp_abc_b_pct', 95.0),
            'slow_moving_days'       => spO_cfgInt($cfg, 'sp_slow_moving_days', 180),
            'dead_stock_days'        => spO_cfgInt($cfg, 'sp_dead_stock_days', 365),
            'stale_sync_hours'       => spO_cfgInt($cfg, 'sp_stale_sync_hours', 24),
            'source'                 => 'spare_part_transactions (CMMS movement ledger) + spare_parts (Sage cache)',
        ],
        'guards'             => spO_guards($cfg),
    ];
}

/** Honest data-quality report — what this module can and cannot answer today. */
function spO_dataQuality(PDO $pdo, array $cfg): array {
    $issues = [];
    $p = $pdo->query("SELECT
            COUNT(*) AS total,
            SUM(CASE WHEN sage_item_no IS NULL OR sage_item_no = '' THEN 1 ELSE 0 END) AS no_sage_item,
            SUM(CASE WHEN unit_price <= 0 THEN 1 ELSE 0 END) AS no_price,
            SUM(CASE WHEN TRIM(COALESCE(location,'')) = '' THEN 1 ELSE 0 END) AS no_location,
            SUM(CASE WHEN minmax_policy = 'unset' THEN 1 ELSE 0 END) AS policy_unset,
            SUM(CASE WHEN min_stock > max_stock THEN 1 ELSE 0 END) AS min_gt_max
        FROM spare_parts");
    $b = $p ? $p->fetch(PDO::FETCH_ASSOC) : [];

    $ledger = (int)$pdo->query('SELECT COUNT(*) FROM spare_part_transactions')->fetchColumn();
    $withMovement = (int)$pdo->query('SELECT COUNT(DISTINCT spare_part_id) FROM spare_part_transactions')->fetchColumn();

    // How many parts clear the REAL reliability bar — this is what decides
    // whether a derived min/max or EOQ may be offered at all.
    $windowDays = spO_cfgInt($cfg, 'sp_demand_window_days', 365);
    $minMovements = spO_cfgInt($cfg, 'sp_demand_min_movements', 3);
    $minSpan = spO_cfgInt($cfg, 'sp_demand_min_days_span', 90);
    $partsReliable = spO_reliableDemandCount($pdo, $cfg);

    if ($ledger === 0) {
        $issues[] = [
            'severity' => 'blocker',
            'code'     => 'no_ledger',
            'message'  => 'ไม่มีรายการเคลื่อนไหวใน ledger เลย — คำนวณความต้องการจริง / EOQ / reorder point ไม่ได้ทั้งหมด',
            'fix'      => 'เริ่มบันทึกการเคลื่อนไหวผ่าน spO_recordMovement() ในทุก path ที่จ่าย/รับ/ตัดสต็อก',
        ];
    }
    if ((int)($b['no_price'] ?? 0) > 0) {
        $issues[] = ['severity' => 'warning', 'code' => 'no_price',
            'message' => (int)$b['no_price'] . ' รายการไม่มีราคาต่อหน่วยจาก Sage (avg_cost = 0) — คำนวณ EOQ ไม่ได้',
            'fix' => 'ซิงก์ราคาจาก Sage 300 (Sage300Service::getItemMaster)'];
    }
    if ((int)($b['no_location'] ?? 0) > 0) {
        $issues[] = ['severity' => 'warning', 'code' => 'no_location',
            'message' => (int)$b['no_location'] . ' รายการไม่มีรหัสคลัง — ซิงก์คลังไม่ครบ', 'fix' => 'รันการซิงก์ Sage ใหม่'];
    }
    if ((int)($b['min_gt_max'] ?? 0) > 0) {
        $issues[] = ['severity' => 'error', 'code' => 'min_gt_max',
            'message' => (int)$b['min_gt_max'] . ' รายการมี min_stock > max_stock (ผิดกฎ)', 'fix' => 'แก้ไขผ่านหน้า Min/Max พร้อมเหตุผล'];
    }
    if ((int)($b['policy_unset'] ?? 0) > 0) {
        $issues[] = ['severity' => 'info', 'code' => 'policy_unset',
            'message' => (int)$b['policy_unset'] . ' รายการยังไม่เคยตั้งนโยบาย Min/Max', 'fix' => 'ทบทวนและบันทึก Min/Max'];
    }
    if ($partsReliable === 0 && $ledger > 0) {
        $issues[] = ['severity' => 'warning', 'code' => 'no_reliable_demand',
            'message' => "มี ledger $ledger แถว แต่ยังไม่มีอะไหล่รายใดที่ผ่านเกณฑ์ความน่าเชื่อถือ "
                . "(>= $minMovements ครั้ง และครอบคลุม >= $minSpan วัน) — ยังคำนวณ Min/Max/EOQ ไม่ได้",
            'fix' => 'ให้ระบบบันทึก ledger ต่อเนื่องจนกว่าจะผ่านเกณฑ์'];
    }

    return [
        'parts_total'            => (int)($b['total'] ?? 0),
        'parts_with_sage_item'   => (int)$b['total'] - (int)($b['no_sage_item'] ?? 0),
        'parts_without_price'    => (int)($b['no_price'] ?? 0),
        'parts_without_location' => (int)($b['no_location'] ?? 0),
        'parts_policy_unset'     => (int)($b['policy_unset'] ?? 0),
        'parts_min_gt_max'       => (int)($b['min_gt_max'] ?? 0),
        'ledger_rows'            => $ledger,
        'parts_with_movement'    => $withMovement,
        'parts_with_reliable_demand' => $partsReliable,
        'reliability_criteria'   => [
            'window_days'   => $windowDays,
            'min_movements' => $minMovements,
            'min_days_span' => $minSpan,
        ],
        'issues'                 => $issues,
        'can_answer' => [
            'stock_position_and_risk'   => true,
            'abc_classification'        => true,
            'slow_and_dead_stock_review'=> true,
            'criticality_manual'        => true,
            'reservations_and_readiness'=> true,
            'demand_from_real_history'  => $ledger > 0,
            'derived_minmax'            => $partsReliable > 0,
            'eoq'                       => $partsReliable > 0,
        ],
    ];
}

/* =============================================================================
 * 14) RUNS
 * ========================================================================== */

/** Start an analysis run and record exactly which inputs it used. */
function spO_runStart(PDO $pdo, array $cfg, string $scope, int $userId): array {
    $scope = (string)$scope;
    if (!in_array($scope, ['full', 'category', 'warehouse', 'criticality', 'minmax', 'abc', 'obsolescence'], true)) {
        throw new DomainException("ขอบเขตการวิเคราะห์ '$scope' ไม่ถูกต้อง", 400);
    }
    $runNo = 'SOR-' . date('ymdHis') . '-' . strtoupper(substr(bin2hex(random_bytes(2)), 0, 4));
    $inputs = [
        'thresholds'  => [
            'demand_window_days'   => spO_cfgInt($cfg, 'sp_demand_window_days', 365),
            'demand_min_movements' => spO_cfgInt($cfg, 'sp_demand_min_movements', 3),
            'demand_min_days_span' => spO_cfgInt($cfg, 'sp_demand_min_days_span', 90),
            'abc_a_pct'            => spO_cfgFloat($cfg, 'sp_abc_a_pct', 80.0),
            'abc_b_pct'            => spO_cfgFloat($cfg, 'sp_abc_b_pct', 95.0),
            'slow_moving_days'     => spO_cfgInt($cfg, 'sp_slow_moving_days', 180),
            'dead_stock_days'      => spO_cfgInt($cfg, 'sp_dead_stock_days', 365),
            'stale_sync_hours'     => spO_cfgInt($cfg, 'sp_stale_sync_hours', 24),
        ],
        'sources'     => ['spare_parts', 'spare_part_transactions', 'spare_part_reservations', 'spare_part_criticality'],
        'guards'      => spO_guards($cfg),
        'scope'       => $scope,
    ];
    // status = 'running' — a run is only 'ok' once spO_runFinish() lands, so an
    // interrupted run can never be mistaken for a completed analysis.
    $pdo->prepare("INSERT INTO spare_optimization_runs (run_no, scope, inputs_json, status, triggered_by, started_at)
                   VALUES (?,?,?, 'running', ?, NOW())")
        ->execute([$runNo, $scope, json_encode($inputs, JSON_UNESCAPED_UNICODE), $userId ?: null]);
    return ['id' => (int)$pdo->lastInsertId(), 'run_no' => $runNo, 'inputs' => $inputs];
}

/** Mark runs that never finished (process died mid-analysis) as failed. */
function spO_reapStaleRuns(PDO $pdo, int $olderThanMinutes = 60): int {
    $st = $pdo->prepare("UPDATE spare_optimization_runs
                         SET status = 'failed', finished_at = NOW(), note = 'วิเคราะห์ไม่เสร็จสมบูรณ์ (process จบก่อนบันทึกผล)'
                         WHERE status = 'running' AND started_at < (NOW() - INTERVAL ? MINUTE)");
    $st->execute([$olderThanMinutes]);
    return $st->rowCount();
}

/** Finish a run with its findings. */
function spO_runFinish(PDO $pdo, int $runId, array $findings, string $status = 'ok'): void {
    $pdo->prepare("UPDATE spare_optimization_runs
                   SET parts_analyzed = ?, parts_with_reliable_demand = ?, total_value = ?,
                       suggested_order_value = ?, findings_json = ?, status = ?,
                       finished_at = NOW(), duration_ms = TIMESTAMPDIFF(MICROSECOND, started_at, NOW()) / 1000
                   WHERE id = ?")
        ->execute([
            (int)($findings['parts_analyzed'] ?? 0),
            (int)($findings['parts_with_reliable_demand'] ?? 0),
            spO_r((float)($findings['total_value'] ?? 0), 2),
            spO_r((float)($findings['suggested_order_value'] ?? 0), 2),
            json_encode($findings, JSON_UNESCAPED_UNICODE),
            in_array($status, ['ok', 'partial', 'failed'], true) ? $status : 'ok',
            $runId,
        ]);
}

/* =============================================================================
 * 15) EXPORT
 * ========================================================================== */

/** Flat rows for CSV export — same predicates as the screen, no extra numbers. */
function spO_exportRows(PDO $pdo, array $cfg, array $opts = []): array {
    $res = spO_availabilityRows($pdo, $cfg, [
        'limit' => (int)($opts['limit'] ?? 5000),
        'search' => $opts['search'] ?? '',
        'status' => $opts['status'] ?? '',
        'category' => $opts['category'] ?? '',
        'sort' => $opts['sort'] ?? 'code',
    ]);
    $out = [];
    foreach ($res['rows'] as $r) {
        $a = $r['availability'];
        $out[] = [
            'code'        => $r['code'],
            'name'        => $r['name'],
            'category'    => $r['category'],
            'unit'        => $r['unit'],
            'location'    => $r['location'],
            'abc_class'   => $r['abc_class'],
            'criticality' => $a['criticality_level'],
            'on_hand'     => $a['on_hand'],
            'reserved'    => $a['reserved'],
            'available'   => $a['available'],
            'min_stock'   => $a['min_stock'],
            'max_stock'   => $a['max_stock'],
            'safety_stock'=> $a['safety_stock'],
            'reorder_point' => $a['reorder_point'],
            'reorder_source' => $a['reorder_point_source'],
            'shortfall'   => $a['shortfall'],
            'status'      => $a['status'],
            'risk_level'  => $a['risk_level'],
            'unit_price'  => $r['unit_price'],
            'stock_value' => $r['stock_value'],
            'as_of'       => $a['as_of'],
            'last_known_data' => $a['last_known_data'] ? 'Y' : 'N',
        ];
    }
    return $out;
}

/* =============================================================================
 * 16) NOTIFICATIONS
 * ========================================================================== */

/**
 * Send a Phase 33 notification through the shared notification pipeline.
 * Best-effort: a notification failure must never break the business action.
 */
function spO_notify(PDO $pdo, string $module, string $event, array $vars, array $opts = []): void {
    try {
        if (!class_exists('NotificationCenterService')) {
            $f = __DIR__ . '/../services/NotificationCenterService.php';
            if (file_exists($f)) require_once $f;
        }
        if (!class_exists('NotificationCenterService')) return;
        NotificationCenterService::notify($pdo, array_merge([
            'module'    => $module,
            'event'     => $event,
            'type'      => $module,
            'template'  => $module . ':' . $event,
            'vars'      => $vars,
            'channels'  => $opts['channels'] ?? ['app'],
            'ref_type'  => $opts['ref_type'] ?? '',
            'ref_id'    => (int)($opts['ref_id'] ?? 0),
            'source_user_id' => (int)($opts['source_user_id'] ?? 0),
            'dedup_hours' => (int)($opts['dedup_hours'] ?? 24),
        ], isset($opts['priority']) ? ['priority' => $opts['priority']] : []));
    } catch (Throwable $e) {
        error_log('[spO_notify] ' . $e->getMessage());
    }
}
