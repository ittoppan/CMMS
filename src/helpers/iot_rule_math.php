<?php
/**
 * iot_rule_math.php — alarm-rule arithmetic for IoT (no DB, no settings, no I/O).
 *
 * Separated from the DB-backed rule CRUD in iot.php for the same reason IotUnits was:
 * "how bad is this reading" and "is the breach over" are decisions, not queries, and they
 * must be testable without a database. The evaluator (iot_alarm.php) and the clearing path
 * call these methods, so the two cannot drift apart. The public function names in iot.php
 * (iot_severity_rank / iot_rule_hit_severity / iot_rule_effective_severity /
 * iot_rule_back_in_band) remain thin wrappers, so every call site is unchanged.
 */

class IotRuleMath {
    /** Order severities so "more serious than" is a comparison, not a string guess. */
    public static function severityRank(string $s): int {
        return ['info' => 0, '' => 0, 'warning' => 1, 'critical' => 2][strtolower(trim($s))] ?? 0;
    }

    /**
     * Which limit did this value cross: 'critical', 'warning', or '' for none.
     *
     * Each metric has its own direction - "higher is worse" is wrong for min, and the same
     * comparison is meaningless for range - so the direction is resolved per metric rather
     * than shared. The returned severity is a fact about the value; whether the rule is
     * allowed to report that severity is decided separately by the caller.
     */
    public static function hitSeverity(string $metric, float $v, array $rule): string {
        $metric = strtolower(trim($metric));
        $warn   = isset($rule['warn_limit']) && $rule['warn_limit'] !== null ? (float)$rule['warn_limit'] : null;
        $crit   = isset($rule['critical_limit']) && $rule['critical_limit'] !== null ? (float)$rule['critical_limit'] : null;
        if (!is_finite($v)) {
            return '';       // no value, no severity: absence is never a measurement
        }

        switch ($metric) {
            case 'min':
                if ($crit !== null && $v <= $crit) { return 'critical'; }
                if ($warn !== null && $v <= $warn) { return 'warning'; }
                return '';

            case 'range':
                if ($crit !== null && $v > $crit) { return 'critical'; }
                if ($warn !== null && $v < $warn) { return 'warning'; }
                return '';

            case 'rate_of_change':
                $rate = (float)($rule['rate_per_minute'] ?? 0);
                if ($crit !== null && abs($v) >= $crit) { return 'critical'; }
                if ($rate > 0 && abs($v) >= $rate) { return 'warning'; }
                return '';

            case 'max':
            case 'deviation':
            default:
                if ($crit !== null && $v >= $crit) { return 'critical'; }
                if ($warn !== null && $v >= $warn) { return 'warning'; }
                return '';
        }
    }

    /**
     * Apply the rule's severity as a ceiling. A rule a planner marked as a warning must not
     * start reporting critical, but a value that genuinely crossed the critical limit is not
     * downgraded just because the row said "warning".
     */
    public static function effectiveSeverity(string $ruleSeverity, string $hitSeverity): string {
        if ($hitSeverity === '') {
            return $ruleSeverity !== '' ? $ruleSeverity : 'warning';
        }
        if (strtolower($ruleSeverity) === 'critical' || $hitSeverity === 'critical') {
            return 'critical';
        }
        return 'warning';
    }

    /**
     * Is the value back inside the band, so the breach can be called over?
     *
     * Hysteresis is the reason this exists as its own check. Without it a value sitting a
     * hair above its limit would flip between breaching and cleared on every sample, and the
     * alarm would never settle. The clearance is still only a statement that the condition
     * stopped - it never closes the alarm.
     */
    public static function backInBand(string $metric, float $v, array $rule): bool {
        $metric = strtolower(trim($metric));
        $warn   = isset($rule['warn_limit']) && $rule['warn_limit'] !== null ? (float)$rule['warn_limit'] : null;
        $crit   = isset($rule['critical_limit']) && $rule['critical_limit'] !== null ? (float)$rule['critical_limit'] : null;
        $hyst   = max(0.0, (float)($rule['hysteresis'] ?? 0));
        if (!is_finite($v)) {
            return false;      // no value cannot prove anything went back to normal
        }

        switch ($metric) {
            case 'min':
                // it dipped below a floor, so recovery means climbing back past limit + band
                if ($crit !== null && $v <= $crit + $hyst) { return false; }
                if ($warn !== null && $v <= $warn + $hyst) { return false; }
                return true;

            case 'range':
                if ($warn === null || $crit === null) {
                    return false;   // a range rule with no limits cannot be judged
                }
                return $v >= ($warn + $hyst) && $v <= ($crit - $hyst);

            case 'rate_of_change':
                // Judged on magnitude: the severity side already uses abs(), so using the signed
                // value here would clear an alarm while the value is still breaching (a steep
                // negative change would read as "well below the limit").
                $rate = abs($v);
                if ($crit !== null) {
                    return $rate < ($crit - $hyst);
                }
                return $warn !== null && $rate < ($warn - $hyst);

            case 'max':
            case 'deviation':
                if ($crit !== null) {
                    return $v < ($crit - $hyst);
                }
                return $warn !== null && $v < ($warn - $hyst);

            default:
                // missing_data is cleared by the freshness sweep on its own evidence.
                return false;
        }
    }
}
