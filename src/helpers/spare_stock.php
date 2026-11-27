<?php
/**
 * src/helpers/spare_stock.php — การเคลื่อนไหวสต็อกอะไหล่แบบเดียว (single source of truth)
 *
 * ฟังก์ชันทั้งหมดใช้ transaction ของ caller (หรือเปิดเองถ้าไม่มี) และ:
 *   - ตรวจ stock >= qty ก่อนหัก (ไม่ให้ติดลบ)
 *   - UPDATE spare_parts SET stock_qty = stock_qty +/- qty WHERE stock_qty >= qty (optimistic)
 *   - เขียน spare_part_transactions (ledger) ทุกทาง
 *   - คืน ['ok'=>bool, 'error'=>string|null, 'qty_before'=>float, 'qty_after'=>float]
 *
 * ชนิด movement (balance_source): wo_usage, issue, return, pm_usage, adjustment
 */

if (!function_exists('spare_stock_deduct')) {
    /**
     * หักสต็อก (withdrawal) — คืน false ถ้าไม่พอ
     */
    function spare_stock_deduct(PDO $pdo, int $sparePartId, float $qty, string $balanceSource, string $referenceType, ?string $referenceNo = null, ?int $createdBy = null, ?int $warehouseId = null, ?string $clientActionId = null): array {
        if ($qty <= 0) return ['ok' => true, 'error' => null, 'qty_before' => 0.0, 'qty_after' => 0.0];
        $ownTx = !$pdo->inTransaction();
        if ($ownTx) $pdo->beginTransaction();
        try {
            $st = $pdo->prepare('SELECT stock_qty, unit_price FROM spare_parts WHERE id = ? FOR UPDATE');
            $st->execute([$sparePartId]);
            $row = $st->fetch(PDO::FETCH_ASSOC);
            if (!$row) {
                if ($ownTx) $pdo->rollBack();
                return ['ok' => false, 'error' => 'ไม่พบอะไหล่ id=' . $sparePartId, 'qty_before' => 0.0, 'qty_after' => 0.0];
            }
            $before = (float)$row['stock_qty'];
            if ($before + 1e-9 < $qty) {
                if ($ownTx) $pdo->rollBack();
                return ['ok' => false, 'error' => "สต็อกไม่พอ (คงเหลือ {$before}, ต้องการ {$qty})", 'qty_before' => $before, 'qty_after' => $before];
            }
            $after = round($before - $qty, 3);
            $upd = $pdo->prepare('UPDATE spare_parts SET stock_qty = ?, last_movement_at = NOW(), updated_at = NOW() WHERE id = ? AND stock_qty >= ?');
            $upd->execute([$after, $sparePartId, $qty]);
            if ($upd->rowCount() === 0) {
                if ($ownTx) $pdo->rollBack();
                return ['ok' => false, 'error' => "หักสต็อกไม่สำเร็จ (row lock / ค่าเปลี่ยน)", 'qty_before' => $before, 'qty_after' => $before];
            }
            $ins = $pdo->prepare("INSERT INTO spare_part_transactions
                (spare_part_id, type, quantity, unit_price, reference_type, reference_no, created_by, qty_before, qty_after, warehouse_id, balance_source, client_action_id)
                VALUES (?, 'withdrawal', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)");
            $ins->execute([
                $sparePartId, $qty, $row['unit_price'], $referenceType, $referenceNo, $createdBy,
                $before, $after, $warehouseId, $balanceSource, $clientActionId,
            ]);
            if ($ownTx) $pdo->commit();
            return ['ok' => true, 'error' => null, 'qty_before' => $before, 'qty_after' => $after];
        } catch (Throwable $e) {
            try { if ($ownTx) $pdo->rollBack(); } catch (Throwable $e2) {}
            return ['ok' => false, 'error' => 'DB error: ' . $e->getMessage(), 'qty_before' => 0.0, 'qty_after' => 0.0];
        }
    }
}

if (!function_exists('spare_stock_restore')) {
    /**
     * คืนสต็อก (return) — เพิ่มกลับ
     */
    function spare_stock_restore(PDO $pdo, int $sparePartId, float $qty, string $balanceSource, string $referenceType, ?string $referenceNo = null, ?int $createdBy = null, ?int $warehouseId = null, ?string $clientActionId = null): array {
        if ($qty <= 0) return ['ok' => true, 'error' => null, 'qty_before' => 0.0, 'qty_after' => 0.0];
        $ownTx = !$pdo->inTransaction();
        if ($ownTx) $pdo->beginTransaction();
        try {
            $st = $pdo->prepare('SELECT stock_qty, unit_price FROM spare_parts WHERE id = ? FOR UPDATE');
            $st->execute([$sparePartId]);
            $row = $st->fetch(PDO::FETCH_ASSOC);
            if (!$row) {
                if ($ownTx) $pdo->rollBack();
                return ['ok' => false, 'error' => 'ไม่พบอะไหล่ id=' . $sparePartId, 'qty_before' => 0.0, 'qty_after' => 0.0];
            }
            $before = (float)$row['stock_qty'];
            $after = round($before + $qty, 3);
            $pdo->prepare('UPDATE spare_parts SET stock_qty = ?, last_movement_at = NOW(), updated_at = NOW() WHERE id = ?')
                ->execute([$after, $sparePartId]);
            $ins = $pdo->prepare("INSERT INTO spare_part_transactions
                (spare_part_id, type, quantity, unit_price, reference_type, reference_no, created_by, qty_before, qty_after, warehouse_id, balance_source, client_action_id)
                VALUES (?, 'return', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)");
            $ins->execute([
                $sparePartId, $qty, $row['unit_price'], $referenceType, $referenceNo, $createdBy,
                $before, $after, $warehouseId, $balanceSource, $clientActionId,
            ]);
            if ($ownTx) $pdo->commit();
            return ['ok' => true, 'error' => null, 'qty_before' => $before, 'qty_after' => $after];
        } catch (Throwable $e) {
            try { if ($ownTx) $pdo->rollBack(); } catch (Throwable $e2) {}
            return ['ok' => false, 'error' => 'DB error: ' . $e->getMessage(), 'qty_before' => 0.0, 'qty_after' => 0.0];
        }
    }
}
