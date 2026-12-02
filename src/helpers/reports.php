<?php
/**
 * reports.php — Enterprise Report Engine (Phase 17)
 *
 * แหล่งข้อมูลเดียวของระบบ Report Center ทุกรายงาน:
 *   - ใช้ข้อมูลจริงจากฐานข้อมูลเท่านั้น (ห้าม mock)
 *   - KPI ทั้งหมดเรียกจาก src/helpers/kpi.php (สูตรเดียวกับ Dashboard — ตัวเลขต้องตรงกัน)
 *   - ตัวกรอง + ขอบเขต (scope) ตาม role ทำที่ฝั่ง server เสมอ
 *   - Aggregation / pagination / sorting ทำใน SQL ไม่ง้อ frontend กรองหน้าหลัง
 *
 * รูปแบบ response กลาง (canonical payload) ที่หน้า Report ใช้ render ตรง:
 *   'kpi'    => [ ['key','label','value','unit','tone','fmt'], ... ]
 *   'charts' => [ ['id','title','kind','xKey','keys','data'], ... ]
 *   'table'  => ['columns'=>[['key','label','align','type']], 'rows'=>[], 'total','page','page_size', 'group_by'?]
 *   'scope'  => ['label','can_cost','role_id']
 */
require_once __DIR__ . '/../config/db.php';
require_once __DIR__ . '/roles.php';
require_once __DIR__ . '/kpi.php';
require_once __DIR__ . '/report_builder.php';
require_once __DIR__ . '/xlsx.php';
require_once __DIR__ . '/pii.php';


require_once __DIR__ . '/reports_core.php';
require_once __DIR__ . '/reports_center.php';
require_once __DIR__ . '/reports_pm_assets.php';
require_once __DIR__ . '/reports_cost.php';
