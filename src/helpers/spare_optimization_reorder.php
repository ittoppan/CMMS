<?php
/* =============================================================================
 * 7) MIN / MAX / SAFETY / REORDER — proposal first, commit on confirm
 * ========================================================================== */

/**
 * Compute a min/max proposal for one part.
 *
 * @return array{
 *   possible:bool, reason:?string, inputs:array, proposal:?array, warnings:array
 * }
 */
function spO_calculateMinMax(PDO $pdo, int $partId, array $cfg, ?array $demand = null): array {
    $st = $pdo->prepare('SELECT * FROM spare_parts WHERE id = ?');
    $st->execute([$partId]);
    $part = $st->fetch(PDO::FETCH_ASSOC);
    if (!$part) throw new DomainException("ไม่พบอะไหล่ #$partId", 404);

    $demand = $demand ?? spO_demandStats($pdo, $partId, $cfg);

    $lead = (int)($part['lead_time_days'] ?? 0) ?: spO_cfgInt($cfg, 'sp_default_lead_time_days', 30);
    $sl   = (float)($part['service_level'] ?? 0) ?: spO_cfgFloat($cfg, 'sp_default_service_level', 95.0);
    $unitPrice = (float)($part['unit_price'] ?? 0);

    $result = ['possible' => false, 'reason' => null, 'inputs' => [], 'proposal' => null, 'warnings' => []];

    if (!$demand['reliable']) {
        $result['reason'] = $demand['reason'] ?? 'ข้อมูลการเคลื่อนไหวไม่เพียงพอ';
        $result['warnings'][] = 'ระบบไม่เดาค่าความต้องการ — ต้องมีการเบิก/ตัดจริงตามเกณฑ์ก่อนจึงจะคำนวณได้';
        return $result;
    }

    // Stale Sage data must not produce a proposal that looks authoritative.
    if (spO_isStale($part, $cfg) && spO_cfgBool($cfg, 'sp_stale_sync_blocks_minmax', true)) {
        $result['reason'] = 'ข้อมูลสต็อกจาก Sage 300 เก่ากว่าเกณฑ์ (LAST KNOWN DATA) — ซิงก์ใหม่ก่อนจึงจะคำนวณ Min/Max ได้';
        $result['warnings'][] = 'ระบบจะไม่เสนอค่าจากข้อมูลที่ล้าสมัย';
        return $result;
    }

    $derived = spO_deriveReorderPoint($part, $cfg, $demand);
    if ($derived === null) {
        $result['reason'] = $demand['reason'] ?? 'ข้อมูลการเคลื่อนไหวไม่เพียงพอ';
        $result['warnings'][] = 'ระบบไม่เดาค่าความต้องการ — ต้องมีการเบิก/ตัดจริงตามเกณฑ์ก่อนจึงจะคำนวณได้';
        return $result;
    }

    $inputs = array_merge($derived['inputs'], [
        'annual_demand'    => $demand['annual_demand'],
        'unit_price'       => $unitPrice,
        'method'           => spO_cfgText($cfg, 'sp_reorder_qty_method', 'eoq'),
        'order_cost'       => spO_cfgFloat($cfg, 'sp_order_cost', 500.0),
        'holding_rate'     => spO_cfgFloat($cfg, 'sp_holding_rate', 0.20),
        'movements'        => $demand['movements'],
        'days_span'        => $demand['days_span'],
    ]);
    $result['inputs'] = $inputs;

    $safetyStock  = $derived['safety_stock'];
    $reorderPoint = $derived['reorder_point'];
    $avgDaily     = (float)$demand['avg_daily_demand'];
    $leadDays     = max(1, $lead);
    $minStock     = $safetyStock + ($avgDaily * $leadDays * 0.5);

    $method = $inputs['method'];
    $reorderQty = 0.0;
    if ($method === 'eoq' && $unitPrice > 0 && $inputs['order_cost'] > 0 && $inputs['holding_rate'] > 0 && $demand['annual_demand'] > 0) {
        $reorderQty = sqrt((2 * $demand['annual_demand'] * $inputs['order_cost']) / ($inputs['holding_rate'] * $unitPrice));
    } elseif ($method === 'max_to_max') {
        $reviewDays = 30;
        $reorderQty = $avgDaily * ($leadDays + $reviewDays);
    } else {
        $reorderQty = $avgDaily * $leadDays;
        $result['warnings'][] = "วิธี '$method' ไม่ใช้ EOQ — ปริมาณที่แนะนำมาจากความต้องการเฉลี่ยต่อวัน × lead time";
    }
    if ($method === 'eoq' && $unitPrice <= 0) {
        $result['warnings'][] = 'ไม่มีราคาต่อหน่วยจาก Sage (avg_cost = 0) — คำนวณ EOQ ไม่ได้ ใช้วิธีสำรองแทน';
    }

    $maxStock = $reorderPoint + $reorderQty;

    $proposal = [
        'safety_stock'  => spO_r($safetyStock),
        'reorder_point' => spO_r($reorderPoint),
        'reorder_qty'   => spO_r($reorderQty),
        'min_stock'     => spO_r($minStock),
        'max_stock'     => spO_r($maxStock),
    ];

    // Hard validation — a proposal that breaks these is not offered.
    if ($proposal['min_stock'] < 0 || $proposal['max_stock'] < 0) {
        $result['reason'] = 'ค่าที่คำนวณได้ติดลบ — ไม่สามารถเสนอได้';
        return $result;
    }
    if ($proposal['min_stock'] > $proposal['max_stock']) {
        $proposal['min_stock'] = $proposal['max_stock'];
        $result['warnings'][] = 'ปรับ min ให้ไม่เกิน max อัตโนมัติ (กฎ min_stock <= max_stock)';
    }

    $result['possible'] = true;
    $result['proposal'] = $proposal;
    return $result;
}

function spO_cfgText(array $cfg, string $key, string $default): string {
    $v = trim((string)($cfg[$key] ?? ''));
    return $v !== '' ? $v : $default;
}

/**
 * Persist a min/max change. ALWAYS requires `$input['confirm'] === true`.
 * Writes `spare_minmax_history` first so the "why" survives any later change.
 */
function spO_applyMinMax(PDO $pdo, array $cfg, int $partId, array $input, int $userId, ?int $runId = null): array {
    if (empty($input['confirm'])) {
        throw new DomainException('ต้องยืนยันการบันทึก (confirm = true) — ค่าที่คำนวณได้เป็นเพียงข้อเสนอ', 400);
    }
    $reason = trim((string)($input['reason'] ?? ''));
    if ($reason === '') throw new DomainException('กรุณาระบุเหตุผลประกอบการเปลี่ยนค่า Min/Max', 400);

    $calc = spO_calculateMinMax($pdo, $partId, $cfg);
    $manual = is_array($input['values'] ?? null) && $input['values'] !== [];
    if (!$manual && !$calc['possible']) {
        throw new DomainException($calc['reason'] ?? 'ไม่สามารถคำนวณค่าได้จากข้อมูลปัจจุบัน', 409);
    }

    $st = $pdo->prepare('SELECT * FROM spare_parts WHERE id = ?');
    $st->execute([$partId]);
    $part = $st->fetch(PDO::FETCH_ASSOC);
    if (!$part) throw new DomainException("ไม่พบอะไหล่ #$partId", 404);

    if ((int)$part['minmax_locked'] === 1 && spO_cfgBool($cfg, 'sp_minmax_skip_locked', true)) {
        throw new DomainException('รายการนี้ถูกล็อก Min/Max ไว้ (minmax_locked) — ปลดล็อกก่อนจึงจะแก้ไขได้', 409);
    }

    $v = $manual ? $input['values'] : $calc['proposal'];
    $minStock     = spO_r((float)($v['min_stock'] ?? $part['min_stock']));
    $maxStock     = spO_r((float)($v['max_stock'] ?? $part['max_stock']));
    $safetyStock  = spO_r((float)($v['safety_stock'] ?? $part['safety_stock']));
    $reorderPoint = array_key_exists('reorder_point', $v) ? spO_r((float)$v['reorder_point']) : $part['reorder_point'];
    $reorderQty   = array_key_exists('reorder_qty', $v) ? spO_r((float)$v['reorder_qty']) : $part['reorder_qty'];
    $leadTime     = array_key_exists('lead_time_days', $v) ? (int)$v['lead_time_days'] : $part['lead_time_days'];
    $serviceLevel = array_key_exists('service_level', $v) ? (float)$v['service_level'] : $part['service_level'];

    // Hard rules from the brief.
    if ($minStock < 0 || $maxStock < 0 || $safetyStock < 0) {
        throw new DomainException('ค่า Min/Max/Safety Stock ต้องไม่ติดลบ', 400);
    }
    if (spO_cfgBool($cfg, 'sp_minmax_enforce', true) && $minStock > $maxStock) {
        throw new DomainException("Min Stock ($minStock) ต้องไม่เกิน Max Stock ($maxStock)", 400);
    }

    $pdo->beginTransaction();
    try {
        $pdo->prepare("INSERT INTO spare_minmax_history
            (spare_part_id, old_policy, old_min_stock, old_max_stock, old_safety_stock, old_reorder_point,
             old_reorder_qty, old_lead_time_days, old_service_level,
             new_policy, new_min_stock, new_max_stock, new_safety_stock, new_reorder_point,
             new_reorder_qty, new_lead_time_days, new_service_level,
             method, calculated_json, run_id, reason, changed_by, changed_at)
            VALUES (?,?,?,?,?,?,?,?,?, ?,?,?,?,?,?,?,?, ?,?,?,?,?,NOW())")
            ->execute([
                $partId,
                $part['minmax_policy'], $part['min_stock'], $part['max_stock'], $part['safety_stock'],
                $part['reorder_point'], $part['reorder_qty'], $part['lead_time_days'], $part['service_level'],
                $manual ? 'manual' : 'derived',
                $minStock, $maxStock, $safetyStock, $reorderPoint, $reorderQty, $leadTime, $serviceLevel,
                $manual ? 'manual' : 'derived',
                $calc['inputs'] !== [] ? json_encode($calc['inputs'], JSON_UNESCAPED_UNICODE) : null,
                $runId,
                mb_substr($reason, 0, 500),
                $userId ?: null,
            ]);

        $pdo->prepare("UPDATE spare_parts
                       SET min_stock = ?, max_stock = ?, safety_stock = ?, reorder_point = ?, reorder_qty = ?,
                           lead_time_days = ?, service_level = ?, minmax_policy = ?, minmax_reason = ?,
                           minmax_updated_by = ?, minmax_updated_at = NOW()
                       WHERE id = ?")
            ->execute([
                $minStock, $maxStock, $safetyStock, $reorderPoint, $reorderQty,
                $leadTime, $serviceLevel, $manual ? 'manual' : 'derived',
                mb_substr($reason, 0, 500), $userId ?: null, $partId,
            ]);
        $pdo->commit();
    } catch (Throwable $e) {
        if ($pdo->inTransaction()) $pdo->rollBack();
        throw $e;
    }

    audit_log($pdo, 'SPARE_MINMAX_APPLY', 'spare_parts', $partId,
        "บันทึกค่า Min/Max อะไหล่ {$part['code']}", [
            'min' => $part['min_stock'], 'max' => $part['max_stock'], 'safety' => $part['safety_stock'],
        ], [
            'min' => $minStock, 'max' => $maxStock, 'safety' => $safetyStock,
            'method' => $manual ? 'manual' : 'derived', 'reason' => $reason,
        ]);

    return [
        'part_id'      => $partId,
        'min_stock'    => $minStock,
        'max_stock'    => $maxStock,
        'safety_stock' => $safetyStock,
        'reorder_point'=> $reorderPoint,
        'reorder_qty'  => $reorderQty,
        'method'       => $manual ? 'manual' : 'derived',
    ];
}

/* =============================================================================
 * 8) ABC + OBSOLESCENCE
 * ========================================================================== */

/**
 * ABC by cumulative stock value (stock_qty × unit_price, both Sage-sourced).
 * Real Pareto, no invented thresholds.
 *
 * @return array{classes:array<int,string>, counts:array<string,int>, value_by_class:array<string,float>, total_value:float}
 */
function spO_abcClassification(PDO $pdo, array $cfg, ?string $category = null): array {
    $sql = "SELECT id, code, name, stock_qty, unit_price, (stock_qty * unit_price) AS value
            FROM spare_parts WHERE stock_qty > 0";
    $params = [];
    if ($category !== null && $category !== '') {
        $sql .= " AND category = ?";
        $params[] = $category;
    }
    $sql .= " ORDER BY value DESC, id ASC";
    $st = $pdo->prepare($sql);
    $st->execute($params);
    $rows = $st->fetchAll(PDO::FETCH_ASSOC);

    $aPct = spO_cfgFloat($cfg, 'sp_abc_a_pct', 80.0);
    $bPct = spO_cfgFloat($cfg, 'sp_abc_b_pct', 95.0);

    $classes = [];
    $counts = ['A' => 0, 'B' => 0, 'C' => 0];
    $byClass = ['A' => 0.0, 'B' => 0.0, 'C' => 0.0];
    $total = 0.0;
    foreach ($rows as $r) {
        $total += (float)$r['value'];
    }

    $cum = 0.0;
    foreach ($rows as $r) {
        $v = (float)$r['value'];
        $cum += $v;
        $cumPct = $total > 0 ? ($cum / $total) * 100 : 0.0;
        $class = $cumPct <= $aPct ? 'A' : ($cumPct <= $bPct ? 'B' : 'C');
        $classes[(int)$r['id']] = $class;
        $counts[$class]++;
        $byClass[$class] = spO_r($byClass[$class] + $v, 2);
    }

    return [
        'classes'        => $classes,
        'counts'         => $counts,
        'value_by_class' => $byClass,
        'total_value'    => spO_r($total, 2),
        'a_pct'          => $aPct,
        'b_pct'          => $bPct,
    ];
}

/** Persist the ABC classification produced by the last completed run. */
/**
 * Apply an ABC classification.
 *
 * Bulk overwrite of `spare_parts.abc_class`, so it needs the same explicit
 * human confirmation as min/max and criticality. `confirm` + `reason` are
 * required here rather than at the call site so no adapter can bypass them.
 */
function spO_applyAbc(PDO $pdo, array $cfg, array $abc, int $userId, array $input = []): int {
    if (empty($input['confirm'])) {
        throw new DomainException('การจัดกลุ่ม ABC เป็นการเขียนค่าทับทั้งชุด — ต้องยืนยัน (confirm = true) และใส่เหตุผลก่อน', 400);
    }
    $reason = trim((string)($input['reason'] ?? ''));
    if ($reason === '') {
        throw new DomainException('ต้องระบุเหตุผลในการจัดกลุ่ม ABC ใหม่ เพื่อให้ตรวจสอบย้อนหลังได้', 400);
    }
    $upd = $pdo->prepare('UPDATE spare_parts SET abc_class = ? WHERE id = ?');
    $n = 0;
    $pdo->beginTransaction();
    try {
        foreach ($abc['classes'] as $pid => $class) {
            $upd->execute([$class, $pid]);
            $n++;
        }
        $pdo->commit();
    } catch (Throwable $e) {
        if ($pdo->inTransaction()) $pdo->rollBack();
        throw $e;
    }
    audit_log($pdo, 'SPARE_ABC_APPLY', 'spare_parts', '', "จัดกลุ่ม ABC ใหม่ $n รายการ", ['reason' => $reason], $abc['counts']);
    return $n;
}

/** Recent analysis runs, newest first — transparency about which inputs produced findings. */
function spO_runs(PDO $pdo, int $limit = 20): array {
    $limit = max(1, min(200, $limit));
    $st = $pdo->prepare('SELECT * FROM spare_optimization_runs ORDER BY id DESC LIMIT ' . $limit);
    $st->execute();
    return $st->fetchAll(PDO::FETCH_ASSOC);
}

/**
 * Last REAL movement per part, from the ledger only.
 * `spare_parts.last_movement_at` is a maintained cache of the same thing.
 */
function spO_lastMovementMap(PDO $pdo): array {
    $st = $pdo->query("SELECT spare_part_id, MAX(COALESCE(movement_date, DATE(created_at))) AS last_movement
                       FROM spare_part_transactions GROUP BY spare_part_id");
    $map = [];
    foreach (($st ? $st->fetchAll(PDO::FETCH_ASSOC) : []) as $r) {
        $map[(int)$r['spare_part_id']] = $r['last_movement'];
    }
    return $map;
}

/**
 * Slow-moving and dead-stock candidates.
 *
 * A REVIEW trigger, never a write-off. "No movement" is measured from real
 * ledger rows; a part with no ledger history is reported separately as
 * `no_history` so it is not silently counted as "dead".
 */
function spO_obsolescence(PDO $pdo, array $cfg, array $opts = []): array {
    $limit = (int)($opts['limit'] ?? 200);
    $slowDays = spO_cfgInt($cfg, 'sp_slow_moving_days', 180);
    $deadDays = spO_cfgInt($cfg, 'sp_dead_stock_days', 365);
    $deadMinValue = spO_cfgFloat($cfg, 'sp_dead_stock_min_value', 0.0);
    $exemptCritical = spO_cfgBool($cfg, 'sp_critical_exempt_from_obsolete', true);

    $lastMap = spO_lastMovementMap($pdo);
    // criticality lives in spare_part_criticality, never on spare_parts.
    $st = $pdo->query("SELECT p.id, p.code, p.name, p.unit, p.stock_qty, p.unit_price, p.location,
                              p.last_movement_at, p.abc_class,
                              c.level AS criticality_level, c.is_critical_spare
                       FROM spare_parts p
                       LEFT JOIN spare_part_criticality c
                              ON c.spare_part_id = p.id AND c.is_current = 1");
    $rows = $st ? $st->fetchAll(PDO::FETCH_ASSOC) : [];

    $slow = [];
    $dead = [];
    $noHistory = 0;
    $today = date('Y-m-d');

    foreach ($rows as $r) {
        $stock = (float)$r['stock_qty'];
        if ($stock <= 0) continue;                       // nothing on hand — nothing to review
        $value = spO_r($stock * (float)$r['unit_price'], 2);
        $isCritical = ((string)($r['criticality_level'] ?? '') === 'A') || (int)($r['is_critical_spare'] ?? 0) === 1;

        $last = $lastMap[(int)$r['id']] ?? $r['last_movement_at'] ?? null;
        if ($last === null || $last === '' || str_starts_with((string)$last, '0000')) {
            $noHistory++;
            continue;                                     // NOT "dead" — we simply have no history
        }
        $idleDays = (int)floor((strtotime($today) - strtotime((string)$last)) / 86400);

        $item = [
            'id'             => (int)$r['id'],
            'code'           => $r['code'],
            'name'           => $r['name'],
            'unit'           => $r['unit'],
            'location'       => $r['location'],
            'on_hand'        => spO_r($stock),
            'unit_price'     => (float)$r['unit_price'],
            'stock_value'    => $value,
            'last_movement'  => $last,
            'idle_days'      => max(0, $idleDays),
            'abc_class'      => $r['abc_class'],
            'criticality'    => $r['criticality_level'],
            'is_critical'    => $isCritical,
        ];

        if ($idleDays >= $slowDays) {
            $slow[] = $item + ['recommendation' => 'ทบทวนการหมุนเวียน — ยังไม่ตัดสินว่าเป็นสต็อกค้าง'];
        }
        $exempted = $isCritical && $exemptCritical;
        if ($idleDays >= $deadDays && $value >= $deadMinValue) {
            $item['exempt_reason'] = $exempted ? 'อะไหล่ระดับ A — ยกเว้นการจัดเป็นสต็อกค้างอัตโนมัติ' : null;
            $item['recommendation'] = $exempted
                ? 'อะไหล่ critical — ทบทวนการจัดซื้อ/เก็บรักษา ไม่ใช่สต็อกค้าง'
                : 'เสนอให้ทบทวน (ยังไม่ตัดจำหน่าย — ต้องมีผู้อนุมัติ)';
            $dead[] = $item;
        }
    }

    usort($slow, fn($a, $b) => $b['stock_value'] <=> $a['stock_value']);
    usort($dead, fn($a, $b) => $b['stock_value'] <=> $a['stock_value']);

    $deadValue = 0.0;
    foreach ($dead as $d) {
        if (($d['exempt_reason'] ?? null) === null) $deadValue += $d['stock_value'];
    }

    return [
        'slow_moving'    => array_slice($slow, 0, $limit),
        'slow_moving_count'    => count($slow),
        'slow_moving_value'    => spO_r(array_sum(array_column($slow, 'stock_value')), 2),
        'dead_stock'     => array_slice($dead, 0, $limit),
        'dead_stock_count'     => count($dead),
        'dead_stock_value'     => spO_r($deadValue, 2),
        'no_movement_history_count' => $noHistory,
        'thresholds'     => ['slow_moving_days' => $slowDays, 'dead_stock_days' => $deadDays, 'dead_stock_min_value' => $deadMinValue],
        'note'           => 'ไม่มีการตัดจำหน่ายอัตโนมัติ — ทุกรายการเป็นข้อเสนอให้ทบทวน',
    ];
}

/* =============================================================================
 * 9) CRITICALITY — versioned, reasoned, never silently auto-scored
 * ========================================================================== */

/** Current assessment for one part (or null). */
function spO_criticalityGet(PDO $pdo, int $partId): ?array {
    $st = $pdo->prepare("SELECT c.*, u.full_name AS assessed_by_name
                         FROM spare_part_criticality c
                         LEFT JOIN users u ON u.id = c.assessed_by
                         WHERE c.spare_part_id = ? AND c.is_current = 1");
    $st->execute([$partId]);
    $row = $st->fetch(PDO::FETCH_ASSOC);
    if (!$row) return null;
    $row['factors'] = $row['factors_json'] ? json_decode((string)$row['factors_json'], true) : null;
    unset($row['factors_json']);
    return $row;
}

/** Full version history for one part. */
function spO_criticalityHistory(PDO $pdo, int $partId): array {
    $st = $pdo->prepare("SELECT c.*, u.full_name AS assessed_by_name
                         FROM spare_part_criticality c
                         LEFT JOIN users u ON u.id = c.assessed_by
                         WHERE c.spare_part_id = ?
                         ORDER BY c.version DESC");
    $st->execute([$partId]);
    return $st->fetchAll(PDO::FETCH_ASSOC);
}

/**
 * Score a weighted criticality PROPOSAL from the approved factor weights.
 *
 * The weights come from the `sp_criticality_factors` setting, so a reviewer can
 * see exactly how a number was produced. This is a transparent weighted sum —
 * not a model, not a prediction, and never written without confirmation.
 */
function spO_criticalityAssess(PDO $pdo, array $cfg, int $partId, array $factorValues): array {
    $factors = spO_cfgJson($cfg, 'sp_criticality_factors');
    $maxScore = 0.0;
    $earned = 0.0;
    $detail = [];
    $missing = [];

    foreach ($factors as $f) {
        $key = (string)($f['key'] ?? '');
        if ($key === '') continue;
        $w = (float)($f['weight'] ?? 0);
        $maxScore += $w;
        if (!array_key_exists($key, $factorValues)) {
            $missing[] = $key;
            continue;
        }
        $norm = spO_clampFloat((float)$factorValues[$key], 0.0, 1.0);
        $pts = $w * $norm;
        $earned += $pts;
        $detail[] = ['key' => $key, 'label' => $f['label'] ?? $key, 'weight' => $w, 'value' => $norm, 'points' => spO_r($pts, 2)];
    }

    $score = $maxScore > 0 ? spO_r(($earned / $maxScore) * 100, 2) : 0.0;
    $aScore = spO_cfgFloat($cfg, 'sp_criticality_a_score', 70.0);
    $bScore = spO_cfgFloat($cfg, 'sp_criticality_b_score', 45.0);
    $cScore = spO_cfgFloat($cfg, 'sp_criticality_c_score', 20.0);
    $level = $score >= $aScore ? 'A' : ($score >= $bScore ? 'B' : ($score >= $cScore ? 'C' : 'D'));

    return [
        'proposal' => true,
        'score'    => $score,
        'level'    => $level,
        'max_score' => spO_r($maxScore, 2),
        'thresholds' => ['A' => $aScore, 'B' => $bScore, 'C' => $cScore],
        'detail'   => $detail,
        'missing_factors' => $missing,
        'formula'  => 'score = SUM(weight × normalized_factor) / SUM(weight) × 100 — ตรวจสอบย้อนกลับได้ทุกขั้น',
    ];
}

/**
 * Commit a criticality assessment as a new version.
 * Always requires `confirm` and, by default, a reason.
 */
function spO_criticalitySet(PDO $pdo, array $cfg, int $partId, array $input, int $userId): array {
    if (empty($input['confirm'])) {
        throw new DomainException('ต้องยืนยันการบันทึก (confirm = true) — ระบบเสนอค่า ผู้ใช้ยืนยันก่อนบันทึก', 400);
    }
    $reason = trim((string)($input['reason'] ?? ''));
    if (spO_cfgBool($cfg, 'sp_criticality_reason_required', true) && $reason === '') {
        throw new DomainException('กรุณาระบุเหตุผลประกอบการประเมินความสำคัญ', 400);
    }

    $level = mb_strtoupper(trim((string)($input['level'] ?? '')));
    if (!in_array($level, ['A', 'B', 'C', 'D'], true)) {
        throw new DomainException("ระดับความสำคัญ '$level' ไม่ถูกต้อง (ต้องเป็น A, B, C หรือ D)", 400);
    }
    $method = (string)($input['method'] ?? 'manual');
    if (!in_array($method, ['manual', 'weighted'], true)) {
        throw new DomainException("วิธีประเมิน '$method' ไม่ถูกต้อง", 400);
    }
    if ($method === 'weighted' && empty($input['factors']) && empty($input['score'])) {
        throw new DomainException('การประเมินแบบถ่วงน้ำหนักต้องมีค่าปัจจัยหรือคะแนนที่คำนวณมา', 400);
    }

    $exists = $pdo->prepare('SELECT code FROM spare_parts WHERE id = ?');
    $exists->execute([$partId]);
    $partCode = $exists->fetchColumn();
    if ($partCode === false) throw new DomainException("ไม่พบอะไหล่ #$partId", 404);

    $longLead     = spO_inputBool($input['long_lead'] ?? '0', 'long_lead');
    $singleSource = spO_inputBool($input['single_source'] ?? '0', 'single_source');
    $critFlag     = spO_inputBool($input['is_critical_spare'] ?? '0', 'is_critical_spare');
    $leadTimeIn   = (int)($input['lead_time_days'] ?? 0);
    if ($leadTimeIn < 0) throw new DomainException('lead time ต้องไม่ติดลบ', 400);

    $pdo->beginTransaction();
    try {
        $pdo->prepare('UPDATE spare_part_criticality SET is_current = 0 WHERE spare_part_id = ? AND is_current = 1')
            ->execute([$partId]);
        $st = $pdo->prepare('SELECT COALESCE(MAX(version), 0) + 1 FROM spare_part_criticality WHERE spare_part_id = ?');
        $st->execute([$partId]);
        $version = (int)$st->fetchColumn();

        $ins = $pdo->prepare("INSERT INTO spare_part_criticality
            (spare_part_id, version, level, method, score, factors_json, long_lead, single_source,
             is_critical_spare, lead_time_days, reason, is_current, assessed_by, assessed_at, created_at)
            VALUES (?,?,?,?,?,?,?,?,?,?,?,1,?,NOW(),NOW())");
        $ins->execute([
            $partId, $version, $level, $method,
            isset($input['score']) && $input['score'] !== '' ? (float)$input['score'] : null,
            !empty($input['factors']) ? json_encode($input['factors'], JSON_UNESCAPED_UNICODE) : null,
            $longLead,
            $singleSource,
            ($level === 'A' || $critFlag === '1') ? 1 : 0,
            $leadTimeIn > 0 ? $leadTimeIn : null,
            mb_substr($reason, 0, 500),
            $userId ?: null,
        ]);
        $id = (int)$pdo->lastInsertId();
        $pdo->commit();
    } catch (Throwable $e) {
        if ($pdo->inTransaction()) $pdo->rollBack();
        throw $e;
    }

    audit_log($pdo, 'SPARE_CRITICALITY_SET', 'spare_part_criticality', $partId,
        "ประเมินความสำคัญอะไหล่ {$partCode} เป็นระดับ $level", null, [
            'level' => $level, 'method' => $method, 'reason' => $reason, 'version' => $version,
        ]);

    return ['id' => $id, 'spare_part_id' => $partId, 'version' => $version, 'level' => $level, 'method' => $method];
}

/* =============================================================================
 * 10) SUBSTITUTES
 * ========================================================================== */

/** Approved-and-in-effect substitutes for a part (what the UI may actually offer). */
function spO_effectiveSubstitutes(PDO $pdo, int $partId, ?string $onDate = null): array {
    $onDate = $onDate ?? date('Y-m-d');
    $st = $pdo->prepare("SELECT s.*, p.code AS primary_code, p.name AS primary_name,
                                q.code AS sub_code, q.name AS sub_name, q.stock_qty AS sub_stock,
                                q.unit_price AS sub_price, q.unit AS sub_unit
                         FROM spare_part_substitutes s
                         JOIN spare_parts p ON p.id = s.primary_spare_part_id
                         JOIN spare_parts q ON q.id = s.substitute_spare_part_id
                         WHERE s.primary_spare_part_id = ?
                           AND s.status = 'approved'
                           AND (s.effective_from IS NULL OR s.effective_from <= ?)
                           AND (s.effective_to   IS NULL OR s.effective_to   >= ?)
                         ORDER BY s.ratio ASC");
    $st->execute([$partId, $onDate, $onDate]);
    return $st->fetchAll(PDO::FETCH_ASSOC);
}

function spO_substitutesList(PDO $pdo, int $partId): array {
    $st = $pdo->prepare("SELECT s.*, p.code AS primary_code, p.name AS primary_name,
                                q.code AS sub_code, q.name AS sub_name
                         FROM spare_part_substitutes s
                         JOIN spare_parts p ON p.id = s.primary_spare_part_id
                         JOIN spare_parts q ON q.id = s.substitute_spare_part_id
                         WHERE s.primary_spare_part_id = ? OR s.substitute_spare_part_id = ?
                         ORDER BY s.status = 'approved' DESC, s.id DESC");
    $st->execute([$partId, $partId]);
    return $st->fetchAll(PDO::FETCH_ASSOC);
}

function spO_substitutePropose(PDO $pdo, array $cfg, int $primaryId, int $subId, array $input, int $userId): array {
    if ($primaryId === $subId) throw new DomainException('อะไหล่ทดแทนต้องไม่ใช่อะไหล่เดียวกัน', 400);
    $ratio = (float)($input['ratio'] ?? 1.0);
    if ($ratio <= 0) throw new DomainException('อัตราส่วนต้องมากกว่า 0', 400);
    $reason = trim((string)($input['reason'] ?? ''));
    if ($reason === '') throw new DomainException('กรุณาระบุเหตุผลของการเสนออะไหล่ทดแทน', 400);

    $from = trim((string)($input['effective_from'] ?? '')) ?: null;
    $to = trim((string)($input['effective_to'] ?? '')) ?: null;
    if (spO_cfgBool($cfg, 'sp_substitute_require_dates', true) && ($from === null || $to === null)) {
        throw new DomainException('ต้องระบุช่วงวันที่ใช้งาน (effective_from / effective_to)', 400);
    }
    if ($from !== null && $to !== null && $to < $from) {
        throw new DomainException('วันสิ้นสุดต้องไม่น้อยกว่าวันเริ่ม', 400);
    }

    // `id = LAST_INSERT_ID(id)` so the response carries the right row id even
    // when the pair already existed and the statement took the UPDATE branch.
    $pdo->prepare("INSERT INTO spare_part_substitutes
        (primary_spare_part_id, substitute_spare_part_id, ratio, status, reason, technical_note,
         effective_from, effective_to, created_by)
        VALUES (?,?,?,'proposed',?,?,?,?,?)
        ON DUPLICATE KEY UPDATE id = LAST_INSERT_ID(id), ratio = VALUES(ratio), status = 'proposed',
            reason = VALUES(reason), technical_note = VALUES(technical_note),
            effective_from = VALUES(effective_from), effective_to = VALUES(effective_to),
            approved_by = NULL, approved_at = NULL")
        ->execute([$primaryId, $subId, $ratio, mb_substr($reason, 0, 500), $input['technical_note'] ?? null, $from, $to, $userId ?: null]);
    $id = (int)$pdo->lastInsertId();
    if ($id <= 0) {
        $chk = $pdo->prepare('SELECT id FROM spare_part_substitutes WHERE primary_spare_part_id = ? AND substitute_spare_part_id = ?');
        $chk->execute([$primaryId, $subId]);
        $id = (int)($chk->fetchColumn() ?: 0);
    }

    audit_log($pdo, 'SPARE_SUBSTITUTE_PROPOSE', 'spare_part_substitutes', $id ?: null,
        "เสนออะไหล่ทดแทน #$subId แทน #$primaryId", null, $input);
    return ['id' => $id ?: null, 'status' => 'proposed'];
}

function spO_substituteDecide(PDO $pdo, array $cfg, int $id, string $decision, array $input, int $userId): array {
    $decision = strtolower(trim($decision));
    if (!in_array($decision, ['approve', 'reject'], true)) {
        throw new DomainException("การตัดสิน '$decision' ไม่ถูกต้อง", 400);
    }
    $st = $pdo->prepare('SELECT * FROM spare_part_substitutes WHERE id = ?');
    $st->execute([$id]);
    $row = $st->fetch(PDO::FETCH_ASSOC);
    if (!$row) throw new DomainException("ไม่พบรายการทดแทน #$id", 404);
    if ($row['status'] !== 'proposed') {
        throw new DomainException("รายการนี้ถูกตัดสินไปแล้ว (สถานะ {$row['status']})", 409);
    }
    $note = trim((string)($input['note'] ?? ''));
    if ($decision === 'reject' && $note === '') {
        throw new DomainException('กรุณาระบุเหตุผลที่ไม่อนุมัติ', 400);
    }

    $status = $decision === 'approve' ? 'approved' : 'rejected';
    // The proposer's `reason` is evidence and must not be overwritten by the
    // decision note; the note lives in technical_note + the audit trail.
    $pdo->prepare("UPDATE spare_part_substitutes
                   SET status = ?, approved_by = ?, approved_at = NOW(),
                       technical_note = CASE WHEN ? <> '' THEN ? ELSE technical_note END
                   WHERE id = ?")
        ->execute([$status, $userId ?: null, mb_substr($note, 0, 500), mb_substr($note, 0, 500), $id]);

    audit_log($pdo, 'SPARE_SUBSTITUTE_DECIDE', 'spare_part_substitutes', $id,
        "ตัดสินอะไหล่ทดแทน #$id: $status", ['status' => $row['status']], ['status' => $status, 'note' => $note]);

    return ['id' => $id, 'status' => $status];
}

