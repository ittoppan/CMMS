<?php
/**
 * report_builder.php — shared ReportBuilder seam (deepening of reports engine).
 *
 * Centralizes the duplicated setup that every report section used to inline:
 *   - role resolution + cost visibility
 *   - range parse
 *   - where-clause (repair by default, or caller-supplied) + merged params
 *   - page params
 *
 * Usage:
 *   $ctx = rpt_context($pdo, $user, $opts);            // repair where, r.created_at range
 *   $ctx = rpt_context($pdo, $user, $opts, $w, 'mr.created_at'); // custom where/column
 *
 * Returns an array (the seam's stable contract) so callers can unpack into the
 * same local variable names they used before, keeping SQL untouched.
 */
class ReportBuilder {
    /**
     * @param PDO   $pdo
     * @param array $user
     * @param array $opts
     * @param array|null $where  caller-supplied ['where','params'] (default: rpt_repair_where)
     * @param string $rangeColumn column used for kpi_range_sql (default r.created_at)
     * @return array
     */
    public static function context(PDO $pdo, array $user, array $opts, ?array $where = null, string $rangeColumn = 'r.created_at'): array {
        $roleId = kpi_resolve_role($pdo, $user);
        $canCost = kpi_can_see_cost($roleId);
        $range = kpi_parse_range($opts);
        if ($where === null) {
            $where = rpt_repair_where($pdo, $opts);
        }
        $rangeSql = kpi_range_sql($range, $rangeColumn);
        $params = array_merge($where['params'], $range ? [$range['start'], $range['end']] : []);
        $pg = rpt_page_params($opts);
        return [
            'roleId'      => $roleId,
            'canCost'     => $canCost,
            'range'       => $range,
            'repairWhere' => $where,
            'where'       => $where,
            'rangeSql'    => $rangeSql,
            'params'      => $params,
            'pageParams'  => $pg,
        ];
    }
}

function rpt_context(PDO $pdo, array $user, array $opts, ?array $where = null, string $rangeColumn = 'r.created_at'): array {
    return ReportBuilder::context($pdo, $user, $opts, $where, $rangeColumn);
}
