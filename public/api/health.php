<?php
/**
 * health.php — public health check (ไม่มี auth) สำหรับ monitoring / load balancer
 *
 * GET /api/health
 *   200 { status: "ok", timestamp, uptime, db: "ok", build }    — ทุกอย่างปกติ
 *   503 { status: "degraded", db: "error", timestamp, build }   — ติดต่อ DB ไม่ได้
 *
 * build = ข้อมูล commit ที่ frontend ใช้ build ล่าสุด (อ่านจาก
 * frontend/public/build-info.json ที่สร้างตอน `npm run build`) — ใช้ตรวจว่า
 * production กำลังรัน commit ใดโดยไม่ต้องเดาจากวันที่ไฟล์
 *
 * ไม่ return รายละเอียดภายใน/error message เดิมจาก PDO (กันข้อมูลหลุด)
 */
require_once __DIR__ . '/../../src/config/db.php';
require_once __DIR__ . '/../../src/helpers/errors.php';

header('Content-Type: application/json; charset=utf-8');

/** build metadata ของ frontend — ไม่ throw ถ้าไฟล์หาย/อ่านไม่ได้ */
function health_build_info(): array {
    $root = dirname(__DIR__, 2);
    $unknown = ['commit' => 'unknown', 'shortCommit' => 'unknown', 'builtAt' => null];
    $raw = null;
    foreach ([
        $root . '/frontend/public/build-info.json', // dev/Windows tree
        $root . '/build-info.json',                 // frontend deployed as web root
        __DIR__ . '/../../build-info.json',
    ] as $file) {
        if (is_file($file)) {
            $raw = @file_get_contents($file);
            break;
        }
    }
    $data = is_string($raw) ? json_decode($raw, true) : null;
    if (!is_array($data) || empty($data['commit'])) {
        return $unknown;
    }
    return [
        'commit'      => (string)$data['commit'],
        'shortCommit' => (string)($data['shortCommit'] ?? substr((string)$data['commit'], 0, 12)),
        'branch'      => isset($data['branch']) ? (string)$data['branch'] : null,
        'subject'     => isset($data['subject']) ? (string)$data['subject'] : null,
        'dirty'       => !empty($data['dirty']),
        'builtAt'     => isset($data['builtAt']) ? (string)$data['builtAt'] : null,
    ];
}

$build = health_build_info();

$dbOk = false;
try {
    $pdo = getDb();
    $pdo->query('SELECT 1');
    $dbOk = true;
} catch (Throwable $e) {
    define('CMMS_HEALTH_NO_DB', true); // DB ใช้ไม่ได้ — ห้ามพยายามเขียน DB ซ้ำ
    error_log('[health] DB ping failed: ' . get_class($e) . ': ' . $e->getMessage());
    api_log_error($e, 'health', 'DB สำรองไม่สามารถเชื่อมต่อได้', 'DB', 'DB_CONNECTION_ERROR');
}

if ($dbOk) {
    http_response_code(200);
    echo json_encode([
        'status'    => 'ok',
        'timestamp' => gmdate('Y-m-d\TH:i:s\Z'),
        'db'        => 'ok',
        'build'     => $build,
    ]);
} else {
    http_response_code(503);
    echo json_encode([
        'status'    => 'degraded',
        'timestamp' => gmdate('Y-m-d\TH:i:s\Z'),
        'db'        => 'error',
        'build'     => $build,
    ]);
}