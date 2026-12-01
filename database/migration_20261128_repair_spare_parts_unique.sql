-- migration_20261128_repair_spare_parts_unique.sql
--
-- Schema-only guarantee: one usage row per work order + spare part.
--
-- Data cleanup is intentionally NOT duplicated here. On a database that
-- already has duplicate rows, run the cleanup script first:
--
--   php scripts/fix_repair_spare_parts_duplicates.php --apply
--
-- The script is dry-run by default, backs up removed rows, and recomputes
-- repair.cost_parts. This migration only ensures the unique key exists; it is
-- idempotent and will not delete data. If duplicates are still present, the
-- ALTER fails with a duplicate-entry error (run the cleanup script first).

SET @has_uk_rsp := (
  SELECT COUNT(*)
  FROM information_schema.statistics
  WHERE table_schema = DATABASE()
    AND table_name = 'repair_spare_parts'
    AND index_name = 'uk_rsp_repair_part'
);

SET @ddl_rsp := IF(
  @has_uk_rsp = 0,
  'ALTER TABLE `repair_spare_parts` ADD UNIQUE KEY `uk_rsp_repair_part` (`repair_id`, `spare_part_id`)',
  'SELECT ''uk_rsp_repair_part already exists'' AS status'
);

PREPARE stmt_rsp FROM @ddl_rsp;
EXECUTE stmt_rsp;
DEALLOCATE PREPARE stmt_rsp;
