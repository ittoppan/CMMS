<?php
/**
 * activity_log.php — one seam for the module activity trails.
 *
 * Contractor, engineering change, document control and work permits each keep their own
 * trail table and their own column names, but every one of them appends the same thing:
 * one row for a parent, with an action code, a description, the acting user and (in the
 * status-history trails) the old/new status. That insert was copied four times with
 * slightly different rules, and only the permit trail mirrored the row into audit_logs().
 *
 * What lives here: how a trail row is written (identifier safety, the per-table column
 * limits, and the failure policy). Which columns a trail has stays with the module — the
 * caller passes its own column => value map — so this is not a generic event engine.
 */

final class ActivityLog
{
    /**
     * Bytes each trail column accepts before the database would reject the row.
     *
     * The three status-history trails truncate action/description at their column widths.
     * The permit trail stores its action as an enum (validated by the caller) and its note
     * as given, so it has no limit here — that is today's behaviour, not an oversight.
     */
    private const LIMITS = [
        'contractor_activity'         => ['action' => 60, 'description' => 1000],
        'engineering_change_activity' => ['action' => 60, 'description' => 1000],
        'document_activity'           => ['action' => 60, 'description' => 1000],
        'work_permit_activity'        => [],
    ];

    /** Table and column names come from the calling module, never from input. */
    private static function ident(string $name): string
    {
        if (preg_match('/^[A-Za-z_][A-Za-z0-9_]*$/', $name) !== 1) {
            throw new DomainException('ชื่อตาราง/คอลัมน์ activity ไม่ถูกต้อง: ' . $name);
        }
        return $name;
    }

    /**
     * Append one row to a trail table.
     *
     * @param array<string,mixed> $row column => value, in the order the module wants them
     */
    public static function append(PDO $pdo, string $table, array $row): void
    {
        if ($row === []) {
            throw new DomainException('ต้องระบุคอลัมน์ของ activity อย่างน้อยหนึ่งคอลัมน์');
        }
        $limits = self::LIMITS[$table] ?? [];
        $cols = [];
        $marks = [];
        $args = [];
        foreach ($row as $col => $value) {
            $c = self::ident((string)$col);
            if (is_string($value) && isset($limits[$c])) {
                $value = substr($value, 0, $limits[$c]);
            }
            $cols[] = '`' . $c . '`';
            $marks[] = '?';
            $args[] = $value;
        }
        $pdo->prepare('INSERT INTO `' . self::ident($table) . '` (' . implode(', ', $cols) . ')'
            . ' VALUES (' . implode(', ', $marks) . ')')->execute($args);
    }

    /**
     * Append as above, but a trail failure must never break the caller: log and carry on.
     * $audit runs inside the same guard, so "trail row + audit mirror" is one decision at
     * the call site instead of two writes a caller can forget to pair.
     */
    public static function appendGuarded(PDO $pdo, string $table, array $row, string $context, ?callable $audit = null): void
    {
        try {
            self::append($pdo, $table, $row);
        } catch (Throwable $e) {
            error_log($context . ': ' . $e->getMessage());
        }
        if ($audit === null) {
            return;
        }
        try {
            $audit();
        } catch (Throwable $e) {
            error_log($context . ' audit: ' . $e->getMessage());
        }
    }

    /**
     * Keep only an action code the trail accepts; anything else becomes $fallback.
     *
     * @param string[] $allowed
     */
    public static function coerce(string $action, array $allowed, string $fallback = 'note'): string
    {
        return in_array($action, $allowed, true) ? $action : $fallback;
    }
}
