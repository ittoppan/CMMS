# 01 — Pages, Menus & Settings Audit

อ้างอิงตัวเลขจาก `docs/audit/00_inventory.json` (สร้างด้วย `tmp/audit_inventory.php` อ่านอย่างเดียว)
วันที่: 2026-11-27 | โปรเจกต์: CMMS-TPT (C:\inetpub\wwwroot\cmms-tpt)

## 0. สรุปตัวเลข (จาก inventory)

| รายการ | จำนวน |
|---|---:|
| `page.tsx` ทั้งหมด | 263 |
| API PHP (`public/api/v1`) | 114 |
| menu_catalog items / unique hrefs | 140 / 136 |
| sidebar items / unique hrefs / groups | 144 / 144 / 12 |
| bottom_nav meta items / role defaults | 25 / 11 |
| roles | 9 |
| menu_permissions rows | 1511 |
| PHP pages (ทั้งหมด stub 302) | 150 / 150 |
| Orphans (ไม่มีลิงก์ภายในแบบ static) | 29 |
| catalog duplicate hrefs | 3 |
| broken catalog/sidebar hrefs | 0 / 0 |

## 1. การสำรวจทุกหน้า (Page survey)

ความหมายของคอลัมน์: **อยู่ในเมนู?** = อยู่ใน `menu_catalog.php` (CAT) หรือ sidebar-nav (SIDE) หรือ bottom-nav meta (BOT). **Role** = role_id ที่ได้สิทธิ์ key นั้น (1=Admin,2=Manager,3=Operate,5=Viewer,6=Asst.Manager,7=Foreman,8=Officer,9=User,10=Officer-Read). **สถานะ** = ACTIVE / ORPHAN / REDIRECT-SHIM / RE-EXPORT / LIFF-STANDALONE / DETAIL (เข้าถึงผ่าน parent). **ข้อเสนอ** = KEEP / MERGE / HIDE / DELETE.

### โมดูล: `alert-center` (1 หน้า)

| Route | ชื่อหน้า | โมดูล | API (หลัก) | อยู่ในเมนู? | Role | สถานะ | ข้อเสนอ | เหตุผล |
|---|---|---|---|---|---|---|---|---|
| `/alert-center` | alert-center | alert-center | 5 endpoint(s) | SIDE | — | ACTIVE | KEEP |  |

### โมดูล: `analytics` (6 หน้า)

| Route | ชื่อหน้า | โมดูล | API (หลัก) | อยู่ในเมนู? | Role | สถานะ | ข้อเสนอ | เหตุผล |
|---|---|---|---|---|---|---|---|---|
| `/analytics` | คลังข้อมูลและ BI | analytics | 4 endpoint(s) | CAT+SIDE+BOT | 1,2,5,6 | ACTIVE | KEEP |  |
| `/analytics/advanced` | วิเคราะห์เจาะลึก | analytics | 3 endpoint(s) | SIDE | — | ACTIVE | KEEP |  |
| `/analytics/esg_carbon` | esg_carbon | analytics | 3 endpoint(s) | — | — | ORPHAN | HIDE | ไม่มีลิงก์ภายใน; ฟีเจอร์ซ้ำกับ /analytics/intelligence หรือ plant_map ใน asset_stats |
| `/analytics/intelligence` | ศูนย์วิเคราะห์อัจฉริยะ | analytics | 4 endpoint(s) | SIDE | — | ACTIVE | KEEP |  |
| `/analytics/kpi` | แดชบอร์ด KPI ผู้บริหาร | analytics | 4 endpoint(s) | CAT+SIDE+BOT | 1,2,5,6,8,10 | ACTIVE | KEEP |  |
| `/analytics/tco` | tco | analytics | 3 endpoint(s) | — | — | ORPHAN | HIDE | ไม่มีลิงก์ภายใน; ฟีเจอร์ซ้ำกับ /analytics/intelligence หรือ plant_map ใน asset_stats |

### โมดูล: `andon-board` (1 หน้า)

| Route | ชื่อหน้า | โมดูล | API (หลัก) | อยู่ในเมนู? | Role | สถานะ | ข้อเสนอ | เหตุผล |
|---|---|---|---|---|---|---|---|---|
| `/andon-board` | บอร์ด Andon สถานะโรงงาน | andon-board | 8 endpoint(s) | CAT+SIDE | 1,2,5,6 | ACTIVE | KEEP |  |

### โมดูล: `approval` (2 หน้า)

| Route | ชื่อหน้า | โมดูล | API (หลัก) | อยู่ในเมนู? | Role | สถานะ | ข้อเสนอ | เหตุผล |
|---|---|---|---|---|---|---|---|---|
| `/approval` | ศูนย์อนุมัติเอกสาร | approval | 4 endpoint(s) | CAT+SIDE+BOT | 1,2,6,7 | ACTIVE | KEEP |  |
| `/approval/center` | จัดการขั้นตอนการอนุมัติ | approval | 4 endpoint(s) | — | — | ORPHAN | DELETE | ซ้ำกับ /approval (render เดียวกัน) |

### โมดูล: `asset-reliability` (10 หน้า)

| Route | ชื่อหน้า | โมดูล | API (หลัก) | อยู่ในเมนู? | Role | สถานะ | ข้อเสนอ | เหตุผล |
|---|---|---|---|---|---|---|---|---|
| `/asset-reliability` | Reliability & Lifecycle | asset-reliability | 5 endpoint(s) | CAT+SIDE | 1,2,6,8,10 | ACTIVE | KEEP (dedupe keys) | href ซ้ำใน menu_catalog หลาย key — รวม key ให้เหลือ 1 |
| `/asset-reliability/[id]` | โปรไฟล์ Reliability | asset-reliability | 10 endpoint(s) | — | — | ACTIVE | KEEP |  |
| `/asset-reliability/aging` | เครื่องถึงกำหนดศึกษา | asset-reliability | 5 endpoint(s) | CAT+SIDE | 1,2,6 | ACTIVE | KEEP |  |
| `/asset-reliability/config` | ตั้งค่า Reliability | asset-reliability | 5 endpoint(s) | CAT+SIDE | 1,2,6 | ACTIVE | KEEP |  |
| `/asset-reliability/critical` | เครื่องสำคัญ (A/B/C/D) | asset-reliability | 5 endpoint(s) | CAT+SIDE | 1,2,5,6 | ACTIVE | KEEP |  |
| `/asset-reliability/data-quality` | คุณภาพข้อมูล Asset | asset-reliability | 5 endpoint(s) | CAT+SIDE | 1,2,6 | ACTIVE | KEEP |  |
| `/asset-reliability/lifecycle` | สถานะวงจรชีวิต | asset-reliability | 5 endpoint(s) | CAT+SIDE | 1,2,6 | ACTIVE | KEEP |  |
| `/asset-reliability/overhaul` | งานยกเครื่อง (Overhaul) | asset-reliability | 6 endpoint(s) | CAT+SIDE | 1,2,6 | ACTIVE | KEEP |  |
| `/asset-reliability/replacement` | เปลี่ยนชิ้นส่วน Components | asset-reliability | 5 endpoint(s) | CAT+SIDE | 1,2,6 | ACTIVE | KEEP |  |
| `/asset-reliability/reports` | รายงาน Reliability | asset-reliability | 5 endpoint(s) | CAT+SIDE | 1,2,6 | ACTIVE | KEEP |  |

### โมดูล: `asset_registry` (8 หน้า)

| Route | ชื่อหน้า | โมดูล | API (หลัก) | อยู่ในเมนู? | Role | สถานะ | ข้อเสนอ | เหตุผล |
|---|---|---|---|---|---|---|---|---|
| `/asset_registry` | ทะเบียนเครื่องจักร | asset_registry | 4 endpoint(s) | CAT+SIDE+BOT | 1,2,3,6,7,8,10 | ACTIVE | KEEP |  |
| `/asset_registry/bom_tree` | BOM Tree ชิ้นส่วน | asset_registry | 5 endpoint(s) | CAT+SIDE | 1,2,6 | ACTIVE | KEEP |  |
| `/asset_registry/create` | เพิ่มเครื่องจักรใหม่ | asset_registry | 4 endpoint(s) | — | — | ACTIVE | KEEP |  |
| `/asset_registry/criticality` | ลำดับความสำคัญ A/B/C | asset_registry | 4 endpoint(s) | CAT+SIDE | 1,2,6 | ACTIVE | KEEP |  |
| `/asset_registry/edit` | แก้ไขเครื่องจักร | asset_registry | 4 endpoint(s) | — | — | ACTIVE | KEEP |  |
| `/asset_registry/oee` | oee | asset_registry | 3 endpoint(s) | — | — | ORPHAN | HIDE | ไม่มีลิงก์ภายใน; ฟีเจอร์ซ้ำกับ /analytics/intelligence หรือ plant_map ใน asset_stats |
| `/asset_registry/plant_map` | plant_map | asset_registry | 3 endpoint(s) | — | — | ORPHAN | HIDE | ไม่มีลิงก์ภายใน; ฟีเจอร์ซ้ำกับ /analytics/intelligence หรือ plant_map ใน asset_stats |
| `/asset_registry/view` | รายละเอียดเครื่องจักร | asset_registry | 15 endpoint(s) | — | — | ACTIVE | KEEP |  |

### โมดูล: `assets` (2 หน้า)

| Route | ชื่อหน้า | โมดูล | API (หลัก) | อยู่ในเมนู? | Role | สถานะ | ข้อเสนอ | เหตุผล |
|---|---|---|---|---|---|---|---|---|
| `/assets` | ทรัพย์สิน & เครื่องจักร | assets | /api/v1/index.php, /api/v1/profile.php, /api/v1/settings.php | — | — | ACTIVE | KEEP |  |
| `/assets/create` | เพิ่มทรัพย์สินใหม่ | assets | /api/v1/profile.php, /api/v1/settings.php | — | — | ACTIVE | KEEP |  |

### โมดูล: `audit-log` (1 หน้า)

| Route | ชื่อหน้า | โมดูล | API (หลัก) | อยู่ในเมนู? | Role | สถานะ | ข้อเสนอ | เหตุผล |
|---|---|---|---|---|---|---|---|---|
| `/audit-log` | บันทึกการตรวจสอบ | audit-log | 3 endpoint(s) | CAT+SIDE | 1 | ACTIVE | KEEP |  |

### โมดูล: `budget` (1 หน้า)

| Route | ชื่อหน้า | โมดูล | API (หลัก) | อยู่ในเมนู? | Role | สถานะ | ข้อเสนอ | เหตุผล |
|---|---|---|---|---|---|---|---|---|
| `/budget` | จัดการงบประมาณ | budget | 5 endpoint(s) | CAT+SIDE | 1,2,6 | ACTIVE | KEEP |  |

### โมดูล: `calibration` (20 หน้า)

| Route | ชื่อหน้า | โมดูล | API (หลัก) | อยู่ในเมนู? | Role | สถานะ | ข้อเสนอ | เหตุผล |
|---|---|---|---|---|---|---|---|---|
| `/calibration` | สอบเทียบเครื่องมือวัด | calibration | 3 endpoint(s) | CAT+SIDE | 1,2,6,8,10 | ACTIVE | KEEP |  |
| `/calibration/calendar` | ปฏิทินสอบเทียบ | calibration | 3 endpoint(s) | CAT | 1,2,6,8,10 | ACTIVE | KEEP |  |
| `/calibration/certificates` | certificates | calibration | 5 endpoint(s) | CAT+SIDE | 1,2,6,8,10 | ACTIVE | KEEP |  |
| `/calibration/config` | config | calibration | 5 endpoint(s) | CAT+SIDE | 1,2,6 | ACTIVE | KEEP |  |
| `/calibration/create` | เพิ่มรายการสอบเทียบ | calibration | 4 endpoint(s) | — | — | ACTIVE | KEEP |  |
| `/calibration/dashboard` | dashboard | calibration | 5 endpoint(s) | CAT+SIDE | 1,2,6 | ACTIVE | KEEP |  |
| `/calibration/data-quality` | data-quality | calibration | 5 endpoint(s) | CAT+SIDE | 1,2,6,8,10 | ACTIVE | KEEP |  |
| `/calibration/edit` | แก้ไขรายการสอบเทียบ | calibration | 6 endpoint(s) | — | — | ACTIVE | KEEP |  |
| `/calibration/instruments` | instruments | calibration | 5 endpoint(s) | CAT+SIDE | 1,2,6,8,10 | ACTIVE | KEEP |  |
| `/calibration/instruments/[id]` | [id] | calibration | 6 endpoint(s) | — | — | ACTIVE | KEEP |  |
| `/calibration/mobile` | mobile | calibration | 4 endpoint(s) | CAT+SIDE | 1,2,6,8,10 | ACTIVE | KEEP |  |
| `/calibration/oot` | oot | calibration | 5 endpoint(s) | CAT+SIDE | 1,2,6,8,10 | ACTIVE | KEEP |  |
| `/calibration/plans` | plans | calibration | 5 endpoint(s) | CAT+SIDE | 1,2,6,8,10 | ACTIVE | KEEP |  |
| `/calibration/po` | สอบเทียบตามใบสั่งซื้อ (PO) | calibration | 4 endpoint(s) | CAT+SIDE | 1,2,6 | ACTIVE | KEEP |  |
| `/calibration/procedures` | procedures | calibration | 5 endpoint(s) | CAT+SIDE | 1,2,6,8,10 | ACTIVE | KEEP |  |
| `/calibration/reports` | reports | calibration | 5 endpoint(s) | CAT+SIDE | 1,2,6,8,10 | ACTIVE | KEEP |  |
| `/calibration/run/[id]` | [id] | calibration | 5 endpoint(s) | — | — | ACTIVE | KEEP |  |
| `/calibration/schedule` | schedule | calibration | 5 endpoint(s) | CAT+SIDE | 1,2,6,8,10 | ACTIVE | KEEP |  |
| `/calibration/standards` | standards | calibration | 5 endpoint(s) | CAT+SIDE | 1,2,6,8,10 | ACTIVE | KEEP |  |
| `/calibration/tracking` | ติดตามการสอบเทียบ | calibration | 3 endpoint(s) | CAT+SIDE | 1,2,6,8,10 | ACTIVE | KEEP |  |

### โมดูล: `change-password` (1 หน้า)

| Route | ชื่อหน้า | โมดูล | API (หลัก) | อยู่ในเมนู? | Role | สถานะ | ข้อเสนอ | เหตุผล |
|---|---|---|---|---|---|---|---|---|
| `/change-password` | เปลี่ยนรหัสผ่าน | change-password | /api/v1/profile.php, /api/v1/settings.php | — | — | ACTIVE | KEEP |  |

### โมดูล: `contractors` (5 หน้า)

| Route | ชื่อหน้า | โมดูล | API (หลัก) | อยู่ในเมนู? | Role | สถานะ | ข้อเสนอ | เหตุผล |
|---|---|---|---|---|---|---|---|---|
| `/contractors` | ผู้รับเหมา & งานภายนอก | contractors | 7 endpoint(s) | CAT+SIDE | 1,2,6 | ACTIVE | KEEP (dedupe keys) | href ซ้ำใน menu_catalog หลาย key — รวม key ให้เหลือ 1 |
| `/contractors/[id]` | โปรไฟล์ผู้รับเหมา | contractors | 5 endpoint(s) | — | — | ACTIVE | KEEP |  |
| `/contractors/create` | สร้างผู้รับเหมาใหม่ | contractors | 5 endpoint(s) | — | — | ACTIVE | KEEP |  |
| `/contractors/permits` | permits | contractors |  | — | — | REDIRECT-SHIM | DELETE (shim) | หน้าเปล่า redirect ไปหน้าอื่น — ลบได้หลังยืนยันไม่มีลิงก์ภายนอก |
| `/contractors/work` | งานภายนอก (External Work) | contractors | 6 endpoint(s) | CAT+SIDE | 1,2,6 | ACTIVE | KEEP |  |

### โมดูล: `cost` (1 หน้า)

| Route | ชื่อหน้า | โมดูล | API (หลัก) | อยู่ในเมนู? | Role | สถานะ | ข้อเสนอ | เหตุผล |
|---|---|---|---|---|---|---|---|---|
| `/cost` | ศูนย์วิเคราะห์ต้นทุน | cost | 5 endpoint(s) | CAT+SIDE | 1,2,6 | ACTIVE | KEEP |  |

### โมดูล: `dashboard` (13 หน้า)

| Route | ชื่อหน้า | โมดูล | API (หลัก) | อยู่ในเมนู? | Role | สถานะ | ข้อเสนอ | เหตุผล |
|---|---|---|---|---|---|---|---|---|
| `/dashboard` | ศูนย์รวม Dashboard | dashboard | 3 endpoint(s) | CAT+SIDE+BOT | 1,2,6,8,10 | ACTIVE | KEEP |  |
| `/dashboard/backlog-aging` | backlog-aging | dashboard | /api/v1/dashboard.php | — | — | ACTIVE | KEEP |  |
| `/dashboard/data-quality` | data-quality | dashboard | /api/v1/data_quality.php | — | — | ACTIVE | KEEP |  |
| `/dashboard/facility` | facility | dashboard | /api/v1/facility.php | — | — | ACTIVE | KEEP |  |
| `/dashboard/list` | วิเคราะห์ลงลึก | dashboard | 5 endpoint(s) | — | — | ORPHAN | HIDE | ไม่มีลิงก์ภายใน |
| `/dashboard/lubrication` | lubrication | dashboard | /api/v1/lubrication.php, /api/v1/my_permissions.php | — | — | ACTIVE | KEEP |  |
| `/dashboard/my` | แดชบอร์ดของฉัน | dashboard | 6 endpoint(s) | — | — | ORPHAN | HIDE | ไม่มีลิงก์ภายใน |
| `/dashboard/pm-compliance` | pm-compliance | dashboard | /api/v1/dashboard.php | — | — | ACTIVE | KEEP |  |
| `/dashboard/predictive-ai` | predictive-ai | dashboard | /api/v1/predictive_ai.php | — | — | ACTIVE | KEEP |  |
| `/dashboard/production-impact` | production-impact | dashboard | /api/v1/production_impact.php | — | — | ACTIVE | KEEP |  |
| `/dashboard/shift-handover` | shift-handover | dashboard | /api/v1/my_permissions.php, /api/v1/shift_handover.php | — | — | ACTIVE | KEEP |  |
| `/dashboard/utility-energy` | utility-energy | dashboard | /api/v1/my_permissions.php, /api/v1/utility_energy.php | — | — | ACTIVE | KEEP |  |
| `/dashboard/wallboard` | wallboard | dashboard | 9 endpoint(s) | — | — | ACTIVE | KEEP |  |

### โมดูล: `documents` (9 หน้า)

| Route | ชื่อหน้า | โมดูล | API (หลัก) | อยู่ในเมนู? | Role | สถานะ | ข้อเสนอ | เหตุผล |
|---|---|---|---|---|---|---|---|---|
| `/documents` | เอกสารควบคุม | documents | 7 endpoint(s) | CAT+SIDE | 1,2,6,8,10 | ACTIVE | KEEP |  |
| `/documents/[id]` | รายละเอียดเอกสาร | documents | 7 endpoint(s) | — | — | ACTIVE | KEEP |  |
| `/documents/create` | สร้างเอกสารควบคุม | documents | 6 endpoint(s) | — | — | ACTIVE | KEEP |  |
| `/documents/edit` | edit | documents |  | — | — | REDIRECT-SHIM | DELETE (shim) | หน้าเปล่า redirect ไปหน้าอื่น — ลบได้หลังยืนยันไม่มีลิงก์ภายนอก |
| `/documents/engineering-changes` | engineering-changes | documents |  | — | — | REDIRECT-SHIM | DELETE (shim) | หน้าเปล่า redirect ไปหน้าอื่น — ลบได้หลังยืนยันไม่มีลิงก์ภายนอก |
| `/documents/forms` | forms | documents |  | — | — | REDIRECT-SHIM | DELETE (shim) | หน้าเปล่า redirect ไปหน้าอื่น — ลบได้หลังยืนยันไม่มีลิงก์ภายนอก |
| `/documents/manuals` | manuals | documents |  | — | — | REDIRECT-SHIM | DELETE (shim) | หน้าเปล่า redirect ไปหน้าอื่น — ลบได้หลังยืนยันไม่มีลิงก์ภายนอก |
| `/documents/review` | review | documents |  | — | — | REDIRECT-SHIM | DELETE (shim) | หน้าเปล่า redirect ไปหน้าอื่น — ลบได้หลังยืนยันไม่มีลิงก์ภายนอก |
| `/documents/shutdown` | shutdown | documents |  | — | — | REDIRECT-SHIM | DELETE (shim) | หน้าเปล่า redirect ไปหน้าอื่น — ลบได้หลังยืนยันไม่มีลิงก์ภายนอก |

### โมดูล: `editor` (2 หน้า)

| Route | ชื่อหน้า | โมดูล | API (หลัก) | อยู่ในเมนู? | Role | สถานะ | ข้อเสนอ | เหตุผล |
|---|---|---|---|---|---|---|---|---|
| `/editor` | เครื่องมือออกแบบหน้า | editor | 3 endpoint(s) | — | — | ACTIVE | KEEP |  |
| `/editor/builder` | สร้างหน้าเว็บแบบลากวาง | editor | 3 endpoint(s) | CAT+SIDE | 1 | ACTIVE | KEEP |  |

### โมดูล: `engineering-changes` (5 หน้า)

| Route | ชื่อหน้า | โมดูล | API (หลัก) | อยู่ในเมนู? | Role | สถานะ | ข้อเสนอ | เหตุผล |
|---|---|---|---|---|---|---|---|---|
| `/engineering-changes` | Engineering Change Request | engineering-changes | 8 endpoint(s) | CAT+SIDE | 1,2,6 | ACTIVE | KEEP |  |
| `/engineering-changes/[id]` | รายละเอียด ECR | engineering-changes | 7 endpoint(s) | — | — | ACTIVE | KEEP |  |
| `/engineering-changes/create` | เปิด ECR ใหม่ | engineering-changes | 7 endpoint(s) | — | — | ACTIVE | KEEP |  |
| `/engineering-changes/edit` | edit | engineering-changes |  | — | — | REDIRECT-SHIM | DELETE (shim) | หน้าเปล่า redirect ไปหน้าอื่น — ลบได้หลังยืนยันไม่มีลิงก์ภายนอก |
| `/engineering-changes/requests` | requests | engineering-changes |  | — | — | REDIRECT-SHIM | DELETE (shim) | หน้าเปล่า redirect ไปหน้าอื่น — ลบได้หลังยืนยันไม่มีลิงก์ภายนอก |

### โมดูล: `equipment_borrowing` (3 หน้า)

| Route | ชื่อหน้า | โมดูล | API (หลัก) | อยู่ในเมนู? | Role | สถานะ | ข้อเสนอ | เหตุผล |
|---|---|---|---|---|---|---|---|---|
| `/equipment_borrowing` | ยืม-คืนอุปกรณ์ช่าง | equipment_borrowing | 4 endpoint(s) | CAT+SIDE | 1,2,3,6,7 | ACTIVE | KEEP |  |
| `/equipment_borrowing/create` | บันทึกยืมอุปกรณ์ | equipment_borrowing | 5 endpoint(s) | — | — | ACTIVE | KEEP |  |
| `/equipment_borrowing/edit` | แก้ไขการยืม-คืน | equipment_borrowing | 5 endpoint(s) | — | — | ACTIVE | KEEP |  |

### โมดูล: `facility-layout` (1 หน้า)

| Route | ชื่อหน้า | โมดูล | API (หลัก) | อยู่ในเมนู? | Role | สถานะ | ข้อเสนอ | เหตุผล |
|---|---|---|---|---|---|---|---|---|
| `/facility-layout` | ผังอาคารและพอร์ต | facility-layout | 6 endpoint(s) | SIDE | — | ACTIVE | KEEP |  |

### โมดูล: `feedback` (1 หน้า)

| Route | ชื่อหน้า | โมดูล | API (หลัก) | อยู่ในเมนู? | Role | สถานะ | ข้อเสนอ | เหตุผล |
|---|---|---|---|---|---|---|---|---|
| `/feedback` | feedback | feedback | 3 endpoint(s) | CAT+SIDE | 1,2,6,8,10,4 | ACTIVE | KEEP |  |

### โมดูล: `field` (3 หน้า)

| Route | ชื่อหน้า | โมดูล | API (หลัก) | อยู่ในเมนู? | Role | สถานะ | ข้อเสนอ | เหตุผล |
|---|---|---|---|---|---|---|---|---|
| `/field` | field | field | 6 endpoint(s) | CAT+SIDE | 1,2,3,6,7 | ACTIVE | KEEP |  |
| `/field/plan` | แผนงานของฉัน | field | 5 endpoint(s) | CAT+SIDE | 1,2,3,6,7 | ACTIVE | KEEP |  |
| `/field/work/[id]` | [id] | field | 6 endpoint(s) | — | — | ACTIVE | KEEP |  |

### โมดูล: `forms` (3 หน้า)

| Route | ชื่อหน้า | โมดูล | API (หลัก) | อยู่ในเมนู? | Role | สถานะ | ข้อเสนอ | เหตุผล |
|---|---|---|---|---|---|---|---|---|
| `/forms` | ศูนย์แบบฟอร์ม | forms | 4 endpoint(s) | CAT+SIDE | 1,2,6,8,10 | ACTIVE | KEEP |  |
| `/forms/designer` | ออกแบบแบบฟอร์ม | forms | 3 endpoint(s) | CAT+SIDE | 1,2,6 | ACTIVE | KEEP |  |
| `/forms/run/[id]` | กรอกแบบฟอร์ม | forms | 7 endpoint(s) | — | — | ACTIVE | KEEP |  |

### โมดูล: `home` (1 หน้า)

| Route | ชื่อหน้า | โมดูล | API (หลัก) | อยู่ในเมนู? | Role | สถานะ | ข้อเสนอ | เหตุผล |
|---|---|---|---|---|---|---|---|---|
| `/home` | แดชบอร์ดของฉัน | home | 6 endpoint(s) | — | — | RE-EXPORT | DELETE | re-export ของ /dashboard/my |

### โมดูล: `inspections` (4 หน้า)

| Route | ชื่อหน้า | โมดูล | API (หลัก) | อยู่ในเมนู? | Role | สถานะ | ข้อเสนอ | เหตุผล |
|---|---|---|---|---|---|---|---|---|
| `/inspections` | ตรวจเช็ครอบ | inspections | 7 endpoint(s) | CAT+SIDE | 1,2,6,8,10 | ACTIVE | KEEP |  |
| `/inspections/history` | ประวัติการตรวจเช็ค | inspections | 3 endpoint(s) | — | — | ACTIVE | KEEP |  |
| `/inspections/run` | ทำรายการตรวจเช็ค | inspections | 6 endpoint(s) | CAT+SIDE | 1,2,3,6,7 | ACTIVE | KEEP |  |
| `/inspections/templates` | จัดการ Template ตรวจ | inspections | 4 endpoint(s) | CAT+SIDE | 1,2,6,8,10 | ACTIVE | KEEP |  |

### โมดูล: `install` (1 หน้า)

| Route | ชื่อหน้า | โมดูล | API (หลัก) | อยู่ในเมนู? | Role | สถานะ | ข้อเสนอ | เหตุผล |
|---|---|---|---|---|---|---|---|---|
| `/install` | install | install |  | — | — | ACTIVE | KEEP |  |

### โมดูล: `iot` (2 หน้า)

| Route | ชื่อหน้า | โมดูล | API (หลัก) | อยู่ในเมนู? | Role | สถานะ | ข้อเสนอ | เหตุผล |
|---|---|---|---|---|---|---|---|---|
| `/iot/condition` | สภาพเครื่องจักร (IoT) | iot | 4 endpoint(s) | CAT | 1,2 | ACTIVE | KEEP |  |
| `/iot/monitor` | มอนิเตอร์เซนเซอร์ IoT | iot | /api/v1/index.php, /api/v1/profile.php, /api/v1/settings.php | CAT+SIDE | 1,2 | ACTIVE | KEEP |  |

### โมดูล: `knowledge` (11 หน้า)

| Route | ชื่อหน้า | โมดูล | API (หลัก) | อยู่ในเมนู? | Role | สถานะ | ข้อเสนอ | เหตุผล |
|---|---|---|---|---|---|---|---|---|
| `/knowledge` | ศูนย์ความรู้ | knowledge | 7 endpoint(s) | CAT+SIDE | 1,2,3,6,7,8,9,10 | ACTIVE | KEEP |  |
| `/knowledge/articles` | บทความความรู้ | knowledge | 6 endpoint(s) | CAT+SIDE | 1,2,3,6,7,8,9,10 | ACTIVE | KEEP |  |
| `/knowledge/articles/[id]` | รายละเอียดบทความความรู้ | knowledge | 5 endpoint(s) | — | — | ACTIVE | KEEP |  |
| `/knowledge/articles/create` | เขียนบทความใหม่ | knowledge | 5 endpoint(s) | CAT+SIDE | 1,2,6,8,10 | ACTIVE | KEEP |  |
| `/knowledge/articles/edit` | edit | knowledge |  | — | — | REDIRECT-SHIM | DELETE (shim) | หน้าเปล่า redirect ไปหน้าอื่น — ลบได้หลังยืนยันไม่มีลิงก์ภายนอก |
| `/knowledge/gaps` | ช่องว่างความรู้ | knowledge | 6 endpoint(s) | CAT+SIDE | 1,2,6,8,10 | ACTIVE | KEEP |  |
| `/knowledge/gaps/[id]` | รายละเอียดช่องว่างความรู้ | knowledge | 5 endpoint(s) | — | — | ACTIVE | KEEP |  |
| `/knowledge/reviews` | งานทบทวนความรู้ | knowledge | 6 endpoint(s) | CAT+SIDE | 1,2,6,8,10 | ACTIVE | KEEP |  |
| `/knowledge/search` | ค้นหาความรู้ | knowledge | 6 endpoint(s) | CAT+SIDE | 1,2,3,6,7,8,9,10 | ACTIVE | KEEP |  |
| `/knowledge/taxonomy` | หมวดหมู่ & แท็กความรู้ | knowledge | 6 endpoint(s) | CAT+SIDE | 1,2,6,8,10 | ACTIVE | KEEP (dedupe keys) | href ซ้ำใน menu_catalog หลาย key — รวม key ให้เหลือ 1 |
| `/knowledge/usage` | สถิติการใช้งานความรู้ | knowledge | 6 endpoint(s) | CAT+SIDE | 1,2,6 | ACTIVE | KEEP |  |

### โมดูล: `login` (1 หน้า)

| Route | ชื่อหน้า | โมดูล | API (หลัก) | อยู่ในเมนู? | Role | สถานะ | ข้อเสนอ | เหตุผล |
|---|---|---|---|---|---|---|---|---|
| `/login` | เข้าสู่ระบบ | login | /api/v1/settings.php | — | — | ACTIVE | KEEP |  |

### โมดูล: `manuals` (3 หน้า)

| Route | ชื่อหน้า | โมดูล | API (หลัก) | อยู่ในเมนู? | Role | สถานะ | ข้อเสนอ | เหตุผล |
|---|---|---|---|---|---|---|---|---|
| `/manuals` | คู่มือการใช้งาน | manuals | 3 endpoint(s) | CAT+SIDE | 1,2,3,6,7,8,9,10 | ACTIVE | KEEP |  |
| `/manuals/create` | เพิ่มคู่มือใหม่ | manuals | 4 endpoint(s) | — | — | ACTIVE | KEEP |  |
| `/manuals/edit` | แก้ไขคู่มือ | manuals | 4 endpoint(s) | — | — | ACTIVE | KEEP |  |

### โมดูล: `mtbf_mttr` (6 หน้า)

| Route | ชื่อหน้า | โมดูล | API (หลัก) | อยู่ในเมนู? | Role | สถานะ | ข้อเสนอ | เหตุผล |
|---|---|---|---|---|---|---|---|---|
| `/mtbf_mttr` | วิเคราะห์ MTBF/MTTR | mtbf_mttr | 3 endpoint(s) | CAT+SIDE | 1,2,6 | ACTIVE | KEEP |  |
| `/mtbf_mttr/create` | บันทึกข้อมูล MTBF/MTTR | mtbf_mttr | 4 endpoint(s) | — | — | ACTIVE | KEEP |  |
| `/mtbf_mttr/edit` | แก้ไข MTBF/MTTR | mtbf_mttr | 4 endpoint(s) | — | — | ACTIVE | KEEP |  |
| `/mtbf_mttr/production_hours` | ชั่วโมงการผลิต | mtbf_mttr | 3 endpoint(s) | SIDE | — | ACTIVE | KEEP |  |
| `/mtbf_mttr/production_hours/create` | บันทึกชั่วโมงการผลิต | mtbf_mttr | 4 endpoint(s) | — | — | ACTIVE | KEEP |  |
| `/mtbf_mttr/production_hours/edit` | แก้ไขชั่วโมงการผลิต | mtbf_mttr | 4 endpoint(s) | — | — | ACTIVE | KEEP |  |

### โมดูล: `my-repairs` (1 หน้า)

| Route | ชื่อหน้า | โมดูล | API (หลัก) | อยู่ในเมนู? | Role | สถานะ | ข้อเสนอ | เหตุผล |
|---|---|---|---|---|---|---|---|---|
| `/my-repairs` | my-repairs | my-repairs | 4 endpoint(s) | — | — | LIFF/STANDALONE | KEEP |  |

### โมดูล: `notifications` (2 หน้า)

| Route | ชื่อหน้า | โมดูล | API (หลัก) | อยู่ในเมนู? | Role | สถานะ | ข้อเสนอ | เหตุผล |
|---|---|---|---|---|---|---|---|---|
| `/notifications` | ศูนย์แจ้งเตือน | notifications | 6 endpoint(s) | CAT+SIDE+BOT | 1,2,3,5,6,7,8,9,10 | ACTIVE | KEEP |  |
| `/notifications/history` | ประวัติการส่ง LINE | notifications | 3 endpoint(s) | CAT+SIDE | 1,2,6 | ACTIVE | KEEP |  |

### โมดูล: `onboarding` (1 หน้า)

| Route | ชื่อหน้า | โมดูล | API (หลัก) | อยู่ในเมนู? | Role | สถานะ | ข้อเสนอ | เหตุผล |
|---|---|---|---|---|---|---|---|---|
| `/onboarding` | onboarding | onboarding | 11 endpoint(s) | — | — | ACTIVE | KEEP |  |

### โมดูล: `pages` (2 หน้า)

| Route | ชื่อหน้า | โมดูล | API (หลัก) | อยู่ในเมนู? | Role | สถานะ | ข้อเสนอ | เหตุผล |
|---|---|---|---|---|---|---|---|---|
| `/pages` | หน้าเว็บที่สร้างเอง | pages | 6 endpoint(s) | CAT+SIDE | 1 | ACTIVE | KEEP |  |
| `/pages/[slug]` | หน้าเว็บ | pages | 10 endpoint(s) | — | — | ACTIVE | KEEP |  |

### โมดูล: `planning` (2 หน้า)

| Route | ชื่อหน้า | โมดูล | API (หลัก) | อยู่ในเมนู? | Role | สถานะ | ข้อเสนอ | เหตุผล |
|---|---|---|---|---|---|---|---|---|
| `/planning` | ศูนย์วางแผนซ่อมบำรุง | planning | 5 endpoint(s) | CAT+SIDE | 1,2,6,7 | ACTIVE | KEEP |  |
| `/planning/calendar` | ตารางวางแผนงาน (เดือน) | planning | 5 endpoint(s) | CAT+SIDE | 1,2,6,7 | ACTIVE | KEEP |  |

### โมดูล: `pm_am` (12 หน้า)

| Route | ชื่อหน้า | โมดูล | API (หลัก) | อยู่ในเมนู? | Role | สถานะ | ข้อเสนอ | เหตุผล |
|---|---|---|---|---|---|---|---|---|
| `/pm_am` | แผน PM/AM | pm_am | 6 endpoint(s) | CAT+SIDE+BOT | 1,2,6,7,8,10 | ACTIVE | KEEP |  |
| `/pm_am/batch_schedule` | สร้างแผนแบบกลุ่ม | pm_am | 5 endpoint(s) | CAT+SIDE | 1,2,6,8,10 | ACTIVE | KEEP |  |
| `/pm_am/calendar` | ปฏิทิน PM/AM | pm_am | 5 endpoint(s) | CAT+SIDE+BOT | 1,2,6,7,8,10 | ACTIVE | KEEP |  |
| `/pm_am/checklists` | จัดการ Checklist Templates | pm_am | 3 endpoint(s) | — | — | ACTIVE | KEEP |  |
| `/pm_am/checksheet` | ทำเช็คชีท PM | pm_am | 7 endpoint(s) | CAT+SIDE+BOT | 1,2,3,6,7 | ACTIVE | KEEP |  |
| `/pm_am/create` | สร้างแผน PM | pm_am | 5 endpoint(s) | CAT+SIDE | 1,2,6,7,8,10 | ACTIVE | KEEP |  |
| `/pm_am/dashboard` | แดชบอร์ด PM | pm_am | /api/v1/pm_am.php, /api/v1/profile.php, /api/v1/settings.php | — | — | ORPHAN | HIDE | ไม่มีลิงก์ภายใน; ทับซ้อน /analytics/kpi / dashboard/pm-compliance |
| `/pm_am/edit` | แก้ไขแผน PM | pm_am | 7 endpoint(s) | — | — | ACTIVE | KEEP |  |
| `/pm_am/plans` | แผนแม่แบบ PM | pm_am | 6 endpoint(s) | — | — | ACTIVE | KEEP |  |
| `/pm_am/plans/[id]` | รายละเอียดแผนแม่แบบ PM | pm_am | 7 endpoint(s) | — | — | ACTIVE | KEEP |  |
| `/pm_am/plans/create` | สร้างแผนแม่แบบ PM | pm_am | 8 endpoint(s) | — | — | ACTIVE | KEEP |  |
| `/pm_am/view` | รายละเอียดรอบ PM | pm_am | 8 endpoint(s) | — | — | ACTIVE | KEEP |  |

### โมดูล: `predictive-maintenance` (1 หน้า)

| Route | ชื่อหน้า | โมดูล | API (หลัก) | อยู่ในเมนู? | Role | สถานะ | ข้อเสนอ | เหตุผล |
|---|---|---|---|---|---|---|---|---|
| `/predictive-maintenance` | predictive-maintenance | predictive-maintenance | 3 endpoint(s) | SIDE | — | ACTIVE | KEEP |  |

### โมดูล: `process-flows` (1 หน้า)

| Route | ชื่อหน้า | โมดูล | API (หลัก) | อยู่ในเมนู? | Role | สถานะ | ข้อเสนอ | เหตุผล |
|---|---|---|---|---|---|---|---|---|
| `/process-flows` | ผังกระบวนการซ่อมบำรุง | process-flows | /api/v1/profile.php, /api/v1/settings.php | CAT+SIDE | 1,2,6 | ACTIVE | KEEP |  |

### โมดูล: `profile` (1 หน้า)

| Route | ชื่อหน้า | โมดูล | API (หลัก) | อยู่ในเมนู? | Role | สถานะ | ข้อเสนอ | เหตุผล |
|---|---|---|---|---|---|---|---|---|
| `/profile` | โปรไฟล์ของฉัน | profile | 4 endpoint(s) | CAT+BOT | 1,2,3,5,6,7,8,9,10 | ACTIVE | KEEP |  |

### โมดูล: `qr-sheet` (1 หน้า)

| Route | ชื่อหน้า | โมดูล | API (หลัก) | อยู่ในเมนู? | Role | สถานะ | ข้อเสนอ | เหตุผล |
|---|---|---|---|---|---|---|---|---|
| `/qr-sheet` | QR Sheet เครื่องจักร | qr-sheet | /api/v1/scan.php | CAT+SIDE+BOT | 1,2,6,8,10 | ACTIVE | KEEP |  |

### โมดูล: `rca` (5 หน้า)

| Route | ชื่อหน้า | โมดูล | API (หลัก) | อยู่ในเมนู? | Role | สถานะ | ข้อเสนอ | เหตุผล |
|---|---|---|---|---|---|---|---|---|
| `/rca` | rca | rca | 6 endpoint(s) | CAT+SIDE | 1,2,6 | ACTIVE | KEEP |  |
| `/rca/[id]` | [id] | rca | 5 endpoint(s) | — | — | ACTIVE | KEEP |  |
| `/rca/events` | events | rca | 5 endpoint(s) | CAT+SIDE | 1,2,6 | ACTIVE | KEEP |  |
| `/rca/new` | new | rca | 5 endpoint(s) | — | — | ACTIVE | KEEP |  |
| `/rca/taxonomy` | taxonomy | rca | 5 endpoint(s) | CAT+SIDE | 1,2,6 | ACTIVE | KEEP |  |

### โมดูล: `register` (1 หน้า)

| Route | ชื่อหน้า | โมดูล | API (หลัก) | อยู่ในเมนู? | Role | สถานะ | ข้อเสนอ | เหตุผล |
|---|---|---|---|---|---|---|---|---|
| `/register` | ลงทะเบียนผูกบัญชี LINE | register | 6 endpoint(s) | CAT+SIDE | 1,2,3,5,6,7,8,9,10 | ACTIVE | KEEP |  |

### โมดูล: `reliability` (13 หน้า)

| Route | ชื่อหน้า | โมดูล | API (หลัก) | อยู่ในเมนู? | Role | สถานะ | ข้อเสนอ | เหตุผล |
|---|---|---|---|---|---|---|---|---|
| `/reliability` | วิศวกรรมความเสียหายเชิงวิเคราะห์ | reliability | 8 endpoint(s) | CAT+SIDE | 1,2,6 | ACTIVE | KEEP |  |
| `/reliability/assets` | ความเสียหายรายเครื่อง | reliability | 8 endpoint(s) | CAT+SIDE | 1,2,6 | ACTIVE | KEEP |  |
| `/reliability/assets/[id]` | รายละเอียดความเสียหายของเครื่อง | reliability | 8 endpoint(s) | — | — | DETAIL (เข้าผ่าน parent) | KEEP |  |
| `/reliability/bad-actors` | เครื่องที่มีปัญหาเป็นระบบ | reliability | 8 endpoint(s) | CAT+SIDE | 1,2,6 | ACTIVE | KEEP |  |
| `/reliability/config` | นิยาม & การตั้งค่า KPI | reliability | 8 endpoint(s) | CAT+SIDE | 1,2,6 | ACTIVE | KEEP |  |
| `/reliability/data-quality` | คุณภาพข้อมูลความเสียหาย | reliability | 8 endpoint(s) | CAT+SIDE | 1,2,6 | ACTIVE | KEEP |  |
| `/reliability/failure-modes` | รูปแบบการเสีย & Pareto | reliability | 8 endpoint(s) | CAT+SIDE | 1,2,6 | ACTIVE | KEEP |  |
| `/reliability/growth` | การเติบโตของความเสียหาย | reliability | 8 endpoint(s) | CAT+SIDE | 1,2,6 | ACTIVE | KEEP |  |
| `/reliability/pm-effectiveness` | ประสิทธิผลของแผน PM | reliability | 8 endpoint(s) | CAT+SIDE | 1,2,6 | ACTIVE | KEEP |  |
| `/reliability/studies` | งานวิเคราะห์เชิงวิศวกรรม | reliability | 8 endpoint(s) | CAT+SIDE | 1,2,6 | ACTIVE | KEEP |  |
| `/reliability/studies/[id]` | รายละเอียดงานวิเคราะห์ | reliability | 8 endpoint(s) | — | — | ACTIVE | KEEP |  |
| `/reliability/trend` | แนวโน้มความเสียหาย | reliability | 8 endpoint(s) | CAT+SIDE | 1,2,6 | ACTIVE | KEEP |  |
| `/reliability/weibull` | การวิเคราะห์ Weibull | reliability | 8 endpoint(s) | CAT+SIDE | 1,2,6 | ACTIVE | KEEP |  |

### โมดูล: `repair` (12 หน้า)

| Route | ชื่อหน้า | โมดูล | API (หลัก) | อยู่ในเมนู? | Role | สถานะ | ข้อเสนอ | เหตุผล |
|---|---|---|---|---|---|---|---|---|
| `/repair` | ใบสั่งงานซ่อม | repair | 7 endpoint(s) | CAT+SIDE+BOT | 1,2,6,7,8,10 | ACTIVE | KEEP |  |
| `/repair/assign` | แจกงานซ่อม | repair | 7 endpoint(s) | CAT+SIDE+BOT | 1,2,6,7 | ACTIVE | KEEP |  |
| `/repair/create` | สร้างใบสั่งงาน | repair | 11 endpoint(s) | — | — | ACTIVE | KEEP |  |
| `/repair/edit` | แก้ไขใบสั่งงานซ่อม | repair | 3 endpoint(s) | — | — | ACTIVE | KEEP |  |
| `/repair/history` | ประวัติงานซ่อม | repair | 3 endpoint(s) | CAT+SIDE+BOT | 1,2,3,6,7 | ACTIVE | KEEP |  |
| `/repair/kanban` | กระดานคัมบัง | repair | 3 endpoint(s) | CAT+SIDE+BOT | 1,2,6,7 | ACTIVE | KEEP |  |
| `/repair/my_tasks` | งานซ่อมของฉัน | repair | 9 endpoint(s) | CAT+SIDE+BOT | 1,2,3,6,7 | ACTIVE | KEEP |  |
| `/repair/print` | print | repair | 3 endpoint(s) | — | — | ORPHAN | HIDE | ไม่มีลิงก์ภายใน; พิมพ์ได้จาก /repair/view แล้ว |
| `/repair/request` | ฟอร์มแจ้งซ่อมด่วน | repair | 14 endpoint(s) | CAT+SIDE+BOT | 1,2,3,6,7,9 | REDIRECT-SHIM | DELETE (shim) | หน้าเปล่า redirect ไปหน้าอื่น — ลบได้หลังยืนยันไม่มีลิงก์ภายนอก |
| `/repair/tracking` | ติดตามงานซ่อม | repair | 3 endpoint(s) | CAT+SIDE+BOT | 1,2,3,6,7,8,9,10 | ACTIVE | KEEP |  |
| `/repair/view` | รายละเอียดใบสั่งงานซ่อม | repair | 9 endpoint(s) | — | — | ACTIVE | KEEP |  |
| `/repair/workload` | ภาระงานช่าง | repair | 4 endpoint(s) | CAT+SIDE | 1,2,6,7 | ACTIVE | KEEP |  |

### โมดูล: `repair-request` (1 หน้า)

| Route | ชื่อหน้า | โมดูล | API (หลัก) | อยู่ในเมนู? | Role | สถานะ | ข้อเสนอ | เหตุผล |
|---|---|---|---|---|---|---|---|---|
| `/repair-request` | ฟอร์มแจ้งซ่อมด่วน | repair-request |  | — | — | REDIRECT-SHIM | DELETE (shim) | หน้าเปล่า redirect ไปหน้าอื่น — ลบได้หลังยืนยันไม่มีลิงก์ภายนอก |

### โมดูล: `reports` (17 หน้า)

| Route | ชื่อหน้า | โมดูล | API (หลัก) | อยู่ในเมนู? | Role | สถานะ | ข้อเสนอ | เหตุผล |
|---|---|---|---|---|---|---|---|---|
| `/reports` | ศูนย์รวมรายงาน | reports | /api/v1/profile.php, /api/v1/settings.php | CAT+SIDE+BOT | 1,2,5,6,8,10 | ACTIVE | KEEP |  |
| `/reports/assets` | รายงานเครื่องจักร & ความพร้อม | reports | 6 endpoint(s) | — | — | ACTIVE | KEEP |  |
| `/reports/cost` | รายงานค่าใช้จ่ายซ่อมบำรุง | reports | 6 endpoint(s) | — | — | ACTIVE | KEEP |  |
| `/reports/downtime` | รายงาน Downtime | reports | 6 endpoint(s) | — | — | ACTIVE | KEEP |  |
| `/reports/export_excel` | ส่งออก Excel / CSV | reports | 3 endpoint(s) | CAT+SIDE+BOT | 1,2,5,6,8,10 | ACTIVE | KEEP |  |
| `/reports/import_excel` | นำเข้า Excel | reports | 3 endpoint(s) | CAT+SIDE | 1,2,6 | ACTIVE | KEEP |  |
| `/reports/inspections` | รายงานตรวจเช็ครอบ | reports | 6 endpoint(s) | — | — | ACTIVE | KEEP |  |
| `/reports/monthly_pdf` | รายงาน PDF | reports | 5 endpoint(s) | CAT+SIDE+BOT | 1,2,5,6,8,10 | ACTIVE | KEEP |  |
| `/reports/mttr-mtbf` | รายงาน MTTR / MTBF | reports | 6 endpoint(s) | — | — | ACTIVE | KEEP |  |
| `/reports/pm` | รายงานงาน PM | reports | 6 endpoint(s) | — | — | ACTIVE | KEEP |  |
| `/reports/report-center` | ศูนย์ออกรายงาน (Report Center) | reports | 6 endpoint(s) | — | — | ACTIVE | KEEP |  |
| `/reports/requests` | รายงานใบแจ้งซ่อม | reports | 6 endpoint(s) | — | — | ACTIVE | KEEP |  |
| `/reports/scheduled` | รายงานอัตโนมัติ (กำหนดเวลา) | reports | 6 endpoint(s) | — | — | ACTIVE | KEEP |  |
| `/reports/sla` | รายงาน SLA | reports | 6 endpoint(s) | — | — | ACTIVE | KEEP |  |
| `/reports/spare-parts` | รายงานคลังอะไหล่ | reports | 6 endpoint(s) | — | — | ACTIVE | KEEP |  |
| `/reports/technicians` | รายงานผลงานช่าง | reports | 6 endpoint(s) | — | — | ACTIVE | KEEP |  |
| `/reports/work-orders` | รายงานใบสั่งงานซ่อม | reports | 6 endpoint(s) | — | — | ACTIVE | KEEP |  |

### โมดูล: `roles` (3 หน้า)

| Route | ชื่อหน้า | โมดูล | API (หลัก) | อยู่ในเมนู? | Role | สถานะ | ข้อเสนอ | เหตุผล |
|---|---|---|---|---|---|---|---|---|
| `/roles` | บทบาทผู้ใช้งาน | roles | /api/v1/profile.php, /api/v1/roles.php, /api/v1/settings.php | CAT+SIDE | 1 | ACTIVE | KEEP |  |
| `/roles/create` | สร้างบทบาทใหม่ | roles | /api/v1/profile.php, /api/v1/roles.php, /api/v1/settings.php | — | — | ACTIVE | KEEP |  |
| `/roles/edit` | แก้ไขบทบาท | roles | /api/v1/profile.php, /api/v1/roles.php, /api/v1/settings.php | — | — | ACTIVE | KEEP |  |

### โมดูล: `root` (1 หน้า)

| Route | ชื่อหน้า | โมดูล | API (หลัก) | อยู่ในเมนู? | Role | สถานะ | ข้อเสนอ | เหตุผล |
|---|---|---|---|---|---|---|---|---|
| `/` |  | root |  | — | — | REDIRECT-SHIM | DELETE (shim) | หน้าเปล่า redirect ไปหน้าอื่น — ลบได้หลังยืนยันไม่มีลิงก์ภายนอก |

### โมดูล: `safety` (3 หน้า)

| Route | ชื่อหน้า | โมดูล | API (หลัก) | อยู่ในเมนู? | Role | สถานะ | ข้อเสนอ | เหตุผล |
|---|---|---|---|---|---|---|---|---|
| `/safety/work_permit` | ใบอนุญาตทำงานเสี่ยง (PTW) | safety | 5 endpoint(s) | CAT+SIDE | 1,2,3,6,7 | ACTIVE | KEEP |  |
| `/safety/work_permit/[id]` | รายละเอียดใบอนุญาตทำงานเสี่ยง | safety | 5 endpoint(s) | — | — | DETAIL (เข้าผ่าน parent) | KEEP |  |
| `/safety/work_permit/create` | ออกใบอนุญาตทำงานเสี่ยงใหม่ | safety | 5 endpoint(s) | — | — | ORPHAN | HIDE | ไม่มีลิงก์ภายใน |

### โมดูล: `scan` (1 หน้า)

| Route | ชื่อหน้า | โมดูล | API (หลัก) | อยู่ในเมนู? | Role | สถานะ | ข้อเสนอ | เหตุผล |
|---|---|---|---|---|---|---|---|---|
| `/scan` | สแกน QR เครื่องจักร | scan | 5 endpoint(s) | CAT+BOT | 1,2,3,6,7,8,9,10 | ACTIVE | KEEP |  |

### โมดูล: `settings` (13 หน้า)

| Route | ชื่อหน้า | โมดูล | API (หลัก) | อยู่ในเมนู? | Role | สถานะ | ข้อเสนอ | เหตุผล |
|---|---|---|---|---|---|---|---|---|
| `/settings` | ตั้งค่าระบบ | settings | 4 endpoint(s) | CAT+SIDE+BOT | 1 | ACTIVE | KEEP |  |
| `/settings/design` | ปรับแต่งหน้าตาของระบบ | settings | 3 endpoint(s) | SIDE | — | ACTIVE | KEEP |  |
| `/settings/health` | health | settings | 3 endpoint(s) | CAT+SIDE | 1 | ACTIVE | KEEP |  |
| `/settings/master/[entity]` | [entity] | settings | 5 endpoint(s) | — | — | ACTIVE | KEEP |  |
| `/settings/menus` | สิทธิ์เมนูตามบทบาท | settings | 3 endpoint(s) | SIDE | — | ACTIVE | KEEP |  |
| `/settings/notification-prefs` | การแจ้งเตือนของฉัน | settings | 5 endpoint(s) | — | — | ORPHAN | KEEP (link) | ฟีเจอร์จริงแต่ไม่มีลิงก์ — ควรเพิ่มลิงก์จาก /profile หรือ /settings |
| `/settings/notification-rules` | กฎการแจ้งเตือนอัตโนมัติ | settings | 6 endpoint(s) | — | — | ORPHAN | KEEP (link) | ฟีเจอร์จริงแต่ไม่มีลิงก์ — ควรเพิ่มลิงก์จาก /profile หรือ /settings |
| `/settings/notifications` | รูปแบบการแจ้งเตือน LINE | settings | 5 endpoint(s) | CAT+SIDE | 1 | ACTIVE | KEEP |  |
| `/settings/permission-diff` | permission-diff | settings | 3 endpoint(s) | — | — | ACTIVE | KEEP |  |
| `/settings/push` | push | settings | 4 endpoint(s) | — | — | ACTIVE | KEEP |  |
| `/settings/pwa` | ตั้งค่าไอคอน PWA | settings | 3 endpoint(s) | SIDE | — | ACTIVE | KEEP |  |
| `/settings/repair-options` | ตัวเลือกงานซ่อม | settings | 6 endpoint(s) | SIDE | — | ACTIVE | KEEP |  |
| `/settings/services` | บริการและสถานะการรันระบบ | settings | 3 endpoint(s) | SIDE | — | ACTIVE | KEEP |  |

### โมดูล: `shutdown` (2 หน้า)

| Route | ชื่อหน้า | โมดูล | API (หลัก) | อยู่ในเมนู? | Role | สถานะ | ข้อเสนอ | เหตุผล |
|---|---|---|---|---|---|---|---|---|
| `/shutdown` | ศูนย์หยุดเครื่อง & Turnaround | shutdown | 6 endpoint(s) | CAT+SIDE | 1,2,6 | ACTIVE | KEEP |  |
| `/shutdown/[id]` | รายละเอียดงานหยุดเครื่อง | shutdown | 6 endpoint(s) | — | — | ACTIVE | KEEP |  |

### โมดูล: `spare-reorder` (1 หน้า)

| Route | ชื่อหน้า | โมดูล | API (หลัก) | อยู่ในเมนู? | Role | สถานะ | ข้อเสนอ | เหตุผล |
|---|---|---|---|---|---|---|---|---|
| `/spare-reorder` | spare-reorder | spare-reorder | 3 endpoint(s) | SIDE | — | ACTIVE | KEEP |  |

### โมดูล: `spare_parts` (13 หน้า)

| Route | ชื่อหน้า | โมดูล | API (หลัก) | อยู่ในเมนู? | Role | สถานะ | ข้อเสนอ | เหตุผล |
|---|---|---|---|---|---|---|---|---|
| `/spare_parts` | คลังสต็อกอะไหล่ | spare_parts | 7 endpoint(s) | CAT+SIDE+BOT | 1,2,6,7,8,10 | ACTIVE | KEEP |  |
| `/spare_parts/balances` | ยอดคงเหลืออะไหล่ | spare_parts | 4 endpoint(s) | CAT+SIDE | 1,2,6,7,8,10 | ACTIVE | KEEP |  |
| `/spare_parts/create` | เพิ่มรายการอะไหล่ | spare_parts | 4 endpoint(s) | — | — | ACTIVE | KEEP |  |
| `/spare_parts/edit` | แก้ไขรายการอะไหล่ | spare_parts | 4 endpoint(s) | — | — | ACTIVE | KEEP |  |
| `/spare_parts/issue_center` | ศูนย์เบิก-จ่าย | spare_parts | 10 endpoint(s) | CAT+SIDE | 1,2,3,6,7,8,10 | ACTIVE | KEEP |  |
| `/spare_parts/optimization` | AI คำนวณ EOQ และสต็อกค้าง | spare_parts | 3 endpoint(s) | CAT+SIDE | 1,2,6 | ACTIVE | KEEP |  |
| `/spare_parts/overview` | overview | spare_parts | 5 endpoint(s) | CAT+SIDE | 1,2,6,7 | ACTIVE | KEEP |  |
| `/spare_parts/reservations` | reservations | spare_parts | 3 endpoint(s) | — | — | ORPHAN | HIDE | ไม่มีลิงก์ภายใน; ทับซ้อน balances/issue_center |
| `/spare_parts/returns` | อะไหล่คืนคลัง | spare_parts | 4 endpoint(s) | CAT+SIDE | 1,2,6,8,10 | ACTIVE | KEEP |  |
| `/spare_parts/sage_po` | รับอะไหล่จาก PO | spare_parts | 3 endpoint(s) | CAT+SIDE | 1,2,6 | ACTIVE | KEEP |  |
| `/spare_parts/sage_shipments` | ตัดสต็อก Sage 300 (Shipments) | spare_parts | 3 endpoint(s) | CAT+SIDE | 1,2,6 | ACTIVE | KEEP |  |
| `/spare_parts/sage_sync` | ซิงค์กับ Sage 300 | spare_parts | 4 endpoint(s) | CAT+SIDE | 1,2,5,6 | ACTIVE | KEEP |  |
| `/spare_parts/stock_take` | นับสต็อกจริง | spare_parts | 4 endpoint(s) | CAT+SIDE | 1,2,6,8,10 | ACTIVE | KEEP |  |

### โมดูล: `supervisor` (5 หน้า)

| Route | ชื่อหน้า | โมดูล | API (หลัก) | อยู่ในเมนู? | Role | สถานะ | ข้อเสนอ | เหตุผล |
|---|---|---|---|---|---|---|---|---|
| `/supervisor` | คิวงานหัวหน้างาน | supervisor | 7 endpoint(s) | CAT+SIDE | 1,2,6,7 | ACTIVE | KEEP |  |
| `/supervisor/plan` | วางแผน & จัดตาราง | supervisor | 6 endpoint(s) | CAT+SIDE | 1,2,6,7 | ACTIVE | KEEP |  |
| `/supervisor/queue` | คิวงานทั้งหมด | supervisor | 6 endpoint(s) | CAT+SIDE | 1,2,6,7 | ACTIVE | KEEP |  |
| `/supervisor/review` | ทบทวนคำขอแจ้งซ่อม | supervisor | 6 endpoint(s) | CAT+SIDE | 1,2,6,7 | ACTIVE | KEEP |  |
| `/supervisor/verify` | ตรวจรับงาน (Verify) | supervisor | 6 endpoint(s) | CAT+SIDE | 1,2,6,7 | ACTIVE | KEEP |  |

### โมดูล: `suppliers` (3 หน้า)

| Route | ชื่อหน้า | โมดูล | API (หลัก) | อยู่ในเมนู? | Role | สถานะ | ข้อเสนอ | เหตุผล |
|---|---|---|---|---|---|---|---|---|
| `/suppliers` | ข้อมูลผู้ผลิต | suppliers | 4 endpoint(s) | CAT+SIDE | 1,2,6 | ACTIVE | KEEP |  |
| `/suppliers/create` | เพิ่มผู้ผลิตใหม่ | suppliers | 3 endpoint(s) | — | — | ACTIVE | KEEP |  |
| `/suppliers/edit` | แก้ไขผู้ผลิต | suppliers | 3 endpoint(s) | — | — | ACTIVE | KEEP |  |

### โมดูล: `sync-center` (1 หน้า)

| Route | ชื่อหน้า | โมดูล | API (หลัก) | อยู่ในเมนู? | Role | สถานะ | ข้อเสนอ | เหตุผล |
|---|---|---|---|---|---|---|---|---|
| `/sync-center` | ศูนย์ซิงก์ Offline | sync-center | 4 endpoint(s) | — | — | ACTIVE | KEEP |  |

### โมดูล: `tv` (1 หน้า)

| Route | ชื่อหน้า | โมดูล | API (หลัก) | อยู่ในเมนู? | Role | สถานะ | ข้อเสนอ | เหตุผล |
|---|---|---|---|---|---|---|---|---|
| `/tv` | tv | tv |  | — | — | LIFF/STANDALONE | KEEP |  |

### โมดูล: `users` (4 หน้า)

| Route | ชื่อหน้า | โมดูล | API (หลัก) | อยู่ในเมนู? | Role | สถานะ | ข้อเสนอ | เหตุผล |
|---|---|---|---|---|---|---|---|---|
| `/users` | ผู้ใช้งานระบบ | users | 4 endpoint(s) | CAT+SIDE+BOT | 1 | ACTIVE | KEEP |  |
| `/users/create` | สร้างบัญชีผู้ใช้ใหม่ | users | 5 endpoint(s) | — | — | ACTIVE | KEEP |  |
| `/users/edit` | แก้ไขบัญชีผู้ใช้ | users | 5 endpoint(s) | — | — | ACTIVE | KEEP |  |
| `/users/leaderboard` | leaderboard | users | /api/v1/profile.php, /api/v1/settings.php, /api/v1/users.php | — | — | ORPHAN | HIDE | ไม่มีลิงก์ภายใน; ควรอยู่ใต้ /users หรือ /workforce |

### โมดูล: `workforce` (11 หน้า)

| Route | ชื่อหน้า | โมดูล | API (หลัก) | อยู่ในเมนู? | Role | สถานะ | ข้อเสนอ | เหตุผล |
|---|---|---|---|---|---|---|---|---|
| `/workforce` | workforce | workforce | 6 endpoint(s) | CAT+SIDE | 1,2,6,7 | ACTIVE | KEEP |  |
| `/workforce/capacity` | capacity | workforce | 6 endpoint(s) | CAT+SIDE | 1,2,6,7 | ACTIVE | KEEP |  |
| `/workforce/certifications` | certifications | workforce | 5 endpoint(s) | CAT+SIDE | 1,2,6 | ACTIVE | KEEP |  |
| `/workforce/conflicts` | conflicts | workforce | 5 endpoint(s) | CAT+SIDE | 1,2,6 | ACTIVE | KEEP |  |
| `/workforce/crews` | crews | workforce | 5 endpoint(s) | CAT+SIDE | 1,2,6 | ACTIVE | KEEP |  |
| `/workforce/mine` | mine | workforce | 5 endpoint(s) | CAT+SIDE | 1,2,6 | ACTIVE | KEEP |  |
| `/workforce/shifts` | shifts | workforce | 5 endpoint(s) | CAT+SIDE | 1,2,6 | ACTIVE | KEEP |  |
| `/workforce/skills` | skills | workforce | 5 endpoint(s) | CAT+SIDE | 1,2,6,7 | ACTIVE | KEEP |  |
| `/workforce/technicians` | technicians | workforce | 6 endpoint(s) | CAT+SIDE | 1,2,6,7 | ACTIVE | KEEP |  |
| `/workforce/technicians/[userId]` | [userId] | workforce | 5 endpoint(s) | — | — | ACTIVE | KEEP |  |
| `/workforce/training` | training | workforce | 5 endpoint(s) | CAT+SIDE | 1,2,6 | ACTIVE | KEEP |  |

## 2. วิเคราะห์เมนู (Menu analysis)

### 2.1 รายการที่ซ้ำ/หัก (Duplicate & broken hrefs)

- จำนวน catalog items = 140, unique hrefs = 136 → ซ้ำ 4 รายการ
- broken hrefs (catalog/sidebar) = 0 / 0 (ไม่มี broken)
- Duplicate hrefs ใน catalog:
  - `/asset-reliability` → asset_reliability [ความน่าเชื่อถือ & วงจรชีวิต] ความน่าเชื่อถือเครื่องจักร | asset_reliability/dashboard [ความน่าเชื่อถือ & วงจรชีวิต] แดชบอร์ด Reliability
  - `/contractors` → contractor/overview [ผู้รับเหมา & งานภายนอก] ผู้รับเหมา & งานภายนอก | contractor [ผู้รับเหมา & งานภายนอก] ผู้รับเหมา & งานภายนอก
  - `/knowledge/taxonomy` → knowledge/categories [ศูนย์ความรู้] หมวดหมู่ความรู้ | knowledge/tags [ศูนย์ความรู้] แท็กความรู้ | knowledge/config [ศูนย์ความรู้] ตั้งค่าศูนย์ความรู้

### 2.2 จำนวนเมนูหลัก/ย่อยต่อ role (จาก menu_permissions ที่ granted)

| Role | granted keys | ใน catalog | stale keys (ไม่อยู่ใน catalog) |
|---|---:|---:|---:|
| 1 Admin | 185 | 140 | 45 |
| 2 Manager | 177 | 132 | 45 |
| 3 Operate | 39 | 20 | 19 |
| 5 Viewer | 27 | 12 | 15 |
| 6 Asst.Manager | 170 | 130 | 40 |
| 7 Foreman | 67 | 42 | 25 |
| 8 Officer | 51 | 51 | 0 |
| 9 User | 10 | 10 | 0 |
| 10 Officer-Read | 51 | 51 | 0 |
| 4 (unknown) | 12 | 1 | 11 |

### 2.3 บทบาทที่ได้สิทธิ์เกิน (Over-permissioned)

- Role 1 Admin และ Role 2 Manager มี stale keys 45 รายการที่ไม่อยู่ใน menu_catalog (เช่น `iot/alarms`, `reliability/actions`, `safety/loto`, `shutdown/*`, `reports/*`, `workforce/reports`) — 32 รายการไม่มี route จริง (dead keys)
- Role 3 Operate และ Role 7 Foreman มี stale keys 19/25 รายการ รวม safety LOTO/permit และ shutdown — สอดคล้องกับฟีเจอร์ที่ย้ายแล้ว
- Role 5 Viewer มี stale keys 15 รายการ รวม `spare_parts/criticality`, `spare_parts/warehouses`, `safety/reports` (ไม่มี route)
- Role 8 Officer และ Role 10 Officer-Read มี granted set เหมือนกันทุก key (51) — ความต่าง read-only ถูกบังคับที่ `user_permissions` หรือที่อื่น ต้องตรวจสอบ (ดู Step 3)
- Role 4 ไม่มีในตาราง `roles` แต่มี 20 rows ใน `menu_permissions` (12 granted) — ข้อมูล orphan ต้องล้าง

### 2.4 Orphans (29 รายการหลังแก้ regex) — รายละเอียด

| Route | lines | apis | หมายเหตุ |
|---|---:|---:|---|
| `/analytics/esg_carbon` | 119 | 3 | ไม่มีลิงก์; ทับซ้อน dashboard |
| `/analytics/tco` | 135 | 3 | ไม่มีลิงก์; ทับซ้อน dashboard |
| `/approval/center` | 11 | 4 | ซ้ำกับ /approval |
| `/asset_registry/oee` | 126 | 3 | ไม่มีลิงก์; ทับซ้อน dashboard |
| `/asset_registry/plant_map` | 155 | 3 | ไม่มีลิงก์; ทับซ้อน dashboard |
| `/contractors/permits` | 8 | 0 | REDIRECT-SHIM (router.replace) |
| `/dashboard/list` | 544 | 5 | — |
| `/dashboard/my` | 525 | 6 | — |
| `/documents/edit` | 8 | 0 | REDIRECT-SHIM (router.replace) |
| `/documents/engineering-changes` | 9 | 0 | REDIRECT-SHIM (router.replace) |
| `/documents/forms` | 9 | 0 | REDIRECT-SHIM (router.replace) |
| `/documents/manuals` | 9 | 0 | REDIRECT-SHIM (router.replace) |
| `/documents/review` | 8 | 0 | REDIRECT-SHIM (router.replace) |
| `/documents/shutdown` | 9 | 0 | REDIRECT-SHIM (router.replace) |
| `/engineering-changes/edit` | 8 | 0 | REDIRECT-SHIM (router.replace) |
| `/engineering-changes/requests` | 9 | 0 | REDIRECT-SHIM (router.replace) |
| `/knowledge/articles/edit` | 8 | 0 | REDIRECT-SHIM (router.replace) |
| `/my-repairs` | 21 | 4 | LIFF standalone (เข้าจาก LINE) |
| `/pm_am/dashboard` | 243 | 3 | ไม่มีลิงก์; ฟีเจอร์จริง |
| `/reliability/assets/[id]` | 376 | 8 | DETAIL (เข้าผ่าน parent) |
| `/repair-request` | 17 | 0 | REDIRECT-SHIM (router.replace) |
| `/repair/print` | 179 | 3 | ไม่มีลิงก์; ฟีเจอร์จริง |
| `/safety/work_permit/[id]` | 1250 | 5 | DETAIL (เข้าผ่าน parent) |
| `/safety/work_permit/create` | 343 | 5 | — |
| `/settings/notification-prefs` | 322 | 5 | ไม่มีลิงก์; ฟีเจอร์จริง |
| `/settings/notification-rules` | 534 | 6 | ไม่มีลิงก์; ฟีเจอร์จริง |
| `/spare_parts/reservations` | 139 | 3 | ไม่มีลิงก์; ฟีเจอร์จริง |
| `/tv` | 183 | 0 | TV wallboard standalone |
| `/users/leaderboard` | 188 | 3 | ไม่มีลิงก์; ฟีเจอร์จริง |

## 3. Dashboard — จำนวนหน้าและข้อเสนอ widget หลัก 4–6 ตัว

หน้าที่เกี่ยวกับ dashboard/analytics/kpi/cost/budget/report = 42 หน้า (ดู `tmp/dash.txt`)

Dashboard หลัก `/dashboard` (233 บรรทัด) ถูกเรียก 161 ครั้ง (incoming) — เป็น hub หลักของระบบ
Sub-dashboard `/dashboard/*` (12 หน้า) เป็น drill-down ที่ไม่ได้อยู่ในเมนู (เข้าผ่าน registry `frontend/lib/dashboard-registry.ts`)

### ข้อเสนอ: Dashboard หลักควรมี widget 4–6 ตัว (แทนที่จะเป็นหน้ารวม 12 sub-dashboard)

1. **Work Order Status** — จำนวน WO ตามสถานะ + overdue (จาก `/api/v1/repair.php` / `dashboard.php`)
2. **PM Compliance** — % PM ที่ทำตามแผน (จาก `/api/v1/pm_am.php` / `kpi_dashboard.php`)
3. **Asset Availability / Downtime** — MTBF/MTTR + เครื่องจักรที่หยุด (จาก `/api/v1/asset_stats.php` / `mtbf_mttr.php`)
4. **Spare Parts Low Stock** — อะไหล่ต่ำกว่า min (จาก `/api/v1/spare_parts.php`)
5. **SLA / Escalation** — งานเกิน SLA ที่ต้อง escalate (จาก `/api/v1/sla` report / `dashboard.php`)
6. **Safety (PTW/LOTO)** — ใบอนุญาตที่รออนุมัติ/LOTO active (จาก `/api/v1/work_permit.php`)

Drill-down ที่เหลือ (`/dashboard/backlog-aging`, `/dashboard/production-impact`, `/dashboard/wallboard` ฯลฯ) ควรเป็นลิงก์จาก widget ไม่ใช่เมนูหลัก

# Step 2 — Settings / Config / Master Data Audit (appended)

## 4. รายการ settings/config/setup/master/admin routes ทั้งหมด

รวมทั้งที่ซ่อนอยู่ในเมนูของโมดูล (config/taxonomy/templates) — พบ 25 routes ตาม regex settings|config|setup|master|admin|permission|role|taxonomy|template|options|menus|pwa|health|services|design|push|notification

| Route | ประเภท | ตารางหลัก | API | อยู่ในเมนู? | Role (catalog) |
|---|---|---|---|---|---|
| `/asset-reliability/config` | MODULE_CONFIG | asset_reliability/config (settings table group) | asset_reliability.php, csrf.php, profile.php, repair.php, settings.php | Y | 1,2,6 |
| `/calibration/config` | MODULE_CONFIG | calibration_config group | calibration_management.php, csrf.php, profile.php, repair.php, settings.php | Y | 1,2,6 |
| `/forms/designer` | MODULE_CONFIG | form_templates | form_templates.php, profile.php, settings.php | Y | 1,2,6 |
| `/inspections/templates` | MASTER_DATA | inspection templates (inspections.php) | inspections.php, menu_permissions.php, profile.php, settings.php | Y | 1,2,6,8,10 |
| `/knowledge/taxonomy` | MASTER_DATA | knowledge categories/tags | csrf.php, knowledge.php, page_editor.php, profile.php, repair.php, settings.php | Y | 1,2,6,8,10 |
| `/notifications` | MODULE_CONFIG | notification templates/rules | csrf.php, notifications.php, notifications_log.php, profile.php, repair.php, settings.php | Y | 1,2,3,5,6,7,8,9,10 |
| `/notifications/history` | MODULE_CONFIG | notification_logs | notifications_log.php, profile.php, settings.php | Y | 1,2,6 |
| `/rca/taxonomy` | MASTER_DATA | failure taxonomy (failure.php) | csrf.php, failure.php, profile.php, repair.php, settings.php | Y | 1,2,6 |
| `/reliability/config` | MODULE_CONFIG | reliability config group | asset_registry.php, csrf.php, dashboard.php, profile.php, reliability.php, repair.php, reports.php, settings.php | Y | 1,2,6 |
| `/roles` | SYSTEM | roles/user_permissions | profile.php, roles.php, settings.php | Y | 1 |
| `/roles/create` | SYSTEM | roles (detail) | profile.php, roles.php, settings.php | N | — |
| `/roles/edit` | SYSTEM | roles (detail) | profile.php, roles.php, settings.php | N | — |
| `/settings` | SYSTEM | settings + settings_audit_log | my_permissions.php, page_editor.php, profile.php, settings.php | Y | 1 |
| `/settings/design` | SYSTEM | page_layouts (page_editor) | page_editor.php, profile.php, settings.php | Y | — |
| `/settings/health` | SYSTEM | system_health tables | profile.php, settings.php, system_health.php | Y | 1 |
| `/settings/master/[entity]` | MASTER_DATA | 19 master tables via master_data.php | csrf.php, master_data.php, profile.php, repair.php, settings.php | N | — |
| `/settings/menus` | SYSTEM | menu_permissions/bottom_nav_config | menu_permissions.php, profile.php, settings.php | Y | — |
| `/settings/notification-prefs` | USER_PREF | notification_preferences | csrf.php, notifications.php, profile.php, repair.php, settings.php | N | — |
| `/settings/notification-rules` | SYSTEM | notification rules | csrf.php, notifications.php, profile.php, repair.php, settings.php, users.php | N | — |
| `/settings/notifications` | SYSTEM | email_notifications/line settings | email_notify.php, line_notify.php, notifications.php, profile.php, settings.php | Y | 1 |
| `/settings/permission-diff` | SYSTEM | menu_permissions/roles | permission_diff.php, profile.php, settings.php | N | — |
| `/settings/push` | USER_PREF | push_subscriptions | notifications.php, profile.php, push_subscribe.php, settings.php | N | — |
| `/settings/pwa` | SYSTEM | pwa_settings | profile.php, pwa_settings.php, settings.php | Y | — |
| `/settings/repair-options` | MASTER_DATA | repair_options + master_data | csrf.php, master_data.php, profile.php, repair.php, repair_options.php, settings.php | Y | — |
| `/settings/services` | SYSTEM | system_services | profile.php, settings.php, system_services.php | Y | — |

## 5. การจำแนก SYSTEM / MASTER_DATA / MODULE_CONFIG / USER_PREF

| ประเภท | ความหมาย | หน้าที่เข้าข่าย | Role ที่ควรเข้าถึง |
|---|---|---|---|
| SYSTEM | ตั้งค่าระบบ/ความปลอดภัย/การแจ้งเตือน/Integration | /settings, /settings/notifications, /settings/pwa, /settings/services, /settings/health, /settings/menus, /settings/permission-diff, /settings/design, /settings/notification-rules, /roles | Admin (1) |
| MASTER_DATA | ข้อมูลหลักที่ทุกโมดูลใช้ร่วม | /settings/master/[entity], /settings/repair-options, /inspections/templates, /knowledge/taxonomy, /rca/taxonomy, /calibration/standards, /calibration/procedures, /asset_registry/criticality | Manager (2) + Admin (1) |
| MODULE_CONFIG | ตั้งค่าเฉพาะโมดูล | /asset-reliability/config, /calibration/config, /reliability/config, /forms/designer, /notifications | Manager (2) + Admin (1) (บางหน้า Operator) |
| USER_PREF | การตั้งค่าของผู้ใช้แต่ละคน | /settings/notification-prefs, /settings/push, /profile | ทุก role |

## 6. หน้า settings ซ้ำ / เขียนตารางเดียวกัน

| ปัญหา | ไฟล์/route | หลักฐาน |
|---|---|---|
| `/settings` (hub) และ `/settings/repair-options` เขียน `repair_options` ผ่าน endpoint คนละตัว (`repair_options.php` vs `master_data.php`) | /settings/repair-options | apis: repair_options.php + master_data.php ทั้งสอง — อาจมี 2 ทางเขียนตารางเดียวกัน |
| `/notifications` (โมดูล) และ `/settings/notifications` (ระบบ) ทั้งคู่เรียก `notifications.php` + `settings.php` | /notifications, /settings/notifications | ทับซ้อนกัน; ควรมีหน้าเดียว |
| `/knowledge/taxonomy` มี 3 menu keys (categories/tags/config) ชี้ href เดียวกัน | menu_catalog | catalog_duplicates: /knowledge/taxonomy ×3 |
| `/asset-reliability` มี 2 menu keys (overview + dashboard) ชี้ href เดียวกัน | menu_catalog | catalog_duplicates: /asset-reliability ×2 |
| `/contractors` มี 2 menu keys (overview + contractor) ชี้ href เดียวกัน | menu_catalog | catalog_duplicates: /contractors ×2 |
| `/settings/master/[entity]` เป็น generic CRUD ของ 19 ตาราง — ทับซ้อนกับหน้า master เฉพาะ (เช่น /roles, /users, /suppliers) แต่ยังไม่มีหน้า UI สำหรับหลายตาราง | /settings/master/[entity] | master_data.php ENTITIES list |
| `/settings/menus` และ `/settings/permission-diff` ทั้งคู่จัดการ menu_permissions — ซ้ำกันบางส่วน | /settings/menus, /settings/permission-diff | permission_diff.php, menu_permissions.php |

## 7. ค่า hardcoded ในโค้ด/.env ที่ควรเป็น setting ใน DB

| ค่า | ที่พบ | สถานะ | ข้อเสนอ |
|---|---|---|---|
| SLA ตาม priority (critical/high/medium/low) | settings_defaults.php + settings table (`sla_hours_*`) | ✅ เป็น setting แล้ว | คงเดิม |
| Escalation hours / SLA risk hours | settings (`escalation_hours`, `planning_sla_risk_hours`) | ✅ เป็น setting | คงเดิม |
| Session timeout / max login attempts | settings (`session_timeout_mins`, `max_login_attempts`) | ✅ เป็น setting | คงเดิม |
| LINE Channel Access Token | settings (`line_channel_access_token`) + env fallback | ✅ เป็น setting + env fallback | คงเดิม (env fallback สำหรับ bootstrap) |
| Telegram bot token / chat id | settings + env fallback | ✅ เป็น setting + env fallback | คงเดิม |
| Teams webhook / ntfy token | settings + env fallback | ✅ เป็น setting + env fallback | คงเดิม |
| Min/Max stock, reorder point | ต่อ spare part (master data `spare_parts`) | ✅ เป็น master data | คงเดิม |
| Calibration alert days | settings (`calibration_alert_days`) | ✅ เป็น setting | คงเดิม |
| Contractor 30/60/90-day thresholds | hardcoded ใน SQL (contractor.php) | ❌ hardcoded | ควรย้ายเป็น setting (หรืออย่างน้อยเป็นค่าคงที่ใน settings_defaults) |
| PM reminder 20h window | hardcoded ใน pm_reminders.php | ❌ hardcoded | ควรเป็น setting |
| IoT condition 24h window | hardcoded ใน iot_condition.php | ❌ hardcoded | ควรเป็น setting |
| KPI lookback 30/90/180 วัน | hardcoded ใน kpi.php | ❌ hardcoded | ควรเป็น setting (หรืออย่างน้อย configurable) |

## 8. โครงสร้างที่เสนอ: "ตั้งค่าระบบ" (Admin only) และ "ข้อมูลหลัก" (Manager/Admin)

### 8.1 ตั้งค่าระบบ (Admin only) — route กลุ่ม `/settings/*`

| กลุ่มย่อย | route | role |
|---|---|---|
| ทั่วไป & แบรนด์ | /settings (topic company/system) | Admin |
| ความปลอดภัย & เซสชัน | /settings (topic system) + /roles + /users | Admin |
| เมนู & สิทธิ์ | /settings/menus, /settings/permission-diff | Admin |
| การแจ้งเตือน (LINE/Email/Push/Teams) | /settings/notifications, /settings/notification-rules, /settings/push | Admin |
| UI & PWA | /settings/design, /settings/pwa | Admin |
| Integration (Sage/ERP) | /settings (topic erp) + /settings/services | Admin |
| สุขภาพระบบ | /settings/health | Admin |
| หน้าเว็บที่สร้างเอง | /pages, /editor/builder | Admin |

### 8.2 ข้อมูลหลัก (Manager/Admin) — route กลุ่ม master data

| กลุ่มย่อย | route | role |
|---|---|---|
| แผนก/สถานที่/โซน | /settings/master/departments, plants, locations, work_zones | Manager+Admin |
| รหัสความเสีย/งานซ่อม | /settings/master/failure_codes, repair_codes, repair_types, repair_tags | Manager+Admin |
| อะไหล่ (หน่วย/กลุ่ม) | /settings/master/spare_part_units, spare_part_groups | Manager+Admin |
| วันหยุด | /settings/master/holidays | Manager+Admin |
| ตัวเลือกแจ้งซ่อม | /settings/repair-options | Manager+Admin |
| หมวดความรู้ | /knowledge/taxonomy | Manager+Admin |
| หมวด RCA | /rca/taxonomy | Manager+Admin |
| มาตรฐาน/ขั้นตอนสอบเทียบ | /calibration/standards, /calibration/procedures | Manager+Admin |
| ความสำคัญเครื่องจักร | /asset_registry/criticality | Manager+Admin |
| แม่แบบตรวจ | /inspections/templates | Manager+Admin |
| ผู้รับเหมา (master) | /contractors (list) | Manager+Admin |
| ผู้ใช้ & บทบาท | /users, /roles | Admin |

### 8.3 การ redirect ที่เสนอ

- `/settings/repair-options` → คง route แต่ย้ายเมนูจาก "ระบบ & ตั้งค่า" ไป "ข้อมูลหลัก"
- `/settings/master/[entity]` → คง route; เพิ่มลิงก์จาก /settings hub (มีอยู่แล้ว) และจากเมนู "ข้อมูลหลัก"
- `/knowledge/taxonomy`, `/rca/taxonomy`, `/calibration/standards`, `/asset_registry/criticality`, `/inspections/templates` → ย้ายเมนูจาก module menu ไป "ข้อมูลหลัก" (route ไม่เปลี่ยน)
- `/settings/notification-prefs`, `/settings/notification-rules` → เพิ่มลิงก์จาก /profile และ /settings (route ไม่เปลี่ยน)
- ห้ามเปลี่ยน route/URL ตาม UI_MIGRATION.md

### 8.4 หมายเหตุ "ไม่แน่ใจ"
- `/settings/repair-options` เขียน `repair_options` ผ่านทั้ง `repair_options.php` (GET only) และ `master_data.php` (POST/PUT) — ต้องตรวจสอบว่า write path จริงเป็น endpoint ไหน (ดู frontend code ของหน้า)
- Role 8 Officer และ Role 10 Officer-Read granted set เหมือนกัน — ความต่าง read-only อาจบังคับที่ `user_permissions` หรือใน endpoint; ต้องตรวจสอบ `perm_allowed` + endpoint-level checks (Step 3)
- `/settings/master/[entity]` GET ไม่ตรวจ permission (เฉพาะ POST/PUT/DELETE ตรวจ `settings:manage`) — ข้อมูล master อ่านได้โดยทุกคนที่ login; ต้องยืนยันว่าตั้งใจหรือไม่