-- Correct repair media paths for the three affected work orders.
--
-- Wrapped in a transaction so the whole migration commits atomically.
-- Idempotent & safe to rerun:
--   * The guards only match NULL, empty string, or one of the three KNOWN
--     asset-reference placeholders (cnc_lathe.jpg / forklift.jpg /
--     water_pump.jpg) — NOT any path under /uploads/assets/.
--   * Real uploads under /uploads/repair/ and any other asset image are never
--     replaced, even on a rerun.
--   * Re-running when the target value is already set matches the guard but
--     writes the same value (no-op).
--
-- Do not widen this to every repair that shares an asset: before/after images
-- are per-work-order evidence, not a property of the asset. The after image is
-- intentionally untouched because it must be an actual post-repair photo.
--
-- Requires the three asset files under public/uploads/assets/.

START TRANSACTION;

-- WO-2611-001: before image → CNC lathe reference
UPDATE `repair`
SET `before_image_path` = '/uploads/assets/cnc_lathe.jpg'
WHERE `work_order_no` = 'WO-2611-001'
  AND (
    `before_image_path` IS NULL
    OR `before_image_path` = ''
    OR `before_image_path` IN ('/uploads/assets/cnc_lathe.jpg',
                               '/uploads/assets/forklift.jpg',
                               '/uploads/assets/water_pump.jpg')
  );

-- WO-2611-001: video → known repair clip
UPDATE `repair`
SET `video_path` = '/uploads/repair/20261120_134222_9fd5cbee.mp4'
WHERE `work_order_no` = 'WO-2611-001'
  AND (
    `video_path` IS NULL
    OR `video_path` = ''
    OR (
      `video_path` NOT REGEXP '\\.(mp4|m4v|mov|ogv|webm)([?#].*)?$'
      AND `video_path` NOT LIKE 'data:video/%'
    )
  );

-- WO-2611-002: before image → forklift reference
UPDATE `repair`
SET `before_image_path` = '/uploads/assets/forklift.jpg'
WHERE `work_order_no` = 'WO-2611-002'
  AND (
    `before_image_path` IS NULL
    OR `before_image_path` = ''
    OR `before_image_path` IN ('/uploads/assets/cnc_lathe.jpg',
                               '/uploads/assets/forklift.jpg',
                               '/uploads/assets/water_pump.jpg')
  );

-- WO-2611-003: before image → water pump reference
UPDATE `repair`
SET `before_image_path` = '/uploads/assets/water_pump.jpg'
WHERE `work_order_no` = 'WO-2611-003'
  AND (
    `before_image_path` IS NULL
    OR `before_image_path` = ''
    OR `before_image_path` IN ('/uploads/assets/cnc_lathe.jpg',
                               '/uploads/assets/forklift.jpg',
                               '/uploads/assets/water_pump.jpg')
  );

-- Asset registry thumbnails: keep consistent with the machine on each work order.
-- Only update when the current image is NULL, empty, or one of the three known
-- asset references (never an arbitrary uploaded asset image).
UPDATE `asset_registry`
SET `image_path` = '/uploads/assets/cnc_lathe.jpg'
WHERE `code` = 'CNC-001'
  AND (
    `image_path` IS NULL
    OR `image_path` = ''
    OR `image_path` IN ('/uploads/assets/cnc_lathe.jpg',
                        '/uploads/assets/forklift.jpg',
                        '/uploads/assets/water_pump.jpg')
  );

UPDATE `asset_registry`
SET `image_path` = '/uploads/assets/forklift.jpg'
WHERE `code` = 'FL-002'
  AND (
    `image_path` IS NULL
    OR `image_path` = ''
    OR `image_path` IN ('/uploads/assets/cnc_lathe.jpg',
                        '/uploads/assets/forklift.jpg',
                        '/uploads/assets/water_pump.jpg')
  );

UPDATE `asset_registry`
SET `image_path` = '/uploads/assets/water_pump.jpg'
WHERE `code` = 'PMP-003'
  AND (
    `image_path` IS NULL
    OR `image_path` = ''
    OR `image_path` IN ('/uploads/assets/cnc_lathe.jpg',
                        '/uploads/assets/forklift.jpg',
                        '/uploads/assets/water_pump.jpg')
  );

COMMIT;