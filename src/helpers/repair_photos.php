<?php
/**
 * repair_photos.php — รูปปัญหา/หลักฐานของใบงานซ่อมแบบ batch (เลี่ยง N+1)
 *
 * แหล่งรูปของ "รูปปัญหา" ต่อใบงาน เรียงตามความน่าเชื่อถือ:
 *   1) repair_attachments หมวด failure_image (รูปที่ผู้แจ้ง/ช่างอัปโหลดจริง)
 *   2) repair.before_image_path (ฟิลด์เดิม เช่นรูปจากผู้แจ้ง/รูปเครื่องจักร)
 *   3) repair_attachments รูปภาพอื่น (other) ที่ผูกกับใบงาน
 *
 * ใช้โดย RepairService::list เพื่อให้ตารางรายการ (เช่น /repair/assign) โชว์รูปได้
 * โดยไม่ต้องยิง API ต่อแถว
 */

/**
 * แปลง path ที่เก็บใน DB → URL ที่ใช้กับ <img> ได้
 * - รองรับหลายรูปคั่นด้วย "|" (ใช้รูปแรก)
 * - รองรับ data:/http(s):/blob: ตรง ๆ
 */
function repair_photo_url(?string $path): ?string
{
    $raw = trim((string)$path);
    if ($raw === '') return null;
    $first = trim(explode('|', $raw)[0]);
    if ($first === '') return null;
    if (preg_match('#^(https?:|data:|blob:)#i', $first)) return $first;
    return $first[0] === '/' ? $first : '/' . $first;
}

/**
 * เติม photo_url / photo_count ให้แถว repair (ผ่าน reference) ด้วย query เดียว
 *
 * @param array<int,array<string,mixed>> $rows แถวจาก repair (ต้องมี id, before_image_path)
 */
function attachRepairPhotos(array &$rows): void
{
    if (empty($rows)) return;

    $ids = array_values(array_unique(array_map('intval', array_column($rows, 'id'))));
    if (!$ids) return;

    /** @var array<int,string> $primary */
    $primary = [];
    /** @var array<int,int> $count */
    $count = [];

    try {
        $pdo = getDb();
        $in = implode(',', $ids);
        // เรียงให้ failure_image มาก่อน แล้วค่อย other/after_image — ตัวแรกของแต่ละใบงานคือรูปหลัก
        $sql = "SELECT repair_id, file_path, category, file_type
                  FROM repair_attachments
                 WHERE repair_id IN ($in)
                   AND file_type LIKE 'image/%'
                 ORDER BY repair_id ASC,
                          FIELD(category, 'failure_image', 'other', 'after_image', 'document', 'video') ASC,
                          id ASC";
        foreach ($pdo->query($sql)->fetchAll(PDO::FETCH_ASSOC) as $att) {
            $rid = (int)$att['repair_id'];
            $count[$rid] = ($count[$rid] ?? 0) + 1;
            if (!isset($primary[$rid])) {
                $url = repair_photo_url($att['file_path']);
                if ($url) $primary[$rid] = $url;
            }
        }
    } catch (Exception $e) {
        // ตารางยังไม่มี/สิทธิ์ไม่พอ → ใช้ฟิลด์เดิมแทน ไม่ให้รายการทั้งหน้าพัง
        error_log('[repair_photos] attachment lookup failed: ' . $e->getMessage());
    }

    foreach ($rows as &$row) {
        $rid = (int)($row['id'] ?? 0);
        $url = $primary[$rid] ?? null;
        if (!$url) {
            $legacy = repair_photo_url($row['before_image_path'] ?? null);
            if ($legacy) {
                $url = $legacy;
                if (($count[$rid] ?? 0) === 0) $count[$rid] = 1;
            }
        }
        $row['photo_url'] = $url;
        $row['photo_count'] = (int)($count[$rid] ?? 0);
    }
    unset($row);
}
