<?php
/**
 * scripts/test_ai_controls.php — focused AI control tests.
 *
 * Covers:
 *   1. ai:use denial for a role without the permission (and success for roles with it)
 *   2. AI settings are writable/readable by admin only
 *   3. the AI endpoint returns 429 + Retry-After after the per-user limit is reached
 *   4. another technician's summary/send requires repair:view
 *
 * Runs against a throwaway database named <live>_aitest and a local php -S.
 *   php scripts/test_ai_controls.php [--keep]
 */

declare(strict_types=1);
error_reporting(E_ALL);
ini_set('display_errors', '1');
ob_start();

$KEEP = in_array('--keep', $argv ?? [], true);

function parseDotEnv(string $path): array
{
    $out = [];
    if (!is_file($path)) return $out;
    foreach (file($path, FILE_IGNORE_NEW_LINES | FILE_SKIP_EMPTY_LINES) as $line) {
        $line = trim($line);
        if ($line === '' || str_starts_with($line, '#') || !str_contains($line, '=')) continue;
        [$k, $v] = explode('=', $line, 2);
        $out[trim($k)] = trim(trim($v), "\"'");
    }
    return $out;
}

$env = parseDotEnv(dirname(__DIR__) . '/.env');
$host = $env['DB_HOST'] ?? '127.0.0.1';
$port = $env['DB_PORT'] ?? '3306';
$user = $env['DB_USER'] ?? 'root';
$pass = $env['DB_PASS'] ?? '';
$live = $env['DB_NAME'] ?? 'cmms_tpt';
$scratch = $live . '_aitest';

if (!str_ends_with($scratch, '_aitest') || $scratch === $live || !preg_match('/^[A-Za-z0-9_]+$/', $scratch)) {
    fwrite(STDERR, "GUARD: refusing to use unsafe scratch name '$scratch'\n");
    exit(2);
}

$passCount = 0;
$failCount = 0;
$failures = [];
function ok(string $label, bool $cond, string $extra = ''): void
{
    global $passCount, $failCount, $failures;
    if ($cond) {
        $passCount++;
        echo "  PASS  $label\n";
    } else {
        $failCount++;
        $failures[] = $label;
        echo "  FAIL  $label" . ($extra !== '' ? "  [$extra]" : '') . "\n";
    }
}

echo "AI controls test on scratch DB: $scratch (live: $live)\n";

/* --------------------------------------------------------- 1. scratch DB */
$rootPdo = new PDO("mysql:host=$host;port=$port;charset=utf8mb4", $user, $pass, [
    PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
    PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
]);
$rootPdo->exec("DROP DATABASE IF EXISTS `$scratch`");
$rootPdo->exec("CREATE DATABASE `$scratch` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci");
$tables = $rootPdo->query("SELECT TABLE_NAME FROM information_schema.TABLES
    WHERE TABLE_SCHEMA = " . $rootPdo->quote($live) . " AND TABLE_TYPE = 'BASE TABLE'
    ORDER BY TABLE_NAME")->fetchAll(PDO::FETCH_COLUMN);
$rootPdo->exec('SET FOREIGN_KEY_CHECKS=0');
foreach ($tables as $t) {
    $rootPdo->exec("CREATE TABLE `$scratch`.`$t` LIKE `$live`.`$t`");
}
$rootPdo->exec('SET FOREIGN_KEY_CHECKS=1');
$rootPdo->exec("USE `$scratch`");
echo 'Cloned structure of ' . count($tables) . " tables.\n";

$pdo = $rootPdo;
$pdo->exec("DELETE FROM app_rate_limits");
$pdo->exec("DELETE FROM settings WHERE setting_key = 'ai_rate_limit_per_min'");

function insertUser(PDO $pdo, string $username, string $fullName, int $roleId): int
{
    $st = $pdo->prepare('INSERT INTO users (username, email, password, full_name, role_id, is_active)
                         VALUES (?, ?, ?, ?, ?, 1)');
    $st->execute([$username, $username . '@example.test', 'x', $fullName, $roleId]);
    return (int)$pdo->lastInsertId();
}

$adminId = insertUser($pdo, 'ai_admin', 'AI Admin', 1);
$managerId = insertUser($pdo, 'ai_manager', 'AI Manager', 2);
$techId = insertUser($pdo, 'ai_tech', 'AI Technician', 3);
$viewerId = insertUser($pdo, 'ai_viewer', 'AI Viewer', 5);
$restrictedId = insertUser($pdo, 'ai_restricted', 'AI Restricted', 4);
$perm = $pdo->prepare('INSERT INTO user_permissions (user_id, module, permission, is_granted) VALUES (?,?,?,?)');
$perm->execute([$restrictedId, 'ai', 'use', 1]);
$perm->execute([$restrictedId, 'repair', 'view', 0]);

/* --------------------------------------------------------- 2. server */
$tempRoot = (DIRECTORY_SEPARATOR === '\\') ? 'C:\\Windows\\Temp' : sys_get_temp_dir();
$sessDir = rtrim($tempRoot, '\\/') . DIRECTORY_SEPARATOR . 'ai_controls_sess_' . bin2hex(random_bytes(4));
@mkdir($sessDir, 0777, true);
$logPath = $sessDir . DIRECTORY_SEPARATOR . 'server.log';
$httpPort = 8176;
$docroot = dirname(__DIR__) . '/public';
if (str_contains($sessDir, ' ') || str_contains($docroot, ' ')) {
    fwrite(STDERR, "GUARD: temp/docroot path contains spaces\n");
    exit(2);
}

$serverEnv = getenv();
foreach (['DB_HOST' => $host, 'DB_PORT' => $port, 'DB_USER' => $user, 'DB_PASS' => $pass, 'DB_NAME' => $scratch] as $k => $v) {
    $serverEnv[$k] = (string)$v;
}
$serverCmd = escapeshellarg(PHP_BINARY)
    . ' -d variables_order=EGPCS'
    . ' -d session.save_path=' . $sessDir
    . ' -d session.use_strict_mode=0'
    . ' -S 127.0.0.1:' . $httpPort . ' -t ' . $docroot;
$nul = (DIRECTORY_SEPARATOR === '\\') ? 'NUL' : '/dev/null';
$descriptors = [0 => ['file', $nul, 'r'], 1 => ['file', $logPath, 'a'], 2 => ['file', $logPath, 'a']];
$proc = proc_open($serverCmd, $descriptors, $pipes, dirname(__DIR__), $serverEnv, ['bypass_shell' => true]);
if (!is_resource($proc)) {
    fwrite(STDERR, "GUARD: could not start php -S\n");
    exit(2);
}

function fakeSession(int $roleId, int $userId, string $fullName, string $sessDir): array
{
    ini_set('session.save_path', $sessDir);
    ini_set('session.use_strict_mode', '0');
    ini_set('session.use_cookies', '0');
    $sid = bin2hex(random_bytes(13));
    session_id($sid);
    if (!session_start()) throw new RuntimeException('session_start failed');
    $_SESSION = [
        'user_id' => $userId,
        'user_name' => $fullName,
        'role_id' => $roleId,
        'full_name' => $fullName,
        'csrf_token' => bin2hex(random_bytes(16)),
        'last_activity' => time(),
        'last_regenerated' => time(),
    ];
    $csrf = (string)$_SESSION['csrf_token'];
    session_write_close();
    $file = rtrim($sessDir, '\\/') . DIRECTORY_SEPARATOR . 'sess_' . $sid;
    if (!is_file($file)) throw new RuntimeException('session file missing: ' . $file);
    return ['cookie' => 'PHPSESSID=' . $sid, 'csrf' => $csrf, 'file' => $file];
}

$BASE = 'http://127.0.0.1:' . $httpPort;
$AI_URL = $BASE . '/api/v1/ai_assistant.php';
$SETTINGS_URL = $BASE . '/api/v1/settings.php';

function request(string $url, ?array $payload = null, ?array $session = null): array
{
    $ch = curl_init($url);
    $headers = [];
    if ($payload !== null) {
        $headers[] = 'Content-Type: application/json';
        curl_setopt($ch, CURLOPT_POST, true);
        curl_setopt($ch, CURLOPT_POSTFIELDS, json_encode($payload, JSON_UNESCAPED_UNICODE));
    }
    if ($session !== null) {
        curl_setopt($ch, CURLOPT_COOKIE, (string)$session['cookie']);
        if (!empty($session['csrf']) && $payload !== null) {
            $headers[] = 'X-CSRF-Token: ' . $session['csrf'];
        }
    }
    if ($headers) curl_setopt($ch, CURLOPT_HTTPHEADER, $headers);
    curl_setopt_array($ch, [CURLOPT_RETURNTRANSFER => true, CURLOPT_HEADER => true, CURLOPT_TIMEOUT => 25]);
    $raw = (string)curl_exec($ch);
    $code = (int)curl_getinfo($ch, CURLINFO_HTTP_CODE);
    $err = curl_error($ch);
    curl_close($ch);

    $headerText = '';
    $body = $raw;
    if (($p = strpos($raw, "\r\n\r\n")) !== false) {
        $headerText = substr($raw, 0, $p);
        $body = substr($raw, $p + 4);
    }
    $json = json_decode($body, true);
    return [
        'code' => $code,
        'json' => is_array($json) ? $json : null,
        'body' => $body,
        'headers' => $headerText,
        'err' => $err,
    ];
}

$sessions = [];
try {
    $sAdmin = fakeSession(1, $adminId, 'AI Admin', $sessDir);
    $sManager = fakeSession(2, $managerId, 'AI Manager', $sessDir);
    $sTech = fakeSession(3, $techId, 'AI Technician', $sessDir);
    $sViewer = fakeSession(5, $viewerId, 'AI Viewer', $sessDir);
    $sRestricted = fakeSession(4, $restrictedId, 'AI Restricted', $sessDir);
    $sessions = [$sAdmin, $sManager, $sTech, $sViewer, $sRestricted];

    /* wait for server */
    $ready = false;
    for ($i = 0; $i < 60; $i++) {
        $ch = curl_init($AI_URL . '?action=scopes');
        curl_setopt_array($ch, [CURLOPT_RETURNTRANSFER => true, CURLOPT_TIMEOUT => 2]);
        curl_exec($ch);
        $code = (int)curl_getinfo($ch, CURLINFO_HTTP_CODE);
        curl_close($ch);
        if ($code > 0) {
            $ready = true;
            break;
        }
        usleep(250000);
    }
    if (!$ready) throw new RuntimeException('server did not become ready');

    echo "\n[1] ai:use permission\n";
    $r = request($AI_URL . '?action=scopes', null, $sViewer);
    ok('viewer (no ai:use) -> 403', $r['code'] === 403, (string)$r['code'] . ' ' . $r['body']);
    $r = request($AI_URL . '?action=send', ['message' => 'hello'], $sViewer);
    ok('viewer send (no ai:use) -> 403', $r['code'] === 403, (string)$r['code'] . ' ' . $r['body']);
    $r = request($AI_URL . '?action=scopes', null, $sTech);
    ok('technician (ai:use) -> 200', $r['code'] === 200 && ($r['json']['ok'] ?? false) === true, (string)$r['code'] . ' ' . $r['body']);
    $r = request($AI_URL . '?action=scopes', null, $sManager);
    ok('manager (ai:use) -> 200', $r['code'] === 200 && ($r['json']['ok'] ?? false) === true, (string)$r['code'] . ' ' . $r['body']);
    $r = request($AI_URL . '?action=scopes', null, $sAdmin);
    ok('admin (ai:use via matrix) -> 200', $r['code'] === 200 && ($r['json']['ok'] ?? false) === true, (string)$r['code'] . ' ' . $r['body']);

    echo "\n[2] admin-only AI settings\n";
    $setting = [
        'setting_key' => 'ai_rate_limit_per_min',
        'setting_value' => '1',
        'setting_group' => 'ai',
        'description' => 'AI requests allowed per minute',
    ];
    $r = request($SETTINGS_URL, $setting, $sManager);
    ok('manager cannot write AI setting -> 403', $r['code'] === 403, (string)$r['code'] . ' ' . $r['body']);
    $r = request($SETTINGS_URL, $setting, $sAdmin);
    ok('admin can write AI setting -> 200', $r['code'] === 200 && ($r['json']['success'] ?? false) === true, (string)$r['code'] . ' ' . $r['body']);
    $stored = $pdo->query("SELECT setting_value FROM settings WHERE setting_key = 'ai_rate_limit_per_min' LIMIT 1")->fetchColumn();
    ok('admin value persisted', (string)$stored === '1', (string)$stored);

    $r = request($SETTINGS_URL, null, $sManager);
    $managerKeys = array_column($r['json'] ?? [], 'setting_key');
    ok('manager cannot read AI setting', in_array('ai_rate_limit_per_min', $managerKeys, true) === false, $r['body']);
    $r = request($SETTINGS_URL, null, $sAdmin);
    $adminKeys = array_column($r['json'] ?? [], 'setting_key');
    ok('admin can read AI setting', in_array('ai_rate_limit_per_min', $adminKeys, true) === true, $r['body']);

    echo "\n[3] 429 rate-limit path\n";
    $r = request($AI_URL . '?action=technician_summary', null, $sTech);
    ok('first summary request -> 200', $r['code'] === 200 && ($r['json']['ok'] ?? false) === true, (string)$r['code'] . ' ' . $r['body']);
    $r = request($AI_URL . '?action=technician_summary', null, $sTech);
    ok('second summary request -> 429', $r['code'] === 429, (string)$r['code'] . ' ' . $r['body']);
    ok('429 body has RATE_LIMITED', ($r['json']['error'] ?? '') === 'RATE_LIMITED', $r['body']);
    ok('429 has retry_after', (int)($r['json']['retry_after'] ?? 0) > 0, $r['body']);
    ok('429 has Retry-After header', (bool)preg_match('/^Retry-After:\s*[1-9]\d*/mi', $r['headers']), $r['headers']);
    $r = request($AI_URL . '?action=send', ['message' => 'hello'], $sTech);
    ok('send shares the same per-user bucket -> 429', $r['code'] === 429, (string)$r['code'] . ' ' . $r['body']);

    echo "\n[4] technician access boundary\n";
    $pdo->exec('DELETE FROM app_rate_limits');
    $r = request($AI_URL . '?action=technician_summary&technician_id=' . $techId, null, $sRestricted);
    ok('summary for another technician without repair:view -> 403', $r['code'] === 403, (string)$r['code'] . ' ' . $r['body']);

    $pdo->exec('DELETE FROM app_rate_limits');
    $r = request($AI_URL . '?action=technician_summary', null, $sRestricted);
    ok('own summary without repair:view -> 200', $r['code'] === 200 && ($r['json']['ok'] ?? false) === true, (string)$r['code'] . ' ' . $r['body']);

    $pdo->exec('DELETE FROM app_rate_limits');
    $r = request($AI_URL . '?action=send', ['message' => 'สรุปงานของช่าง', 'technician_id' => $techId], $sRestricted);
    ok('send for another technician without repair:view -> 403', $r['code'] === 403, (string)$r['code'] . ' ' . $r['body']);
    $sessionCount = (int)$pdo->query('SELECT COUNT(*) FROM ai_chat_sessions WHERE user_id = ' . $restrictedId)->fetchColumn();
    ok('denied send creates no session', $sessionCount === 0, (string)$sessionCount);

    $pdo->exec('DELETE FROM app_rate_limits');
    $r = request($AI_URL . '?action=send', ['message' => 'hello'], $sRestricted);
    ok('send for self without repair:view -> 200', $r['code'] === 200 && str_contains($r['body'], 'data:'), (string)$r['code'] . ' ' . $r['body']);

    echo "
[5] session_id ownership isolation
";
    // admin owns a session; another user must not read/send/delete through it
    $pdo->exec('DELETE FROM app_rate_limits');
    $r = request($AI_URL . '?action=session_create', ['title' => 'iso-session', 'scope' => 'general'], $sAdmin);
    ok('admin creates session for isolation test', $r['code'] === 200 && ($r['json']['ok'] ?? false) === true, (string)$r['code'] . ' ' . $r['body']);
    $isoSid = (int)($r['json']['session']['id'] ?? 0);
    ok('isolation session id present', $isoSid > 0, (string)$isoSid);

    $beforeMsgs = (int)$pdo->query('SELECT COUNT(*) FROM ai_chat_messages WHERE session_id = ' . $isoSid)->fetchColumn();
    $beforeSessions = (int)$pdo->query('SELECT COUNT(*) FROM ai_chat_sessions WHERE id = ' . $isoSid)->fetchColumn();

    $r = request($AI_URL . '?action=messages&session_id=' . $isoSid, null, $sTech);
    ok('other user messages -> 404', $r['code'] === 404, (string)$r['code'] . ' ' . $r['body']);

    $r = request($AI_URL . '?action=send', ['session_id' => $isoSid, 'message' => 'injected'], $sTech);
    ok('other user send -> 404', $r['code'] === 404, (string)$r['code'] . ' ' . $r['body']);

    $r = request($AI_URL . '?action=session_delete', ['session_id' => $isoSid], $sTech);
    ok('other user delete -> 404', $r['code'] === 404, (string)$r['code'] . ' ' . $r['body']);

    $afterMsgs = (int)$pdo->query('SELECT COUNT(*) FROM ai_chat_messages WHERE session_id = ' . $isoSid)->fetchColumn();
    $afterSessions = (int)$pdo->query('SELECT COUNT(*) FROM ai_chat_sessions WHERE id = ' . $isoSid)->fetchColumn();
    ok('no message written by rejected send', $afterMsgs === $beforeMsgs, (string)$afterMsgs . ' vs ' . (string)$beforeMsgs);
    ok('session not deleted by other user', $afterSessions === $beforeSessions && $afterSessions === 1, (string)$afterSessions);
} catch (Throwable $e) {
    $failCount++;
    echo '  FATAL ' . get_class($e) . ': ' . $e->getMessage() . ' @ ' . $e->getFile() . ':' . $e->getLine() . "\n";
} finally {
    echo "\n== cleanup ==\n";
    $st = proc_get_status($proc);
    $serverPid = (int)($st['pid'] ?? 0);
    proc_terminate($proc);
    if ($serverPid > 0) exec('taskkill /F /T /PID ' . $serverPid . ' 2>&1');
    proc_close($proc);
    foreach ($sessions as $s) {
        if (is_array($s) && isset($s['file'])) @unlink($s['file']);
    }
    @unlink($logPath);
    @rmdir($sessDir);

    $pdo = null;
    if (!$KEEP) {
        $drop = new PDO("mysql:host=$host;port=$port;charset=utf8mb4", $user, $pass, [PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION]);
        $drop->exec("DROP DATABASE IF EXISTS `$scratch`");
        echo "Dropped scratch DB $scratch\n";
    } else {
        echo "Kept scratch DB $scratch (--keep)\n";
    }

    printf("PASS %d  FAIL %d\n", $passCount, $failCount);
    if ($failCount > 0) {
        echo "Failures:\n";
        foreach ($failures as $f) echo "  - $f\n";
    }
    exit($failCount > 0 ? 1 : 0);
}
