-- Fixed-window counters for src/helpers/rate_limit.php.
--
-- The AI assistant migration may already have been applied, so keep this DDL
-- in its own migration: an older database can create the table without
-- re-running (or editing) the AI migration. The limiter treats a missing table
-- as unavailable and fails closed.
--
-- Idempotent: safe to run more than once.

CREATE TABLE IF NOT EXISTS `app_rate_limits` (
  `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `scope_key` VARCHAR(120) NOT NULL,
  `window_start` DATETIME NOT NULL,
  `event_count` INT UNSIGNED NOT NULL DEFAULT 0,
  `updated_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uk_app_rl` (`scope_key`, `window_start`),
  KEY `idx_app_rl_window` (`window_start`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
