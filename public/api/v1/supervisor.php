<?php
/**
 * supervisor.php — Phase 14 Supervisor + Planner Workflow API
 *
 * รวมงานของหัวหน้างาน/นักวางแผน/ผู้ตรวจรับงาน:
 *   - Work queue (คิวงาน) + KPI สำหรับหน้า /supervisor/*
 *   - Review maintenance_requests -> Approve (สร้าง WO) / Reject พร้อมเหตุผล
 *   - วางแผนงาน (type/priority/เวลา/ทักษะ/เครื่องมือ/ความปลอดภัย/คำแนะนำ/SLA)
 *   - มอบหมายงาน (lead + ทีม) พร้อมเช็ค workload / conflict
 *   - Pause/Resume (เหตุผลบังคับ) + Complete + Verify/Close/Reopen
 *   - Schedule view (day/week/month) + เทคนิเชียน workload
 *
 * Permission (สอดคล้อง src/helpers/roles.php):
 *   canReviewRequest = roles 1,2,6   — อนุมัติ/ไม่อนุมัติคำขอ
 *   canPlanWork      = roles 1,2,6,7 — วางแผน + มอบหมาย + จัดตาราง
 *   canVerifyWork    = roles 1,2,6,7 — ตรวจรับงาน / ปิด / เปิดงานใหม่
 *   isTechnician     = role 3        — รับงาน/เริ่ม/pause/resume/เสร็จ (ต้องเป็นผู้รับงาน)
 *
 * HTTP: GET  = อ่าน / POST = create_request / PUT = actions (CSRF บังคับ)
 */
require_once __DIR__ . '/../../../src/config/db.php';
require_once __DIR__ . '/../../../src/auth.php';
require_once __DIR__ . '/../../../src/csrf.php';
require_once __DIR__ . '/../../../src/helpers/roles.php';
require_once __DIR__ . '/../../../src/helpers/failure.php';
require_once __DIR__ . '/../../../src/helpers/work_order.php';
require_once __DIR__ . '/../../../src/helpers/notification.php';
require_once __DIR__ . '/../../../src/services/NotificationCenterService.php';
require_once __DIR__ . '/../../../src/helpers/assignees.php';
require_once __DIR__ . '/../../../src/helpers/workforce.php';
require_once __DIR__ . '/../../../src/helpers/pii.php';
require_once __DIR__ . '/../../../src/helpers/kpi.php';
require_once __DIR__ . '/../../../src/helpers/audit.php';
require_once __DIR__ . '/../../../src/helpers/repair_time.php';
require_once __DIR__ . '/../../../src/helpers/sla.php';
require_once __DIR__ . '/supervisor_core.php';
require_once __DIR__ . '/supervisor_get.php';
require_once __DIR__ . '/supervisor_actions.php';
header('Content-Type: application/json; charset=utf-8');
session_start();

try {
    $pdo = getDb();
    $method = $_SERVER['REQUEST_METHOD'];

    requireLogin($pdo);
    if ($method !== 'GET') enforceCsrf();

    $action = (string)($_GET['action'] ?? '');
    if ($method !== 'GET' && $action === '') {
        $action = (string)(p14_input()['action'] ?? '');
    }

    switch ($method) {
        case 'GET':
            // S1: คิวงาน/รายการ/ตาราง/ช่าง = เฉพาะหัวหน้างานขึ้นไป (kpis เปิดให้ผู้ใช้ที่ login ทุกคน — ใช้ใน home tile)
            if (in_array($action, ['queue', 'requests', 'workorders', 'schedule', 'technicians'], true) && !canSupervisor()) {
                http_response_code(403);
                echo json_encode(['error' => 'ไม่มีสิทธิ์เข้าถึงข้อมูลนี้'], JSON_UNESCAPED_UNICODE);
                break;
            }
            switch ($action) {
                case 'kpis':        supGetKpis($pdo); break;
                case 'queue':       supGetQueue($pdo); break;
                case 'requests':    apiGetRequests($pdo); break;
                case 'workorders':  apiGetWorkOrders($pdo); break;
                case 'schedule':    apiGetSchedule($pdo); break;
                case 'technicians': supGetTechnicians($pdo); break;
                case 'pause_log':   apiGetPauseLog($pdo); break;
                case 'request_log': apiGetRequestLog($pdo); break;
                default:
                    http_response_code(400);
                    echo json_encode(['error' => 'Unknown action'], JSON_UNESCAPED_UNICODE);
            }
            break;

        case 'POST':
            requirePerm($pdo, 'repair', 'verify');
            enforceCsrf();
            if ($action === 'create_request') {
                apiCreateRequest($pdo);
                break;
            }
            http_response_code(400);
            echo json_encode(['error' => 'Unknown action'], JSON_UNESCAPED_UNICODE);
            break;

        case 'PUT':
            requirePerm($pdo, 'repair', 'verify');
            switch ($action) {
                case 'approve_request': requireRole(canReviewRequest(), 'เฉพาะผู้จัดการ/หัวหน้างานที่อนุมัติคำขอได้'); apiApproveRequest($pdo); break;
                case 'reject_request':  requireRole(canReviewRequest(), 'เฉพาะผู้จัดการ/หัวหน้างานที่อนุมัติคำขอได้'); apiRejectRequest($pdo); break;
                case 'cancel_request':  requireRole(canSupervisor(), 'ไม่มีสิทธิ์ยกเลิกคำขอ'); apiCancelRequest($pdo); break;
                case 'save_plan':       requireRole(canPlanWork(), 'เฉพาะผู้วางแผน/หัวหน้างาน'); apiSavePlan($pdo); break;
                case 'assign':          requireRole(canPlanWork(), 'เฉพาะผู้วางแผน/หัวหน้างาน'); apiAssignWork($pdo, false); break;
                case 'bulk_assign':     requireRole(canPlanWork(), 'เฉพาะผู้วางแผน/หัวหน้างาน'); apiAssignWork($pdo, true); break;
                case 'reschedule':      requireRole(canPlanWork(), 'เฉพาะผู้วางแผน/หัวหน้างาน'); apiRescheduleWork($pdo); break;
                case 'pause':           apiPauseWork($pdo); break;
                case 'resume':          apiResumeWork($pdo); break;
                case 'complete':        apiCompleteWork($pdo); break;
                case 'verify':          requireRole(canVerifyWork(), 'เฉพาะหัวหน้างานที่ตรวจรับงานได้'); apiVerifyWork($pdo); break;
                case 'close':           requireRole(canVerifyWork(), 'เฉพาะหัวหน้างานที่ปิดใบงานได้'); apiCloseWork($pdo); break;
                case 'close_stale':     requireRole(canVerifyWork(), 'เฉพาะหัวหน้างานที่ปิดใบงานค้างได้'); apiCloseStaleWork($pdo); break;
                case 'reopen':          requireRole(canVerifyWork(), 'เฉพาะหัวหน้างานที่เปิดงานใหม่ได้'); apiReopenWork($pdo); break;
                default:
                    http_response_code(400);
                    echo json_encode(['error' => 'Unknown action'], JSON_UNESCAPED_UNICODE);
            }
            break;

        default:
            http_response_code(405);
            echo json_encode(['error' => 'Method not allowed'], JSON_UNESCAPED_UNICODE);
    }
} catch (Exception $e) {
    api_safe_catch($e);
}
exit;
