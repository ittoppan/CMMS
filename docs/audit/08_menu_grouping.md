# 08 — Menu Grouping (Step 1, รอการยืนยัน)

วันที่: 2026-11-27 | กลุ่ม 12 กลุ่มตามข้อตัดสินใจใหม่
สถานะ: ดำเนินการแล้ว (2026-11-27 → 2026-11-30) — ดู "สถานะสุดท้าย" ท้ายไฟล์

| key | href | ชื่อที่แสดง | กลุ่มใหม่ | ลำดับในกลุ่ม |
|---|---|---|---|---:|
| `dashboard` | `/dashboard` | ศูนย์รวม Dashboard | 1 ภาพรวม | 1 |
| `scan` | `/scan` | สแกน QR | 1 ภาพรวม | 2 |
| `notifications` | `/notifications` | ศูนย์แจ้งเตือน | 1 ภาพรวม | 3 |
| `feedback` | `/feedback` | ส่งความคิดเห็น / แจ้งปัญหา | 1 ภาพรวม | 4 |
| `register` | `/register` | ลงทะเบียนผูกบัญชี LINE | 1 ภาพรวม | 5 |
| `profile` | `/profile` | โปรไฟล์ | 1 ภาพรวม | 6 |
| `workforce` | `/workforce` | กำลังคนและคุณสมบัติ | 10 กำลังคน & ผู้รับเหมา | 1 |
| `workforce/technicians` | `/workforce/technicians` | ข้อมูลช่าง | 10 กำลังคน & ผู้รับเหมา | 2 |
| `workforce/skills` | `/workforce/skills` | ทะเบียนทักษะ | 10 กำลังคน & ผู้รับเหมา | 3 |
| `workforce/certifications` | `/workforce/certifications` | ใบรับรองและสิทธิ์ | 10 กำลังคน & ผู้รับเหมา | 4 |
| `workforce/training` | `/workforce/training` | หลักสูตรและอบรม | 10 กำลังคน & ผู้รับเหมา | 5 |
| `workforce/capacity` | `/workforce/capacity` | ความจุและภาระงาน | 10 กำลังคน & ผู้รับเหมา | 6 |
| `workforce/shifts` | `/workforce/shifts` | กะและการลา | 10 กำลังคน & ผู้รับเหมา | 7 |
| `workforce/crews` | `/workforce/crews` | ทีมงาน | 10 กำลังคน & ผู้รับเหมา | 8 |
| `workforce/conflicts` | `/workforce/conflicts` | มอบหมายงาน (ความพร้อมและการจัดช่าง) | 10 กำลังคน & ผู้รับเหมา | 9 |
| `workforce/mine` | `/workforce/mine` | ข้อมูลของฉัน | 10 กำลังคน & ผู้รับเหมา | 10 |
| `contractor/overview` | `/contractors` | ผู้รับเหมา & งานภายนอก | 10 กำลังคน & ผู้รับเหมา | 11 |
| `contractor` | `/contractors` | ผู้รับเหมา & งานภายนอก | 10 กำลังคน & ผู้รับเหมา | 12 |
| `contractor/work` | `/contractors/work` | งานภายนอก (External Work) | 10 กำลังคน & ผู้รับเหมา | 13 |
| `process_flows` | `/process-flows` | ผังกระบวนการซ่อมบำรุง | 11 เอกสาร & ความรู้ | 1 |
| `forms` | `/forms` | ศูนย์แบบฟอร์ม (F-EN) | 11 เอกสาร & ความรู้ | 2 |
| `manuals` | `/manuals` | คู่มือการใช้งาน | 11 เอกสาร & ความรู้ | 3 |
| `engineering_change/overview` | `/engineering-changes` | Engineering Change (ECR) | 11 เอกสาร & ความรู้ | 4 |
| `document_control/overview` | `/documents` | เอกสารควบคุม (Document Control) | 11 เอกสาร & ความรู้ | 5 |
| `knowledge` | `/knowledge` | ศูนย์ความรู้ (Knowledge Center) | 11 เอกสาร & ความรู้ | 6 |
| `knowledge/search` | `/knowledge/search` | ค้นหาความรู้ | 11 เอกสาร & ความรู้ | 7 |
| `knowledge/articles` | `/knowledge/articles` | บทความความรู้ | 11 เอกสาร & ความรู้ | 8 |
| `knowledge/articles/create` | `/knowledge/articles/create` | เขียนบทความใหม่ | 11 เอกสาร & ความรู้ | 9 |
| `knowledge/gaps` | `/knowledge/gaps` | ช่องว่างความรู้ | 11 เอกสาร & ความรู้ | 10 |
| `knowledge/reviews` | `/knowledge/reviews` | งานทบทวนความรู้ | 11 เอกสาร & ความรู้ | 11 |
| `knowledge/categories` | `/knowledge/taxonomy` | หมวดหมู่ความรู้ | 11 เอกสาร & ความรู้ | 12 |
| `knowledge/tags` | `/knowledge/taxonomy` | แท็กความรู้ | 11 เอกสาร & ความรู้ | 13 |
| `knowledge/usage` | `/knowledge/usage` | สถิติการใช้งาน | 11 เอกสาร & ความรู้ | 14 |
| `knowledge/config` | `/knowledge/taxonomy` | ตั้งค่าศูนย์ความรู้ | 11 เอกสาร & ความรู้ | 15 |
| `forms/designer` | `/forms/designer` | ออกแบบแบบฟอร์มดิจิทัล | 12 ระบบ & ตั้งค่า | 1 |
| `notifications/history` | `/notifications/history` | ประวัติการส่ง LINE | 12 ระบบ & ตั้งค่า | 2 |
| `roles` | `/roles` | บทบาท & สิทธิ์ | 12 ระบบ & ตั้งค่า | 3 |
| `system_health` | `/settings/health` | สุขภาพระบบ (มอนิเตอร์) | 12 ระบบ & ตั้งค่า | 4 |
| `settings/notifications` | `/settings/notifications` | รูปแบบการแจ้งเตือน LINE | 12 ระบบ & ตั้งค่า | 5 |
| `users` | `/users` | ผู้ใช้งานระบบ | 12 ระบบ & ตั้งค่า | 6 |
| `audit_log` | `/audit-log` | บันทึกการตรวจสอบ | 12 ระบบ & ตั้งค่า | 7 |
| `settings` | `/settings` | ตั้งค่าทั้งหมด | 12 ระบบ & ตั้งค่า | 8 |
| `editor/builder` | `/editor/builder` | สร้างหน้าเว็บ (Visual Builder) | 12 ระบบ & ตั้งค่า | 9 |
| `pages` | `/pages` | หน้าเว็บที่สร้างเอง | 12 ระบบ & ตั้งค่า | 10 |
| `repair` | `/repair` | ใบสั่งงานซ่อมทั้งหมด | 2 งานซ่อม | 1 |
| `field` | `/field` | โหมดภาคสนาม | 2 งานซ่อม | 2 |
| `repair/workload` | `/repair/workload` | ภาระงานช่าง | 2 งานซ่อม | 3 |
| `repair/request` | `/repair/request` | ฟอร์มแจ้งซ่อมด่วน | 2 งานซ่อม | 4 |
| `repair/assign` | `/repair/assign` | มอบหมายงาน | 2 งานซ่อม | 5 |
| `repair/my_tasks` | `/repair/my_tasks` | งานซ่อมของฉัน | 2 งานซ่อม | 6 |
| `repair/tracking` | `/repair/tracking` | ติดตามงานซ่อม | 2 งานซ่อม | 7 |
| `repair/kanban` | `/repair/kanban` | Kanban Board | 2 งานซ่อม | 8 |
| `repair/history` | `/repair/history` | ประวัติงานซ่อม | 2 งานซ่อม | 9 |
| `supervisor` | `/supervisor` | คิวงานหัวหน้างาน | 2 งานซ่อม | 10 |
| `supervisor/queue` | `/supervisor/queue` | คิวงานทั้งหมด | 2 งานซ่อม | 11 |
| `supervisor/review` | `/supervisor/review` | ทบทวนคำขอแจ้งซ่อม | 2 งานซ่อม | 12 |
| `supervisor/plan` | `/supervisor/plan` | วางแผน & จัดตาราง | 2 งานซ่อม | 13 |
| `supervisor/verify` | `/supervisor/verify` | ตรวจรับงาน (Verify) | 2 งานซ่อม | 14 |
| `approval` | `/approval` | ศูนย์อนุมัติเอกสาร | 2 งานซ่อม | 15 |
| `pm_am` | `/pm_am` | ตารางแผน PM | 3 PM & ตรวจเช็ค | 1 |
| `pm_am/calendar` | `/pm_am/calendar` | ปฏิทิน PM/AM | 3 PM & ตรวจเช็ค | 2 |
| `pm_am/create` | `/pm_am/create` | สร้างแผน PM | 3 PM & ตรวจเช็ค | 3 |
| `pm_am/batch_schedule` | `/pm_am/batch_schedule` | สร้างแผนแบบกลุ่ม | 3 PM & ตรวจเช็ค | 4 |
| `pm_am/checksheet` | `/pm_am/checksheet` | ทำเช็คชีท PM | 3 PM & ตรวจเช็ค | 5 |
| `inspections` | `/inspections` | ตรวจเช็ครอบ (Checklist) | 3 PM & ตรวจเช็ค | 6 |
| `inspections/templates` | `/inspections/templates` | จัดการ Template ตรวจ | 3 PM & ตรวจเช็ค | 7 |
| `inspections/run` | `/inspections/run` | ทำเช็คลิสต์ทันที | 3 PM & ตรวจเช็ค | 8 |
| `planning` | `/planning` | ศูนย์วางแผนซ่อมบำรุง | 3 PM & ตรวจเช็ค | 9 |
| `planning/calendar` | `/planning/calendar` | ตารางวางแผนงาน (เดือน) | 3 PM & ตรวจเช็ค | 10 |
| `field/plan` | `/field/plan` | แผนงานของฉัน | 3 PM & ตรวจเช็ค | 11 |
| `shutdown` | `/shutdown` | ศูนย์หยุดเครื่อง & Turnaround | 3 PM & ตรวจเช็ค | 12 |
| `asset_registry` | `/asset_registry` | ทะเบียนเครื่องจักร | 4 เครื่องจักร | 1 |
| `qr-sheet` | `/qr-sheet` | QR Sheet เครื่องจักร | 4 เครื่องจักร | 2 |
| `asset_registry/bom_tree` | `/asset_registry/bom_tree` | BOM Tree ชิ้นส่วน | 4 เครื่องจักร | 3 |
| `asset_registry/criticality` | `/asset_registry/criticality` | ลำดับความสำคัญ A/B/C | 4 เครื่องจักร | 4 |
| `equipment_borrowing` | `/equipment_borrowing` | ยืม-คืนอุปกรณ์ | 5 คลังอะไหล่ | 1 |
| `spare_parts` | `/spare_parts` | คลังสต็อกอะไหล่ | 5 คลังอะไหล่ | 2 |
| `spare_parts/overview` | `/spare_parts/overview` | ภาพรวมสต็อก & การเบิก | 5 คลังอะไหล่ | 3 |
| `suppliers` | `/suppliers` | ผู้ผลิต & คะแนนผู้ขาย | 5 คลังอะไหล่ | 4 |
| `spare_parts/balances` | `/spare_parts/balances` | ยอดคงเหลืออะไหล่ | 5 คลังอะไหล่ | 5 |
| `spare_parts/returns` | `/spare_parts/returns` | สต็อกอะไหล่คืนซาก | 5 คลังอะไหล่ | 6 |
| `spare_parts/stock_take` | `/spare_parts/stock_take` | นับสต็อกจริง | 5 คลังอะไหล่ | 7 |
| `spare_parts/issue_center` | `/spare_parts/issue_center` | ศูนย์เบิก-จ่าย | 5 คลังอะไหล่ | 8 |
| `spare_parts/sage_shipments` | `/spare_parts/sage_shipments` | Sage 300 I/C Shipments | 5 คลังอะไหล่ | 9 |
| `spare_parts/sage_po` | `/spare_parts/sage_po` | รับอะไหล่จาก PO | 5 คลังอะไหล่ | 10 |
| `spare_parts/optimization` | `/spare_parts/optimization` | AI EOQ & Dead Stock | 5 คลังอะไหล่ | 11 |
| `spare_parts/sage_sync` | `/spare_parts/sage_sync` | ซิงค์สต็อก Sage 300 | 5 คลังอะไหล่ | 12 |
| `safety/work_permit` | `/safety/work_permit` | ใบอนุญาตทำงานเสี่ยง (PTW) | 6 ความปลอดภัย | 1 |
| `analytics` | `/analytics` | Data Warehouse & BI | 7 รายงาน & วิเคราะห์ | 1 |
| `analytics/kpi` | `/analytics/kpi` | KPI | 7 รายงาน & วิเคราะห์ | 2 |
| `andon-board` | `/andon-board` | จอ Andon TV (โรงงาน) | 7 รายงาน & วิเคราะห์ | 3 |
| `reports/monthly_pdf` | `/reports/monthly_pdf` | รายงาน PDF ผู้บริหาร | 7 รายงาน & วิเคราะห์ | 4 |
| `reports` | `/reports` | ศูนย์รวมรายงาน | 7 รายงาน & วิเคราะห์ | 5 |
| `reports/import_excel` | `/reports/import_excel` | นำเข้า Excel | 7 รายงาน & วิเคราะห์ | 6 |
| `reports/export_excel` | `/reports/export_excel` | Export Excel / CSV | 7 รายงาน & วิเคราะห์ | 7 |
| `iot/monitor` | `/iot/monitor` | IoT Sensor Monitor | 7 รายงาน & วิเคราะห์ | 8 |
| `iot/condition` | `/iot/condition` | สภาพเครื่องจักร (IoT) | 7 รายงาน & วิเคราะห์ | 9 |
| `cost` | `/cost` | ศูนย์วิเคราะห์ต้นทุน | 7 รายงาน & วิเคราะห์ | 10 |
| `budget` | `/budget` | จัดการงบประมาณ | 7 รายงาน & วิเคราะห์ | 11 |
| `asset_reliability` | `/asset-reliability` | ความน่าเชื่อถือเครื่องจักร | 8 ความน่าเชื่อถือ & RCA | 1 |
| `asset_reliability/dashboard` | `/asset-reliability` | แดชบอร์ด Reliability | 8 ความน่าเชื่อถือ & RCA | 2 |
| `asset_reliability/critical` | `/asset-reliability/critical` | เครื่องวิกฤต (A–D) | 8 ความน่าเชื่อถือ & RCA | 3 |
| `asset_reliability/lifecycle` | `/asset-reliability/lifecycle` | วงจรชีวิตเครื่องจักร | 8 ความน่าเชื่อถือ & RCA | 4 |
| `asset_reliability/aging` | `/asset-reliability/aging` | เครื่องเก่า / อายุการใช้งาน | 8 ความน่าเชื่อถือ & RCA | 5 |
| `asset_reliability/replacement` | `/asset-reliability/replacement` | แผนเปลี่ยนชิ้นส่วน | 8 ความน่าเชื่อถือ & RCA | 6 |
| `asset_reliability/overhaul` | `/asset-reliability/overhaul` | แผนยกเครื่อง (Overhaul) | 8 ความน่าเชื่อถือ & RCA | 7 |
| `asset_reliability/data-quality` | `/asset-reliability/data-quality` | คุณภาพข้อมูลเครื่องจักร | 8 ความน่าเชื่อถือ & RCA | 8 |
| `asset_reliability/reports` | `/asset-reliability/reports` | รายงาน Reliability | 8 ความน่าเชื่อถือ & RCA | 9 |
| `asset_reliability/config` | `/asset-reliability/config` | ตั้งค่า Reliability | 8 ความน่าเชื่อถือ & RCA | 10 |
| `rca` | `/rca` | วิเคราะห์ความเสียหาย | 8 ความน่าเชื่อถือ & RCA | 11 |
| `rca/events` | `/rca/events` | เหตุการณ์ความเสียหาย | 8 ความน่าเชื่อถือ & RCA | 12 |
| `rca/taxonomy` | `/rca/taxonomy` | จัดการหมวดความเสียหาย | 8 ความน่าเชื่อถือ & RCA | 13 |
| `reliability` | `/reliability` | ภาพรวมความเสียหาย | 8 ความน่าเชื่อถือ & RCA | 14 |
| `reliability/assets` | `/reliability/assets` | ตารางความเสียหายรายเครื่อง | 8 ความน่าเชื่อถือ & RCA | 15 |
| `reliability/failure-modes` | `/reliability/failure-modes` | การวิเคราะห์โหมดการเสีย | 8 ความน่าเชื่อถือ & RCA | 16 |
| `reliability/trend` | `/reliability/trend` | แนวโน้มตามเวลา | 8 ความน่าเชื่อถือ & RCA | 17 |
| `reliability/weibull` | `/reliability/weibull` | การวิเคราะห์ Weibull | 8 ความน่าเชื่อถือ & RCA | 18 |
| `reliability/bad-actors` | `/reliability/bad-actors` | Bad Actors | 8 ความน่าเชื่อถือ & RCA | 19 |
| `reliability/pm-effectiveness` | `/reliability/pm-effectiveness` | ประสิทธิผลแผน PM | 8 ความน่าเชื่อถือ & RCA | 20 |
| `reliability/growth` | `/reliability/growth` | การเติบโต & ต้นทุน | 8 ความน่าเชื่อถือ & RCA | 21 |
| `reliability/studies` | `/reliability/studies` | งานวิจัยเชิงวิศวกรรม | 8 ความน่าเชื่อถือ & RCA | 22 |
| `reliability/data-quality` | `/reliability/data-quality` | คุณภาพข้อมูล | 8 ความน่าเชื่อถือ & RCA | 23 |
| `reliability/config` | `/reliability/config` | ตั้งค่าความเสียหาย | 8 ความน่าเชื่อถือ & RCA | 24 |
| `mtbf_mttr` | `/mtbf_mttr` | วิเคราะห์ MTBF/MTTR | 8 ความน่าเชื่อถือ & RCA | 25 |
| `calibration` | `/calibration` | สอบเทียบเครื่องมือวัด | 9 สอบเทียบ | 1 |
| `calibration/instruments` | `/calibration/instruments` | เครื่องมือวัด (Instrument Master) | 9 สอบเทียบ | 2 |
| `calibration/plans` | `/calibration/plans` | แผนสอบเทียบ | 9 สอบเทียบ | 3 |
| `calibration/schedule` | `/calibration/schedule` | ตารางสอบเทียบ | 9 สอบเทียบ | 4 |
| `calibration/dashboard` | `/calibration/dashboard` | แดชบอร์ดสอบเทียบ | 9 สอบเทียบ | 5 |
| `calibration/standards` | `/calibration/standards` | มาตรฐานอ้างอิง | 9 สอบเทียบ | 6 |
| `calibration/procedures` | `/calibration/procedures` | ขั้นตอนสอบเทียบ | 9 สอบเทียบ | 7 |
| `calibration/certificates` | `/calibration/certificates` | ใบรับรองสอบเทียบ | 9 สอบเทียบ | 8 |
| `calibration/oot` | `/calibration/oot` | OOT / นอกเกณฑ์ | 9 สอบเทียบ | 9 |
| `calibration/reports` | `/calibration/reports` | รายงานสอบเทียบ | 9 สอบเทียบ | 10 |
| `calibration/data-quality` | `/calibration/data-quality` | คุณภาพข้อมูลสอบเทียบ | 9 สอบเทียบ | 11 |
| `calibration/mobile` | `/calibration/mobile` | สอบเทียบบนมือถือ | 9 สอบเทียบ | 12 |
| `calibration/config` | `/calibration/config` | ตั้งค่าสอบเทียบ | 9 สอบเทียบ | 13 |
| `calibration/calendar` | `/calibration/calendar` | ปฏิทินสอบเทียบ | 9 สอบเทียบ | 14 |
| `calibration/po` | `/calibration/po` | PO งานสอบเทียบ | 9 สอบเทียบ | 15 |
| `calibration/tracking` | `/calibration/tracking` | ติดตามงานสอบเทียบ | 9 สอบเทียบ | 16 |

## จำนวนต่อกลุ่ม

| กลุ่ม | จำนวน key |
|---|---:|
| 1 ภาพรวม | 6 |
| 10 กำลังคน & ผู้รับเหมา | 13 |
| 11 เอกสาร & ความรู้ | 15 |
| 12 ระบบ & ตั้งค่า | 10 |
| 2 งานซ่อม | 15 |
| 3 PM & ตรวจเช็ค | 12 |
| 4 เครื่องจักร | 4 |
| 5 คลังอะไหล่ | 12 |
| 6 ความปลอดภัย | 1 |
| 7 รายงาน & วิเคราะห์ | 11 |
| 8 ความน่าเชื่อถือ & RCA | 25 |
| 9 สอบเทียบ | 16 |
| **รวม** | **140** |

## หมายเหตุ
- 3 href ที่มี key ซ้ำ (`/asset-reliability` ×2, `/contractors` ×2, `/knowledge/taxonomy` ×3) คง key ทุกตัวไว้ (ไม่ลบ) เพื่อไม่ให้สิทธิ์หาย; จัดกลุ่ม/ลำดับใหม่เท่านั้น.
- `/equipment_borrowing` จัดเข้ากลุ่ม 5 คลังอะไหล่ ตามข้อตัดสินใจ.
- `profile, register, scan, feedback` จัดเข้ากลุ่ม 1 ภาพรวม.
- กลุ่ม 12 เฉพาะรายการที่ระบุ; ที่เหลือจัดตามหน้าที่จริง.

หยุดรอการยืนยัน — ยังไม่แก้ไฟล์ใด ๆ.
## ข้อตัดสินใจปรับ (ยืนยันแล้ว)

### ลำดับกลุ่ม 12 (ระบบ & ตั้งค่า)
settings, users, roles, audit_log, system_health, settings/notifications, notifications/history, pages, editor/builder, forms/designer

### ลำดับกลุ่ม 5 (คลังอะไหล่)
spare_parts, spare_parts/overview, spare_parts/balances, spare_parts/issue_center, spare_parts/returns, spare_parts/stock_take, suppliers, spare_parts/sage_po, spare_parts/sage_shipments, spare_parts/sage_sync, spare_parts/optimization, equipment_borrowing

### ลำดับกลุ่ม 2 (งานซ่อม)
repair/request, repair/my_tasks, repair, repair/assign, repair/kanban, repair/tracking, field, supervisor/review, supervisor/verify, supervisor, supervisor/queue, supervisor/plan, approval, repair/history, repair/workload

### รายการใน sidebar-nav.tsx แต่ไม่มีใน menu_catalog.php (12 รายการ)

visibility ควบคุมจาก `perm` ใน sidebar-nav.tsx (map ไปยัง key ที่มีใน catalog) → ตรวจ `menu_permissions.is_granted` ของ key นั้นต่อ role. ไม่มี key ใหม่ใน menu_permissions (ใช้ key ที่มีอยู่).

| href (sidebar) | perm (key ที่ใช้) | กลุ่มใหม่ที่เสนอ | ความคุม visibility |
|---|---|---|---|
| `/alert-center` | `notifications` | 1 ภาพรวม | perm=notifications → menu_permissions key 'notifications' |
| `/predictive-maintenance` | `pm_am` | 3 PM & ตรวจเช็ค | perm=pm_am |
| `/facility-layout` | `asset_registry` | 4 เครื่องจักร | perm=asset_registry |
| `/spare-reorder` | `spare_parts` | 5 คลังอะไหล่ | perm=spare_parts |
| `/analytics/intelligence` | `analytics` | 7 รายงาน & วิเคราะห์ | perm=analytics |
| `/analytics/advanced` | `analytics` | 7 รายงาน & วิเคราะห์ | perm=analytics |
| `/mtbf_mttr/production_hours` | `mtbf_mttr` | 8 ความน่าเชื่อถือ & RCA | perm=mtbf_mttr |
| `/settings/menus` | `settings` | 12 ระบบ & ตั้งค่า | perm=settings |
| `/settings/services` | `settings` | 12 ระบบ & ตั้งค่า | perm=settings |
| `/settings/pwa` | `settings` | 12 ระบบ & ตั้งค่า | perm=settings |
| `/settings/design` | `settings` | 12 ระบบ & ตั้งค่า | perm=settings |
| `/settings/repair-options` | `settings` | 12 ระบบ & ตั้งค่า | perm=settings (label ไม่มี labelKey — ใช้ label ตรง) |

หมายเหตุ: 4 key ใน catalog ที่ไม่มีใน sidebar (`/scan`, `/calibration/calendar`, `/iot/condition`, `/profile`) — แสดงผ่าน bottom nav หรือ direct link; คง key เดิม (ไม่ลบ).

รอการยืนยันรายการ sidebar-only ก่อนแก้ส่วนนี้ (ห้ามเพิ่ม key ใหม่ใน menu_permissions).

## สถานะสุดท้าย (2026-11-30)

| งาน | commit | สถานะ |
|---|---|---|
| จัดกลุ่ม 12 หมวด (`menu_catalog.php` + `sidebar-nav.tsx` + i18n) | `b54d109f`, `d073bbe7` | ✅ อยู่บน `origin/main` |
| ปุ่มติ๊ก/ล้างทั้งกลุ่มต่อ Role ใน `/settings/menus` | `8161f547` | ✅ |
| SettingsShell + ห่อหน้า roles/users/audit-log/notifications | `6433e62e`, `3370fcfe`, `fdca7f65`, `193b9177`, `43513db7`, `c7a3d18f` | สร้างแล้ว **ลบออก** ที่ `93a0a772` |
| คืน sub-links 5 ตัวใน sidebar | `93a0a772` | ✅ |
| ลิงก์ส่วนตัวใน `/profile` | `490d8562` | ✅ |
| ย้าย KPI lookback (30/90/180) + PM reminder cooldown เป็น setting | `44244b63` | ✅ ค่า default เท่าเดิม |
| ตรวจ build | — | ✅ `tsc --noEmit` 0 errors, `next build` ผ่าน |

หมายเหตุ:
- `/settings` landing ไม่ต้องแก้ — topic cards เดิมเมื่อ `activeTopic === null` ทำหน้าที่เป็นหน้าสรุปอยู่แล้ว; editor เดิมไม่ถูกแตะ
- `menu_permissions`, key เมนู, route, `route-perms.ts` — ไม่ถูกแก้
- `settings/menus` แสดง 12 กลุ่มตาม `section` ใน `menu_catalog.php`
- รายการ sidebar-only 12 รายการ (ตารางด้านบน) ยังใช้ `perm` เดิม ไม่มี key ใหม่ใน `menu_permissions`
- KPI lookback / PM reminder cooldown: อ่านจากตาราง `settings` แล้ว (fallback = default เดิม); การแสดงในหน้า `/settings` ต้องเพิ่มแถวในตาราง `settings` ก่อน (ยังไม่ได้เขียน migration)
