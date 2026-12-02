-- migration_20261201_drop_repair_cost_parts.sql
--
-- Phase: parts cost derives from repair_spare_parts via v_maintenance_cost
-- Date: 2026-12-01
--
-- repair.cost_parts was a denormalised cache written by several code paths and
-- frequently drifted from the actual usage rows. All readers/writers were moved
-- to v_maintenance_cost.parts_cost (exact SUM of repair_spare_parts) and the
-- cache column is no longer used by the application.
--
-- Order matters: v_maintenance_cost still exposes the legacy
-- `cost_parts_snapshot` column on older databases, so the view is recreated
-- first; otherwise the view would be left invalid after the DROP COLUMN.
--
-- Idempotent: safe to re-run (view is CREATE OR REPLACE, column drop is guarded).
-- Backup before running on production: see scripts/README or use your usual
-- mysqldump for the `repair` and `repair_spare_parts` tables.

-- 1) Fact view without the legacy snapshot column (single source of parts cost)
CREATE OR REPLACE VIEW `v_maintenance_cost` AS
SELECT
  r.id                                                          AS repair_id,
  r.work_order_no                                               AS work_order_no,
  r.asset_id                                                    AS asset_id,
  a.code                                                        AS asset_code,
  a.name                                                        AS asset_name,
  COALESCE(r.department_id, a.department_id)                    AS department_id,
  d.name                                                        AS department_name,
  COALESCE(a.location, '')                                      AS location,
  r.priority                                                    AS priority,
  r.status                                                      AS status,
  r.source_type                                                 AS source_type,
  r.work_order_type                                             AS work_order_type,
  CASE
    WHEN r.work_order_type IN ('breakdown','corrective','emergency','urgent') THEN 'corrective'
    WHEN r.work_order_type IN ('preventive','pm','am','inspection','calendar') THEN 'preventive'
    WHEN r.pm_am_id IS NOT NULL OR r.pm_plan_id IS NOT NULL THEN 'preventive'
    WHEN r.source_type = 'breakdown' THEN 'corrective'
    WHEN r.source_type IN ('modify','modification','build') THEN 'improvement'
    ELSE 'other'
  END                                                           AS maintenance_type,
  CASE
    WHEN r.source_type = 'breakdown' OR r.work_order_type IN ('breakdown','corrective','emergency','urgent') THEN 1
    ELSE 0
  END                                                           AS is_breakdown,
  r.created_at                                                  AS created_at,
  r.completed_at                                                AS completed_at,
  r.planned_start_at                                            AS planned_start_at,
  r.planned_end_at                                              AS planned_end_at,
  COALESCE(r.downtime_minutes, 0)                               AS downtime_minutes,
  COALESCE(r.repair_time_minutes, 0)                            AS repair_time_minutes,
  COALESCE(r.cost_labor, 0)                                     AS cost_labor_recorded,
  COALESCE(r.cost_outsource, 0)                                 AS cost_outsource_recorded,
  COALESCE(r.outsource_by, '')                                  AS outsource_by,
  COALESCE(rsp.parts_cost, 0)                                   AS parts_cost,
  COALESCE(rsp.parts_qty, 0)                                    AS parts_qty,
  COALESCE(rsp.parts_lines, 0)                                  AS parts_lines,
  COALESCE(rsp.parts_missing_price, 0)                          AS parts_missing_price
FROM `repair` r
LEFT JOIN `asset_registry` a ON a.id = r.asset_id
LEFT JOIN `departments` d ON d.id = COALESCE(r.department_id, a.department_id)
LEFT JOIN (
  SELECT repair_id,
         SUM(quantity_used * unit_price) AS parts_cost,
         SUM(quantity_used)              AS parts_qty,
         COUNT(*)                        AS parts_lines,
         SUM(CASE WHEN unit_price IS NULL OR unit_price <= 0 THEN 1 ELSE 0 END) AS parts_missing_price
  FROM repair_spare_parts
  GROUP BY repair_id
) rsp ON rsp.repair_id = r.id;

-- 2) Drop the cache column only if it still exists
SET @has_cost_parts := (
  SELECT COUNT(*)
  FROM information_schema.columns
  WHERE table_schema = DATABASE()
    AND table_name = 'repair'
    AND column_name = 'cost_parts'
);

SET @ddl_cost_parts := IF(
  @has_cost_parts > 0,
  'ALTER TABLE `repair` DROP COLUMN `cost_parts`',
  'SELECT ''repair.cost_parts already dropped'' AS status'
);

PREPARE stmt_cost_parts FROM @ddl_cost_parts;
EXECUTE stmt_cost_parts;
DEALLOCATE PREPARE stmt_cost_parts;
