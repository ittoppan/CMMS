# 04 — Verify & Consolidate (A: ตรวจซ้ำ, B: ข้อเสนอรวมโมดูล)

อ้างอิง: `docs/audit/00_inventory.json`, `01_pages_menu_settings_audit.md`, `02_workflow_audit.md`, `03_summary.md`
วันที่: 2026-11-27 | Read-only, ไม่แตะโค้ด/DB

## A1. menu_permissions.php POST — ตรวจสิทธิ์ซ้ำ

เส้นทาง: `public/api/v1/menu_permissions.php` → `requireLogin()` (`src/auth.php:93`) → `api_enforce_endpoint_permission()` (`src/auth.php:111-112`) → ตรวจ `API_PERMISSION_ENFORCED` (`src/helpers/api_permissions.php:243`) → matrix `API_ENDPOINT_PERMISSIONS['menu_permissions.php']` = read `null`, write `['settings','manage']` (`src/helpers/api_permissions.php:120-125`) → `requirePerm($pdo,'settings','manage',...)` (`src/helpers/permissions.php:376`).

- **สรุป: ป้องกันแล้ว (สำหรับ POST/PUT/DELETE)** ผ่าน matrix กลาง `api_permissions.php` — ผู้ใช้ที่ไม่มี `settings:manage` จะถูกบล็อกด้วย 403 ที่ `api_enforce_endpoint_permission` (`src/helpers/api_permissions.php:355-399`).
- **GET ไม่ป้องกัน** (by design): read spec = `null` → function return ทันที (`src/helpers/api_permissions.php:385-387`) → ทุกคนที่ login อ่าน menu catalog ได้
- **ความเสี่ยงที่เหลือ**: endpoint ตัวเอง (`public/api/v1/menu_permissions.php:140-246`) ไม่เรียก `requirePerm` เอง — ถ้ามีใครลบ `menu_permissions.php` ออกจาก `API_PERMISSION_ENFORCED` (`src/helpers/api_permissions.php:243`) การป้องกันจะหายทันที (defense-in-depth ไม่มี).
- **คำสั่งทดสอบ (Role 9, ไม่ต้องรัน)**:
  ```
  # Role 9 session → POST แก้สิทธิ์ role 1
  curl -s -X POST https://<host>/api/v1/menu_permissions.php \
    -H 'Cookie: PHPSESSID=<role9_session>' \
    -H 'X-CSRF-Token: <token>' \
    -d '{"role_id":1,"grants":{"dashboard":0}}'
  # คาดหวัง: HTTP 403 + {"error":"...settings:manage..."}
  # Role 1 session → เหมือนกัน คาดหวัง: 200 + saved>0
  ```

## A2. Audit trail coverage

ตาราง `audit_logs` เขียนผ่าน helper `audit_log()` (`src/helpers/audit.php:32`). `AuditTrailService` (`src/services/AuditTrailService.php:9`) ไม่ถูกเรียกที่ไหนเลย (grep ทั้งโปรเจกต์).

| Endpoint / Helper | เรียก audit_log? | ที่บันทึกสถานะ? |
|---|---|---|
| `repair.php` (PUT status/close) | ❌ 0 ครั้ง (`grep audit_log` = 0) | ไม่บันทึก — เปลี่ยนสถานะ/ปิดงาน/แก้ไขไม่ถูก audit |
| `work_permit.php` (approve/reject/LOTO) | ⚠️ ทางอ้อม — `wp_activity()` (`src/helpers/safety.php:149`) เรียก `audit_log()` (`src/helpers/safety.php:157`) ทุก action (29 calls ใน helper) | บันทึกผ่าน helper เมื่อ endpoint เรียก `wp_approve_step`/`wp_lock_loto_point`/`wp_remove_loto_point` ฯลฯ |
| `spare_issue.php` (return) | ❌ 0 ครั้ง | ไม่บันทึกการคืนสต็อก |
| `spare_parts.php` (issue/receive) | ❌ 0 ครั้ง (ยกเว้น `spare_optimization.php` helper) | ไม่บันทึกการเบิก/รับ |
| `ApprovalService.php` (approve spare_issue → หัก stock) | ❌ 0 ครั้ง | ไม่บันทึกการอนุมัติ/หัก stock |
| `pm_am.php` / `pm_plans.php` | ❌ 0 ครั้ง | ไม่บันทึก PM complete/สร้าง WO |
| `settings.php`, `menu_permissions.php`, `roles.php`, `users.php` | ✅ มี | บันทึก settings/permission/user changes |
| `asset_reliability.php`, `calibration_management.php`, `failure.php`, `contractor.php`, `engineering_change.php`, `shutdown/*`, `iot/*`, `workforce.php`, `document_control.php`, `reliability.php`, `cost.php`, `feedback.php`, `profile.php`, `scan.php`, `knowledge.php` | ✅ มี (helper/endpoint) | บันทึกตาม module |

**สรุป**: การเปลี่ยนสถานะ WO (repair), หัก/คืนสต็อก, อนุมัติ spare issue, PM complete ไม่ถูก audit; PTW ถูก audit ทางอ้อมผ่าน `wp_activity`. ควรเพิ่ม `audit_log()` ใน `repair.php` (ทุก transition + close), `ApprovalService` (approve/reject + stock), `spare_issue.php` (return), `pm_am.php` (complete).

## A3. Orphan HIDE 11 หน้า — ตรวจสอบการอ้างถึง

ค้นหาในทุกไฟล์ (ยกเว้น node_modules/.next/.git/.opencode/logs/tmp/docs-audit) ด้วย literal route. พบการอ้างถึงหลักจาก: PHP stub (`public/pages/*` redirect), i18n/pageLayout, docs, logs — **ไม่พบการอ้างถึงจากโค้ด frontend (href/router.push/window.open/template) ใน .tsx/.ts** ยกเว้นที่ระบุ.

| Route | ถูกอ้างถึงที่ไหน (หลัก) | ข้อสรุป |
|---|---|---|
| /analytics/esg_carbon | PHP stub `public/pages/analytics/esg_carbon.php:3` → redirect; i18n/pageLayout; ไม่มี frontend link | ปลอดภัยที่จะ HIDE (เก็บ route) |
| /analytics/tco | PHP stub `public/pages/analytics/tco.php:3`; `USER_GUIDE.md:412,486`; ไม่มี frontend link | ปลอดภัยที่จะ HIDE |
| /asset_registry/oee | PHP stub `public/pages/asset_registry/oee_dashboard.php`; `USER_GUIDE.md:200`; ไม่มี frontend link | ปลอดภัยที่จะ HIDE |
| /asset_registry/plant_map | ไม่มี PHP stub ที่พบ (ค้นใน hide_refs ไม่พบ plant_map refs); ใช้ผ่าน `asset_stats.php?resource=plant_map` ใน `frontend/lib/dashboard-tower.ts:31,44` | ปลอดภัยที่จะ HIDE (ฟีเจอร์ plant_map ยังใช้ผ่าน API) |
| /dashboard/list | ใช้ภายในตัวเอง (router.replace `/dashboard/list?...`) `frontend/app/(dashboard)/dashboard/list/page.tsx:77,174`; i18n/pageLayout | ห้ามลบ route (drill-down); HIDE จากเมนูได้ (ไม่อยู่ในเมนูอยู่แล้ว) |
| /dashboard/my | TV page default `frontend/app/tv/page.tsx:6` (`DEFAULT_PAGES`); re-export `/home` | ห้ามลบ route (TV/LIFF ใช้); HIDE จากเมนูได้ |
| /pm_am/dashboard | i18n/pageLayout list เท่านั้น; ไม่มี frontend link | ปลอดภัยที่จะ HIDE |
| /repair/print | ไม่มี frontend link ที่พบ (view page ใช้ window.print เอง); i18n | ปลอดภัยที่จะ HIDE (พิมพ์ได้จาก /repair/view) |
| /safety/work_permit/create | `frontend/lib/safety.ts:582` (PATHS.create) + list page button `frontend/app/(dashboard)/safety/work_permit/page.tsx:113,209,239` | ห้ามซ่อน route — ปุ่ม "ออกใบใหม่" ใช้; แต่ไม่อยู่ในเมนูอยู่แล้ว (HIDE = ไม่เปลี่ยนแปลง) |
| /spare_parts/reservations | ไม่มี frontend link ที่พบ; i18n/pageLayout | ปลอดภัยที่จะ HIDE |
| /users/leaderboard | ไม่มี frontend link ที่พบ; i18n/pageLayout | ปลอดภัยที่จะ HIDE |

หมายเหตุ: `/safety/work_permit/[id]` (DETAIL) ถูกอ้างผ่าน `PATHS.detail(p.id)` (`frontend/lib/safety.ts`) + list page `onClick`/`Link` — route ต้องคงอยู่. `/reliability/assets/[id]` ถูกอ้างผ่าน `relNavHref` (`frontend/app/(dashboard)/reliability/assets/page.tsx:101,174`).

## B. ข้อเสนอรวมโมดูล (เป้า: Admin ≤50, Foreman ≤20, Operate ≤12, User ≤6 เมนู)

### B1. โมดูลที่ซ้ำ/ใกล้กัน + โครงใหม่ (1 หน้าฮับ + Tab)

| กลุ่มเดิม | หน้าเดิม (จำนวน) | ปัญหาซ้ำ | โครงใหม่ (Hub + Tab) |
|---|---|---|---|
| Reliability + Asset-Reliability + MTBF/MTTR + RCA | 26 | data-quality ซ้ำ 2 หน้า, config ซ้ำ 2, dashboard/overview ซ้ำ, reports ซ้ำ | Reliability Hub: Overview | Asset Reliability | Failure Analysis | RCA | MTBF/MTTR | Config (6 tabs) |
| Calibration | 15 | dashboard/tracking/reports/data-quality แยกหน้า | Calibration Hub: Overview | Instruments | Plans | Schedule | Certificates | Standards/Procedures | OOT | Reports | Config (9 tabs) |
| Spare Parts | 10 | overview/balances/issue_center ทับซ้อน; suppliers แยก | Spare Parts Hub: Stock | Issue Center | Returns | Stock Take | Optimization | Sage Sync (6 tabs) + Suppliers (master) |
| Workforce | 10 | technicians/skills/certifications/training/capacity/shifts/crews/conflicts/mine แยก | Workforce Hub: Technicians | Skills | Certifications | Training | Capacity | Shifts | Crews | Conflicts | Mine (9 tabs) |
| Knowledge | 12 | articles/gaps/reviews/taxonomy/usage แยก | Knowledge Hub: Search | Articles | Gaps | Reviews | Taxonomy | Usage (6 tabs) |
| Settings (sidebar 18) | 18 | settings/menus, permission-diff ซ้ำ; notifications vs settings/notifications ซ้ำ | ตั้งค่าระบบ Hub (Admin) + ข้อมูลหลัก Hub (Manager/Admin) — ดู 01 §8 |
| Analytics & Reports | 12 | analytics/advanced/intelligence/kpi ทับซ้อน | Analytics Hub: KPI | Intelligence | Advanced | Cost | Budget + Reports Hub: Center | Monthly PDF | Export/Import |
| Assets (assets vs asset_registry) | 2 + 10 | /assets (558 บรรทัด) และ /asset_registry (471 บรรทัด) ทับซ้อน | รวมเป็น /asset_registry เดียว (ลบ /assets หรือ redirect) — ไม่แน่ใจว่า /assets ใช้ที่ไหน (incoming=2) |

### B2. Mapping route เดิม → ตำแหน่งใหม่ (ตัวอย่างหลัก)

| Route เดิม | ตำแหน่งใหม่ | Redirect ที่ต้องมี |
|---|---|---|
| /asset-reliability/critical | Reliability Hub → Asset Reliability tab (critical A-D) | 301 /asset-reliability/critical → /asset-reliability?tab=critical |
| /asset-reliability/lifecycle | Reliability Hub → Asset Reliability tab (lifecycle) | 301 |
| /asset-reliability/aging | Reliability Hub → Asset Reliability tab (aging) | 301 |
| /asset-reliability/replacement | Reliability Hub → Asset Reliability tab (replacement) | 301 |
| /asset-reliability/overhaul | Reliability Hub → Asset Reliability tab (overhaul) | 301 |
| /asset-reliability/data-quality | Reliability Hub → Data Quality tab | 301 |
| /asset-reliability/reports | Reliability Hub → Reports tab | 301 |
| /asset-reliability/config | Reliability Hub → Config tab (หรือ ข้อมูลหลัก) | 301 |
| /reliability/failure-modes | Reliability Hub → Failure Analysis tab | 301 |
| /reliability/trend | Reliability Hub → Trend tab | 301 |
| /reliability/weibull | Reliability Hub → Weibull tab | 301 |
| /reliability/bad-actors | Reliability Hub → Bad Actors tab | 301 |
| /reliability/studies | Reliability Hub → Studies tab | 301 |
| /rca | Reliability Hub → RCA tab | 301 |
| /rca/events | Reliability Hub → RCA Events tab | 301 |
| /rca/taxonomy | ข้อมูลหลัก → RCA taxonomy | 301 (route คงเดิม แค่ย้ายเมนู) |
| /mtbf_mttr | Reliability Hub → MTBF/MTTR tab | 301 |
| /mtbf_mttr/production_hours | Reliability Hub → Production Hours tab | 301 |
| /calibration/dashboard | Calibration Hub → Overview tab | 301 |
| /calibration/instruments | Calibration Hub → Instruments tab | 301 |
| /calibration/plans | Calibration Hub → Plans tab | 301 |
| /calibration/schedule | Calibration Hub → Schedule tab | 301 |
| /calibration/certificates | Calibration Hub → Certificates tab | 301 |
| /calibration/standards | ข้อมูลหลัก → Calibration standards | 301 (route คงเดิม) |
| /calibration/procedures | ข้อมูลหลัก → Calibration procedures | 301 (route คงเดิม) |
| /calibration/oot | Calibration Hub → OOT tab | 301 |
| /calibration/reports | Calibration Hub → Reports tab | 301 |
| /calibration/data-quality | Calibration Hub → Data Quality tab | 301 |
| /calibration/tracking | Calibration Hub → Tracking tab | 301 |
| /calibration/po | Calibration Hub → PO tab | 301 |
| /spare_parts/balances | Spare Parts Hub → Stock tab (balances) | 301 |
| /spare_parts/overview | Spare Parts Hub → Overview tab | 301 |
| /spare_parts/returns | Spare Parts Hub → Returns tab | 301 |
| /spare_parts/stock_take | Spare Parts Hub → Stock Take tab | 301 |
| /spare_parts/optimization | Spare Parts Hub → Optimization tab | 301 |
| /spare_parts/sage_shipments | Spare Parts Hub → Sage Shipments tab | 301 |
| /spare_parts/sage_po | Spare Parts Hub → Sage PO tab | 301 |
| /spare_parts/sage_sync | Spare Parts Hub → Sage Sync tab | 301 |
| /workforce/technicians | Workforce Hub → Technicians tab | 301 |
| /workforce/skills | Workforce Hub → Skills tab | 301 |
| /workforce/certifications | Workforce Hub → Certifications tab | 301 |
| /workforce/training | Workforce Hub → Training tab | 301 |
| /workforce/capacity | Workforce Hub → Capacity tab | 301 |
| /workforce/shifts | Workforce Hub → Shifts tab | 301 |
| /workforce/crews | Workforce Hub → Crews tab | 301 |
| /workforce/conflicts | Workforce Hub → Conflicts tab | 301 |
| /workforce/mine | Workforce Hub → Mine tab | 301 |
| /knowledge/search | Knowledge Hub → Search tab | 301 |
| /knowledge/articles | Knowledge Hub → Articles tab | 301 |
| /knowledge/articles/create | Knowledge Hub → Articles tab (create) | 301 |
| /knowledge/gaps | Knowledge Hub → Gaps tab | 301 |
| /knowledge/reviews | Knowledge Hub → Reviews tab | 301 |
| /knowledge/usage | Knowledge Hub → Usage tab | 301 |
| /knowledge/taxonomy | ข้อมูลหลัก → Knowledge taxonomy | 301 (route คงเดิม) |
| /analytics/advanced | Analytics Hub → Advanced tab | 301 |
| /analytics/intelligence | Analytics Hub → Intelligence tab | 301 |
| /analytics/kpi | Analytics Hub → KPI tab | 301 |
| /cost | Analytics Hub → Cost tab | 301 |
| /budget | Analytics Hub → Budget tab | 301 |
| /reports/monthly_pdf | Reports Hub → Monthly PDF tab | 301 |
| /reports/export_excel | Reports Hub → Export tab | 301 |
| /reports/import_excel | Reports Hub → Import tab | 301 |

หมายเหตุ: route เดิมต้องคงอยู่ (ห้ามลบ URL ตาม UI_MIGRATION.md) — ใช้ redirect 301 ไปยัง hub พร้อม query tab. หน้า detail (`[id]`, `[slug]`, `[userId]`, `[entity]`) คง route เดิม (เข้าผ่าน parent).

### B3. เมนูใหม่ต่อ Role (นับจำนวนจริง) + key ที่ต้องเพิ่ม/ลบ/รวม

| Role | เมนูใหม่ (จำนวน) | รายการ (key) |
|---|---:|---|
| 1 Admin | 46 | overview(3), work_orders(9), pm_machines(9), spare_parts(5), safety(1), analytics_reports(5), reliability_rca(3), control_workforce(4), system_settings(6), knowledge(1) |
| 2 Manager | 40 | เหมือน Admin ยกเว้น system_settings บางส่วน (users/roles/pages/editor ไม่ได้) + ข้อมูลหลัก |
| 6 Asst.Manager | 38 | เหมือน Manager ยกเว้น settings/menus, permission-diff |
| 7 Foreman | 20 | overview(3), work_orders(8), pm_machines(7), spare_parts(4), safety(1), analytics_reports(3), reliability_rca(2), control_workforce(3), knowledge(1) |
| 3 Operate | 12 | overview(2), work_orders(4), pm_machines(4), spare_parts(2), safety(1), knowledge(1) |
| 8 Officer | 16 | overview(2), work_orders(3), pm_machines(6), spare_parts(3), analytics_reports(2), knowledge(2) |
| 10 Officer-Read | 16 | เหมือน Officer แต่ read-only (ไม่มี write actions) |
| 5 Viewer | 8 | overview(1), analytics_reports(4), spare_parts(1), knowledge(1), reliability_rca(1) |
| 9 User | 6 | overview(2), work_orders(2: request+tracking), knowledge(1), profile+register+scan |
| 4 (orphan) | 0 | ลบ rows ทั้งหมด |

**Key ที่ต้องเพิ่ม/ลบ/รวมใน menu_permissions:**
- **ลบ (stale, 45 keys)**: iot/alarms, iot/devices, iot/integrations, iot/thresholds, reliability/actions, reliability/asset, reliability/availability, reliability/condition, reliability/cost, reliability/failure, reliability/kpi-registry, reliability/mtbf-mttr, reliability/overview, reliability/pareto, reliability/reports, reliability/strategy, reports/assets, reports/cost, reports/downtime, reports/inspections, reports/mttr-mtbf, reports/pm, reports/report-center, reports/requests, reports/scheduled, reports/sla, reports/spare-parts, reports/technicians, reports/work-orders, safety/actions, safety/dashboard, safety/loto, safety/permits, safety/reports, safety/risk_matrix, safety/stop_work, shutdown/closeout, shutdown/execution, shutdown/planning, shutdown/readiness, shutdown/startup, spare_parts/criticality, spare_parts/warehouses, workforce/reports, workforce/workload
- **รวม (dedupe, 3 hrefs)**: /asset-reliability (2 keys → 1), /contractors (2 → 1), /knowledge/taxonomy (3 → 1)
- **เพิ่ม (hub keys ใหม่)**: reliability/hub, calibration/hub, spare_parts/hub, workforce/hub, knowledge/hub, analytics/hub, reports/hub, settings/system, settings/master (9 keys)
- **Role 4**: ลบ rows ทั้งหมด (20 rows, 12 granted)

### B4. ลดสถานะ repair เหลือ ~8 สถานะ

| สถานะใหม่ | สถานะเดิมที่รวม | ความหมาย |
|---|---|---|
| open | open | เปิดงาน (รับแจ้ง) |
| pending_approval | pending_approval | รออนุมัติ (คำขอแจ้งซ่อม) |
| approved | approved, assigned, accepted | อนุมัติ/จ่ายงานแล้ว (รวม assigned, accepted) |
| in_progress | in_progress, waiting_external, waiting_approval | กำลังดำเนินการ (รวมรอภายนอก/รออนุมัติย่อย) |
| waiting_parts | waiting_parts, pending_parts | รออะไหล่ |
| paused | paused | พักงาน |
| completed | pending_verification, verified, completed, closed, resolved | เสร็จสิ้น (รวมตรวจรับ/ปิด) |
| rejected_cancelled | rejected, cancelled | ปฏิเสธ/ยกเลิก |

**Transition map ที่อนุญาต (แยกตาม Role):**

| จาก → ไป | User/Requester | Operate (ช่าง) | Foreman | Manager/Asst | Admin |
|---|---|---|---|---|---|
| open → pending_approval | ✅ (สร้างคำขอ) | — | — | — | ✅ |
| pending_approval → approved | — | — | — | ✅ | ✅ |
| pending_approval → rejected_cancelled | — | — | — | ✅ | ✅ |
| approved → in_progress | — | ✅ (start) | ✅ | ✅ | ✅ |
| in_progress → waiting_parts | — | ✅ | ✅ | ✅ | ✅ |
| waiting_parts → in_progress | — | ✅ | ✅ | ✅ | ✅ |
| in_progress → paused | — | ✅ | ✅ | ✅ | ✅ |
| paused → in_progress | — | ✅ | ✅ | ✅ | ✅ |
| in_progress → completed | — | ✅ (complete, ต้อง root_cause+signature) | ✅ | ✅ | ✅ |
| completed → approved (reopen) | — | — | — | ✅ | ✅ |
| any → rejected_cancelled | — | — | ✅ (cancel) | ✅ | ✅ |

**กติกา LOTO (อนุมัติได้ Foreman ขึ้นไป):**
- ปัจจุบัน `wp_roles_approve()` (`src/helpers/safety.php:71`) = `[1,2,6,7]` (Admin/Manager/Asst/Foreman) — supervisor step อนุญาต Foreman แล้ว
- แต่ `wp_roles_safety()` (`src/helpers/safety.php:72`) = `[1,2,6]` (ไม่มี Foreman) — step safety ไม่อนุญาต Foreman
- Foreman มี permission `safety: view/create/edit/execute` แต่ไม่มี `approve` (`src/helpers/permissions.php:146`)
- **ข้อเสนอ**: เพิ่ม `approve` ให้ Foreman ใน module `safety` (`src/helpers/permissions.php:146` → `['view','create','edit','approve','execute']`) และให้ `wp_roles_safety()` return `[1,2,6,7]` เพื่อให้ Foreman อนุมัติ LOTO ได้ (ตาม requirement). Admin ยังผ่านทุก step (`src/helpers/safety.php:389`).

## สรุปการเปลี่ยนแปลงที่ต้องทำ (ถ้าอนุมัติ)

1. แก้ `src/helpers/permissions.php:146` (Foreman safety +approve) — ต้องแก้โค้ด (ยังไม่ทำ)
2. แก้ `src/helpers/safety.php:72` (wp_roles_safety +7) — ต้องแก้โค้ด (ยังไม่ทำ)
3. เพิ่ม audit_log ใน repair.php, ApprovalService, spare_issue.php, pm_am.php — ต้องแก้โค้ด
4. แก้ spare stock double-deduct + availability check — ต้องแก้โค้ด
5. เพิ่ม requirePerm defense-in-depth ใน menu_permissions.php POST — ต้องแก้โค้ด
6. สร้าง hub pages + tabs + redirect 301 — ต้องแก้โค้ด (งานใหญ่)
7. ลบ stale menu keys + role 4 rows — SQL (ยังไม่รัน)

## จุด "ไม่แน่ใจ"

- `/assets` (558 บรรทัด) vs `/asset_registry` (471 บรรทัด) ทับซ้อน — incoming ของ `/assets` = 2; ต้องยืนยันว่าใช้ที่ไหน (`frontend/app/(dashboard)/assets/page.tsx`)
- `/settings/notification-prefs` และ `/settings/notification-rules` ไม่มี internal link แต่เป็นฟีเจอร์จริง — ควรเพิ่มลิงก์ ไม่ใช่ HIDE
- Hub + Tab approach ต้องยืนยันกับทีม UX ว่าทำได้ใน Next.js (ไม่ขัด UI_MIGRATION.md)
- การลดสถานะ repair อาจกระทบ reports/KPI ที่ filter ตาม status string — ต้องตรวจ `src/helpers/kpi.php` และ `src/helpers/analytics.php` ที่ใช้ status list
- `/safety/work_permit/create` ไม่อยู่ในเมนูอยู่แล้ว (HIDE = ไม่เปลี่ยนแปลง) — ปุ่มสร้างใช้ `PATHS.create`