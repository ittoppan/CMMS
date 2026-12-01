# 02 — Workflow Audit (CMMS Standards)

อ้างอิงจากโค้ดจริง: `public/api/v1/*`, `src/helpers/*`, `src/services/*`, ตาราง MySQL `cmms_tpt` (อ่านอย่างเดียว)
วันที่: 2026-11-27

 Severity: สูง = กระทบความปลอดภัย/ข้อมูล/SLA; กลาง = กระทบกระบวนการ; ต่ำ = ปรับปรุง

## A. Repair / Work Order — วงจรชีวิต

| หัวข้อ | พบอะไร | ไฟล์:บรรทัด | ความรุนแรง | วิธีแก้ที่แนะนำ |
|---|---|---|---|---|
| สถานะที่ใช้ | สถานะหลายค่า: open, pending_approval, approved, assigned, accepted, in_progress, waiting_parts, waiting_external, waiting_approval, paused, pending_verification, completed, closed, verified, rejected, cancelled (P14_ONLY_STATUSES = 9 ค่า). ไม่มี state machine กลาง — ตรวจสอบ transition แบบ ad-hoc ใน repair.php | public/api/v1/repair.php:23,557-740 | กลาง | สร้าง transition map กลาง + validate ทุก PUT |
| ปิดงาน (completed) | บังคับ: contaminate_checking (clean/contaminated/not_applicable), root_cause (ถ้า setting), solution, receiver_signature (เฉพาะ newlyClosing), failure_code (ถ้า setting), failure_repair_close_blockers | public/api/v1/repair.php:700-733 | ต่ำ | คงเดิม; เพิ่ม require asset link (asset_id) สำหรับ breakdown |
| เวลากำหนด/จริง | actual_start_at, downtime_start, completed_at, downtime_end ประทับอัตโนมัติเมื่อเปลี่ยนสถานะ; ห้ามแก้ไขเอง (unset จาก input) | public/api/v1/repair.php:638-658 | ต่ำ | คงเดิม |
| SLA | sla_due_at/estimated_completion_date เติมอัตโนมัติจาก priority เมื่อจ่ายงาน (ถ้า sla_auto_apply=1); ถ้าปิด auto ต้องส่งค่ามาก่อน (422) | public/api/v1/repair.php:661-670 | ต่ำ | คงเดิม |
| LOTO/PTW อนุมัติ | step supervisor อนุญาต role [1,2,6,7] (Admin/Manager/Asst/Foreman); step safety อนุญาต [1,2,6] (ไม่มี Foreman); area_owner/manager [1,2,6]. Admin ผ่านทุก step | src/helpers/safety.php:71,386-397 | กลาง | ยืนยันว่า Foreman ควรอนุมัติ step ไหน (requirement: LOTO approval = Foreman/Asst/Manager/Admin) |
| LOTO ปลดล็อก | wp_remove_loto_point ตั้ง removal_authorized_by = userId (self) ไม่มีการตรวจว่าเป็นคนละคนจากผู้ล็อก; endpoint ต้องการ safety:execute | src/helpers/safety.php:723-733, public/api/v1/work_permit.php:171-180 | กลาง | เพิ่ม role/authorization check + บันทึก authorized_by แยก |
| Asset linkage | repair.asset_id FK → asset_registry ON DELETE CASCADE; แต่การสร้าง WO ไม่บังคับ asset_id (nullable) | DB schema repair:asset_id nullable | กลาง | บังคับ asset_id สำหรับ breakdown WO (หรืออย่างน้อยเตือน) |
| Audit trail (repair) | repair.php ไม่เรียก audit_log() เลย — การเปลี่ยนสถานะ/ปิดงาน/แก้ไขไม่ถูกบันทึกใน audit_logs | public/api/v1/repair.php (0 audit_log calls) | สูง | เพิ่ม audit_log ทุก state transition + close |

## B. PM / AM

| หัวข้อ | พบอะไร | ไฟล์:บรรทัด | ความรุนแรง | วิธีแก้ที่แนะนำ |
|---|---|---|---|---|
| Auto-next-cycle | เมื่อ PM status=completed → สร้างรอบถัดไปตาม frequency (daily/weekly/monthly/quarterly/semi_annual/yearly) พร้อม dedup (asset+title pending/in_progress); meter_based ไม่สร้างรอบถัดไป (บันทึก meter_reading แทน) | public/api/v1/pm_am.php:276-345 | ต่ำ | คงเดิม |
| PM → Work Order | สร้าง WO ได้จาก pm_plans.php (manual, ต้อง permission pm_am:execute?) — source_type='pm'; กันซ้ำด้วย open_wo check; ไม่มี cron/scheduler ในโค้ด | public/api/v1/pm_plans.php:294-328 | กลาง | ยืนยันว่ามี scheduler ภายนอก (watchdog.ps1 เป็น health check เท่านั้น) |
| Checklist per-item saving | PM checksheet ใช้ /pm_am/checksheet หน้า; ไม่พบการบันทึก per-item ใน API ที่ตรวจ (pm_am.php ไม่มี checksheet action) — ต้องตรวจสอบ frontend/API ที่ใช้ | frontend/app/(dashboard)/pm_am/checksheet/page.tsx (970 lines) | ไม่แน่ใจ | ตรวจสอบว่าผลตรวจแต่ละข้อถูกบันทึก incremental หรือทั้งก้อน |
| Auto repair on abnormal | Inspections: createFailActions สร้าง repair WO + maintenance request + inspection_fail_actions เมื่อมีข้อที่ fail (รวม critical) | public/api/v1/inspections.php:498-589 | ต่ำ | คงเดิม; เพิ่มใน PM checksheet ถ้าต้องการ (ตอนนี้ไม่พบ) |
| PM Compliance formula | คำนวณจาก pm_am status (completed vs total) + overdue due_date; ดู kpi_core_metrics | src/helpers/kpi.php:90-105, 340-360 | ต่ำ | คงเดิม; ตรวจสอบว่า 'skipped/cancelled' ถูกแยกออกจาก denominator |
| Cron/Scheduler | ไม่พบ cron/scheduler ในโค้ด — watchdog.ps1 เป็น health check เท่านั้น; auto_req_low_stock, log_retention, daily_summary, pm_reminders ต้องรันผ่าน endpoint หรือ scheduler ภายนอก | scripts/watchdog.ps1 | กลาง | ยืนยันกับ ops ว่ามี Task Scheduler เรียก endpoint ไหนบ้าง |

## C. Spare Parts

| หัวข้อ | พบอะไร | ไฟล์:บรรทัด | ความรุนแรง | วิธีแก้ที่แนะนำ |
|---|---|---|---|---|
| Issue/Receive | Issue Center (/spare_parts/issue_center) + ApprovalService อนุมัติ spare_issue_request → หัก stock_qty (stock_qty - qty) + บันทึก spare_part_transactions (withdrawal) | src/services/ApprovalService.php:146-169 | กลาง | เพิ่มการตรวจ stock >= qty ก่อนหัก; บันทึก transaction ทุก path |
| Stock from WO | saveRepairSpareParts หัก stock_qty (max(0, stock-qty)) ถ้า spare_deduct_stock=1 แต่ไม่บันทึก spare_part_transactions ledger | src/helpers/work_order.php:36-71 | กลาง | เขียน ledger ทุกครั้งที่หัก stock (WO path ด้วย) |
| Re-save WO parts | replace=true ลบ repair_spare_parts เดิมแต่ไม่คืน stock → บันทึกซ้ำจะหักซ้ำ | src/helpers/work_order.php:45-47,62-64 | สูง | คืน stock ของรายการเดิมก่อนลบ (reverse transaction) |
| Min/Max alert | min_stock/max_stock per part; low/out summary ใน SparePartsService; reorder_point/safety_stock/reorder_qty มี (Phase 33) | src/services/SparePartsService.php:64-73,94-99; DB spare_parts | ต่ำ | คงเดิม; เพิ่ม alert อัตโนมัติ (auto_req_low_stock setting มีแล้ว) |
| Approval | spare_issue approval หัก stock โดยไม่ตรวจ availability → stock ติดลบได้ (SQL: stock_qty - qty ไม่มี max) | src/services/ApprovalService.php:161 | สูง | ตรวจ stock >= qty ก่อนอนุมัติ; ถ้าไม่พอให้ reject/ขอเพิ่ม |
| Duplicate/negative stock | saveRepairSpareParts ใช้ max(0, stock-qty) → ไม่ติดลบแต่ stock 'หาย' โดยไม่รู้; ApprovalService ไม่มี max → ติดลบได้ | src/helpers/work_order.php:63; src/services/ApprovalService.php:161 | สูง | รวมเป็นฟังก์ชันเดียว + transaction ledger + availability check |
| Reservations page | /spare_parts/reservations ไม่มีลิงก์ภายใน; stock_qty/reserved_qty/available_qty | frontend/app/(dashboard)/spare_parts/reservations/page.tsx | ต่ำ | HIDE หรือเชื่อมเข้า issue center |

## D. KPI / Reports / Data integrity

| หัวข้อ | พบอะไร | ไฟล์:บรรทัด | ความรุนแรง | วิธีแก้ที่แนะนำ |
|---|---|---|---|---|
| MTTR | AVG(repair_time_minutes)/60 สำหรับ WO ที่ completed (30 วัน); fallback repair_time_minutes | src/helpers/kpi.php:366-384 | ต่ำ | คงเดิม |
| MTBF | เฉลี่ย interval (วัน) ระหว่าง WO ที่ completed/closed/verified ต่อ asset (180 วัน) | src/helpers/kpi.php:386-400 | ต่ำ | คงเดิม |
| Downtime | SUM(downtime_minutes) ของ repair ในช่วง | src/helpers/kpi.php:443-445 | ต่ำ | คงเดิม |
| Backlog | WO ที่ status IN active list (kpi_active_statuses) | src/helpers/kpi.php:230-235,339-345 | ต่ำ | คงเดิม |
| Dashboard real data | ไม่พบ mock/constant ใน dashboard pages; ข้อมูลจาก API | frontend/app/(dashboard)/dashboard/* | ต่ำ | คงเดิม |
| FK/Index | repair มี FK + index ครบ; pm_am มี FK ครบ; spare_parts มี FK supplier/warehouse/minmax_user | tmp/db1.txt | ต่ำ | คงเดิม |
| Orphan data | menu_permissions มี role_id=4 ที่ไม่มีใน roles (20 rows, 12 granted) — orphan; settings/master GET ไม่ตรวจ permission | DB menu_permissions; public/api/v1/master_data.php:25,61-71 | กลาง | ลบ role 4 rows; เพิ่ม requirePerm สำหรับ GET master_data (หรือยืนยันว่าตั้งใจ) |
| Missing FK | repair_spare_parts อาจไม่มี FK ไป spare_parts/repair (ต้องตรวจสอบ) — ไม่แน่ใจ | DB (ไม่ได้ dump) | ไม่แน่ใจ | dump schema repair_spare_parts, permit_loto_points, spare_part_transactions |

## E. API Permission vs Menu + Audit Trail

| หัวข้อ | พบอะไร | ไฟล์:บรรทัด | ความรุนแรง | วิธีแก้ที่แนะนำ |
|---|---|---|---|---|
| API enforced count | 66/114 endpoint อยู่ใน API_PERMISSION_ENFORCED; 48 ไม่ถูก enforce ผ่าน matrix (บางตัวมี requirePerm ภายใน endpoint) | src/helpers/api_permissions.php:172 | กลาง | ขยาย ENFORCED list ทีละ endpoint หลังทดสอบ |
| menu_permissions POST | POST menu_permissions.php มีเฉพาะ requireLogin — ผู้ใช้ใดก็ได้ที่ login สามารถแก้สิทธิ์เมนูของทุก role | public/api/v1/menu_permissions.php:140-246 (ไม่มี requirePerm) | สูง | เพิ่ม requirePerm('settings','manage') หรือ 'roles','manage' สำหรับ POST |
| repair_options.php | repair_options.php มีเฉพาะ requireLogin — ทุก endpoint GET; write path จริงผ่าน master_data.php (ตรวจ settings:manage) | public/api/v1/repair_options.php:1-198 | กลาง | ยืนยัน write path; เพิ่ม permission ถ้ามี write |
| Hidden pages callable via API | เมนูซ่อน ≠ ควบคุมการเข้าถึง — ทุก route เรียก API ได้ถ้ามี permission; /settings/master/[entity] GET ไม่ตรวจ permission | public/api/v1/master_data.php:25,61-71 | กลาง | เพิ่ม requirePerm สำหรับ GET หรือยืนยันว่าตั้งใจ |
| Audit trail coverage | repair.php, work_permit.php, spare_parts.php, spare_issue.php, pm_am.php, pm_plans.php ไม่เรียก audit_log() — เปลี่ยนสถานะ/หัก stock/อนุมัติ PTW ไม่ถูก audit | grep audit_log ใน endpoints ข้างต้น = 0 | สูง | เพิ่ม audit_log ทุก action ที่เปลี่ยนข้อมูล (approve/close/stock/LOTO) |
| Role 8 vs 10 | granted menu set เหมือนกัน (51) — ความต่าง read-only ต้องตรวจสอบใน endpoint/perm_allowed | src/helpers/permissions.php; menu_permissions | กลาง | ยืนยันว่า Role 10 ไม่มี write actions ใน PERMISSION_MATRIX (ตรวจ permissions.php role 10) |

## สรุป: ประเด็นที่ต้องแก้ก่อน (Top risks)

1. menu_permissions POST ไม่มี permission check (สูง)
2. Audit trail ไม่ครอบคลุม repair/PTW/spare/PM (สูง)
3. Spare stock: double-deduct + ไม่มี availability check + ledger ไม่สม่ำเสมอ (สูง)
4. saveRepairSpareParts replace ไม่คืน stock (สูง)
5. LOTO removal self-authorized (กลาง)
6. Role 4 orphan ใน menu_permissions (กลาง)
7. Hidden pages callable via API โดยไม่มี permission (กลาง)
8. ไม่พบ cron/scheduler ในโค้ด — ต้องยืนยัน ops (กลาง)