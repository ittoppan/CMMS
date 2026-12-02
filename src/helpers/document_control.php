<?php
/**
 * document_control.php — Phase 32 Controlled Document / Maintenance Standard engine
 *
 * หลักการสำคัญ (ห้ามฝืน — backend คือ source of truth):
 *   1) APPROVED HISTORY IS IMMUTABLE — revision ที่ออกจาก DRAFT แล้วแก้ได้เฉพาะคอลัมน์
 *      สถานะ/เวลาที่ระบบควบคุมเท่านั้น (file_path/change_summary/content_hash ถูกล็อก)
 *   2) ONLY AN APPROVED REVISION CAN BECOME EFFECTIVE — effective ได้จาก approved เท่านั้น
 *   3) AT MOST ONE EFFECTIVE REVISION PER DOCUMENT — บังคับทั้งระดับ schema (unique
 *      effective_guard) และระดับ engine (supersede ฉบับเดิมใน transaction เดียวกัน)
 *   4) ห้ามลบเอกสาร/ประวัติ — ใช้ obsolete/archive เท่านั้น
 *   5) การรับทราบผูกกับ REVISION ไม่ใช่เอกสาร — ถ้าอ่าน rev เก่าแล้ว rev ใหม่มีผล
 *      ระบบต้อง CONFLICT ให้อ่านใหม่ (กัน offline replay ทำให้รับทราบผิดฉบับ)
 *   6) ห้ามบันทึกผลฝึกอบรม/การรับทราบอัตโนมัติ — เฉพาะ action จริงของผู้ใช้เท่านั้น
 *   7) Phase 32 ไม่แก้ข้อมูลหลักของโมดูลอื่น — document_links เป็นลิงก์อ้างอิง/traceability
 *      เท่านั้น ไม่มีการ UPDATE pm_am / machine_bom / spare_parts / rca / Sage
 *   8) legacy `manuals` ไม่ถูกย้ายหรือแก้ — adoption เป็น opt-in ทีละรายการผ่าน source_manual_id
 *   9) ทุกการเปลี่ยนสถานะ/อนุมัติ/มีผล → document_activity + audit_log()
 *
 * หมายเหตุ: API ตรวจ requirePerm($pdo, 'document', $action) ฝั่งก่อนเรียก engine
 */
require_once __DIR__ . '/../config/db.php';
require_once __DIR__ . '/audit.php';


require_once __DIR__ . '/document_control_core.php';
require_once __DIR__ . '/document_control_impact.php';
require_once __DIR__ . '/document_control_training.php';
