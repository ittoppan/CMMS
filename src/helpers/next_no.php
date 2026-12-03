<?php
/**
 * next_no.php — one seam for the "{PREFIX}-{PERIOD}-{NNN}" codes.
 *
 * Eight modules issued these codes, each with its own copy: contractor, work permit,
 * engineering change, controlled document, shutdown, work orders, failure/RCA events and
 * reliability studies. Two of those copies had drifted onto COUNT(*)+1, which re-issues a
 * code once a row is deleted, and which reads the sequence lexically once it passes 999
 * ('999' sorts above '1000'). Both defects were fixed by hand in the MAX-based copies and
 * remained in the others until every issuer moved onto this seam.
 *
 * The sequence is taken from the numeric maximum of the existing suffix, never from a row
 * count and never by string comparison, so a deleted row cannot free a code that is still
 * in use and a four-digit sequence continues correctly.
 */

class NextNo {
    /**
     * Next code for $table.$column, formatted "{prefix}-{period}-{NNN}".
     *
     * $table and $column are identifiers the caller controls, so they are stripped to
     * [a-z_] before interpolation; the sequence itself is always bound as a parameter.
     */
    public static function next(PDO $pdo, string $table, string $column, string $prefix, string $period): string {
        $table  = preg_replace('/[^a-z_]/i', '', $table);
        $column = preg_replace('/[^a-z_]/i', '', $column);
        if ($table === '' || $column === '') {
            throw new DomainException('ต้องระบุตารางและคอลัมน์สำหรับเลขรัน');
        }
        $base = $prefix . '-' . $period . '-';
        // MAX ของเลขท้ายแบบตัวเลข — COUNT(*)+1 ได้รหัสซ้ำเมื่อมีแถวถูกลบ, และ MAX แบบ
        // lexical จะเรียง '999' เกิน '1000' ทำให้ออกรหัสซ้ำหลังจากนั้น
        $st = $pdo->prepare("SELECT MAX(CAST(SUBSTRING(`$column`, ?) AS UNSIGNED)) FROM `$table` WHERE `$column` LIKE ?");
        $st->execute([strlen($base) + 1, $base . '%']);
        $max = $st->fetchColumn();
        $seq = ($max === null || $max === false) ? 1 : ((int)$max + 1);
        return $base . str_pad((string)$seq, 3, '0', STR_PAD_LEFT);
    }
}

function next_no(PDO $pdo, string $table, string $column, string $prefix, string $period): string {
    return NextNo::next($pdo, $table, $column, $prefix, $period);
}
