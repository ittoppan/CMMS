<?php
/* ═══════════════════════════════════════════════════════════════════════════
 * 9. Skill matrix, gap analysis, qualification
 * ═══════════════════════════════════════════════════════════════════════════ */

/**
 * The skill matrix: every catalog skill × every candidate, with the level each holds.
 * A cell with no record is level 0 — NOT "qualified".
 */
function wf_skill_matrix(PDO $pdo, ?array $userIds = null): array {
    $skills = wf_skills($pdo);
    $sql = 'SELECT user_id, skill_id, skill_level, valid_until FROM technician_skills WHERE skill_id IS NOT NULL';
    if ($userIds) {
        $ids = array_values(array_unique(array_filter(array_map('intval', $userIds))));
        if (!$ids) return ['skills' => [], 'people' => [], 'cells' => []];
        $sql .= ' AND user_id IN (' . implode(',', $ids) . ')';
    }
    $st = $pdo->prepare($sql);
    $st->execute();
    $hold = [];
    foreach ($st->fetchAll(PDO::FETCH_ASSOC) as $r) {
        $hold[(int)$r['user_id']][(int)$r['skill_id']] = [
            'level' => (int)$r['skill_level'],
            'valid_until' => $r['valid_until'] ?: null,
        ];
    }

    $psql = 'SELECT id, full_name, position, department_id FROM users WHERE ' . wf_staff_where();
    if ($userIds) {
        $ids = array_values(array_unique(array_filter(array_map('intval', $userIds))));
        if ($ids) $psql .= ' AND id IN (' . implode(',', $ids) . ')';
    }
    $psql .= ' ORDER BY full_name';
    $people = $pdo->query($psql)->fetchAll(PDO::FETCH_ASSOC);

    $cells = [];
    foreach ($people as $p) {
        $uid = (int)$p['id'];
        foreach ($skills as $s) {
            $sid = (int)$s['id'];
            $h = $hold[$uid][$sid] ?? null;
            $level = $h['level'] ?? 0;
            $minLevel = (int)$s['min_level'];
            $cells[] = [
                'user_id' => $uid,
                'skill_id' => $sid,
                'level' => $level,
                'meets' => $level >= $minLevel && $level > 0,
                'min_level' => $minLevel,
                'valid_until' => $h['valid_until'] ?? null,
                'recorded' => $h !== null,
            ];
        }
    }
    return ['skills' => $skills, 'people' => $people, 'cells' => $cells];
}

/**
 * Requirement resolution for a work order.
 * Combines the free-text repair.required_skill (102 live rows, no schema change) with
 * wf_skill_requirements. Text that does not resolve is reported, never guessed.
 * @return array{required:array<int,array{skill_id:int,code:string,name:string,min_level:int,
 *                 source:string,resolved:bool}>,unmapped:array<int,string>}
 */
function wf_required_skills_for_work_order(PDO $pdo, array $wo): array {
    $required = [];
    $unmapped = [];

    // (a) context rules from wf_skill_requirements
    // Scopes come from masters that already exist. asset_registry has no
    // asset_type_id, so asset grouping uses the asset's own attributes
    // (id / category / criticality) instead of a parallel asset-type master.
    $scopes = [];
    if (!empty($wo['asset_id'])) {
        $a = $pdo->prepare('SELECT id, category, criticality FROM asset_registry WHERE id = ?');
        $a->execute([(int)$wo['asset_id']]);
        $asset = $a->fetch(PDO::FETCH_ASSOC);
        if ($asset) {
            $scopes[] = ['asset', (int)$asset['id'], ''];
            $cat = trim((string)($asset['category'] ?? ''));
            if ($cat !== '') $scopes[] = ['asset_category', 0, $cat];
            $crit = trim((string)($asset['criticality'] ?? ''));
            if ($crit !== '') $scopes[] = ['asset_criticality', 0, $crit];
        }
    }
    if (!empty($wo['repair_type_id'])) $scopes[] = ['repair_type', (int)$wo['repair_type_id'], ''];
    if (!empty($wo['work_zone_id'])) $scopes[] = ['work_zone', (int)$wo['work_zone_id'], ''];
    if (!empty($wo['department_id'])) $scopes[] = ['department', (int)$wo['department_id'], ''];

    foreach ($scopes as [$type, $value, $text]) {
        $st = $pdo->prepare('SELECT r.*, s.code, s.name_th, s.min_level AS skill_min_level
            FROM wf_skill_requirements r JOIN wf_skills s ON s.id = r.skill_id
            WHERE r.is_active = 1 AND r.scope_type = ? AND r.scope_value = ? AND r.scope_text = ?');
        $st->execute([$type, $value, $text]);
        foreach ($st->fetchAll(PDO::FETCH_ASSOC) as $r) {
            $sid = (int)$r['skill_id'];
            if (!isset($required[$sid])) {
                $required[$sid] = [
                    'skill_id' => $sid, 'code' => (string)$r['code'], 'name' => (string)$r['name_th'],
                    'min_level' => max((int)$r['min_level'], (int)$r['skill_min_level']),
                    'source' => $type, 'resolved' => true,
                    'require_any_of' => (int)($r['require_any_of'] ?? 0),
                    'is_mandatory' => (int)($r['is_mandatory'] ?? 1),
                ];
            } elseif (!empty($r['require_any_of'])) {
                // a team-level clause wins over a per-person clause for the same skill
                $required[$sid]['require_any_of'] = 1;
            }
        }
    }
    $g = $pdo->prepare('SELECT r.*, s.code, s.name_th, s.min_level AS skill_min_level
        FROM wf_skill_requirements r JOIN wf_skills s ON s.id = r.skill_id
        WHERE r.is_active = 1 AND r.scope_type = "global"');
    $g->execute();
    foreach ($g->fetchAll(PDO::FETCH_ASSOC) as $r) {
        $sid = (int)$r['skill_id'];
        if (!isset($required[$sid])) {
            $required[$sid] = [
                'skill_id' => $sid, 'code' => (string)$r['code'], 'name' => (string)$r['name_th'],
                'min_level' => max((int)$r['min_level'], (int)$r['skill_min_level']),
                'source' => 'global', 'resolved' => true,
                'require_any_of' => (int)($r['require_any_of'] ?? 0),
                'is_mandatory' => (int)($r['is_mandatory'] ?? 1),
            ];
        } elseif (!empty($r['require_any_of'])) {
            $required[$sid]['require_any_of'] = 1;
        }
    }

    // (b) legacy free text on the work order
    $text = trim((string)($wo['required_skill'] ?? ''));
    if ($text !== '') {
        foreach (array_filter(array_map('trim', explode(',', $text))) as $piece) {
            $sid = wf_resolve_skill_id($pdo, $piece);
            if ($sid <= 0) { $unmapped[] = $piece; continue; }
            if (!isset($required[$sid])) {
                $s = wf_skill($pdo, $sid);
                $required[$sid] = [
                    'skill_id' => $sid,
                    'code' => (string)($s['code'] ?? ''),
                    'name' => (string)($s['name_th'] ?? $piece),
                    'min_level' => (int)($s['min_level'] ?? 1),
                    'source' => 'work_order_text', 'resolved' => true,
                ];
            }
        }
    }

    return ['required' => array_values($required), 'unmapped' => $unmapped];
}

/**
 * Is this person qualified for these requirements?
 * qualified = skill AND (certification if required) AND (authorization if required)
 * Returns every failing reason, never a bare false.
 */
function wf_qualification(PDO $pdo, int $userId, array $required, ?string $asOf = null): array {
    $asOf = $asOf ?: date('Y-m-d');
    $reasons = [];
    $met = [];

    $skills = wf_user_skills($pdo, $userId, $asOf);
    $bySkillId = [];
    $byName = [];
    foreach ($skills as $s) {
        if ($s['skill_id'] > 0) $bySkillId[$s['skill_id']] = $s;
        $byName[mb_strtolower($s['skill_name'])] = $s;
    }

    $certs = wf_certifications($pdo, $userId, 'internal', $asOf);
    $auths = wf_user_authorizations($pdo, $userId, $asOf);
    $certsByCode = [];
    foreach ($certs as $c) {
        if ($c['status'] === 'active') $certsByCode[strtoupper($c['code'])][] = $c;
    }
    $authByCode = [];
    foreach ($auths as $a) {
        $authByCode[strtoupper($a['code'])][] = $a;
    }

    // Catalog flags decide what evidence counts. A certificate is its own proof of
    // competence, so a cert-gated skill can be satisfied without a technician_skills
    // row; the skill-level check is skipped once cert/auth evidence already passed.
    $catalogCache = [];
    $catalogOf = function (int $sid) use ($pdo, &$catalogCache): ?array {
        if (!array_key_exists($sid, $catalogCache)) $catalogCache[$sid] = wf_skill($pdo, $sid);
        return $catalogCache[$sid];
    };

    foreach ($required as $req) {
        $sid = (int)$req['skill_id'];
        $held = $bySkillId[$sid] ?? null;
        $label = (string)($req['name'] ?? $req['code'] ?? ('skill#' . $sid));
        $minLevel = (int)($req['min_level'] ?? 1);

        $catalog = $catalogOf($sid);
        $certRequired = (bool)($catalog['is_certification_required'] ?? ($held['cert_required'] ?? false));
        $certCode = strtoupper((string)($catalog['required_certification_code'] ?? ''));
        $authRequired = (bool)($catalog['is_authorization_required'] ?? ($held['auth_required'] ?? false));
        $authCode = strtoupper((string)($catalog['required_authorization_code'] ?? ''));

        $entry = ['skill_id' => $sid, 'skill' => $label,
                  'level' => $held['level'] ?? 0,
                  'level_label' => $held['level_label'] ?? '',
                  'checks' => []];

        if ($certRequired) {
            $ok = false; $expired = false;
            foreach ($certs as $c) {
                if (strtoupper($c['code']) !== $certCode) continue;
                if ($c['expired'] || $c['status'] !== 'active') { $expired = true; continue; }
                $ok = true; break;
            }
            $entry['checks']['certification'] = $ok;
            if (!$ok) {
                $reasons[] = ['code' => $expired ? 'CERTIFICATION_EXPIRED' : 'CERTIFICATION_MISSING',
                              'skill_id' => $sid, 'skill' => $label,
                              'detail' => ($expired
                                  ? 'ใบรับรองหมดอายุหรือถูกยกเลิก: '
                                  : 'ยังไม่มีใบรับรองที่ใช้ได้: ') . $certCode];
                continue;
            }
        }

        if ($authRequired) {
            $ok = false; $expired = false;
            foreach ($auths as $a) {
                if (strtoupper($a['code']) !== $authCode) continue;
                if ($a['status'] === 'active') { $ok = true; break; }
                if ($a['status'] === 'expired') $expired = true;
            }
            $entry['checks']['authorization'] = $ok;
            if (!$ok) {
                $reasons[] = ['code' => $expired ? 'AUTHORIZATION_EXPIRED' : 'AUTHORIZATION_MISSING',
                              'skill_id' => $sid, 'skill' => $label,
                              'detail' => ($expired ? 'สิทธิ์หมดอายุ: ' : 'ยังไม่มีสิทธิ์: ') . $authCode];
                continue;
            }
        }

        if ($held === null) {
            if ($certRequired || $authRequired) { $met[] = $entry; continue; }
            $reasons[] = ['code' => 'SKILL_GAP', 'skill_id' => $sid, 'skill' => $label,
                          'detail' => 'ไม่มีบันทึกทักษะ ' . $label];
            continue;
        }
        if ($held['level'] < $minLevel) {
            $reasons[] = ['code' => 'SKILL_GAP', 'skill_id' => $sid, 'skill' => $label,
                          'detail' => 'ทักษะ ' . $label . ' ระดับ ' . $held['level'] . ' ต่ำกว่าที่ต้อง ' . $minLevel];
            continue;
        }
        if ($held['expired']) {
            $reasons[] = ['code' => 'SKILL_GAP', 'skill_id' => $sid, 'skill' => $label,
                          'detail' => 'ทักษะ ' . $label . ' หมดอายุเมื่อ ' . $held['valid_until']];
            continue;
        }

        $met[] = $entry;
    }

    return [
        'qualified' => empty($reasons),
        'reasons' => $reasons,
        'reason_codes' => array_values(array_unique(array_column($reasons, 'code'))),
        'met' => $met,
        'has_skill_data' => !empty($skills),
    ];
}

/**
 * Skill gap for a work order across all active people.
 * @return array{required:array,coverage:array<int,array{skill_id:int,skill:string,min_level:int,
 *                 qualified_count:int,total_count:int,coverage_pct:int,gap:bool}>,unmapped:array}
 */
function wf_skill_gap(PDO $pdo, array $wo, ?array $userIds = null): array {
    $req = wf_required_skills_for_work_order($pdo, $wo);
    $asOf = date('Y-m-d');

    $sql = 'SELECT id FROM users WHERE ' . wf_staff_where();
    if ($userIds) {
        $ids = array_values(array_unique(array_filter(array_map('intval', $userIds))));
        if ($ids) $sql .= ' AND id IN (' . implode(',', $ids) . ')';
    }
    $people = array_map('intval', $pdo->query($sql)->fetchAll(PDO::FETCH_COLUMN));
    $total = count($people);

    $coverage = [];
    foreach ($req['required'] as $r) {
        $qualified = 0;
        foreach ($people as $uid) {
            $q = wf_qualification($pdo, $uid, [$r], $asOf);
            if ($q['qualified']) $qualified++;
        }
        $pct = $total > 0 ? (int)round($qualified / $total * 100) : 0;
        $coverage[] = [
            'skill_id' => (int)$r['skill_id'],
            'skill' => (string)$r['name'],
            'code' => (string)$r['code'],
            'min_level' => (int)$r['min_level'],
            'qualified_count' => $qualified,
            'total_count' => $total,
            'coverage_pct' => $pct,
            'gap' => $qualified === 0,
        ];
    }
    return ['required' => $req['required'], 'unmapped' => $req['unmapped'], 'coverage' => $coverage];
}

/* ═══════════════════════════════════════════════════════════════════════════
 * 10. Candidate ranking — proposes, NEVER assigns
 * ═══════════════════════════════════════════════════════════════════════════ */

/**
 * Ranked candidates for a work order, each with an explicit verdict and reasons.
 * Nothing is written by this function. That is the whole point of rule 5.
 * @return array{work_order_id:int,required:array,unmapped:array,candidates:array}
 */
function wf_candidates(PDO $pdo, int $workOrderId, ?string $date = null): array {
    $st = $pdo->prepare('SELECT r.*, a.code AS asset_code, a.name AS asset_name FROM repair r
        LEFT JOIN asset_registry a ON a.id = r.asset_id WHERE r.id = ?');
    $st->execute([$workOrderId]);
    $wo = $st->fetch(PDO::FETCH_ASSOC);
    if (!$wo) wf_abort('ไม่พบใบงาน', 404);

    $cfg = wf_config($pdo);
    $date = $date ?: (substr((string)($wo['planned_start_at'] ?? ''), 0, 10) ?: date('Y-m-d'));
    $req = wf_required_skills_for_work_order($pdo, $wo);

    $people = array_map('intval', $pdo->query(
        'SELECT id FROM users WHERE ' . wf_staff_where() . ' ORDER BY full_name'
    )->fetchAll(PDO::FETCH_COLUMN));

    $names = [];
    if ($people) {
        $n = $pdo->prepare('SELECT id, full_name, position FROM users WHERE id IN (' . implode(',', $people) . ')');
        $n->execute();
        foreach ($n->fetchAll(PDO::FETCH_ASSOC) as $r) $names[(int)$r['id']] = $r;
    }

    $out = [];
    foreach ($people as $uid) {
        $qual = wf_qualification($pdo, $uid, $req['required'], $date);
        $avail = wf_availability($pdo, $uid, $date, $cfg);

        $cap = wf_capacity($pdo, $uid, $date, date('Y-m-d', strtotime($date . ' +6 days')), $cfg);
        $reasons = [];
        foreach ($qual['reasons'] as $r) $reasons[] = ['code' => $r['code'], 'detail' => $r['detail']];
        foreach ($avail['reasons'] as $code) {
            $reasons[] = ['code' => $code, 'detail' => WF_CONFLICT_REASONS[$code] ?? $code];
        }

        $overCap = $cap['utilization_pct'] > $cfg['capacity_over_pct'];
        if ($overCap) {
            $reasons[] = ['code' => 'OVER_CAPACITY', 'detail' =>
                'ใช้ capacity ' . $cap['utilization_pct'] . '% (เกิน ' . $cfg['capacity_over_pct'] . '%)'];
        }

        if ($req['required'] && !$qual['has_skill_data']) {
            $reasons[] = ['code' => 'NO_SKILL_DATA', 'detail' => 'ยังไม่มีข้อมูลทักษะของช่างคนนี้'];
        }
        foreach ($req['unmapped'] as $piece) {
            $reasons[] = ['code' => 'UNMAPPED_REQUIREMENT', 'detail' =>
                'ใบงานระบุ "' . $piece . '" ซึ่งยังไม่ผูกกับทักษะใน catalog'];
        }

        $blocking = array_values(array_filter(array_column($reasons, 'code'), fn($c) => $c !== 'OVER_CAPACITY'));

        $out[] = [
            'user_id' => $uid,
            'full_name' => (string)($names[$uid]['full_name'] ?? ('user#' . $uid)),
            'position' => (string)($names[$uid]['position'] ?? ''),
            'qualified' => $qual['qualified'],
            'available' => $avail['available'],
            'eligible' => empty($blocking),
            'verdict' => $qual['qualified'] && $avail['available'] && !$overCap
                ? 'ELIGIBLE'
                : (($qual['qualified'] && $avail['available']) ? 'OVER_CAPACITY' : 'BLOCKED'),
            'reason_codes' => array_values(array_unique(array_column($reasons, 'code'))),
            'reasons' => $reasons,
            'matched_skills' => $qual['met'],
            'utilization_pct' => $cap['utilization_pct'],
            'active_jobs' => $cap['active_jobs'],
            'availability_basis' => $avail['basis'],
        ];
    }

    usort($out, function ($a, $b) {
        $rank = static fn(array $c): int => $c['eligible'] ? 0 : ($c['qualified'] && $c['available'] ? 1 : 2);
        return [$rank($a), -$a['utilization_pct'], $a['full_name']] <=> [$rank($b), -$b['utilization_pct'], $b['full_name']];
    });

    return [
        'work_order_id' => $workOrderId,
        'work_order_no' => (string)($wo['work_order_no'] ?? ''),
        'date' => $date,
        'required' => $req['required'],
        'unmapped' => $req['unmapped'],
        'candidates' => $out,
        'note' => 'รายชื่อนี้เป็นการเสนอพร้อมเหตุผลเท่านั้น — ระบบไม่มอบหมายงานให้อัตโนมัติ',
    ];
}

/* ═══════════════════════════════════════════════════════════════════════════
 * 11. Readiness — schedule + assignee + qualification + shift
 * ═══════════════════════════════════════════════════════════════════════════ */

/**
 * Readiness of a work order from the workforce side. Reuses pln_readiness() for the
 * schedule/assignee/skill/parts baseline and adds certification, authorization, shift.
 * @return array{state:string,checks:array,blocked_by:array<int,string>}
 */
function wf_readiness(PDO $pdo, int $workOrderId, ?array $userIds = null): array {
    $st = $pdo->prepare('SELECT r.*, u.full_name AS assigned_name FROM repair r
        LEFT JOIN users u ON u.id = r.assigned_to WHERE r.id = ?');
    $st->execute([$workOrderId]);
    $wo = $st->fetch(PDO::FETCH_ASSOC);
    if (!$wo) wf_abort('ไม่พบใบงาน', 404);

    $team = getWorkAssignees($pdo, 'repair', $workOrderId);
    $teamIds = array_map(fn($a) => (int)$a['user_id'], $team);
    if (!$teamIds && !empty($wo['assigned_to'])) $teamIds = [(int)$wo['assigned_to']];
    if ($userIds) {
        $userIds = array_values(array_unique(array_map('intval', $userIds)));
        $teamIds = array_values(array_intersect($teamIds, $userIds));
    }

    $req = wf_required_skills_for_work_order($pdo, $wo);
    $skillsByUser = pln_get_skills($pdo);
    $base = pln_readiness($pdo, $wo, $skillsByUser, !empty($wo['assigned_to']) ? (int)$wo['assigned_to'] : null);

    $checks = $base['checks'];
    $blockedBy = [];
    foreach ($base['checks'] as $c) {
        if (!$c['ok'] && $c['key'] === 'skill') $blockedBy[] = 'SKILL_GAP';
    }

    // qualification across the team
    $qualReasons = [];
    if ($teamIds) {
        foreach ($teamIds as $uid) {
            $q = wf_qualification($pdo, $uid, $req['required']);
            foreach ($q['reasons'] as $r) $qualReasons[] = $r['code'] . ': ' . $r['detail'] . ' (user#' . $uid . ')';
        }
    }
    $checks[] = [
        'key' => 'qualification', 'label' => 'คุณวุฒิ/ใบรับรอง',
        'ok' => empty($qualReasons),
        'detail' => $qualReasons ? implode('; ', array_slice($qualReasons, 0, 4))
                                 : ($teamIds ? 'ทีมผ่านคุณวุฒิที่กำหนด' : 'ยังไม่มีผู้รับผิดชอบ'),
    ];
    foreach (array_unique(array_map(fn($r) => explode(':', $r)[0], $qualReasons)) as $code) {
        $blockedBy[] = $code;
    }

    // shift availability of the lead on the planned start date
    $plannedDate = substr((string)($wo['planned_start_at'] ?? ''), 0, 10);
    $lead = !empty($wo['assigned_to']) ? (int)$wo['assigned_to'] : ($teamIds[0] ?? 0);
    if ($lead > 0 && $plannedDate !== '') {
        $av = wf_availability($pdo, $lead, $plannedDate);
        $checks[] = [
            'key' => 'shift', 'label' => 'อยู่ในเวลากะ',
            'ok' => $av['available'],
            'detail' => $av['available'] ? 'ตามกะ ' . $av['shift']['start'] . '-' . $av['shift']['end']
                                        : implode(', ', array_map(fn($c) => WF_CONFLICT_REASONS[$c] ?? $c, $av['reasons'])),
        ];
        foreach ($av['reasons'] as $code) $blockedBy[] = $code;
    }

    if ($req['unmapped']) {
        $checks[] = [
            'key' => 'requirement_mapping', 'label' => 'การผูกทักษะ',
            'ok' => false,
            'detail' => 'ใบงานระบุทักษะที่ยังไม่ผูกกับ catalog: ' . implode(', ', $req['unmapped']),
        ];
        $blockedBy[] = 'UNMAPPED_REQUIREMENT';
    }

    $okAll = true;
    foreach ($checks as $c) { if (!$c['ok']) { $okAll = false; break; } }
    $state = $okAll ? 'READY' : (($wo['assigned_to'] ?? 0) > 0 ? 'PARTIAL' : 'BLOCKED');

    return [
        'work_order_id' => $workOrderId,
        'state' => $state,
        'checks' => $checks,
        'blocked_by' => array_values(array_unique($blockedBy)),
        'team_user_ids' => $teamIds,
    ];
}

/* ═══════════════════════════════════════════════════════════════════════════
 * 12. Skill requirements maintenance
 * ═══════════════════════════════════════════════════════════════════════════ */

/** Legal requirement scopes, and whether each one carries an id or free text. */
function wf_requirement_scopes(): array {
    return [
        'global'            => 'id',
        'asset'             => 'id',
        'asset_category'    => 'text',
        'asset_criticality' => 'text',
        'repair_type'       => 'id',
        'work_zone'         => 'id',
        'department'        => 'id',
    ];
}

/** Human label for a scope, used in evidence and audit text. */
function wf_requirement_scope_label(PDO $pdo, string $type, int $value, string $text): string {
    $text = trim($text);
    if ($type === 'global') return 'ทั้งหมด';
    if ($type === 'asset_category') return 'ประเภทเครื่องจักร: ' . $text;
    if ($type === 'asset_criticality') return 'ระดับความสำคัญ: ' . $text;
    $map = [
        'asset'      => ['asset_registry', 'name'],
        'repair_type' => ['repair_types', 'name'],
        'work_zone'  => ['work_zones', 'name'],
        'department' => ['departments', 'name'],
    ];
    if (isset($map[$type]) && $value > 0) {
        [$tbl, $col] = $map[$type];
        try {
            $st = $pdo->prepare("SELECT `$col` FROM `$tbl` WHERE id = ?");
            $st->execute([$value]);
            $n = (string)($st->fetchColumn() ?: '');
            if ($n !== '') return $n;
        } catch (Throwable $e) {
            // Reference master missing — fall through to the raw id.
        }
    }
    return $type . '#' . $value;
}

/** List the skill requirements registered for a scope. */
function wf_requirements(PDO $pdo, string $scopeType = 'all', ?int $scopeValue = null, string $scopeText = ''): array {
    $sql = 'SELECT r.*, s.code, s.name_th, s.name_en, s.is_certification_required, s.is_authorization_required
            FROM wf_skill_requirements r JOIN wf_skills s ON s.id = r.skill_id WHERE r.is_active = 1';
    $params = [];
    if ($scopeType !== 'all') { $sql .= ' AND r.scope_type = ?'; $params[] = $scopeType; }
    if ($scopeValue !== null) { $sql .= ' AND r.scope_value = ?'; $params[] = $scopeValue; }
    if ($scopeText !== '') { $sql .= ' AND r.scope_text = ?'; $params[] = $scopeText; }
    $sql .= ' ORDER BY s.name_th';
    $st = $pdo->prepare($sql);
    $st->execute($params);
    return $st->fetchAll(PDO::FETCH_ASSOC);
}

/** Create or update a requirement that a work context demands a skill. */
function wf_save_requirement(PDO $pdo, array $data, int $actorId): array {
    $scopes = wf_requirement_scopes();
    $scopeType = (string)($data['scope_type'] ?? 'global');
    if (!isset($scopes[$scopeType])) {
        wf_abort('ขอบเขตไม่ถูกต้อง (ต้องเป็น: ' . implode(', ', array_keys($scopes)) . ')');
    }
    $scopeValue = (int)($data['scope_value'] ?? 0);
    $scopeText  = trim((string)($data['scope_text'] ?? ''));
    if ($scopeType === 'global') { $scopeValue = 0; $scopeText = ''; }
    elseif ($scopes[$scopeType] === 'text') { $scopeValue = 0; if ($scopeText === '') wf_abort('ต้องระบุค่าขอบเขตแบบข้อความ (scope_text)'); }
    else { $scopeText = ''; if ($scopeValue <= 0) wf_abort('ต้องระบุค่าขอบเขต (scope_value)'); }

    $skillId = (int)($data['skill_id'] ?? 0);
    if ($skillId <= 0) wf_abort('ต้องระบุ skill_id');

    $label = wf_requirement_scope_label($pdo, $scopeType, $scopeValue, $scopeText);

    $exists = $pdo->prepare('SELECT id FROM wf_skill_requirements
                             WHERE scope_type = ? AND scope_value = ? AND scope_text = ? AND skill_id = ?');
    $exists->execute([$scopeType, $scopeValue, $scopeText, $skillId]);
    $existingId = (int)($exists->fetchColumn() ?: 0);

    $fields = [
        'min_level' => max(1, min(5, (int)($data['min_level'] ?? 1))),
        'require_any_of' => !empty($data['require_any_of']) ? 1 : 0,
        'is_mandatory' => !empty($data['is_mandatory']) ? 1 : 0,
        'notes' => trim((string)($data['notes'] ?? '')),
        'is_active' => 1,
    ];

    if ($existingId > 0) {
        $set = implode(', ', array_map(fn($k) => "`$k` = :$k", array_keys($fields)));
        $st = $pdo->prepare("UPDATE wf_skill_requirements SET $set WHERE id = :id");
        foreach ($fields as $k => $v) $st->bindValue(":$k", $v);
        $st->bindValue(':id', $existingId, PDO::PARAM_INT);
        $st->execute();
        audit_log($pdo, 'WORKFORCE_REQUIREMENT_UPDATE', 'wf_skill_requirements', $existingId,
            'แก้ไขข้อกำหนดทักษะ ' . $label, null, $fields);
        return ['id' => $existingId, 'created' => false];
    }

    $cols = implode(', ', array_map(fn($k) => "`$k`", array_keys($fields)));
    $ph = implode(', ', array_map(fn($k) => ":$k", array_keys($fields)));
    $st = $pdo->prepare("INSERT INTO wf_skill_requirements
                          (scope_type, scope_value, scope_text, skill_id, $cols, created_by)
                          VALUES (:scope_type, :scope_value, :scope_text, :skill_id, $ph, :created_by)");
    foreach ($fields as $k => $v) $st->bindValue(":$k", $v);
    $st->bindValue(':scope_type', $scopeType);
    $st->bindValue(':scope_value', $scopeValue, PDO::PARAM_INT);
    $st->bindValue(':scope_text', $scopeText);
    $st->bindValue(':skill_id', $skillId, PDO::PARAM_INT);
    $st->bindValue(':created_by', $actorId, PDO::PARAM_INT);
    $st->execute();
    $newId = (int)$pdo->lastInsertId();
    audit_log($pdo, 'WORKFORCE_REQUIREMENT_CREATE', 'wf_skill_requirements', $newId,
        'กำหนดให้ ' . $label . ' ต้องมีทักษะ #' . $skillId, null, $fields);
    return ['id' => $newId, 'created' => true];
}

/* ═══════════════════════════════════════════════════════════════════════════
 * 13. Assignment — the ONLY place Phase 34 writes work_assignees
 * ═══════════════════════════════════════════════════════════════════════════ */

/**
 * Assign a team to a work order after checking every mandatory rule.
 * Refuses silently-qualifying anyone: when block_unqualified=1 an unqualified or
 * unavailable person is rejected with reasons, otherwise the override is recorded.
 */
function wf_assign_work_order(PDO $pdo, int $workOrderId, array $userIds, ?int $leadId, string $reason, int $actorId): array {
    $cfg = wf_config($pdo);
    $userIds = array_values(array_unique(array_filter(array_map('intval', $userIds))));
    if (!$userIds) wf_abort('ต้องเลือกช่างอย่างน้อย 1 คน');
    if (trim($reason) === '') wf_abort('ต้องระบุเหตุผลที่มอบหมายงาน');

    $st = $pdo->prepare('SELECT * FROM repair WHERE id = ?');
    $st->execute([$workOrderId]);
    $wo = $st->fetch(PDO::FETCH_ASSOC);
    if (!$wo) wf_abort('ไม่พบใบงาน', 404);

    // pln_finished_statuses(), not pln_done_statuses(): statuses like completed,
    // resolved and pending_verification are not in the done list but the job is
    // still finished, so assigning new staff to it must be refused too.
    $finished = pln_finished_statuses();
    if (in_array((string)$wo['status'], $finished, true)) {
        wf_abort('ใบงานอยู่สถานะปิดแล้ว (' . $wo['status'] . ') — มอบหมายช่างไม่ได้', 409);
    }

    $date = substr((string)($wo['planned_start_at'] ?? ''), 0, 10) ?: date('Y-m-d');
    $req = wf_required_skills_for_work_order($pdo, $wo);
    if ($cfg['block_unqualified'] && $req['unmapped']) {
        wf_abort('ใบงานระบุทักษะที่ยังไม่ผูกกับ catalog: ' . implode(', ', $req['unmapped'])
            . ' — ปิดกั้นการมอบหมายอัตโนมัติ', 409);
    }

    // A requirement flagged require_any_of is a TEAM clause: the team has to cover
    // it, but no single member has to hold every flagged skill. Everything else is
    // checked per person.
    $perPerson = array_values(array_filter($req['required'], fn($r) => empty($r['require_any_of'])));
    $teamLevel = array_values(array_filter($req['required'], fn($r) => !empty($r['require_any_of'])));

    $overrides = [];
    foreach ($userIds as $uid) {
        $qual = wf_qualification($pdo, $uid, $perPerson, $date);
        $av = wf_availability($pdo, $uid, $date, $cfg);
        $codes = array_merge($qual['reason_codes'], $av['reasons']);
        if (!$qual['has_skill_data'] && $perPerson) $codes[] = 'NO_SKILL_DATA';
        $codes = array_values(array_unique($codes));

        if ($codes && $cfg['block_unqualified']) {
            wf_abort('มอบหมายไม่ได้: ' . wf_user_label($pdo, $uid) . ' — ' .
                implode(', ', array_map(fn($c) => (WF_CONFLICT_REASONS[$c] ?? $c), $codes)), 409);
        }
        if ($codes) {
            $overrides[] = ['user_id' => $uid, 'codes' => $codes];
        }
    }

    // team-level coverage: each flagged skill needs at least one qualified member.
    // Evaluated per requirement, because a member who holds one any-of skill does
    // not thereby satisfy the others.
    $teamGaps = [];
    foreach ($teamLevel as $r) {
        $holders = [];
        foreach ($userIds as $u) {
            $q = wf_qualification($pdo, $u, [$r], $date);
            if ($q['qualified']) $holders[] = $u;
        }
        $sid = (int)$r['skill_id'];
        if ($holders) continue;
        $gap = ['skill_id' => $sid, 'skill' => (string)($r['name'] ?? ('skill#' . $sid)),
                'code' => 'TEAM_SKILL_GAP',
                'detail' => 'ไม่มีช่างในทีมที่มีทักษะนี้ (เงื่อนไขระดับทีม require_any_of)'];
        $gap['covered_by'] = $holders;
        $teamGaps[] = $gap;
        if ($cfg['block_unqualified']) {
            wf_abort('มอบหมายไม่ได้: ' . $gap['skill'] . ' — ' .
                (WF_CONFLICT_REASONS['TEAM_SKILL_GAP'] ?? $gap['code']), 409);
        }
    }

    // double-booking: reuse the Phase 25 detector rather than reimplementing it
    $start = (string)($wo['planned_start_at'] ?? '');
    $end = (string)($wo['planned_end_at'] ?? $start);
    $conflicts = [];
    if ($start !== '' && $end !== '' && $end > $start) {
        $conflicts = pln_detect_conflicts($pdo, $start, $end, $userIds, $workOrderId,
            $wo['asset_id'] !== null ? (int)$wo['asset_id'] : null);
    }
    if ($conflicts && $cfg['block_unqualified']) {
        $msgs = array_map(fn($c) => (WF_CONFLICT_REASONS['DOUBLE_BOOKED'] ?? 'ชนงาน') . ' — ' .
            ($c['user_name'] ?: ($c['wo']['work_order_no'] ?? 'WO#' . $c['wo']['id'])), $conflicts);
        wf_abort('มีความขัดแย้ง: ' . implode('; ', array_slice($msgs, 0, 3)), 409);
    }

    $lead = $leadId ?: $userIds[0];
    if (!in_array($lead, $userIds, true)) $userIds[] = $lead;

    $oldTeam = team_ids_of($pdo, 'repair', $workOrderId);
    $newStatus = ((string)$wo['status'] === 'open' ? 'assigned' : (string)$wo['status']);

    // One transaction: work_assignees, the repair pointer, the audit row and the
    // evidence trail either all land or none do. A partial write would leave a team
    // attached to a work order that still has no assigned_to.
    $ownTx = !$pdo->inTransaction();
    if ($ownTx) $pdo->beginTransaction();
    try {
        // the ONE sanctioned writer of work_assignees
        $result = setWorkAssignees($pdo, 'repair', $workOrderId, $userIds, $lead, $actorId);

        $upd = $pdo->prepare('UPDATE repair SET assigned_to = ?, status = ? WHERE id = ?');
        $upd->execute([$lead, $newStatus, $workOrderId]);
        if ($upd->rowCount() === 0 && $wo['assigned_to'] !== $lead) {
            throw new RuntimeException('ไม่สามารถอัปเดตผู้รับผิดชอบของใบงาน #' . $workOrderId);
        }

        audit_log($pdo, 'WORKFORCE_ASSIGN', 'repair', $workOrderId,
            'มอบหมายช่าง ' . count($userIds) . ' คน (หัวหน้า user#' . $lead . '): ' . $reason,
            ['assigned_to' => $wo['assigned_to'], 'status' => (string)$wo['status'], 'team' => $oldTeam],
            ['assigned_to' => $lead, 'status' => $newStatus, 'team' => $userIds,
             'overrides' => $overrides, 'team_gaps' => $teamGaps]);

        foreach ($overrides as $ov) {
            wf_add_evidence($pdo, 'user', (int)$ov['user_id'], 'skill', 'repair', $workOrderId, 'info',
                'มอบหมายแม้มีข้อจำกัด: ' . implode(', ', $ov['codes']) . ' — ' . $reason, $actorId);
        }
        if ($ownTx) $pdo->commit();
    } catch (Throwable $e) {
        if ($ownTx && $pdo->inTransaction()) $pdo->rollBack();
        throw $e;
    }

    return [
        'work_order_id' => $workOrderId,
        'lead_user_id' => $lead,
        'user_ids' => $userIds,
        'status' => $newStatus,
        'added' => $result['added'] ?? [],
        'overrides' => $overrides,
        'team_gaps' => $teamGaps,
        'conflicts_ignored' => $conflicts,
    ];
}

function team_ids_of(PDO $pdo, string $refType, int $refId): array {
    return array_map(fn($a) => (int)$a['user_id'], getWorkAssignees($pdo, $refType, $refId));
}

function wf_user_label(PDO $pdo, int $userId): string {
    $st = $pdo->prepare('SELECT full_name FROM users WHERE id = ?');
    $st->execute([$userId]);
    return (string)($st->fetchColumn() ?: ('user#' . $userId));
}

