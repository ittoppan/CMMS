<?php
/* =============================================================================
 * 1) CONFIG
 * ========================================================================== */

/**
 * Read every spare_optimization setting and coerce it to a usable type.
 * @return array<string,string|int|float|bool>
 */
function spO_getConfig(PDO $pdo): array {
    $cfg = [];
    try {
        $st = $pdo->prepare("SELECT setting_key, setting_value FROM settings WHERE setting_group = 'spare_optimization'");
        $st->execute();
        foreach ($st->fetchAll(PDO::FETCH_ASSOC) as $r) {
            $cfg[(string)$r['setting_key']] = (string)($r['setting_value'] ?? '');
        }
    } catch (Throwable $e) {
        error_log('[spO_getConfig] ' . $e->getMessage());
    }
    return $cfg;
}

/** int setting with default */
function spO_cfgInt(array $cfg, string $key, int $default): int {
    $v = $cfg[$key] ?? null;
    if ($v === null || $v === '') return $default;
    return (int)round((float)$v);
}

/** float setting with default */
function spO_cfgFloat(array $cfg, string $key, float $default): float {
    $v = $cfg[$key] ?? null;
    if ($v === null || $v === '') return $default;
    return (float)$v;
}

/** bool setting (0/1) with default */
function spO_cfgBool(array $cfg, string $key, bool $default = false): bool {
    $v = $cfg[$key] ?? null;
    if ($v === null || $v === '') return $default;
    return in_array(strtolower(trim((string)$v)), ['1', 'true', 'yes', 'on'], true);
}

/** Decode a JSON-valued setting; returns [] when absent or malformed. */
function spO_cfgJson(array $cfg, string $key): array {
    $v = trim((string)($cfg[$key] ?? ''));
    if ($v === '') return [];
    $decoded = json_decode($v, true);
    return is_array($decoded) ? $decoded : [];
}

/**
 * Guard: automation flags are deliberately NOT configurable to "on".
 * A settings row edited by hand must not be able to switch the engine into an
 * autonomous mode, so these are enforced in code as well as in the DB.
 */
function spO_guards(array $cfg): array {
    return [
        'auto_procurement'           => false,
        'auto_minmax_write'          => false,
        'auto_criticality'           => false,
        'reservation_deducts_stock'  => false,
        'ai_scoring'                 => false,
    ];
}

/** Whitelist of settings the API is allowed to change, with their validators. */
function spO_configSchema(): array {
    return [
        'sp_demand_window_days'         => ['type' => 'int',   'min' => 7,    'max' => 3650],
        'sp_demand_min_movements'       => ['type' => 'int',   'min' => 1,    'max' => 1000],
        'sp_demand_min_days_span'       => ['type' => 'int',   'min' => 1,    'max' => 3650],
        'sp_demand_reliable'            => ['type' => 'bool'],
        'sp_minmax_enforce'             => ['type' => 'bool'],
        'sp_safety_stock_factor'        => ['type' => 'float', 'min' => 0,    'max' => 10],
        'sp_default_lead_time_days'     => ['type' => 'int',   'min' => 0,    'max' => 3650],
        'sp_default_service_level'      => ['type' => 'float', 'min' => 50,   'max' => 99.99],
        'sp_reorder_qty_method'         => ['type' => 'enum',  'values' => ['eoq', 'max_to_max', 'fixed']],
        'sp_order_cost'                 => ['type' => 'float', 'min' => 0,    'max' => 1000000],
        'sp_holding_rate'               => ['type' => 'float', 'min' => 0.01, 'max' => 5],
        'sp_minmax_apply_requires_confirm' => ['type' => 'bool'],
        'sp_minmax_skip_locked'         => ['type' => 'bool'],
        'sp_minmax_skip_critical'       => ['type' => 'bool'],
        'sp_criticality_a_score'        => ['type' => 'float', 'min' => 0,    'max' => 100],
        'sp_criticality_b_score'        => ['type' => 'float', 'min' => 0,    'max' => 100],
        'sp_criticality_c_score'        => ['type' => 'float', 'min' => 0,    'max' => 100],
        'sp_criticality_auto'           => ['type' => 'bool'],
        'sp_criticality_reason_required' => ['type' => 'bool'],
        'sp_reservation_default_days'   => ['type' => 'int',   'min' => 1,    'max' => 3650],
        'sp_reservation_auto_expire'    => ['type' => 'bool'],
        'sp_reservation_blocks_issue'   => ['type' => 'bool'],
        'sp_reservation_overdraw'       => ['type' => 'bool'],
        'sp_abc_a_pct'                  => ['type' => 'float', 'min' => 1,    'max' => 100],
        'sp_abc_b_pct'                  => ['type' => 'float', 'min' => 1,    'max' => 100],
        'sp_slow_moving_days'           => ['type' => 'int',   'min' => 1,    'max' => 3650],
        'sp_dead_stock_days'            => ['type' => 'int',   'min' => 1,    'max' => 3650],
        'sp_dead_stock_min_value'       => ['type' => 'float', 'min' => 0,    'max' => 1e12],
        'sp_excess_over_max_ratio'      => ['type' => 'float', 'min' => 1,    'max' => 100],
        'sp_critical_exempt_from_obsolete' => ['type' => 'bool'],
        'sp_substitute_require_approval' => ['type' => 'bool'],
        'sp_substitute_require_dates'   => ['type' => 'bool'],
        'sp_warehouse_allow_cmms_created' => ['type' => 'bool'],
        'sp_warehouse_quarantine_blocks_issue' => ['type' => 'bool'],
        'sp_stale_sync_hours'           => ['type' => 'int',   'min' => 1,    'max' => 8760],
        'sp_stale_sync_blocks_minmax'   => ['type' => 'bool'],
    ];
}

/**
 * Validate + persist config changes. Throws DomainException on bad input.
 * A guard key (phase33_*) is never in the schema, so it can never be switched on
 * through this endpoint.
 *
 * @param int $userId acting user, recorded in the audit payload (audit_log also
 *                    resolves the real session user server-side)
 * @return int number of settings changed
 */
function spO_setConfig(PDO $pdo, array $cfg, array $input, int $userId): int {
    $schema = spO_configSchema();
    $changed = 0;
    $before = [];
    $after = [];
    foreach ($input as $key => $raw) {
        $key = (string)$key;
        if (!isset($schema[$key])) {
            throw new DomainException("ไม่รู้จักการตั้งค่า '$key'", 400);
        }
        $spec = $schema[$key];
        $value = match ($spec['type']) {
            'bool'  => spO_inputBool($raw, $key),
            'int'   => (string)spO_clampInt((int)$raw, (int)$spec['min'], (int)$spec['max']),
            'float' => (string)spO_clampFloat((float)$raw, (float)$spec['min'], (float)$spec['max']),
            'enum'  => in_array((string)$raw, $spec['values'], true) ? (string)$raw : throw new DomainException("ค่าของ '$key' ไม่ถูกต้อง", 400),
        };
        $old = (string)($cfg[$key] ?? '');
        if ($old === $value) continue;
        $st = $pdo->prepare("UPDATE settings SET setting_value = ?, updated_at = NOW()
                             WHERE setting_key = ? AND setting_group = 'spare_optimization'");
        $st->execute([$value, $key]);
        $changed++;
        $before[$key] = $old;
        $after[$key] = $value;
    }
    if ($changed > 0) {
        $after['acting_user_id'] = $userId;
        audit_log($pdo, 'SPARE_OPT_CONFIG', SPO_MODULE, '', 'ปรับการตั้งค่าการวิเคราะห์อะไหล่', $before, $after);
    }
    return $changed;
}

function spO_clampInt(int $v, int $min, int $max): int {
    return max($min, min($max, $v));
}

function spO_clampFloat(float $v, float $min, float $max): float {
    if (!is_finite($v)) return $min; // NaN/INF from a bad client payload is never accepted
    return max($min, min($max, $v));
}

/**
 * Strict boolean coercion for API input.
 * Unlike spO_cfgBool() this REJECTS anything it does not understand, so a typo
 * (`"flase"`, `"yesss"`) can never silently turn a safety setting off.
 *
 * @throws DomainException 400
 */
function spO_inputBool(mixed $raw, string $key): string {
    if (is_bool($raw)) return $raw ? '1' : '0';
    if (is_int($raw) && ($raw === 0 || $raw === 1)) return (string)$raw;
    $s = strtolower(trim((string)$raw));
    if (in_array($s, ['1', 'true', 'yes', 'on'], true)) return '1';
    if (in_array($s, ['0', 'false', 'no', 'off'], true)) return '0';
    throw new DomainException("ค่า boolean ของ '$key' ไม่ถูกต้อง (ต้องเป็น 0/1, true/false, yes/no หรือ on/off)", 400);
}

/* =============================================================================
 * 2) SMALL UTILITIES
 * ========================================================================== */

/** Days between two datetimes (absolute, never negative). */
function spO_daysSince(?string $from, ?string $to = null): ?int {
    if ($from === null || $from === '' || str_starts_with($from, '0000')) return null;
    $to = $to ?? date('Y-m-d H:i:s');
    $a = strtotime($from);
    $b = strtotime($to);
    if ($a === false || $b === false) return null;
    return (int)floor(max(0, $b - $a) / 86400);
}

/** Is the Sage cache for this row older than the configured staleness window? */
function spO_isStale(array $part, array $cfg): bool {
    $hours = spO_cfgInt($cfg, 'sp_stale_sync_hours', 24);
    $last = $part['last_synced_at'] ?? null;
    if ($last === null || $last === '' || str_starts_with((string)$last, '0000')) return true;
    $ts = strtotime((string)$last);
    if ($ts === false) return true;
    return (time() - $ts) > $hours * 3600;
}

/**
 * Standard normal quantile for a service level, so the safety-stock formula is
 * a published, inspectable table rather than a hidden "model".
 */
function spO_zForServiceLevel(float $serviceLevelPct): float {
    // A list of pairs, not a map: PHP silently casts float array keys such as
    // 97.5 to 97, which would hand back the wrong quantile.
    static $table = [
        [50.0, 0.0000], [80.0, 0.8416], [85.0, 1.0364], [90.0, 1.2816],
        [95.0, 1.6449], [97.5, 1.9600], [98.0, 2.0537], [99.0, 2.3263],
        [99.5, 2.5758],
    ];
    $sl = spO_clampFloat($serviceLevelPct, 50.0, 99.5);
    foreach ($table as [$k, $v]) {
        if (abs($sl - $k) < 0.001) return $v;
    }
    // linear interpolation between the two nearest tabulated points
    for ($i = 0; $i < count($table) - 1; $i++) {
        [$lo, $vLo] = $table[$i];
        [$hi, $vHi] = $table[$i + 1];
        if ($sl > $lo && $sl < $hi) {
            $t = ($sl - $lo) / ($hi - $lo);
            return round($vLo + $t * ($vHi - $vLo), 4);
        }
    }
    return 1.6449; // 95% fallback
}

/** Money/number rounding used across responses so the UI never shows 3 decimals. */
function spO_r(float $v, int $d = 3): float {
    return round($v, $d);
}

/* =============================================================================
 * 3) WAREHOUSE REGISTRY
 * ========================================================================== */

/**
 * `spare_warehouses` is a CMMS MAINTENANCE registry keyed on the Sage location
 * code — it is not a warehouse master. Sage ICILOC stays authoritative.
 */
function spO_warehouses(PDO $pdo, bool $activeOnly = true): array {
    $sql = "SELECT w.*, u.full_name AS responsible_user_name,
                   COALESCE(pc.part_count, 0) AS part_count
            FROM spare_warehouses w
            LEFT JOIN users u ON u.id = w.responsible_user_id
            LEFT JOIN (
                SELECT UPPER(TRIM(location)) AS lcode, COUNT(*) AS part_count
                FROM spare_parts
                WHERE location IS NOT NULL AND TRIM(location) <> ''
                GROUP BY UPPER(TRIM(location))
            ) pc ON pc.lcode = UPPER(TRIM(w.code))";
    if ($activeOnly) $sql .= " WHERE w.is_active = 1";
    $sql .= " ORDER BY w.code";
    $st = $pdo->query($sql);
    $rows = $st ? $st->fetchAll(PDO::FETCH_ASSOC) : [];
    return array_map(function (array $r): array {
        $r['id'] = (int)$r['id'];
        $r['is_issue_point'] = (int)$r['is_issue_point'] === 1;
        $r['is_quarantine'] = (int)$r['is_quarantine'] === 1;
        $r['is_active'] = (int)$r['is_active'] === 1;
        $r['part_count'] = (int)($r['part_count'] ?? 0);
        return $r;
    }, $rows);
}

/**
 * Discover Sage location codes from the CMMS item cache and register any that
 * are not yet in `spare_warehouses`. This is a ONE-WAY sync: CMMS never
 * invents a warehouse that Sage does not know about.
 *
 * @return array{created:string[],existing:string[],blocked:string[]}
 */
function spO_syncWarehousesFromSage(PDO $pdo, array $cfg, int $userId): array {
    // The CMMS item cache has no ICILOC description, so a discovered warehouse is
    // registered as its own code and left for a planner to name. Inventing a
    // "description" from an item name would be a fabricated label.
    $st = $pdo->query("SELECT TRIM(location) AS location, COUNT(*) AS part_count
                       FROM spare_parts
                       WHERE location IS NOT NULL AND TRIM(location) <> ''
                       GROUP BY TRIM(location) ORDER BY location");
    $locations = $st ? $st->fetchAll(PDO::FETCH_ASSOC) : [];

    $known = [];
    foreach (spO_warehouses($pdo, false) as $w) {
        $known[mb_strtoupper(trim((string)$w['code']))] = (int)$w['id'];
    }

    $out = ['created' => [], 'existing' => [], 'blocked' => []];
    $ins = $pdo->prepare("INSERT INTO spare_warehouses (code, name, source, sage_description, is_active, last_synced_at, created_by)
                          VALUES (?, ?, 'sage_sync', NULL, 1, NOW(), ?)
                          ON DUPLICATE KEY UPDATE last_synced_at = NOW()");
    foreach ($locations as $loc) {
        $code = trim((string)$loc['location']);
        if ($code === '') continue;
        $key = mb_strtoupper($code);
        if (isset($known[$key])) {
            $out['existing'][] = $code;
            $pdo->prepare("UPDATE spare_warehouses SET last_synced_at = NOW() WHERE id = ?")->execute([$known[$key]]);
            continue;
        }
        $ins->execute([$code, $code, $userId ?: null]);
        $out['created'][] = $code;
    }
    if ($out['created'] !== []) {
        audit_log($pdo, 'SPARE_WAREHOUSE_SYNC', 'spare_warehouses', '', 'ซิงก์คลังจากรหัสคลังใน Sage', null, $out);
    }
    return $out;
}

/** Register/maintain a single warehouse. `code` must exist in the Sage item cache. */
function spO_warehouseRegister(PDO $pdo, array $cfg, array $input, int $userId): array {
    $code = mb_strtoupper(trim((string)($input['code'] ?? '')));
    if ($code === '') throw new DomainException('กรุณาระบุรหัสคลัง (code)', 400);

    // The code must be discoverable in the Sage-sourced item cache.
    $st = $pdo->prepare("SELECT COUNT(*) FROM spare_parts WHERE UPPER(TRIM(location)) = ?");
    $st->execute([$code]);
    $inSageCache = (int)$st->fetchColumn() > 0;
    if (!$inSageCache && !spO_cfgBool($cfg, 'sp_warehouse_allow_cmms_created')) {
        throw new DomainException("ไม่พบรหัสคลัง '$code' ในข้อมูลจาก Sage 300 — CMMS ไม่สร้างคลังที่ Sage ไม่มีเอง (sp_warehouse_allow_cmms_created = 0)", 409);
    }

    $name = trim((string)($input['name'] ?? $code));
    $isIssue = spO_inputBool($input['is_issue_point'] ?? '1', 'is_issue_point') === '1';
    $isQuar  = spO_inputBool($input['is_quarantine'] ?? '0', 'is_quarantine') === '1';
    $active  = array_key_exists('is_active', $input)
        ? spO_inputBool($input['is_active'], 'is_active') === '1'
        : true;
    $notes   = trim((string)($input['notes'] ?? '')) ?: null;

    $check = $pdo->prepare('SELECT id FROM spare_warehouses WHERE code = ?');
    $check->execute([$code]);
    $id = (int)($check->fetchColumn() ?: 0);

    if ($id > 0) {
        $pdo->prepare("UPDATE spare_warehouses
                       SET name = ?, is_issue_point = ?, is_quarantine = ?, is_active = ?, notes = ?
                       WHERE id = ?")
            ->execute([$name, $isIssue ? 1 : 0, $isQuar ? 1 : 0, $active ? 1 : 0, $notes, $id]);
        audit_log($pdo, 'SPARE_WAREHOUSE_UPDATE', 'spare_warehouses', $id, "แก้ไขคลัง $code", null, $input);
    } else {
        $pdo->prepare("INSERT INTO spare_warehouses (code, name, source, is_issue_point, is_quarantine, is_active, notes, last_synced_at, created_by)
                       VALUES (?, ?, ?, ?, ?, ?, ?, NOW(), ?)")
            ->execute([$code, $name, $inSageCache ? 'sage_sync' : 'cmms', $isIssue ? 1 : 0, $isQuar ? 1 : 0, $active ? 1 : 0, $notes, $userId ?: null]);
        $id = (int)$pdo->lastInsertId();
        audit_log($pdo, 'SPARE_WAREHOUSE_CREATE', 'spare_warehouses', $id, "เพิ่มคลัง $code", null, $input);
    }
    return ['id' => $id, 'code' => $code, 'in_sage_cache' => $inSageCache];
}

/* =============================================================================
 * 4) MOVEMENT LEDGER — the single writer for spare_part_transactions
 * ========================================================================== */

/** Direction of a movement type. `null` = unknown, must be derived from balances. */
function spO_typeSign(string $type): ?int {
    return match ($type) {
        'receipt', 'return'   => 1,
        'withdrawal', 'scrap' => -1,
        default               => null, // adjustment — needs qty_before/qty_after
    };
}

/** Movements that represent actual DEMAND (stock leaving the building). */
function spO_isConsumption(array $row): bool {
    $delta = spO_rowDelta($row);
    return $delta !== null && $delta < 0;
}

/**
 * Signed on-hand delta for a ledger row.
 * Prefers the recorded before/after balances (authoritative); falls back to the
 * movement type. Returns null when the direction genuinely cannot be known.
 */
function spO_rowDelta(array $row): ?float {
    $qb = $row['qty_before'] ?? null;
    $qa = $row['qty_after'] ?? null;
    if ($qb !== null && $qa !== null && $qb !== '') {
        return (float)$qa - (float)$qb;
    }
    $sign = spO_typeSign((string)($row['type'] ?? ''));
    if ($sign === null) return null;
    $qty = (float)($row['quantity'] ?? 0);
    // an adjustment may already carry a signed quantity
    if ($sign === 1 && $qty < 0) return $qty;
    return $sign * abs($qty);
}

/**
 * Record ONE movement in the CMMS ledger with full Phase 33 provenance.
 *
 * This is the only place that writes `spare_part_transactions`, so demand
 * analytics always have real rows to aggregate. It:
 *   - snapshots qty_before / qty_after from the CMMS cache
 *   - stamps which code path moved the stock (`balance_source`)
 *   - dedupes on `client_action_id` (offline/retry safety)
 *   - updates `spare_parts.last_movement_at` — never `updated_at`, which is a
 *     row-maintenance timestamp and would fabricate a "movement"
 *
 * `allow_negative` exists because a real issue can still be short in practice;
 * it is opt-in per call so the default stays non-negative (a hard brief rule).
 *
 * @return array{inserted:bool,id:?int,duplicate:bool}
 */
function spO_recordMovement(PDO $pdo, array $movement, ?string $clientActionId = null): array {
    $partId = (int)($movement['spare_part_id'] ?? 0);
    if ($partId <= 0) throw new DomainException('ต้องระบุ spare_part_id', 400);

    $type = (string)($movement['type'] ?? '');
    if (!in_array($type, ['receipt', 'return', 'scrap', 'withdrawal', 'adjustment'], true)) {
        throw new DomainException("ชนิดการเคลื่อนไหว '$type' ไม่ถูกต้อง", 400);
    }

    $qty = (float)($movement['quantity'] ?? 0);
    if (!is_finite($qty)) throw new DomainException('จำนวนไม่ถูกต้อง', 400);
    if ($qty === 0.0 && !array_key_exists('qty_after', $movement)) {
        throw new DomainException('จำนวนต้องไม่เป็นศูนย์', 400);
    }

    $clientActionId = $clientActionId !== null ? substr(trim($clientActionId), 0, 64) : null;
    if ($clientActionId !== null && $clientActionId !== '') {
        $dup = $pdo->prepare('SELECT id FROM spare_part_transactions WHERE client_action_id = ?');
        $dup->execute([$clientActionId]);
        $existing = $dup->fetchColumn();
        if ($existing !== false) {
            return ['inserted' => false, 'id' => (int)$existing, 'duplicate' => true];
        }
    }

    $st = $pdo->prepare('SELECT stock_qty, unit_price, last_synced_at FROM spare_parts WHERE id = ?');
    $st->execute([$partId]);
    $part = $st->fetch(PDO::FETCH_ASSOC);
    if (!$part) throw new DomainException("ไม่พบอะไหล่ #$partId", 404);

    $qtyBefore = (float)$part['stock_qty'];
    $sign = spO_typeSign($type);
    $qtyAfter = array_key_exists('qty_after', $movement) && $movement['qty_after'] !== null
        ? (float)$movement['qty_after']
        : ($sign === null ? $qtyBefore + $qty : $qtyBefore + ($sign * abs($qty)));

    // Hard rule: no negative stock unless a caller explicitly opts in.
    if ($qtyAfter < 0 && empty($movement['allow_negative'])) {
        throw new DomainException(
            "สต็อกจะติดลบ (คงเหลือ $qtyBefore − $qty = $qtyAfter) — ระบบไม่ให้สต็อกติดลบโดยค่าเริ่มต้น",
            409
        );
    }

    $balanceSource = (string)($movement['balance_source'] ?? 'adjustment');
    if (!in_array($balanceSource, ['sage_sync', 'stock_take', 'wo_usage', 'pm_usage', 'issue', 'return', 'adjustment'], true)) {
        $balanceSource = 'adjustment';
    }

    $movementDate = (string)($movement['movement_date'] ?? date('Y-m-d'));
    $movementDate = $movementDate !== '' ? substr($movementDate, 0, 10) : date('Y-m-d');
    if (!preg_match('/^\d{4}-\d{2}-\d{2}$/', $movementDate)) {
        throw new DomainException("วันที่เคลื่อนไหว '$movementDate' ไม่ถูกต้อง (ต้องเป็น YYYY-MM-DD)", 400);
    }

    $ins = $pdo->prepare("INSERT INTO spare_part_transactions
        (spare_part_id, type, quantity, unit_price, reference_type, reference_no, notes,
         qty_before, qty_after, warehouse_id, movement_date, balance_source, confirmed_by_sage,
         client_action_id, created_by, created_at)
        VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,NOW())");
    $ins->execute([
        $partId,
        $type,
        abs($qty) ?: 0.0,
        isset($movement['unit_price']) ? (float)$movement['unit_price'] : (float)$part['unit_price'],
        mb_substr((string)($movement['reference_type'] ?? ''), 0, 50) ?: null,
        mb_substr((string)($movement['reference_no'] ?? ''), 0, 100) ?: null,
        $movement['notes'] ?? null,
        $qtyBefore,
        $qtyAfter,
        $movement['warehouse_id'] ?? null,
        $movementDate,
        $balanceSource,
        !empty($movement['confirmed_by_sage']) ? 1 : 0,
        ($clientActionId !== null && $clientActionId !== '') ? $clientActionId : null,
        $movement['created_by'] ?? null,
    ]);
    $id = (int)$pdo->lastInsertId();

    // Keep the CMMS cache and last_movement_at in step with the ledger.
    $pdo->prepare('UPDATE spare_parts SET stock_qty = ?, last_movement_at = NOW(), updated_at = NOW() WHERE id = ?')
        ->execute([$qtyAfter, $partId]);

    return ['inserted' => true, 'id' => $id, 'duplicate' => false];
}

/**
 * Recompute `spare_parts.reserved_qty` from the reservation ledger.
 *
 * `reserved_qty` was previously a dead column with no writer, which made every
 * availability calculation in the system wrong. It is now DERIVED — a cache of
 * the sum of active holds — and must never be written directly by an API.
 *
 * @return array{updated:int,parts:array<int,float>}
 */
function spO_recomputeReservedQty(PDO $pdo, ?int $partId = null): array {
    $sql = "SELECT spare_part_id, SUM(GREATEST(qty - qty_consumed, 0)) AS held
            FROM spare_part_reservations
            WHERE status IN ('held','partially_consumed')";
    $params = [];
    if ($partId !== null) {
        $sql .= " AND spare_part_id = ?";
        $params[] = $partId;
    }
    $sql .= " GROUP BY spare_part_id";
    $st = $pdo->prepare($sql);
    $st->execute($params);
    $held = [];
    foreach ($st->fetchAll(PDO::FETCH_ASSOC) as $r) {
        $held[(int)$r['spare_part_id']] = (float)$r['held'];
    }

    // Parts that hold nothing must be reset to 0, not left stale.
    $resetSql = "UPDATE spare_parts SET reserved_qty = 0
                 WHERE (reserved_qty <> 0 OR reserved_qty IS NULL)";
    $resetParams = [];
    if ($partId !== null) {
        $resetSql .= " AND id = ?";
        $resetParams[] = $partId;
    } else {
        $resetSql .= " AND id NOT IN (SELECT DISTINCT spare_part_id FROM spare_part_reservations
                                     WHERE status IN ('held','partially_consumed'))";
    }
    $pdo->prepare($resetSql)->execute($resetParams);

    $upd = $pdo->prepare('UPDATE spare_parts SET reserved_qty = ? WHERE id = ?');
    $updated = 0;
    foreach ($held as $pid => $qty) {
        $upd->execute([$qty, $pid]);
        $updated++;
    }
    return ['updated' => $updated, 'parts' => $held];
}

/**
 * Authoritative held quantity for a part, straight from the reservation table.
 *
 * `spare_parts.reserved_qty` is only a CACHE of this, so availability math that
 * decides whether a hold is allowed reads the ledger, never the cache.
 *
 * @return array{qty:float,active:int}
 */
function spO_heldQty(PDO $pdo, int $partId): array {
    $st = $pdo->prepare("SELECT COALESCE(SUM(GREATEST(qty - qty_consumed, 0)), 0) AS qty,
                                COUNT(*) AS n
                         FROM spare_part_reservations
                         WHERE spare_part_id = ? AND status IN ('held','partially_consumed')");
    $st->execute([$partId]);
    $row = $st->fetch(PDO::FETCH_ASSOC) ?: ['qty' => 0, 'n' => 0];
    return ['qty' => (float)$row['qty'], 'active' => (int)$row['n']];
}

/* =============================================================================
 * 5) DEMAND ANALYTICS — real recorded movements only
 * ========================================================================== */

/**
 * Aggregate REAL consumption for one part over the configured window.
 *
 * @return array{
 *   reliable:bool, reason:?string, movements:int, consumed_qty:float,
 *   first_movement:?string, last_movement:?string, days_span:int,
 *   observed_days:int, days_with_consumption:int, window_days:int,
 *   avg_daily_demand:float, std_dev_daily:float,
 *   annual_demand:float, inbound_qty:float
 * }
 */
function spO_demandStats(PDO $pdo, int $partId, array $cfg, ?string $until = null): array {
    $windowDays = spO_cfgInt($cfg, 'sp_demand_window_days', 365);
    $until = $until ?? date('Y-m-d H:i:s');
    $since = date('Y-m-d H:i:s', strtotime($until) - $windowDays * 86400);

    $st = $pdo->prepare("SELECT type, quantity, qty_before, qty_after, movement_date, created_at, balance_source
                         FROM spare_part_transactions
                         WHERE spare_part_id = ? AND created_at >= ?
                         ORDER BY created_at ASC");
    $st->execute([$partId, $since]);
    $rows = $st->fetchAll(PDO::FETCH_ASSOC);

    $out = [
        'reliable'         => false,
        'reason'           => null,
        'movements'        => 0,
        'consumed_qty'     => 0.0,
        'inbound_qty'      => 0.0,
        'first_movement'   => null,
        'last_movement'    => null,
        'days_span'        => 0,
        'observed_days'    => 0,
        'days_with_consumption' => 0,
        'window_days'      => $windowDays,
        'avg_daily_demand' => 0.0,
        'std_dev_daily'    => 0.0,
        'annual_demand'    => 0.0,
    ];
    if ($rows === []) {
        $out['reason'] = 'ไม่มีการเคลื่อนไหวที่บันทึกไว้เลย — ยังคำนวณความต้องการจริงไม่ได้';
        return $out;
    }

    $firstTs = null;
    $lastTs = null;
    $consumptionByDay = [];
    foreach ($rows as $r) {
        $ts = strtotime((string)($r['movement_date'] ?: $r['created_at']));
        if ($ts === false) continue;
        $firstTs = $firstTs === null ? $ts : min($firstTs, $ts);
        $lastTs = $lastTs === null ? $ts : max($lastTs, $ts);

        $delta = spO_rowDelta($r);
        if ($delta === null) continue; // direction unknown — excluded, never guessed
        if ($delta < 0) {
            $qty = -$delta;
            $out['consumed_qty'] += $qty;
            $out['movements']++;
            $day = date('Y-m-d', $ts);
            $consumptionByDay[$day] = ($consumptionByDay[$day] ?? 0.0) + $qty;
        } else {
            $out['inbound_qty'] += $delta;
        }
    }

    if ($firstTs !== null) {
        $out['first_movement'] = date('Y-m-d H:i:s', $firstTs);
        $out['last_movement'] = date('Y-m-d H:i:s', $lastTs);
        $out['days_span'] = max(1, (int)floor(($lastTs - $firstTs) / 86400) + 1);
    }

    $minMovements = spO_cfgInt($cfg, 'sp_demand_min_movements', 3);
    $minSpan = spO_cfgInt($cfg, 'sp_demand_min_days_span', 90);

    if ($out['movements'] < $minMovements) {
        $out['reason'] = "มีการเบิก/ตัดเพียง {$out['movements']} ครั้ง (ต้อง >= {$minMovements} ครั้ง) — ข้อมูลไม่พอคำนวณความต้องการ";
    } elseif ($out['days_span'] < $minSpan) {
        $out['reason'] = "ข้อมูลครอบคลุมแค่ {$out['days_span']} วัน (ต้อง >= {$minSpan} วัน) — ข้อมูลไม่พอคำนวณความต้องการ";
    } else {
        $out['reliable'] = true;
    }

    // Daily series across the observed span (not the whole window) so a part
    // that only started moving last month is not diluted to a fake ~0 rate.
    // Days WITHOUT consumption are part of that series as explicit zeros —
    // otherwise the standard deviation would describe only the busy days and
    // the safety stock would be systematically too small.
    $span = max(1, $out['days_span']);
    $out['observed_days'] = $span;
    $out['avg_daily_demand'] = spO_r($out['consumed_qty'] / $span);
    $out['annual_demand'] = spO_r($out['avg_daily_demand'] * 365);

    if ($firstTs !== null && $span <= 3660) {
        $vals = [];
        for ($i = 0; $i < $span; $i++) {
            $day = date('Y-m-d', $firstTs + ($i * 86400));
            $vals[] = $consumptionByDay[$day] ?? 0.0;
        }
    } else {
        $vals = array_values($consumptionByDay);
    }
    $out['days_with_consumption'] = count($consumptionByDay);
    if (count($vals) > 1) {
        $mean = array_sum($vals) / count($vals);
        $var = 0.0;
        foreach ($vals as $v) {
            $var += ($v - $mean) ** 2;
        }
        $out['std_dev_daily'] = spO_r(sqrt($var / (count($vals) - 1)));
    } else {
        $out['std_dev_daily'] = 0.0;
    }

    return $out;
}

/* =============================================================================
 * 6) AVAILABILITY / STOCKOUT RISK — the canonical predicate
 * ========================================================================== */

/**
 * Derive safety stock + reorder point from RELIABLE demand.
 *
 * This is the single place the formula lives, so the number shown on the
 * availability list and the number proposed on the min/max page can never
 * disagree. Returns null when the inputs do not justify a derived value — a
 * null here is an honest "not computable yet", never a silent zero.
 *
 *   safety stock  = z(service level) × σ(daily) × √lead × safety factor
 *   reorder point = avg daily × lead + safety stock
 *
 * @return array{safety_stock:float,reorder_point:float,inputs:array}|null
 */
function spO_deriveReorderPoint(array $part, array $cfg, ?array $demand): ?array {
    if ($demand === null || empty($demand['reliable'])) return null;

    $lead = (int)($part['lead_time_days'] ?? 0) ?: spO_cfgInt($cfg, 'sp_default_lead_time_days', 30);
    $sl   = (float)($part['service_level'] ?? 0) ?: spO_cfgFloat($cfg, 'sp_default_service_level', 95.0);
    $leadDays = max(1, $lead);
    $z = spO_zForServiceLevel($sl);

    $safetyStock = $z * (float)$demand['std_dev_daily'] * sqrt($leadDays);
    $factor = spO_cfgFloat($cfg, 'sp_safety_stock_factor', 0.5);
    if ($factor > 0) $safetyStock *= $factor;

    return [
        'safety_stock'  => spO_r($safetyStock),
        'reorder_point' => spO_r(((float)$demand['avg_daily_demand'] * $leadDays) + $safetyStock),
        'inputs'        => [
            'z_score'             => $z,
            'lead_time_days'      => $leadDays,
            'service_level'       => $sl,
            'safety_stock_factor' => $factor,
            'avg_daily_demand'    => (float)$demand['avg_daily_demand'],
            'std_dev_daily'       => (float)$demand['std_dev_daily'],
            'movements'           => (int)$demand['movements'],
            'days_span'           => (int)$demand['days_span'],
        ],
    ];
}

/**
 * Availability for one part row (already joined with its reservation total).
 *
 * @param array $part   spare_parts row + `reserved_from_ledger`
 * @param array $cfg
 * @param array|null $demand pre-computed spO_demandStats
 */
function spO_availability(array $part, array $cfg, ?array $demand = null): array {
    $onHand   = (float)($part['stock_qty'] ?? 0);
    $reserved = array_key_exists('reserved_from_ledger', $part)
        ? (float)$part['reserved_from_ledger']
        : (float)($part['reserved_qty'] ?? 0);
    $available = spO_r($onHand - $reserved);
    $minStock = (float)($part['min_stock'] ?? 0);
    $maxStock = (float)($part['max_stock'] ?? 0);
    $safety   = (float)($part['safety_stock'] ?? 0);
    $level    = (string)($part['criticality_level'] ?? '');
    $isCritical = $level === 'A' || (int)($part['is_critical_spare'] ?? 0) === 1;

    $stale = spO_isStale($part, $cfg);
    $blockMinmax = $stale && spO_cfgBool($cfg, 'sp_stale_sync_blocks_minmax', true);

    // Reorder point: an explicit human value always wins. Otherwise it may only
    // be derived from RELIABLE demand, and never from stale Sage data.
    $manualRop = $part['reorder_point'] ?? null;
    $derived = $blockMinmax ? null : spO_deriveReorderPoint($part, $cfg, $demand);
    if ($manualRop !== null && $manualRop !== '') {
        $reorderPoint = (float)$manualRop;
        $reorderPointSource = 'manual';
    } elseif ($derived !== null) {
        $reorderPoint = $derived['reorder_point'];
        $reorderPointSource = 'derived';
    } else {
        $reorderPoint = null;
        $reorderPointSource = 'none';
    }

    // ── status ladder (canonical, one place) ──
    $ratio = spO_cfgFloat($cfg, 'sp_excess_over_max_ratio', 1.0);
    if ($available <= 0) {
        $status = 'out_of_stock';
    } elseif ($safety > 0 && $available <= $safety) {
        $status = 'below_safety';
    } elseif ($reorderPoint !== null && $available <= $reorderPoint) {
        $status = 'below_reorder';
    } elseif ($minStock > 0 && $available <= $minStock) {
        $status = 'below_min';
    } elseif ($maxStock > 0 && $onHand > $maxStock * $ratio) {
        $status = 'excess';
    } else {
        $status = 'ok';
    }

    // ── risk level ──
    if ($available <= 0) {
        $risk = 'critical';
    } elseif ($status === 'below_safety' && $isCritical) {
        $risk = 'high';
    } elseif ($status === 'below_safety' || $status === 'below_reorder') {
        $risk = 'medium';
    } elseif ($status === 'below_min' && $isCritical) {
        $risk = 'medium';
    } else {
        $risk = 'low';
    }

    $shortfall = 0.0;
    if ($reorderPoint !== null && $available < $reorderPoint) {
        $shortfall = spO_r($reorderPoint - $available);
    } elseif ($minStock > 0 && $available < $minStock) {
        $shortfall = spO_r($minStock - $available);
    }

    return [
        'on_hand'               => spO_r($onHand),
        'reserved'              => spO_r($reserved),
        'available'             => $available,
        'min_stock'             => spO_r($minStock),
        'max_stock'             => spO_r($maxStock),
        'safety_stock'          => spO_r($safety),
        'reorder_point'         => $reorderPoint,
        'reorder_point_source'  => $reorderPointSource,
        'derived_safety_stock'  => $derived['safety_stock'] ?? null,
        'derived_inputs'        => $derived['inputs'] ?? null,
        'shortfall'             => $shortfall,
        'status'                => $status,
        'risk_level'            => $risk,
        'criticality_level'     => $level !== '' ? $level : null,
        'is_critical_spare'     => $isCritical,
        'as_of'                 => $part['last_synced_at'] ?? null,
        'last_known_data'       => $stale,
        'minmax_blocked_stale'  => $blockMinmax,
    ];
}

/**
 * Availability rows for a page/list, with the reservation ledger aggregated in
 * SQL (never N+1) and demand computed only for the rows actually returned.
 *
 * `status` and `needs_reorder` are DERIVED predicates (they depend on demand),
 * so they cannot be filtered in SQL. When one of them is active the scan is
 * widened and the page is cut afterwards — filtering after a SQL LIMIT would
 * silently drop rows and make the total a lie. `total` always describes the
 * filtered set.
 *
 * @return array{rows:array,total:int,filtered_in_php:bool}
 */
function spO_availabilityRows(PDO $pdo, array $cfg, array $opts = []): array {
    $limit  = max(1, min(1000, (int)($opts['limit'] ?? 200)));
    $offset = max(0, (int)($opts['offset'] ?? 0));
    $search = trim((string)($opts['search'] ?? ''));
    $status = trim((string)($opts['status'] ?? ''));
    $level  = trim((string)($opts['criticality'] ?? ''));
    $cat    = trim((string)($opts['category'] ?? ''));
    $abc    = trim((string)($opts['abc'] ?? ''));
    $wh     = trim((string)($opts['warehouse'] ?? ''));
    $sort   = (string)($opts['sort'] ?? 'code');
    $needsReorderOnly = !empty($opts['needs_reorder']);

    $where = [];
    $params = [];
    if ($search !== '') {
        $where[] = "(p.code LIKE ? OR p.name LIKE ? OR p.sage_item_no LIKE ?)";
        $like = '%' . $search . '%';
        array_push($params, $like, $like, $like);
    }
    if ($cat !== '') { $where[] = "p.category = ?"; $params[] = $cat; }
    if ($abc !== '') { $where[] = "p.abc_class = ?"; $params[] = $abc; }
    if ($level !== '') { $where[] = "c.level = ?"; $params[] = $level; }
    if ($wh !== '') {
        if (ctype_digit($wh)) { $where[] = "p.warehouse_id = ?"; $params[] = (int)$wh; }
        else { $where[] = "UPPER(TRIM(p.location)) = ?"; $params[] = mb_strtoupper($wh); }
    }
    $whereSql = $where === [] ? '' : (' WHERE ' . implode(' AND ', $where));

    $cnt = $pdo->prepare("SELECT COUNT(*) FROM spare_parts p
                          LEFT JOIN spare_part_criticality c ON c.spare_part_id = p.id AND c.is_current = 1" . $whereSql);
    $cnt->execute($params);
    $total = (int)$cnt->fetchColumn();

    $orderBy = match ($sort) {
        'value'      => 'p.stock_qty * p.unit_price DESC, p.code',
        'stock'      => 'p.stock_qty DESC, p.code',
        'name'       => 'p.name, p.code',
        default      => 'p.code',
    };

    // A derived filter has to see the whole candidate set before it can page.
    $derivedFilter = $status !== '' || $needsReorderOnly;
    $scanLimit = $derivedFilter ? 20000 : $limit;
    $scanOffset = $derivedFilter ? 0 : $offset;

    $sql = "SELECT p.*,
                   COALESCE(r.held, 0) AS reserved_from_ledger,
                   c.level AS criticality_level,
                   c.is_critical_spare AS is_critical_spare
            FROM spare_parts p
            LEFT JOIN (
                SELECT spare_part_id, SUM(GREATEST(qty - qty_consumed, 0)) AS held
                FROM spare_part_reservations
                WHERE status IN ('held','partially_consumed')
                GROUP BY spare_part_id
            ) r ON r.spare_part_id = p.id
            LEFT JOIN spare_part_criticality c ON c.spare_part_id = p.id AND c.is_current = 1"
        . $whereSql
        . " ORDER BY $orderBy LIMIT $scanLimit OFFSET $scanOffset";
    $st = $pdo->prepare($sql);
    $st->execute($params);
    $rows = $st->fetchAll(PDO::FETCH_ASSOC);

    $out = [];
    foreach ($rows as $r) {
        $demand = spO_demandStats($pdo, (int)$r['id'], $cfg);
        $avail = spO_availability($r, $cfg, $demand);
        if ($status !== '' && $avail['status'] !== $status) continue;
        if ($needsReorderOnly && $avail['shortfall'] <= 0) continue;
        $out[] = spO_shapeRow($r, $avail, $demand);
    }

    if ($derivedFilter) {
        $total = count($out);
        $out = array_slice($out, $offset, $limit);
    }

    return ['rows' => $out, 'total' => $total, 'filtered_in_php' => $derivedFilter];
}

/** Public shape of one spare-part row in API responses. */
/** Everything the optimization detail screen needs for ONE part, in one round trip. */
function spO_partDetail(PDO $pdo, array $cfg, int $partId): array {
    if ($partId <= 0) throw new DomainException('ต้องระบุ spare_part_id', 400);
    $st = $pdo->prepare("SELECT p.*,
                                COALESCE(r.held, 0) AS reserved_from_ledger,
                                c.level AS criticality_level,
                                c.is_critical_spare AS is_critical_spare
                         FROM spare_parts p
                         LEFT JOIN (
                             SELECT spare_part_id, SUM(GREATEST(qty - qty_consumed, 0)) AS held
                             FROM spare_part_reservations
                             WHERE status IN ('held','partially_consumed')
                             GROUP BY spare_part_id
                         ) r ON r.spare_part_id = p.id
                         LEFT JOIN spare_part_criticality c ON c.spare_part_id = p.id AND c.is_current = 1
                         WHERE p.id = ?");
    $st->execute([$partId]);
    $part = $st->fetch(PDO::FETCH_ASSOC);
    if (!$part) throw new DomainException("ไม่พบอะไหล่ #$partId", 404);

    $demand = spO_demandStats($pdo, $partId, $cfg);
    return [
        'part'        => spO_shapeRow($part, spO_availability($part, $cfg, $demand), $demand),
        'demand'      => $demand,
        'minmax'      => spO_calculateMinMax($pdo, $partId, $cfg, $demand),
        'criticality' => spO_criticalityGet($pdo, $partId),
        'criticality_history' => spO_criticalityHistory($pdo, $partId),
        'substitutes' => spO_substitutesList($pdo, $partId),
        'reservations' => spO_activeReservations($pdo, $partId),
        'held'        => spO_heldQty($pdo, $partId),
    ];
}

function spO_shapeRow(array $r, array $avail, ?array $demand = null): array {
    return [
        'id'                 => (int)$r['id'],
        'code'               => $r['code'] ?? null,
        'sage_item_no'       => $r['sage_item_no'] ?? null,
        'name'               => $r['name'] ?? null,
        'category'           => $r['category'] ?? null,
        'unit'               => $r['unit'] ?? null,
        'unit_price'         => (float)($r['unit_price'] ?? 0),
        'stock_value'        => spO_r((float)($r['stock_qty'] ?? 0) * (float)($r['unit_price'] ?? 0), 2),
        'location'           => $r['location'] ?? null,
        'warehouse_id'       => $r['warehouse_id'] !== null ? (int)$r['warehouse_id'] : null,
        'abc_class'          => $r['abc_class'] ?? null,
        'minmax_policy'      => $r['minmax_policy'] ?? 'unset',
        'minmax_locked'      => (int)($r['minmax_locked'] ?? 0) === 1,
        'minmax_reason'      => $r['minmax_reason'] ?? null,
        'lead_time_days'     => $r['lead_time_days'] !== null ? (int)$r['lead_time_days'] : null,
        'service_level'      => $r['service_level'] !== null ? (float)$r['service_level'] : null,
        'last_movement_at'   => $r['last_movement_at'] ?? null,
        'availability'       => $avail,
        'demand'             => $demand,
    ];
}

