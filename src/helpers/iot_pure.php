<?php
/**
 * iot_pure.php — pure unit/time helpers for IoT (no DB, no settings, no I/O).
 *
 * Separated from the DB-backed device/point CRUD in iot.php so that conversions and
 * timestamp parsing can be reasoned about and tested without a database. The public
 * function names in iot.php are kept as thin wrappers, so every call site is unchanged.
 */

class IotUnits {
    /**
 * Only exact, standard, unambiguous conversions are listed. There is deliberately no
 * guess table: an unlisted pair is a UNIT_MISMATCH, because silently mis-scaling a
 * bearing temperature produces a confident, wrong, dangerous number.
 * v_target = v_source * factor + offset
 */
public static function table(): array {
    return [
        // temperature (affine)
        'c_to_f'   => ['from' => 'degC', 'to' => 'degF', 'factor' => 1.8,           'offset' => 32.0],
        'f_to_c'   => ['from' => 'degF', 'to' => 'degC', 'factor' => 0.5555555556,  'offset' => -17.7777777778],
        'c_to_k'   => ['from' => 'degC', 'to' => 'K',    'factor' => 1.0,           'offset' => 273.15],
        'k_to_c'   => ['from' => 'K',    'to' => 'degC', 'factor' => 1.0,           'offset' => -273.15],
        // vibration velocity - the unit that matters for bearing work
        'mms_to_ms' => ['from' => 'mm/s', 'to' => 'm/s',  'factor' => 0.001,           'offset' => 0.0],
        'ms_to_mms' => ['from' => 'm/s',  'to' => 'mm/s', 'factor' => 1000.0,          'offset' => 0.0],
        'mms_to_ins' => ['from' => 'mm/s', 'to' => 'in/s', 'factor' => 0.0393700787,   'offset' => 0.0],
        'ins_to_mms' => ['from' => 'in/s', 'to' => 'mm/s', 'factor' => 25.4,           'offset' => 0.0],
        // length
        'mm_to_cm' => ['from' => 'mm', 'to' => 'cm', 'factor' => 0.1,         'offset' => 0.0],
        'cm_to_mm' => ['from' => 'cm', 'to' => 'mm', 'factor' => 10.0,        'offset' => 0.0],
        'm_to_mm'  => ['from' => 'm',  'to' => 'mm', 'factor' => 1000.0,      'offset' => 0.0],
        'mm_to_m'  => ['from' => 'mm', 'to' => 'm',  'factor' => 0.001,       'offset' => 0.0],
        'in_to_mm' => ['from' => 'in', 'to' => 'mm', 'factor' => 25.4,        'offset' => 0.0],
        'mm_to_in' => ['from' => 'mm', 'to' => 'in', 'factor' => 0.0393700787, 'offset' => 0.0],
        'ft_to_mm' => ['from' => 'ft', 'to' => 'mm', 'factor' => 304.8,       'offset' => 0.0],
        // mass
        'g_to_kg'  => ['from' => 'g',  'to' => 'kg', 'factor' => 0.001,        'offset' => 0.0],
        'kg_to_g'  => ['from' => 'kg', 'to' => 'g',  'factor' => 1000.0,       'offset' => 0.0],
        'mg_to_kg' => ['from' => 'mg', 'to' => 'kg', 'factor' => 0.000001,     'offset' => 0.0],
        'kg_to_t'  => ['from' => 'kg', 'to' => 't',  'factor' => 0.001,        'offset' => 0.0],
        't_to_kg'  => ['from' => 't',  'to' => 'kg', 'factor' => 1000.0,       'offset' => 0.0],
        'lb_to_kg' => ['from' => 'lb', 'to' => 'kg', 'factor' => 0.45359237,   'offset' => 0.0],
        'kg_to_lb' => ['from' => 'kg', 'to' => 'lb', 'factor' => 2.20462262,   'offset' => 0.0],
        // pressure
        'pa_to_kpa'    => ['from' => 'Pa', 'to' => 'kPa', 'factor' => 0.001,       'offset' => 0.0],
        'kpa_to_pa'    => ['from' => 'kPa','to' => 'Pa',  'factor' => 1000.0,      'offset' => 0.0],
        'kpa_to_mpa'   => ['from' => 'kPa','to' => 'MPa', 'factor' => 0.001,       'offset' => 0.0],
        'mpa_to_kpa'   => ['from' => 'MPa','to' => 'kPa', 'factor' => 1000.0,      'offset' => 0.0],
        'bar_to_kpa'   => ['from' => 'bar','to' => 'kPa', 'factor' => 100.0,       'offset' => 0.0],
        'kpa_to_bar'   => ['from' => 'kPa','to' => 'bar', 'factor' => 0.01,        'offset' => 0.0],
        'mbar_to_kpa'  => ['from' => 'mbar','to' => 'kPa','factor' => 0.1,         'offset' => 0.0],
        'kpa_to_psi'   => ['from' => 'kPa','to' => 'psi', 'factor' => 0.1450377377, 'offset' => 0.0],
        'psi_to_kpa'   => ['from' => 'psi','to' => 'kPa', 'factor' => 6.8947572932,  'offset' => 0.0],
        'bar_to_psi'   => ['from' => 'bar','to' => 'psi', 'factor' => 14.50377377,   'offset' => 0.0],
        'kgcm2_to_kpa' => ['from' => 'kgf/cm2','to' => 'kPa','factor' => 98.0665, 'offset' => 0.0],
        'kpa_to_kgcm2' => ['from' => 'kPa','to' => 'kgf/cm2','factor' => 0.0101972, 'offset' => 0.0],
        // flow
        'lph_to_lpm' => ['from' => 'L/h',  'to' => 'L/min', 'factor' => 0.0166666667, 'offset' => 0.0],
        'lpm_to_lph' => ['from' => 'L/min','to' => 'L/h',   'factor' => 60.0,       'offset' => 0.0],
        'm3h_to_lph' => ['from' => 'm3/h', 'to' => 'L/h',   'factor' => 1000.0,     'offset' => 0.0],
        'lph_to_m3h' => ['from' => 'L/h',  'to' => 'm3/h',  'factor' => 0.001,      'offset' => 0.0],
        'gpm_to_lpm' => ['from' => 'gpm',  'to' => 'L/min', 'factor' => 3.785411784, 'offset' => 0.0],
        'lpm_to_gpm' => ['from' => 'L/min','to' => 'gpm',    'factor' => 0.264172052, 'offset' => 0.0],
        // power
        'w_to_kw'  => ['from' => 'W',  'to' => 'kW', 'factor' => 0.001,       'offset' => 0.0],
        'kw_to_w'  => ['from' => 'kW', 'to' => 'W',  'factor' => 1000.0,      'offset' => 0.0],
        'kw_to_mw' => ['from' => 'kW', 'to' => 'MW', 'factor' => 0.001,       'offset' => 0.0],
        'hp_to_kw' => ['from' => 'hp', 'to' => 'kW', 'factor' => 0.745699872, 'offset' => 0.0],
        'kw_to_hp' => ['from' => 'kW', 'to' => 'hp', 'factor' => 1.34102209,  'offset' => 0.0],
        // energy
        'wh_to_kwh'  => ['from' => 'Wh',  'to' => 'kWh', 'factor' => 0.001,           'offset' => 0.0],
        'kwh_to_wh'  => ['from' => 'kWh', 'to' => 'Wh',  'factor' => 1000.0,          'offset' => 0.0],
        'kwh_to_mwh' => ['from' => 'kWh', 'to' => 'MWh', 'factor' => 0.001,           'offset' => 0.0],
        'kwh_to_mj'  => ['from' => 'kWh', 'to' => 'MJ',  'factor' => 3.6,             'offset' => 0.0],
        'mj_to_kwh'  => ['from' => 'MJ',  'to' => 'kWh', 'factor' => 0.2777777778,   'offset' => 0.0],
        // electrical
        'v_to_mv' => ['from' => 'V', 'to' => 'mV', 'factor' => 1000.0, 'offset' => 0.0],
        'mv_to_v' => ['from' => 'mV','to' => 'V',  'factor' => 0.001,  'offset' => 0.0],
        'v_to_kv' => ['from' => 'V', 'to' => 'kV', 'factor' => 0.001,  'offset' => 0.0],
        'a_to_ma' => ['from' => 'A', 'to' => 'mA', 'factor' => 1000.0, 'offset' => 0.0],
        'ma_to_a' => ['from' => 'mA','to' => 'A',  'factor' => 0.001,  'offset' => 0.0],
        // speed / rotation
        'ms_to_kmh' => ['from' => 'm/s','to' => 'km/h','factor' => 3.6,           'offset' => 0.0],
        'kmh_to_ms' => ['from' => 'km/h','to' => 'm/s','factor' => 0.2777777778, 'offset' => 0.0],
        'rpm_to_hz' => ['from' => 'rpm','to' => 'Hz', 'factor' => 0.0166666667, 'offset' => 0.0],
        'hz_to_rpm' => ['from' => 'Hz', 'to' => 'rpm','factor' => 60.0,           'offset' => 0.0],
        // time
        's_to_min' => ['from' => 's',  'to' => 'min', 'factor' => 0.0166666667, 'offset' => 0.0],
        'min_to_s' => ['from' => 'min','to' => 's',   'factor' => 60.0,           'offset' => 0.0],
        'min_to_h' => ['from' => 'min','to' => 'h',   'factor' => 0.0166666667, 'offset' => 0.0],
        'h_to_min' => ['from' => 'h',  'to' => 'min', 'factor' => 60.0,           'offset' => 0.0],
        'h_to_d'   => ['from' => 'h',  'to' => 'd',   'factor' => 0.0416666667, 'offset' => 0.0],
        // unitless / identity
        'pct_identity' => ['from' => '%RH', 'to' => '%RH', 'factor' => 1.0, 'offset' => 0.0],
        'pct_identity2' => ['from' => '%',  'to' => '%',   'factor' => 1.0, 'offset' => 0.0],
    ];
}

/**
 * Convert a value between units. Returns a structured result and NEVER guesses.
 * @return array{ok:bool,value:?float,reason:string,path:string}
 */
public static function convert(string $from, string $to, float $value): array {
    $from = trim($from);
    $to   = trim($to);
    if ($from === '' || $to === '') {
        return ['ok' => false, 'value' => null, 'reason' => 'unit_not_declared', 'path' => ''];
    }
    if ($from === $to) {
        return ['ok' => true, 'value' => $value, 'reason' => '', 'path' => 'identity'];
    }
    foreach (self::table() as $key => $c) {
        if ($c['from'] === $from && $c['to'] === $to) {
            return [
                'ok'     => true,
                'value'  => round($value * (float)$c['factor'] + (float)$c['offset'], 6),
                'reason' => '',
                'path'   => $key,
            ];
        }
    }
    return ['ok' => false, 'value' => null, 'reason' => 'no_exact_conversion', 'path' => "{$from}->{$to}"];
}

/** Units the engine can reason about at all. A point may also be unitless by design. */
public static function known(): array {
    $units = [];
    foreach (self::table() as $c) {
        $units[$c['from']] = true;
        $units[$c['to']]   = true;
    }
    ksort($units);
    return array_keys($units);
}

}

class IotTime {
/* ============================================================
 * SMALL HELPERS
 * ============================================================ */

/** Server time with milliseconds. received_at is always produced here. */
public static function nowMs(): string {
    $t = microtime(true);
    $sec = (int)floor($t);
    $ms  = (int)round(($t - $sec) * 1000);
    if ($ms > 999) {
        $ms = 999;
    }
    return date('Y-m-d H:i:s', $sec) . '.' . str_pad((string)$ms, 3, '0', STR_PAD_LEFT);
}

public static function now(): string {
    return date('Y-m-d H:i:s');
}

/** Parse a source timestamp. Returns null when absent or unparseable - never guesses. */
public static function parseTs($raw): ?string {
    if ($raw === null || $raw === '') {
        return null;
    }
    if (is_numeric($raw)) {
        $n = (float)$raw;
        // Stated, not hidden: >= 1e11 is milliseconds, below 1e8 is not a real date.
        if ($n >= 100000000000) {
            $n /= 1000.0;
        } elseif ($n < 100000000) {
            return null;
        }
        return date('Y-m-d H:i:s', (int)floor($n));
    }
    $s = trim((string)$raw);
    if ($s === '') {
        return null;
    }
    try {
        return (new DateTimeImmutable($s))->format('Y-m-d H:i:s');
    } catch (Throwable $e) {
        return null;
    }
}

public static function ageSec(?string $ts): ?int {
    if ($ts === null || trim($ts) === '') {
        return null;
    }
    $t = strtotime($ts);
    if ($t === false) {
        return null;
    }
    return max(0, time() - $t);
}

}
