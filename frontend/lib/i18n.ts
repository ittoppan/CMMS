"use client";

import { useEffect, useState } from "react";

/**
 * i18n EN/TH — ระบบสองภาษา
 * =========================
 * วิธีใช้:
 *   import { t, useLang, setUserLang, tPage, tSection, usePageHero } from "@/lib/i18n";
 *
 *   t("menu.dashboard")              → แปลคีย์พจนานุกรม
 *   tPage("/repair")                 → ชื่อหน้า (breadcrumb)
 *   tSection("/repair")              → ชื่อหมวด (breadcrumb)
 *   usePageHero("repair")            → { eyebrow, title, desc } ของหน้า (hero)
 *   useLang()                        → ภาษาปัจจุบัน (reactive — UI อัปเดตทันที)
 *   setUserLang("en" | "th")         → สลับภาษา (เก็บ localStorage + แจ้งทุก listener)
 *
 * ค่าเริ่มต้น: อ่านจาก settings key `lang_default` (th/en) — applySystemLang() เรียกตอน app mount
 */

export type Lang = "th" | "en";

// ════════════════ พจนานุกรมหลัก ════════════════
const DICT: Record<string, { th: string; en: string }> = {
  // ── หมวดเมนู (SideNav sections) ──
  "nav.overview": { th: "ภาพรวม", en: "Overview" },
  "nav.work_orders": { th: "งานซ่อม (ใบงาน)", en: "Work Orders" },
  "nav.planning": { th: "แผนงาน & ตาราง PM", en: "PM Plans & Schedule" },
  "nav.shutdown": { th: "หยุดเครื่อง & Turnaround", en: "Shutdown & Turnaround" },
  "nav.supervisor": { th: "หัวหน้างาน (Supervisor)", en: "Supervisor Desk" },
  "nav.workforce": { th: "กำลังคนและคุณสมบัติ", en: "Workforce & Competency" },
  "nav.approval_docs": { th: "การอนุมัติ & เอกสาร", en: "Approval & Documents" },
  "nav.phase32_docs": { th: "วิศวกรรม & เอกสารควบคุม", en: "Engineering & Controlled Documents" },
  "nav.knowledge": { th: "ศูนย์ความรู้", en: "Knowledge Center" },
  "nav.pm_machines": { th: "เครื่องจักร & สินทรัพย์", en: "Machines & Assets" },
  "nav.spare_parts": { th: "คลังอะไหล่", en: "Spare Parts" },
  "nav.analytics_reports": { th: "วิเคราะห์ & รายงาน", en: "Analytics & Reports" },
  "nav.cost_budget": { th: "ค่าใช้จ่าย & งบประมาณ", en: "Cost & Budget" },
  "nav.failure_rca": { th: "วิเคราะห์ความเสียหาย & Root Cause", en: "Failure Analysis & RCA" },
  "nav.contractors": { th: "ผู้รับเหมา & งานภายนอก", en: "Contractors & External Work" },
  "nav.safety_iot": { th: "ความปลอดภัย & IoT", en: "Safety & IoT" },
  "nav.people": { th: "บุคลากร", en: "People" },
  "nav.system": { th: "ระบบ & ตั้งค่า", en: "System & Settings" },
  "nav.pm_check": { th: "PM & ตรวจเช็ค", en: "PM & Inspection" },
  "nav.machines": { th: "เครื่องจักร", en: "Machines & Assets" },
  "nav.safety": { th: "ความปลอดภัย", en: "Safety" },
  "nav.analytics": { th: "รายงาน & วิเคราะห์", en: "Reports & Analytics" },
  "nav.reliability": { th: "ความน่าเชื่อถือ & RCA", en: "Reliability & RCA" },
  "nav.workforce_contractors": { th: "กำลังคน & ผู้รับเหมา", en: "Workforce & Contractors" },
  "nav.docs_knowledge": { th: "เอกสาร & ความรู้", en: "Documents & Knowledge" },
  "nav.account": { th: "บัญชี", en: "Account" },
  "nav.calibration": { th: "สอบเทียบเครื่องมือวัด", en: "Calibration" },
  "nav.parts_external": { th: "อะไหล่ & ผู้รับเหมา", en: "Spare Parts & Contractors" },
  "nav.knowledge_ops": { th: "ความรู้ เอกสาร & ความปลอดภัย", en: "Knowledge, Docs & Safety" },
  "nav.frequent": { th: "ใช้บ่อย", en: "Frequently used" },
  "nav.show_more": { th: "แสดงเพิ่มเติม", en: "Show more" },
  "nav.show_less": { th: "ย่อรายการ", en: "Show less" },
  "sidebar.search": { th: "ค้นหาเมนู…", en: "Search menu…" },
  "sidebar.no_results": { th: "ไม่พบเมนูที่ค้นหา", en: "No menus found" },

  // ── เมนูหลัก (SideNav items) ──
  "menu.dashboard": { th: "ศูนย์รวม Dashboard", en: "Dashboard Hub" },
  // ── แดชบอร์ดส่วนบุคคล (My Dashboard) ──
  "mydash.title": { th: "แดชบอร์ดของฉัน", en: "My Dashboard" },
  "mydash.assigned": { th: "งานที่ได้รับมอบหมาย", en: "Assigned to me" },
  "mydash.in_progress": { th: "กำลังดำเนินการ", en: "In progress" },
  "mydash.completed": { th: "เสร็จสิ้น", en: "Completed" },
  "mydash.overdue": { th: "เกินกำหนด", en: "Overdue" },
  "mydash.assigned_hint": { th: "รอรับงาน / ยังไม่เริ่ม", en: "Waiting to start" },
  "mydash.in_progress_hint": { th: "งานที่กำลังทำอยู่", en: "Currently being worked on" },
  "mydash.completed_hint": { th: "รอตรวจรับ + ตรวจรับแล้ว", en: "Awaiting verification + verified" },
  "mydash.overdue_hint": { th: "ต้องจัดการก่อน", en: "Needs attention first" },
  "mydash.work_orders": { th: "ใบงานของฉัน", en: "My Work Orders" },
  "mydash.workload": { th: "ภาระงานและความคืบหน้า", en: "Workload & Progress" },
  "mydash.performance": { th: "ผลงานของฉัน", en: "My Performance" },
  "mydash.timeline": { th: "งานที่ใกล้ถึงกำหนด", en: "Upcoming Due" },
  "mydash.quick_actions": { th: "ทางลัด", en: "Quick Actions" },
  "mydash.completion_rate": { th: "อัตราความสำเร็จ", en: "Completion rate" },
  "mydash.this_month": { th: "เดือนนี้", en: "This month" },
  "mydash.view_all": { th: "ดูทั้งหมด", en: "View all" },
  "mydash.jobs": { th: "งาน", en: "jobs" },
  "mydash.on_duty": { th: "พร้อมปฏิบัติงาน", en: "On duty" },
  "mydash.avg_repair": { th: "เวลาเฉลี่ยต่องาน", en: "Avg. repair time" },
  "mydash.sla": { th: "อัตราตาม SLA", en: "SLA achievement" },
  "mydash.jobs_month": { th: "งานเสร็จ / เดือน", en: "Jobs completed / month" },
  "mydash.rework": { th: "อัตรางานแก้", en: "Rework rate" },
  "mydash.pm_compliance": { th: "ความครบถ้วน PM", en: "PM compliance" },
  "mydash.last_30d": { th: "30 วันล่าสุด", en: "Last 30 days" },
  "mydash.last_14d": { th: "14 วันล่าสุด", en: "Last 14 days" },
  "mydash.created": { th: "เปิดงานใหม่", en: "Created" },
  "mydash.closed_jobs": { th: "ปิดงาน", en: "Completed" },
  "mydash.no_trend": { th: "ยังไม่มีข้อมูลย้อนหลังเพียงพอ", en: "Not enough history yet" },
  "mydash.no_source": { th: "ยังไม่มีแหล่งข้อมูล", en: "No data source yet" },
  "mydash.real_data": { th: "ข้อมูลจริง", en: "Real data" },
  "mydash.no_due": { th: "ยังไม่มีงานที่ใกล้ถึงกำหนด", en: "No upcoming due dates" },
  "mydash.no_due_hint": { th: "เมื่อมีงานที่ได้รับมอบหมาย กำหนดส่งจะแสดงที่นี่", en: "Assigned work with due dates will appear here" },
  "mydash.loading": { th: "กำลังโหลด…", en: "Loading…" },
  "mydash.footnote": { th: "หน้านี้แสดงเฉพาะข้อมูลจริงจากระบบ (กรองตามสิทธิ์/ผู้ใช้ที่ล็อกอิน) ตัวชี้วัดที่ยังไม่มีแหล่งข้อมูลจะแสดง N/A อย่างชัดเจน และไม่มีการใส่ข้อมูลสมมติ", en: "This page shows only real system data (scoped to the signed-in user's permissions). Metrics without a real source are labelled N/A — no sample data is used." },
  "mydash.due": { th: "กำหนดส่ง", en: "Due" },
  "mydash.no_asset": { th: "ไม่ระบุเครื่องจักร", en: "No machine specified" },
  "mydash.completed_from": { th: "เสร็จแล้ว {done} จาก {total} งานที่เกี่ยวข้อง", en: "{done} completed out of {total} related jobs" },
  "mydash.no_status": { th: "ยังไม่มีข้อมูลสถานะงาน", en: "No job status data yet" },
  "menu.repairs": { th: "ใบสั่งงานซ่อมทั้งหมด", en: "All Work Orders" },
  "menu.repair_request": { th: "แจ้งซ่อมด่วน", en: "Quick Repair Request" },
  "menu.repair_assign": { th: "มอบหมายงาน", en: "Assign Jobs" },
  "menu.my_tasks": { th: "งานของฉัน (ซ่อม + PM)", en: "My Tasks (Repair + PM)" },
  "menu.field_work": { th: "โหมดภาคสนาม", en: "Field Work" },
  "menu.tracking": { th: "ติดตามงานซ่อม", en: "Repair Tracking" },
  "menu.workload": { th: "ภาระงานช่าง", en: "Technician Workload" },
  "menu.kanban": { th: "กระดานคัมบัง", en: "Kanban Board" },
  "menu.history": { th: "ประวัติงานซ่อม", en: "Repair History" },
  "menu.approval": { th: "ศูนย์อนุมัติเอกสาร", en: "Approval Center" },
  "menu.supervisor": { th: "คิวงานหัวหน้างาน", en: "Supervisor Desk" },
  "menu.supervisor_queue": { th: "คิวงานทั้งหมด", en: "Work Queue" },
  "menu.supervisor_review": { th: "ทบทวนคำขอแจ้งซ่อม", en: "Review Requests" },
  "menu.supervisor_plan": { th: "วางแผน & จัดตาราง", en: "Plan & Schedule" },
  "menu.planning": { th: "ศูนย์วางแผนซ่อมบำรุง", en: "Planning Center" },
  "menu.planning_calendar": { th: "ตารางวางแผนงาน (เดือน)", en: "Monthly Timeline Planner" },
  "menu.field_my_plan": { th: "แผนงานของฉัน", en: "My Plan" },
  "menu.shutdown": { th: "ศูนย์หยุดเครื่อง & Turnaround", en: "Shutdown & Turnaround" },
  "menu.predictive_maintenance": { th: "พยากรณ์การซ่อมบำรุง", en: "Predictive Maintenance" },
  "menu.workforce": { th: "กำลังคนและคุณสมบัติ", en: "Workforce & Competency" },
  "menu.workforce_people": { th: "ข้อมูลช่าง", en: "People Records" },
  "menu.workforce_skills": { th: "ทะเบียนทักษะ", en: "Skill Catalog" },
  "menu.workforce_certs": { th: "ใบรับรองและสิทธิ์", en: "Certifications" },
  "menu.workforce_training": { th: "หลักสูตรและอบรม", en: "Courses & Training" },
  "menu.workforce_capacity": { th: "ความจุและภาระงาน", en: "Capacity Board" },
  "menu.workforce_shifts": { th: "กะและการลา", en: "Shifts & Leave" },
  "menu.workforce_crews": { th: "ทีมงาน", en: "Crews" },
  "menu.workforce_mine": { th: "ข้อมูลของฉัน", en: "My Competency" },
  "menu.workforce_conflicts": { th: "ความพร้อมและการจัดช่าง", en: "Readiness & Crewing" },
  "menu.supervisor_verify": { th: "ตรวจรับงาน (Verify)", en: "Verify Work" },
  "menu.forms": { th: "ศูนย์แบบฟอร์ม", en: "Forms Center (F-EN)" },
  "menu.forms_designer": { th: "ออกแบบแบบฟอร์มดิจิทัล", en: "Form Designer" },
  "menu.manuals": { th: "คู่มือการใช้งาน", en: "User Manuals" },
  "menu.pm_am": { th: "ตารางแผน PM", en: "PM Schedule" },
  "menu.pm_calendar": { th: "ปฏิทิน PM/AM", en: "PM/AM Calendar" },
  "menu.pm_checksheet": { th: "ทำเช็คชีท PM", en: "Run PM Checksheet" },
  "menu.pm_create": { th: "สร้างแผน PM", en: "Create PM Plan" },
  "menu.pm_batch": { th: "สร้างแผนแบบกลุ่ม", en: "Batch Schedule" },
  "menu.inspections": { th: "ตรวจเช็ครอบ", en: "Round Inspections" },
  "menu.inspections_run": { th: "ทำเช็คลิสต์ทันที", en: "Run Checklist Now" },
  "menu.inspections_templates": { th: "จัดการ Template ตรวจ", en: "Inspection Templates" },
  "menu.asset_registry": { th: "ทะเบียนเครื่องจักร", en: "Machine Registry" },
  "menu.qr_sheet": { th: "แผ่น QR เครื่องจักร", en: "Machine QR Sheets" },
  "menu.facility_layout": { th: "ผังอาคารและพอร์ต", en: "Facility Layout & Ports" },
  "menu.bom_tree": { th: "ผังชิ้นส่วน (BOM)", en: "Parts Tree (BOM)" },
  "menu.criticality": { th: "ลำดับความสำคัญ A/B/C", en: "Criticality A/B/C" },
  "menu.asset_reliability": { th: "ความน่าเชื่อถือ & วงจรชีวิต (Reliability)", en: "Asset Reliability & Lifecycle" },
  "menu.asset_reliability_dashboard": { th: "แดชบอร์ด Reliability", en: "Reliability Dashboard" },
  "menu.asset_reliability_critical": { th: "เครื่องสำคัญ (A/B/C/D)", en: "Critical Assets" },
  "menu.asset_reliability_lifecycle": { th: "สถานะวงจรชีวิต", en: "Lifecycle Status" },
  "menu.asset_reliability_aging": { th: "เครื่องถึงกำหนดศึกษา", en: "Aging Review" },
  "menu.asset_reliability_replacement": { th: "เปลี่ยนชิ้นส่วน Components", en: "Component Replacements" },
  "menu.asset_reliability_overhaul": { th: "งานยกเครื่อง (Overhaul)", en: "Overhauls" },
  "menu.asset_reliability_data_quality": { th: "คุณภาพข้อมูล Asset", en: "Data Quality" },
  "menu.asset_reliability_reports": { th: "รายงาน Reliability", en: "Reliability Reports" },
  "menu.asset_reliability_config": { th: "ตั้งค่า Reliability", en: "Reliability Settings" },
  "menu.equipment_borrowing": { th: "ยืม-คืนอุปกรณ์", en: "Tool Borrowing" },
  "menu.calibration": { th: "สอบเทียบเครื่องมือวัด", en: "Calibration" },
  "menu.calibration_dashboard": { th: "แดชบอร์ดสอบเทียบ", en: "Calibration Dashboard" },
  "menu.calibration_instruments": { th: "เครื่องมือวัด (Instrument Master)", en: "Instruments" },
  "menu.calibration_plans": { th: "แผนสอบเทียบ", en: "Calibration Plans" },
  "menu.calibration_schedule": { th: "ตารางสอบเทียบ", en: "Calibration Schedule" },
  "menu.calibration_standards": { th: "มาตรฐานอ้างอิง", en: "Reference Standards" },
  "menu.calibration_procedures": { th: "ขั้นตอนสอบเทียบ", en: "Calibration Procedures" },
  "menu.calibration_certificates": { th: "ใบรับรองสอบเทียบ", en: "Certificates" },
  "menu.calibration_oot": { th: "OOT / นอกเกณฑ์", en: "OOT Events" },
  "menu.calibration_reports": { th: "รายงานสอบเทียบ", en: "Calibration Reports" },
  "menu.calibration_data_quality": { th: "คุณภาพข้อมูลสอบเทียบ", en: "Calibration Data Quality" },
  "menu.calibration_mobile": { th: "สอบเทียบบนมือถือ", en: "Mobile Calibration" },
  "menu.calibration_config": { th: "ตั้งค่าสอบเทียบ", en: "Calibration Config" },
  "menu.calibration_po": { th: "PO งานสอบเทียบ", en: "Calibration PO" },
  "menu.calibration_tracking": { th: "ติดตามงานสอบเทียบ", en: "Calibration Tracking" },
  "menu.mtbf_mttr": { th: "วิเคราะห์ MTBF/MTTR", en: "MTBF/MTTR Analysis" },
  "menu.production_hours": { th: "ชั่วโมงการผลิต", en: "Production Hours" },
  "menu.spare_parts": { th: "คลังสต็อกอะไหล่", en: "Spare Parts Stock" },
  "menu.spare_overview": { th: "ภาพรวมสต็อก & การเบิก", en: "Stock & Usage Overview" },
  "menu.spare_balances": { th: "ยอดคงเหลืออะไหล่", en: "Stock Balances" },
  "menu.spare_reorder": { th: "แนะนำสั่งซื้ออะไหล่", en: "Spare Reorder" },
  "menu.spare_returns": { th: "สต็อกอะไหล่คืนซาก", en: "Part Returns (Scrap)" },
  "menu.issue_center": { th: "ศูนย์เบิก-จ่าย Sage", en: "Issue Center (Sage)" },
  "menu.sage_po": { th: "รับอะไหล่จาก PO", en: "Receive from PO" },
  "menu.sage_shipments": { th: "Sage 300 I/C Shipments", en: "Sage 300 I/C Shipments" },
  "menu.sage_sync": { th: "ซิงค์สต็อก Sage 300", en: "Sync Stock (Sage 300)" },
  "menu.optimization": { th: "AI EOQ & สต็อกค้าง", en: "AI EOQ & Dead Stock" },
  "menu.stock_take": { th: "นับสต็อกจริง", en: "Stock Take" },
  "menu.suppliers": { th: "ผู้ผลิต & คะแนนผู้ขาย", en: "Suppliers & Scores" },
  "menu.analytics_kpi": { th: "KPI ผู้บริหาร", en: "Executive KPI" },
  "menu.analytics_bi": { th: "คลังข้อมูลและ BI", en: "Data Warehouse & BI" },
  "menu.analytics_advanced": { th: "วิเคราะห์เจาะลึก", en: "Drill-down Analytics" },
  "menu.analytics_intelligence": { th: "ศูนย์วิเคราะห์อัจฉริยะ", en: "Intelligence Center" },
  "menu.reports": { th: "ศูนย์รวมรายงาน", en: "Reports Center" },
  "menu.reports_pdf": { th: "รายงาน PDF ผู้บริหาร", en: "Executive PDF Report" },
  "menu.reports_excel": { th: "ส่งออก Excel / CSV", en: "Export Excel / CSV" },
  "menu.reports_import": { th: "นำเข้า Excel", en: "Import Excel" },
  "menu.andon_board": { th: "จอ Andon TV (โรงงาน)", en: "Andon TV Board" },
  "menu.cost": { th: "ศูนย์วิเคราะห์ต้นทุน", en: "Cost Analysis Center" },
  "menu.budget": { th: "จัดการงบประมาณ", en: "Budget Management" },
  "menu.rca": { th: "วิเคราะห์ความเสียหาย", en: "Failure Analysis" },
  "menu.rca_events": { th: "เหตุการณ์ความเสียหาย", en: "Failure Events" },
  "menu.rca_taxonomy": { th: "จัดการหมวดความเสียหาย", en: "Failure Taxonomy" },
  "menu.contractors": { th: "ผู้รับเหมา & งานภายนอก", en: "Contractors & External Work" },
  "menu.contractors_registry": { th: "ทะเบียนผู้รับเหมา", en: "Contractor Registry" },
  "menu.contractors_work": { th: "งานภายนอก (External Work)", en: "External Work Board" },
  "menu.documents": { th: "เอกสารควบคุม", en: "Controlled Documents" },
  "menu.engineering_changes": { th: "Engineering Change (ECR)", en: "Engineering Change (ECR)" },
  "menu.knowledge": { th: "ศูนย์ความรู้", en: "Knowledge Center" },
  "menu.knowledge_search": { th: "ค้นหาความรู้", en: "Knowledge Search" },
  "menu.knowledge_articles": { th: "บทความความรู้", en: "Knowledge Articles" },
  "menu.knowledge_articles_create": { th: "เขียนบทความใหม่", en: "New Article" },
  "menu.knowledge_gaps": { th: "ช่องว่างความรู้", en: "Knowledge Gaps" },
  "menu.knowledge_reviews": { th: "งานทบทวนความรู้", en: "Knowledge Reviews" },
  "menu.knowledge_categories": { th: "หมวดหมู่ความรู้", en: "Knowledge Categories" },
  "menu.knowledge_usage": { th: "สถิติการใช้งาน", en: "Usage Analytics" },
  "menu.loto": { th: "ใบอนุญาตทำงานเสี่ยง (PTW)", en: "Work Permit (PTW)" },
  "menu.iot_monitor": { th: "มอนิเตอร์เซนเซอร์ IoT", en: "IoT Sensor Monitor" },
  "menu.users": { th: "ผู้ใช้งานระบบ", en: "Users" },
  "menu.roles": { th: "บทบาท & สิทธิ์", en: "Roles & Permissions" },
  "menu.register": { th: "ลงทะเบียนผูกบัญชี LINE", en: "Link LINE Account" },
  "menu.notifications": { th: "ศูนย์แจ้งเตือน", en: "Notifications" },
  "menu.alert_center": { th: "ศูนย์รวมสัญญาณเตือน", en: "Alert Center" },
  "menu.notifications_history": { th: "ประวัติการส่ง LINE", en: "LINE Send History" },
  "menu.settings_notifications": { th: "รูปแบบการแจ้งเตือน LINE", en: "LINE Notification Templates" },
  "menu.settings": { th: "ตั้งค่าระบบทั้งหมด", en: "System Settings" },
  "menu.settings_menus": { th: "สิทธิ์เมนูตามบทบาท", en: "Menu Permissions" },
  "menu.audit_log": { th: "บันทึกการตรวจสอบ", en: "Audit Log" },
  "menu.feedback": { th: "ส่งความคิดเห็น / แจ้งปัญหา", en: "Feedback & Issues" },
  "menu.system_health": { th: "สุขภาพระบบ (มอนิเตอร์)", en: "System Health" },
  "menu.settings_services": { th: "บริการและสถานะการรัน", en: "Services & Status" },
  "menu.settings_pwa": { th: "ไอคอนแอปมือถือ", en: "PWA Icons (Mobile App)" },
  "menu.settings_design": { th: "ปรับแต่งหน้าตาของระบบ", en: "Page Designer" },
  "menu.settings_repair_options": { th: "ตัวเลือกฟอร์มแจ้งซ่อม", en: "Repair Form Options" },
  "menu.settings_notification_prefs": { th: "การแจ้งเตือนของฉัน", en: "My Notification Preferences" },
  "menu.settings_notification_rules": { th: "กฎการแจ้งเตือนอัตโนมัติ", en: "Notification Rules" },
  "menu.builder": { th: "สร้างหน้าเว็บแบบลากวาง", en: "Visual Page Builder" },
  "menu.pages": { th: "หน้าเว็บที่สร้างเอง", en: "Custom Pages" },
  "menu.profile": { th: "โปรไฟล์", en: "Profile" },
  "menu.logout": { th: "ออกจากระบบ", en: "Log out" },
  "access_denied.title": { th: "ไม่มีสิทธิ์เข้าถึงหน้านี้", en: "Access Denied" },
  "access_denied.desc": { th: "บทบาทของคุณไม่มีสิทธิ์ดูเนื้อหานี้ หากจำเป็นต้องใช้ กรุณาติดต่อผู้ดูแลระบบ", en: "Your role does not have permission to view this content. Contact an administrator if you need access." },
  "access_denied.back": { th: "กลับหน้าแรก", en: "Back to dashboard" },
  "access_denied.retry": { th: "ลองใหม่", en: "Retry" },

  // ── Bottom nav มือถือ ──
  "bottom.dashboard": { th: "หน้าแรก", en: "Home" },
  "bottom.my_tasks": { th: "งานของฉัน", en: "My Tasks" },
  "bottom.scan": { th: "สแกน", en: "Scan" },
  "bottom.repair_request": { th: "แจ้งซ่อม", en: "Report" },
  "bottom.tracking": { th: "ติดตามงาน", en: "Track" },
  "bottom.checksheet": { th: "เช็คชีตตามแผน", en: "Checksheet" },
  "bottom.pm_calendar": { th: "แผน PM", en: "PM Plan" },
  "bottom.asset_registry": { th: "เครื่องจักร", en: "Machines" },
  "bottom.qr_sheet": { th: "สแกน QR", en: "Scan QR" },
  "bottom.analytics": { th: "คลังข้อมูล", en: "Analytics" },
  "bottom.notifications": { th: "แจ้งเตือน", en: "Alerts" },
  "bottom.reports_excel": { th: "ส่งออก Excel", en: "Export Excel" },
  "bottom.reports_pdf": { th: "รายงาน PDF", en: "PDF Report" },
  "bottom.settings": { th: "ตั้งค่า", en: "Settings" },
  "bottom.planning_calendar": { th: "ตารางวางแผน", en: "Plan" },

  // ── สถานะ ──
  "status.open": { th: "รอดำเนินการ", en: "Open" },
  "status.pending": { th: "รอดำเนินการ", en: "Pending" },
  "status.due": { th: "ถึงกำหนด", en: "Due" },
  "status.in_progress": { th: "กำลังซ่อม", en: "In Progress" },
  "status.completed": { th: "เสร็จสิ้น", en: "Completed" },
  "status.closed": { th: "ปิดงาน", en: "Closed" },
  "status.resolved": { th: "แก้ไขแล้ว", en: "Resolved" },
  "status.rejected": { th: "ปฏิเสธ", en: "Rejected" },
  "status.cancelled": { th: "ยกเลิก", en: "Cancelled" },
  "status.skipped": { th: "ข้ามรอบ", en: "Skipped" },
  "status.overdue": { th: "เกินกำหนด", en: "Overdue" },
  "status.approved": { th: "อนุมัติแล้ว", en: "Approved" },
  "status.pending_approval": { th: "รออนุมัติ/วางแผน", en: "Pending Approval" },
  "status.waiting_approval": { th: "รออนุมัติ", en: "Waiting Approval" },
  "status.draft": { th: "ร่างแผนงาน", en: "Draft" },
  "status.accepted": { th: "รับงานแล้ว", en: "Accepted" },
  "status.paused": { th: "หยุดชั่วคราว", en: "Paused" },
  "status.waiting_external": { th: "รอหน่วยภายนอก", en: "Waiting External" },
  "status.pending_verification": { th: "รอตรวจรับ", en: "Pending Verification" },
  "status.verified": { th: "ตรวจรับแล้ว", en: "Verified" },
  "status.pending_review": { th: "รอทบทวน", en: "Pending Review" },
  "status.pending_plan": { th: "รอวางแผน", en: "Pending Plan" },

  // ── Offline Sync (Phase 19) ──
  "sync.menu": { th: "ศูนย์ซิงก์ Offline", en: "Sync Center" },
  "sync.status.online": { th: "ออนไลน์", en: "Online" },
  "sync.status.offline": { th: "ออฟไลน์ — ข้อมูลบันทึกในเครื่อง จะซิงก์เมื่อกลับมามีเน็ต", en: "Offline — saved on device, syncs when back online" },
  "sync.status.reconnecting": { th: "กำลังเชื่อมต่อใหม่…", en: "Reconnecting…" },
  "sync.status.syncing": { th: "กำลังซิงก์…", en: "Syncing…" },
  "sync.status.sync_error": { th: "ซิงก์มีรายการที่ค้างอยู่", en: "Sync pending items" },
  "sync.now": { th: "ซิงก์เดี๋ยวนี้", en: "Sync Now" },
  "sync.last_run": { th: "ซิงก์ล่าสุด", en: "Last sync" },
  "sync.never": { th: "—", en: "Never" },
  "sync.queue.empty": { th: "ไม่มีรายการค้างซิงก์ — ข้อมูลอัปเดตครบแล้ว", en: "All caught up — nothing waiting to sync" },
  "sync.queue.title": { th: "คิวซิงก์ ({n})", en: "Sync queue ({n})" },
  "sync.stat.pending": { th: "รอส่ง", en: "Pending" },
  "sync.stat.failed": { th: "ส่งไม่สำเร็จ", en: "Failed" },
  "sync.stat.conflict": { th: "ข้อมูลขัดแย้ง", en: "Conflicts" },
  "sync.stat.sent_today": { th: "ส่งสำเร็จวันนี้", en: "Sent today" },
  "sync.st.in_pending": { th: "รอส่ง", en: "Pending" },
  "sync.st.syncing": { th: "กำลังส่ง", en: "Syncing" },
  "sync.st.success": { th: "ส่งแล้ว", en: "Done" },
  "sync.st.failed": { th: "ส่งไม่สำเร็จ", en: "Failed" },
  "sync.st.conflict": { th: "ขัดแย้ง", en: "Conflict" },
  "sync.retry_item": { th: "ส่งอีกครั้ง", en: "Retry" },
  "sync.remove_item": { th: "ลบรายการ", en: "Remove" },
  "sync.conflict_hint": { th: "ข้อมูลถูกแก้ไขจากหน้าอื่น — เปิดหน้างาน ตรวจสอบและลองใหม่ หรือลบรายการนี้", en: "Data changed elsewhere — open the record, review, then retry or remove" },
  "sync.failed_hint": { th: "ระบบปฏิเสธรายการนี้ (สิทธิ์/ข้อมูล) — ตรวจสอบแล้วลองใหม่ หรือลบรายการ", en: "Server rejected this item (permission/data) — review then retry or remove" },
  "sync.retrying_in": { th: "จะลองใหม่อัตโนมัติใน {s} วิ", en: "Auto retry in {s}s" },
  "sync.attachments_stored": { th: "รูปที่เก็บในเครื่อง: {n} รายการ (~{mb} MB)", en: "Local photos: {n} (~{mb} MB)" },
  "sync.badge.tooltip": { th: "มีงานค้างซิงก์ {n} รายการ", en: "{n} item(s) waiting to sync" },
  "sync.chip.pending": { th: "รอซิงก์", en: "Pending sync" },
  "sync.saved_offline_note": { th: "บันทึกลงเครื่องแล้ว — จะส่งเข้าสู่ระบบเมื่อกลับมาออนไลน์", en: "Saved on this device — will sync when online" },
  "sync.browser_cache": { th: "พื้นที่เบราว์เซอร์ที่ใช้: {mb} MB", en: "Browser storage used: {mb} MB" },
  "sync.more_items": { th: "… อีก {n} รายการ", en: "… {n} more" },

  // ── ปุ่ม / แอคชันกลาง ──
  "action.save": { th: "บันทึก", en: "Save" },
  "action.save_changes": { th: "บันทึกการเปลี่ยนแปลง", en: "Save Changes" },
  "action.save_close": { th: "บันทึกและปิด", en: "Save & Close" },
  "action.cancel": { th: "ยกเลิก", en: "Cancel" },
  "action.edit": { th: "แก้ไข", en: "Edit" },
  "action.update": { th: "อัปเดต", en: "Update" },
  "action.delete": { th: "ลบ", en: "Delete" },
  "action.confirm": { th: "ยืนยัน", en: "Confirm" },
  "action.search": { th: "ค้นหา", en: "Search" },
  "action.close": { th: "ปิด", en: "Close" },
  "action.create": { th: "สร้าง", en: "Create" },
  "action.create_new": { th: "สร้างใหม่", en: "Create New" },
  "action.add": { th: "เพิ่ม", en: "Add" },
  "action.add_item": { th: "เพิ่มรายการ", en: "Add Item" },
  "action.upload": { th: "อัปโหลด", en: "Upload" },
  "action.upload_all": { th: "อัปโหลดทั้งหมด", en: "Upload All" },
  "action.choose_file": { th: "เลือกไฟล์", en: "Choose File" },
  "action.select_all": { th: "เลือกทั้งหมด", en: "Select All" },
  "action.download": { th: "ดาวน์โหลด", en: "Download" },
  "action.print": { th: "พิมพ์", en: "Print" },
  "action.back": { th: "ย้อนกลับ", en: "Back" },
  "action.next": { th: "ถัดไป", en: "Next" },
  "action.refresh": { th: "รีเฟรช", en: "Refresh" },
  "action.export": { th: "ส่งออก", en: "Export" },
  "action.import": { th: "นำเข้า", en: "Import" },
  "action.assign": { th: "มอบหมาย", en: "Assign" },
  "action.start": { th: "เริ่มงาน", en: "Start" },
  "action.complete": { th: "ปิดงาน", en: "Complete" },
  "action.approve": { th: "อนุมัติ", en: "Approve" },
  "action.reject": { th: "ไม่อนุมัติ", en: "Reject" },
  "action.view": { th: "ดู", en: "View" },
  "action.view_all": { th: "ดูทั้งหมด", en: "View All" },
  "action.edit_page": { th: "แก้ไขหน้า", en: "Edit Page" },
  "action.notifications": { th: "แจ้งเตือน", en: "Notifications" },
  "action.search_menu": { th: "ค้นหาเมนู…", en: "Search menu…" },
  "action.clear": { th: "ล้าง", en: "Clear" },
  "action.clear_search": { th: "ล้างการค้นหา", en: "Clear search" },
  "nav.expand_section": { th: "ขยายหมวด", en: "Expand section" },
  "nav.collapse_section": { th: "ย่อหมวด", en: "Collapse section" },
  "action.open_calendar": { th: "มุมมองปฏิทิน", en: "Calendar View" },
  "action.defer": { th: "เลื่อนกำหนด", en: "Postpone" },
  "action.send_request": { th: "ส่งคำขอ", en: "Send Request" },

  // ── ฟอร์ม / ป้ายทั่วไป ──
  "field.asset": { th: "เครื่องจักร", en: "Machine" },
  "field.asset_code": { th: "รหัสเครื่องจักร", en: "Machine Code" },
  "field.work_order": { th: "เลขที่ใบสั่งงาน", en: "Work Order No." },
  "field.spare_part": { th: "อะไหล่", en: "Spare Part" },
  "field.quantity": { th: "จำนวน", en: "Quantity" },
  "field.unit_price": { th: "ราคาต่อหน่วย", en: "Unit Price" },
  "field.total": { th: "รวม", en: "Total" },
  "field.total_cost": { th: "รวมมูลค่า", en: "Total Cost" },
  "field.frequency": { th: "รอบ/ความถี่", en: "Frequency" },
  "field.assignee": { th: "ผู้รับผิดชอบ", en: "Assignee" },
  "field.due_date": { th: "วันครบกำหนด", en: "Due Date" },
  "field.status": { th: "สถานะ", en: "Status" },
  "field.actions": { th: "จัดการ", en: "Actions" },
  "field.title": { th: "ชื่องาน", en: "Title" },
  "field.description": { th: "รายละเอียด", en: "Description" },
  "field.department": { th: "แผนก", en: "Department" },
  "field.criticality": { th: "ความสำคัญ", en: "Criticality" },
  "field.location": { th: "ตำแหน่ง", en: "Location" },
  "field.reason": { th: "เหตุผล", en: "Reason" },
  "field.remark": { th: "หมายเหตุ", en: "Remark" },
  "field.stock": { th: "คงเหลือ", en: "Stock" },
  "field.min_stock": { th: "ขั้นต่ำ", en: "Min Stock" },
  "field.last_maintenance": { th: "ซ่อมล่าสุด", en: "Last Maintenance" },

  // ── ความถี่ ──
  "freq.daily": { th: "รายวัน", en: "Daily" },
  "freq.weekly": { th: "รายสัปดาห์", en: "Weekly" },
  "freq.monthly": { th: "รายเดือน", en: "Monthly" },
  "freq.quarterly": { th: "รายไตรมาส", en: "Quarterly" },
  "freq.yearly": { th: "รายปี", en: "Yearly" },

  // ── ทั่วไป ──
  "common.loading": { th: "กำลังโหลด…", en: "Loading…" },
  "common.no_data": { th: "ไม่มีข้อมูล", en: "No data" },
  "common.all": { th: "ทั้งหมด", en: "All" },
  "common.none": { th: "ไม่มี", en: "None" },
  "common.search_hint": { th: "ค้นหา…", en: "Search…" },
  "common.confirm_delete": { th: "ยืนยันการลบรายการนี้?", en: "Delete this item?" },
  "common.saved": { th: "บันทึกเรียบร้อย", en: "Saved" },
  "common.error": { th: "เกิดข้อผิดพลาด", en: "Something went wrong" },
  "common.today": { th: "วันนี้", en: "Today" },
  "common.this_week": { th: "สัปดาห์นี้", en: "This Week" },
  "common.this_month": { th: "เดือนนี้", en: "This Month" },
  "common.total": { th: "รวม", en: "Total" },
  "common.items": { th: "รายการ", en: "items" },
  "common.units": { th: "หน่วย", en: "units" },
  "common.language": { th: "ภาษา", en: "Language" },
  "common.menu_not_found": { th: "ไม่พบเมนูที่ค้นหา", en: "No menu matches your search" },


  // ── ฟอร์มสร้าง/แก้ไข (users/suppliers/roles/calibration/spare_parts/assets) ──
  "action.add_another_part": { th: "เพิ่มอะไหล่อีก", en: "Add Another Part" },
  "action.add_another_user": { th: "เพิ่มผู้ใช้อีก", en: "Add Another User" },
  "action.back_to_list": { th: "กลับไปหน้ารายการ", en: "Back to List" },
  "action.back_to_parts": { th: "กลับไปหน้าคลังอะไหล่", en: "Back to Spare Parts" },
  "action.back_to_permissions": { th: "กลับไปจัดการสิทธิ์", en: "Back to Permissions" },
  "action.back_to_users": { th: "กลับไปหน้ารายการผู้ใช้", en: "Back to User List" },
  "action.change_profile_image": { th: "เปลี่ยนรูปโปรไฟล์", en: "Change Profile Image" },
  "action.reverse_entry": { th: "กลับรายการ", en: "Reverse Entry" },
  "action.save_data": { th: "บันทึกข้อมูล", en: "Save" },
  "action.save_edit": { th: "บันทึกการแก้ไข", en: "Save Changes" },
  "common.creating": { th: "กำลังสร้าง…", en: "Creating…" },
  "common.loading_data": { th: "กำลังโหลดข้อมูล…", en: "Loading data…" },
  "common.loading_parts": { th: "กำลังโหลดข้อมูลอะไหล่…", en: "Loading part data…" },
  "common.loading_users": { th: "กำลังโหลดข้อมูลผู้ใช้…", en: "Loading user data…" },
  "common.saving": { th: "กำลังบันทึก…", en: "Saving…" },
  "common.uploading": { th: "อัปโหลดรูปภาพ…", en: "Uploading…" },
  "field.active": { th: "ใช้งาน", en: "Active" },
  "field.address": { th: "ที่อยู่", en: "Address" },
  "field.boiler": { th: "หม้อไอน้ำ", en: "Boiler" },
  "field.category": { th: "หมวดหมู่", en: "Category" },
  "field.company_name": { th: "ชื่อบริษัท", en: "Company Name" },
  "field.compressor": { th: "คอมเพรสเซอร์", en: "Compressor" },
  "field.contact_person": { th: "ผู้ติดต่อ", en: "Contact Person" },
  "field.conveyor": { th: "สายพานลำเลียง", en: "Conveyor" },
  "field.email": { th: "อีเมล", en: "Email" },
  "field.employee_code": { th: "รหัสพนักงาน", en: "Employee Code" },
  "field.engineer": { th: "วิศวกร", en: "Engineer" },
  "field.full_name": { th: "ชื่อ-นามสกุล", en: "Full Name" },
  "field.heat_exchanger": { th: "เครื่องแลกเปลี่ยนความร้อน", en: "Heat Exchanger" },
  "field.manufacturer": { th: "ผู้ผลิต", en: "Manufacturer" },
  "field.model": { th: "รุ่น", en: "Model" },
  "field.motor": { th: "มอเตอร์", en: "Motor" },
  "field.password": { th: "รหัสผ่าน", en: "Password" },
  "field.phone": { th: "เบอร์โทรศัพท์", en: "Phone Number" },
  "field.position": { th: "ตำแหน่งงาน", en: "Position" },
  "field.pump": { th: "ปั๊ม", en: "Pump" },
  "field.role": { th: "บทบาท", en: "Role" },
  "field.storage": { th: "ที่เก็บ", en: "Storage" },
  "field.storage_location": { th: "สถานที่เก็บ", en: "Storage Location" },
  "field.supplier": { th: "ซัพพลายเออร์", en: "Supplier" },
  "field.tax_id": { th: "เลขประจำตัวผู้เสียภาษี", en: "Tax ID" },
  "field.unit": { th: "หน่วยนับ", en: "Unit" },
  "field.username": { th: "ชื่อผู้ใช้", en: "Username" },
  "form.account_status": { th: "สถานะบัญชีผู้ใช้", en: "Account Status" },
  "form.activate_account": { th: "ใช้งานบัญชีนี้", en: "Activate This Account" },
  "form.additional_details": { th: "รายละเอียดเพิ่มเติม", en: "Additional Details" },
  "form.administrator": { th: "ผู้ดูแลระบบ", en: "Administrator" },
  "form.asset_code_req": { th: "รหัสทรัพย์สิน", en: "Asset Code" },
  "form.asset_name_req": { th: "ชื่อทรัพย์สิน", en: "Asset Name" },
  "form.assets_create_title": { th: "ลงทะเบียนเครื่องจักรใหม่", en: "Register New Machine" },
  "form.assets_save": { th: "บันทึกเครื่องจักร", en: "Save Machine" },
  "form.avatar_engineer1": { th: "วิศวกร 1", en: "Engineer 1" },
  "form.avatar_hint": { th: "เลือกรูปประจำตัว หรืออัปโหลดไฟล์รูปภาพใหม่", en: "Choose an avatar or upload a new image file" },
  "form.avatar_tech1": { th: "ช่างซ่อม 1", en: "Technician 1" },
  "form.avatar_tech2": { th: "ช่างซ่อม 2", en: "Technician 2" },
  "form.cal_edit_full": { th: "แก้ไขข้อมูลการสอบเทียบ", en: "Edit Calibration Information" },
  "form.cal_edit_title": { th: "แก้ไขข้อมูลสอบเทียบ", en: "Edit Calibration" },
  "form.cal_external": { th: "ส่งสอบเทียบภายนอก", en: "External Calibration" },
  "form.cal_internal": { th: "สอบเทียบภายใน", en: "Internal Calibration" },
  "form.cal_plan_new": { th: "แผนสอบเทียบใหม่", en: "New Calibration Plan" },
  "form.cal_register": { th: "ลงทะเบียนสอบเทียบ", en: "Register Calibration" },
  "form.cal_register_tool_title": { th: "ลงทะเบียนสอบเทียบเครื่องมือวัด", en: "Register Measuring Tool Calibration" },
  "form.cal_type_req": { th: "ประเภทการสอบเทียบ", en: "Calibration Type" },
  "form.calibration": { th: "การสอบเทียบ", en: "Calibration" },
  "form.calibration_plan": { th: "แผนสอบเทียบ", en: "Calibration Plan" },
  "form.cat_bearings": { th: "ลูกปืน (Bearings)", en: "Bearings" },
  "form.cat_belts": { th: "สายพาน (Belts)", en: "Belts" },
  "form.cat_electrical": { th: "ไฟฟ้า (Electrical)", en: "Electrical" },
  "form.cat_filters": { th: "ฟิลเตอร์ (Filters)", en: "Filters" },
  "form.cat_hydraulics": { th: "ไฮดรอลิก (Hydraulics)", en: "Hydraulics" },
  "form.cat_seals": { th: "ซีลและโอริง (Seals)", en: "Seals" },
  "form.cat_seals_orings": { th: "ซีลและโอริง (Seals & O-Rings)", en: "Seals & O-Rings" },
  "form.category_req": { th: "หมวดหมู่", en: "Category" },
  "form.certificate_no": { th: "เลขใบรับรอง", en: "Certificate No." },
  "form.choose_upload_avatar": { th: "เลือกหรืออัปโหลดรูปโปรไฟล์", en: "Choose or upload a profile image" },
  "form.company_name_req": { th: "ชื่อบริษัท", en: "Company Name" },
  "form.contact_name": { th: "ชื่อผู้ติดต่อ", en: "Contact Name" },
  "form.current_stock": { th: "สต็อกปัจจุบัน", en: "Current Stock" },
  "form.current_stock_qty": { th: "จำนวนสต็อกปัจจุบัน", en: "Current Stock Quantity" },
  "form.department_req": { th: "แผนก", en: "Department" },
  "form.dept_assembly": { th: "ฝ่ายประกอบ", en: "Assembly Department" },
  "form.dept_building": { th: "ฝ่ายอาคาร", en: "Building Department" },
  "form.dept_production": { th: "ฝ่ายผลิต", en: "Production Department" },
  "form.dept_utilities": { th: "ฝ่ายสาธารณูปโภค", en: "Utilities Department" },
  "form.dept_warehouse": { th: "ฝ่ายคลังสินค้า", en: "Warehouse Department" },
  "form.due_date_req": { th: "วันครบกำหนด", en: "Due Date" },
  "form.employee_code_req": { th: "รหัสพนักงาน", en: "Employee Code" },
  "form.enabled": { th: "เปิดใช้งาน", en: "Enable" },
  "form.equipment_electrical": { th: "อุปกรณ์ไฟฟ้า", en: "Electrical Equipment" },
  "form.force_change_hint": { th: "บังคับ (ต้องเปลี่ยนก่อนใช้งาน)", en: "Required (must change before use)" },
  "form.force_password_change": { th: "บังคับเปลี่ยนรหัสผ่านครั้งแรก", en: "Force password change on first login" },
  "form.force_password_hint": { th: "ให้เปลี่ยนรหัสเมื่อล็อกอินครั้งหน้า", en: "Change password on next login" },
  "form.full_name_req": { th: "ชื่อ-นามสกุล", en: "Full Name" },
  "form.general": { th: "ทั่วไป", en: "General" },
  "form.install_date": { th: "วันที่ติดตั้ง", en: "Installation Date" },
  "form.install_location": { th: "สถานที่ติดตั้ง", en: "Installation Location" },
  "form.last_cal_date_req": { th: "วันที่สอบเทียบล่าสุด", en: "Last Calibration Date" },
  "form.line_id_label": { th: "LINE ID (รหัสผู้ใช้)", en: "LINE ID (User ID)" },
  "form.machine_operator": { th: "ผู้ควบคุมเครื่องจักร", en: "Machine Operator" },
  "form.manager": { th: "ผู้จัดการ", en: "Manager" },
  "form.manufacturer_create_title": { th: "เพิ่มข้อมูลผู้ผลิตใหม่", en: "Add New Manufacturer" },
  "form.manufacturer_edit_title": { th: "แก้ไขข้อมูลผู้ผลิต", en: "Edit Manufacturer" },
  "form.max_stock": { th: "สต็อกสูงสุด", en: "Max Stock" },
  "form.measuring_tool_req": { th: "เครื่องมือวัด", en: "Measuring Tool" },
  "form.new_password": { th: "รหัสผ่านใหม่", en: "New Password" },
  "form.new_password_optional": { th: "รหัสผ่านใหม่ (หากต้องการเปลี่ยน)", en: "New Password (if you want to change it)" },
  "form.optional": { th: "ไม่บังคับ", en: "Optional" },
  "form.part_code": { th: "รหัสอะไหล่", en: "Part Code" },
  "form.part_code_req": { th: "รหัสอะไหล่", en: "Part Code" },
  "form.part_image": { th: "รูปอะไหล่", en: "Part Image" },
  "form.part_image_upload": { th: "รูปภาพอะไหล่", en: "Part Image" },
  "form.part_info": { th: "ข้อมูลอะไหล่", en: "Part Information" },
  "form.part_name": { th: "ชื่ออะไหล่", en: "Part Name" },
  "form.part_name_req": { th: "ชื่อรายการอะไหล่", en: "Part Name" },
  "form.parts_create_title": { th: "เพิ่มรายการอะไหล่ใหม่", en: "Add New Part" },
  "form.parts_edit_title": { th: "แก้ไขรายการอะไหล่", en: "Edit Part" },
  "form.parts_save_new": { th: "บันทึกอะไหล่ใหม่", en: "Save New Part" },
  "form.password_blank_hint": { th: "เว้นว่างไว้หากไม่ต้องการเปลี่ยนรหัสผ่าน", en: "Leave blank if you don't want to change the password" },
  "form.password_req": { th: "รหัสผ่าน", en: "Password" },
  "form.pending_schedule": { th: "รอเข้าตาราง", en: "Pending Schedule" },
  "form.profile_edit_title": { th: "แก้ไขโปรไฟล์และข้อมูลผู้ใช้", en: "Edit Profile and User Information" },
  "form.reference_code": { th: "รหัสอ้างอิง", en: "Reference Code" },
  "form.reference_code_req": { th: "รหัสอ้างอิง", en: "Reference Code" },
  "form.registration_form": { th: "ฟอร์มลงทะเบียน", en: "Registration Form" },
  "form.reorder_point": { th: "จุดสั่งซื้อขั้นต่ำ", en: "Reorder Point" },
  "form.role_name": { th: "ชื่อบทบาท", en: "Role Name" },
  "form.role_name_req": { th: "ชื่อบทบาท", en: "Role Name" },
  "form.roles_create_title": { th: "สร้างบทบาทใหม่", en: "Create New Role" },
  "form.roles_edit_title": { th: "แก้ไขข้อมูลบทบาท", en: "Edit Role" },
  "form.select_category": { th: "เลือกหมวดหมู่", en: "Select Category" },
  "form.select_department": { th: "เลือกแผนก", en: "Select Department" },
  "form.set_password": { th: "กำหนดรหัสผ่าน", en: "Set Password" },
  "form.supplier_info": { th: "ข้อมูลซัพพลายเออร์", en: "Supplier Information" },
  "form.supplier_new": { th: "Supplier ใหม่", en: "New Supplier" },
  "form.suspend": { th: "ระงับการใช้งาน", en: "Suspend" },
  "form.technician": { th: "ช่างซ่อมบำรุง", en: "Technician" },
  "form.unit_price_baht": { th: "ราคาต่อหน่วย (บาท)", en: "Unit Price (Baht)" },
  "form.usage_role": { th: "บทบาทการใช้งาน", en: "Usage Role" },
  "form.usage_status": { th: "สถานะการใช้งาน", en: "Usage Status" },
  "form.user_account": { th: "บัญชีผู้ใช้", en: "User Account" },
  "form.user_account_info": { th: "ข้อมูลบัญชีผู้ใช้", en: "User Account Information" },
  "form.username_req": { th: "ชื่อผู้ใช้", en: "Username" },
  "form.users_create_short": { th: "สร้างผู้ใช้ใหม่", en: "Create New User" },
  "form.users_create_title": { th: "สร้างบัญชีผู้ใช้ใหม่", en: "Create New User Account" },
  "hero.assets_create_desc": { th: "กรอกข้อมูลเครื่องจักร/ทรัพย์สินใหม่เข้าระบบทะเบียน CMMS-TOPPAN", en: "Enter new machine/asset data into the CMMS-TOPPAN registry" },
  "hero.cal_create_desc": { th: "สร้างแผนสอบเทียบใหม่สำหรับเครื่องมือวัด — ระบุประเภท รอบ และเลขใบรับรอง", en: "Create a new calibration plan for measuring tools — set type, cycle, and certificate no." },
  "hero.cal_edit_desc": { th: "แก้ไขข้อมูลแผนสอบเทียบ — วันที่ รอบ และสถานะ", en: "Edit calibration plan — date, cycle, and status" },
  "hero.manufacturer_create_desc": { th: "เพิ่มข้อมูลผู้ผลิตหรือผู้จัดจำหน่ายรายใหม่เข้าสู่ระบบ", en: "Add a new manufacturer or supplier to the system" },
  "hero.manufacturer_edit_desc": { th: "ปรับปรุงข้อมูลผู้ผลิตหรือผู้จัดจำหน่ายในระบบ", en: "Update manufacturer or supplier information in the system" },
  "hero.parts_create_desc": { th: "บันทึกรหัส ชื่อ หมวดหมู่ ที่เก็บ และจำนวนสต็อกขั้นต่ำ", en: "Save code, name, category, storage, and minimum stock" },
  "hero.parts_edit_desc": { th: "แก้ไขรหัส ชื่อ หมวดหมู่ ที่เก็บ และจำนวนสต็อกขั้นต่ำ", en: "Edit code, name, category, storage, and minimum stock" },
  "hero.profile_edit_desc": { th: "ปรับปรุงโปรไฟล์ รูปภาพประจำตัว รหัสผ่าน และสิทธิ์การใช้งานในระบบ CMMS", en: "Update profile, avatar, password, and system permissions in CMMS" },
  "hero.roles_create_desc": { th: "เพิ่มบทบาทใหม่ในระบบเพื่อใช้ในการกำหนดสิทธิ์การเข้าถึงข้อมูล", en: "Add a new role to the system for access permissions" },
  "hero.roles_edit_desc": { th: "ปรับปรุงข้อมูลบทบาทในระบบเพื่อใช้ในการกำหนดสิทธิ์การเข้าถึงข้อมูล", en: "Update role data in the system for access permissions" },
  "hero.users_create_desc": { th: "เพิ่มข้อมูลพนักงาน กำหนดบทบาท สิทธิ์ และอัปโหลดรูปโปรไฟล์", en: "Add employee data, set role, permissions, and upload profile image" },
  "msg.added_successfully": { th: "ถูกเพิ่มเข้าสู่ระบบเรียบร้อยแล้ว", en: "Added to the system successfully" },
  "msg.cal_create_error": { th: "เกิดข้อผิดพลาดในการสร้างแผนสอบเทียบ กรุณาลองใหม่อีกครั้ง", en: "Error creating calibration plan. Please try again." },
  "msg.cal_plan_added": { th: "แผนสอบเทียบสำหรับเครื่องมือนี้ ถูกเพิ่มเข้าสู่ระบบเรียบร้อยแล้ว", en: "Calibration plan for this tool added successfully" },
  "msg.cal_plan_updated": { th: "แผนสอบเทียบ ถูกอัปเดตเรียบร้อยแล้ว", en: "Calibration plan updated successfully" },
  "msg.cal_required_fields": { th: "กรุณาเลือกเครื่องมือ, ระบุวันที่สอบเทียบ และวันครบกำหนด", en: "Please select a tool, calibration date, and due date" },
  "msg.calibration_id_missing": { th: "ไม่ระบุหมายเลข Calibration", en: "Calibration number not specified" },
  "msg.calibration_not_found": { th: "ไม่พบข้อมูล Calibration", en: "Calibration not found" },
  "msg.conn_fail_retry": { th: "ไม่สามารถเชื่อมต่อระบบได้ กรุณาลองอีกครั้ง", en: "Cannot connect to the system. Please try again." },
  "msg.image_process_error": { th: "ไม่สามารถประมวลผลรูปภาพได้ กรุณาเลือกรูปอื่น", en: "Cannot process the image. Please choose another one." },
  "msg.load_error": { th: "เกิดข้อผิดพลาดในการโหลดข้อมูล กรุณาลองใหม่อีกครั้ง", en: "Error loading data. Please try again." },
  "msg.manufacturer_code_name_required": { th: "กรุณาระบุรหัสผู้ผลิต และชื่อผู้ผลิต", en: "Please specify manufacturer code and name" },
  "msg.part_added": { th: "เพิ่มรายการอะไหล่สำเร็จ!", en: "Part added successfully!" },
  "msg.part_code_name_required": { th: "กรุณากรอกรหัสอะไหล่ และชื่ออะไหล่", en: "Please fill in the part code and part name" },
  "msg.part_code_required": { th: "กรุณากรอกรหัสอะไหล่", en: "Please fill in the part code" },
  "msg.part_name_required": { th: "กรุณากรอกชื่ออะไหล่", en: "Please fill in the part name" },
  "msg.field_required": { th: "จำเป็นต้องกรอกข้อมูลนี้", en: "This field is required" },
  "msg.part_id_missing": { th: "ไม่ระบุรหัสอะไหล่", en: "Part ID not specified" },
  "msg.part_load_error": { th: "เกิดข้อผิดพลาดในการโหลดข้อมูลอะไหล่ กรุณาลองใหม่อีกครั้ง", en: "Error loading part data. Please try again." },
  "msg.part_not_found": { th: "ไม่พบข้อมูลอะไหล่", en: "Part not found" },
  "msg.part_save_error": { th: "เกิดข้อผิดพลาดในการบันทึกข้อมูลอะไหล่ กรุณาลองใหม่อีกครั้ง", en: "Error saving part data. Please try again." },
  "msg.part_saved": { th: "บันทึกข้อมูลอะไหล่สำเร็จ!", en: "Part saved successfully!" },
  "msg.part_saved_to_stock": { th: "บันทึกเข้าสู่ระบบคลังเรียบร้อยแล้ว", en: "Saved to the inventory system" },
  "msg.role_create_error": { th: "เกิดข้อผิดพลาดในการสร้าง Role กรุณาลองใหม่อีกครั้ง", en: "Error creating role. Please try again." },
  "msg.role_created": { th: "สร้างบทบาทสำเร็จ!", en: "Role created successfully!" },
  "msg.role_id_missing": { th: "ไม่ระบุหมายเลข Role", en: "Role number not specified" },
  "msg.role_name_required": { th: "กรุณาระบุชื่อบทบาท", en: "Please specify the role name" },
  "msg.role_not_found": { th: "ไม่พบข้อมูล Role", en: "Role not found" },
  "msg.role_update_error": { th: "เกิดข้อผิดพลาดในการอัปเดต Role กรุณาลองใหม่อีกครั้ง", en: "Error updating role. Please try again." },
  "msg.role_updated": { th: "อัปเดตบทบาทสำเร็จ!", en: "Role updated successfully!" },
  "msg.save_error": { th: "เกิดข้อผิดพลาดในการบันทึก กรุณาลองใหม่อีกครั้ง", en: "Error saving data. Please try again." },
  "msg.supplier_create_error": { th: "เกิดข้อผิดพลาดในการสร้าง Supplier กรุณาลองใหม่อีกครั้ง", en: "Error creating supplier. Please try again." },
  "msg.supplier_created": { th: "สร้าง Supplier สำเร็จ!", en: "Supplier created successfully!" },
  "msg.supplier_id_missing": { th: "ไม่ระบุหมายเลข Supplier", en: "Supplier number not specified" },
  "msg.supplier_not_found": { th: "ไม่พบข้อมูล Supplier", en: "Supplier not found" },
  "msg.tool_registered": { th: "ลงทะเบียนเครื่องมือสำเร็จ!", en: "Tool registered successfully!" },
  "msg.update_error": { th: "เกิดข้อผิดพลาดในการอัปเดตข้อมูล กรุณาลองใหม่อีกครั้ง", en: "Error updating data. Please try again." },
  "msg.update_success": { th: "อัปเดตข้อมูลสำเร็จ!", en: "Data updated successfully!" },
  "msg.updated_successfully": { th: "ถูกอัปเดตเรียบร้อยแล้ว", en: "Updated successfully" },
  "msg.user_create_error": { th: "เกิดข้อผิดพลาดในการสร้างผู้ใช้ กรุณาลองใหม่อีกครั้ง", en: "Error creating user. Please try again." },
  "msg.user_created": { th: "สร้างผู้ใช้ใหม่สำเร็จ!", en: "User created successfully!" },
  "msg.user_id_missing": { th: "ไม่ระบุรหัสผู้ใช้", en: "User ID not specified" },
  "msg.user_load_error": { th: "เกิดข้อผิดพลาดในการโหลดข้อมูลผู้ใช้ กรุณาลองใหม่อีกครั้ง", en: "Error loading user data. Please try again." },
  "msg.user_not_found": { th: "ไม่พบข้อมูลผู้ใช้", en: "User not found" },
  "msg.user_required_fields": { th: "กรุณากรอกชื่อผู้ใช้ รหัสพนักงาน ชื่อ-นามสกุล และรหัสผ่าน (รหัสพนักงานใช้สำหรับผูกบัญชี LINE)", en: "Please fill in username, employee code, full name, and password (employee code links LINE)" },
  "msg.employee_code_required": { th: "กรุณากรอกรหัสพนักงาน", en: "Please fill in the employee code" },
  "msg.user_saved": { th: "บันทึกข้อมูลผู้ใช้สำเร็จ!", en: "User saved successfully!" },
  "msg.username_fullname_required": { th: "กรุณากรอกชื่อผู้ใช้ และชื่อ-นามสกุล", en: "Please fill in username and full name" },
  "msg.username_required": { th: "กรุณากรอกชื่อผู้ใช้", en: "Please fill in a username" },
  "msg.full_name_required": { th: "กรุณากรอกชื่อ-นามสกุล", en: "Please fill in full name" },
  "msg.password_required": { th: "กรุณาตั้งรหัสผ่านเริ่มต้น", en: "Please set an initial password" },
  "placeholder.address": { th: "เช่น อาคาร A ชั้น 2", en: "e.g. Building A, Floor 2" },
  "placeholder.asset_code": { th: "เช่น AST-016", en: "e.g. AST-016" },
  "placeholder.asset_name": { th: "เช่น Centrifugal Pump P-102", en: "e.g. Centrifugal Pump P-102" },
  "placeholder.certificate_no": { th: "เช่น CERT-2026-001", en: "e.g. CERT-2026-001" },
  "placeholder.company_name": { th: "ชื่อบริษัท หรือ ชื่อร้านค้า", en: "Company or store name" },
  "placeholder.doc_address": { th: "ที่อยู่สำหรับออกเอกสาร…", en: "Address for documents…" },
  "placeholder.email": { th: "เช่น somchai@toppan.co.th", en: "e.g. somchai@toppan.co.th" },
  "placeholder.employee_code": { th: "เช่น E01117", en: "e.g. E01117" },
  "placeholder.employee_code_line": { th: "เช่น E01117 — ใช้ผูกบัญชี LINE", en: "e.g. E01117 — used to link LINE account" },
  "placeholder.full_name": { th: "เช่น สมชาย ใจดี", en: "e.g. Somchai Jaidee" },
  "placeholder.line_id": { th: "เช่น U61f2a48ea934bd4438d0f2cb58aa46a2 — ใช้สำหรับแจ้งเตือน LINE", en: "e.g. U61f2a48… — used for LINE notifications" },
  "placeholder.manufacturer": { th: "เช่น Grundfos, Siemens", en: "e.g. Grundfos, Siemens" },
  "placeholder.model": { th: "เช่น CR 32-3", en: "e.g. CR 32-3" },
  "placeholder.part_code": { th: "เช่น SP-BRG-6205, SP-OIL-SEAL", en: "e.g. SP-BRG-6205, SP-OIL-SEAL" },
  "placeholder.part_description": { th: "เช่น SKF 6205 Bearing แบริ่งลูกกลิ้ง", en: "e.g. SKF 6205 Bearing, roller bearing" },
  "placeholder.phone": { th: "เช่น 081-234-5678", en: "e.g. 081-234-5678" },
  "placeholder.position": { th: "เช่น ช่างซ่อมบำรุงอาวุโส", en: "e.g. Senior Maintenance Technician" },
  "placeholder.role_description": { th: "คำอธิบายหน้าที่และสิทธิ์เบื้องต้น…", en: "Description of duties and basic permissions…" },
  "placeholder.roles": { th: "เช่น ช่างซ่อมบำรุง, ผู้จัดการ", en: "e.g. Maintenance technician, Manager" },
  "placeholder.select_tool": { th: "เลือกเครื่องมือ…", en: "Select tool…" },
  "placeholder.specification": { th: "รายละเอียดเพิ่มเติม หรือ Specification", en: "Additional details or Specification" },
  "placeholder.storage": { th: "เช่น ชั้น A-02, แร็ค 3-B", en: "e.g. Shelf A-02, Rack 3-B" },
  "placeholder.supplier_code": { th: "เช่น SUP-001", en: "e.g. SUP-001" },
  "placeholder.unit": { th: "เช่น pcs, set, box, roll", en: "e.g. pcs, set, box, roll" },
  "placeholder.username": { th: "เช่น somchai.t", en: "e.g. somchai.t" },
};

// ── หัวคอลัมน์ตาราง (table headers) ──
const _tbl: Record<string, { th: string; en: string }> = {
  select: { th: "เลือก", en: "Select" },
  line_id: { th: "LINE ID", en: "LINE ID" },
  work_order_no: { th: "เลขที่ใบงาน", en: "Work Order No." },
  wo_no_short: { th: "เลขที่งาน", en: "Job No." },
  pm_no: { th: "เลขที่ PM", en: "PM No." },
  asset: { th: "เครื่องจักร", en: "Machine" },
  asset_full: { th: "เครื่องจักร/อุปกรณ์", en: "Machine / Equipment" },
  asset_code_serial: { th: "รหัสเครื่องจักร / Serial No.", en: "Machine Code / Serial No." },
  asset_location: { th: "ชื่อเครื่องจักร / ตำแหน่งติดตั้ง", en: "Machine / Location" },
  title: { th: "ชื่องาน", en: "Task" },
  subject: { th: "หัวข้องาน", en: "Subject" },
  issue_desc: { th: "อาการเสีย / รายละเอียด", en: "Issue / Details" },
  root_cause: { th: "สาเหตุ / แนวทางแก้ไข", en: "Cause / Solution" },
  status: { th: "สถานะ", en: "Status" },
  repair_status: { th: "สถานะงานซ่อม", en: "Repair Status" },
  asset_status: { th: "สถานะเครื่องจักร", en: "Machine Status" },
  status_assignee: { th: "สถานะ / ผู้รับผิดชอบ", en: "Status / Assignee" },
  assignee: { th: "ผู้รับผิดชอบ", en: "Assignee" },
  tech_assignee: { th: "ช่างผู้รับผิดชอบ", en: "Technician" },
  tech_assignee_full: { th: "ช่าง / ผู้รับผิดชอบ", en: "Technician / Assignee" },
  request_date: { th: "วันที่แจ้ง", en: "Request Date" },
  completed_date: { th: "วันที่เสร็จ", en: "Completed Date" },
  due_date: { th: "วันครบกำหนด", en: "Due Date" },
  due_in_7d: { th: "ครบกำหนด 7 วัน", en: "Due in 7 days" },
  overdue: { th: "เกินกำหนด", en: "Overdue" },
  closed_7d: { th: "ปิดงาน 7 วันล่าสุด", en: "Closed (last 7d)" },
  priority: { th: "ความเร่งด่วน", en: "Priority" },
  urgent: { th: "ด่วน/วิกฤต", en: "Urgent / Critical" },
  criticality: { th: "ระดับความสำคัญ", en: "Criticality" },
  frequency: { th: "รอบ/ความถี่", en: "Frequency" },
  period: { th: "รอบเดือน", en: "Period" },
  qty: { th: "จำนวน", en: "Qty" },
  unit_price: { th: "ราคา/หน่วย", en: "Unit Price" },
  total: { th: "รวม", en: "Total" },
  cost: { th: "ค่าใช้จ่าย", en: "Cost" },
  image: { th: "รูป", en: "Image" },
  problem_photo: { th: "รูปปัญหา", en: "Problem Photo" },
  photo_before: { th: "รูปก่อนซ่อม", en: "Before Photo" },
  photo_after: { th: "รูปหลังซ่อม", en: "After Photo" },
  before_after: { th: "รูปก่อน/หลังซ่อม", en: "Before / After" },
  code: { th: "รหัส", en: "Code" },
  spare_item: { th: "รหัส / รายการอะไหล่", en: "Code / Spare Part" },
  employee_code: { th: "รหัสพนักงาน", en: "Employee Code" },
  instrument_code: { th: "รหัสเครื่องมือ", en: "Instrument Code" },
  instrument: { th: "ชื่อเครื่องมือวัด", en: "Instrument" },
  cert_no: { th: "เลขใบเซอร์", en: "Cert No." },
  last_cal: { th: "สอบเทียบล่าสุด", en: "Last Calibration" },
  type: { th: "ประเภท", en: "Type" },
  full_name: { th: "ชื่อ-นามสกุล", en: "Full Name" },
  username: { th: "ชื่อผู้ใช้", en: "Username" },
  role: { th: "บทบาท", en: "Role" },
  phone: { th: "โทรศัพท์", en: "Phone" },
  email: { th: "อีเมล", en: "Email" },
  actions: { th: "จัดการ", en: "Actions" },
  processing: { th: "การดำเนินการ", en: "Processing" },
  in_progress_h: { th: "กำลังทำ", en: "In Progress" },
  open_jobs: { th: "งานค้าง (เปิด)", en: "Open Jobs" },
  failure_count: { th: "จำนวนครั้งเสีย", en: "Failures" },
  mtbf_h: { th: "MTBF (ชม.)", en: "MTBF (hrs)" },
  mttr_min: { th: "MTTR (นาที)", en: "MTTR (min)" },
};
for (const k in _tbl) { DICT["tbl." + k] = _tbl[k]; }

// ── ปุ่มเพิ่มเติม ──
DICT["dashboard.footer"] = { th: "© CMMS-TOPPAN — ระบบบริหารงานซ่อมบำรุง", en: "© CMMS-TOPPAN — Maintenance Suite" };
DICT["action.download_pdf"] = { th: "ดาวน์โหลด PDF", en: "Download PDF" };
DICT["action.building_pdf"] = { th: "กำลังสร้าง PDF…", en: "Building PDF…" };
DICT["action.update_status"] = { th: "อัปเดตสถานะ", en: "Update Status" };
DICT["action.select_all_page"] = { th: "เลือกทั้งหมดในหน้า", en: "Select all on page" };
DICT["action.download_pdf_fen03"] = { th: "ดาวน์โหลด PDF (F-EN-03)", en: "Download PDF (F-EN-03)" };
DICT["action.print_closure_doc"] = { th: "พิมพ์เอกสารปิดซ่อม", en: "Print Closure Document" };
DICT["action.create_wo"] = { th: "สร้างใบสั่งงาน", en: "Create Work Order" };
DICT["action.create_pm"] = { th: "สร้างแผน PM ใหม่", en: "Create PM Plan" };
DICT["action.search_hint_full"] = { th: "ค้นหาเลขงาน, เครื่องจักรฯ…", en: "Search job no., machine…" };
DICT["action.filter_all_status"] = { th: "ทุกสถานะ", en: "All Statuses" };
DICT["action.filter_all_priority"] = { th: "ทุกความเร่งด่วน", en: "All Priorities" };

// ── สถานะเพิ่มเติม (normalize ตัวพิมพ์/ช่องว่างด้วย statusText) ──
DICT["status.waiting_parts"] = { th: "รออะไหล่", en: "Waiting for Parts" };
DICT["status.pending_parts"] = { th: "รออะไหล่", en: "Waiting for Parts" };
DICT["status.assigned"] = { th: "มอบหมายแล้ว", en: "Assigned" };
DICT["status.started"] = { th: "เริ่มแล้ว", en: "Started" };
DICT["status.expired"] = { th: "หมดอายุ", en: "Expired" };

// ── ความเร่งด่วน (priority) ──
DICT["priority.critical"] = { th: "วิกฤต", en: "Critical" };
DICT["priority.high"] = { th: "สูง", en: "High" };
DICT["priority.medium"] = { th: "ปานกลาง", en: "Medium" };
DICT["priority.low"] = { th: "ต่ำ", en: "Low" };

// ── Phase 37: Reliability Engineering (nav + menu) ──
DICT["nav.reliability"] = { th: "วิศวกรรมความเสียหาย", en: "Reliability Engineering" };
DICT["menu.reliability"] = { th: "ภาพรวมความเสียหาย", en: "Reliability Overview" };
DICT["menu.reliability_assets"] = { th: "ความเสียหายรายเครื่อง", en: "Reliability by Asset" };
DICT["menu.reliability_failure_modes"] = { th: "รูปแบบการเสีย & Pareto", en: "Failure Modes & Pareto" };
DICT["menu.reliability_trend"] = { th: "แนวโน้มความเสียหาย", en: "Reliability Trend" };
DICT["menu.reliability_weibull"] = { th: "การวิเคราะห์ Weibull", en: "Weibull Analysis" };
DICT["menu.reliability_bad_actors"] = { th: "เครื่องที่มีปัญหาเป็นระบบ", en: "Bad Actors" };
DICT["menu.reliability_pm_effectiveness"] = { th: "ประสิทธิผลของแผน PM", en: "PM Effectiveness" };
DICT["menu.reliability_growth"] = { th: "การเติบโตของความเสียหาย", en: "Reliability Growth" };
DICT["menu.reliability_studies"] = { th: "งานวิเคราะห์เชิงวิศวกรรม", en: "Engineering Studies" };
DICT["menu.reliability_data_quality"] = { th: "คุณภาพข้อมูล", en: "Data Quality" };
DICT["menu.reliability_config"] = { th: "นิยาม & การตั้งค่า KPI", en: "KPI Definitions" };

// ── Visual Process Flows (nav + menu) ──
DICT["nav.process_flows"] = { th: "ผังกระบวนการ", en: "Process Flows" };
DICT["menu.process_flows"] = { th: "ผังกระบวนการซ่อมบำรุง", en: "Visual Process Flows" };

// ════════════════
// ════════════════ ชื่อหน้า (breadcrumb) ════════════════
const PAGE_TITLES: Record<string, { th: string; en: string }> = {
  "/dashboard": { th: "ศูนย์รวม Dashboard", en: "Dashboard Hub" },
  "/home": { th: "แดชบอร์ดของฉัน", en: "My Dashboard" },
  "/dashboard/my": { th: "แดชบอร์ดของฉัน", en: "My Dashboard" },
  "/dashboard/list": { th: "วิเคราะห์ลงลึก", en: "Drill-down" },
  "/repair": { th: "ใบสั่งงานซ่อม", en: "Work Orders" },
  "/repair/request": { th: "ฟอร์มแจ้งซ่อมด่วน", en: "Quick Repair Request" },
  "/repair/assign": { th: "แจกงานซ่อม", en: "Assign Jobs" },
  "/repair/my_tasks": { th: "งานซ่อมของฉัน", en: "My Tasks" },
  "/repair/tracking": { th: "ติดตามงานซ่อม", en: "Repair Tracking" },
  "/repair/kanban": { th: "กระดานคัมบัง", en: "Kanban Board" },
  "/repair/history": { th: "ประวัติงานซ่อม", en: "Repair History" },
  "/repair/create": { th: "สร้างใบสั่งงาน", en: "Create Work Order" },
  "/supervisor": { th: "คิวงานหัวหน้างาน", en: "Supervisor Desk" },
  "/supervisor/queue": { th: "คิวงานทั้งหมด", en: "Work Queue" },
  "/supervisor/review": { th: "ทบทวนคำขอแจ้งซ่อม", en: "Review Requests" },
  "/supervisor/plan": { th: "วางแผน & จัดตาราง", en: "Plan & Schedule" },
  "/supervisor/verify": { th: "ตรวจรับงาน (Verify)", en: "Verify Work" },
  "/planning": { th: "ศูนย์วางแผนซ่อมบำรุง", en: "Planning Center" },
  "/planning/calendar": { th: "ตารางวางแผนงาน (เดือน)", en: "Monthly Timeline Planner" },
  "/field/plan": { th: "แผนงานของฉัน", en: "My Plan" },
  "/shutdown": { th: "ศูนย์หยุดเครื่อง & Turnaround", en: "Shutdown & Turnaround" },
  "/shutdown/[id]": { th: "รายละเอียดงานหยุดเครื่อง", en: "Shutdown Detail" },
  "/pm_am/calendar": { th: "ปฏิทิน PM/AM", en: "PM/AM Calendar" },
  "/pm_am/create": { th: "สร้างแผน PM", en: "Create PM Plan" },
  "/pm_am/batch_schedule": { th: "สร้างแผนแบบกลุ่ม", en: "Batch Schedule" },
  "/pm_am/checksheet": { th: "ทำเช็คชีท PM", en: "Run PM Checksheet" },
  "/pm_am/history": { th: "ประวัติงาน PM/AM", en: "PM/AM History" },
  "/inspections": { th: "ตรวจเช็ครอบ", en: "Round Inspections" },
  "/inspections/templates": { th: "จัดการ Template ตรวจ", en: "Inspection Templates" },
  "/inspections/run": { th: "ทำรายการตรวจเช็ค", en: "Run Inspection" },
  "/inspections/history": { th: "ประวัติการตรวจเช็ค", en: "Inspection History" },
  "/asset_registry": { th: "ทะเบียนเครื่องจักร", en: "Machine Registry" },
  "/facility-layout": { th: "ผังอาคารและพอร์ต", en: "Facility Layout & Ports" },
  "/asset_registry/view": { th: "รายละเอียดเครื่องจักร", en: "Machine Detail" },
  "/qr-sheet": { th: "QR Sheet เครื่องจักร", en: "Machine QR Sheets" },
  "/asset_registry/bom_tree": { th: "BOM Tree ชิ้นส่วน", en: "Parts Tree (BOM)" },
  "/asset_registry/criticality": { th: "ลำดับความสำคัญ A/B/C", en: "Criticality A/B/C" },
  "/equipment_borrowing": { th: "ยืม-คืนอุปกรณ์ช่าง", en: "Tool Borrowing" },
  "/calibration": { th: "สอบเทียบเครื่องมือวัด", en: "Calibration" },
  "/mtbf_mttr": { th: "วิเคราะห์ MTBF/MTTR", en: "MTBF/MTTR Analysis" },
  "/spare_parts": { th: "คลังสต็อกอะไหล่", en: "Spare Parts Stock" },
  "/spare_parts/issue_center": { th: "ศูนย์เบิก-จ่าย", en: "Issue Center" },
  "/spare_parts/stock_take": { th: "นับสต็อกจริง", en: "Stock Take" },
  "/spare_parts/sage_po": { th: "รับอะไหล่จาก PO", en: "Receive from PO" },
  "/spare_parts/optimization": { th: "AI คำนวณ EOQ และสต็อกค้าง", en: "AI EOQ & Dead Stock" },
  "/analytics": { th: "คลังข้อมูลและ BI", en: "Data Warehouse & BI" },
  "/cost": { th: "ศูนย์วิเคราะห์ต้นทุน", en: "Cost Analysis Center" },
  "/budget": { th: "จัดการงบประมาณ", en: "Budget Management" },
  "/analytics/kpi": { th: "แดชบอร์ด KPI ผู้บริหาร", en: "Executive KPI" },
  "/analytics/advanced": { th: "วิเคราะห์เจาะลึก", en: "Drill-down Analytics" },
  "/analytics/intelligence": { th: "ศูนย์วิเคราะห์อัจฉริยะ", en: "Intelligence Center" },
  "/reports/monthly_pdf": { th: "รายงาน PDF", en: "PDF Report" },
  "/reports/export_excel": { th: "ส่งออก Excel / CSV", en: "Export Excel" },
  "/reports/import_excel": { th: "นำเข้า Excel", en: "Import Excel" },
  "/safety/work_permit": { th: "ใบอนุญาตทำงานเสี่ยง (PTW)", en: "Work Permit (PTW)" },
  "/safety/work_permit/create": { th: "ออกใบอนุญาตทำงานเสี่ยงใหม่", en: "New Work Permit" },
  "/safety/work_permit/[id]": { th: "รายละเอียดใบอนุญาตทำงานเสี่ยง", en: "Work Permit Detail" },
  "/iot/monitor": { th: "มอนิเตอร์เซนเซอร์ IoT", en: "IoT Sensor Monitor" },
  "/iot/condition": { th: "สภาพเครื่องจักร (IoT)", en: "IoT Condition" },
  "/sync-center": { th: "ศูนย์ซิงก์ Offline", en: "Sync Center" },
  "/notifications": { th: "ศูนย์แจ้งเตือน", en: "Notifications" },
  "/notifications/history": { th: "ประวัติการส่ง LINE", en: "LINE Send History" },
  "/users": { th: "ผู้ใช้งานระบบ", en: "Users" },
  "/profile": { th: "โปรไฟล์ของฉัน", en: "My Profile" },
  "/settings": { th: "ตั้งค่าระบบ", en: "System Settings" },
  "/settings/services": { th: "บริการและสถานะการรันระบบ", en: "Services & Status" },
  "/settings/notifications": { th: "รูปแบบการแจ้งเตือน LINE", en: "LINE Notification Templates" },
  "/settings/notification-prefs": { th: "การแจ้งเตือนของฉัน", en: "My Notification Preferences" },
  "/settings/notification-rules": { th: "กฎการแจ้งเตือนอัตโนมัติ", en: "Notification Rules" },
  "/settings/menus": { th: "สิทธิ์เมนูตามบทบาท", en: "Menu Permissions" },
  "/audit-log": { th: "บันทึกการตรวจสอบ", en: "Audit Log" },
  "/settings/repair-options": { th: "ตัวเลือกงานซ่อม", en: "Repair Options" },
  "/settings/pwa": { th: "ตั้งค่าไอคอน PWA", en: "PWA Settings" },
  "/settings/design": { th: "ปรับแต่งหน้าตาของระบบ", en: "Page Designer" },
  "/editor/builder": { th: "สร้างหน้าเว็บแบบลากวาง", en: "Visual Page Builder" },
  "/pages": { th: "หน้าเว็บที่สร้างเอง", en: "Custom Pages" },
  "/register": { th: "ลงทะเบียนผูกบัญชี LINE", en: "Link LINE Account" },
  // ── เพิ่ม route ที่ขาด (43 รายการ) — ใช้กับ tab title / breadcrumb / app bar ──
  "/andon-board": { th: "บอร์ด Andon สถานะโรงงาน", en: "Andon Board" },
  "/approval": { th: "ศูนย์อนุมัติเอกสาร", en: "Approval Center" },
  "/approval/center": { th: "จัดการขั้นตอนการอนุมัติ", en: "Approval Workflows" },
  "/asset_registry/create": { th: "เพิ่มเครื่องจักรใหม่", en: "Add Machine" },
  "/asset_registry/edit": { th: "แก้ไขเครื่องจักร", en: "Edit Machine" },
  "/assets": { th: "ทรัพย์สิน & เครื่องจักร", en: "Assets & Machines" },
  "/assets/create": { th: "เพิ่มทรัพย์สินใหม่", en: "Add Asset" },
  "/calibration/create": { th: "เพิ่มรายการสอบเทียบ", en: "Add Calibration" },
  "/calibration/edit": { th: "แก้ไขรายการสอบเทียบ", en: "Edit Calibration" },
  "/change-password": { th: "เปลี่ยนรหัสผ่าน", en: "Change Password" },
  "/editor": { th: "เครื่องมือออกแบบหน้า", en: "Page Designer" },
  "/equipment_borrowing/create": { th: "บันทึกยืมอุปกรณ์", en: "Borrow Tool" },
  "/equipment_borrowing/edit": { th: "แก้ไขการยืม-คืน", en: "Edit Borrowing" },
  "/forms": { th: "ศูนย์แบบฟอร์ม", en: "Form Center" },
  "/forms/designer": { th: "ออกแบบแบบฟอร์ม", en: "Form Designer" },
  "/forms/run/[id]": { th: "กรอกแบบฟอร์ม", en: "Fill Form" },
  "/login": { th: "เข้าสู่ระบบ", en: "Login" },
  "/manuals": { th: "คู่มือการใช้งาน", en: "Manuals" },
  "/manuals/create": { th: "เพิ่มคู่มือใหม่", en: "Add Manual" },
  "/manuals/edit": { th: "แก้ไขคู่มือ", en: "Edit Manual" },
  "/mtbf_mttr/create": { th: "บันทึกข้อมูล MTBF/MTTR", en: "Add MTBF/MTTR" },
  "/mtbf_mttr/edit": { th: "แก้ไข MTBF/MTTR", en: "Edit MTBF/MTTR" },
  "/mtbf_mttr/production_hours": { th: "ชั่วโมงการผลิต", en: "Production Hours" },
  "/mtbf_mttr/production_hours/create": { th: "บันทึกชั่วโมงการผลิต", en: "Add Production Hours" },
  "/mtbf_mttr/production_hours/edit": { th: "แก้ไขชั่วโมงการผลิต", en: "Edit Production Hours" },
  "/pages/[slug]": { th: "หน้าเว็บ", en: "Custom Page" },
  "/pm_am": { th: "แผน PM/AM", en: "PM/AM Plans" },
  "/pm_am/edit": { th: "แก้ไขแผน PM", en: "Edit PM Plan" },
  "/repair-request": { th: "ฟอร์มแจ้งซ่อมด่วน", en: "Quick Repair Request" },
  "/repair/edit": { th: "แก้ไขใบสั่งงานซ่อม", en: "Edit Work Order" },
  "/repair/view": { th: "รายละเอียดใบสั่งงานซ่อม", en: "Work Order Detail" },
  "/repair/workload": { th: "ภาระงานช่าง", en: "Technician Workload" },
  "/reports": { th: "ศูนย์รวมรายงาน", en: "Reports Hub" },
  "/reports/report-center": { th: "ศูนย์ออกรายงาน (Report Center)", en: "Report Center" },
  "/reports/work-orders": { th: "รายงานใบสั่งงานซ่อม", en: "Work Orders Report" },
  "/reports/requests": { th: "รายงานใบแจ้งซ่อม", en: "Repair Requests Report" },
  "/reports/pm": { th: "รายงานงาน PM", en: "PM Report" },
  "/reports/inspections": { th: "รายงานตรวจเช็ครอบ", en: "Inspections Report" },
  "/reports/assets": { th: "รายงานเครื่องจักร & ความพร้อม", en: "Assets & Availability Report" },
  "/reports/spare-parts": { th: "รายงานคลังอะไหล่", en: "Spare Parts Report" },
  "/reports/cost": { th: "รายงานค่าใช้จ่ายซ่อมบำรุง", en: "Maintenance Cost Report" },
  "/reports/downtime": { th: "รายงาน Downtime", en: "Downtime Report" },
  "/reports/technicians": { th: "รายงานผลงานช่าง", en: "Technician Performance" },
  "/reports/sla": { th: "รายงาน SLA", en: "SLA Compliance Report" },
  "/reports/mttr-mtbf": { th: "รายงาน MTTR / MTBF", en: "MTTR / MTBF Report" },
  "/reports/scheduled": { th: "รายงานอัตโนมัติ (กำหนดเวลา)", en: "Scheduled Reports" },
  "/roles": { th: "บทบาทผู้ใช้งาน", en: "Roles" },
  "/roles/create": { th: "สร้างบทบาทใหม่", en: "Create Role" },
  "/roles/edit": { th: "แก้ไขบทบาท", en: "Edit Role" },
  "/scan": { th: "สแกน QR เครื่องจักร", en: "Scan Machine QR" },
  "/spare_parts/create": { th: "เพิ่มรายการอะไหล่", en: "Add Spare Part" },
  "/spare_parts/edit": { th: "แก้ไขรายการอะไหล่", en: "Edit Spare Part" },
  "/spare_parts/sage_sync": { th: "ซิงค์กับ Sage 300", en: "Sage 300 Sync" },
  "/suppliers": { th: "ข้อมูลผู้ผลิต", en: "Suppliers" },
  "/suppliers/create": { th: "เพิ่มผู้ผลิตใหม่", en: "Add Supplier" },
  "/suppliers/edit": { th: "แก้ไขผู้ผลิต", en: "Edit Supplier" },
  "/users/create": { th: "สร้างบัญชีผู้ใช้ใหม่", en: "Create User" },
  "/users/edit": { th: "แก้ไขบัญชีผู้ใช้", en: "Edit User" },
  // ── routes ที่เพิ่มเติมเพื่อ tab title / breadcrumb ไม่หลุดเป็นชื่อ route ──
  "/calibration/calendar": { th: "ปฏิทินสอบเทียบ", en: "Calibration Calendar" },
  "/calibration/po": { th: "สอบเทียบตามใบสั่งซื้อ (PO)", en: "Calibration by PO" },
  "/calibration/tracking": { th: "ติดตามการสอบเทียบ", en: "Calibration Tracking" },
  "/spare_parts/balances": { th: "ยอดคงเหลืออะไหล่", en: "Stock Balances" },
  "/spare_parts/returns": { th: "อะไหล่คืนคลัง", en: "Part Returns" },
  "/spare_parts/sage_shipments": { th: "ตัดสต็อก Sage 300 (Shipments)", en: "Sage 300 Shipments" },
  "/pm_am/dashboard": { th: "แดชบอร์ด PM", en: "PM Dashboard" },
  "/pm_am/plans": { th: "แผนแม่แบบ PM", en: "PM Master Plans" },
  "/pm_am/plans/create": { th: "สร้างแผนแม่แบบ PM", en: "Create PM Master Plan" },
  "/pm_am/plans/[id]": { th: "รายละเอียดแผนแม่แบบ PM", en: "PM Master Plan Detail" },
  "/pm_am/checklists": { th: "จัดการ Checklist Templates", en: "Checklist Templates" },
  "/pm_am/view": { th: "รายละเอียดรอบ PM", en: "PM Cycle Detail" },
  // ── PHASE 28: Asset Reliability & Lifecycle ──
  "/asset-reliability": { th: "Reliability & Lifecycle", en: "Asset Reliability & Lifecycle" },
  "/asset-reliability/critical": { th: "เครื่องสำคัญ (A/B/C/D)", en: "Critical Assets" },
  "/asset-reliability/lifecycle": { th: "สถานะวงจรชีวิต", en: "Lifecycle Status" },
  "/asset-reliability/aging": { th: "เครื่องถึงกำหนดศึกษา", en: "Aging Review" },
  "/asset-reliability/replacement": { th: "เปลี่ยนชิ้นส่วน Components", en: "Component Replacements" },
  "/asset-reliability/overhaul": { th: "งานยกเครื่อง (Overhaul)", en: "Overhauls" },
  "/asset-reliability/data-quality": { th: "คุณภาพข้อมูล Asset", en: "Asset Data Quality" },
  "/asset-reliability/reports": { th: "รายงาน Reliability", en: "Reliability Reports" },
  "/asset-reliability/config": { th: "ตั้งค่า Reliability", en: "Reliability Settings" },
  "/asset-reliability/[id]": { th: "โปรไฟล์ Reliability", en: "Reliability Profile" },
  // ── PHASE 31: Contractor Management ──
  "/contractors": { th: "ผู้รับเหมา & งานภายนอก", en: "Contractors & External Work" },
  "/contractors/create": { th: "สร้างผู้รับเหมาใหม่", en: "Register Contractor" },
  "/contractors/[id]": { th: "โปรไฟล์ผู้รับเหมา", en: "Contractor Profile" },
  "/contractors/work": { th: "งานภายนอก (External Work)", en: "External Work Board" },
  // ── PHASE 32: Engineering Change & Controlled Documents ──
  "/engineering-changes": { th: "Engineering Change Request", en: "Engineering Change Request" },
  "/engineering-changes/create": { th: "เปิด ECR ใหม่", en: "Open Engineering Change" },
  "/engineering-changes/[id]": { th: "รายละเอียด ECR", en: "ECR Detail" },
  "/documents": { th: "เอกสารควบคุม", en: "Controlled Documents" },
  "/documents/create": { th: "สร้างเอกสารควบคุม", en: "Register Controlled Document" },
  "/documents/[id]": { th: "รายละเอียดเอกสาร", en: "Controlled Document Detail" },
  // ── AI Assistant ──
  "/ai-assistant": { th: "ผู้ช่วย AI", en: "AI Assistant" },
  // ── PHASE 38: Knowledge Center ──
  "/knowledge": { th: "ศูนย์ความรู้", en: "Knowledge Center" },
  "/knowledge/search": { th: "ค้นหาความรู้", en: "Knowledge Search" },
  "/knowledge/articles": { th: "บทความความรู้", en: "Knowledge Articles" },
  "/knowledge/articles/create": { th: "เขียนบทความใหม่", en: "New Knowledge Article" },
  "/knowledge/articles/[id]": { th: "รายละเอียดบทความความรู้", en: "Knowledge Article Detail" },
  "/knowledge/gaps": { th: "ช่องว่างความรู้", en: "Knowledge Gaps" },
  "/knowledge/gaps/[id]": { th: "รายละเอียดช่องว่างความรู้", en: "Knowledge Gap Detail" },
  "/knowledge/reviews": { th: "งานทบทวนความรู้", en: "Knowledge Reviews" },
  "/knowledge/taxonomy": { th: "หมวดหมู่ & แท็กความรู้", en: "Knowledge Taxonomy" },
  "/knowledge/usage": { th: "สถิติการใช้งานความรู้", en: "Knowledge Usage Analytics" },
  // ── Phase 37: Reliability Engineering ──
  "/reliability": { th: "วิศวกรรมความเสียหายเชิงวิเคราะห์", en: "Reliability Engineering" },
  "/reliability/assets": { th: "ความเสียหายรายเครื่อง", en: "Asset Reliability" },
  "/reliability/assets/[id]": { th: "รายละเอียดความเสียหายของเครื่อง", en: "Asset Reliability Detail" },
  "/reliability/failure-modes": { th: "รูปแบบการเสีย & Pareto", en: "Failure Modes & Pareto" },
  "/reliability/trend": { th: "แนวโน้มความเสียหาย", en: "Reliability Trend" },
  "/reliability/weibull": { th: "การวิเคราะห์ Weibull", en: "Weibull Analysis" },
  "/reliability/bad-actors": { th: "เครื่องที่มีปัญหาเป็นระบบ", en: "Bad Actors" },
  "/reliability/pm-effectiveness": { th: "ประสิทธิผลของแผน PM", en: "PM Effectiveness" },
  "/reliability/growth": { th: "การเติบโตของความเสียหาย", en: "Reliability Growth" },
  "/reliability/studies": { th: "งานวิเคราะห์เชิงวิศวกรรม", en: "Engineering Studies" },
  "/reliability/studies/[id]": { th: "รายละเอียดงานวิเคราะห์", en: "Study Detail" },
  "/reliability/data-quality": { th: "คุณภาพข้อมูลความเสียหาย", en: "Reliability Data Quality" },
  "/reliability/config": { th: "นิยาม & การตั้งค่า KPI", en: "KPI Definitions & Settings" },
  "/process-flows": { th: "ผังกระบวนการซ่อมบำรุง", en: "Visual Process Flows" },
};

// หมวด breadcrumb
const SECTION_MAP: Record<string, { th: string; en: string }> = {
  "/dashboard": { th: "ภาพรวม", en: "Overview" },
  "/home": { th: "ภาพรวม", en: "Overview" },
  "/repair": { th: "งานซ่อมบำรุง", en: "Maintenance" },
  "/planning": { th: "การวางแผนซ่อมบำรุง", en: "Maintenance Planning" },
  "/approval": { th: "การอนุมัติ & เอกสาร", en: "Approval & Documents" },
  "/forms": { th: "การอนุมัติ & เอกสาร", en: "Approval & Documents" },
  "/pm_am": { th: "แผน PM & เครื่องจักร", en: "PM Plans & Machines" },
  "/asset-reliability": { th: "แผน PM & เครื่องจักร", en: "PM Plans & Machines" },
  "/asset_registry": { th: "แผน PM & เครื่องจักร", en: "PM Plans & Machines" },
  "/facility-layout": { th: "แผน PM & เครื่องจักร", en: "PM Plans & Machines" },
  "/assets": { th: "แผน PM & เครื่องจักร", en: "PM Plans & Machines" },
  "/equipment_borrowing": { th: "แผน PM & เครื่องจักร", en: "PM Plans & Machines" },
  "/calibration": { th: "แผน PM & เครื่องจักร", en: "PM Plans & Machines" },
  "/mtbf_mttr": { th: "แผน PM & เครื่องจักร", en: "PM Plans & Machines" },
  "/inspections": { th: "แผน PM & เครื่องจักร", en: "PM Plans & Machines" },
  "/spare_parts": { th: "คลังอะไหล่", en: "Spare Parts" },
  "/suppliers": { th: "คลังอะไหล่", en: "Spare Parts" },
  "/analytics": { th: "วิเคราะห์ & รายงาน", en: "Analytics & Reports" },
  "/analytics/kpi": { th: "วิเคราะห์ & รายงาน", en: "Analytics & Reports" },
  "/analytics/advanced": { th: "วิเคราะห์ & รายงาน", en: "Analytics & Reports" },
  "/analytics/intelligence": { th: "วิเคราะห์ & รายงาน", en: "Analytics & Reports" },
  "/reports": { th: "วิเคราะห์ & รายงาน", en: "Analytics & Reports" },
  "/andon-board": { th: "วิเคราะห์ & รายงาน", en: "Analytics & Reports" },
  "/safety": { th: "ความปลอดภัย & IoT", en: "Safety & IoT" },
  "/iot": { th: "ความปลอดภัย & IoT", en: "Safety & IoT" },
  "/contractors": { th: "ผู้รับเหมา & งานภายนอก", en: "Contractors & External Work" },
  "/engineering-changes": { th: "วิศวกรรม & เอกสารควบคุม", en: "Engineering & Controlled Documents" },
  "/documents": { th: "วิศวกรรม & เอกสารควบคุม", en: "Engineering & Controlled Documents" },
  "/knowledge": { th: "ศูนย์ความรู้", en: "Knowledge Center" },
  "/users": { th: "บุคลากร", en: "People" },
  "/roles": { th: "บุคลากร", en: "People" },
  "/manuals": { th: "เอกสารคู่มือ", en: "Manuals" },
  "/notifications": { th: "ระบบ & ตั้งค่า", en: "System & Settings" },
  "/sync-center": { th: "ระบบ & ตั้งค่า", en: "System & Settings" },
  "/settings": { th: "ระบบ & ตั้งค่า", en: "System & Settings" },
  "/pages": { th: "ระบบ & ตั้งค่า", en: "System & Settings" },
  "/audit-log": { th: "ระบบ & ตั้งค่า", en: "System & Settings" },
  "/editor": { th: "ระบบ & ตั้งค่า", en: "System & Settings" },
  "/reliability": { th: "วิศวกรรมความเสียหาย", en: "Reliability Engineering" },
  "/process-flows": { th: "การวางแผนซ่อมบำรุง", en: "Maintenance Planning" },
};

// ════════════════ Hero หน้า (หัวข้อหลัก) ════════════════
// key = เส้นทางหลักของหน้า (ใช้ usePageHero("repair") หรือ tHero("repair", "title"))
export type PageHero = { eyebrow: string; title: string; desc: string };
const PAGE_HERO: Record<string, { th: PageHero; en: PageHero }> = {
  dashboard: {
    th: { eyebrow: "Plant command center · CMMS-TOPPAN", title: "แดชบอร์ดภาพรวม (KPI)", desc: "KPI งานซ่อม สิ่งที่ต้องสนใจ Downtime ค่าใช้จ่าย และภาพรวมเครื่องจักร — ตามขอบเขตบทบาทของคุณ" },
    en: { eyebrow: "Plant command center · CMMS-TOPPAN", title: "Dashboard (KPI Overview)", desc: "Maintenance KPIs, attention alerts, downtime, cost and machine health — scoped to your role" },
  },
  "dashboard/my": {
    th: { eyebrow: "My workspace · CMMS-TOPPAN", title: "แดชบอร์ดของฉัน", desc: "งานที่ได้รับมอบหมาย ภาระงาน และผลงานส่วนบุคคล — สรุปจากข้อมูลจริงของผู้ใช้ที่ล็อกอิน" },
    en: { eyebrow: "My workspace · CMMS-TOPPAN", title: "My Dashboard", desc: "Your assigned jobs, workload and personal performance — summarized from real data for the signed-in user" },
  },
  "dashboard/list": {
    th: { eyebrow: "Dashboard drill-down · CMMS-TOPPAN", title: "วิเคราะห์ลงลึก", desc: "ลงลึกจาก KPI บนแดชบอร์ด — รายการงานซ่อม งานค้างเกินกำหนด PM และวิเคราะห์แนวโน้ม" },
    en: { eyebrow: "Dashboard drill-down · CMMS-TOPPAN", title: "Drill-down Analytics", desc: "Dig deeper from dashboard KPIs — work order lists, overdue items, PM and trend analysis" },
  },
  "process_flows": {
    th: { eyebrow: "Process flows · CMMS-TOPPAN", title: "ผังกระบวนการซ่อมบำรุง", desc: "ภาพรวมขั้นตอนการทำงานของแต่ละกระบวนการหลัก ตั้งแต่เริ่มจนปิดงาน พร้อมสถานะแยกจากสายหลัก" },
    en: { eyebrow: "Process flows · CMMS-TOPPAN", title: "Visual Process Flows", desc: "End-to-end visual overview of the core maintenance processes, main steps and their branch statuses" },
  },
  repair: {
    th: { eyebrow: "Work order board · CMMS-TOPPAN", title: "ใบสั่งงานซ่อม", desc: "สถานะงานจากใบแจ้งซ่อม — ไฟเหลืองคือค้างอยู่ ไฟแดงกระพริบคือเกินกำหนด" },
    en: { eyebrow: "Work order board · CMMS-TOPPAN", title: "Work Orders", desc: "Repair status from work orders — yellow is pending, blinking red is overdue" },
  },
  supervisor: {
    th: { eyebrow: "Supervisor desk · CMMS-TOPPAN", title: "คิวงานหัวหน้างาน", desc: "ภาพรวมคิวงาน คิวเกิน SLA คำขอที่รอทบทวน และภาระงานช่าง — ศูนย์กลางควบคุมงานซ่อม" },
    en: { eyebrow: "Supervisor desk · CMMS-TOPPAN", title: "Supervisor Desk", desc: "Work queue, SLA overdue, pending review requests and workload — command center for maintenance" },
  },
  "supervisor/queue": {
    th: { eyebrow: "Work queue · CMMS-TOPPAN", title: "คิวงานทั้งหมด (Work Queue)", desc: "ใบสั่งงานทุกสถานะ กรอง ค้นหา และดำเนินการรวม (มากกว่า 1 รายการ)" },
    en: { eyebrow: "Work queue · CMMS-TOPPAN", title: "Work Queue", desc: "All work orders with filters, search and bulk actions" },
  },
  "supervisor/review": {
    th: { eyebrow: "Request review · CMMS-TOPPAN", title: "ทบทวนคำขอแจ้งซ่อม", desc: "ตรวจสอบคำขอซ่อม อนุมัติเพื่อแปลงเป็นใบสั่งงาน หรือปฏิเสธพร้อมเหตุผล" },
    en: { eyebrow: "Request review · CMMS-TOPPAN", title: "Request Review", desc: "Review repair requests — approve to convert to a work order, or reject with reason" },
  },
  "supervisor/plan": {
    th: { eyebrow: "Plan & schedule · CMMS-TOPPAN", title: "วางแผน & จัดตาราง", desc: "กำหนดแผนงาน มอบหมายช่าง พร้อมตรวจสอบภาระงานและความซ้ำซ้อนของตาราง" },
    en: { eyebrow: "Plan & schedule · CMMS-TOPPAN", title: "Plan & Schedule", desc: "Plan work, assign technicians with workload and schedule-conflict checks" },
  },
  "supervisor/verify": {
    th: { eyebrow: "Work verification · CMMS-TOPPAN", title: "ตรวจรับงาน (Verify)", desc: "ตรวจสอบงานที่ทำเสร็จแล้ว ตรวจรับ ปิดใบงาน หรือส่งกลับแก้ไข (Reopen)" },
    en: { eyebrow: "Work verification · CMMS-TOPPAN", title: "Work Verification", desc: "Verify completed work, close work orders, or reopen for rework" },
  },
  "planning": {
    th: { eyebrow: "Planning center · CMMS-TOPPAN", title: "ศูนย์วางแผนซ่อมบำรุง", desc: "ภาพรวมคิววางแผน ภาระงานช่าง ความพร้อมงาน และความขัดแย้งของตาราง — จัดลำดับ มอบหมาย และวางแผนเป็นกลุ่ม" },
    en: { eyebrow: "Planning center · CMMS-TOPPAN", title: "Maintenance Planning Center", desc: "Planning queue, technician workload, work readiness and schedule conflicts — prioritize, assign and bulk-plan" },
  },
  "shutdown": {
    th: { eyebrow: "Shutdown & turnaround · CMMS-TOPPAN", title: "ศูนย์หยุดเครื่อง & Turnaround", desc: "วางแผนขอบเขตงาน ความสัมพันธ์ และ Critical Path ตรวจความพร้อมเป็นรายการพร้อมเหตุผล และควบคุมการกลับเข้าสู่ระบบ — ไม่มีคะแนนรวม และไม่ปลด LOTO อัตโนมัติ" },
    en: { eyebrow: "Shutdown & turnaround · CMMS-TOPPAN", title: "Shutdown & Turnaround", desc: "Plan scope, dependencies and the critical path, check readiness item-by-item with reasons, and control startup — no aggregate score and no automatic LOTO release" },
  },
  "workforce": {
    th: { eyebrow: "Workforce · CMMS-TOPPAN", title: "กำลังคนและคุณสมบัติ", desc: "ทักษะ ใบรับรอง สิทธิ์ ความพร้อมตามกะ และปริมาณงานเทียบความจุ — ทุกการมอบหมายตรวจสอบคุณสมบัติจริงก่อนเสมอ" },
    en: { eyebrow: "Workforce · CMMS-TOPPAN", title: "Workforce & Competency", desc: "Skills, certifications, authorizations, shift availability and workload versus capacity — every assignment is checked against real evidence" },
  },
  "workforce/capacity": {
    th: { eyebrow: "Capacity board · CMMS-TOPPAN", title: "ความจุและภาระงาน", desc: "เทียบเวลาที่วางแผนกับเวลาที่บันทึกจริงต่อช่าง — หักวันลาอนุมัติแล้วและเวลาที่งานถูกหยุด" },
    en: { eyebrow: "Capacity board · CMMS-TOPPAN", title: "Capacity & Workload", desc: "Planned versus recorded hours per technician — approved leave and paused time are deducted" },
  },
  "workforce/skills": {
    th: { eyebrow: "Skill catalog · CMMS-TOPPAN", title: "ทะเบียนทักษะ", desc: "กำหนดทักษะ ระดับขั้นต่ำ และเงื่อนไขใบรับรอง/สิทธิ์ที่ต้องมีครบก่อนรับงาน" },
    en: { eyebrow: "Skill catalog · CMMS-TOPPAN", title: "Skill Catalog", desc: "Define skills, minimum levels and the certificate or authorization each one requires" },
  },
  "workforce/certifications": {
    th: { eyebrow: "Certifications · CMMS-TOPPAN", title: "ใบรับรองและสิทธิ์", desc: "บันทึกใบรับรองของพนักงานและผู้รับเหมา พร้อมแจ้งเตือนก่อนหมดอายุ" },
    en: { eyebrow: "Certifications · CMMS-TOPPAN", title: "Certifications & Authorizations", desc: "Record employee and contractor credentials with expiry warnings" },
  },
  "workforce/training": {
    th: { eyebrow: "Training · CMMS-TOPPAN", title: "หลักสูตรและการอบรม", desc: "หลักสูตร ตารางอบรม และผลการอบรม — ผ่านการอบรมแล้วจะออกหลักฐานทักษะให้อัตโนมัติ" },
    en: { eyebrow: "Training · CMMS-TOPPAN", title: "Courses & Training", desc: "Course catalog, scheduled training and results — passing grants skill evidence automatically" },
  },
  "workforce/crews": {
    th: { eyebrow: "Crews · CMMS-TOPPAN", title: "ทีมงาน", desc: "จัดกลุ่มช่างเป็นทีม กำหนดหัวหน้าทีม และใช้ทีมเป็นเงื่อนไขระดับทีมในการมอบหมายงาน" },
    en: { eyebrow: "Crews · CMMS-TOPPAN", title: "Crews", desc: "Group technicians into crews, set crew leads, and use crews as team-level assignment clauses" },
  },
  "workforce/shifts": {
    th: { eyebrow: "Shifts & leave · CMMS-TOPPAN", title: "กะทำงานและการลา", desc: "กะรายบุคคลและวันลาที่อนุมัติแล้ว — วันลาอนุมัติจะถูกหักออกจากความจุโดยอัตโนมัติ" },
    en: { eyebrow: "Shifts & leave · CMMS-TOPPAN", title: "Shifts & Leave", desc: "Per-technician shifts and leave — approved leave is deducted from capacity automatically" },
  },
  "workforce/technicians": {
    th: { eyebrow: "People · CMMS-TOPPAN", title: "ข้อมูลช่าง", desc: "ทักษะ ใบรับรอง สิทธิ์ และหลักฐานที่มีอยู่ของแต่ละคน แบบละรายคน" },
    en: { eyebrow: "People · CMMS-TOPPAN", title: "People Records", desc: "Skills, certificates, authorizations and evidence held by each person" },
  },
  "workforce/conflicts": {
    th: { eyebrow: "ความพร้อมและการจัดช่าง · CMMS-TOPPAN", title: "ความพร้อมและการจัดช่าง", desc: "ตรวจคุณสมบัติก่อนรับงาน — ระบบจัดอันดับผู้สมัครพร้อมเหตุผลประกอบ แต่ไม่มอบหมายงานให้อัตโนมัติ" },
    en: { eyebrow: "Readiness & crewing · CMMS-TOPPAN", title: "Readiness & Crewing", desc: "Qualification before work starts - candidates are ranked with reasons, but nothing is ever auto-assigned" },
  },
  "workforce/mine": {
    th: { eyebrow: "My record · CMMS-TOPPAN", title: "คุณสมบัติของฉัน", desc: "ทักษะ ใบรับรอง สิทธิ์ และประวัติการอบรมของคุณเอง — ใช้ได้บนมือถือแบบออฟไลน์" },
    en: { eyebrow: "My record · CMMS-TOPPAN", title: "My Competency", desc: "Your own skills, certificates, authorizations and training history — works offline on mobile" },
  },
  "planning/calendar": {
    th: { eyebrow: "Timeline planner · CMMS-TOPPAN", title: "ตารางวางแผนงาน (Monthly)", desc: "ดูรอบเวลาวางแผนบนไทม์ไลน์รายวัน/สัปดาห์/เดือน กันความซ้ำซ้อนของช่างและเครื่องจักร แล้ววางแผนแบบกลุ่มจากช่องว่างในตาราง" },
    en: { eyebrow: "Timeline planner · CMMS-TOPPAN", title: "Timeline Planner (Monthly)", desc: "View planned slots on a day/week/month timeline, avoid technician & asset conflicts, and bulk-plan into free slots" },
  },
  "field/plan": {
    th: { eyebrow: "My plan · CMMS-TOPPAN", title: "แผนงานของฉัน", desc: "งานที่ถูกวางแผน/มอบหมายให้คุณในสัปดาห์นี้ พร้อมเวลาวางแผนและความพร้อมของงาน" },
    en: { eyebrow: "My plan · CMMS-TOPPAN", title: "My Plan", desc: "Work scheduled/assigned to you this week, with planned slots and readiness" },
  },
  "repair/my_tasks": {
    th: { eyebrow: "My tasks · CMMS-TOPPAN", title: "งานของฉัน (ซ่อม + PM)", desc: 'งานซ่อมและแผน PM ที่มอบหมายให้คุณ — กด "ไปทำ PM" แล้วสแกน QR ที่เครื่องเพื่อตรวจเช็คได้เลย' },
    en: { eyebrow: "My tasks · CMMS-TOPPAN", title: "My Tasks (Repair + PM)", desc: 'Repairs and PM plans assigned to you — tap "Run PM" then scan the machine QR' },
  },
  "repair/assign": {
    th: { eyebrow: "Work dispatch · CMMS-TOPPAN", title: "แจกงานซ่อม (Dispatch)", desc: "มอบหมายใบแจ้งซ่อมให้กับช่างซ่อมบำรุงที่เหมาะสม" },
    en: { eyebrow: "Work dispatch · CMMS-TOPPAN", title: "Assign Jobs (Dispatch)", desc: "Assign work orders to the right technicians" },
  },
  "repair/tracking": {
    th: { eyebrow: "Repair tracking · CMMS-TOPPAN", title: "ติดตามงานซ่อม (Repair Tracking)", desc: "ตรวจสอบสถานะงานซ่อมที่คุณได้แจ้งไว้ และประเมินผลความพึงพอใจการซ่อมของช่าง" },
    en: { eyebrow: "Repair tracking · CMMS-TOPPAN", title: "Repair Tracking", desc: "Track your reported repairs and rate technician satisfaction" },
  },
  "repair/kanban": {
    th: { eyebrow: "Kanban board · CMMS-TOPPAN", title: "Kanban งานซ่อม", desc: "บอร์ดติดตามสถานะงานซ่อมตามกระบวนการทำงาน — หัวคอลัมน์เป็นไฟสัญญาณ: เหลือง=อยู่ในสายงาน แดง=รออะไหล่ เขียว=เสร็จ" },
    en: { eyebrow: "Kanban board · CMMS-TOPPAN", title: "Repair Kanban", desc: "Track work orders by process — column headers are signal lights: yellow=in line, red=waiting parts, green=done" },
  },
  "repair/workload": {
    th: { eyebrow: "Workload board · CMMS-TOPPAN", title: "ภาระงานช่าง (Workload)", desc: "ภาพรวมงานค้าง งานเกินกำหนด และผลงานรายคน เพื่อกระจายงานได้ทั่วถึง" },
    en: { eyebrow: "Workload board · CMMS-TOPPAN", title: "Technician Workload", desc: "Overview of pending, overdue and per-person results to balance work" },
  },
  pm_am: {
    th: { eyebrow: "PM AM · CMMS-TOPPAN", title: "แผนบำรุงรักษาเชิงป้องกัน (PM)", desc: "แผนซ่อมบำรุงเชิงป้องกัน และตารางตรวจเช็คเครื่องจักร" },
    en: { eyebrow: "PM AM · CMMS-TOPPAN", title: "Preventive Maintenance (PM)", desc: "PM schedules and machine inspection checklists" },
  },
  "pm_am/calendar": {
    th: { eyebrow: "PM Calendar · CMMS-TOPPAN", title: "ปฏิทินงานซ่อมบำรุง (PM Calendar)", desc: "ติดตามแผนงานซ่อมบำรุงเชิงป้องกัน — ไฟแดงคืองานเลยกำหนด ไฟเหลืองคือต้องทำ" },
    en: { eyebrow: "PM Calendar · CMMS-TOPPAN", title: "PM Calendar", desc: "Track PM plans — red is overdue, yellow is due" },
  },
  "pm_am/dashboard": {
    th: { eyebrow: "PM Dashboard · CMMS-TOPPAN", title: "แดชบอร์ด PM (PM Dashboard)", desc: "สรุปงาน PM วันนี้ อีก 7 วัน งานเลยกำหนด และอัตราการปฏิบัติตามแผน" },
    en: { eyebrow: "PM Dashboard · CMMS-TOPPAN", title: "PM Dashboard", desc: "PM summary — due today, next 7 days, overdue and compliance" },
  },
  "pm_am/plans": {
    th: { eyebrow: "PM Master plans · CMMS-TOPPAN", title: "แผนแม่แบบ PM (PM Master Plans)", desc: "สร้างแผนบำรุงรักษาแม่แบบ ผูกเครื่องจักร เช็คชีท และความถี่ — สร้างรอบอัตโนมัติเป็น Work Order" },
    en: { eyebrow: "PM Master plans · CMMS-TOPPAN", title: "PM Master Plans", desc: "Create reusable PM plans with assets, checklists and frequency — generate cycles and work orders" },
  },
  "pm_am/checklists": {
    th: { eyebrow: "PM Checklist templates · CMMS-TOPPAN", title: "จัดการ Checklist Templates", desc: "ออกแบบชุดรายการตรวจเช็ค PM — Yes/No, ผ่าน/ไม่ผ่าน, ค่าวัด Min–Max, บังคับ และแนบรูป" },
    en: { eyebrow: "PM Checklist templates · CMMS-TOPPAN", title: "Checklist Templates", desc: "Design PM checklist templates — Yes/No, Pass/Fail, Min–Max readings, required and photos" },
  },
  spare_parts: {
    th: { eyebrow: "Spare parts · CMMS-TOPPAN", title: "คลังสต็อกอะไหล่ (เชื่อมต่อ Sage 300 ERP)", desc: "ระบบบริหารคลังอะไหล่ที่เชื่อมต่อฐานข้อมูล Sage 300 ERP (I/C Inventory Control) สำหรับ TOPPAN" },
    en: { eyebrow: "Spare parts · CMMS-TOPPAN", title: "Spare Parts Stock (Sage 300 ERP)", desc: "Spare parts management connected to Sage 300 ERP (I/C Inventory Control)" },
  },
  "spare_parts/issue_center": {
    th: { eyebrow: "Issue center · CMMS-TOPPAN", title: "ศูนย์เบิก-จ่ายอะไหล่ (Issue Center)", desc: "เบิกจ่ายอะไหล่จากคลังให้กับใบสั่งงานซ่อมและช่างผู้รับผิดชอบ" },
    en: { eyebrow: "Issue center · CMMS-TOPPAN", title: "Issue Center", desc: "Issue spare parts to work orders and responsible technicians" },
  },
  "spare_parts/sage_po": {
    th: { eyebrow: "Spare parts sage PO · CMMS-TOPPAN", title: "รับอะไหล่จาก PO (Sage PO Receipt)", desc: "บันทึกการรับเข้าคลังเมื่ออะไหล่ตามใบสั่งซื้อมาถึง" },
    en: { eyebrow: "Spare parts sage PO · CMMS-TOPPAN", title: "Receive from PO (Sage)", desc: "Record stock receipt when ordered parts arrive" },
  },
  "spare_parts/sage_shipments": {
    th: { eyebrow: "Sage 300 I/C shipments · CMMS-TOPPAN", title: "Sage 300 I/C Shipments Reconciliation", desc: "ตรวจสอบและบันทึกการตัดสต็อกใน Sage 300 I/C Shipments สำหรับใบเบิกที่อนุมัติแล้ว" },
    en: { eyebrow: "Sage 300 I/C shipments · CMMS-TOPPAN", title: "Sage 300 I/C Shipments Reconciliation", desc: "Verify and record stock deduction in Sage 300 I/C Shipments for approved issue requests" },
  },
  analytics: {
    th: { eyebrow: "Analytics · CMMS-TOPPAN", title: "วิเคราะห์ประสิทธิภาพการซ่อมบำรุง", desc: "ติดตาม MTBF, MTTR, งานซ่อม และค่าใช้จ่ายรายเดือนของโรงงาน" },
    en: { eyebrow: "Analytics · CMMS-TOPPAN", title: "Maintenance Analytics", desc: "Track MTBF, MTTR, repairs and monthly plant costs" },
  },
  "analytics/kpi": {
    th: { eyebrow: "Executive KPI · CMMS-TOPPAN", title: "KPI ผู้บริหาร (Executive Dashboard)", desc: "MTTR/MTBF · %PM ทันกำหนด · %งานปิดใน SLA · ค่าใช้จ่ายซ่อม — ข้อมูลจากฐานข้อมูลจริง" },
    en: { eyebrow: "Executive KPI · CMMS-TOPPAN", title: "Executive KPI", desc: "MTTR/MTBF · on-time PM · SLA closure · repair costs — from real database data" },
  },
  "analytics/advanced": {
    th: { eyebrow: "Drill-down analytics · CMMS-TOPPAN", title: "วิเคราะห์เจาะลึก (Drill-down)", desc: "8 มุมวิเคราะห์จากข้อมูลจริง — Downtime & ความพร้อม · ค่าใช้จ่าย · SLA · PM vs Breakdown · สต็อก · ช่าง · Inspection · สอบเทียบ" },
    en: { eyebrow: "Drill-down analytics · CMMS-TOPPAN", title: "Drill-down Analytics", desc: "8 analysis views from real data — Downtime & Availability · Cost · SLA · PM vs Breakdown · Stock · Technicians · Inspection · Calibration" },
  },
  "analytics/intelligence": {
    th: { eyebrow: "Intelligence center · CMMS-TOPPAN", title: "ศูนย์วิเคราะห์อัจฉริยะ (Intelligence)", desc: "Executive dashboard — MTBF/MTTR จาก operating time จริง · สถานะเครื่องอธิบายได้ · การเสียซ้ำ · Pareto Downtime · PM · ภาระงานช่าง · สต็อก Sage vs การใช้งาน · ต้นทุน (ตามสิทธิ์) พร้อมตรวจสอบคุณภาพข้อมูลทุกตัวเลข" },
    en: { eyebrow: "Intelligence center · CMMS-TOPPAN", title: "Intelligence Center", desc: "Executive dashboard — MTBF/MTTR from real operating time · explainable asset health · repeat failures · Downtime Pareto · PM · technician load · Sage stock vs usage · cost (role-gated) with data-quality checks on every figure" },
  },
  users: {
    th: { eyebrow: "User management · CMMS-TOPPAN", title: "ผู้ใช้งานระบบ (User Management)", desc: "จัดการผู้ใช้ เพิ่ม แก้ไข ลบ และจัดการสิทธิ์เข้าใช้งานระบบ CMMS" },
    en: { eyebrow: "User management · CMMS-TOPPAN", title: "Users", desc: "Manage users — add, edit, delete and control CMMS access" },
  },
  settings: {
    th: { eyebrow: "Settings · CMMS-TOPPAN", title: "ตั้งค่าระบบ (System Settings)", desc: "จัดการพารามิเตอร์ของระบบ CMMS จากตาราง settings จริง — แก้ไขแล้วบันทึกลงฐานข้อมูลทันที" },
    en: { eyebrow: "Settings · CMMS-TOPPAN", title: "System Settings", desc: "Manage CMMS parameters from the real settings table — save straight to the database" },
  },
  "ai-assistant": {
    th: { eyebrow: "AI Assistant · CMMS-TOPPAN", title: "ผู้ช่วย AI", desc: "ผู้ช่วยอัจฉริยะสำหรับงานซ่อมบำรุง — วินิจฉัยอาการ สรุปงานช่าง และค้นบริบทตาม scope ที่คุณเข้าถึงได้" },
    en: { eyebrow: "AI Assistant · CMMS-TOPPAN", title: "AI Assistant", desc: "Maintenance copilot for symptom diagnosis, technician workload summaries and scoped answers" },
  },
  asset_registry: {
    th: { eyebrow: "Asset registry · CMMS-TOPPAN", title: "ทะเบียนเครื่องจักรและทรัพย์สิน", desc: "ฐานข้อมูลเครื่องจักร อุปกรณ์ และสายการผลิตทั้งหมดของโรงงาน TOPPAN" },
    en: { eyebrow: "Asset registry · CMMS-TOPPAN", title: "Machine & Asset Registry", desc: "Database of all TOPPAN machines, equipment and production lines" },
  },
  "facility-layout": {
    th: { eyebrow: "Facility layout · CMMS-TOPPAN", title: "ผังอาคาร / ชั้น / ห้อง และพอร์ต", desc: "บริหารโครงสร้างอาคาร ผูกเครื่องจักรกับตำแหน่ง และทะเบียนพอร์ต (LAN/Power/I-O/Sensor) พร้อมมุมมองผัง 2D/3D" },
    en: { eyebrow: "Facility layout · CMMS-TOPPAN", title: "Facility Layout & Ports", desc: "Manage building/floor/room hierarchy, asset locations, and port registry with 2D/3D layout views" },
  },
  inspections: {
    th: { eyebrow: "Inspection checklist · CMMS-TOPPAN", title: "ตรวจเช็ครอบ (Checklist)", desc: "รอบตรวจตามเครื่อง/สาธารณูปโภค — ตรวจเช็คเสร็จแล้วบันทึกผลได้ทันที" },
    en: { eyebrow: "Inspection checklist · CMMS-TOPPAN", title: "Round Inspections", desc: "Inspection rounds per machine/utility — record results immediately" },
  },
  mtbf_mttr: {
    th: { eyebrow: "MTBF MTTR · CMMS-TOPPAN", title: "รายงานดัชนีชี้วัด MTBF & MTTR (Reliability KPI)", desc: "ติดตามค่าระยะเวลาเฉลี่ยก่อนการชำรุด (MTBF) และระยะเวลาเฉลี่ยในการซ่อม (MTTR)" },
    en: { eyebrow: "MTBF MTTR · CMMS-TOPPAN", title: "MTBF & MTTR Report (Reliability KPI)", desc: "Track mean time between failures (MTBF) and mean time to repair (MTTR)" },
  },
  production_hours: {
    th: { eyebrow: "Production hours · CMMS-TOPPAN", title: "ชั่วโมงการผลิต (Production Hours)", desc: "บันทึกเวลาทำงานจริงของเครื่องจักร — ใช้เป็นฐานคำนวณ MTBF / MTTR / OEE / Availability" },
    en: { eyebrow: "Production hours · CMMS-TOPPAN", title: "Production Hours", desc: "Record real machine run hours — the basis for MTBF / MTTR / OEE / Availability" },
  },
  "asset-reliability": {
    th: { eyebrow: "Asset reliability & lifecycle · CMMS-TOPPAN", title: "ความน่าเชื่อถือและวงจรชีวิตเครื่องจักร", desc: "Reliability, Health, Criticality (A-D), Lifecycle, Failure history, Cost และ Decision Support จากข้อมูลจริงในระบบ — ไม่ใช้ค่าคาดเดา" },
    en: { eyebrow: "Asset reliability & lifecycle · CMMS-TOPPAN", title: "Asset Reliability & Lifecycle", desc: "Reliability, Health, Criticality (A-D), Lifecycle, failure history, cost and decision support from real system data — never fabricated" },
  },
  "asset-reliability/profile": {
    th: { eyebrow: "Reliability profile · CMMS-TOPPAN", title: "โปรไฟล์ความน่าเชื่อถือเครื่องจักร", desc: "ข้อมูลรวมเครื่องเดียว: criticality, lifecycle, reliability, health, failures, cost, parts, overhaul และการใช้แทน — แสดงค่าจริงจากระบบ" },
    en: { eyebrow: "Reliability profile · CMMS-TOPPAN", title: "Asset Reliability Profile", desc: "Single-asset view: criticality, lifecycle, reliability, health, failures, cost, parts, overhaul — all real system data" },
  },
  "asset-reliability/reports": {
    th: { eyebrow: "Reliability reports · CMMS-TOPPAN", title: "รายงาน Reliability & Lifecycle", desc: "รายงานจากข้อมูลจริง: criticality ranking, aging, lifecycle distribution, replacements, overhauls, data quality และ reliability ranking" },
    en: { eyebrow: "Reliability reports · CMMS-TOPPAN", title: "Reliability & Lifecycle Reports", desc: "Real-data reports: criticality ranking, aging, lifecycle distribution, replacements, overhauls, data quality and reliability ranking" },
  },
  "asset-reliability/config": {
    th: { eyebrow: "Reliability settings · CMMS-TOPPAN", title: "ตั้งค่า Reliability & Criticality", desc: "ค่าน้ำหนัก ค่าขีดแบ่ง และรอบทบทวนสำหรับการประเมินความสำคัญ (A-D) และการคำนวณ reliability" },
    en: { eyebrow: "Reliability settings · CMMS-TOPPAN", title: "Reliability & Criticality Settings", desc: "Weights, thresholds and review cycles for criticality (A-D) scoring and reliability calculations" },
  },
  calibration: {
    th: { eyebrow: "Calibration · CMMS-TOPPAN", title: "ทะเบียนสอบเทียบเครื่องมือวัด", desc: "ติดตามรอบการสอบเทียบของเครื่องมือวัดในโรงงานทั้งหมด" },
    en: { eyebrow: "Calibration · CMMS-TOPPAN", title: "Instrument Calibration", desc: "Track calibration cycles for all instruments" },
  },
  reports: {
    th: { eyebrow: "Reports hub · CMMS-TOPPAN", title: "ศูนย์รวมรายงาน & การส่งออกข้อมูล", desc: "รายงานสรุปผลการซ่อมบำรุงประจำเดือน PDF สำหรับผู้บริหาร และการส่งออกไฟล์ Excel/CSV" },
    en: { eyebrow: "Reports hub · CMMS-TOPPAN", title: "Reports Center & Data Export", desc: "Monthly maintenance summary PDF for executives and Excel/CSV export" },
  },
  "reports/report-center": {
    th: { eyebrow: "Report center · CMMS-TOPPAN", title: "ศูนย์ออกรายงาน (Report Center)", desc: "ออกรายงานทุกหมวดจากข้อมูลจริง — กรองตามช่วงเวลา/แผนก/เครื่องจักร แล้วส่งออก CSV, Excel หรือพิมพ์ PDF ได้ทันที" },
    en: { eyebrow: "Report center · CMMS-TOPPAN", title: "Report Center", desc: "Generate every report from real data — filter by period/department/machine, then export CSV, Excel or print to PDF" },
  },
  "reports/work-orders": {
    th: { eyebrow: "Report · Work orders · CMMS-TOPPAN", title: "รายงานใบสั่งงานซ่อม", desc: "จำนวนงานซ่อม งานตามแผน/เบรกดาวน์ อัตราการปิดงาน และรายการงานทั้งหมดตามสถานะ" },
    en: { eyebrow: "Report · Work orders · CMMS-TOPPAN", title: "Work Orders Report", desc: "Repair counts, planned vs breakdown, closure rate and full work order list by status" },
  },
  "reports/requests": {
    th: { eyebrow: "Report · Requests · CMMS-TOPPAN", title: "รายงานใบแจ้งซ่อม", desc: "ใบแจ้งซ่อมทั้งหมด อัตราแปลงเป็นงานซ่อม และสถานะการรับงานตามประเภท/สายการผลิต" },
    en: { eyebrow: "Report · Requests · CMMS-TOPPAN", title: "Repair Requests Report", desc: "All repair requests, conversion rate into work orders and acceptance status" },
  },
  "reports/pm": {
    th: { eyebrow: "Report · PM · CMMS-TOPPAN", title: "รายงานงาน PM/AM", desc: "ประสิทธิภาพแผน PM งานตามแผน ระหว่างซ่อม งานล่าช้า และรายการเช็คชีท PM" },
    en: { eyebrow: "Report · PM · CMMS-TOPPAN", title: "PM/AM Report", desc: "PM plan performance, in-progress jobs, late jobs and PM checksheet listing" },
  },
  "reports/inspections": {
    th: { eyebrow: "Report · Inspections · CMMS-TOPPAN", title: "รายงานตรวจเช็ครอบ", desc: "ผลการตรวจเช็ค ผ่าน/ข้อสังเกต/ไม่ผ่าน และสถานะรอบตรวจแบ่งตามเครื่องจักร" },
    en: { eyebrow: "Report · Inspections · CMMS-TOPPAN", title: "Round Inspections Report", desc: "Inspection results — pass / observation / fail and round status by machine" },
  },
  "reports/assets": {
    th: { eyebrow: "Report · Assets · CMMS-TOPPAN", title: "รายงานเครื่องจักร & ความพร้อมใช้งาน", desc: "MTBF, MTTR, ความพร้อมใช้งาน และจำนวนงานซ่อมรายเครื่องจักร" },
    en: { eyebrow: "Report · Assets · CMMS-TOPPAN", title: "Assets & Availability Report", desc: "MTBF, MTTR, availability and repair counts per machine" },
  },
  "reports/spare-parts": {
    th: { eyebrow: "Report · Spare parts · CMMS-TOPPAN", title: "รายงานคลังอะไหล่ (Stock)", desc: "ยอดคงคลัง รายการต่ำกว่า Safety Stock และสต็อกเดิมจาก Sage 300" },
    en: { eyebrow: "Report · Spare parts · CMMS-TOPPAN", title: "Spare Parts Stock Report", desc: "Stock balances, below safety-stock items and legacy stock imported from Sage 300" },
  },
  "reports/cost": {
    th: { eyebrow: "Report · Cost · CMMS-TOPPAN", title: "รายงานค่าใช้จ่ายซ่อมบำรุง", desc: "ค่าใช้จ่ายอะไหล่และค่าแรง รวมเป็นยอดรายเดือน และรายการค่าใช้จ่ายละเอียด (เฉพาะผู้บริหาร)" },
    en: { eyebrow: "Report · Cost · CMMS-TOPPAN", title: "Maintenance Cost Report", desc: "Parts & labour cost, monthly totals and cost line items (managers only)" },
  },
  cost: {
    th: { eyebrow: "Cost · CMMS-TOPPAN", title: "ศูนย์วิเคราะห์ต้นทุน", desc: "ค่าแรง + อะไหล่ + จ้างภายนอก คำนวณจากใบสั่งซ่อมจริง — ระบุจุดที่ค่าใช้จ่ายสูง และความครบถ้วนของข้อมูล (ไม่แสดงหน้าจอให้ช่าง)" },
    en: { eyebrow: "Cost · CMMS-TOPPAN", title: "Cost Analysis Center", desc: "Labour + parts + outsourced cost from real work orders — pinpoint what costs the most and data completeness (management only)" },
  },
  budget: {
    th: { eyebrow: "Budget · CMMS-TOPPAN", title: "จัดการงบประมาณ", desc: "ตั้งงบประมาณรายเดือนรายแผนก อนุมัติ ปรับ และติดตามการใช้จ่ายจริงเทียบกับงบ (ผู้จัดการ/ผู้ดูแลระบบ)" },
    en: { eyebrow: "Budget · CMMS-TOPPAN", title: "Budget Management", desc: "Set monthly budgets per department, approve, adjust and track actual spend vs budget (manager/admin only)" },
  },
  rca: {
    th: { eyebrow: "Failure analysis · RCA · CMMS-TOPPAN", title: "วิเคราะห์ความเสียหาย & Root Cause", desc: "บันทึกเหตุการณ์ความเสียหาย พิสูจน์หาสาเหตุรากด้วย 5-Why กำหนด action แก้ไข/ป้องกัน ว่าติดตามผลและเฝ้าระวังการเสียซ้ำ (ผู้จัดการ/หัวหน้าช่าง/แอดมิน)" },
    en: { eyebrow: "Failure analysis · RCA · CMMS-TOPPAN", title: "Failure Analysis & Root Cause", desc: "Log failure events, investigate root causes with 5-Why, define corrective/preventive actions, track effectiveness and watch for repeat failures (management/foreman/admin)" },
  },
  "rca/events": {
    th: { eyebrow: "Failure events · CMMS-TOPPAN", title: "เหตุการณ์ความเสียหาย", desc: "รายการเหตุการณ์ทั้งหมด พร้อมตัวกรองและบัญชี RCA ที่ยังต้องทำ (Repeat Failure Suspected เกิดจากข้อมูล ไม่ใช่ข้อสรุปสาเหตุ)" },
    en: { eyebrow: "Failure events · CMMS-TOPPAN", title: "Failure Events", desc: "All failure events with filters and pending RCA tracking (Repeat Failure Suspected is data-driven, not a causal conclusion)" },
  },
  "rca/taxonomy": {
    th: { eyebrow: "Taxonomy · CMMS-TOPPAN", title: "จัดการ Taxonomies ความเสียหาย", desc: "บริหารรายการประเภทรหัสของความเสียหาย: failure type / failure mode / failure cause / root cause category" },
    en: { eyebrow: "Taxonomy · CMMS-TOPPAN", title: "Failure Taxonomy Admin", desc: "Manage failure taxonomy codes: failure type / failure mode / failure cause / root cause category" },
  },
  "reports/downtime": {
    th: { eyebrow: "Report · Downtime · CMMS-TOPPAN", title: "รายงาน Downtime", desc: "เวลาหยุดเครื่อง จำนวนเหตุการณ์ และDowntime รวมรายเครื่องจักร/แผนก เพื่อจัดลำดับการลงทุน" },
    en: { eyebrow: "Report · Downtime · CMMS-TOPPAN", title: "Downtime Report", desc: "Machine stop hours, event counts and total downtime by machine/department to prioritize investments" },
  },
  "reports/technicians": {
    th: { eyebrow: "Report · Technicians · CMMS-TOPPAN", title: "รายงานผลงานช่าง (Operational Performance)", desc: "จำนวนงานที่ช่างทำ งานภายใน SLA เวลาที่ใช้ งานล่าช้า และความเร็วเฉลี่ยต่องาน" },
    en: { eyebrow: "Report · Technicians · CMMS-TOPPAN", title: "Technician Performance", desc: "Jobs completed per technician, in-SLA rate, hours spent, overdue jobs and avg. speed" },
  },
  "reports/sla": {
    th: { eyebrow: "Report · SLA · CMMS-TOPPAN", title: "รายงานการปฏิบัติตาม SLA", desc: "อัตรางานที่ปิดภายใน SLA จำแนกตามแผนก/ระดับความเร่งด่วน ย้อนหลังหลายเดือน" },
    en: { eyebrow: "Report · SLA · CMMS-TOPPAN", title: "SLA Compliance Report", desc: "SLA closure rate by department/priority over recent months" },
  },
  "audit-log": {
    th: { eyebrow: "Security · Audit log · CMMS-TOPPAN", title: "บันทึกการตรวจสอบ", desc: "ประวัติการใช้งานระบบทั้งหมด ตามเวลา ผู้ใช้งาน การกระทำ และค่าก่อน/หลังการแก้ไข" },
    en: { eyebrow: "Security · Audit log · CMMS-TOPPAN", title: "Audit Log", desc: "Full system activity trail by time, user, action, and before/after values" },
  },
  "reports/mttr-mtbf": {
    th: { eyebrow: "Report · MTTR/MTBF · CMMS-TOPPAN", title: "รายงาน MTTR & MTBF", desc: "แนวโน้มระยะเวลาซ่อมเฉลี่ยและระยะเวลาเฉลี่ยก่อนชำรุด รายเดือน ตามเครื่องจักร และการพยากรณ์" },
    en: { eyebrow: "Report · MTTR/MTBF · CMMS-TOPPAN", title: "MTTR & MTBF Report", desc: "MTTR/MTBF trends for each month, per machine, with reliability forecast" },
  },
  "reports/scheduled": {
    th: { eyebrow: "Report · Scheduled · CMMS-TOPPAN", title: "รายงานอัตโนมัติ (กำหนดเวลา)", desc: "ตั้งค่ารายงานส่งอัตโนมัติตามรอบเวลา ผ่าน Telegram / LINE / Email — จัดการได้จากหน้าเดียว" },
    en: { eyebrow: "Report · Scheduled · CMMS-TOPPAN", title: "Scheduled Reports", desc: "Automate report delivery on a schedule via Telegram / LINE / Email — manage from one page" },
  },
  scan: {
    th: { eyebrow: "Machine scan · CMMS-TOPPAN", title: "สแกนเครื่องจักร (QR Scan)", desc: "สแกน QR ที่เครื่องจักร แล้วเลือก: แจ้งซ่อมด่วน หรือ ทำเช็คชีท PM" },
    en: { eyebrow: "Machine scan · CMMS-TOPPAN", title: "Scan Machine (QR)", desc: "Scan the machine QR then choose: report breakdown or run PM checksheet" },
  },
  "repair-request": {
    th: { eyebrow: "Maintenance job request · F-EN-03", title: "แจ้งซ่อมด่วน", desc: "แจ้งปัญหาการซ่อมบำรุงจาก LINE — ระบบจะแจ้งให้ช่างทราบทันที" },
    en: { eyebrow: "Maintenance job request · F-EN-03", title: "Quick Repair Request", desc: "Report a maintenance issue from LINE — technicians are notified instantly" },
  },
  "pm_am/checksheet": {
    th: { eyebrow: "PM Checksheet · CMMS-TOPPAN", title: "ทำรายการ PM (Checksheet)", desc: "เลือกแผน PM แล้วบันทึกผลการตรวจสอบรายการ" },
    en: { eyebrow: "PM Checksheet · CMMS-TOPPAN", title: "Run PM (Checksheet)", desc: "Pick a PM plan and record the inspection results" },
  },
  "forms/designer": {
    th: { eyebrow: "Form designer · CMMS-TOPPAN", title: "ออกแบบแบบฟอร์มดิจิทัล", desc: "ลาก-วางสร้างแบบฟอร์ม F-EN ผูกข้อมูลจริงจากฐานข้อมูล แล้วพิมพ์เป็น PDF" },
    en: { eyebrow: "Form designer · CMMS-TOPPAN", title: "Digital Form Designer", desc: "Drag and drop F-EN forms, bind live database data, and print to PDF" },
  },
  "forms/run": {
    th: { eyebrow: "Form fill · CMMS-TOPPAN", title: "กรอกแบบฟอร์ม", desc: "กรอกข้อมูลแบบฟอร์มดิจิทัล — ฟิลด์ที่ผูกฐานข้อมูลเลือกค่าจริง แล้วพิมพ์เป็น PDF" },
    en: { eyebrow: "Form fill · CMMS-TOPPAN", title: "Fill Form", desc: "Complete the digital form — database-bound fields load live options, then print to PDF" },
  },
  contractors: {
    th: { eyebrow: "Contractor management · CMMS-TOPPAN", title: "ผู้รับเหมา & งานภายนอก", desc: "ทะเบียนผู้รับเหมา คุณสมบัติ เอกสาร ความปลอดภัย งานภายนอก และผลการปฏิบัติงาน — ข้อมูลจริง ระบบเดียว ตรวจย้อนได้" },
    en: { eyebrow: "Contractor management · CMMS-TOPPAN", title: "Contractors & External Work", desc: "Contractor registry, qualification, documents, safety, external work and performance — one source of truth, auditable" },
  },
  "contractors/create": {
    th: { eyebrow: "New contractor · CMMS-TOPPAN", title: "สร้างผู้รับเหมาใหม่", desc: "ลงทะเบียนบริษัทผู้รับเหมาใหม่ พร้อมข้อมูลทะเบียน ผู้ติดต่อ และหมวดงานบริการ" },
    en: { eyebrow: "New contractor · CMMS-TOPPAN", title: "Register Contractor", desc: "Register a new contractor company with registration details, contacts and service categories" },
  },
  "contractors/[id]": {
    th: { eyebrow: "Contractor profile · CMMS-TOPPAN", title: "โปรไฟล์ผู้รับเหมา", desc: "คุณสมบัติ เอกสาร พนักงาน สัญญา ประวัติการทำงาน ใบอนุญาต และผลการปฏิบัติงาน" },
    en: { eyebrow: "Contractor profile · CMMS-TOPPAN", title: "Contractor Profile", desc: "Qualification, documents, workers, contracts, work history, permits and performance" },
  },
  "documents": {
    th: { eyebrow: "Controlled documents · CMMS-TOPPAN", title: "เอกสารควบคุม", desc: "ทะเบียนเอกสารมาตรฐาน ประวัติการแก้ไข ฉบับที่มีผลบังคับใช้ การรับทราบ และการอบรม — ค้นหาฉบับที่ใช้งานได้เสมอในหน้างาน" },
    en: { eyebrow: "Controlled documents · CMMS-TOPPAN", title: "Controlled Documents", desc: "Standard document registry, revision history, effective release, acknowledgement and training — always find the version that is valid on the floor" },
  },
  "documents/create": {
    th: { eyebrow: "New controlled document · CMMS-TOPPAN", title: "สร้างเอกสารควบคุม", desc: "ลงทะเบียนเอกสารใหม่ กำหนดเจ้าของ ระดับการเข้าถึง รอบการทบทวน และการรับทราบ" },
    en: { eyebrow: "New controlled document · CMMS-TOPPAN", title: "Register Controlled Document", desc: "Register a new standard document with owner, confidentiality, review cycle and acknowledgement policy" },
  },
  "documents/[id]": {
    th: { eyebrow: "Controlled document · CMMS-TOPPAN", title: "รายละเอียดเอกสาร", desc: "ประวัติ revision แบบ immutable ขั้นตอนอนุมัติ ผลกระทบ การรับทราบ และจุดระบุ QR สำหรับงานกระดาษ" },
    en: { eyebrow: "Controlled document · CMMS-TOPPAN", title: "Document Detail", desc: "Immutable revision history, approval steps, impacts, acknowledgements and the CMMS-D QR tag for paper copies" },
  },
  "engineering-changes": {
    th: { eyebrow: "Engineering change · CMMS-TOPPAN", title: "Engineering Change Request", desc: "ติดตามการเปลี่ยนแปลงทางวิศวกรรม ตั้งแต่คำขอ ผลกระทบ การอนุมัติ การดำเนินงาน การตรวจสอบผล และการปิดงาน" },
    en: { eyebrow: "Engineering change · CMMS-TOPPAN", title: "Engineering Change Request", desc: "Track engineering changes from request through impact assessment, approval, implementation, verification and closure" },
  },
  "engineering-changes/create": {
    th: { eyebrow: "New ECR · CMMS-TOPPAN", title: "เปิด Engineering Change ใหม่", desc: "บันทึกคำขอการเปลี่ยนแปลง ประเภท ระดับความสำคัญ เหตุผล และกำหนดเสร็จ เพื่อเข้าสู่กระบวนการอนุมัติ" },
    en: { eyebrow: "New ECR · CMMS-TOPPAN", title: "Open Engineering Change", desc: "Record the change request, type, priority, reason and required-by date to enter the approval workflow" },
  },
  "engineering-changes/[id]": {
    th: { eyebrow: "Engineering change · CMMS-TOPPAN", title: "รายละเอียด ECR", desc: "สถานะแบบทางเดียว ผลกระทบ ความเชื่อมโยงไปยังเอกสาร/อะไหล่ ขั้นตอนอนุมัติ และผลตรวจสอบก่อนปิดงาน" },
    en: { eyebrow: "Engineering change · CMMS-TOPPAN", title: "ECR Detail", desc: "One-way status, impact items, traceability links to documents and parts, approval steps and verification before closure" },
  },
  "contractors/work": {
    th: { eyebrow: "External work board · CMMS-TOPPAN", title: "งานภายนอก (External Work)", desc: "การมอบหมายงานภายนอก การขอใบอนุญาต (PTW) ตรวจรับงาน และความเสี่ยงด้านความปลอดภัย" },
    en: { eyebrow: "External work board · CMMS-TOPPAN", title: "External Work Board", desc: "External work assignments, permit-to-work (PTW), acceptance inspection and safety risks" },
  },
  // ── PHASE 38: Knowledge Center ──
  "knowledge": {
    th: { eyebrow: "Knowledge center · CMMS-TOPPAN", title: "ศูนย์ความรู้", desc: "บทความอาการ–วิธีแก้ปัญหาจากเครื่องจริงในระบบ เชื่อมกับเครื่อง อะไหล่ ใบงาน และเอกสารควบคุม — ค้นแล้วได้ฉบับที่เผยแพร่แล้วเสมอ" },
    en: { eyebrow: "Knowledge center · CMMS-TOPPAN", title: "Knowledge Center", desc: "Symptom-to-remedy articles captured from real machines, linked to assets, parts, work orders and controlled documents — search always returns the published version" },
  },
  "knowledge/search": {
    th: { eyebrow: "Knowledge search · CMMS-TOPPAN", title: "ค้นหาความรู้", desc: "พิมพ์อาการเบื้องต้นหรือข้อมูลเครื่อง ระบบจะค้นบทความความรู้และเอกสารควบคุมที่เกี่ยวข้อง และบันทึกคำค้นที่ยังไม่มีคำตอบเป็นช่องว่างความรู้" },
    en: { eyebrow: "Knowledge search · CMMS-TOPPAN", title: "Knowledge Search", desc: "Type a symptom or asset hint — search knowledge articles together with controlled documents and record unanswered queries as knowledge gaps" },
  },
  "knowledge/articles": {
    th: { eyebrow: "Knowledge articles · CMMS-TOPPAN", title: "บทความความรู้", desc: "ทะเบียนบทความทั้งหมด ตั้งแต่ร่าง รอทบทวน อนุมัติ ไปจนถึงเผยแพร่และถูกแทนที่ — ฉบับที่เผยแพร่แล้วแก้ไขไม่ได้" },
    en: { eyebrow: "Knowledge articles · CMMS-TOPPAN", title: "Knowledge Articles", desc: "Full article registry from draft through review, approval, publication and supersession — published versions are immutable" },
  },
  "knowledge/articles/create": {
    th: { eyebrow: "New knowledge article · CMMS-TOPPAN", title: "เขียนบทความใหม่", desc: "บันทึกอาการ การวินิจฉัย สาเหตุ วิธีแก้ ข้อควรระวัง และเชื่อมโยงกับเครื่องจักรหรือเอกสารควบคุม" },
    en: { eyebrow: "New knowledge article · CMMS-TOPPAN", title: "Write a Knowledge Article", desc: "Capture symptoms, diagnosis, root cause, remedy, safety notes and traceability links to assets or controlled documents" },
  },
  "knowledge/articles/[id]": {
    th: { eyebrow: "Knowledge article · CMMS-TOPPAN", title: "รายละเอียดบทความความรู้", desc: "เนื้อหาตามหัวข้อ ความเชื่อมโยงไปยังเครื่อง/อะไหล่/เอกสาร ประวัติฉบับ ผลตอบรับการใช้งาน และวงจรอนุมัติแบบทางเดียว" },
    en: { eyebrow: "Knowledge article · CMMS-TOPPAN", title: "Knowledge Article Detail", desc: "Sectioned content, traceability links to assets/parts/documents, version history, real usage feedback and the one-way approval workflow" },
  },
  "knowledge/gaps": {
    th: { eyebrow: "Knowledge gaps · CMMS-TOPPAN", title: "ช่องว่างความรู้", desc: "รายการคำค้นที่ยังไม่มีคำตอบ พร้อมจำนวนครั้งที่พบและหลักฐานจริง — ตัดสินใจว่าจะเขียนความรู้หรือปิดเป็นไม่ต้องทำ" },
    en: { eyebrow: "Knowledge gaps · CMMS-TOPPAN", title: "Knowledge Gaps", desc: "Queries with no answer yet, their real occurrence counts and evidence — decide whether to write knowledge or close as not needed" },
  },
  "knowledge/gaps/[id]": {
    th: { eyebrow: "Knowledge gap · CMMS-TOPPAN", title: "รายละเอียดช่องว่างความรู้", desc: "หลักฐานจากบรรทัดค้นหาจริง ประวัติการดำเนินการ และการเชื่อมไปยังบทความที่ปิดช่องว่างนี้" },
    en: { eyebrow: "Knowledge gap · CMMS-TOPPAN", title: "Knowledge Gap Detail", desc: "Evidence from real search log rows, action history and the article that closed the gap" },
  },
  "knowledge/reviews": {
    th: { eyebrow: "Knowledge reviews · CMMS-TOPPAN", title: "งานทบทวนความรู้", desc: "รอบการทบทวนตามเวลาและตามเหตุการณ์ ผลการทบทวนกำหนดวันทบทวนถัดไปและอาจส่งบทความกลับไปแก้ไข" },
    en: { eyebrow: "Knowledge reviews · CMMS-TOPPAN", title: "Knowledge Reviews", desc: "Scheduled and event-driven review rounds — outcomes set the next review date and may send an article back for revision" },
  },
  "knowledge/taxonomy": {
    th: { eyebrow: "Knowledge taxonomy · CMMS-TOPPAN", title: "หมวดหมู่ & แท็กความรู้", desc: "โครงสร้างหมวดหมู่และคำแท็กที่ใช้จัดกลุ่มบทความ เพื่อให้ค้นหาและทบทวนเป็นระบบ" },
    en: { eyebrow: "Knowledge taxonomy · CMMS-TOPPAN", title: "Categories & Tags", desc: "Category structure and tags used to group articles so search and review stay systematic" },
  },
  "knowledge/usage": {
    th: { eyebrow: "Knowledge usage · CMMS-TOPPAN", title: "สถิติการใช้งานความรู้", desc: "เหตุการณ์การใช้งานและผลตอบรับจากผู้ใช้จริง พร้อมการค้นหาที่ไม่เจอคำตอบ เพื่อหาบทความที่ไม่มีคนใช้หรือยังไม่ช่วยเหลือใคร" },
    en: { eyebrow: "Knowledge usage · CMMS-TOPPAN", title: "Knowledge Usage Analytics", desc: "Real usage events and user feedback plus unanswered searches — find articles nobody uses or that still do not help" },
  },
  // ── Phase 37: Reliability Engineering ──
  reliability: {
    th: { eyebrow: "Reliability engineering · CMMS-TOPPAN", title: "วิศวกรรมความเสียหายเชิงวิเคราะห์", desc: "MTBF · MTTR · ความพร้อม · รูปแบบการเสีย คำนวณทั้งหมดโดย Reliability Engine ฝั่งเซิร์ฟเวอร์ ค่าที่ไม่ผ่านเกณฑ์ข้อมูลจะแสดงเป็นช่องว่าง ไม่ใช่ 0" },
    en: { eyebrow: "Reliability engineering · CMMS-TOPPAN", title: "Reliability Engineering", desc: "MTBF, MTTR, availability and failure modes — every number computed by the server-side Reliability Engine; values that fail the minimum-data threshold stay blank, never zero" },
  },
  "reliability/assets": {
    th: { eyebrow: "Asset reliability · CMMS-TOPPAN", title: "ความเสียหายรายเครื่อง", desc: "จัดอันดับเครื่องจักรจาก downtime · จำนวนเหตุ · MTBF · MTTR · ความพร้อม ตามขอบเขตและช่วงเวลาที่เลือก" },
    en: { eyebrow: "Asset reliability · CMMS-TOPPAN", title: "Asset Reliability", desc: "Rank assets by downtime, failures, MTBF, MTTR and availability within the selected scope and period" },
  },
  "reliability/failure-modes": {
    th: { eyebrow: "Failure modes · CMMS-TOPPAN", title: "รูปแบบการเสีย & Pareto", desc: "สัดส่วนของแต่ละ failure mode พร้อมการจัดกลุ่ม ABC จาก downtime และจำนวนเหตุ — สะสมเป็นร้อยละโดยเอนจิน" },
    en: { eyebrow: "Failure modes · CMMS-TOPPAN", title: "Failure Modes & Pareto", desc: "Share per failure mode with ABC classification by downtime and count — cumulative percentages come from the engine" },
  },
  "reliability/trend": {
    th: { eyebrow: "Reliability trend · CMMS-TOPPAN", title: "แนวโน้มความเสียหาย", desc: "MTBF · MTTR · ความพร้อม · จำนวนเหตุ แยกตามช่วงเวลา เห็นช่องว่างได้ตรงที่เอนจินคำนวณไม่ได้" },
    en: { eyebrow: "Reliability trend · CMMS-TOPPAN", title: "Reliability Trend", desc: "MTBF, MTTR, availability and failures per bucket — gaps appear exactly where the engine could not compute a value" },
  },
  "reliability/weibull": {
    th: { eyebrow: "Weibull analysis · CMMS-TOPPAN", title: "การวิเคราะห์ Weibull", desc: "พารามิเตอร์รูป Weibull (β · η) เมื่อมีเหตุเสียเพียงพอเท่านั้น พร้อมเส้นโค้งความน่าเชื่อถือและข้อจำกัดของแบบจำลอง" },
    en: { eyebrow: "Weibull analysis · CMMS-TOPPAN", title: "Weibull Analysis", desc: "Weibull shape and scale parameters only when the failure count is sufficient, with reliability curves and model limitations" },
  },
  "reliability/bad-actors": {
    th: { eyebrow: "Bad actors · CMMS-TOPPAN", title: "เครื่องที่มีปัญหาเป็นระบบ", desc: "คะแนนจากเกณฑ์ที่ผู้ดูแลกำหนด พร้อมหลักฐานและเงื่อนไขขั้นต่ำที่แต่ละเกณฑ์ต้องผ่าน" },
    en: { eyebrow: "Bad actors · CMMS-TOPPAN", title: "Bad Actors", desc: "Scores from administrator-defined criteria, with the evidence and minimum sample each criterion had to satisfy" },
  },
  "reliability/pm-effectiveness": {
    th: { eyebrow: "PM Effectiveness · CMMS-TOPPAN", title: "ประสิทธิผลของแผน PM", desc: "เปรียบเทียบอัตราการเสียในหน้าต่างก่อน–หลังการซ่อมบำรุง เป็นการสังเกตเชิงสถิติ ไม่ใช่ข้อสรุปเชิงเหตุผล" },
    en: { eyebrow: "PM Effectiveness · CMMS-TOPPAN", title: "PM Effectiveness", desc: "Compare failure rates in the pre- and post-maintenance windows — an observed comparison, not a causal claim" },
  },
  "reliability/growth": {
    th: { eyebrow: "Reliability growth · CMMS-TOPPAN", title: "การเติบโตของความเสียหาย", desc: "ผลสังเกตก่อน–หลัง Engineering Change โดยไม่สรุปว่าเป็นเพราะของการเปลี่ยนแปลง" },
    en: { eyebrow: "Reliability growth · CMMS-TOPPAN", title: "Reliability Growth", desc: "Observed results before and after an engineering change, without claiming the change caused them" },
  },
  "reliability/studies": {
    th: { eyebrow: "Engineering studies · CMMS-TOPPAN", title: "งานวิเคราะห์เชิงวิศวกรรม", desc: "บันทึกวิธีการ · สมมติฐาน · หลักฐาน และผลสรุป พร้อมส่งต่อเป็นการดำเนินการได้" },
    en: { eyebrow: "Engineering studies · CMMS-TOPPAN", title: "Engineering Studies", desc: "Record method, assumptions, evidence and conclusions, then carry them forward as actions" },
  },
  "reliability/data-quality": {
    th: { eyebrow: "Data quality · CMMS-TOPPAN", title: "คุณภาพข้อมูลความเสียหาย", desc: "ตรวจสอบข้อมูลต้นทางที่ทำให้ KPI คำนวณไม่ได้ พร้อมระดับความรุนแรงและผลกระทบต่อตัวชี้วัด" },
    en: { eyebrow: "Data quality · CMMS-TOPPAN", title: "Reliability Data Quality", desc: "Source-data checks that block KPI computation, with severity and the affected indicators" },
  },
  "reliability/config": {
    th: { eyebrow: "KPI Definitions · CMMS-TOPPAN", title: "นิยาม & การตั้งค่า KPI", desc: "สูตร · หน่วย · แหล่งข้อมูล และข้อจำกัดของแต่ละ KPI พร้อมนโยบายเกณฑ์ขั้นต่ำของเอนจิน" },
    en: { eyebrow: "KPI Definitions · CMMS-TOPPAN", title: "KPI Definitions & Settings", desc: "Formula, unit, data sources and limitations of each KPI, plus the engine's minimum-data thresholds" },
  },
  "andon-board": {
    th: { eyebrow: "CMMS-TOPPAN", title: "Andon Board", desc: "" },
    en: { eyebrow: "CMMS-TOPPAN", title: "Andon Board", desc: "" },
  },
  "approval": {
    th: { eyebrow: "CMMS-TOPPAN", title: "Approval", desc: "" },
    en: { eyebrow: "CMMS-TOPPAN", title: "Approval", desc: "" },
  },
  "approval/center": {
    th: { eyebrow: "CMMS-TOPPAN", title: "Center", desc: "" },
    en: { eyebrow: "CMMS-TOPPAN", title: "Center", desc: "" },
  },
  "asset_registry/bom_tree": {
    th: { eyebrow: "CMMS-TOPPAN", title: "Bom_Tree", desc: "" },
    en: { eyebrow: "CMMS-TOPPAN", title: "Bom_Tree", desc: "" },
  },
  "asset_registry/create": {
    th: { eyebrow: "CMMS-TOPPAN", title: "Create", desc: "" },
    en: { eyebrow: "CMMS-TOPPAN", title: "Create", desc: "" },
  },
  "asset_registry/criticality": {
    th: { eyebrow: "CMMS-TOPPAN", title: "Criticality", desc: "" },
    en: { eyebrow: "CMMS-TOPPAN", title: "Criticality", desc: "" },
  },
  "asset_registry/edit": {
    th: { eyebrow: "CMMS-TOPPAN", title: "Edit", desc: "" },
    en: { eyebrow: "CMMS-TOPPAN", title: "Edit", desc: "" },
  },
  "assets": {
    th: { eyebrow: "CMMS-TOPPAN", title: "Assets", desc: "" },
    en: { eyebrow: "CMMS-TOPPAN", title: "Assets", desc: "" },
  },
  "assets/create": {
    th: { eyebrow: "CMMS-TOPPAN", title: "Create", desc: "" },
    en: { eyebrow: "CMMS-TOPPAN", title: "Create", desc: "" },
  },
  "calibration/calendar": {
    th: { eyebrow: "CMMS-TOPPAN", title: "Calendar", desc: "" },
    en: { eyebrow: "CMMS-TOPPAN", title: "Calendar", desc: "" },
  },
  "calibration/create": {
    th: { eyebrow: "CMMS-TOPPAN", title: "Create", desc: "" },
    en: { eyebrow: "CMMS-TOPPAN", title: "Create", desc: "" },
  },
  "calibration/edit": {
    th: { eyebrow: "CMMS-TOPPAN", title: "Edit", desc: "" },
    en: { eyebrow: "CMMS-TOPPAN", title: "Edit", desc: "" },
  },
  "calibration/po": {
    th: { eyebrow: "CMMS-TOPPAN", title: "Po", desc: "" },
    en: { eyebrow: "CMMS-TOPPAN", title: "Po", desc: "" },
  },
  "calibration/tracking": {
    th: { eyebrow: "CMMS-TOPPAN", title: "Tracking", desc: "" },
    en: { eyebrow: "CMMS-TOPPAN", title: "Tracking", desc: "" },
  },
  "change-password": {
    th: { eyebrow: "CMMS-TOPPAN", title: "Change Password", desc: "" },
    en: { eyebrow: "CMMS-TOPPAN", title: "Change Password", desc: "" },
  },
  "contractors/permits": {
    th: { eyebrow: "CMMS-TOPPAN", title: "Permits", desc: "" },
    en: { eyebrow: "CMMS-TOPPAN", title: "Permits", desc: "" },
  },
  "documents/edit": {
    th: { eyebrow: "CMMS-TOPPAN", title: "Edit", desc: "" },
    en: { eyebrow: "CMMS-TOPPAN", title: "Edit", desc: "" },
  },
  "documents/engineering-changes": {
    th: { eyebrow: "CMMS-TOPPAN", title: "Engineering Changes", desc: "" },
    en: { eyebrow: "CMMS-TOPPAN", title: "Engineering Changes", desc: "" },
  },
  "documents/forms": {
    th: { eyebrow: "CMMS-TOPPAN", title: "Forms", desc: "" },
    en: { eyebrow: "CMMS-TOPPAN", title: "Forms", desc: "" },
  },
  "documents/manuals": {
    th: { eyebrow: "CMMS-TOPPAN", title: "Manuals", desc: "" },
    en: { eyebrow: "CMMS-TOPPAN", title: "Manuals", desc: "" },
  },
  "documents/review": {
    th: { eyebrow: "CMMS-TOPPAN", title: "Review", desc: "" },
    en: { eyebrow: "CMMS-TOPPAN", title: "Review", desc: "" },
  },
  "documents/shutdown": {
    th: { eyebrow: "CMMS-TOPPAN", title: "Shutdown", desc: "" },
    en: { eyebrow: "CMMS-TOPPAN", title: "Shutdown", desc: "" },
  },
  "editor": {
    th: { eyebrow: "CMMS-TOPPAN", title: "Editor", desc: "" },
    en: { eyebrow: "CMMS-TOPPAN", title: "Editor", desc: "" },
  },
  "editor/builder": {
    th: { eyebrow: "CMMS-TOPPAN", title: "Builder", desc: "" },
    en: { eyebrow: "CMMS-TOPPAN", title: "Builder", desc: "" },
  },
  "engineering-changes/edit": {
    th: { eyebrow: "CMMS-TOPPAN", title: "Edit", desc: "" },
    en: { eyebrow: "CMMS-TOPPAN", title: "Edit", desc: "" },
  },
  "engineering-changes/requests": {
    th: { eyebrow: "CMMS-TOPPAN", title: "Requests", desc: "" },
    en: { eyebrow: "CMMS-TOPPAN", title: "Requests", desc: "" },
  },
  "equipment_borrowing": {
    th: { eyebrow: "CMMS-TOPPAN", title: "Equipment_Borrowing", desc: "" },
    en: { eyebrow: "CMMS-TOPPAN", title: "Equipment_Borrowing", desc: "" },
  },
  "equipment_borrowing/create": {
    th: { eyebrow: "CMMS-TOPPAN", title: "Create", desc: "" },
    en: { eyebrow: "CMMS-TOPPAN", title: "Create", desc: "" },
  },
  "equipment_borrowing/edit": {
    th: { eyebrow: "CMMS-TOPPAN", title: "Edit", desc: "" },
    en: { eyebrow: "CMMS-TOPPAN", title: "Edit", desc: "" },
  },
  "feedback": {
    th: { eyebrow: "CMMS-TOPPAN", title: "Feedback", desc: "" },
    en: { eyebrow: "CMMS-TOPPAN", title: "Feedback", desc: "" },
  },
  "field": {
    th: { eyebrow: "CMMS-TOPPAN", title: "Field", desc: "" },
    en: { eyebrow: "CMMS-TOPPAN", title: "Field", desc: "" },
  },
  "field/work/[id]": {
    th: { eyebrow: "CMMS-TOPPAN", title: "[Id]", desc: "" },
    en: { eyebrow: "CMMS-TOPPAN", title: "[Id]", desc: "" },
  },
  "forms": {
    th: { eyebrow: "CMMS-TOPPAN", title: "Forms", desc: "" },
    en: { eyebrow: "CMMS-TOPPAN", title: "Forms", desc: "" },
  },
  "home": {
    th: { eyebrow: "CMMS-TOPPAN", title: "Home", desc: "" },
    en: { eyebrow: "CMMS-TOPPAN", title: "Home", desc: "" },
  },
  "inspections/run": {
    th: { eyebrow: "CMMS-TOPPAN", title: "Run", desc: "" },
    en: { eyebrow: "CMMS-TOPPAN", title: "Run", desc: "" },
  },
  "inspections/templates": {
    th: { eyebrow: "CMMS-TOPPAN", title: "Templates", desc: "" },
    en: { eyebrow: "CMMS-TOPPAN", title: "Templates", desc: "" },
  },
  "iot/monitor": {
    th: { eyebrow: "CMMS-TOPPAN", title: "Monitor", desc: "" },
    en: { eyebrow: "CMMS-TOPPAN", title: "Monitor", desc: "" },
  },
  "iot/condition": {
    th: { eyebrow: "IOT Condition · CMMS-TOPPAN", title: "สภาพเครื่องจักร (IoT)", desc: "" },
    en: { eyebrow: "IOT Condition · CMMS-TOPPAN", title: "IoT Condition", desc: "" },
  },
  "knowledge/articles/edit": {
    th: { eyebrow: "CMMS-TOPPAN", title: "Edit", desc: "" },
    en: { eyebrow: "CMMS-TOPPAN", title: "Edit", desc: "" },
  },
  "login": {
    th: { eyebrow: "CMMS-TOPPAN", title: "Login", desc: "" },
    en: { eyebrow: "CMMS-TOPPAN", title: "Login", desc: "" },
  },
  "manuals": {
    th: { eyebrow: "CMMS-TOPPAN", title: "Manuals", desc: "" },
    en: { eyebrow: "CMMS-TOPPAN", title: "Manuals", desc: "" },
  },
  "manuals/create": {
    th: { eyebrow: "CMMS-TOPPAN", title: "Create", desc: "" },
    en: { eyebrow: "CMMS-TOPPAN", title: "Create", desc: "" },
  },
  "manuals/edit": {
    th: { eyebrow: "CMMS-TOPPAN", title: "Edit", desc: "" },
    en: { eyebrow: "CMMS-TOPPAN", title: "Edit", desc: "" },
  },
  "mtbf_mttr/create": {
    th: { eyebrow: "CMMS-TOPPAN", title: "Create", desc: "" },
    en: { eyebrow: "CMMS-TOPPAN", title: "Create", desc: "" },
  },
  "mtbf_mttr/edit": {
    th: { eyebrow: "CMMS-TOPPAN", title: "Edit", desc: "" },
    en: { eyebrow: "CMMS-TOPPAN", title: "Edit", desc: "" },
  },
  "mtbf_mttr/production_hours/create": {
    th: { eyebrow: "CMMS-TOPPAN", title: "Create", desc: "" },
    en: { eyebrow: "CMMS-TOPPAN", title: "Create", desc: "" },
  },
  "mtbf_mttr/production_hours/edit": {
    th: { eyebrow: "CMMS-TOPPAN", title: "Edit", desc: "" },
    en: { eyebrow: "CMMS-TOPPAN", title: "Edit", desc: "" },
  },
  "notifications": {
    th: { eyebrow: "CMMS-TOPPAN", title: "Notifications", desc: "" },
    en: { eyebrow: "CMMS-TOPPAN", title: "Notifications", desc: "" },
  },
  "notifications/history": {
    th: { eyebrow: "CMMS-TOPPAN", title: "History", desc: "" },
    en: { eyebrow: "CMMS-TOPPAN", title: "History", desc: "" },
  },
  "page.tsx": {
    th: { eyebrow: "CMMS-TOPPAN", title: "Page.Tsx", desc: "" },
    en: { eyebrow: "CMMS-TOPPAN", title: "Page.Tsx", desc: "" },
  },
  "pages": {
    th: { eyebrow: "CMMS-TOPPAN", title: "Pages", desc: "" },
    en: { eyebrow: "CMMS-TOPPAN", title: "Pages", desc: "" },
  },
  "pages/[slug]": {
    th: { eyebrow: "CMMS-TOPPAN", title: "[Slug]", desc: "" },
    en: { eyebrow: "CMMS-TOPPAN", title: "[Slug]", desc: "" },
  },
  "pm_am/batch_schedule": {
    th: { eyebrow: "CMMS-TOPPAN", title: "Batch_Schedule", desc: "" },
    en: { eyebrow: "CMMS-TOPPAN", title: "Batch_Schedule", desc: "" },
  },
  "pm_am/create": {
    th: { eyebrow: "CMMS-TOPPAN", title: "Create", desc: "" },
    en: { eyebrow: "CMMS-TOPPAN", title: "Create", desc: "" },
  },
  "pm_am/edit": {
    th: { eyebrow: "CMMS-TOPPAN", title: "Edit", desc: "" },
    en: { eyebrow: "CMMS-TOPPAN", title: "Edit", desc: "" },
  },
  "profile": {
    th: { eyebrow: "CMMS-TOPPAN", title: "Profile", desc: "" },
    en: { eyebrow: "CMMS-TOPPAN", title: "Profile", desc: "" },
  },
  "qr-sheet": {
    th: { eyebrow: "CMMS-TOPPAN", title: "Qr Sheet", desc: "" },
    en: { eyebrow: "CMMS-TOPPAN", title: "Qr Sheet", desc: "" },
  },
  "register": {
    th: { eyebrow: "CMMS-TOPPAN", title: "Register", desc: "" },
    en: { eyebrow: "CMMS-TOPPAN", title: "Register", desc: "" },
  },
  "repair/create": {
    th: { eyebrow: "CMMS-TOPPAN", title: "Create", desc: "" },
    en: { eyebrow: "CMMS-TOPPAN", title: "Create", desc: "" },
  },
  "repair/edit": {
    th: { eyebrow: "CMMS-TOPPAN", title: "Edit", desc: "" },
    en: { eyebrow: "CMMS-TOPPAN", title: "Edit", desc: "" },
  },
  "repair/history": {
    th: { eyebrow: "CMMS-TOPPAN", title: "History", desc: "" },
    en: { eyebrow: "CMMS-TOPPAN", title: "History", desc: "" },
  },
  "repair/print": {
    th: { eyebrow: "CMMS-TOPPAN", title: "Print", desc: "" },
    en: { eyebrow: "CMMS-TOPPAN", title: "Print", desc: "" },
  },
  "repair/request": {
    th: { eyebrow: "CMMS-TOPPAN", title: "Request", desc: "" },
    en: { eyebrow: "CMMS-TOPPAN", title: "Request", desc: "" },
  },
  "repair/view": {
    th: { eyebrow: "CMMS-TOPPAN", title: "View", desc: "" },
    en: { eyebrow: "CMMS-TOPPAN", title: "View", desc: "" },
  },
  "reports/export_excel": {
    th: { eyebrow: "CMMS-TOPPAN", title: "Export_Excel", desc: "" },
    en: { eyebrow: "CMMS-TOPPAN", title: "Export_Excel", desc: "" },
  },
  "reports/import_excel": {
    th: { eyebrow: "CMMS-TOPPAN", title: "Import_Excel", desc: "" },
    en: { eyebrow: "CMMS-TOPPAN", title: "Import_Excel", desc: "" },
  },
  "reports/monthly_pdf": {
    th: { eyebrow: "CMMS-TOPPAN", title: "Monthly_Pdf", desc: "" },
    en: { eyebrow: "CMMS-TOPPAN", title: "Monthly_Pdf", desc: "" },
  },
  "roles": {
    th: { eyebrow: "CMMS-TOPPAN", title: "Roles", desc: "" },
    en: { eyebrow: "CMMS-TOPPAN", title: "Roles", desc: "" },
  },
  "roles/create": {
    th: { eyebrow: "CMMS-TOPPAN", title: "Create", desc: "" },
    en: { eyebrow: "CMMS-TOPPAN", title: "Create", desc: "" },
  },
  "roles/edit": {
    th: { eyebrow: "CMMS-TOPPAN", title: "Edit", desc: "" },
    en: { eyebrow: "CMMS-TOPPAN", title: "Edit", desc: "" },
  },
  "safety/work_permit": {
    th: { eyebrow: "CMMS-TOPPAN", title: "Work_Permit", desc: "" },
    en: { eyebrow: "CMMS-TOPPAN", title: "Work_Permit", desc: "" },
  },
  "safety/work_permit/[id]": {
    th: { eyebrow: "CMMS-TOPPAN", title: "[Id]", desc: "" },
    en: { eyebrow: "CMMS-TOPPAN", title: "[Id]", desc: "" },
  },
  "safety/work_permit/create": {
    th: { eyebrow: "CMMS-TOPPAN", title: "Create", desc: "" },
    en: { eyebrow: "CMMS-TOPPAN", title: "Create", desc: "" },
  },
  "settings/design": {
    th: { eyebrow: "CMMS-TOPPAN", title: "Design", desc: "" },
    en: { eyebrow: "CMMS-TOPPAN", title: "Design", desc: "" },
  },
  "settings/health": {
    th: { eyebrow: "CMMS-TOPPAN", title: "Health", desc: "" },
    en: { eyebrow: "CMMS-TOPPAN", title: "Health", desc: "" },
  },
  "settings/menus": {
    th: { eyebrow: "CMMS-TOPPAN", title: "Menus", desc: "" },
    en: { eyebrow: "CMMS-TOPPAN", title: "Menus", desc: "" },
  },
  "settings/notification-prefs": {
    th: { eyebrow: "CMMS-TOPPAN", title: "Notification Prefs", desc: "" },
    en: { eyebrow: "CMMS-TOPPAN", title: "Notification Prefs", desc: "" },
  },
  "settings/notification-rules": {
    th: { eyebrow: "CMMS-TOPPAN", title: "Notification Rules", desc: "" },
    en: { eyebrow: "CMMS-TOPPAN", title: "Notification Rules", desc: "" },
  },
  "settings/notifications": {
    th: { eyebrow: "CMMS-TOPPAN", title: "Notifications", desc: "" },
    en: { eyebrow: "CMMS-TOPPAN", title: "Notifications", desc: "" },
  },
  "settings/push": {
    th: { eyebrow: "CMMS-TOPPAN", title: "Push", desc: "" },
    en: { eyebrow: "CMMS-TOPPAN", title: "Push", desc: "" },
  },
  "settings/pwa": {
    th: { eyebrow: "CMMS-TOPPAN", title: "Pwa", desc: "" },
    en: { eyebrow: "CMMS-TOPPAN", title: "Pwa", desc: "" },
  },
  "settings/repair-options": {
    th: { eyebrow: "CMMS-TOPPAN", title: "Repair Options", desc: "" },
    en: { eyebrow: "CMMS-TOPPAN", title: "Repair Options", desc: "" },
  },
  "settings/services": {
    th: { eyebrow: "CMMS-TOPPAN", title: "Services", desc: "" },
    en: { eyebrow: "CMMS-TOPPAN", title: "Services", desc: "" },
  },
  "spare_parts/balances": {
    th: { eyebrow: "CMMS-TOPPAN", title: "Balances", desc: "" },
    en: { eyebrow: "CMMS-TOPPAN", title: "Balances", desc: "" },
  },
  "spare_parts/create": {
    th: { eyebrow: "CMMS-TOPPAN", title: "Create", desc: "" },
    en: { eyebrow: "CMMS-TOPPAN", title: "Create", desc: "" },
  },
  "spare_parts/edit": {
    th: { eyebrow: "CMMS-TOPPAN", title: "Edit", desc: "" },
    en: { eyebrow: "CMMS-TOPPAN", title: "Edit", desc: "" },
  },
  "spare_parts/optimization": {
    th: { eyebrow: "CMMS-TOPPAN", title: "Optimization", desc: "" },
    en: { eyebrow: "CMMS-TOPPAN", title: "Optimization", desc: "" },
  },
  "spare_parts/overview": {
    th: { eyebrow: "CMMS-TOPPAN", title: "Overview", desc: "" },
    en: { eyebrow: "CMMS-TOPPAN", title: "Overview", desc: "" },
  },
  "spare_parts/returns": {
    th: { eyebrow: "CMMS-TOPPAN", title: "Returns", desc: "" },
    en: { eyebrow: "CMMS-TOPPAN", title: "Returns", desc: "" },
  },
  "spare_parts/sage_sync": {
    th: { eyebrow: "CMMS-TOPPAN", title: "Sage_Sync", desc: "" },
    en: { eyebrow: "CMMS-TOPPAN", title: "Sage_Sync", desc: "" },
  },
  "spare_parts/stock_take": {
    th: { eyebrow: "CMMS-TOPPAN", title: "Stock_Take", desc: "" },
    en: { eyebrow: "CMMS-TOPPAN", title: "Stock_Take", desc: "" },
  },
  "suppliers": {
    th: { eyebrow: "CMMS-TOPPAN", title: "Suppliers", desc: "" },
    en: { eyebrow: "CMMS-TOPPAN", title: "Suppliers", desc: "" },
  },
  "suppliers/create": {
    th: { eyebrow: "CMMS-TOPPAN", title: "Create", desc: "" },
    en: { eyebrow: "CMMS-TOPPAN", title: "Create", desc: "" },
  },
  "suppliers/edit": {
    th: { eyebrow: "CMMS-TOPPAN", title: "Edit", desc: "" },
    en: { eyebrow: "CMMS-TOPPAN", title: "Edit", desc: "" },
  },
  "sync-center": {
    th: { eyebrow: "CMMS-TOPPAN", title: "Sync Center", desc: "" },
    en: { eyebrow: "CMMS-TOPPAN", title: "Sync Center", desc: "" },
  },
  "users/create": {
    th: { eyebrow: "CMMS-TOPPAN", title: "Create", desc: "" },
    en: { eyebrow: "CMMS-TOPPAN", title: "Create", desc: "" },
  },
  "users/edit": {
    th: { eyebrow: "CMMS-TOPPAN", title: "Edit", desc: "" },
    en: { eyebrow: "CMMS-TOPPAN", title: "Edit", desc: "" },
  },

  "predictive-maintenance": {
    th: { eyebrow: "Predictive maintenance · CMMS-TOPPAN", title: "พยากรณ์การซ่อมบำรุง", desc: "คาดการณ์ความเสี่ยงเครื่องจักรจาก MTBF และประวัติการซ่อม" },
    en: { eyebrow: "Predictive maintenance · CMMS-TOPPAN", title: "Predictive Maintenance", desc: "Asset risk prediction from MTBF and repair history" },
  },

  "spare-reorder": {
    th: { eyebrow: "Spare reorder · CMMS-TOPPAN", title: "แนะนำสั่งซื้ออะไหล่", desc: "รายการอะไหล่ที่สต็อกต่ำกว่า min พร้อมจำนวนแนะนำ" },
    en: { eyebrow: "Spare reorder · CMMS-TOPPAN", title: "Spare Parts Reorder", desc: "Parts below min stock with suggested quantities" },
  },

  "alert-center": {
    th: { eyebrow: "Alert center · CMMS-TOPPAN", title: "ศูนย์แจ้งเตือน", desc: "รวมการแจ้งเตือนจาก PM, อะไหล่, IoT" },
    en: { eyebrow: "Alert center · CMMS-TOPPAN", title: "Alert Center", desc: "Aggregated alerts from PM, spare parts, IoT" },
  },

};

// ════════════════ helper: สถานะ / ความเร่งด่วน ════════════════
/** แปลสถานะ (รองรับตัวพิมพ์ใหญ่/เว้นวรรค: "In Progress" → in_progress) */
export function statusText(s: string | undefined | null, fallback = "—"): string {
  if (!s) return fallback;
  const norm = String(s).trim().toLowerCase().replace(/\s+/g, "_");
  const v = t("status." + norm);
  return v === "status." + norm ? (String(s) || fallback) : v;
}

/** แปลความเร่งด่วน (critical/high/medium/low) */
export function priorityText(s: string | undefined | null, fallback = "—"): string {
  if (!s) return fallback;
  const norm = String(s).trim().toLowerCase().replace(/\s+/g, "_");
  const v = t("priority." + norm);
  return v === "priority." + norm ? (String(s) || fallback) : v;
}

// ════════════════ state + helpers ════════════════
const STORAGE_KEY = "cmms_lang";
const listeners = new Set<() => void>();

export function getUserLang(): Lang | null {
  if (typeof window === "undefined") return null;
  const v = window.localStorage.getItem(STORAGE_KEY);
  return v === "en" || v === "th" ? v : null;
}

/**
 * <html lang> ต้องตรงกับภาษาที่กำลังแสดงจริง — ไม่งั้น screen reader
 * อ่าน UI ภาษาอังกฤษด้วยเสียงไทย (และ auto-translate เข้าใจผิด)
 * จำ lang ที่ sync แล้วไว้ กันเขียน attribute ซ้ำจาก useLang() ทุกอินสแตนซ์
 */
let htmlLangSynced: Lang | null = null;
function syncHtmlLang(lang: Lang) {
  if (typeof document === "undefined" || htmlLangSynced === lang) return;
  htmlLangSynced = lang;
  document.documentElement.lang = lang;
}

export function setUserLang(lang: Lang) {
  if (typeof window === "undefined") return;
  window.localStorage.setItem(STORAGE_KEY, lang);
  syncHtmlLang(lang);
  listeners.forEach((fn) => fn());
}

/** ตั้งค่าเริ่มต้นจาก settings API (lang_default) — สำหรับผู้ที่ยังไม่ล็อกอิน */
export async function applySystemLang(): Promise<void> {
  if (typeof window === "undefined") return;
  try {
    const res = await fetch("/api/v1/settings.php");
    if (!res.ok) return;
    const json = await res.json();
    const rows: any[] = Array.isArray(json) ? json : (json?.data ?? []);
    const row = rows.find((r) => r?.setting_key === "lang_default");
    if (row?.setting_value === "en") setUserLang("en");
  } catch { /* ค่าเริ่มต้น th */ }
}

/** ภาษาประจำตัวจาก users.lang (บัญชี) — มีชัยเหนือ localStorage เฉพาะเครื่อง เรียกตอนล็อกอินแล้ว */
export async function applyUserLang(): Promise<void> {
  if (typeof window === "undefined") return;
  try {
    const res = await fetch("/api/v1/profile.php");
    if (!res.ok) return; // 401 = ยังไม่ล็อกอิน → ปล่อย localStorage/ค่าตั้งค่า
    const json = await res.json();
    const lang: string | undefined = json?.user?.lang;
    if (lang === "en" || lang === "th") setUserLang(lang);
  } catch { /* offline — ใช้ค่าเดิม */ }
}

export function currentLang(): Lang {
  return getUserLang() ?? "th";
}

/** Reactive hook — ใช้ใน layout เพื่อให้ UI ทั้งหมดอัปเดตเมื่อสลับภาษา */
export function useLang(): Lang {
  const [lang, setLang] = useState<Lang>(() => currentLang());
  useEffect(() => {
    const fn = () => setLang(currentLang());
    listeners.add(fn);
    // ค่าเริ่มต้น (localStorage/บัญชี) ต้อง sync <html lang> ด้วย ไม่ใช่แค่ตอนกดสลับ
    syncHtmlLang(currentLang());
    return () => { listeners.delete(fn); };
  }, []);
  return lang;
}

export function t(key: string, lang?: Lang): string {
  const l = lang ?? currentLang();
  const entry = DICT[key];
  if (!entry) return key;
  return entry[l] ?? entry.th;
}

/** ชื่อหน้า breadcrumb — route เช่น "/repair/my_tasks" */
export function tPage(route: string, lang?: Lang): string {
  const l = lang ?? currentLang();
  const entry = PAGE_TITLES[route];
  if (entry) return entry[l] ?? entry.th;
  // dynamic route เช่น "/pages/hello" → "/pages/[slug]", "/pm_am/plans/5" → "/pm_am/plans/[id]"
  for (const [key, value] of Object.entries(PAGE_TITLES)) {
    if (!key.includes("[")) continue;
    const parts = key.split("/");
    if (parts.length !== route.split("/").length) continue;
    const rx = new RegExp("^" + parts.map((p) => (p.startsWith("[") ? "[^/]+" : p.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"))).join("/") + "$");
    if (rx.test(route)) return value[l] ?? value.th;
  }
  return route.split("/").pop() || "";
}

/** หมวด breadcrumb — route เช่น "/repair" */
export function tSection(route: string, lang?: Lang): string {
  const l = lang ?? currentLang();
  for (const [prefix, entry] of Object.entries(SECTION_MAP)) {
    if (route.startsWith(prefix)) return entry[l] ?? entry.th;
  }
  return "";
}

/** Hero ของหน้า — usePageHero("repair") → { eyebrow, title, desc } */
export function usePageHero(key: string, fallback?: Partial<PageHero>): PageHero {
  const lang = useLang();
  const entry = PAGE_HERO[key];
  const base = entry ? entry[lang] : { eyebrow: "", title: key, desc: "" };
  return {
    eyebrow: base.eyebrow || fallback?.eyebrow || "",
    title: base.title || fallback?.title || key,
    desc: base.desc || fallback?.desc || "",
  };
}

export function hasTranslation(key: string): boolean {
  return key in DICT;
}
