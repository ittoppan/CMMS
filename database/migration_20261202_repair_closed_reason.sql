-- Migration: repair.closed_reason (Phase: trust-the-numbers sprint)
-- Records the supervisor's reason when closing a stale work order without the full verify chain.
-- Additive, backward-compatible: NULL for rows closed via the normal verify->close flow.
ALTER TABLE `repair`
  ADD COLUMN `closed_reason` TEXT NULL AFTER `closed_at`;
