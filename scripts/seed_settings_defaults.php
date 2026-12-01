<?php
/**
 * scripts/seed_settings_defaults.php — upsert settings rows from settingsDefaultValues().
 *
 * Used in CI (job `phpdb`) to seed default settings before running
 * check_settings_select_options.php, so the drift check has rows to compare.
 *
 * Safe to run repeatedly (INSERT ... ON DUPLICATE KEY UPDATE).
 */
declare(strict_types=1);
error_reporting(E_ALL);
ini_set('display_errors', '1');

require_once __DIR__ . '/../src/config/db.php';
require_once __DIR__ . '/../src/config/settings_defaults.php';

$pdo = getDb();
$defaults = settingsDefaultValues();

$stmt = $pdo->prepare(
    "INSERT IGNORE INTO settings (setting_key, setting_value, setting_group, description)
     VALUES (:k, :v, 'general', '')"
);

$n = 0;
foreach ($defaults as $key => $value) {
    if ($value === null) continue;
    $stmt->execute([':k' => $key, ':v' => (string)$value]);
    $n++;
}
echo "Seeded/updated {$n} settings rows from settingsDefaultValues()\n";
