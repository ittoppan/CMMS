<?php
/**
 * workforce.php — Maintenance Resource & Workforce Management engine (Phase 34)
 *
 * Business rules ONLY. The API adapter (public/api/v1/workforce.php) is a thin caller.
 *
 * ─────────────────────────────────────────────────────────────────────────────
 * DATA OWNERSHIP — this engine NEVER creates a duplicate master.
 * ─────────────────────────────────────────────────────────────────────────────
 *   users            = the ONE person master (employee_code, position, department_id).
 *                      Phase 34 creates no `employees` and no `technicians` table.
 *   departments      = the ONE organization master.
 *   organizational_chart = reporting hierarchy (reused where it has rows).
 *   repair           = the ONE work order. required_skill stays free text (102 live rows).
 *   work_assignees   = the ONE resource-assignment store, accessed ONLY through
 *                      src/helpers/assignees.php (getWorkAssignees/setWorkAssignees).
 *   technician_skills= skill/competency evidence. The free-text skill_name is legacy but
 *                      still read by pln_get_skills(), so it is preserved and mirrored to
 *                      wf_skills via skill_id.
 *   worker_certifications = external verifiable credentials. Already supports
 *                      subject_type internal|contractor, so contractor personnel are
 *                      certified through the SAME table without touching `users`.
 *   document_training(_results) = document-compliance training. NOT merged into
 *                      wf_courses because document_training.document_id is NOT NULL.
 *   holidays + planning_* settings = working calendar.
 *   repair.actual_start_at / completed_at / repair_time_minutes + work_pause_logs
 *                      = the ONLY source of ACTUAL hours.
 *
 * ─────────────────────────────────────────────────────────────────────────────
 * MANDATORY SEMANTIC SEPARATIONS (rule 3 of the brief, enforced here)
 * ─────────────────────────────────────────────────────────────────────────────
 *   Skill         — can demonstrate a competency.           technician_skills + wf_skills
 *   Certification — holds an external verifiable credential. worker_certifications
 *   Training      — completed a course.                      wf_courses + wf_training_records
 *   Authorization — the company permits the person to act.  wf_authorizations
 *
 *   qualified = skill AND (certification if wf_skills.is_certification_required)
 *                   AND (authorization if wf_skills.is_authorization_required)
 *   available = inside an assigned shift, not on leave, not over capacity
 *   qualified != available, and BOTH flags are always returned separately.
 *   A person with no skill rows is reported NO_SKILL_DATA, never "qualified".
 *
 * ─────────────────────────────────────────────────────────────────────────────
 * NON-FABRICATION (rule 4 of the brief)
 * ─────────────────────────────────────────────────────────────────────────────
 *   There is no attendance table anywhere in this schema. Availability is therefore
 *   PLANNED, derived from wf_shift_assignments (or planning_* settings when no row
 *   exists) plus holidays and leave, and is always labelled availability_basis.
 *   Nothing here invents attendance, clock-ins, or overtime that was not recorded.
 *
 * ─────────────────────────────────────────────────────────────────────────────
 * NO SILENT ASSIGNMENT (rule 5 of the brief)
 * ─────────────────────────────────────────────────────────────────────────────
 *   wf_*Candidate() returns candidates WITH reasons. It never writes an assignment.
 *   Only wf_assignWorkforce() writes, and it records every reason it overrode.
 */

require_once __DIR__ . '/planning.php';
require_once __DIR__ . '/assignees.php';
require_once __DIR__ . '/kpi.php';
require_once __DIR__ . '/audit.php';

if (!function_exists('getSettingValue')) {
    require_once __DIR__ . '/notification.php';
}

const WF_CONFLICT_REASONS = [
    'SKILL_GAP'              => 'ไม่มีทักษะตามที่ใบงานกำหนด',
    'CERTIFICATION_MISSING'  => 'ไม่มีใบรับรองที่กำหนด',
    'CERTIFICATION_EXPIRED'  => 'ใบรับรองหมดอายุ',
    'AUTHORIZATION_MISSING'  => 'ไม่มีสิทธิ์ที่กำหนด',
    'AUTHORIZATION_EXPIRED'  => 'สิทธิ์หมดอายุ',
    'OUTSIDE_SHIFT'          => 'อยู่นอกเวลากะที่กำหนด',
    'ON_LEAVE'               => 'อยู่ระหว่างลา',
    'OVER_CAPACITY'          => 'เกิน capacity ที่มี',
    'DOUBLE_BOOKED'          => 'ชนงานที่มอบหมายไว้แล้ว',
    'IN_TRAINING'            => 'อยู่ระหว่างอบรม',
       'UNMAPPED_REQUIREMENT'   => 'ใบงานระบุทักษะที่ยังไม่ผูกกับ catalog',
       'NO_SKILL_DATA'          => 'ยังไม่มีบันทึกทักษะของช่างคนนี้เลย',
       'TEAM_SKILL_GAP'         => 'ไม่มีช่างในทีมที่ครอบคลุมทักษะตามเงื่อนไข require_any_of',
       'FINISHED_WORK_ORDER'    => 'ใบงานอยู่สถานะปิดงานแล้ว',
    ];


require_once __DIR__ . '/workforce_core.php';
require_once __DIR__ . '/workforce_scheduling.php';
require_once __DIR__ . '/workforce_matching.php';
require_once __DIR__ . '/workforce_admin.php';
