# 07 — Menu & Settings Redesign Plan (วางแผนเท่านั้น)

วันที่: 2026-11-27 | อ้างอิง: `docs/audit/00_inventory.json`, `01`-`05`, `PROJECT_CONTEXT.md`, `docs/UI_MIGRATION.md`
สถานะ: วางแผนเท่านั้น — ยังไม่แก้โค้ด/DB/menu_permissions

## A1. โครงเมนูปัจจุบันถูกกำหนดที่ไหน

- `src/menu_catalog.php` (บรรทัด 9-141): array ของ `['key','href','label','section']` — เป็น source of truth ของเมนู (140 items, 136 unique hrefs). `section` = ชื่อกลุ่ม (ไทย) ที่แสดงใน /settings/menus.
- `frontend/components/dashboard/sidebar-nav.tsx`: กำหนด 12 กลุ่ม (`nav.overview`, `nav.work_orders`, `nav.planning`, `nav.pm_machines`, `nav.calibration`, `nav.parts_external`, `nav.supervisor`, `nav.workforce`, `nav.analytics_reports`, `nav.reliability`, `nav.knowledge_ops`, `nav.system`) พร้อม items (href+labelKey+icon+perm) — 144 items. กลุ่ม/ลำดับ/ไอคอนกำหนดที่นี่ (บรรทัด 1-360).
- `src/bottom_nav_catalog.php`: meta items 25 + role defaults 11 — ปุ่มล่าง (mobile) แยกจาก sidebar.
- `/settings/menus` (`frontend/app/(dashboard)/settings/menus/page.tsx`, 722 บรรทัด): อ่าน `menu_catalog.php` ผ่าน API `menu_permissions.php` (GET) → แสดง key/section/href + checkbox ต่อ role. การเปลี่ยนกลุ่มใน `menu_catalog.php` (section) จะสะท้อนที่หน้านี้ทันที (section เป็นข้อมูลที่ API ส่งกลับ). แต่ sidebar-nav.tsx ใช้กลุ่มของตัวเอง (titleKey) ไม่อ่าน section จาก catalog — ดังนั้นถ้าเปลี่ยน grouping ต้องแก้ทั้ง 2 ที่ให้สอดคล้อง (`src/menu_catalog.php` section + `sidebar-nav.tsx` groups).
- หมายเหตุ: `menu_permissions` เก็บ `menu_key` (ไม่มี leading slash) + `is_granted` ต่อ role — ไม่เก็บกลุ่ม. ดังนั้นการย้ายกลุ่มไม่กระทบสิทธิ์ (ห้ามแก้ menu_permissions ตามข้อห้าม).

## A2. หมวดหมู่ใหม่ (9 กลุ่ม)

1. ภาพรวม — 2. งานซ่อม — 3. PM & เครื่องจักร — 4. คลังอะไหล่ — 5. ความปลอดภัย — 6. วิเคราะห์ & รายงาน — 7. ความน่าเชื่อถือ & RCA — 8. ควบคุมงาน & กำลังคน — 9. ระบบ & ตั้งค่า

## A3. Mapping ทุก key เมนู (140 items)

| key | href | ชื่อที่แสดง (label) | กลุ่มเดิม (sidebar) | กลุ่มใหม่ |
|---|---|---|---|---|
| `dashboard` | `/dashboard` | ศูนย์รวม Dashboard | nav.overview | 1 ภาพรวม (ลำดับ 1) |
| `notifications` | `/notifications` | ศูนย์แจ้งเตือน | nav.overview | 1 ภาพรวม (ลำดับ 2) |
| `repair/my_tasks` | `/repair/my_tasks` | งานซ่อมของฉัน | nav.overview | 1 ภาพรวม (ลำดับ 3) |
| `approval` | `/approval` | ศูนย์อนุมัติเอกสาร | nav.work_orders | 2 งานซ่อม (ลำดับ 1) |
| `field` | `/field` | โหมดภาคสนาม | nav.work_orders | 2 งานซ่อม (ลำดับ 2) |
| `repair` | `/repair` | ใบสั่งงานซ่อมทั้งหมด | nav.work_orders | 2 งานซ่อม (ลำดับ 3) |
| `repair/assign` | `/repair/assign` | มอบหมายงาน | nav.work_orders | 2 งานซ่อม (ลำดับ 4) |
| `repair/history` | `/repair/history` | ประวัติงานซ่อม | nav.work_orders | 2 งานซ่อม (ลำดับ 5) |
| `repair/kanban` | `/repair/kanban` | Kanban Board | nav.work_orders | 2 งานซ่อม (ลำดับ 6) |
| `repair/request` | `/repair/request` | ฟอร์มแจ้งซ่อมด่วน | nav.work_orders | 2 งานซ่อม (ลำดับ 7) |
| `repair/tracking` | `/repair/tracking` | ติดตามงานซ่อม | nav.work_orders | 2 งานซ่อม (ลำดับ 8) |
| `repair/workload` | `/repair/workload` | ภาระงานช่าง | nav.work_orders | 2 งานซ่อม (ลำดับ 9) |
| `asset_registry` | `/asset_registry` | ทะเบียนเครื่องจักร | nav.pm_machines | 3 PM & เครื่องจักร (ลำดับ 1) |
| `asset_registry/bom_tree` | `/asset_registry/bom_tree` | BOM Tree ชิ้นส่วน | nav.pm_machines | 3 PM & เครื่องจักร (ลำดับ 2) |
| `asset_registry/criticality` | `/asset_registry/criticality` | ลำดับความสำคัญ A/B/C | nav.pm_machines | 3 PM & เครื่องจักร (ลำดับ 3) |
| `asset_reliability` | `/asset-reliability` | ความน่าเชื่อถือเครื่องจักร | nav.pm_machines | 3 PM & เครื่องจักร (ลำดับ 4) |
| `asset_reliability/aging` | `/asset-reliability/aging` | เครื่องเก่า / อายุการใช้งาน | nav.pm_machines | 3 PM & เครื่องจักร (ลำดับ 5) |
| `asset_reliability/config` | `/asset-reliability/config` | ตั้งค่า Reliability | nav.pm_machines | 3 PM & เครื่องจักร (ลำดับ 6) |
| `asset_reliability/critical` | `/asset-reliability/critical` | เครื่องวิกฤต (A–D) | nav.pm_machines | 3 PM & เครื่องจักร (ลำดับ 7) |
| `asset_reliability/dashboard` | `/asset-reliability` | แดชบอร์ด Reliability | nav.pm_machines | 3 PM & เครื่องจักร (ลำดับ 8) |
| `asset_reliability/data-quality` | `/asset-reliability/data-quality` | คุณภาพข้อมูลเครื่องจักร | nav.pm_machines | 3 PM & เครื่องจักร (ลำดับ 9) |
| `asset_reliability/lifecycle` | `/asset-reliability/lifecycle` | วงจรชีวิตเครื่องจักร | nav.pm_machines | 3 PM & เครื่องจักร (ลำดับ 10) |
| `asset_reliability/overhaul` | `/asset-reliability/overhaul` | แผนยกเครื่อง (Overhaul) | nav.pm_machines | 3 PM & เครื่องจักร (ลำดับ 11) |
| `asset_reliability/replacement` | `/asset-reliability/replacement` | แผนเปลี่ยนชิ้นส่วน | nav.pm_machines | 3 PM & เครื่องจักร (ลำดับ 12) |
| `asset_reliability/reports` | `/asset-reliability/reports` | รายงาน Reliability | nav.pm_machines | 3 PM & เครื่องจักร (ลำดับ 13) |
| `calibration` | `/calibration` | สอบเทียบเครื่องมือวัด | nav.calibration | 3 PM & เครื่องจักร (ลำดับ 14) |
| `calibration/certificates` | `/calibration/certificates` | ใบรับรองสอบเทียบ | nav.calibration | 3 PM & เครื่องจักร (ลำดับ 15) |
| `calibration/config` | `/calibration/config` | ตั้งค่าสอบเทียบ | nav.calibration | 3 PM & เครื่องจักร (ลำดับ 16) |
| `calibration/dashboard` | `/calibration/dashboard` | แดชบอร์ดสอบเทียบ | nav.calibration | 3 PM & เครื่องจักร (ลำดับ 17) |
| `calibration/data-quality` | `/calibration/data-quality` | คุณภาพข้อมูลสอบเทียบ | nav.calibration | 3 PM & เครื่องจักร (ลำดับ 18) |
| `calibration/instruments` | `/calibration/instruments` | เครื่องมือวัด (Instrument Master) | nav.calibration | 3 PM & เครื่องจักร (ลำดับ 19) |
| `calibration/mobile` | `/calibration/mobile` | สอบเทียบบนมือถือ | nav.calibration | 3 PM & เครื่องจักร (ลำดับ 20) |
| `calibration/oot` | `/calibration/oot` | OOT / นอกเกณฑ์ | nav.calibration | 3 PM & เครื่องจักร (ลำดับ 21) |
| `calibration/plans` | `/calibration/plans` | แผนสอบเทียบ | nav.calibration | 3 PM & เครื่องจักร (ลำดับ 22) |
| `calibration/po` | `/calibration/po` | PO งานสอบเทียบ | nav.calibration | 3 PM & เครื่องจักร (ลำดับ 23) |
| `calibration/procedures` | `/calibration/procedures` | ขั้นตอนสอบเทียบ | nav.calibration | 3 PM & เครื่องจักร (ลำดับ 24) |
| `calibration/reports` | `/calibration/reports` | รายงานสอบเทียบ | nav.calibration | 3 PM & เครื่องจักร (ลำดับ 25) |
| `calibration/schedule` | `/calibration/schedule` | ตารางสอบเทียบ | nav.calibration | 3 PM & เครื่องจักร (ลำดับ 26) |
| `calibration/standards` | `/calibration/standards` | มาตรฐานอ้างอิง | nav.calibration | 3 PM & เครื่องจักร (ลำดับ 27) |
| `calibration/tracking` | `/calibration/tracking` | ติดตามงานสอบเทียบ | nav.calibration | 3 PM & เครื่องจักร (ลำดับ 28) |
| `qr-sheet` | `/qr-sheet` | QR Sheet เครื่องจักร | nav.pm_machines | 3 PM & เครื่องจักร (ลำดับ 29) |
| `contractor` | `/contractors` | ผู้รับเหมา & งานภายนอก | nav.parts_external | 4 คลังอะไหล่ (ลำดับ 1) |
| `contractor/overview` | `/contractors` | ผู้รับเหมา & งานภายนอก | nav.parts_external | 4 คลังอะไหล่ (ลำดับ 2) |
| `contractor/work` | `/contractors/work` | งานภายนอก (External Work) | nav.parts_external | 4 คลังอะไหล่ (ลำดับ 3) |
| `equipment_borrowing` | `/equipment_borrowing` | ยืม-คืนอุปกรณ์ | nav.parts_external | 4 คลังอะไหล่ (ลำดับ 4) |
| `spare_parts` | `/spare_parts` | คลังสต็อกอะไหล่ | nav.parts_external | 4 คลังอะไหล่ (ลำดับ 5) |
| `spare_parts/balances` | `/spare_parts/balances` | ยอดคงเหลืออะไหล่ | nav.parts_external | 4 คลังอะไหล่ (ลำดับ 6) |
| `spare_parts/issue_center` | `/spare_parts/issue_center` | ศูนย์เบิก-จ่าย | nav.parts_external | 4 คลังอะไหล่ (ลำดับ 7) |
| `spare_parts/optimization` | `/spare_parts/optimization` | AI EOQ & Dead Stock | nav.parts_external | 4 คลังอะไหล่ (ลำดับ 8) |
| `spare_parts/overview` | `/spare_parts/overview` | ภาพรวมสต็อก & การเบิก | nav.parts_external | 4 คลังอะไหล่ (ลำดับ 9) |
| `spare_parts/returns` | `/spare_parts/returns` | สต็อกอะไหล่คืนซาก | nav.parts_external | 4 คลังอะไหล่ (ลำดับ 10) |
| `spare_parts/sage_po` | `/spare_parts/sage_po` | รับอะไหล่จาก PO | nav.parts_external | 4 คลังอะไหล่ (ลำดับ 11) |
| `spare_parts/sage_shipments` | `/spare_parts/sage_shipments` | Sage 300 I/C Shipments | nav.parts_external | 4 คลังอะไหล่ (ลำดับ 12) |
| `spare_parts/sage_sync` | `/spare_parts/sage_sync` | ซิงค์สต็อก Sage 300 | nav.parts_external | 4 คลังอะไหล่ (ลำดับ 13) |
| `spare_parts/stock_take` | `/spare_parts/stock_take` | นับสต็อกจริง | nav.parts_external | 4 คลังอะไหล่ (ลำดับ 14) |
| `suppliers` | `/suppliers` | ผู้ผลิต & คะแนนผู้ขาย | nav.parts_external | 4 คลังอะไหล่ (ลำดับ 15) |
| `safety/work_permit` | `/safety/work_permit` | ใบอนุญาตทำงานเสี่ยง (PTW) | nav.knowledge_ops | 5 ความปลอดภัย (ลำดับ 1) |
| `analytics` | `/analytics` | Data Warehouse & BI | nav.analytics_reports | 6 วิเคราะห์ & รายงาน (ลำดับ 1) |
| `analytics/kpi` | `/analytics/kpi` | KPI | nav.analytics_reports | 6 วิเคราะห์ & รายงาน (ลำดับ 2) |
| `andon-board` | `/andon-board` | จอ Andon TV (โรงงาน) | nav.analytics_reports | 6 วิเคราะห์ & รายงาน (ลำดับ 3) |
| `budget` | `/budget` | จัดการงบประมาณ | nav.analytics_reports | 6 วิเคราะห์ & รายงาน (ลำดับ 4) |
| `cost` | `/cost` | ศูนย์วิเคราะห์ต้นทุน | nav.analytics_reports | 6 วิเคราะห์ & รายงาน (ลำดับ 5) |
| `document_control/overview` | `/documents` | เอกสารควบคุม (Document Control) | nav.knowledge_ops | 6 วิเคราะห์ & รายงาน (ลำดับ 6) |
| `engineering_change/overview` | `/engineering-changes` | Engineering Change (ECR) | nav.knowledge_ops | 6 วิเคราะห์ & รายงาน (ลำดับ 7) |
| `iot/monitor` | `/iot/monitor` | IoT Sensor Monitor | nav.analytics_reports | 6 วิเคราะห์ & รายงาน (ลำดับ 8) |
| `knowledge` | `/knowledge` | ศูนย์ความรู้ (Knowledge Center) | nav.knowledge_ops | 6 วิเคราะห์ & รายงาน (ลำดับ 9) |
| `knowledge/articles` | `/knowledge/articles` | บทความความรู้ | nav.knowledge_ops | 6 วิเคราะห์ & รายงาน (ลำดับ 10) |
| `knowledge/articles/create` | `/knowledge/articles/create` | เขียนบทความใหม่ | nav.knowledge_ops | 6 วิเคราะห์ & รายงาน (ลำดับ 11) |
| `knowledge/categories` | `/knowledge/taxonomy` | หมวดหมู่ความรู้ | nav.knowledge_ops | 6 วิเคราะห์ & รายงาน (ลำดับ 12) |
| `knowledge/config` | `/knowledge/taxonomy` | ตั้งค่าศูนย์ความรู้ | nav.knowledge_ops | 6 วิเคราะห์ & รายงาน (ลำดับ 13) |
| `knowledge/gaps` | `/knowledge/gaps` | ช่องว่างความรู้ | nav.knowledge_ops | 6 วิเคราะห์ & รายงาน (ลำดับ 14) |
| `knowledge/reviews` | `/knowledge/reviews` | งานทบทวนความรู้ | nav.knowledge_ops | 6 วิเคราะห์ & รายงาน (ลำดับ 15) |
| `knowledge/search` | `/knowledge/search` | ค้นหาความรู้ | nav.knowledge_ops | 6 วิเคราะห์ & รายงาน (ลำดับ 16) |
| `knowledge/tags` | `/knowledge/taxonomy` | แท็กความรู้ | nav.knowledge_ops | 6 วิเคราะห์ & รายงาน (ลำดับ 17) |
| `knowledge/usage` | `/knowledge/usage` | สถิติการใช้งาน | nav.knowledge_ops | 6 วิเคราะห์ & รายงาน (ลำดับ 18) |
| `manuals` | `/manuals` | คู่มือการใช้งาน | nav.knowledge_ops | 6 วิเคราะห์ & รายงาน (ลำดับ 19) |
| `reports` | `/reports` | ศูนย์รวมรายงาน | nav.analytics_reports | 6 วิเคราะห์ & รายงาน (ลำดับ 20) |
| `reports/export_excel` | `/reports/export_excel` | Export Excel / CSV | nav.analytics_reports | 6 วิเคราะห์ & รายงาน (ลำดับ 21) |
| `reports/import_excel` | `/reports/import_excel` | นำเข้า Excel | nav.analytics_reports | 6 วิเคราะห์ & รายงาน (ลำดับ 22) |
| `reports/monthly_pdf` | `/reports/monthly_pdf` | รายงาน PDF ผู้บริหาร | nav.analytics_reports | 6 วิเคราะห์ & รายงาน (ลำดับ 23) |
| `mtbf_mttr` | `/mtbf_mttr` | วิเคราะห์ MTBF/MTTR | nav.reliability | 7 ความน่าเชื่อถือ & RCA (ลำดับ 1) |
| `rca` | `/rca` | วิเคราะห์ความเสียหาย | nav.reliability | 7 ความน่าเชื่อถือ & RCA (ลำดับ 2) |
| `rca/events` | `/rca/events` | เหตุการณ์ความเสียหาย | nav.reliability | 7 ความน่าเชื่อถือ & RCA (ลำดับ 3) |
| `rca/taxonomy` | `/rca/taxonomy` | จัดการหมวดความเสียหาย | nav.reliability | 7 ความน่าเชื่อถือ & RCA (ลำดับ 4) |
| `reliability` | `/reliability` | ภาพรวมความเสียหาย | nav.reliability | 7 ความน่าเชื่อถือ & RCA (ลำดับ 5) |
| `reliability/assets` | `/reliability/assets` | ตารางความเสียหายรายเครื่อง | nav.reliability | 7 ความน่าเชื่อถือ & RCA (ลำดับ 6) |
| `reliability/bad-actors` | `/reliability/bad-actors` | Bad Actors | nav.reliability | 7 ความน่าเชื่อถือ & RCA (ลำดับ 7) |
| `reliability/config` | `/reliability/config` | ตั้งค่าความเสียหาย | nav.reliability | 7 ความน่าเชื่อถือ & RCA (ลำดับ 8) |
| `reliability/data-quality` | `/reliability/data-quality` | คุณภาพข้อมูล | nav.reliability | 7 ความน่าเชื่อถือ & RCA (ลำดับ 9) |
| `reliability/failure-modes` | `/reliability/failure-modes` | การวิเคราะห์โหมดการเสีย | nav.reliability | 7 ความน่าเชื่อถือ & RCA (ลำดับ 10) |
| `reliability/growth` | `/reliability/growth` | การเติบโต & ต้นทุน | nav.reliability | 7 ความน่าเชื่อถือ & RCA (ลำดับ 11) |
| `reliability/pm-effectiveness` | `/reliability/pm-effectiveness` | ประสิทธิผลแผน PM | nav.reliability | 7 ความน่าเชื่อถือ & RCA (ลำดับ 12) |
| `reliability/studies` | `/reliability/studies` | งานวิจัยเชิงวิศวกรรม | nav.reliability | 7 ความน่าเชื่อถือ & RCA (ลำดับ 13) |
| `reliability/trend` | `/reliability/trend` | แนวโน้มตามเวลา | nav.reliability | 7 ความน่าเชื่อถือ & RCA (ลำดับ 14) |
| `reliability/weibull` | `/reliability/weibull` | การวิเคราะห์ Weibull | nav.reliability | 7 ความน่าเชื่อถือ & RCA (ลำดับ 15) |
| `field/plan` | `/field/plan` | แผนงานของฉัน | nav.planning | 8 ควบคุมงาน & กำลังคน (ลำดับ 1) |
| `inspections` | `/inspections` | ตรวจเช็ครอบ (Checklist) | nav.planning | 8 ควบคุมงาน & กำลังคน (ลำดับ 2) |
| `inspections/run` | `/inspections/run` | ทำเช็คลิสต์ทันที | nav.planning | 8 ควบคุมงาน & กำลังคน (ลำดับ 3) |
| `inspections/templates` | `/inspections/templates` | จัดการ Template ตรวจ | nav.planning | 8 ควบคุมงาน & กำลังคน (ลำดับ 4) |
| `planning` | `/planning` | ศูนย์วางแผนซ่อมบำรุง | nav.planning | 8 ควบคุมงาน & กำลังคน (ลำดับ 5) |
| `planning/calendar` | `/planning/calendar` | ตารางวางแผนงาน (เดือน) | nav.planning | 8 ควบคุมงาน & กำลังคน (ลำดับ 6) |
| `pm_am` | `/pm_am` | ตารางแผน PM | nav.planning | 8 ควบคุมงาน & กำลังคน (ลำดับ 7) |
| `pm_am/batch_schedule` | `/pm_am/batch_schedule` | สร้างแผนแบบกลุ่ม | nav.planning | 8 ควบคุมงาน & กำลังคน (ลำดับ 8) |
| `pm_am/calendar` | `/pm_am/calendar` | ปฏิทิน PM/AM | nav.planning | 8 ควบคุมงาน & กำลังคน (ลำดับ 9) |
| `pm_am/checksheet` | `/pm_am/checksheet` | ทำเช็คชีท PM | nav.planning | 8 ควบคุมงาน & กำลังคน (ลำดับ 10) |
| `pm_am/create` | `/pm_am/create` | สร้างแผน PM | nav.planning | 8 ควบคุมงาน & กำลังคน (ลำดับ 11) |
| `process_flows` | `/process-flows` | ผังกระบวนการซ่อมบำรุง | nav.planning | 8 ควบคุมงาน & กำลังคน (ลำดับ 12) |
| `shutdown` | `/shutdown` | ศูนย์หยุดเครื่อง & Turnaround | nav.planning | 8 ควบคุมงาน & กำลังคน (ลำดับ 13) |
| `supervisor` | `/supervisor` | คิวงานหัวหน้างาน | nav.supervisor | 8 ควบคุมงาน & กำลังคน (ลำดับ 14) |
| `supervisor/plan` | `/supervisor/plan` | วางแผน & จัดตาราง | nav.supervisor | 8 ควบคุมงาน & กำลังคน (ลำดับ 15) |
| `supervisor/queue` | `/supervisor/queue` | คิวงานทั้งหมด | nav.supervisor | 8 ควบคุมงาน & กำลังคน (ลำดับ 16) |
| `supervisor/review` | `/supervisor/review` | ทบทวนคำขอแจ้งซ่อม | nav.supervisor | 8 ควบคุมงาน & กำลังคน (ลำดับ 17) |
| `supervisor/verify` | `/supervisor/verify` | ตรวจรับงาน (Verify) | nav.supervisor | 8 ควบคุมงาน & กำลังคน (ลำดับ 18) |
| `workforce` | `/workforce` | กำลังคนและคุณสมบัติ | nav.workforce | 8 ควบคุมงาน & กำลังคน (ลำดับ 19) |
| `workforce/capacity` | `/workforce/capacity` | ความจุและภาระงาน | nav.workforce | 8 ควบคุมงาน & กำลังคน (ลำดับ 20) |
| `workforce/certifications` | `/workforce/certifications` | ใบรับรองและสิทธิ์ | nav.workforce | 8 ควบคุมงาน & กำลังคน (ลำดับ 21) |
| `workforce/conflicts` | `/workforce/conflicts` | มอบหมายงาน (ความพร้อมและการจัดช่าง) | nav.workforce | 8 ควบคุมงาน & กำลังคน (ลำดับ 22) |
| `workforce/crews` | `/workforce/crews` | ทีมงาน | nav.workforce | 8 ควบคุมงาน & กำลังคน (ลำดับ 23) |
| `workforce/mine` | `/workforce/mine` | ข้อมูลของฉัน | nav.workforce | 8 ควบคุมงาน & กำลังคน (ลำดับ 24) |
| `workforce/shifts` | `/workforce/shifts` | กะและการลา | nav.workforce | 8 ควบคุมงาน & กำลังคน (ลำดับ 25) |
| `workforce/skills` | `/workforce/skills` | ทะเบียนทักษะ | nav.workforce | 8 ควบคุมงาน & กำลังคน (ลำดับ 26) |
| `workforce/technicians` | `/workforce/technicians` | ข้อมูลช่าง | nav.workforce | 8 ควบคุมงาน & กำลังคน (ลำดับ 27) |
| `workforce/training` | `/workforce/training` | หลักสูตรและอบรม | nav.workforce | 8 ควบคุมงาน & กำลังคน (ลำดับ 28) |
| `audit_log` | `/audit-log` | บันทึกการตรวจสอบ | nav.system | 9 ระบบ & ตั้งค่า (ลำดับ 1) |
| `calibration/calendar` | `/calibration/calendar` | ปฏิทินสอบเทียบ | (ไม่อยู่ใน sidebar) | 9 ระบบ & ตั้งค่า (ลำดับ 2) |
| `editor/builder` | `/editor/builder` | สร้างหน้าเว็บ (Visual Builder) | nav.system | 9 ระบบ & ตั้งค่า (ลำดับ 3) |
| `feedback` | `/feedback` | ส่งความคิดเห็น / แจ้งปัญหา | nav.system | 9 ระบบ & ตั้งค่า (ลำดับ 4) |
| `forms` | `/forms` | ศูนย์แบบฟอร์ม (F-EN) | nav.system | 9 ระบบ & ตั้งค่า (ลำดับ 5) |
| `forms/designer` | `/forms/designer` | ออกแบบแบบฟอร์มดิจิทัล | nav.system | 9 ระบบ & ตั้งค่า (ลำดับ 6) |
| `iot/condition` | `/iot/condition` | สภาพเครื่องจักร (IoT) | (ไม่อยู่ใน sidebar) | 9 ระบบ & ตั้งค่า (ลำดับ 7) |
| `notifications/history` | `/notifications/history` | ประวัติการส่ง LINE | nav.system | 9 ระบบ & ตั้งค่า (ลำดับ 8) |
| `pages` | `/pages` | หน้าเว็บที่สร้างเอง | nav.system | 9 ระบบ & ตั้งค่า (ลำดับ 9) |
| `profile` | `/profile` | โปรไฟล์ | (ไม่อยู่ใน sidebar) | 9 ระบบ & ตั้งค่า (ลำดับ 10) |
| `register` | `/register` | ลงทะเบียนผูกบัญชี LINE | nav.system | 9 ระบบ & ตั้งค่า (ลำดับ 11) |
| `roles` | `/roles` | บทบาท & สิทธิ์ | nav.system | 9 ระบบ & ตั้งค่า (ลำดับ 12) |
| `scan` | `/scan` | สแกน QR | (ไม่อยู่ใน sidebar) | 9 ระบบ & ตั้งค่า (ลำดับ 13) |
| `settings` | `/settings` | ตั้งค่าทั้งหมด | nav.system | 9 ระบบ & ตั้งค่า (ลำดับ 14) |
| `settings/notifications` | `/settings/notifications` | รูปแบบการแจ้งเตือน LINE | nav.system | 9 ระบบ & ตั้งค่า (ลำดับ 15) |
| `system_health` | `/settings/health` | สุขภาพระบบ (มอนิเตอร์) | nav.system | 9 ระบบ & ตั้งค่า (ลำดับ 16) |
| `users` | `/users` | ผู้ใช้งานระบบ | nav.system | 9 ระบบ & ตั้งค่า (ลำดับ 17) |

หมายเหตุ: 3 href ที่ซ้ำ (dedupe keys) — `/asset-reliability` (2 keys), `/contractors` (2 keys), `/knowledge/taxonomy` (3 keys) — ถ้ารวม key จะทำให้สิทธิ์เดิมหายได้. วิธีที่ไม่ทำให้สิทธิ์หาย: คง key ทุกตัวไว้ (ไม่ลบ) แต่จัดกลุ่ม/ลำดับใหม่เท่านั้น; หรือถ้าต้องรวม ให้ migrates granted rows ของ key เก่าไป key ใหม่ก่อน (เขียนเป็น .sql รอรัน) — ยังไม่ทำในงานนี้.

## A4. Bottom nav (มือถือ) ควรเปลี่ยนอย่างไร

- `src/bottom_nav_catalog.php` กำหนด meta items (25) + role defaults (11). ปุ่มล่างควรสะท้อน 9 กลุ่มใหม่: ภาพรวม, งานซ่อม, PM, อะไหล่, ความปลอดภัย, รายงาน, ... แต่ bottom nav มีที่ว่างจำกัด (4-5 ปุ่ม).
- ข้อเสนอ: คงปุ่มหลัก 4-5 ตัว (Dashboard, Repair, PM, Spare, More) โดย 'More' เปิด drawer แสดงกลุ่มที่เหลือ. ไม่เปลี่ยน key/role defaults ในงานนี้ (ห้ามแก้ข้อมูล).

## A5. รายการไฟล์ที่ต้องแก้ (ถ้าลงมือ) และความเสี่ยง

| ไฟล์ | การแก้ | ความเสี่ยง |
|---|---|---|
| `src/menu_catalog.php` | เปลี่ยน `section` ของแต่ละ item ให้ตรงกลุ่มใหม่ | ต่ำ — section เป็นข้อมูลแสดงผล |
| `frontend/components/dashboard/sidebar-nav.tsx` | จัด 12 กลุ่ม → 9 กลุ่ม, เปลี่ยน titleKey/ลำดับ/ไอคอน | กลาง — ต้องให้สอดคล้องกับ menu_catalog |
| `src/bottom_nav_catalog.php` | ปรับ meta/defaults (ถ้าจำเป็น) | ต่ำ |
| `frontend/app/(dashboard)/settings/menus/page.tsx` | อาจต้องปรับการแสดงกลุ่ม | ต่ำ (อ่าน section จาก API) |
| `frontend/lib/route-perm-map.ts`, `route-perms.ts` | ตรวจสอบว่า permission resolver ยังทำงาน (ไม่เปลี่ยน route) | กลาง |

## B. ออกแบบหน้าตั้งค่าใหม่ (Settings Hub)

### B1. หน้าตั้งค่า/config/master data ที่มีอยู่ (25 routes จาก 01 §4)

อ้างอิง `docs/audit/01_pages_menu_settings_audit.md` §4: /asset-reliability/config, /calibration/config, /forms/designer, /inspections/templates, /knowledge/taxonomy, /notifications, /notifications/history, /rca/taxonomy, /reliability/config, /roles, /roles/create, /roles/edit, /settings, /settings/design, /settings/health, /settings/master/[entity], /settings/menus, /settings/notification-prefs, /settings/notification-rules, /settings/notifications, /settings/permission-diff, /settings/push, /settings/pwa, /settings/repair-options, /settings/services.

### B2. โครง Settings Hub (หน้าเดียว + เมนูซ้าย 5 ส่วน)

ใช้ `PageHeader` + layout 2 คอลัมน์ (sidebar เมนูซ้าย + content ขวา) ตามดีไซน์ที่มี. แสดงเฉพาะส่วนที่ผู้ใช้มีสิทธิ์ (ใช้ `canPerm`/`perm_allowed` เดิม).

1. **ระบบ**: ข้อมูลองค์กร/โรงงาน (company/branding), แจ้งเตือน (LINE/อีเมล/กฎ), PWA, เชื่อมต่อ (Sage), สุขภาพระบบ, services, design
2. **ผู้ใช้และสิทธิ์**: users, roles, เมนู/สิทธิ์เมนู (/settings/menus), permission-diff, audit-log
3. **ข้อมูลหลัก**: /settings/master/[entity] (19 entity), repair-options, taxonomy (knowledge/rca), calibration standards/procedures, asset_registry/criticality, inspections/templates
4. **ตั้งค่าโมดูล**: config ของแต่ละโมดูล (SLA งานซ่อม, อะไหล่ Min/Max, PM, calibration, reliability, forms designer)
5. **ส่วนตัว**: notification-prefs, push, โปรไฟล์, เปลี่ยนรหัสผ่าน

### B3. Mapping route เดิม → ตำแหน่งใหม่

| Route เดิม | ตำแหน่งใหม่ใน Hub | ต้อง redirect? |
|---|---|---|
| /settings | Hub root (landing) | ไม่ |
| /settings/design | ระบบ → Design | ไม่ (ลิงก์เข้ามา) |
| /settings/health | ระบบ → สุขภาพระบบ | ไม่ |
| /settings/menus | ผู้ใช้และสิทธิ์ → เมนู/สิทธิ์ | ไม่ |
| /settings/notification-prefs | ส่วนตัว → การแจ้งเตือน | ไม่ (เพิ่มลิงก์จาก /profile) |
| /settings/notification-rules | ระบบ → แจ้งเตือน (กฎ) | ไม่ |
| /settings/notifications | ระบบ → แจ้งเตือน (LINE/อีเมล) | ไม่ |
| /settings/permission-diff | ผู้ใช้และสิทธิ์ → permission-diff | ไม่ |
| /settings/push | ส่วนตัว → Push | ไม่ |
| /settings/pwa | ระบบ → PWA | ไม่ |
| /settings/repair-options | ข้อมูลหลัก → ตัวเลือกแจ้งซ่อม | ไม่ (ย้ายเมนูเท่านั้น) |
| /settings/services | ระบบ → Services | ไม่ |
| /settings/master/[entity] | ข้อมูลหลัก → [entity] | ไม่ |
| /roles | ผู้ใช้และสิทธิ์ → Roles | ไม่ |
| /users | ผู้ใช้และสิทธิ์ → Users | ไม่ |
| /audit-log | ผู้ใช้และสิทธิ์ → Audit Log | ไม่ |
| /notifications | ระบบ → แจ้งเตือน (ศูนย์) | ไม่ |
| /notifications/history | ระบบ → ประวัติ LINE | ไม่ |
| /forms/designer | ตั้งค่าโมดูล → Forms Designer | ไม่ |
| /pages | ระบบ → Pages | ไม่ |
| /editor/builder | ระบบ → Editor/Builder | ไม่ |
| /asset-reliability/config | ตั้งค่าโมดูล → Reliability Config (ลิงก์เข้ามา) | ไม่ (route คงเดิม) |
| /calibration/config | ตั้งค่าโมดูล → Calibration Config (ลิงก์เข้ามา) | ไม่ |
| /reliability/config | ตั้งค่าโมดูล → Reliability Config (ลิงก์เข้ามา) | ไม่ |
| /inspections/templates | ข้อมูลหลัก → Templates | ไม่ |
| /knowledge/taxonomy | ข้อมูลหลัก → Knowledge taxonomy | ไม่ |
| /rca/taxonomy | ข้อมูลหลัก → RCA taxonomy | ไม่ |

หน้าตั้งค่าที่กระจายในโมดูลอื่น (/asset-reliability/config, /calibration/config, /reliability/config) จะ **ลิงก์เข้ามา** ที่ Hub (ไม่ redirect) — route คงเดิมตาม UI_MIGRATION.md.

### B4. Settings ที่ฝังในโค้ด/.env ควรย้ายมาเป็นค่าที่แก้ได้ (เสนอเท่านั้น)

| ค่า | ที่พบ | สถานะปัจจุบัน | ข้อเสนอ |
|---|---|---|---|
| SLA ตาม priority | settings_defaults.php + settings table (sla_hours_*) | ✅ เป็น setting | คงเดิม |
| Escalation/SLA risk hours | settings (escalation_hours, planning_sla_risk_hours) | ✅ | คงเดิม |
| Session timeout / max login | settings (session_timeout_mins, max_login_attempts) | ✅ | คงเดิม |
| LINE/Telegram/Teams token | settings + env fallback | ✅ | คงเดิม |
| Min/Max stock, reorder point | spare_parts (master data) | ✅ | คงเดิม |
| Calibration alert days | settings (calibration_alert_days) | ✅ | คงเดิม |
| Contractor 30/60/90-day thresholds | hardcoded ใน contractor.php | ❌ hardcoded | ย้ายเป็น setting |
| PM reminder 20h window | settings `pm_reminder_cooldown_hours` (default 20) | ✅ เป็น setting แล้ว (2026-11-30) | คงเดิม |
| IoT condition 24h window | hardcoded ใน iot_condition.php | ❌ hardcoded | ย้ายเป็น setting |
| KPI lookback 30/90/180 วัน | settings `kpi_mttr_lookback_days` / `kpi_sla_lookback_days` / `kpi_health_lookback_days` / `kpi_mtbf_lookback_days` (default 30/30/90/180) | ✅ เป็น setting แล้ว (2026-11-30) | คงเดิม |

### B5. Wireframe แบบข้อความ (Settings Hub)

```
+-------------------------------------------------------------+
| PageHeader: ตั้งค่าระบบ                                    |
+------------------+------------------------------------------+
| [เมนูซ้าย]       | [Content]                                |
| 1 ระบบ           |  ┌─ ข้อมูลองค์กร ──────────────────────┐ |
|   - ข้อมูลองค์กร  |  │ ชื่อบริษัท: [____]  ที่อยู่: [____] │ |
|   - แจ้งเตือน     |  │ เลขภาษี: [____]   โทร: [____]       │ |
|   - PWA           |  └──────────────────────────────────────┘ |
|   - Sage          |  ┌─ แจ้งเตือน ─────────────────────────┐ |
|   - สุขภาพระบบ    |  │ LINE token [****]  Email [____]      │ |
|   - Services      |  │ Web Push [on/off]  Teams [____]      │ |
|   - Design        |  └──────────────────────────────────────┘ |
| 2 ผู้ใช้และสิทธิ์ |                                          |
| 3 ข้อมูลหลัก     |  (แสดงเฉพาะส่วนที่มีสิทธิ์)               |
| 4 ตั้งค่าโมดูล   |                                          |
| 5 ส่วนตัว        |                                          |
+------------------+------------------------------------------+
```

หน้าย่อยสำคัญ 2 หน้า:
- `/settings/menus` (722 บรรทัด): คงโครงเดิม — แสดง key/section/href + checkbox ต่อ role + bottom nav. ใช้ `ListToolbar` + `PageHeader`.
- `/settings/master/[entity]` (423 บรรทัด): คง CRUD generic; เพิ่มลิงก์จาก Hub (เมนูซ้าย).

### B6. เมนูใหม่ที่ต้องเพิ่ม (ร่าง SQL — ยังไม่รัน)

```sql
-- ร่าง SQL: เพิ่ม key ใหม่สำหรับ Settings Hub (granted=0 ทุก Role)
-- ห้ามรันบน DB จริงจนกว่าจะอนุมัติ
INSERT INTO menu_permissions (role_id, menu_key, is_granted) VALUES
  (1,'settings/hub',0),(2,'settings/hub',0),(3,'settings/hub',0),(5,'settings/hub',0),
  (6,'settings/hub',0),(7,'settings/hub',0),(8,'settings/hub',0),(9,'settings/hub',0),(10,'settings/hub',0);
-- หมายเหตุ: key ใหม่ต้องเพิ่มใน src/menu_catalog.php ด้วย (section='ระบบ & ตั้งค่า')
-- และใน frontend/components/dashboard/sidebar-nav.tsx (group nav.system)
```
หมายเหตุ: ถ้าไม่ต้องการ key ใหม่ สามารถใช้ `/settings` เดิมเป็น Hub โดยไม่เพิ่ม key (แนะนำ — ลดความเสี่ยง).

## C. แผนลงมือเป็นขั้น (เรียงจากเสี่ยงต่ำ → สูง)

| ขั้น | งาน | ไฟล์ที่แก้ | ความเสี่ยง | วิธีทดสอบ |
|---|---|---|---|---|
| 1 | จัดกลุ่มเมนู: แก้ `section` ใน `src/menu_catalog.php` + `sidebar-nav.tsx` groups | src/menu_catalog.php, frontend/components/dashboard/sidebar-nav.tsx | ต่ำ | เปิด /settings/menus และ sidebar — กลุ่ม/ลำดับถูกต้อง, ไม่มี href ซ้ำ |
| 2 | เพิ่มลิงก์ Hub: หน้า /settings เพิ่มเมนูซ้าย 5 ส่วน (ใช้ PageHeader/ListToolbar) | frontend/app/(dashboard)/settings/page.tsx | ต่ำ | แต่ละส่วนแสดงเฉพาะที่มีสิทธิ์ |
| 3 | ย้ายเมนู config/taxonomy ไปกลุ่ม "ข้อมูลหลัก" (ไม่เปลี่ยน route) | src/menu_catalog.php (section) | ต่ำ | เมนูแสดงในกลุ่มใหม่, route เดิมยังทำงาน |
| 4 | เพิ่ม redirect 307 จาก route เดิมที่ย้าย (ถ้ามี) — ใช้ next.config redirects หรือ middleware | frontend/next.config.* หรือ middleware | กลาง | เข้า route เดิม → 307 ไป route ใหม่ |
| 5 | ย้าย settings ที่ฝังในโค้ดมาเป็นค่าใน DB (SLA/Min/Max/token) — เพิ่ม key ใน settings_defaults + UI | src/config/settings_defaults.php + frontend | กลาง | แก้ค่าใน /settings → มีผลกับ workflow |
| 6 | รวมหน้าที่ซ้ำ (Hub+Tab) — เช่น Reliability, Calibration, Spare Parts | frontend/app/(dashboard)/* | สูง | ทุก tab ทำงาน, redirect 307 ทำงาน, ไม่มีหน้า 404 |

แต่ละขั้น commit แยกได้และย้อนกลับได้ (git revert).

## คำถามที่ต้องให้ผมตัดสิน (หยุดรอ)

- 1. อนุมัติ 9 กลุ่มตาม A2 หรือปรับ (เช่น แยก 'ความรู้' เป็นกลุ่มที่ 10)?
- 2. ใช้ `/settings` เดิมเป็น Hub โดยไม่เพิ่ม key ใหม่ (แนะนำ) หรือเพิ่ม `settings/hub`?
- 3. หน้าที่ย้าย (เช่น /asset-reliability/config) ให้ redirect 307 หรือคง route + เพิ่มลิงก์ใน Hub เท่านั้น?
- 4. รายการ settings ที่ฝังในโค้ด (B4) ให้ย้ายเป็น setting ทั้งหมด หรือเฉพาะ SLA/Min/Max?
- 5. bottom nav: ใช้ 4 ปุ่ม + 'More' drawer หรือคงเดิม?
- 6. ยอมให้แก้ `src/menu_catalog.php` section และ `sidebar-nav.tsx` พร้อมกัน (ต้องสอดคล้อง) หรือแก้ที่เดียว?

## จุด "ไม่แน่ใจ"

- `src/menu_catalog.php` section ใช้ชื่อไทย — sidebar-nav.tsx ใช้ titleKey (i18n key) — ต้อง map ให้ตรงกัน (ไม่แน่ใจว่า /settings/menus ใช้ section จาก catalog หรือ titleKey จาก sidebar).
- `frontend/lib/route-perm-map.ts` และ `route-perms.ts` อาจมี grouping ของ route ที่ต้องอัปเดต (ไม่ได้ inspect ครบทุกไฟล์).
- จำนวน item ในกลุ่มใหม่ (B3) เป็นการประมาณ — ต้องนับจริงหลังจัดกลุ่ม.
- ไม่แน่ใจว่า `/assets` และ `/asset_registry` จะรวมได้ (incoming 2) — ต้องตรวจสอบก่อน.

หยุดรอ — ไม่เริ่มแก้โค้ดเอง.