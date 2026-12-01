<?php
/**
 * scripts/test_settings_select_validation.php — focused tests for settings SELECT_OPTIONS validation.
 *
 * Verifies src/helpers/settings.php::settings_select_option_values() and the
 * rejection predicate used by public/api/v1/settings.php. No database required.
 * Single source of truth: frontend/lib/settings-select-options.json.
 */
declare(strict_types=1);
error_reporting(E_ALL);
ini_set('display_errors', '1');

require_once __DIR__ . '/../src/helpers/settings.php';

$pass = 0; $fail = 0;
function assertEq(string $label, $actual, $expected): void {
    global $pass, $fail;
    if ($actual === $expected) {
        echo "  PASS  $label\n"; $pass++;
    } else {
        echo "  FAIL  $label  (got " . var_export($actual, true) . ", expected " . var_export($expected, true) . ")\n"; $fail++;
    }
}

$vals = settings_select_option_values('date_format');
assertEq('date_format is select key', is_array($vals), true);
assertEq('valid value accepted (predicate)', in_array('d/m/Y', $vals ?? [], true), true);
assertEq('invalid value rejected (predicate)', in_array('foo/bar', $vals ?? [], true), false);
assertEq('app_name is not select key', settings_select_option_values('app_name'), null);
assertEq('unknown key returns null', settings_select_option_values('totally_unknown_key_xyz'), null);

$json = json_decode((string)file_get_contents(__DIR__ . '/../frontend/lib/settings-select-options.json'), true);
$allNonEmpty = true;
foreach (array_keys($json ?? []) as $k) {
    $v = settings_select_option_values($k);
    if (!is_array($v) || $v === []) { $allNonEmpty = false; break; }
}
assertEq('all select keys have non-empty allowed values', $allNonEmpty, true);

echo "\nPASS: $pass, FAIL: $fail\n";
exit($fail > 0 ? 1 : 0);
