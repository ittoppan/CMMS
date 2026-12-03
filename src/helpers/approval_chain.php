<?php
/**
 * approval_chain.php — one seam for the sequential approval chains.
 *
 * Work permits, engineering changes and controlled-document revisions each keep their own
 * approval table and their own parent-state machine, but all three answer the same
 * questions about a chain: which step is waiting, may this step be decided yet, is the
 * whole chain approved, and who is allowed to sign it. Those answers were copied three
 * times and had already drifted (only the ECR copy refused self-approval).
 *
 * The chain's rows and the parent's status stay with each module: what lives here is the
 * ordering rule, so a step cannot be decided before its predecessors and a chain is only
 * "approved" when every row is.
 *
 * check() is the gate those modules run before recording a decision. Each module lists the
 * checks in its own precedence and maps a reason back to its own response, so the rules
 * live once while every module keeps the error shape its API callers already depend on.
 */

class ApprovalChain {
    /** Identifiers come from the calling module, never from input; strip to [a-z_] anyway. */
    private static function col(string $v): string {
        $v = preg_replace('/[^a-z_]/i', '', $v);
        if ($v === '') {
            throw new DomainException('ต้องระบุชื่อตาราง/คอลัมน์ของสายอนุมัติ');
        }
        return $v;
    }

    /** Does this parent already own a chain? Guards the "create once" path. */
    public static function hasRows(PDO $pdo, string $table, string $fk, int $parentId): bool {
        $t = self::col($table); $f = self::col($fk);
        $st = $pdo->prepare("SELECT COUNT(*) FROM `$t` WHERE `$f` = ?");
        $st->execute([$parentId]);
        return (int)$st->fetchColumn() > 0;
    }

    /** Is a step with this key already in the chain? Used when a chain grows later. */
    public static function hasStepKey(PDO $pdo, string $table, string $fk, int $parentId, string $stepKey): bool {
        $t = self::col($table); $f = self::col($fk);
        $st = $pdo->prepare("SELECT COUNT(*) FROM `$t` WHERE `$f` = ? AND `step_key` = ?");
        $st->execute([$parentId, $stepKey]);
        return (int)$st->fetchColumn() > 0;
    }

    /** One past the highest step already present. */
    public static function nextStepNumber(PDO $pdo, string $table, string $fk, int $parentId): int {
        $t = self::col($table); $f = self::col($fk);
        $st = $pdo->prepare("SELECT COALESCE(MAX(`step`), 0) + 1 FROM `$t` WHERE `$f` = ?");
        $st->execute([$parentId]);
        return (int)$st->fetchColumn();
    }

    /** The row for a specific step, or null when the chain has no such step. */
    public static function rowAtStep(PDO $pdo, string $table, string $fk, int $parentId, int $step): ?array {
        $t = self::col($table); $f = self::col($fk);
        $st = $pdo->prepare("SELECT * FROM `$t` WHERE `$f` = ? AND `step` = ?");
        $st->execute([$parentId, $step]);
        $row = $st->fetch(PDO::FETCH_ASSOC);
        return $row ?: null;
    }

    /** Steps below this one that are not approved yet — the ordering rule. */
    public static function priorPending(PDO $pdo, string $table, string $fk, int $parentId, int $step): int {
        $t = self::col($table); $f = self::col($fk);
        $st = $pdo->prepare("SELECT COUNT(*) FROM `$t` WHERE `$f` = ? AND `step` < ? AND `decision` <> 'approved'");
        $st->execute([$parentId, $step]);
        return (int)$st->fetchColumn();
    }

    /** True only when the chain has rows and every one of them is approved. */
    public static function allApproved(PDO $pdo, string $table, string $fk, int $parentId): bool {
        $t = self::col($table); $f = self::col($fk);
        $st = $pdo->prepare("SELECT COUNT(*) AS total, SUM(`decision` = 'approved') AS ok FROM `$t` WHERE `$f` = ?");
        $st->execute([$parentId]);
        $row = $st->fetch(PDO::FETCH_ASSOC) ?: [];
        $total = (int)($row['total'] ?? 0);
        return $total > 0 && $total === (int)($row['ok'] ?? 0);
    }

    /**
     * Separation of duties: whoever raised the parent may not also sign it. A missing
     * requester (0 / null) never conflicts, matching the modules that store nothing.
     */
    public static function selfApproval(int $actorId, int $requesterId): bool
    {
        return $requesterId > 0 && $actorId === $requesterId;
    }

    /** The first step still pending, in step order. */
    public static function currentStep(PDO $pdo, string $table, string $fk, int $parentId): ?array {
        $t = self::col($table); $f = self::col($fk);
        $st = $pdo->prepare("SELECT * FROM `$t` WHERE `$f` = ? AND `decision` = 'pending' ORDER BY `step` ASC LIMIT 1");
        $st->execute([$parentId]);
        $row = $st->fetch(PDO::FETCH_ASSOC);
        return $row ?: null;
    }

    /**
     * Run the checks a module applies before it may record a decision, in that module's
     * own order, and report the first one that refuses.
     *
     * $order is precedence, not policy: it decides which fault a doubly-invalid request
     * reports, and that is part of each module's API contract. Permits and documents ask
     * ['row','pending','permission','order']; engineering changes ask
     * ['row','pending','order','permission','sod'].
     *
     *   row        the chain has this step            -> step_not_found
     *   pending    the step is still undecided        -> already_decided
     *   permission $canApprove($row) allows the actor -> forbidden_step
     *   order      no earlier step is waiting         -> prior_pending
     *   sod        the actor is not the requester     -> requester_conflict
     *
     * @param string[] $order
     * @param callable|null $canApprove fn(array $row): bool
     * @return array{reason: ?string, row: ?array<string,mixed>}
     */
    public static function check(
        PDO $pdo,
        string $table,
        string $fk,
        int $parentId,
        int $step,
        array $order,
        ?callable $canApprove = null,
        ?int $actorId = null,
        ?int $requesterId = null
    ): array {
        $row = null;
        $loaded = false;
        foreach ($order as $name) {
            if (!$loaded) {
                $row = self::rowAtStep($pdo, $table, $fk, $parentId, $step);
                $loaded = true;
            }
            // only the ordering rule can answer without a row
            if ($row === null && $name !== 'order') {
                return ['reason' => 'step_not_found', 'row' => null];
            }
            if ($name === 'row') {
                continue;
            }
            if ($name === 'pending') {
                if ((string)($row['decision'] ?? '') !== 'pending') {
                    return ['reason' => 'already_decided', 'row' => $row];
                }
                continue;
            }
            if ($name === 'permission') {
                if ($canApprove === null) {
                    throw new DomainException('ต้องระบุ canApprove เมื่อจะตรวจสิทธิ์ขั้นอนุมัติ');
                }
                if (!(bool)$canApprove($row)) {
                    return ['reason' => 'forbidden_step', 'row' => $row];
                }
                continue;
            }
            if ($name === 'order') {
                if (self::priorPending($pdo, $table, $fk, $parentId, $step) > 0) {
                    return ['reason' => 'prior_pending', 'row' => $row];
                }
                continue;
            }
            if ($name === 'sod') {
                if (self::selfApproval((int)$actorId, (int)$requesterId)) {
                    return ['reason' => 'requester_conflict', 'row' => $row];
                }
                continue;
            }
            throw new DomainException('ไม่รู้จักการตรวจสอบขั้นอนุมัติ: ' . $name);
        }
        return ['reason' => null, 'row' => $row];
    }

    /**
     * Record one decision. $withDecidedBy covers the tables that carry both the approver
     * and the user who actually clicked (permit_approvals has only the approver).
     */
    public static function decided(PDO $pdo, string $table, int $rowId, string $decision, ?string $comment, int $userId, bool $withDecidedBy = true): void {
        $t = self::col($table);
        $sets = "`decision` = ?, `comment` = ?, `approver_user_id` = ?";
        if ($withDecidedBy) {
            $sets .= ", `decided_by` = ?";
        }
        $sets .= ", `decided_at` = NOW()";
        $args = [$decision, $comment, $userId];
        if ($withDecidedBy) {
            $args[] = $userId;
        }
        $args[] = $rowId;
        $pdo->prepare("UPDATE `$t` SET $sets WHERE `id` = ?")->execute($args);
    }

    /** Send every later step back to pending after a revision request. */
    public static function resetPendingAfter(PDO $pdo, string $table, string $fk, int $parentId, int $step): void {
        $t = self::col($table); $f = self::col($fk);
        $pdo->prepare("UPDATE `$t` SET `decision` = ?, `decided_at` = NULL WHERE `$f` = ? AND `step` > ?")
            ->execute(['pending', $parentId, $step]);
    }

    /**
     * Role gate for one step. Admin bypasses both the role list and the permission check,
     * which is the behaviour every module already had; $permCheck is where a module adds
     * its own permission rule.
     */
    public static function stepGranted(int $roleId, array $allowedRoles, ?callable $permCheck = null): bool {
        if ($roleId === 1) {
            return true;
        }
        if (!in_array($roleId, $allowedRoles, true)) {
            return false;
        }
        return $permCheck ? (bool)$permCheck() : true;
    }
}
