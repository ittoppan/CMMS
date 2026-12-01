<?php
/**
 * check_settings_select_options.php
 *
 * ตรวจว่าค่าที่บันทึกใน settings สำหรับทุก key ที่เป็น SELECT_OPTIONS
 * (frontend/lib/settings-select-options.json) ตรงกับตัวเลือกที่ UI รองรับ
 * ถ้าไม่ตรง Radix Select จะแสดง placeholder "เลือกค่า…" แทนค่าจริง
 *
 * ค่า options อ่านจาก JSON เดียวกับที่ frontend ใช้ — single source of truth
 *
 * ใช้: php scripts/check_settings_select_options.php
 */
declare(strict_types=1);

require_once __DIR__ . '/../src/config/db.php';

$optionsPath = __DIR__ . '/../frontend/lib/settings-select-options.json';
$options = [];
if (is_file($optionsPath)) {
    $decoded = json_decode((string)file_get_contents($optionsPath), true);
    if (is_array($decoded)) $options = $decoded;
}
if ($options === []) {
    fwrite(STDERR, "FAIL: ไม่พบ/อ่านไฟล์ตัวเลือก {$optionsPath}\n");
    exit(1);
}

try {
    $pdo = getDb();
} catch (Throwable $e) {
    fwrite(STDERR, "FAIL: เชื่อมต่อฐานข้อมูลไม่ได้: {$e->getMessage()}\n");
    exit(1);
}

$lookup = $pdo->prepare('SELECT setting_value FROM settings WHERE setting_key = ?');
$failures = [];
$checked = 0;

foreach ($options as $key => $entries) {
    $allowed = [];
    foreach ((array)$entries as $entry) {
        if (is_array($entry) && isset($entry['value']) && is_string($entry['value']) && $entry['value'] !== '') {
            $allowed[] = $entry['value'];
        }
    }
    if ($allowed === []) {
        $failures[] = "{$key}: ไม่มี allowed values ใน JSON";
        continue;
    }

    $lookup->execute([(string)$key]);
    $saved = $lookup->fetchColumn();
    if ($saved === false) {
        $failures[] = "{$key}: ไม่พบแถวใน settings";
        continue;
    }
    $saved = (string)$saved;
    if ($saved === '') {
        $failures[] = "{$key}: ค่าที่บันทึกว่าง";
        continue;
    }
    if (!in_array($saved, $allowed, true)) {
        $failures[] = "{$key}: '{$saved}' ไม่อยู่ใน options [" . implode(', ', $allowed) . ']';
        continue;
    }
    $checked++;
}

if ($failures !== []) {
    fwrite(STDERR, "FAIL: SELECT_OPTIONS drift (" . count($failures) . ")\n");
    foreach ($failures as $f) fwrite(STDERR, "  - {$f}\n");
    exit(1);
}
echo "PASS: {$checked} SELECT_OPTIONS entries ตรงกับ options ทั้งหมด\n";
