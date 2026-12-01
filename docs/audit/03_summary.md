# 03 — Summary & Action Plan

วันที่: 2026-11-27 | โปรเจกต์: CMMS-TPT

## 1. จำนวนหน้าและข้อเสนอ (จาก 01)

| ข้อเสนอ | จำนวน |
|---|---:|
| KEEP | 234 |
| MERGE (รวมเมนู key / หน้าซ้ำ) | 3 |
| HIDE (เก็บ route, เอาออกจากเมนู) | 11 |
| DELETE (หลังยืนยัน) | 15 |
| **รวม** | **263** |

รายละเอียด MERGE: `/asset-reliability` (2 keys), `/contractors` (2 keys), `/knowledge/taxonomy` (3 keys) — รวม key ให้เหลือ 1 ต่อ href
รายละเอียด DELETE: redirect-shim 13 หน้า (`/`, `/contractors/permits`, `/documents/*` 5, `/engineering-changes/edit`, `/engineering-changes/requests`, `/knowledge/articles/edit`, `/repair-request`, `/repair/request`? no — `/repair/request` is menu item redirect shim 48 lines) + `/approval/center` + `/home` re-export
รายละเอียด HIDE: `/analytics/tco`, `/analytics/esg_carbon`, `/asset_registry/oee`, `/asset_registry/plant_map`, `/spare_parts/reservations`, `/users/leaderboard`, `/pm_am/dashboard`, `/repair/print`, `/settings/notification-prefs`? no (KEEP link), `/settings/notification-rules`? no, `/reliability/assets/[id]`? (linked) — ดูรายการเต็มใน 01 §1 orphans

## 2. เมนูที่เสนอ (≤ 9 กลุ่มหลัก) แยกตาม role

### กลุ่มเมนูหลัก (9 กลุ่ม)

1. **ภาพรวม (Overview)** — Dashboard, My Tasks, Notifications, Alert Center
2. **งานซ่อม (Work Orders)** — Repair, Request, Assign, Tracking, Field, Kanban, History, Approval
3. **PM & เครื่องจักร (PM & Machines)** — PM/AM, Inspections, Asset Registry, Calibration, BOM, Equipment Borrowing
4. **คลังอะไหล่ (Spare Parts)** — Stock, Issue Center, Suppliers, Returns, Stock Take, Sage sync
5. **ความปลอดภัย & งานที่เสี่ยง (Safety)** — Work Permit/LOTO
6. **วิเคราะห์ & รายงาน (Analytics & Reports)** — Analytics, KPI, Reports, Cost, Budget, IoT, Andon
7. **ความน่าเชื่อถือ & RCA (Reliability & RCA)** — Reliability, MTBF/MTTR, RCA, Failure modes
8. **ควบคุมงาน & กำลังคน (Control & Workforce)** — Supervisor, Workforce, Planning, Shutdown
9. **ระบบ & ตั้งค่า (System & Settings)** — Settings, Users, Roles, Audit Log, Notifications config, Forms/Pages/Editor

### แยกเมนู "ตั้งค่าระบบ" (Admin only) และ "ข้อมูลหลัก" (Manager/Admin)

- **ตั้งค่าระบบ** (Admin): /settings (topics: company/system/notifications/pwa/services/health/menus/permission-diff/design), /roles, /users, /pages, /editor/builder
- **ข้อมูลหลัก** (Manager+Admin): /settings/master/[entity], /settings/repair-options, /knowledge/taxonomy, /rca/taxonomy, /calibration/standards, /calibration/procedures, /asset_registry/criticality, /inspections/templates
- **User Prefs** (ทุก role): /settings/notification-prefs, /settings/push, /profile

### จำนวนเมนูต่อ role (ปัจจุบัน → ที่เสนอ)

| Role | ปัจจุบัน (granted) | stale keys | ที่เสนอ (หลังลบ stale + dedupe) |
|---|---:|---:|---:|
| 1 Admin | 185 | 45 | ~140 (catalog unique) |
| 2 Manager | 177 | 45 | ~132 |
| 6 Asst.Manager | 170 | 40 | ~130 |
| 7 Foreman | 67 | 25 | ~42 |
| 3 Operate | 39 | 19 | ~20 |
| 8 Officer | 51 | 0 | 51 |
| 10 Officer-Read | 51 | 0 | 51 |
| 5 Viewer | 27 | 15 | ~12 |
| 9 User | 10 | 0 | 10 |
| 4 (orphan) | 20 | 12 | 0 (ลบ) |

## 3. ความเสี่ยงในการลบแต่ละรายการ

| รายการ | ความเสี่ยง | มี API/Cron/LINE/external link? |
|---|---|---|
| redirect-shim 13 หน้า | ต่ำ — แต่ URL เก่าจาก bookmark/LINE อาจ 404 | บางหน้าถูกเรียกจาก LINE (my-repairs ต้อง KEEP) |
| `/home` re-export | ต่ำ | ไม่มี external ref ที่พบ |
| `/approval/center` | ต่ำ | duplicate ของ /approval |
| HIDE 11 หน้า (analytics/tco, esg, oee, plant_map, reservations, leaderboard, pm_am/dashboard, repair/print) | กลาง — หน้าอาจถูก bookmark หรือ linked จากภายนอก | ไม่พบ internal link; ตรวจสอบ external/LINE ก่อน |
| stale menu keys 45 รายการ | ต่ำ — ลบจาก menu_permissions ไม่กระทบ route | ไม่มี route จริง 32 รายการ |
| role 4 orphan | ต่ำ | ลบ rows ที่ role_id=4 |
| dedupe menu keys 3 รายการ | ต่ำ — รวม key เท่านั้น route ไม่เปลี่ยน | ไม่มี |

## 4. แผนดำเนินการ (Phased)

### Phase 1 (สัปดาห์ 1): HIDE ผ่าน menu_permissions
- ลบ stale keys ออกจาก menu_permissions สำหรับทุก role (45 keys)
- ลบ role 4 rows
- HIDE 11 หน้า orphans จากเมนู (เก็บ route)
- dedupe 3 catalog hrefs
- เพิ่ม requirePerm สำหรับ menu_permissions POST (security)

### Phase 2 (สัปดาห์ 2): จัดกลุ่มเมนู
- ย้ายเมนู config/taxonomy ไปกลุ่ม "ข้อมูลหลัก"
- แยก "ตั้งค่าระบบ" (Admin) กับ "ข้อมูลหลัก" (Manager/Admin)
- เพิ่มลิงก์ /settings/notification-prefs, notification-rules จาก /profile

### Phase 3 (สัปดาห์ 3-4): Merge หน้า + redirect
- รวม /approval/center → /approval (redirect)
- รวม /home → /dashboard (redirect)
- เพิ่ม audit_log ใน repair/PTW/spare/PM
- แก้ spare stock double-deduct + availability check

### Phase 4 (หลัง pilot 2-4 สัปดาห์): ลบจริง
- ลบ redirect-shim 13 หน้า
- ลบ HIDE pages ที่ยืนยันแล้วว่าไม่ใช้
- retire stale API endpoints ที่ไม่มีผู้ใช้ (ตรวจสอบ api-unused ก่อน)

## 5. Top 10 ปัญหา workflow/security (เรียงตามความเสี่ยง)

| # | ปัญหา | ความรุนแรง | ไฟล์ |
|---:|---|---|---|
| 1 | menu_permissions POST ไม่มี permission check — ผู้ใช้ใดก็ได้แก้สิทธิ์เมนูทุก role | สูง | public/api/v1/menu_permissions.php |
| 2 | Audit trail ไม่ครอบคลุม repair/PTW/spare/PM — เปลี่ยนสถานะ/หัก stock/อนุมัติไม่ถูก audit | สูง | public/api/v1/repair.php, work_permit.php, spare_issue.php, pm_am.php |
| 3 | Spare stock double-deduct เมื่อ re-save WO parts (replace ไม่คืน stock) | สูง | src/helpers/work_order.php:45-64 |
| 4 | Spare stock หักโดยไม่ตรวจ availability → ติดลบได้ (ApprovalService) | สูง | src/services/ApprovalService.php:161 |
| 5 | saveRepairSpareParts และ ApprovalService หัก stock ด้วยวิธีต่างกัน (max(0) vs ไม่มี) + ledger ไม่สม่ำเสมอ | สูง | src/helpers/work_order.php, src/services/ApprovalService.php |
| 6 | LOTO removal self-authorized (removal_authorized_by = userId) ไม่มีการตรวจคนละคน | กลาง | src/helpers/safety.php:723-733 |
| 7 | Role 4 orphan ใน menu_permissions (20 rows, 12 granted) — ข้อมูลขยะ | กลาง | DB menu_permissions |
| 8 | Hidden pages callable via API โดยไม่มี permission (/settings/master GET ไม่ตรวจ) | กลาง | public/api/v1/master_data.php |
| 9 | ไม่พบ cron/scheduler ในโค้ด — งานอัตโนมัติ (PM reminders, auto_req_low_stock, log retention, daily summary) ต้องยืนยันกับ ops | กลาง | scripts/watchdog.ps1 (health check only) |
| 10 | Role 8 Officer และ Role 10 Officer-Read granted set เหมือนกัน — ความต่าง read-only ต้องยืนยัน | กลาง | src/helpers/permissions.php |

## 6. ไฟล์ที่สร้าง

- `docs/audit/00_inventory.json` — inventory (สร้างด้วย tmp/audit_inventory.php)
- `docs/audit/01_pages_menu_settings_audit.md` — Step 1 + Step 2
- `docs/audit/02_workflow_audit.md` — Step 3
- `docs/audit/03_summary.md` — Step 4 (ไฟล์นี้)

## 7. จุดที่ "ไม่แน่ใจ" (ต้องยืนยันเพิ่ม)

- `/settings/repair-options` write path จริง (repair_options.php GET-only vs master_data.php) — ดู frontend
- PM checksheet per-item saving — ตรวจสอบ frontend/API ที่ใช้
- `/settings/master/[entity]` GET permission — ตั้งใจให้ทุกคนอ่านได้หรือไม่
- FK/index ของ repair_spare_parts, permit_loto_points, spare_part_transactions — ไม่ได้ dump
- Cron/scheduler ภายนอก (Task Scheduler) — ยืนยันกับ ops
- Role 8 vs 10 read-only distinction — ยืนยันใน endpoint-level
- หน้า HIDE 11 หน้าอาจถูก bookmark/external link — ตรวจสอบก่อนลบ
- LOTO approval: Foreman ควรอนุมัติ step ไหน (supervisor vs safety) — ยืนยัน requirement