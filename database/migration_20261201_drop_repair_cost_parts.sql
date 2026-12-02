-- Migration: drop repair.cost_parts cache column (Phase: parts cost derives from repair_spare_parts via v_maintenance_cost)
-- Date: 2026-12-01
-- Safe: readers migrated to v_maintenance_cost.parts_cost / repair_spare_parts subquery.

ALTER TABLE repair DROP COLUMN cost_parts;