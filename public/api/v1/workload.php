<?php
require_once __DIR__ . '/../../../src/config/db.php';
require_once __DIR__ . '/../../../src/auth.php';
require_once __DIR__ . '/../../../src/helpers/assignees.php';
header('Content-Type: application/json; charset=utf-8');
session_start();

try {
    $pdo = getDb();
    requireLogin($pdo); // ต้อง login ก่อนดูภาระงาน

    // สถานะที่ถือว่า "ยังไม่ปิดงาน"
    $openCond = "r.status NOT IN ('completed','closed','resolved','cancelled')";
    $waitingPartsCond = "r.status IN ('waiting_parts','pending_parts')";

    // กำหนดส่งจริง: ใช้ตัวเดียวกับ KPI/SLA (sla_due_at ก่อน → estimated_completion_date)
    // เดิมนับเฉพาะ estimated_completion_date ทำให้ตัวเลข "เกินกำหนด" ในหน้านี้ไม่ตรงกับ /repair และแดชบอร์ด
    $dueExpr = 'COALESCE(r.sla_due_at, r.estimated_completion_date)';
    $dueExprNoAlias = 'COALESCE(sla_due_at, estimated_completion_date)';

    $techs = $pdo->query("
        SELECT u.id AS user_id, u.full_name, u.avatar_path, u.avatar AS avatar_legacy,
               COUNT(DISTINCT CASE WHEN {$openCond} THEN r.id END)                                       AS open_count,
               COUNT(DISTINCT CASE WHEN {$openCond} AND {$waitingPartsCond} THEN r.id END)                 AS waiting_parts_count,
               COUNT(DISTINCT CASE WHEN {$openCond} AND {$dueExpr} IS NOT NULL
                         AND {$dueExpr} < NOW() THEN r.id END)                                           AS overdue_count,
               COUNT(DISTINCT CASE WHEN r.status IN ('In Progress','in_progress','open') THEN r.id END)  AS active_count,
               COUNT(DISTINCT CASE WHEN {$openCond} AND {$dueExpr} IS NOT NULL
                         AND {$dueExpr} BETWEEN NOW() AND DATE_ADD(NOW(), INTERVAL 7 DAY)
                         THEN r.id END)                                                                  AS due_7d_count,
               COUNT(DISTINCT CASE WHEN r.status IN ('completed','closed','resolved')
                         AND r.updated_at >= DATE_SUB(NOW(), INTERVAL 7 DAY) THEN r.id END)              AS done_7d_count,
               COUNT(DISTINCT CASE WHEN {$openCond} AND r.priority IN ('high','critical') THEN r.id END) AS urgent_count
        FROM users u
        LEFT JOIN (
            SELECT ref_id AS rid, user_id FROM work_assignees WHERE ref_type = 'repair'
            UNION
            SELECT id AS rid, assigned_to AS user_id FROM repair WHERE assigned_to IS NOT NULL AND assigned_to > 0
        ) wa ON wa.user_id = u.id
        LEFT JOIN repair r ON r.id = wa.rid
        WHERE u.is_active = 1
        GROUP BY u.id, u.full_name, u.avatar_path, u.avatar
        HAVING open_count > 0 OR done_7d_count > 0
        ORDER BY open_count DESC, overdue_count DESC
    ")->fetchAll(PDO::FETCH_ASSOC);

    foreach ($techs as &$t) {
        foreach (['open_count','waiting_parts_count','overdue_count','active_count','due_7d_count','done_7d_count','urgent_count'] as $k) {
            $t[$k] = (int)$t[$k];
        }
    }
    unset($t);

    // งานเปิดที่ยังไม่มีช่างรับผิดชอบ (assigned_to NULL และไม่มี work_assignees) →
    // รวมเป็นแถว "ยังไม่มอบหมายช่าง" เพื่อให้ตารางเห็นงานค้างที่ค้างอยู่ระหว่างรอการมอบหมาย
    $unassigned = $pdo->query("
        SELECT
               COUNT(DISTINCT r.id) AS open_count,
               COUNT(DISTINCT CASE WHEN {$openCond} AND {$waitingPartsCond} THEN r.id END)                 AS waiting_parts_count,
               COUNT(DISTINCT CASE WHEN {$dueExpr} IS NOT NULL
                         AND {$dueExpr} < NOW() THEN r.id END)                                           AS overdue_count,
               COUNT(DISTINCT CASE WHEN r.status IN ('In Progress','in_progress','open') THEN r.id END)  AS active_count,
               COUNT(DISTINCT CASE WHEN {$dueExpr} IS NOT NULL
                         AND {$dueExpr} BETWEEN NOW() AND DATE_ADD(NOW(), INTERVAL 7 DAY)
                         THEN r.id END)                                                                  AS due_7d_count,
               0                                                                                          AS done_7d_count,
               COUNT(DISTINCT CASE WHEN r.priority IN ('high','critical') THEN r.id END) AS urgent_count
        FROM repair r
        LEFT JOIN work_assignees wa ON wa.ref_type = 'repair' AND wa.ref_id = r.id
        WHERE r.status NOT IN ('completed','closed','resolved','cancelled')
          AND r.assigned_to IS NULL
          AND wa.user_id IS NULL
    ")->fetch(PDO::FETCH_ASSOC);

    if ((int)$unassigned['open_count'] > 0) {
        foreach (['open_count','waiting_parts_count','overdue_count','active_count','due_7d_count','done_7d_count','urgent_count'] as $k) {
            $unassigned[$k] = (int)$unassigned[$k];
        }
        $unassigned['user_id']   = 0;
        $unassigned['full_name'] = 'ยังไม่มอบหมายช่าง';
        array_unshift($techs, $unassigned);
    }

    // ทีม/crew: ใช้เงื่อนไขนับชุดเดียวกับรายช่าง แต่ COUNT(DISTINCT r.id)
    // เพื่อไม่ให้ใบงานเดียวถูกนับซ้ำเมื่อมีสมาชิกในทีมหลายคน
    $crews = [];
    $hasCrewTables = (bool)$pdo->query("SHOW TABLES LIKE 'wf_crews'")->fetchColumn()
        && (bool)$pdo->query("SHOW TABLES LIKE 'wf_crew_members'")->fetchColumn();
    if ($hasCrewTables) {
        $crewRows = $pdo->query("
            SELECT c.id, c.code, c.name_th, c.name_en,
                   COUNT(DISTINCT u.id) AS member_count,
                   COUNT(DISTINCT CASE WHEN {$openCond} THEN r.id END)                                      AS open_count,
                   COUNT(DISTINCT CASE WHEN {$openCond} AND {$waitingPartsCond} THEN r.id END)               AS waiting_parts_count,
                   COUNT(DISTINCT CASE WHEN {$openCond} AND {$dueExpr} IS NOT NULL
                             AND {$dueExpr} < NOW() THEN r.id END)                                          AS overdue_count
            FROM wf_crews c
            JOIN wf_crew_members m ON m.crew_id = c.id AND m.is_active = 1
            JOIN users u ON u.id = m.user_id AND u.is_active = 1
            LEFT JOIN (
                SELECT ref_id AS rid, user_id FROM work_assignees WHERE ref_type = 'repair'
                UNION
                SELECT id AS rid, assigned_to AS user_id FROM repair WHERE assigned_to IS NOT NULL AND assigned_to > 0
            ) wa ON wa.user_id = u.id
            LEFT JOIN repair r ON r.id = wa.rid
            WHERE c.is_active = 1
            GROUP BY c.id, c.code, c.name_th, c.name_en
            ORDER BY c.name_th, c.id
        ")->fetchAll(PDO::FETCH_ASSOC);

        $crewMembers = [];
        $memberRows = $pdo->query("
            SELECT m.crew_id, m.user_id
            FROM wf_crew_members m
            JOIN wf_crews c ON c.id = m.crew_id AND c.is_active = 1
            JOIN users u ON u.id = m.user_id AND u.is_active = 1
            WHERE m.is_active = 1
            ORDER BY m.crew_id, m.user_id
        ")->fetchAll(PDO::FETCH_ASSOC);
        foreach ($memberRows as $member) {
            $crewMembers[(int)$member['crew_id']][] = (int)$member['user_id'];
        }

        foreach ($crewRows as $crew) {
            $crewId = (int)$crew['id'];
            $crews[] = [
                'id'                  => $crewId,
                'code'                => $crew['code'],
                'name_th'             => $crew['name_th'],
                'name_en'             => $crew['name_en'],
                'member_count'        => (int)$crew['member_count'],
                'member_ids'          => $crewMembers[$crewId] ?? [],
                'open_count'          => (int)$crew['open_count'],
                'waiting_parts_count' => (int)$crew['waiting_parts_count'],
                'overdue_count'       => (int)$crew['overdue_count'],
            ];
        }
    }

    // สรุปภาพรวม (ต้องใช้ alias เดียวกับเงื่อนไข openCond)
    $openCondNoAlias = str_replace('r.status', 'status', $openCond);
    $waitingPartsCondNoAlias = str_replace('r.status', 'status', $waitingPartsCond);
    $techCount = count(array_filter($techs, fn($t) => (int)$t['user_id'] > 0));
    $summary = [
        'total_open'    => (int)$pdo->query("SELECT COUNT(*) FROM repair WHERE {$openCondNoAlias}")->fetchColumn(),
        'total_waiting_parts' => (int)$pdo->query("SELECT COUNT(*) FROM repair WHERE {$openCondNoAlias} AND {$waitingPartsCondNoAlias}")->fetchColumn(),
        'total_overdue' => (int)$pdo->query("SELECT COUNT(*) FROM repair WHERE {$openCondNoAlias} AND {$dueExprNoAlias} IS NOT NULL AND {$dueExprNoAlias} < NOW()")->fetchColumn(),
        'total_urgent'  => (int)$pdo->query("SELECT COUNT(*) FROM repair WHERE {$openCondNoAlias} AND priority IN ('high','critical')")->fetchColumn(),
        'unassigned'    => (int)$unassigned['open_count'],
        'technicians'   => $techCount,
        'done_7d'       => (int)$pdo->query("SELECT COUNT(*) FROM repair WHERE status IN ('completed','closed','resolved') AND updated_at >= DATE_SUB(NOW(), INTERVAL 7 DAY)")->fetchColumn(),
    ];

    echo json_encode([
        'status' => 'success',
        'code'   => 200,
        'data'   => $techs,
        'crews'  => $crews,
        'summary' => $summary,
    ], JSON_UNESCAPED_UNICODE);
} catch (Exception $e) {
    http_response_code(500);
    api_safe_catch($e);
}
