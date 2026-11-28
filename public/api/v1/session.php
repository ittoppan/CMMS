<?php
/**
 * session.php — สถานะ/ต่ออายุ idle session ของผู้ใช้ปัจจุบัน
 *
 * GET /api/v1/session.php
 * => {
 *      success: true,
 *      timeout_mins: 120,
 *      last_activity: 1764360000,
 *      server_time: 1764360000,
 *      expires_in_seconds: 7200
 *    }
 *
 * ทุกครั้งที่เรียก endpoint นี้ requireLogin() จะอัปเดต last_activity ให้อัตโนมัติ
 * (ใช้เป็น keep-alive เมื่อผู้ใช้ยัง active) — frontend ใช้ expires_in_seconds
 * เพื่อเตือนก่อนหมดอายุโดยไม่ต้องอ่าน settings (ซึ่งเป็นสิทธิ์ admin)
 */

require_once __DIR__ . '/../../../src/config/db.php';
require_once __DIR__ . '/../../../src/auth.php';

if (session_status() === PHP_SESSION_NONE) {
    cmms_secure_session();
}

header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: private, no-store');
header('Pragma: no-cache');
header('Vary: Cookie');
header('X-Content-Type-Options: nosniff');

try {
    $pdo = getDb();
    $user = requireLogin($pdo);

    if (!in_array(($_SERVER['REQUEST_METHOD'] ?? 'GET'), ['GET', 'HEAD'], true)) {
        http_response_code(405);
        header('Allow: GET, HEAD');
        echo json_encode(['success' => false, 'error' => 'Method not allowed'], JSON_UNESCAPED_UNICODE);
        exit;
    }

    $timeoutMins = cmms_session_timeout_mins($pdo);
    $now = time();
    $lastActivity = (int)($_SESSION['last_activity'] ?? $now);

    // timeout 0 = ปิด idle timeout → ไม่มีเวลาหมดอายุให้เตือน
    $expiresIn = $timeoutMins > 0
        ? max(0, ($lastActivity + ($timeoutMins * 60)) - $now)
        : null;

    echo json_encode([
        'success'            => true,
        'user_id'            => (int)($user['id'] ?? 0),
        'timeout_mins'       => $timeoutMins,
        'last_activity'      => $lastActivity,
        'server_time'        => $now,
        'expires_in_seconds' => $expiresIn,
    ], JSON_UNESCAPED_UNICODE);
} catch (Throwable $e) {
    error_log('session: ' . $e->getMessage());
    http_response_code(500);
    echo json_encode(['success' => false, 'error' => 'Internal error'], JSON_UNESCAPED_UNICODE);
}
