<?php
/**
 * repair_queries.php — named repair query builders
 *
 * Centralises the most-repeated `repair` FROM-clauses so a column or join
 * change happens in one place instead of 245 scattered call sites.
 * Builders return SQL *fragments* that are byte-identical to the literals they
 * replace; callers append their own WHERE/ORDER/LIMIT as before.
 */

if (!function_exists('repair_base_select')) {
    /**
     * Plain `SELECT <cols> FROM repair` (no alias, no join).
     * Default columns: '*'.
     */
    function repair_base_select(string $columns = '*'): string {
        return 'SELECT ' . $columns . ' FROM repair';
    }
}

if (!function_exists('repair_with_assignees')) {
    /**
     * `SELECT <cols> FROM repair r LEFT JOIN users u ON u.id = r.assigned_to`.
     * Default columns: 'r.*'.
     */
    function repair_with_assignees(string $columns = 'r.*'): string {
        return 'SELECT ' . $columns . ' FROM repair r LEFT JOIN users u ON u.id = r.assigned_to';
    }
}
