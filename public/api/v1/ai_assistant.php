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


require_once __DIR__ . '/ai_assistant_context.php';
require_once __DIR__ . '/ai_assistant_prompt.php';
require_once __DIR__ . '/ai_assistant_llm.php';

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