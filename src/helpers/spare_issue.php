<?php
/**
 * spare_issue.php — helpers for WO spare-part issue quantities.
 *
 * setRepairSparePartQty(): transactionally update a repair_spare_parts line's
 * quantity, sync the linked spare_issue_request item + request totals, and
 * roll up repair.cost_parts. Returns a result array; the caller emits HTTP.
 */
if (!function_exists('setRepairSparePartQty')) {
    function setRepairSparePartQty(PDO $pdo, int $id, float $qty, int $woId = 0): array {
        if ($id <= 0 || $qty <= 0) {
            return ['ok' => false, 'http' => 400, 'error' => 'Missing id or qty',
                    'request_id' => null, 'total_qty' => null, 'total_value' => null];
        }

        $pdo->beginTransaction();
        try {
            $row = $pdo->prepare("SELECT id, repair_id, spare_part_id FROM repair_spare_parts WHERE id = ? FOR UPDATE");
            $row->execute([$id]);
            $part = $row->fetch(PDO::FETCH_ASSOC);
            if (!$part) {
                $pdo->rollBack();
                return ['ok' => false, 'http' => 404, 'error' => 'ไม่พบรายการอะไหล่',
                        'request_id' => null, 'total_qty' => null, 'total_value' => null];
            }
            $repairId = (int)$part['repair_id'];
            if ($woId > 0 && $woId !== $repairId) {
                $pdo->rollBack();
                return ['ok' => false, 'http' => 404, 'error' => 'ไม่พบรายการอะไหล่ในใบสั่งซ่อมนี้',
                        'request_id' => null, 'total_qty' => null, 'total_value' => null];
            }
            $woId = $repairId;

            $items = $pdo->prepare("
                SELECT siri.id, siri.request_id, siri.issued_qty, siri.returned_qty, sir.status
                FROM spare_issue_request_items siri
                JOIN spare_issue_requests sir ON sir.id = siri.request_id
                WHERE sir.work_order_id = ? AND siri.spare_part_id = ?
                ORDER BY siri.id DESC
                FOR UPDATE
            ");
            $items->execute([$woId, (int)$part['spare_part_id']]);
            $requestItems = $items->fetchAll(PDO::FETCH_ASSOC);

            $activeItem = null;
            $issued = false;
            foreach ($requestItems as $ri) {
                if ((float)$ri['issued_qty'] > 0 || (float)$ri['returned_qty'] > 0
                    || in_array((string)$ri['status'], ['Issued', 'Returned', 'partial'], true)) {
                    $issued = true;
                    break;
                }
                if ($activeItem === null && in_array((string)$ri['status'], ['pending', 'Requested', 'Approved', 'Waiting Issue'], true)) {
                    $activeItem = $ri;
                }
            }
            if ($issued) {
                $pdo->rollBack();
                return ['ok' => false, 'http' => 409, 'error' => 'จ่ายอะไหล่แล้ว ไม่สามารถแก้ไขจำนวนได้',
                        'request_id' => null, 'total_qty' => null, 'total_value' => null];
            }
            if ($requestItems && !$activeItem) {
                $pdo->rollBack();
                return ['ok' => false, 'http' => 409, 'error' => 'ไม่พบรายการใบเบิกที่แก้ไขได้สำหรับอะไหล่นี้',
                        'request_id' => null, 'total_qty' => null, 'total_value' => null];
            }

            $pdo->prepare("UPDATE repair_spare_parts SET quantity_used = ? WHERE id = ? AND repair_id = ?")
                ->execute([$qty, $id, $woId]);

            $totalQty = null;
            $totalValue = null;
            if ($activeItem) {
                $pdo->prepare("UPDATE spare_issue_request_items SET qty = ? WHERE id = ? AND request_id = ?")
                    ->execute([$qty, (int)$activeItem['id'], (int)$activeItem['request_id']]);

                $total = $pdo->prepare("SELECT COALESCE(SUM(qty), 0), COALESCE(SUM(qty * unit_price), 0) FROM spare_issue_request_items WHERE request_id = ?");
                $total->execute([(int)$activeItem['request_id']]);
                $tt = $total->fetch(PDO::FETCH_NUM);
                $totalQty = (float)$tt[0];
                $totalValue = (float)$tt[1];
                $pdo->prepare("UPDATE spare_issue_requests SET total_qty = ?, total_value = ? WHERE id = ?")
                    ->execute([$totalQty, $totalValue, (int)$activeItem['request_id']]);
            }

            $pdo->prepare("UPDATE repair SET cost_parts = (SELECT COALESCE(SUM(quantity_used * unit_price), 0) FROM repair_spare_parts WHERE repair_id = ?) WHERE id = ?")
                ->execute([$woId, $woId]);

            $pdo->commit();
            return ['ok' => true, 'http' => 200, 'error' => null,
                    'request_id' => $activeItem ? (int)$activeItem['request_id'] : null,
                    'total_qty' => $totalQty, 'total_value' => $totalValue];
        } catch (Exception $e) {
            if ($pdo->inTransaction()) $pdo->rollBack();
            return ['ok' => false, 'http' => 500, 'error' => 'อัปเดตจำนวนไม่สำเร็จ กรุณาลองใหม่',
                    'request_id' => null, 'total_qty' => null, 'total_value' => null];
        }
    }
}

if (!function_exists('removeRepairSparePart')) {
    /**
     * Remove a repair_spare_parts line (only when not yet issued), enforcing
     * ownership (canIssue / technician_id / assignee), cleaning up linked
     * pending request items/requests and rolling up repair.cost_parts.
     *
     * @param bool|null $isAssignee  pass explicit bool to override isRepairAssignee()
     */
    function removeRepairSparePart(PDO $pdo, int $id, int $userId = 0, bool $canIssue = false, ?bool $isAssignee = null): array {
        if ($id <= 0) {
            return ['ok' => false, 'http' => 400, 'error' => 'Missing id'];
        }

        $row = $pdo->prepare("SELECT rsp.repair_id, rsp.spare_part_id FROM repair_spare_parts rsp WHERE rsp.id = ?");
        $row->execute([$id]);
        $rs = $row->fetch(PDO::FETCH_ASSOC);
        if (!$rs) {
            return ['ok' => false, 'http' => 404, 'error' => 'Not found'];
        }
        $repairId = (int)$rs['repair_id'];
        $sparePartId = (int)$rs['spare_part_id'];

        // blocked if any issued qty OR request in issued/returned/partial state (matches GET can_remove)
        $issuedStmt = $pdo->prepare("SELECT COUNT(*) FROM spare_issue_request_items siri JOIN spare_issue_requests sir ON sir.id = siri.request_id WHERE siri.spare_part_id = ? AND sir.work_order_id = ? AND (IFNULL(siri.issued_qty,0) > 0 OR sir.status IN ('Issued','Returned','partial'))");
        $issuedStmt->execute([$sparePartId, $repairId]);
        if ((int)$issuedStmt->fetchColumn() > 0) {
            return ['ok' => false, 'http' => 400, 'error' => 'จ่ายของแล้วไม่สามารถลบรายการได้'];
        }

        // ownership: canIssue OR at least one UNISSUED request item for this part
        // is owned by the current user (technician_id match) / assignee.
        // (Previously LIMIT 1 on the latest request could attribute ownership to
        // the wrong technician when multiple requests existed.)
        $ownedByUser = false;
        if ($userId > 0 && !$canIssue) {
            $ownStmt = $pdo->prepare("SELECT COUNT(*) FROM spare_issue_request_items siri JOIN spare_issue_requests sir ON sir.id = siri.request_id WHERE sir.work_order_id = ? AND siri.spare_part_id = ? AND sir.technician_id = ?");
            $ownStmt->execute([$repairId, $sparePartId, $userId]);
            $ownedByUser = (int)$ownStmt->fetchColumn() > 0;
        }
        $assignee = $isAssignee !== null ? $isAssignee : (function_exists('isRepairAssignee') ? isRepairAssignee($pdo, $repairId) : false);
        $owned = $canIssue || $ownedByUser || $assignee;
        if (!$owned) {
            return ['ok' => false, 'http' => 403, 'error' => 'ไม่มีสิทธิ์ลบรายการนี้'];
        }

        $pdo->beginTransaction();
        try {
            $pdo->prepare("DELETE FROM repair_spare_parts WHERE id = ?")->execute([$id]);
            $sql = "SELECT id FROM spare_issue_requests WHERE work_order_id = ? AND status IN ('pending','Requested','Approved','Waiting Issue')";
            $params = [$repairId];
            if (!$canIssue) { $sql .= " AND technician_id = ?"; $params[] = $userId; }
            $reqIds = $pdo->prepare($sql);
            $reqIds->execute($params);
            foreach ($reqIds->fetchAll(PDO::FETCH_COLUMN) as $rid) {
                $pdo->prepare("DELETE FROM spare_issue_request_items WHERE request_id = ? AND spare_part_id = ? AND IFNULL(issued_qty,0) = 0")
                    ->execute([(int)$rid, $sparePartId]);
                $total = $pdo->prepare("SELECT SUM(qty), SUM(qty*unit_price), COUNT(*) FROM spare_issue_request_items WHERE request_id = ?");
                $total->execute([(int)$rid]);
                $tt = $total->fetch(PDO::FETCH_NUM);
                if ((int)$tt[2] === 0) {
                    $pdo->prepare("DELETE FROM spare_issue_requests WHERE id = ?")->execute([(int)$rid]);
                } else {
                    $pdo->prepare("UPDATE spare_issue_requests SET total_qty = ?, total_value = ? WHERE id = ?")
                        ->execute([(float)$tt[0], (float)$tt[1], (int)$rid]);
                }
            }
            $pdo->prepare("UPDATE repair SET cost_parts = (SELECT COALESCE(SUM(quantity_used * unit_price), 0) FROM repair_spare_parts WHERE repair_id = ?) WHERE id = ?")
                ->execute([$repairId, $repairId]);
            $pdo->commit();
            return ['ok' => true, 'http' => 200, 'error' => null];
        } catch (Exception $e) {
            if ($pdo->inTransaction()) $pdo->rollBack();
            return ['ok' => false, 'http' => 500, 'error' => 'ลบรายการไม่สำเร็จ กรุณาลองใหม่'];
        }
    }
}
?>