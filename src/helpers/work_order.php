<?php
/**
 * src/helpers/work_order.php - สร้างเลขใบงานมาตรฐานเดียวทั้งระบบ
 * Format: EN-{YYMM}-{NNN}  เช่น EN-2608-001
 *
 * ใช้ใน: public/api/v1/repair.php, public/pages/repair/request.php, public/pages/repair/create.php
 */

if (!function_exists('generateWorkOrderNo')) {
    function generateWorkOrderNo(PDO $pdo): string {
        $yymm = date('ym'); // e.g. 2608
        $prefix = "EN-" . $yymm . "-";

        // ใช้ค่าสูงสุดเชิงตัวเลขของ suffix (ไม่ใช่ sort แบบ string ซึ่งจะพังเมื่อ seq เกิน 999)
        $stmt = $pdo->prepare("SELECT MAX(CAST(SUBSTRING_INDEX(work_order_no, '-', -1) AS UNSIGNED)) FROM repair WHERE work_order_no LIKE ?");
        $stmt->execute([$prefix . '%']);
        $nextSeq = (int)$stmt->fetchColumn() + 1;

        return $prefix . str_pad((string)$nextSeq, 3, '0', STR_PAD_LEFT);
    }
}

/**
 * บันทึกอะไหล่ที่ใช้ซ่อม (ใบเบิกจากใบซ่อม) ลง repair_spare_parts + ตัดสต็อก
 *
 * - replace=true: ลบรายการเดิมของใบซ่อมก่อน แล้ว insert ใหม่ (ใช้ตอนแก้ใบ)
 * - ตัด stock_qty ใน spare_parts อัตโนมัติเมื่อ setting spare_deduct_stock = 1
 * - ราคาต่อหน่วย: ใช้ unit_price ที่ส่งมา ถ้าไม่มีใช้ราคาปัจจุบันใน spare_parts
 *
 * @param PDO    $pdo
 * @param int    $repairId
 * @param array  $items    รายการ [['spare_part_id'=>N,'quantity_used'=>N,'unit_price'?=>N], ...]
 * @param bool   $replace  true = แทนที่ทั้งชุด (ลบเดิมก่อน)
 * @return array ['rows'=>int, 'cost_parts'=>float]
 */
if (!function_exists('saveRepairSpareParts')) {
    function saveRepairSpareParts(PDO $pdo, int $repairId, array $items, bool $replace = false): array {
        require_once __DIR__ . '/spare_stock.php';
        $deduct = getSettingValue('spare_deduct_stock', '1') === '1';
        $upsert = $pdo->prepare('
            INSERT INTO repair_spare_parts (repair_id, spare_part_id, quantity_used, unit_price)
            VALUES (?, ?, ?, ?) AS new
            ON DUPLICATE KEY UPDATE
                quantity_used = repair_spare_parts.quantity_used + new.quantity_used,
                unit_price = new.unit_price
        ');
        $rows = 0;
        $errors = [];

        $pdo->beginTransaction();
        try {
            // replace=true: คืนสต็อกของรายการเดิมก่อนลบ (reverse) แล้วลบรายการ
            if ($replace) {
                $oldStmt = $pdo->prepare('SELECT spare_part_id, quantity_used FROM repair_spare_parts WHERE repair_id = ?');
                $oldStmt->execute([$repairId]);
                $oldItems = $oldStmt->fetchAll(PDO::FETCH_ASSOC);
                if ($deduct) {
                    foreach ($oldItems as $oi) {
                        $spId = (int)$oi['spare_part_id'];
                        $oqty = (float)$oi['quantity_used'];
                        if ($spId <= 0 || $oqty <= 0) continue;
                        $r = spare_stock_restore($pdo, $spId, $oqty, 'wo_usage', 'repair', (string)$repairId, (int)($_SESSION['user_id'] ?? 0) ?: null);
                        if (!$r['ok']) { $errors[] = $r['error']; }
                    }
                }
                $pdo->prepare('DELETE FROM repair_spare_parts WHERE repair_id = ?')->execute([$repairId]);
            }

            // insert ใหม่ + หักสต็อก
            foreach ($items as $it) {
                $spId = (int)($it['spare_part_id'] ?? 0);
                $qty = max(0, (float)($it['quantity_used'] ?? 0));
                if (!$spId || $qty <= 0) continue;
                $priceStmt = $pdo->prepare('SELECT unit_price FROM spare_parts WHERE id = ?');
                $priceStmt->execute([$spId]);
                $sp = $priceStmt->fetch(PDO::FETCH_ASSOC);
                if (!$sp) continue;
                $price = max(0, (float)($it['unit_price'] ?? $sp['unit_price'] ?? 0));
                $upsert->execute([$repairId, $spId, $qty, $price]);
                $rows++;
                if ($deduct) {
                    $r = spare_stock_deduct($pdo, $spId, $qty, 'wo_usage', 'repair', (string)$repairId, (int)($_SESSION['user_id'] ?? 0) ?: null);
                    if (!$r['ok']) { $errors[] = $r['error']; }
                }
            }
            if ($errors) {
                $pdo->rollBack();
                return ['rows' => 0, 'cost_parts' => 0.0, 'error' => implode('; ', $errors)];
            }

            $costStmt = $pdo->prepare('SELECT COALESCE(SUM(quantity_used * unit_price), 0) FROM repair_spare_parts WHERE repair_id = ?');
            $costStmt->execute([$repairId]);
            $costParts = round((float)$costStmt->fetchColumn(), 2);
            $pdo->commit();
        } catch (Throwable $e) {
            try { $pdo->rollBack(); } catch (Throwable $e2) {}
            throw $e;
        }
        return ['rows' => $rows, 'cost_parts' => round($costParts, 2)];
    }
}
