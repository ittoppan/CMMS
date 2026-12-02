<?php
/**
 * ai_assistant.php - Phase 40 AI Assistant API
 *
 * Transport + persistence for the in-app AI assistant. All policy and data
 * access happen here; the frontend is only a view.
 *
 * Local deterministic assistant only: replies are built in-process from repair
 * data and AICopilotService rules. There is no external provider, network call,
 * or provider setting, so no assistant payload leaves this process. If an
 * outbound transport is added later, it must pass its payload through
 * ai_external_payload() (the single PII-masking boundary) before sending.
 *
 * Actions (via ?action= or JSON body):
 *   scopes            GET  - scopes available to this user
 *   sessions          GET  - chat sessions owned by this user
 *   session_create    POST - { title?, scope? }
 *   session_delete    POST - { session_id }
 *   messages          GET  - ?session_id=
 *   send              POST - { session_id?, scope?, message }  (SSE stream)
 *   technician_summary GET/POST - ?technician_id= (defaults to current user)
 */
require_once __DIR__ . '/../../../src/config/db.php';
require_once __DIR__ . '/../../../src/auth.php';
require_once __DIR__ . '/../../../src/helpers/api.php';
require_once __DIR__ . '/../../../src/helpers/permissions.php';
require_once __DIR__ . '/../../../src/helpers/ai_settings.php';
require_once __DIR__ . '/../../../src/helpers/rate_limit.php';
require_once __DIR__ . '/../../../src/services/AICopilotService.php';

if (session_status() !== PHP_SESSION_ACTIVE) {
    session_start();
}

header('X-Content-Type-Options: nosniff');

$pdo = getDb();
$user = requireLogin($pdo);
$userId = (int)$user['id'];
$roleId = (int)($user['role_id'] ?? 0);

$method = strtoupper($_SERVER['REQUEST_METHOD'] ?? 'GET');

$rawBody = '';
$ct = $_SERVER['CONTENT_TYPE'] ?? '';
if (stripos($ct, 'application/json') !== false) {
    $rawBody = (string)file_get_contents('php://input');
}
$jsonInput = null;
if ($rawBody !== '') {
    $jsonInput = json_decode($rawBody, true);
    if (json_last_error() !== JSON_ERROR_NONE) {
        http_response_code(400);
        echo json_encode(['ok' => false, 'error' => 'invalid json']);
        exit;
    }
}

$action = strtolower(trim($_GET['action'] ?? ($_POST['action'] ?? ($jsonInput['action'] ?? 'scopes'))));
$get = static fn(string $k, $d = null) => ($jsonInput[$k] ?? ($_POST[$k] ?? ($_GET[$k] ?? $d)));
$getStr = static fn(string $k, string $d = '') => trim((string)$get($k, $d));
$getInt = static fn(string $k, int $d = 0) => (int)$get($k, $d);

function ai_fail(string $msg, int $status = 400): void {
    http_response_code($status);
    header('Content-Type: application/json; charset=utf-8');
    echo json_encode(['ok' => false, 'error' => $msg], JSON_UNESCAPED_UNICODE);
    exit;
}

function ai_ok(array $data, int $code = 200): void {
    http_response_code($code);
    header('Content-Type: application/json; charset=utf-8');
    echo json_encode(array_merge(['ok' => true], $data), JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
    exit;
}

function ai_enforce_rate_limit(PDO $pdo, int $userId): void {
    $limit = ai_rate_limit_per_min($pdo);
    $result = rate_limit_check($pdo, 'ai:' . $userId, $limit);
    if (($result['ok'] ?? false) === true) return;

    if (isset($result['error'])) {
        ai_fail('AI service temporarily unavailable', 503);
    }

    $retryAfter = max(1, (int)($result['retry_after'] ?? 60));
    header('Retry-After: ' . $retryAfter);
    http_response_code(429);
    header('Content-Type: application/json; charset=utf-8');
    echo json_encode([
        'ok' => false,
        'error' => 'RATE_LIMITED',
        'retry_after' => $retryAfter,
    ], JSON_UNESCAPED_UNICODE);
    exit;
}

function ai_scope_allowed(PDO $pdo, string $scope): bool {
    if ($scope === 'general') return true;
    $map = [
        'repair' => ['repair', 'view'],
        'workload' => ['workload', 'view'],
        'knowledge' => ['knowledge', 'search'],
        'technician' => ['repair', 'view'],
        'spare_parts' => ['spare_parts', 'view'],
    ];
    if (!isset($map[$scope])) return false;
    [$module, $action] = $map[$scope];
    return canPerm($pdo, $module, $action);
}

/** Own summary is always allowed; another technician's needs repair:view. */
function ai_require_technician_access(PDO $pdo, int $userId, int $technicianId): void {
    if ($technicianId === $userId) return;
    if (!ai_scope_allowed($pdo, 'repair')) ai_fail('not allowed', 403);
}

function ai_sessions(PDO $pdo, int $userId): array {
    $st = $pdo->prepare('SELECT id, title, scope, created_at, updated_at FROM ai_chat_sessions WHERE user_id = ? ORDER BY updated_at DESC, id DESC');
    $st->execute([$userId]);
    return $st->fetchAll(PDO::FETCH_ASSOC);
}

function ai_messages(PDO $pdo, int $sessionId): array {
    $st = $pdo->prepare('SELECT id, role, content, created_at FROM ai_chat_messages WHERE session_id = ? ORDER BY id ASC');
    $st->execute([$sessionId]);
    return $st->fetchAll(PDO::FETCH_ASSOC);
}

function ai_technician_summary(PDO $pdo, int $technicianId): array {
    $counts = [];
    $st = $pdo->prepare('SELECT status, COUNT(*) AS c FROM repair WHERE assigned_to = ? GROUP BY status');
    $st->execute([$technicianId]);
    foreach ($st->fetchAll(PDO::FETCH_ASSOC) as $row) {
        $counts[$row['status']] = (int)$row['c'];
    }
    $overdue = 0;
    try {
        $st = $pdo->prepare("SELECT COUNT(*) FROM repair WHERE assigned_to = ? AND sla_due_at IS NOT NULL AND sla_due_at < NOW() AND status NOT IN ('completed','cancelled','closed')");
        $st->execute([$technicianId]);
        $overdue = (int)$st->fetchColumn();
    } catch (Throwable $e) {
        $overdue = 0;
    }
    $recent = [];
    try {
        $st = $pdo->prepare('SELECT id, work_order_no, title, status, priority, created_at FROM repair WHERE assigned_to = ? ORDER BY id DESC LIMIT 5');
        $st->execute([$technicianId]);
        $recent = $st->fetchAll(PDO::FETCH_ASSOC);
    } catch (Throwable $e) {
        $recent = [];
    }
    $open = 0;
    foreach ($counts as $s => $c) {
        if (!in_array($s, ['completed', 'cancelled', 'closed'], true)) $open += $c;
    }
    return [
        'technician_id' => $technicianId,
        'counts' => $counts,
        'open' => $open,
        'overdue' => $overdue,
        'recent' => $recent,
    ];
}

function ai_system_open_stats(PDO $pdo): array {
    // สถานะงานที่ยังไม่ปิดของระบบทั้งหมด (status NOT IN closed-ish) + งานเกิน SLA + งานล่าสุด
    $stats = ['open' => 0, 'overdue' => 0, 'recent' => []];
    try {
        $st = $pdo->query("SELECT COUNT(*) AS c FROM repair WHERE status NOT IN ('completed','cancelled','closed')");
        $stats['open'] = (int)$st->fetchColumn();
        $st = $pdo->query("SELECT COUNT(*) AS c FROM repair WHERE sla_due_at IS NOT NULL AND sla_due_at < NOW() AND status NOT IN ('completed','cancelled','closed')");
        $stats['overdue'] = (int)$st->fetchColumn();
        $st = $pdo->prepare("SELECT id, work_order_no, title, status, priority, assigned_to, created_at FROM repair WHERE status NOT IN ('completed','cancelled','closed') ORDER BY id DESC LIMIT 5");
        $st->execute();
        $stats['recent'] = $st->fetchAll(PDO::FETCH_ASSOC);
    } catch (Throwable $e) {
        // ignore — ไม่ให้ stats helper พังทำให้ flow หลักหยุด
    }
    return $stats;
}

function ai_context_overview(PDO $pdo): array {
    // ภาพรวมข้อมูลสำคัญของระบบสำหรับ AI Assistant context
    $ov = [
        'open_repairs' => 0,
        'overdue' => 0,
        'job_types' => [],
        'job_statuses' => [],
        'failure_codes' => [],
        'spare_parts' => [],
    ];
    try {
        $ov['open_repairs'] = (int)$pdo->query("SELECT COUNT(*) AS c FROM repair WHERE status NOT IN ('completed','cancelled','closed')")->fetchColumn();
        $ov['overdue'] = (int)$pdo->query("SELECT COUNT(*) AS c FROM repair WHERE sla_due_at IS NOT NULL AND sla_due_at < NOW() AND status NOT IN ('completed','cancelled','closed')")->fetchColumn();
    } catch (Throwable $e) { /* ignore */ }
    try {
        $st = $pdo->prepare("SELECT option_value, option_label, option_label_en, option_emoji FROM repair_options WHERE option_type = 'job_type' AND is_active = 1 ORDER BY sort_order ASC");
        $st->execute();
        $ov['job_types'] = $st->fetchAll(PDO::FETCH_ASSOC);
    } catch (Throwable $e) { /* ignore */ }
    try {
        $st = $pdo->prepare("SELECT option_value, option_label, option_label_en, option_emoji FROM repair_options WHERE option_type = 'job_status' AND is_active = 1 ORDER BY sort_order ASC");
        $st->execute();
        $ov['job_statuses'] = $st->fetchAll(PDO::FETCH_ASSOC);
    } catch (Throwable $e) { /* ignore */ }
    try {
        $st = $pdo->prepare("SELECT id, code, name, category, description, is_active FROM failure_codes ORDER BY id ASC LIMIT 50");
        $st->execute();
        $ov['failure_codes'] = $st->fetchAll(PDO::FETCH_ASSOC);
    } catch (Throwable $e) { /* ignore */ }
    try {
        $st = $pdo->prepare("SELECT id, code, name, category, stock_qty, reorder_qty, unit_price FROM spare_parts ORDER BY id ASC LIMIT 50");
        $st->execute();
        $ov['spare_parts'] = $st->fetchAll(PDO::FETCH_ASSOC);
    } catch (Throwable $e) { /* ignore */ }
    // Module-level counts — ให้ AI เห็นภาพรวมสิ่งที่มีในแต่ละโมดูล
    foreach ([
        'maintenance_requests' => 'maintenance_requests',
        'asset_registry' => 'asset_registry',
        'pm_am_plans' => 'pm_am_plans',
    ] as $key => $table) {
        try {
            $ov[$key] = (int)$pdo->query("SELECT COUNT(*) FROM " . $table)->fetchColumn();
        } catch (Throwable $e) { $ov[$key] = 0; }
    }
    return $ov;
}

function ai_build_reply(PDO $pdo, string $scope, string $message, int $technicianId): string {
    $m = mb_strtolower($message, 'UTF-8');
    $lines = [];

    // Symptom diagnosis via the existing copilot service.
    if (str_contains($m, 'อาการ') || str_contains($m, 'วินิจฉัย') || str_contains($m, 'ซ่อม') || str_contains($m, 'มอเตอร์') || str_contains($m, 'ปั๊ม')) {
        $diag = AICopilotService::diagnoseSymptom($message);
        $lines[] = 'ผลวิเคราะห์อาการ: ' . ($diag['symptom'] ?? $message);
        $lines[] = '';
        $lines[] = 'สาเหตุที่เป็นไปได้:';
        foreach ($diag['causes'] ?? [] as $c) $lines[] = '- ' . $c;
        $lines[] = '';
        $lines[] = 'ขั้นตอนตรวจสอบ:';
        foreach ($diag['steps'] ?? [] as $s) $lines[] = '- ' . $s;
        $lines[] = '';
        $lines[] = 'อะไหล่ที่อาจต้องใช้:';
        foreach ($diag['spares'] ?? [] as $sp) {
            $lines[] = '- ' . ($sp['code'] ?? '') . ' ' . ($sp['name'] ?? '') . ' (' . ($sp['qty'] ?? '') . ')';
        }
    }

    // Intent detection: technician-specific summary vs system-wide open work.
    // (เดิม: ถ้าพูดว่า 'งานค้าง' หรือ 'สรุป' ได้ trigger ทั้งหมด → ตอบจาก technician summary ของ user เท่านั้น
    //   ทำให้คำถามเรื่องงานที่ยังไม่ปิดของระบบ (general scope) ตอบ "ไม่มีงาน" ได้ถูกต้องแบบกว้าง)
    $techIntent = ($scope === 'technician') || str_contains($m, 'technician') || str_contains($m, 'ช่าง') || str_contains($m, 'สรุปงานของ');
    $openWorkIntent = ($scope === 'workload') || str_contains($m, 'งานค้าง') || str_contains($m, 'งานเปิด') || str_contains($m, 'งานยัง') || str_contains($m, 'งานที่ยัง') || str_contains($m, 'สรุปงาน') || str_contains($m, 'open') || str_contains($m, 'work') || str_contains($m, 'ค้าง') || str_contains($m, 'overdue') || str_contains($m, 'sla') || str_contains($m, 'งาน');

    // Technician summary intent.
    if ($techIntent) {
        $sum = ai_technician_summary($pdo, $technicianId);
        $lines[] = '';
        $lines[] = 'สรุปงานของช่าง #' . $technicianId . ':';
        $lines[] = '- งานที่ยังไม่เสร็จ: ' . $sum['open'];
        $lines[] = '- งานเกิน SLA: ' . $sum['overdue'];
        foreach ($sum['counts'] as $status => $c) {
            $lines[] = "- $status: $c";
        }
        if (!empty($sum['recent'])) {
            $lines[] = '';
            $lines[] = 'งานล่าสุด:';
            foreach ($sum['recent'] as $r) {
                $lines[] = '- #' . $r['id'] . ' ' . ($r['work_order_no'] ?? '') . ' ' . ($r['title'] ?? '') . ' [' . ($r['status'] ?? '') . ']';
            }
        }
    }

    // System-wide open work context (general / workload scope) — ให้ AI รู้สถานะงานที่ยังไม่ปิดของระบบ
    if ($scope === 'workload' || $openWorkIntent) {
        if ($scope !== 'technician') {
            $sys = ai_system_open_stats($pdo);
            $lines[] = '';
            $lines[] = 'ภาพรวมระบบ: งานซ่อมที่ยังไม่ปิดอยู่ ' . $sys['open'] . ' รายการ (งานเกิน SLA: ' . $sys['overdue'] . ')';
            $shown = 0;
            foreach ($sys['recent'] as $r) {
                if ($shown >= 5) break;
                $lines[] = '- WO ' . ($r['work_order_no'] ?? '') . ' ' . ($r['title'] ?? '') . ' [' . ($r['status'] ?? '') . '] assigned_to=' . ($r['assigned_to'] ?? '');
                $shown++;
            }
        }
    }

    // Repair job types context (กำหนดใน /settings/repair-options)
    $jobTypeIntent = ($scope === 'repair') || str_contains($m, 'ประเภท') || str_contains($m, 'job') || str_contains($m, 'type') || str_contains($m, 'แบบ') || str_contains($m, 'category');
    if ($jobTypeIntent) {
        try {
            $st = $pdo->prepare("SELECT option_value, option_label, option_label_en, option_emoji FROM repair_options WHERE option_type = 'job_type' AND is_active = 1 ORDER BY sort_order ASC");
            $st->execute();
            $jobOpts = $st->fetchAll(PDO::FETCH_ASSOC);
            $lines[] = '';
            $lines[] = 'ประเภทงานซ่อม (Job Type) ที่มีในระบบ ' . count($jobOpts) . ' ประเภท:';
            foreach ($jobOpts as $o) {
                $lines[] = '- ' . $o['option_label'] . ' (' . $o['option_label_en'] . ')' . ($o['option_emoji'] ? ' ' . $o['option_emoji'] : '');
            }
        } catch (Throwable $e) {
            // ignore
        }
    }

    if ($scope !== 'technician') {
        $ov = ai_context_overview($pdo);
        $lines[] = '';
        $lines[] = 'ภาพรวมระบบ: งานที่ยังไม่ปิดอยู่ ' . $ov['open_repairs'] . ' รายการ (เกิน SLA: ' . $ov['overdue'] . ')';
        foreach ($ov['job_types'] as $o) { $lines[] = '- ประเภทงาน: ' . $o['option_label'] . ' (' . $o['option_label_en'] . ')'; }
        foreach ($ov['job_statuses'] as $o) { $lines[] = '- สถานะงาน: ' . $o['option_label'] . ' (' . $o['option_label_en'] . ')'; }
        foreach ($ov['failure_codes'] as $o) { $lines[] = '- รหัสความผิด: ' . $o['code'] . ' ' . ($o['name'] ?? '') . ' ' . ($o['description'] ?? ''); }
        foreach ($ov['spare_parts'] as $o) { $lines[] = '- อะไหล่: ' . $o['code'] . ' ' . ($o['name'] ?? '') . ' stock=' . ($o['stock_qty'] ?? ''); }
        foreach (['maintenance_requests', 'asset_registry', 'pm_am_plans'] as $mk) {
            if (isset($ov[$mk])) { $lines[] = '- ข้อมูลโมดูล ' . $mk . '=' . $ov[$mk]; }
        }
    }

    if ($scope === 'knowledge') {
        $lines[] = '';
        $lines[] = 'สำหรับค้นหาความรู้/บทความ ให้เปิดหน้า Knowledge Search เพื่อดูผลลัพธ์แบบละเอียด';
    }

    if (empty($lines)) {
        $lines[] = 'สวัสดีครับ ผมคือ AI Assistant สำหรับงานซ่อมบำรุง';
        $lines[] = 'คุณสามารถถามอาการเครื่องจักร, ขอสรุปงานของช่าง, หรือเลือก scope ด้านบนเพื่อจำกัดข้อมูลได้';
    }

    return implode("\n", $lines);
}

function ai_gemini_reply(PDO $pdo, int $userId, int $roleId, string $scope, string $message, int $technicianId): ?string {
    $key = getenv('GEMINI_API_KEY');
    if (!$key && isset($_ENV['GEMINI_API_KEY'])) $key = $_ENV['GEMINI_API_KEY'];
    if (!$key) return null;

    $contextParts = [];
    $ml = mb_strtolower($message, 'UTF-8');
    // Intent detection: technician-specific vs system-wide open work.
    $techIntent = ($scope === 'technician') || str_contains($ml, 'technician') || str_contains($ml, 'ช่าง') || str_contains($ml, 'สรุปงานของ');
    $openWorkIntent = ($scope === 'workload') || str_contains($ml, 'งานค้าง') || str_contains($ml, 'งานเปิด') || str_contains($ml, 'งานยัง') || str_contains($ml, 'งานที่ยัง') || str_contains($ml, 'สรุปงาน') || str_contains($ml, 'open') || str_contains($ml, 'work') || str_contains($ml, 'ค้าง') || str_contains($ml, 'overdue') || str_contains($ml, 'sla') || str_contains($ml, 'งาน');

    if ($techIntent) {
        $sum = ai_technician_summary($pdo, $technicianId);
        $contextParts[] = 'Technician #' . $technicianId . ' summary: open=' . $sum['open'] . ', overdue=' . $sum['overdue'];
        foreach ($sum['counts'] as $st => $c) $contextParts[] = $st . '=' . $c;
        foreach ($sum['recent'] as $r) {
            $contextParts[] = 'Recent WO #' . $r['id'] . ' ' . ($r['work_order_no'] ?? '') . ' status=' . ($r['status'] ?? '');
        }
    }
    if ($scope === 'workload' || $openWorkIntent) {
        if ($scope !== 'technician') {
            $sys = ai_system_open_stats($pdo);
            $contextParts[] = 'System open repairs count=' . $sys['open'] . ', overdue count=' . $sys['overdue'];
            $woLines = [];
            foreach ($sys['recent'] as $r) {
                $woLines[] = 'WO #' . $r['id'] . ' ' . ($r['work_order_no'] ?? '') . ' | ' . ($r['title'] ?? '') . ' | status=' . ($r['status'] ?? '') . ' | priority=' . ($r['priority'] ?? '') . ' | assigned_to=' . ($r['assigned_to'] ?? '');
            }
            $contextParts[] = 'Open work orders: ' . implode('; ', $woLines);
        }
    }
    $jobTypeIntent = ($scope === 'repair') || str_contains($ml, 'ประเภท') || str_contains($ml, 'job') || str_contains($ml, 'type') || str_contains($ml, 'แบบ') || str_contains($ml, 'category');
    if ($jobTypeIntent) {
        try {
            $st = $pdo->prepare("SELECT option_value, option_label, option_label_en, option_emoji FROM repair_options WHERE option_type = 'job_type' AND is_active = 1 ORDER BY sort_order ASC");
            $st->execute();
            $jobOpts = $st->fetchAll(PDO::FETCH_ASSOC);
            $jobCtx = [];
            foreach ($jobOpts as $o) {
                $jobCtx[] = $o['option_label'] . ' (' . $o['option_label_en'] . ')' . ($o['option_emoji'] ? ' ' . $o['option_emoji'] : '');
            }
            $contextParts[] = 'Repair job types count=' . count($jobOpts) . ': ' . implode(', ', $jobCtx);
        } catch (Throwable $e) { /* ignore */ }
    }
    // System overview context — ให้ AI เห็นภาพรวมข้อมูลสำคัญของระบบ (ทุกกรณี)
    if ($scope !== 'technician') {
        $ov = ai_context_overview($pdo);
        $contextParts[] = 'System overview: open_repairs=' . $ov['open_repairs'] . ', overdue=' . $ov['overdue'];
        foreach ($ov['job_types'] as $o) { $contextParts[] = 'JobType: ' . $o['option_label'] . ' (' . $o['option_label_en'] . ')'; }
        foreach ($ov['job_statuses'] as $o) { $contextParts[] = 'JobStatus: ' . $o['option_label'] . ' (' . $o['option_label_en'] . ')'; }
        foreach ($ov['failure_codes'] as $o) { $contextParts[] = 'FailureCode: ' . $o['code'] . ' ' . ($o['name'] ?? '') . ' ' . ($o['description'] ?? ''); }
        foreach ($ov['spare_parts'] as $o) { $contextParts[] = 'SparePart: ' . $o['code'] . ' ' . ($o['name'] ?? '') . ' stock=' . ($o['stock_qty'] ?? ''); }
        foreach (['maintenance_requests', 'asset_registry', 'pm_am_plans'] as $mk) {
            if (isset($ov[$mk])) { $contextParts[] = $mk . '=' . $ov[$mk]; }
        }
    }

    $system = "You are an AI assistant for a CMMS (maintenance management system). "
        . "Answer in Thai. Be helpful, concise, and practical. "
        . "Answer strictly from the provided context data. "
        . "When the user asks for a count of open work orders, use the exact numbers from the context. "
        . "Do not invent numbers or statuses that are not present in the context. "
        . "Scope=" . $scope . ". "
        . implode('; ', $contextParts);

    $url = 'https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=' . urlencode($key);
    $payload = [
        'contents' => [
            ['role' => 'user', 'parts' => [['text' => $system . "\n\nUser question: " . $message]]],
        ],
        'generationConfig' => ['temperature' => 0.7, 'maxOutputTokens' => 1024],
    ];
    $ch = curl_init($url);
    if ($ch === false) return null;
    curl_setopt($ch, CURLOPT_RETURNTRANSFER, true);
    curl_setopt($ch, CURLOPT_POST, true);
    curl_setopt($ch, CURLOPT_HTTPHEADER, ['Content-Type: application/json']);
    curl_setopt($ch, CURLOPT_POSTFIELDS, json_encode($payload, JSON_UNESCAPED_UNICODE));
    curl_setopt($ch, CURLOPT_TIMEOUT, 30);
    $resp = curl_exec($ch);
    $code = (int)curl_getinfo($ch, CURLINFO_HTTP_CODE);
    $err = curl_error($ch);
    curl_close($ch);
    if ($resp === false || $code !== 200 || $err !== '') return null;
    $json = json_decode($resp, true);
    $text = $json['candidates'][0]['content']['parts'][0]['text'] ?? null;
    return is_string($text) ? trim($text) : null;
}

function ai_stream(string $text): void {
    while (ob_get_level() > 0) {
        ob_end_flush();
    }
    ob_implicit_flush(true);

    header('Content-Type: text/event-stream; charset=utf-8');
    header('Cache-Control: no-cache, no-transform');
    header('Connection: keep-alive');
    header('X-Accel-Buffering: no');

    $chunks = preg_split('/(\s+)/u', $text, -1, PREG_SPLIT_DELIM_CAPTURE);
    if ($chunks === false) $chunks = [$text];
    $buffer = '';
    foreach ($chunks as $chunk) {
        $buffer .= $chunk;
        if (mb_strlen($buffer, 'UTF-8') >= 24) {
            $payload = json_encode(['delta' => $buffer], JSON_UNESCAPED_UNICODE);
            echo "data: " . $payload . "\n\n";
            if (function_exists('flush')) flush();
            $buffer = '';
            usleep(30000);
        }
    }
    if ($buffer !== '') {
        $payload = json_encode(['delta' => $buffer], JSON_UNESCAPED_UNICODE);
        echo "data: " . $payload . "\n\n";
        if (function_exists('flush')) flush();
    }
    echo "data: " . json_encode(['done' => true], JSON_UNESCAPED_UNICODE) . "\n\n";
    if (function_exists('flush')) flush();
}

// ---------------- actions ----------------

if ($action === 'scopes') {
    $scopes = [];
    foreach (['general', 'repair', 'workload', 'knowledge', 'technician', 'spare_parts'] as $s) {
        $scopes[] = ['key' => $s, 'allowed' => ai_scope_allowed($pdo, $s)];
    }
    ai_ok(['scopes' => $scopes]);
}

if ($action === 'sessions') {
    ai_ok(['sessions' => ai_sessions($pdo, $userId)]);
}

if ($action === 'session_create') {
    if ($method !== 'POST') ai_fail('method not allowed', 405);
    enforceCsrf();
    $title = $getStr('title', 'New chat');
    $scope = $getStr('scope', 'general');
    if (!ai_scope_allowed($pdo, $scope)) ai_fail('scope not allowed', 403);
    $st = $pdo->prepare('INSERT INTO ai_chat_sessions (user_id, title, scope) VALUES (?,?,?)');
    $st->execute([$userId, $title, $scope]);
    $id = (int)$pdo->lastInsertId();
    ai_ok(['session' => ['id' => $id, 'title' => $title, 'scope' => $scope]]);
}

if ($action === 'session_delete') {
    if ($method !== 'POST') ai_fail('method not allowed', 405);
    enforceCsrf();
    $sid = $getInt('session_id');
    $st = $pdo->prepare('SELECT id FROM ai_chat_sessions WHERE id = ? AND user_id = ?');
    $st->execute([$sid, $userId]);
    if (!$st->fetch()) ai_fail('session not found', 404);
    $st = $pdo->prepare('DELETE FROM ai_chat_sessions WHERE id = ? AND user_id = ?');
    $st->execute([$sid, $userId]);
    $deleted = $st->rowCount() > 0;
    if ($deleted) {
        $pdo->prepare('DELETE FROM ai_chat_messages WHERE session_id = ?')->execute([$sid]);
    }
    ai_ok(['deleted' => $deleted]);
}

if ($action === 'messages') {
    $sid = $getInt('session_id');
    $st = $pdo->prepare('SELECT id FROM ai_chat_sessions WHERE id = ? AND user_id = ?');
    $st->execute([$sid, $userId]);
    if (!$st->fetch()) ai_fail('session not found', 404);
    ai_ok(['messages' => ai_messages($pdo, $sid)]);
}

if ($action === 'technician_summary') {
    ai_enforce_rate_limit($pdo, $userId);
    $tid = $getInt('technician_id', $userId);
    if ($tid <= 0) $tid = $userId;
    ai_require_technician_access($pdo, $userId, $tid);
    ai_ok(['summary' => ai_technician_summary($pdo, $tid)]);
}

if ($action === 'send') {
    if ($method !== 'POST') ai_fail('method not allowed', 405);
    enforceCsrf();

    $message = trim($getStr('message'));
    if ($message === '') ai_fail('message required', 422);

    $scope = $getStr('scope', 'general');
    if (!ai_scope_allowed($pdo, $scope)) ai_fail('scope not allowed', 403);

    ai_enforce_rate_limit($pdo, $userId);

    $techId = $getInt('technician_id', $userId);
    if ($techId <= 0) $techId = $userId;
    ai_require_technician_access($pdo, $userId, $techId);

    $sid = $getInt('session_id');
    if ($sid <= 0) {
        $title = mb_substr($message, 0, 60, 'UTF-8');
        $st = $pdo->prepare('INSERT INTO ai_chat_sessions (user_id, title, scope) VALUES (?,?,?)');
        $st->execute([$userId, $title, $scope]);
        $sid = (int)$pdo->lastInsertId();
    } else {
        $st = $pdo->prepare('SELECT id FROM ai_chat_sessions WHERE id = ? AND user_id = ?');
        $st->execute([$sid, $userId]);
        if (!$st->fetch()) ai_fail('session not found', 404);
        // ใช้ scope ที่ผู้ใช้เลือกในรอบนี้ (validate แล้วด้านบน) แทน scope เดิมของ session
        // เพื่อให้การเปลี่ยน Scope selector มีผลทันทีและถูกบันทึกกลับไปที่ session
    }

    // Save user message.
    $st = $pdo->prepare('INSERT INTO ai_chat_messages (session_id, role, content) VALUES (?,?,?)');
    $st->execute([$sid, 'user', $message]);

    $reply = null;
    if (getenv('GEMINI_API_KEY') || isset($_ENV['GEMINI_API_KEY'])) {
        $reply = ai_gemini_reply($pdo, $userId, $roleId, $scope, $message, $techId);
    }
    if ($reply === null) {
        $reply = ai_build_reply($pdo, $scope, $message, $techId);
    }

    // Persist assistant message before/while streaming (content already known).
    $st = $pdo->prepare('INSERT INTO ai_chat_messages (session_id, role, content) VALUES (?,?,?)');
    $st->execute([$sid, 'assistant', $reply]);

    $pdo->prepare('UPDATE ai_chat_sessions SET scope = ?, updated_at = NOW() WHERE id = ?')->execute([$scope, $sid]);

    // Send SSE.
    ai_stream($reply);

    // Append session id as a final SSE frame.
    echo "data: " . json_encode(['session_id' => $sid], JSON_UNESCAPED_UNICODE) . "\n\n";
    if (function_exists('flush')) flush();
    exit;
}

ai_fail('unknown action', 404);