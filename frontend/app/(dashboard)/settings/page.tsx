"use client";

import { ModuleGuide } from "@/components/dashboard/module-guide";
import { isUsableSupportPhone } from "@/lib/support-contact";
import { useState, useEffect, useMemo } from "react";
import { usePageHero } from "@/lib/i18n";
import { setUserLang } from "@/lib/i18n";
import { useRouter } from "next/navigation";
import { VStack, HStack, Grid, PageHeader } from "@/components/layout";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Card } from "@astryxdesign/core/Card";
import { Spinner } from "@/components/ui/spinner";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { useCan } from "@/lib/useCan";
import AnimatedDialog from "@/components/AnimatedDialog";
import ThemeSettingsPanel from "../../../components/ThemeSettingsPanel";
import { usePageLayout } from "@/lib/pageLayout";
import selectOptionsData from "@/lib/settings-select-options.json";
import {
  CheckCircle2 as CheckCircleIcon,
  Building2 as BuildingOffice2Icon,
  Settings as Cog6ToothIcon,
  BellRing as BellAlertIcon,
  Wrench as WrenchScrewdriverIcon,
  CalendarDays as CalendarDaysIcon,
  Box as CubeIcon,
  Database as CircleStackIcon,
  Paintbrush as PaintBrushIcon,
  ShieldCheck as ShieldCheckIcon,
  MessagesSquare as ChatBubbleLeftRightIcon,
  Smartphone as DevicePhoneMobileIcon,
  QrCode as QrCodeIcon,
  Server as ServerStackIcon,
  ArrowRight as ArrowRightIcon,
  Rocket as RocketIcon,
  Lock as LockClosedIcon,
  Search as MagnifyingGlassIcon,
  Clock as ClockIcon,
  Scale as ScaleIcon,
  RefreshCw as ArrowPathIcon,
  Hammer as WrenchIcon,
  TriangleAlert as TriangleAlertIcon,
} from "lucide-react";

interface SettingRow {
  id: number;
  setting_key: string;
  setting_value: string;
  setting_group: string;
  description: string;
  updated_at?: string;
  is_set?: boolean;
  masked?: boolean;
}

function settingFormValues(rows: SettingRow[]): Record<string, string> {
  return Object.fromEntries(rows.map((row) => [row.setting_key, row.setting_value]));
}

// ═══════════════════════════════════════════════════════════════════════════════
// TOPIC-BASED GROUP METADATA - แบ่งการตั้งค่าตามหัวข้อฟังก์ชัน
// ═══════════════════════════════════════════════════════════════════════════════

interface TopicMeta {
  label: string;
  icon: any;
  hint: string;
  color: string;
  bgColor: string;
  groups: string[]; // setting_group ที่อยู่ใน topic นี้
  link?: string; // ลิงก์ไปยังหน้าย่อย (ถ้ามี)
}

const TOPICS: Record<string, TopicMeta> = {
  company: {
    label: "ข้อมูลบริษัท & แบรนด์",
    icon: BuildingOffice2Icon,
    hint: "ชื่อบริษัท ที่อยู่ เลขประจำตัวผู้เสียภาษี โลโก้ และแบรนด์ระบบ",
    color: "var(--cmms-primary)",
    bgColor: "var(--cmms-primary-light)",
    groups: ["company", "branding"],
  },
  repair: {
    label: "งานซ่อม (Repair)",
    icon: WrenchScrewdriverIcon,
    hint: "ตั้งค่าใบแจ้งซ่อม การมอบหมาย สถานะเครื่องจักร Root Cause และ workflow งานซ่อม",
    color: "var(--cmms-danger)",
    bgColor: "var(--cmms-danger-light)",
    groups: ["repair_config"],
  },
  repair_options: {
    label: "ตัวเลือกแจ้งซ่อม / แผนก / ที่ตั้ง",
    icon: WrenchScrewdriverIcon,
    hint: "จัดการตัวเลือกฟอร์มแจ้งซ่อม (F-EN-03) และข้อมูลหลัก แผนก/ที่ตั้ง-สถานที่ (ลำดับชั้น) ในหน้าเดียว — ใช้ร่วมทุกฟังก์ชัน",
    color: "var(--cmms-danger)",
    bgColor: "var(--cmms-danger-light)",
    groups: ["repair_options"],
    link: "/settings/repair-options",
  },
  pm: {
    label: "งาน PM/AM (Preventive Maintenance)",
    icon: CalendarDaysIcon,
    hint: "ความถี่ PM การแจ้งเตือนล่วงหน้า การมอบหมายอัตโนมัติ และการเลื่อนกำหนด",
    color: "var(--cmms-success)",
    bgColor: "var(--cmms-success-light)",
    groups: ["pm_config"],
  },
  spare: {
    label: "อะไหล่ & สต็อก (Spare Parts)",
    icon: CubeIcon,
    hint: "ระดับการอนุมัติเบิกอะไหล่ การตัดสต็อกอัตโนมัติ และการขอซื้อ",
    color: "var(--cmms-warning)",
    bgColor: "var(--cmms-warning-light)",
    groups: ["spare_config"],
  },
  notification: {
    label: "การแจ้งเตือน (Notifications)",
    icon: BellAlertIcon,
    hint: "LINE, Email, Web Push, เทมเพลตข้อความ และการแจ้งเตือนสต็อกต่ำ",
    color: "var(--cmms-primary)",
    bgColor: "var(--cmms-primary-light)",
    groups: ["notification"],
  },
  calibration: {
    label: "การสอบเทียบ (Calibration)",
    icon: WrenchIcon,
    hint: "การแจ้งเตือนสอบเทียบล่วงหน้า การมอบหมายอัตโนมัติ",
    color: "var(--cmms-text-secondary)",
    bgColor: "var(--cmms-bg-muted)",
    groups: ["calibration_config"],
  },
  erp: {
    label: "ERP Integration (Sage 300)",
    icon: CircleStackIcon,
    hint: "การเชื่อมต่อและซิงค์ข้อมูลกับ Sage 300 ERP",
    color: "var(--cmms-success)",
    bgColor: "var(--cmms-success-light)",
    groups: ["ERP_Integrations"],
  },
  system: {
    label: "ระบบ & ความปลอดภัย (System)",
    icon: Cog6ToothIcon,
    hint: "ตั้งค่าทั่วไป ความปลอดภัย เก็บรักษาข้อมูล และ UI",
    color: "var(--cmms-text-secondary)",
    bgColor: "var(--cmms-bg-muted)",
    groups: ["general", "data_retention"],
  },
};

// ชื่อไทยของแต่ละ key (ทำให้หน้าการตั้งค่าใช้งานได้จริง แทนโชว์ key อังกฤษดิบ)
const KEY_META: Record<string, { label: string; hint?: string }> = {
  // company
  company_name: { label: "ชื่อบริษัท", hint: "แสดงในเอกสารและรายงาน" },
  company_address: { label: "ที่อยู่บริษัท" },
  company_tax_id: { label: "เลขประจำตัวผู้เสียภาษี" },
  company_phone: { label: "เบอร์โทรบริษัท" },
  support_phone: { label: "เบอร์ติดต่อแอดมิน (ผู้ใช้เห็น)", hint: "ใช้ในข้อความ/หน้าแจ้งซ่อมตอนยังไม่ผูกบัญชี — ว่าง = ใช้เบอร์โทรบริษัท" },
  support_email: { label: "อีเมลติดต่อแอดมิน (ผู้ใช้เห็น)", hint: "แยกจากอีเมลผู้ส่งของระบบ (SMTP From) — ว่าง = ใช้ smtp_from_email" },
  // branding
  company_tagline: { label: "คำโปรยระบบ", hint: "ข้อความใต้ชื่อระบบบนหน้าเข้าสู่ระบบ" },
  iso_header_title: { label: "หัวข้อเอกสาร ISO", hint: "ชื่อหัวกระดาษสำหรับเอกสาร ISO" },
  login_welcome_text: { label: "ข้อความต้อนรับหน้าเข้าสู่ระบบ" },
  theme_primary_hex: { label: "สีหลัก (Primary Hex)", hint: "เช่น #0068B5" },
  theme_secondary_hex: { label: "สีรอง (Secondary Hex)" },
  // calibration
  auto_assign_calibration: { label: "มอบหมายงานสอบเทียบอัตโนมัติ" },
  calibration_alert_days: { label: "แจ้งเตือนสอบเทียบล่วงหน้า (วัน)" },
  // ERP
  sage_sync_config: { label: "ค่าเชื่อมต่อ Sage 300", hint: "JSON — จัดการผ่านการซิงค์ Sage" },
  sage300_allowed_categories: { label: "หมวดอะไหล่ที่ซิงค์จาก Sage" },
  // general
  public_base_url: { label: "URL หลักของระบบ (public base URL)", hint: "ใช้สร้างลิงก์ในอีเมล/LINE — มาก่อน APP_URL, ไม่ต้องมี / ปิดท้าย (เช่น https://cmms.toppan-tpt.co.th)" },
  app_name: { label: "ชื่อระบบ" },
  app_version: { label: "เวอร์ชันระบบ" },
  animations_enabled: { label: "เปิด animation ของระบบ", hint: "ปิด = ทุกหน้าแสดงผลแบบนิ่ง (ไม่มีการ์ดเลื่อน/เฟด/เด้ง) เหมาะกับเครื่องเก่าหรือพนักงานที่เมารถ — แยกจากค่าตั้งค่า OS" },
  auto_sage_sync: { label: "ซิงค์ Sage อัตโนมัติ" },
  border_radius_style: { label: "รูปแบบมุมโค้ง UI" },
  calendar_view_default: { label: "มุมมองปฏิทินเริ่มต้น" },
  currency_symbol: { label: "สัญลักษณ์สกุลเงิน" },
  home_hero_image: { label: "Home Hero Image (path)" },
  home_technician_image: { label: "Home Technician Image (path)" },
  date_format: { label: "รูปแบบวันที่" },
  default_warehouse: { label: "คลังเริ่มต้น (Sage)" },
  enable_borrowing: { label: "เปิดใช้งานการยืม-คืนอุปกรณ์" },
  enable_leaderboard: { label: "เปิดใช้งาน Leaderboard ช่าง" },
  enable_machine_bom: { label: "เปิดใช้งาน BOM เครื่องจักร" },
  enable_mtbf_analytics: { label: "เปิดใช้งานวิเคราะห์ MTBF/MTTR" },
  escalation_alert: { label: "เปิดการแจ้งเตือนงานด่วนค้าง (Escalation)" },
  escalation_hours: { label: "งานค้างเกินกี่ชั่วโมงถึงแจ้งเตือน", hint: "ค่าเริ่มต้น 24 ชม." },
  sla_overdue_alert: { label: "เปิดการแจ้งเตือนงานเกินกำหนด SLA", hint: "แจ้งเตือนเมื่อเลย sla_due_at หรือ planned_end_at" },
  sla_hours_critical: { label: "SLA งานด่วนวิกฤต (ชั่วโมง)", hint: "นับจากเวลาจ่ายงาน — ใช้คำนวณ sla_due_at / เวลาคาดเสร็จ" },
  sla_hours_high: { label: "SLA งานด่วนสูง (ชั่วโมง)" },
  sla_hours_medium: { label: "SLA งานปกติ (ชั่วโมง)" },
  sla_hours_low: { label: "SLA งานไม่เร่งด่วน (ชั่วโมง)" },
  sla_auto_apply: { label: "ประทับ SLA อัตโนมัติเมื่อจ่ายงาน", hint: "เปิด = ระบบเติม sla_due_at และเวลาคาดเสร็จจาก priority ให้ใบงานที่ยังไม่มีค่า" },
  rca_action_alert: { label: "เปิดการแจ้งเตือน RCA Action เกินกำหนด", hint: "แจ้งเตือนเมื่อ RCA action ค้างและเลยวันครบกำหนด (due date)" },
  // data retention
  lang_default: { label: "ภาษาหลักของระบบ", hint: "ไทย / English — ใช้เป็นค่าเริ่มต้นของหน้า UI (ฐานภาษา)" },
  log_retention_enabled: { label: "ลบ notification_logs อัตโนมัติ", hint: "เปิดแล้วระบบจะลบประวัติการแจ้งเตือนที่เก่ากว่าที่กำหนดทุกวัน (ผ่าน watchdog)" },
  // daily summary
  daily_summary_enabled: { label: "สรุปสถานะประจำวันเข้า LINE", hint: "ส่งสรุปทุกเช้า: งานค้าง/ใหม่/เสร็จ, PM วันนี้ + ค้างเกิน, สต็อกต่ำ" },
  // auto requisition
  auto_req_low_stock: { label: "สร้างใบขอซื้ออัตโนมัติเมื่อสต็อกต่ำ", hint: "รันวันละครั้งผ่าน watchdog: รวมอะไหล่ที่ต่ำกว่า min stock เป็นใบขอซื้อ 1 ใบ + แจ้ง LINE หัวหน้า" },
  // pm deferral
  pm_deferral_enabled: { label: "อนุญาตเลื่อนกำหนด PM", hint: "ช่างขอเลื่อนกำหนดพร้อมเหตุผล → หัวหน้าอนุมัติผ่าน LINE ก่อนกำหนดจะเปลี่ยน" },
  log_retention_days: { label: "เก็บประวัติการแจ้งเตือนไว้กี่วัน", hint: "รายการที่เก่ากว่าจะถูกลบอัตโนมัติวันละครั้ง" },
  iso_footer_note: { label: "ข้อความท้ายเอกสาร ISO" },
  iso_form_code_prefix: { label: "รหัสนำหน้าแบบฟอร์ม ISO" },
  iso_watermark_enabled: { label: "แสดงลายน้ำ ISO บนเอกสาร" },
  line_channel_access_token: { label: "LINE Channel Access Token", hint: "ใช้ส่งข้อความ LINE (Messaging API)" },
  line_notify_enabled: { label: "เปิดการแจ้งเตือนผ่าน LINE" },
  login_card_position: { label: "ตำแหน่งการ์ดหน้าเข้าสู่ระบบ" },
  login_notice_text: { label: "ประกาศหน้าเข้าสู่ระบบ" },
  logo_position: { label: "ตำแหน่งโลโก้" },
  max_login_attempts: { label: "จำกัดจำนวนครั้ง login ผิดพลาด" },
  notification_sound: { label: "เสียงแจ้งเตือน" },
  org_chart_enabled: { label: "เปิดใช้งานผังองค์กร" },
  push_alert_enabled: { label: "เปิด Web Push (เบราว์เซอร์)" },
  qr_code_enabled: { label: "เปิด QR Code เครื่องจักร" },
  require_root_cause: { label: "บังคับกรอกสาเหตุ (Root Cause) ก่อนปิดงาน" },
  session_timeout_mins: { label: "หมดอายุเซสชัน (นาที)" },
  sidebar_style: { label: "สไตล์แถบเมนูข้าง" },
  standard_labor_rate: { label: "อัตราค่าแรงมาตรฐาน (บาท/ชม.)" },
  system_currency: { label: "สกุลเงินระบบ" },
  // cost & budget (Phase 26)
  cost_labor_enabled: { label: "คำนวณค่าแรงอัตโนมัติ", hint: "ปิด = ไม่นับค่าแรงเต็มจำนวน (แสดงค่าแรงที่บันทึกจริงในใบงานเท่านั้น)" },
  cost_labor_rate_source: { label: "แหล่งอัตราค่าแรง", hint: "configured=ใช้ standard_labor_rate, recorded=ใช้ที่บันทึกในใบงานเท่านั้น" },
  cost_external_source: { label: "แหล่งค่าใช้จ่ายงานจ้างภายนอก", hint: "wo_response=จากใบสั่งซ่อม (cost_outsource)" },
  budget_warning_pct: { label: "เกณฑ์แจ้งเตือนงบใกล้ถึง (%)", hint: "ใช้จริงถึงกี่เปอร์เซ็นต์ถึงเป็น WARNING" },
  budget_exceed_pct: { label: "เกณฑ์งบเกินกำหนด (%)", hint: "ถึงกี่เปอร์เซ็นต์ถึงเป็น EXCEEDED" },
  budget_dept_filter_enabled: { label: "กรองงบประมาณรายแผนก", hint: "เปิด = งบผูกกับแผนกเท่านั้น (ไม่รวมทั้งบริษัท)" },
  system_mode: { label: "โหมดระบบ" },
  theme_font_family: { label: "ฟอนต์ของระบบ" },
  theme_preset: { label: "ธีมสี" },
  timezone: { label: "โซนเวลา" },
  topbar_style: { label: "สไตล์แถบด้านบน" },
  vapid_private_key: { label: "VAPID Private Key (Web Push)", hint: "คีย์ลับสำหรับส่ง Web Push" },
  vapid_public_key: { label: "VAPID Public Key" },
  work_hours_per_day: { label: "ชั่วโมงทำงานต่อวัน" },
  // notification
  email_notify_enabled: { label: "เปิดการแจ้งเตือนทางอีเมล" },
  line_callback_url: { label: "LINE Callback URL" },
  line_channel_id: { label: "LINE Channel ID" },
  line_channel_secret: { label: "LINE Channel Secret", hint: "คีย์ลับ LINE OA" },
  line_liff_id: { label: "LINE LIFF ID" },
  line_maintenance_group_id: { label: "LINE Group (ซ่อมบำรุง)" },
  line_group_enabled: { label: "ส่งงานซ่อมใหม่เข้ากลุ่ม LINE ช่าง", hint: "เมื่องานซ่อมใหม่เข้า → push เข้ากลุ่ม LINE ที่ตั้งไว้ (0=ปิด,1=เปิด)" },
  line_webhook_url: { label: "LINE Webhook URL", hint: "URL ที่ LINE ส่ง event เข้ามา (อัปเดตอัตโนมัติตาม tunnel)" },
  line_tpl_breakdown: { label: "เทมเพลต LINE — งานเสีย", hint: "JSON — จัดการในหน้ารูปแบบการแจ้งเตือน LINE" },
  line_tpl_completed: { label: "เทมเพลต LINE — งานเสร็จ" },
  line_tpl_low_stock: { label: "เทมเพลต LINE — สต็อกต่ำ" },
  line_tpl_pm_overdue: { label: "เทมเพลต LINE — PM เกินกำหนด" },
  line_tpl_sage_approval: { label: "เทมเพลต LINE — อนุมัติ Sage" },
  low_stock_alert: { label: "แจ้งเตือนสต็อกต่ำกว่า min" },
  maintenance_alert_days: { label: "แจ้งเตือน PM ล่วงหน้า (วัน)" },
  smtp_enabled: { label: "เปิดส่งอีเมลผ่าน SMTP" },
  smtp_encryption: { label: "การเข้ารหัส SMTP" },
  smtp_from_email: { label: "อีเมลผู้ส่ง" },
  smtp_from_name: { label: "ชื่อผู้ส่ง" },
  smtp_host: { label: "SMTP Host" },
  smtp_pass: { label: "SMTP รหัสผ่าน" },
  smtp_port: { label: "SMTP Port" },
  smtp_user: { label: "SMTP ผู้ใช้" },
  // pm
  auto_assign_pm: { label: "มอบหมายงาน PM อัตโนมัติ" },
  default_pm_frequency: { label: "ความถี่ PM เริ่มต้น" },
  pm_lead_days: { label: "แจ้งล่วงหน้า PM (วัน)" },
  pm_reminder_days: { label: "เตือนซ้ำ PM ก่อนครบกำหนด (วัน)" },
  // repair
  auto_assign_repair: { label: "มอบหมายงานซ่อมอัตโนมัติ" },
  default_repair_priority: { label: "ความเร่งด่วนเริ่มต้น" },
  require_approval_repair: { label: "บังคับอนุมัติก่อนปิดงานซ่อม" },
  // spare
  spare_approval_level: { label: "ระดับการอนุมัติเบิกอะไหล่" },
  spare_require_approval: { label: "เบิกอะไหล่ต้องผ่านการอนุมัติ" },
  spare_deduct_stock: { label: "ตัดสต็อกอัตโนมัติเมื่อเบิกอะไหล่จากใบซ่อม", hint: "เมื่อเพิ่มอะไหล่ในใบซ่อม → หัก stock_qty อัตโนมัติ (0=ปิด,1=เปิด)" },
  // andon board
  andon_refresh_sec: { label: "จอ Andon TV — รีเฟรชอัตโนมัติ (วินาที)", hint: "ความถี่ที่จอ Andon TV ดึงข้อมูลใหม่ (15–120 วิ)" },
};

// คีย์ที่เป็นความลับ — แสดงเป็นจุด ต้องป้อนค่าใหม่เพื่อเปลี่ยน (ไม่โชว์ค่าจริง)
// mirror ของ apiIsSecretKey() ใน src/helpers/api.php (heuristic + รายการที่รู้จัก)
function isSensitiveKey(key: string): boolean {
  const k = key.toLowerCase().trim();
  const explicit = new Set([
    "line_channel_access_token", "line_channel_secret", "line_liff_register_id", "line_notify_token",
    "vapid_private_key", "vapid_public_key", "smtp_pass", "telegram_bot_token", "telegram_chat_id",
    "teams_webhook_url", "sage300_db_pass", "sage300_db_user", "sage300_odbc_dsn", "ntfy_token",
  ]);
  if (explicit.has(k)) return true;
  return k.includes("token") || k.includes("secret") || k.endsWith("_pass") || k.endsWith("password") || k.includes("private");
}

// คีย์ที่เป็น JSON — แสดงแบบอ่านอย่างเดียว (กันแก้พลาดทำระบบพัง)
const JSON_KEYS = new Set([
  "sage_sync_config", "line_tpl_breakdown", "line_tpl_completed", "line_tpl_low_stock",
  "line_tpl_pm_overdue", "line_tpl_sage_approval",
]);

// คีย์ที่ค่าต้องเป็นตัวเลข
const NUMBER_KEYS = new Set([
  "max_login_attempts", "session_timeout_mins", "work_hours_per_day", "standard_labor_rate",
  "escalation_hours", "maintenance_alert_days", "calibration_alert_days", "pm_lead_days",
  "pm_reminder_days", "smtp_port", "spare_approval_level",
  "sla_hours_critical", "sla_hours_high", "sla_hours_medium", "sla_hours_low",
  "budget_warning_pct", "budget_exceed_pct",
]);

const BOOLEAN_KEYS = new Set([
  "auto_assign_calibration", "auto_sage_sync", "email_notify_enabled", "enable_borrowing",
  "enable_leaderboard", "enable_machine_bom", "enable_mtbf_analytics", "iso_watermark_enabled",
  "line_notify_enabled", "low_stock_alert", "org_chart_enabled", "qr_code_enabled",
  "require_root_cause", "auto_assign_pm", "auto_assign_repair", "require_approval_repair",
  "spare_require_approval", "escalation_alert", "sla_overdue_alert", "rca_action_alert", "push_alert_enabled", "smtp_enabled",
  "line_group_enabled", "spare_deduct_stock", "log_retention_enabled",
  "daily_summary_enabled", "auto_req_low_stock", "pm_deferral_enabled",
  "sla_auto_apply",
  "animations_enabled",
  "cost_labor_enabled", "budget_dept_filter_enabled",
]);

const READONLY_KEYS = new Set(["app_name", "app_version", "system_currency"]);

// คีย์ที่เป็นข้อความยาวหลายบรรทัด — แสดงเป็นช่องพิมพ์ใหญ่ (textarea)
const TEXTAREA_KEYS = new Set([
  "company_address", "iso_footer_note", "iso_header_title",
  "login_welcome_text", "login_notice_text", "company_tagline",
]);

// คีย์ที่เป็นสี hex — แสดงเป็น color picker + ช่องพิมพ์ hex
const COLOR_KEYS = new Set(["theme_primary_hex", "theme_secondary_hex"]);

// คีย์ที่เป็นอีเมล
const EMAIL_KEYS = new Set(["smtp_from_email", "support_email"]);

// คีย์ที่เป็นตัวเลือกจำกัด (dropdown) — อ่านจากไฟล์เดียวกับที่ scripts/check_settings_select_options.php ตรวจ
const SELECT_OPTIONS: Record<string, { value: string; label: string }[]> = selectOptionsData;

// ลิงก์หน้าย่อยตั้งค่า
const SUB_PAGES = [
  { href: "/onboarding", label: "Onboarding Wizard", desc: "เตรียมข้อมูลหลักก่อน Go Live (step-by-step)", icon: RocketIcon },
  { href: "/settings/menus", label: "สิทธิ์เมนูตามบทบาท", desc: "กำหนดเมนูที่แต่ละบทบาทเห็นได้", icon: ShieldCheckIcon },
  { href: "/settings/permission-diff", label: "ตรวจ drift สิทธิ์เมนู vs API", desc: "เมนูที่เห็นได้แต่ข้อมูล 403", icon: ShieldCheckIcon },
  { href: "/settings/notifications", label: "รูปแบบการแจ้งเตือน LINE", desc: "เทมเพลตข้อความ LINE + Web Push", icon: ChatBubbleLeftRightIcon },
  { href: "/settings/master/departments", label: "แผนก (ข้อมูลหลัก)", desc: "จัดการรายชื่อแผนกกลาง ใช้ร่วมทุกฟังก์ชันในระบบ", icon: BuildingOffice2Icon },
  { href: "/settings/master/locations", label: "ที่ตั้ง/สถานที่ (ข้อมูลหลัก)", desc: "จัดการสถานที่/ตำแหน่งกลาง ใช้ร่วมทุกฟังก์ชันในระบบ", icon: BuildingOffice2Icon },
  { href: "/settings/repair-options", label: "ตัวเลือกฟอร์มแจ้งซ่อม", desc: "จัดการตัวเลือก dropdown เฉพาะฟอร์มแจ้งซ่อม (F-EN-03)", icon: WrenchScrewdriverIcon },
  { href: "/settings/pwa", label: "ไอคอน PWA (Mobile App)", desc: "ไอคอนแอปสำหรับติดตั้งบนมือถือ", icon: DevicePhoneMobileIcon },
  { href: "/install", label: "ติดตั้งแอปบนมือถือ", desc: "หน้าแนะนำการติดตั้ง + QR สำหรับส่งให้พนักงาน", icon: QrCodeIcon },
  { href: "/settings/services", label: "บริการและสถานะการรันระบบ", desc: "ตรวจ Apache / Next.js / watchdog", icon: ServerStackIcon },
  { href: "/settings/design", label: "ปรับแต่งหน้าตาของระบบ", desc: "ธีม สี เมนู การ์ด ฟอนต์ และรายหน้า", icon: PaintBrushIcon },
];

// ชื่อไทยของ setting_group (เดิม sidebar โชว์ id ดิบ เช่น "pm config")
const GROUP_LABELS: Record<string, string> = {
  company: "ข้อมูลบริษัท",
  branding: "แบรนด์ & หน้าเข้าสู่ระบบ",
  repair_config: "งานซ่อม",
  repair_options: "ตัวเลือกแจ้งซ่อม",
  pm_config: "งาน PM/AM",
  spare_config: "อะไหล่ & สต็อก",
  notification: "การแจ้งเตือน",
  calibration_config: "การสอบเทียบ",
  ERP_Integrations: "Sage 300 (ERP)",
  general: "ทั่วไป",
  data_retention: "ข้อมูล & ความปลอดภัย",
};

// หมวดของกลุ่มตั้งค่า (อิง id ใน TOPICS — ไม่เพิ่ม/ลบกลุ่ม แค่จัดหมวดให้หาเจอ)
const TOPIC_SECTIONS: { id: string; title: string; hint: string; topics: string[] }[] = [
  { id: "org", title: "องค์กร & แบรนด์", hint: "ข้อมูลบริษัท โลโก้ และข้อความบนหน้าเข้าสู่ระบบ", topics: ["company"] },
  { id: "maintenance", title: "งานซ่อมบำรุง", hint: "ใบแจ้งซ่อม PM อะไหล่ และการสอบเทียบ", topics: ["repair", "repair_options", "pm", "spare", "calibration"] },
  { id: "connect", title: "การแจ้งเตือน & เชื่อมต่อ", hint: "LINE / Email / Web Push และ Sage 300", topics: ["notification", "erp"] },
  { id: "system", title: "ระบบ & ความปลอดภัย", hint: "ค่าทั่วไป ความปลอดภัย และการเก็บข้อมูล", topics: ["system"] },
];

// หมวดของหน้าย่อยตั้งค่า (อิง href ใน SUB_PAGES — คงหน้าเดิมทั้งหมด)
const SUBPAGE_SECTIONS: { id: string; title: string; hint: string; hrefs: string[] }[] = [
  { id: "master", title: "ข้อมูลหลัก & องค์กร", hint: "ข้อมูลเริ่มต้นก่อนใช้งาน: แผนก ที่ตั้ง และตัวเลือกฟอร์มแจ้งซ่อม", hrefs: ["/onboarding", "/settings/master/departments", "/settings/master/locations", "/settings/repair-options"] },
  { id: "access", title: "สิทธิ์ & ความปลอดภัย", hint: "เมนูตามบทบาท และตรวจ drift สิทธิ์เมนูกับ API", hrefs: ["/settings/menus", "/settings/permission-diff"] },
  { id: "notify", title: "การแจ้งเตือน", hint: "เทมเพลตข้อความ LINE และ Web Push", hrefs: ["/settings/notifications"] },
  { id: "app", title: "แอป & หน้าตา", hint: "PWA ธีมสี และหน้าแนะนำการติดตั้ง", hrefs: ["/install", "/settings/pwa", "/settings/design"] },
  { id: "ops", title: "ระบบ & ปฏิบัติการ", hint: "สถานะบริการที่รันอยู่ในเครื่องแม่ข่าย", hrefs: ["/settings/services"] },
];

export default function SettingsPage() {
  const hero = usePageHero("settings");
  const router = useRouter();
  const can = useCan("settings");
  const canManage = can("manage");
  const [settings, setSettings] = useState<SettingRow[]>([]);
  const [defaults, setDefaults] = useState<Record<string, string | null>>({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [saveMessage, setSaveMessage] = useState("");
  const [activeTopic, setActiveTopic] = useState<string | null>(null); // null = แสดง topic cards
  const [activeGroup, setActiveGroup] = useState("company");
  const [searchQuery, setSearchQuery] = useState("");
  const [showDiff, setShowDiff] = useState(false);
  const [showAudit, setShowAudit] = useState(false);
  const [auditRows, setAuditRows] = useState<{ id: number; user_id: number | null; user_name: string | null; setting_key: string; old_value: string | null; new_value: string | null; created_at: string }[]>([]);
  const [auditLoading, setAuditLoading] = useState(false);
  const [form, setForm] = useState<Record<string, string>>({});
  const [newSecrets, setNewSecrets] = useState<Record<string, string>>({});
  const [secretFilled, setSecretFilled] = useState<Record<string, boolean>>({});

  // ═══════════════════════════════════════════════════════════════════════════════
  // COMPUTED VALUES
  // ═══════════════════════════════════════════════════════════════════════════════

  // กลุ่มที่มีข้อมูลจริง
  const groups = useMemo(() => {
    const order = Object.keys(TOPICS);
    const present = Array.from(new Set(settings.map((s) => s.setting_group)));
    return order.filter((g) => present.includes(g));
  }, [settings]);

  // กลุ่มที่อยู่ใน topic ปัจจุบัน
  const currentTopicGroups = useMemo(() => {
    if (!activeTopic) return [];
    const topic = TOPICS[activeTopic];
    if (!topic) return [];
    return topic.groups.filter((g) => settings.some((s) => s.setting_group === g));
  }, [activeTopic, settings]);

  // แถวที่อยู่ในกลุ่มปัจจุบัน (ตาม topic ที่เลือก)
  const currentRows = useMemo(() => {
    if (!activeTopic) return [];
    const topic = TOPICS[activeTopic];
    if (!topic) return [];
    return settings.filter((s) => topic.groups.includes(s.setting_group));
  }, [activeTopic, settings]);

  // ค้นหาข้ามทุกกลุ่ม: ตรงกับ key / ชื่อไทย / ค่า / คำอธิบาย
  const searchRows = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return null;
    return settings.filter((s) => {
      const meta = KEY_META[s.setting_key] ?? { label: s.setting_key };
      return (
        s.setting_key.toLowerCase().includes(q) ||
        String(meta.label).toLowerCase().includes(q) ||
        String(s.setting_value ?? "").toLowerCase().includes(q) ||
        String(s.description ?? "").toLowerCase().includes(q)
      );
    });
  }, [settings, searchQuery]);

  // คีย์ที่ถูกแก้ไขล่าสุด (top 8 จาก updated_at)
  const recentRows = useMemo(() => {
    return settings
      .filter((s) => s.updated_at)
      .sort((a, b) => String(b.updated_at).localeCompare(String(a.updated_at)))
      .slice(0, 8);
  }, [settings]);

  const relativeTime = (iso?: string): string => {
    if (!iso) return "";
    const t = new Date(iso.replace(" ", "T"));
    const diffMs = Date.now() - t.getTime();
    const mins = Math.floor(diffMs / 60000);
    if (mins < 1) return "เมื่อสักครู่";
    if (mins < 60) return `${mins} นาทีที่แล้ว`;
    const hrs = Math.floor(mins / 60);
    if (hrs < 24) return `${hrs} ชม.ที่แล้ว`;
    const days = Math.floor(hrs / 24);
    if (days < 30) return `${days} วันที่แล้ว`;
    return iso.slice(0, 10);
  };

  const isDirty = (row: SettingRow) =>
    (settings.find((x) => x.id === row.id)?.setting_value ?? "") !== form[row.setting_key];

  // จำนวนที่แก้ยังไม่บันทึกต่อกลุ่ม
  const groupDirtyCount = useMemo(() => {
    const m: Record<string, number> = {};
    for (const s of settings) {
      const dirty = isDirty(s) || (isSensitiveKey(s.setting_key) && Boolean(newSecrets[s.setting_key]?.trim()));
      if (dirty) m[s.setting_group] = (m[s.setting_group] || 0) + 1;
    }
    return m;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [settings, form, newSecrets]);

  // จำนวนที่แก้ยังไม่บันทึกต่อ topic
  const topicDirtyCount = useMemo(() => {
    const m: Record<string, number> = {};
    for (const [topicId, topic] of Object.entries(TOPICS)) {
      let count = 0;
      for (const g of topic.groups) {
        count += groupDirtyCount[g] || 0;
      }
      if (count > 0) m[topicId] = count;
    }
    return m;
  }, [groupDirtyCount]);

  const changedRows = useMemo(
    () =>
      (searchRows ?? currentRows).filter((s) => {
        if (isSensitiveKey(s.setting_key)) return Boolean(newSecrets[s.setting_key]?.trim());
        return isDirty(s);
      }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [searchRows, currentRows, form, settings, newSecrets]
  );

  // ═══════════════════════════════════════════════════════════════════════════════
  // DATA FETCHING
  // ═══════════════════════════════════════════════════════════════════════════════

  const fetchSettings = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/v1/settings.php");
      const json = await res.json();
      if (Array.isArray(json)) {
        const rows = json as SettingRow[];
        setSettings(rows);
        setForm(settingFormValues(rows));
      } else {
        setError("ไม่สามารถโหลดการตั้งค่าได้ (response ไม่ใช่ array)");
      }
    } catch (e) {
      console.error(e);
      setError("ไม่สามารถโหลดการตั้งค่าได้");
    }
    // โหลดค่าเริ่มต้น (สำหรับปุ่มรีเซ็ต) — ไม่กระทบถ้า fail
    try {
      const dres = await fetch("/api/v1/settings.php?defaults=1");
      const djson = await dres.json();
      if (djson && typeof djson === "object" && !Array.isArray(djson)) setDefaults(djson);
    } catch { /* ข้าม */ }
    setLoading(false);
  };

  useEffect(() => {
    if (canManage) {
      fetchSettings();
    } else {
      setLoading(false);
    }
  }, [canManage]);

  // ค่าที่จะบันทึก (หลัง) เทียบกับค่าปัจจุบันใน DB (ก่อน) — สำหรับหน้าต่างเปรียบเทียบ
  const diffRows = useMemo(() => {
    return changedRows.map((row) => {
      const oldVal = settings.find((x) => x.id === row.id)?.setting_value ?? "";
      const newVal = isSensitiveKey(row.setting_key)
        ? (newSecrets[row.setting_key]?.trim() || oldVal)
        : (form[row.setting_key] ?? "");
      return { row, oldVal, newVal };
    });
  }, [changedRows, settings, form, newSecrets]);

  const valuePreview = (row: SettingRow, value: string): string => {
    const s = String(value ?? "");
    if (isSensitiveKey(row.setting_key)) {
      return s ? `•••••••• (ความยาว ${s.length} ตัวอักษร)` : "(ว่าง)";
    }
    if (s.length > 220) return s.slice(0, 220) + "…";
    return s === "" ? "(ว่าง)" : s;
  };

  const openAudit = async () => {
    setShowAudit(true);
    setAuditLoading(true);
    try {
      const res = await fetch("/api/v1/settings.php?audit=100");
      const json = await res.json();
      if (Array.isArray(json)) setAuditRows(json);
    } catch { setAuditRows([]); }
    setAuditLoading(false);
  };

  const handleResetDefault = (row: SettingRow) => {
    const d = defaults[row.setting_key];
    if (d === null || d === undefined) return;
    if (isSensitiveKey(row.setting_key)) {
      setNewSecrets((f) => ({ ...f, [row.setting_key]: d }));
    } else {
      setForm((f) => ({ ...f, [row.setting_key]: d }));
    }
  };

  const handleSaveTheme = async () => {
    for (const key of ["theme_primary_hex", "theme_secondary_hex"]) {
      const v = String(form[key] ?? "").trim();
      if (!/^#[0-9a-fA-F]{6}$/.test(v)) {
        setError(`${KEY_META[key]?.label || key} ต้องเป็นรหัสสี #RRGGBB เท่านั้น (6 หลัก เริ่มด้วย #)`);
        return;
      }
    }
    setSaving(true);
    setError(null);
    setSaveMessage("");
    try {
      const keys = ["theme_preset", "theme_primary_hex", "theme_secondary_hex"];
      let saved = 0;
      for (const key of keys) {
        const row = settings.find((s) => s.setting_key === key);
        if (!row) continue;
        const value = form[key] ?? "";
        const res = await fetch(`/api/v1/settings.php?id=${row.id}`, {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ setting_value: value }),
        });
        if (!res.ok) {
          const err = await res.json().catch(() => ({}));
          throw new Error(err?.error || `PUT setting ${key} failed`);
        }
        saved++;
      }
      setSaveMessage(saved > 0 ? `บันทึกธีม ${saved} รายการสำเร็จ — ทุกหน้าเปลี่ยนสีตามแล้ว` : "ไม่มีรายการธีมให้บันทึก");
      await fetchSettings();
      setTimeout(() => setSaveMessage(""), 4000);
    } catch (e: any) {
      console.error(e);
      setError(e.message || "บันทึกธีมไม่สำเร็จ");
    }
    setSaving(false);
  };

  const handleSave = async () => {
    setShowDiff(false);
    for (const row of changedRows) {
      if (NUMBER_KEYS.has(row.setting_key)) {
        const v = isSensitiveKey(row.setting_key) ? newSecrets[row.setting_key] : form[row.setting_key];
        if (!/^\d+(\.\d+)?$/.test(String(v).trim())) {
          setError(`${KEY_META[row.setting_key]?.label || row.setting_key} ต้องเป็นตัวเลขเท่านั้น`);
          return;
        }
      }
    }
    for (const row of changedRows) {
      if (COLOR_KEYS.has(row.setting_key)) {
        const v = String(form[row.setting_key] ?? "").trim();
        if (!/^#[0-9a-fA-F]{6}$/.test(v)) {
          setError(`${KEY_META[row.setting_key]?.label || row.setting_key} ต้องเป็นรหัสสี #RRGGBB เท่านั้น (6 หลัก เริ่มด้วย #)`);
          return;
        }
      }
    }
    setSaving(true);
    setSaveMessage("");
    setError(null);
    try {
      let saved = 0;
      for (const row of changedRows) {
        const value = isSensitiveKey(row.setting_key)
          ? newSecrets[row.setting_key].trim()
          : (form[row.setting_key] ?? "");
        const res = await fetch(`/api/v1/settings.php?id=${row.id}`, {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ setting_value: value }),
        });
        if (!res.ok) {
          const err = await res.json().catch(() => ({}));
          throw new Error(err?.error || `PUT setting ${row.setting_key} failed`);
        }
        saved++;
      }
      setNewSecrets({});
      setSaveMessage(`บันทึกการตั้งค่า ${saved} รายการสำเร็จ`);
      await fetchSettings();
      window.dispatchEvent(new CustomEvent("cmms-anim-setting", {
        detail: { enabled: (form["animations_enabled"] ?? "1") === "1" },
      }));
      setTimeout(() => setSaveMessage(""), 4000);
    } catch (e: any) {
      console.error(e);
      setError(e.message || "บันทึกการตั้งค่าไม่สำเร็จ");
    }
    setSaving(false);
  };

  // Page Designer
  const layout = usePageLayout("/settings", ["header", "subpages", "recent", "topicGrid"]);
  const layoutStyle = (id: string) => ({
    order: layout.orderOf(id),
    display: layout.isHidden(id) ? ("none" as const) : undefined,
  });

  if (loading) {
    return (
      <div className="flex items-center justify-center gap-3" style={{ padding: 60 }}>
        <Spinner size={20} />
        <p className="text-sm text-muted-foreground">กำลังโหลดการตั้งค่าระบบ…</p>
      </div>
    );
  }

  if (!loading && !canManage) {
    return (
      <div className="p-8 text-center text-sm text-red-600">403 ไม่มีสิทธิ์เข้าถึงการตั้งค่า</div>
    );
  }

  const totalDirty = Object.values(groupDirtyCount).reduce((a, b) => a + b, 0);

  return (
    <>
      <PageHeader eyebrow={<p className="cmms-eyebrow">{hero.eyebrow}</p>}
      breadcrumbs={[{ label: "หน้าแรก", href: "/dashboard" }, { label: "ตั้งค่า", href: "/settings" }, { label: hero.title }]}
      title={hero.title}
      description={hero.desc}
      actions={[
        <>
          <span className="cmms-andon-chip" style={{ background: "var(--cmms-bg-muted)", color: "var(--cmms-text-secondary)" }}>
            {settings.length} keys
          </span>
          {totalDirty > 0 && (
            <span className="cmms-status warn"><span className="cmms-status-dot" />{totalDirty} รายการยังไม่บันทึก</span>
          )}
          <Button variant="secondary" onClick={openAudit}>
            <ClockIcon className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
            ประวัติการแก้ไข
          </Button>
        </>
      ]} />
      <div className="space-y-6">

      <ModuleGuide
        name="ตั้งค่าระบบ (System Settings)"
        summary="ศูนย์รวมเมนูการตั้งค่าหลักของระบบ CMMS — นำทางไปยังการตั้งค่าองค์กร, ความปลอดภัย/สิทธิ์, การแจ้งเตือน, PWA, การออกแบบ และโมดูลย่อยอื่น ๆ ตามสิทธิ์การเข้าถึง"
        steps={["เลือกหมวดตั้งค่าที่ต้องการจากการ์ดเมนู (เช่น ข้อมูลองค์กร, ความปลอดภัย, การแจ้งเตือน, PWA, การออกแบบ)","เปิดหน้าตั้งค่าย่อยเพื่อตรวจสอบหรือแก้ไขค่าตามนโยบายองค์กรและสิทธิ์ผู้ใช้","หลังเปลี่ยนค่า สำคัญ ควรทดสอบผลในหน้าที่เกี่ยวข้อง (เช่น การแจ้งเตือน, เมนู, PWA) ตามความเหมาะสม"]}
        source="หน้าเมนูตั้งค่าหลัก (frontend/app/(dashboard)/settings/page.tsx) — ลิงก์ไปยังหน้าตั้งค่าย่อยอื่น ๆ ที่อยู่ภายใต้ /settings/* และโมดูลที่เกี่ยวข้อง"
        note="การเข้าถึงแต่ละเมนูขึ้นกับสิทธิ์ (permission) ที่ผู้ใช้มี — การเปลี่ยนค่าบางอย่างมีผลทันทีหรือมีผลหลังรีเฟรชขึ้นกับโมดูลนั้น"
        related={[{"href":"/settings/notifications","label":"ตั้งค่าการแจ้งเตือน"},{"href":"/settings/menus","label":"จัดการเมนู"},{"href":"/settings/health","label":"สถานะระบบ"}]}
      />
      {error && <Alert variant="danger" title="Error" description={error} />}

      {saveMessage && <Alert variant="success" title="สำเร็จ" description={saveMessage} />}

      {/* ═══ HEADER ═══ */}
      <div style={layoutStyle("header")}>
        <div className="flex flex-wrap items-center gap-3 rounded-2xl border bg-[var(--cmms-bg-card)] p-3 shadow-sm">
          <div className="relative min-w-0 flex-1 sm:min-w-[280px]">
            <MagnifyingGlassIcon
              className="pointer-events-none absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-[var(--cmms-text-muted)]"
              strokeWidth={1.75}
              aria-hidden="true"
            />
            <Input
              label="ค้นหาการตั้งค่า"
              isLabelHidden
              placeholder="ค้นหา: ชื่อไทย / key / ค่า (ข้ามทุกกลุ่ม)…"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              hint={searchQuery.trim() ? `พบ ${searchRows?.length ?? 0} รายการจากทุกกลุ่ม` : undefined}
              className="h-11 pl-11 text-base"
            />
          </div>
          {searchQuery && (
            <Button variant="secondary" size="sm" onClick={() => setSearchQuery("")}>ล้างการค้นหา</Button>
          )}
        </div>
      </div>

      {/* ═══ ลิงก์หน้าย่อยตั้งค่า ═══ */}
      <div style={layoutStyle("subpages")}>
      <div className="space-y-5">
        {SUBPAGE_SECTIONS.map((section) => {
          const pages = section.hrefs
            .map((h) => SUB_PAGES.find((p) => p.href === h))
            .filter((p): p is (typeof SUB_PAGES)[number] => Boolean(p));
          if (pages.length === 0) return null;
          return (
            <section key={section.id} className="space-y-3" aria-label={section.title}>
              <div className="flex flex-wrap items-baseline gap-x-2 gap-y-1">
                <h3 className="text-sm font-semibold">{section.title}</h3>
                <span className="text-xs text-muted-foreground">{section.hint}</span>
              </div>
              <Grid columns={{ minWidth: 260, repeat: "fit" }} gap={3}>
                {pages.map((p) => {
                  const PageIcon = p.icon;
                  return (
                    <Card padding={0}
                      key={p.href}
                      role="button"
                      tabIndex={0}
                      aria-label={`เปิดหน้าย่อย ${p.label}`}
                      className="group h-full cursor-pointer overflow-hidden rounded-xl border transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--cmms-border-focus)]"
                      onClick={() => router.push(p.href)}
                      onKeyDown={(e) => {
                        if (e.key !== "Enter" && e.key !== " ") return;
                        e.preventDefault();
                        router.push(p.href);
                      }}
                    >
                      <div className="flex items-start gap-3 p-4">
                        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg" style={{ background: "var(--cmms-primary-light)", color: "var(--cmms-primary)" }}>
                          <PageIcon className="h-5 w-5" strokeWidth={1.75} aria-hidden="true" />
                        </div>
                        <div className="min-w-0 flex-1">
                          <p className="text-sm font-semibold leading-snug">{p.label}</p>
                          <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-muted-foreground">{p.desc}</p>
                        </div>
                        <ArrowRightIcon className="mt-1 h-4 w-4 shrink-0 text-[var(--cmms-text-muted)] transition-transform duration-200 group-hover:translate-x-1" strokeWidth={1.75} aria-hidden="true" />
                      </div>
                    </Card>
                  );
                })}
              </Grid>
            </section>
          );
        })}
      </div>
      </div>

      {/* ═══ คีย์ที่แก้ไขล่าสุด ═══ */}
      <div style={layoutStyle("recent")}>
      {recentRows.length > 0 && (
        <Card padding={0}>
          <div className="flex flex-wrap items-center justify-between gap-3 p-4">
            <HStack gap={2} vAlign="center">
              <ClockIcon className="h-4 w-4 text-[var(--cmms-primary)]" strokeWidth={1.75} aria-hidden="true" />
              <span className="font-semibold">แก้ไขล่าสุด</span>
              <span className="text-sm text-muted-foreground">กดเพื่อไปยังการตั้งค่านั้น</span>
            </HStack>
            <div className="flex flex-wrap items-center gap-2">
              {recentRows.map((s) => {
                const meta = KEY_META[s.setting_key] ?? { label: s.setting_key };
                // หา topic ที่กลุ่มนี้อยู่
                const topicId = Object.entries(TOPICS).find(([_, t]) => t.groups.includes(s.setting_group))?.[0];
                const isActive = !searchQuery.trim() && activeTopic === topicId;
                return (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => { setActiveTopic(topicId || null); setActiveGroup(s.setting_group); setSearchQuery(""); }}
                    title={`${s.setting_key} · แก้ไข ${relativeTime(s.updated_at)}`}
                    style={{
                      display: "inline-flex", alignItems: "center", gap: 6,
                      padding: "6px 12px", minHeight: 40, maxWidth: "100%",
                      border: "1px solid var(--cmms-border)",
                      borderRadius: 999,
                      background: isActive ? "var(--cmms-primary-light)" : "var(--cmms-bg-wash)",
                      color: isActive ? "var(--cmms-primary)" : "var(--cmms-text-primary)",
                      cursor: "pointer", font: "inherit", fontSize: 12,
                    }}
                  >
                    <span className="truncate max-w-[140px] sm:max-w-none">{meta.label}</span>
                    <span className="shrink-0 text-xs text-[var(--cmms-text-muted)]">{relativeTime(s.updated_at)}</span>
                  </button>
                );
              })}
            </div>
          </div>
        </Card>
      )}
      </div>

      {/* ═══ MAIN CONTENT ═══ */}
      <div style={layoutStyle("topicGrid")}>
        {activeTopic === null ? (
          // ═══════════════════════════════════════════════════════════════════════════
          // TOPIC CARDS — แสดงการ์ดฟังก์ชันทั้งหมด
          // ═══════════════════════════════════════════════════════════════════════════
          <VStack gap={4}>
            <HStack hAlign="between" vAlign="center" wrap="wrap" gap={2}>
              <VStack gap={0}>
                <h2 className="text-base font-semibold">เลือกหมวดการตั้งค่า</h2>
                <p className="text-sm text-muted-foreground">
                  คลิกที่หมวดเพื่อดูและแก้ไขการตั้งค่ารายละเอียด
                </p>
              </VStack>
              {canManage && totalDirty > 0 && (
                <Button
                  disabled={totalDirty === 0}
                  onClick={handleSave}
                >
                  {saving ? "กำลังบันทึก…" : `บันทึกทั้งหมด (${totalDirty} รายการ)`}
                </Button>
              )}
            </HStack>

            <div className="space-y-6">
              {TOPIC_SECTIONS.map((section) => {
                const sectionTopics = section.topics
                  .map((id) => [id, TOPICS[id]] as const)
                  .filter(([, t]) => Boolean(t));
                if (sectionTopics.length === 0) return null;
                return (
                  <section key={section.id} className="space-y-3" aria-label={section.title}>
                    <div className="flex flex-wrap items-baseline gap-x-2 gap-y-1">
                      <h3 className="text-sm font-semibold">{section.title}</h3>
                      <span className="text-xs text-muted-foreground">{section.hint}</span>
                    </div>
                    <Grid columns={{ minWidth: 280, repeat: "fit" }} gap={3}>
                      {sectionTopics.map(([topicId, topic]) => {
                        const topicSettings = settings.filter((s) => topic.groups.includes(s.setting_group));
                        const dirtyCount = topicDirtyCount[topicId] || 0;
                        const TopicIcon = topic.icon;
                        const openTopic = () => {
                          if (topic.link) router.push(topic.link);
                          else setActiveTopic(topicId);
                        };

                        return (
                          <Card padding={0}
                            key={topicId}
                            role="button"
                            tabIndex={0}
                            aria-label={`เปิดกลุ่มตั้งค่า ${topic.label}`}
                            className="group h-full cursor-pointer overflow-hidden rounded-xl border transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--cmms-border-focus)]"
                            onClick={openTopic}
                            onKeyDown={(e) => {
                              if (e.key !== "Enter" && e.key !== " ") return;
                              e.preventDefault();
                              openTopic();
                            }}
                          >
                            <div className="flex items-start gap-3 p-4">
                              <div
                                className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg"
                                style={{ background: topic.bgColor, color: topic.color }}
                              >
                                <TopicIcon className="h-5 w-5" strokeWidth={1.75} aria-hidden="true" />
                              </div>
                              <div className="min-w-0 flex-1">
                                <p className="text-sm font-semibold leading-snug">{topic.label}</p>
                                <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-muted-foreground">{topic.hint}</p>
                                <div className="mt-2 flex flex-wrap items-center gap-1.5">
                                  <span
                                    className="rounded-full px-2 py-0.5 text-xs font-medium"
                                    style={{ background: topic.bgColor, color: topic.color }}
                                  >
                                    {topicSettings.length} รายการ
                                  </span>
                                  {dirtyCount > 0 && (
                                    <span className="cmms-status warn">
                                      <span className="cmms-status-dot" />
                                      {dirtyCount} ยังไม่บันทึก
                                    </span>
                                  )}
                                  {topic.link && (
                                    <span className="rounded-full bg-[var(--cmms-bg-muted)] px-2 py-0.5 text-xs text-[var(--cmms-text-secondary)]">
                                      หน้าย่อย
                                    </span>
                                  )}
                                </div>
                              </div>
                              <ArrowRightIcon
                                className="mt-1 h-4 w-4 shrink-0 text-[var(--cmms-text-muted)] transition-transform duration-200 group-hover:translate-x-1"
                                strokeWidth={1.75}
                                aria-hidden="true"
                              />
                            </div>
                          </Card>
                        );
                      })}
                    </Grid>
                  </section>
                );
              })}
            </div>
          </VStack>
        ) : (
          // ═══════════════════════════════════════════════════════════════════════════
          // DETAIL VIEW — แสดงการตั้งค่าใน topic ที่เลือก
          // ═══════════════════════════════════════════════════════════════════════════
          <Grid columns={{ minWidth: 240, repeat: "fit" }} gap={6} style={{ alignItems: "start" }}>
            {/* Sidebar: กลุ่มย่อยใน topic */}
            <Card padding={0} className="lg:sticky lg:top-4">
              <div className="space-y-2 p-2">
                {/* ปุ่มกลับ */}
                <button
                  type="button"
                  onClick={() => { setActiveTopic(null); setSearchQuery(""); }}
                  className="flex w-full items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold transition-colors hover:bg-[var(--cmms-bg-muted)]"
                  style={{
                    border: "1px solid var(--cmms-border)",
                    background: "var(--cmms-bg-wash)",
                    color: "var(--cmms-text-secondary)",
                    cursor: "pointer", textAlign: "left",
                  }}
                >
                  <span className="text-base">←</span>
                  <span>กลับไปเลือกหมวด</span>
                </button>

                {/* ชื่อ topic */}
                {(() => { const TopicIcon = TOPICS[activeTopic]?.icon; return (
                <div style={{
                  padding: "8px 12px", borderRadius: "var(--cmms-radius)",
                  background: TOPICS[activeTopic]?.bgColor,
                  color: TOPICS[activeTopic]?.color,
                }}>
                  <HStack gap={2} vAlign="center">
                    {TopicIcon && <TopicIcon className="h-5 w-5" strokeWidth={1.75} aria-hidden="true" />}
                    <span className="text-sm font-semibold">{TOPICS[activeTopic]?.label}</span>
                  </HStack>
                </div>
                ); })()}

                {/* กลุ่มย่อย */}
                <p className="px-2 pt-1 text-xs font-semibold uppercase tracking-wide text-[var(--cmms-text-muted)]">
                  หัวข้อตั้งค่า
                </p>
                {currentTopicGroups.map((g) => {
                  const count = settings.filter((s) => s.setting_group === g).length;
                  const dirty = groupDirtyCount[g] || 0;
                  const isActive = activeGroup === g;
                  const groupLabel = TOPICS[activeTopic]?.groups.length === 1
                    ? TOPICS[activeTopic]?.label
                    : (GROUP_LABELS[g] || g.replace(/_/g, " "));
                  return (
                    <button
                      key={g}
                      type="button"
                      aria-current={isActive ? "true" : undefined}
                      onClick={() => setActiveGroup(g)}
                      style={{
                        display: "flex", alignItems: "center", gap: 10,
                        width: "100%", padding: "10px 12px",
                        border: "none", borderRadius: "var(--cmms-radius)",
                        cursor: "pointer", textAlign: "left",
                        background: isActive ? "var(--cmms-primary-light)" : "transparent",
                        color: isActive ? "var(--cmms-primary)" : "var(--cmms-text-primary)",
                        font: "inherit",
                      }}
                    >
                      <span className={isActive ? "font-bold" : ""}>{groupLabel}</span>
                      {dirty > 0 ? (
                        <span style={{ marginLeft: "auto", fontSize: 11, fontWeight: 700, background: "var(--cmms-warning)", color: "#fff", borderRadius: 999, padding: "2px 8px" }}>
                          {dirty}
                        </span>
                      ) : (
                        <span style={{ marginLeft: "auto", fontSize: 12, color: "var(--cmms-text-muted)" }}>{count}</span>
                      )}
                    </button>
                  );
                })}
              </div>
            </Card>

            {/* Form panel */}
            <Card padding={0}>
              <div className="space-y-5 p-5">
                <VStack gap={1}>
                  <h2 className="text-base font-semibold">
                    {searchRows
                      ? `ผลการค้นหา "${searchQuery.trim()}"`
                      : TOPICS[activeTopic]?.label}
                  </h2>
                  <p className="text-sm text-muted-foreground">
                    {searchRows
                      ? `พบ ${searchRows.length} รายการจากทุกกลุ่ม`
                      : `${TOPICS[activeTopic]?.hint} — มี ${currentRows.length} รายการ`}
                    {changedRows.length > 0 && ` · ยังไม่บันทึก ${changedRows.length} รายการ`}
                  </p>
                </VStack>

                {!searchRows && activeTopic === "company" && activeGroup === "branding" && (
                  <VStack gap={5}>
                    <ThemeSettingsPanel
                      values={form}
                      onChange={(k, v) => setForm((f) => ({ ...f, [k]: v }))}
                      onSave={handleSaveTheme}
                      saving={saving}
                    />
                    <div style={{ borderTop: "1px solid var(--cmms-border)" }} />
                  </VStack>
                )}

                {(searchRows ?? currentRows).length === 0 ? (
                  <p className="text-sm text-muted-foreground">
                    {searchRows ? `ไม่พบการตั้งค่าที่ตรงกับ "${searchQuery.trim()}"` : "ไม่มีรายการตั้งค่าในกลุ่มนี้"}
                  </p>
                ) : (
                  (searchRows ?? currentRows).map((row) => {
                    const meta = KEY_META[row.setting_key] ?? { label: row.setting_key };
                    const isBool = BOOLEAN_KEYS.has(row.setting_key);
                    const isReadonly = READONLY_KEYS.has(row.setting_key);
                    const isSensitive = isSensitiveKey(row.setting_key);
                    const isJson = JSON_KEYS.has(row.setting_key);
                    const selectOptions = SELECT_OPTIONS[row.setting_key];
                    const selectValueMismatch =
                      !!selectOptions &&
                      String(form[row.setting_key] ?? "").trim() !== "" &&
                      !selectOptions.some((o) => o.value === String(form[row.setting_key] ?? ""))
                        ? `ค่าที่บันทึก (${String(form[row.setting_key])}) ไม่ตรงกับตัวเลือกที่รองรับ — dropdown จะแสดง “เลือกค่า…”`
                        : null;
                    const isTextarea = TEXTAREA_KEYS.has(row.setting_key);
                    const isColor = COLOR_KEYS.has(row.setting_key);
                    const isEmail = EMAIL_KEYS.has(row.setting_key);
                    // เตือนเมื่อเบอร์ที่จะแสดงให้ผู้ใช้ถูกกรองออก (placeholder/ว่าง)
                    const phoneValue = String(form[row.setting_key] ?? "");
                    const phoneWarning =
                      row.setting_key === "company_phone"
                        ? !isUsableSupportPhone(phoneValue)
                          ? phoneValue.trim() === ""
                            ? "ว่างอยู่ — ผู้ใช้จะไม่เห็นเบอร์ในหน้าแจ้งซ่อม เว้นแต่จะตั้ง “เบอร์ติดต่อแอดมิน”"
                            : "ผู้ใช้จะไม่เห็นเบอร์นี้ในหน้าแจ้งซ่อม (ระบบกรองค่า placeholder/เบอร์ปลอมออก) จนกว่าจะใส่เบอร์จริงหรือตั้ง “เบอร์ติดต่อแอดมิน”"
                          : null
                        : row.setting_key === "support_phone" && phoneValue.trim() !== "" && !isUsableSupportPhone(phoneValue)
                          ? "ผู้ใช้จะไม่เห็นเบอร์นี้ (ระบบกรองเบอร์ placeholder ออก) และจะกลับไปใช้เบอร์โทรบริษัทแทน"
                          : null;
                    const isLang = row.setting_key === "lang_default";
                    const hexValue = String(form[row.setting_key] ?? "").trim();
                    const hexValid = /^#[0-9a-fA-F]{6}$/.test(hexValue);
                    const defaultValue = defaults[row.setting_key];
                    const canReset = defaultValue !== null && defaultValue !== undefined;
                    const dirty = isSensitive
                      ? Boolean(newSecrets[row.setting_key]?.trim())
                      : isDirty(row);

                    return (
                      <VStack key={row.id} gap={1}>
                        <HStack hAlign="between" vAlign="center" wrap="wrap" gap={2}>
                          <VStack gap={0}>
                            <HStack gap={2} vAlign="center">
                              {isSensitive && <LockClosedIcon className="h-4 w-4 text-[var(--cmms-warning)]" strokeWidth={1.75} aria-hidden="true" />}
                              <span className="font-semibold">{meta.label}</span>
                              {searchRows && (
                                <span className="cmms-andon-chip" style={{ background: "var(--cmms-bg-muted)", color: "var(--cmms-text-secondary)" }}>
                                  {row.setting_group}
                                </span>
                              )}
                              {dirty && (<span className="cmms-status warn"><span className="cmms-status-dot" />ยังไม่บันทึก</span>)}
                            </HStack>
                            <p className="text-sm text-muted-foreground">
                              {meta.hint || row.description || row.setting_key}
                              {isSensitive && " — ค่าปัจจุบันถูกซ่อนไว้เพื่อความปลอดภัย"}
                            </p>
                            {phoneWarning && (
                              <p className="flex items-center gap-1.5 text-sm" style={{ color: "var(--cmms-warning)", fontWeight: 600 }}>
                                <TriangleAlertIcon size={14} strokeWidth={2} /> {phoneWarning}
                              </p>
                            )}
                            {selectValueMismatch && (
                              <p className="flex items-center gap-1.5 text-sm" style={{ color: "var(--cmms-danger)", fontWeight: 600 }}>
                                <TriangleAlertIcon size={14} strokeWidth={2} /> {selectValueMismatch}
                              </p>
                            )}
                          </VStack>
                          {isReadonly && (
                            <span className="cmms-andon-chip" style={{ background: "var(--cmms-bg-muted)", color: "var(--cmms-text-secondary)" }}>
                              อ่านอย่างเดียว
                            </span>
                          )}
                          {isJson && (
                            <span className="cmms-andon-chip" style={{ background: "var(--cmms-bg-muted)", color: "var(--cmms-text-secondary)" }}>
                              JSON
                            </span>
                          )}
                          {canReset && !isReadonly && canManage && (
                                                          <button
                              type="button"
                              title={`รีเซ็ตเป็นค่าเริ่มต้น: ${String(defaultValue).slice(0, 80)}${String(defaultValue).length > 80 ? "…" : ""}`}
                              aria-label={`รีเซ็ตเป็นค่าเริ่มต้น: ${String(defaultValue).slice(0, 80)}`}
                              onClick={() => handleResetDefault(row)}
                              style={{
                                display: "inline-flex", alignItems: "center", gap: 4,
                                padding: "4px 8px", border: "1px solid var(--cmms-border)",
                                borderRadius: 999, background: "var(--cmms-bg-wash)",
                                cursor: "pointer", color: "var(--cmms-text-secondary)",
                                fontSize: 11, fontWeight: 600,
                              }}
                            >
                              <ArrowPathIcon className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
                              รีเซ็ตเริ่มต้น
                            </button>
                          )}
                        </HStack>

                        {isSensitive ? (
                          <VStack gap={1}>
                            <div style={{ fontSize: 13, color: "var(--cmms-text-muted)", background: "var(--cmms-bg-muted)", padding: "8px 12px", borderRadius: 8, border: "1px dashed var(--cmms-border)" }}>
                              {row.is_set
                                ? "•••••••• (ตั้งค่าแล้ว)"
                                : "ยังไม่ได้ตั้งค่า"}
                            </div>
                            <Input
                              label="ป้อนค่าใหม่ (ถ้าต้องการเปลี่ยน)"
                              isLabelHidden
                              type={secretFilled[row.setting_key] ? "text" : "password"}
                              placeholder="เว้นว่าง = ไม่เปลี่ยนค่าเดิม"
                              value={newSecrets[row.setting_key] ?? ""}
                              onChange={(e) => setNewSecrets((f) => ({ ...f, [row.setting_key]: e.target.value }))}
                            />
                          </VStack>
                        ) : isJson ? (
                          <div style={{
                            fontSize: 12, color: "var(--cmms-text-secondary)", background: "var(--cmms-bg-muted)",
                            padding: "10px 12px", borderRadius: 8, border: "1px solid var(--cmms-border)",
                            fontFamily: "'Sarabun', sans-serif", whiteSpace: "pre-wrap", wordBreak: "break-all",
                            maxHeight: 90, overflow: "auto",
                          }}>
                            {String(form[row.setting_key] || "")}
                          </div>
                        ) : isBool ? (
                          <HStack gap={2} vAlign="center" hAlign="between" wrap="wrap">
                            <span
                              className="cmms-andon-chip"
                              style={form[row.setting_key] === "1"
                                ? { background: "var(--cmms-primary-light)", color: "var(--cmms-primary-hover)" }
                                : { background: "var(--cmms-bg-muted)", color: "var(--cmms-text-secondary)" }}
                            >
                              {form[row.setting_key] === "1" ? "เปิดใช้งาน" : "ปิดใช้งาน"}
                            </span>
                            <Switch
                              label={meta.label}
                              isLabelHidden
                              value={form[row.setting_key] === "1"}
                              onChange={(c) => setForm((f) => ({ ...f, [row.setting_key]: c ? "1" : "0" }))}
                            />
                          </HStack>
                        ) : isLang ? (
                          <HStack gap={2} vAlign="center" wrap="wrap">
                            {[
                              { value: "th", label: "ไทย (Thai)", short: "ไทย" },
                              { value: "en", label: "English", short: "EN" },
                            ].map((opt) => {
                              const active = (form[row.setting_key] ?? "th") === opt.value;
                              return (
                                <button
                                  key={opt.value}
                                  type="button"
                                  title={opt.label}
                                  onClick={() => {
                                    setForm((f) => ({ ...f, [row.setting_key]: opt.value }));
                                    setUserLang(opt.value as "th" | "en");
                                  }}
                                  style={{
                                    display: "inline-flex", alignItems: "center", gap: 6,
                                    padding: "7px 16px", borderRadius: 10,
                                    border: active ? "1px solid var(--cmms-primary)" : "1px solid var(--cmms-border)",
                                    background: active ? "var(--cmms-primary)" : "var(--cmms-bg-wash)",
                                    color: active ? "#fff" : "var(--cmms-text-secondary)",
                                    fontSize: 13, fontWeight: 700, cursor: "pointer",
                                    transition: "border-color 150ms ease, background-color 150ms ease, color 150ms ease",
                                  }}
                                >
                                  {opt.short}
                                  <span style={{ fontWeight: 500, opacity: 0.85 }}>{opt.label}</span>
                                </button>
                              );
                            })}
                            <span className="cmms-andon-chip" style={{ background: "var(--cmms-bg-muted)", color: "var(--cmms-text-secondary)" }}>
                              สลับทั้งระบบทันที — บันทึกเพื่อเป็นค่าเริ่มต้นผู้ใช้ใหม่
                            </span>
                          </HStack>
                        ) : selectOptions ? (
                          <Select
                            value={form[row.setting_key] ?? ""}
                            onValueChange={(v) => setForm((f) => ({ ...f, [row.setting_key]: v }))}
                            disabled={isReadonly || !canManage}
                          >
                            <SelectTrigger aria-label={meta.label} className="sm:max-w-xs">
                              <SelectValue placeholder="เลือกค่า…" />
                            </SelectTrigger>
                            <SelectContent>
                              {selectOptions.map((o) => (
                                <SelectItem key={o.value} value={o.value}>{o.label}</SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                        ) : isColor ? (
                          <VStack gap={1}>
                            <HStack gap={2} vAlign="center" wrap="wrap">
                              <input
                                type="color"
                                aria-label={`${meta.label} — เลือกสี`}
                                value={/^#([0-9a-fA-F]{6})$/.test(hexValue) ? hexValue : "#" + "000000"}
                                onChange={(e) => setForm((f) => ({ ...f, [row.setting_key]: e.target.value }))}
                                style={{
                                  width: 42, height: 34, padding: 2, cursor: "pointer",
                                  border: "1px solid var(--cmms-border)", borderRadius: "var(--cmms-radius)",
                                  background: "var(--cmms-bg-wash)",
                                }}
                              />
                              <div style={{ flex: 1, minWidth: 160, maxWidth: 260 }}>
                                <Input
                                  label={meta.label}
                                  isLabelHidden
                                  placeholder="#RRGGBB"
                                  value={String(form[row.setting_key] ?? "").toUpperCase()}
                                  onChange={(e) => setForm((f) => ({ ...f, [row.setting_key]: e.target.value }))}
                                />
                              </div>
                            </HStack>
                            {hexValue === "" ? (
                              <p className="text-sm text-muted-foreground">ต้องเป็นรหัสสี #RRGGBB (6 หลัก)</p>
                            ) : hexValid ? (
                              <p className="text-sm" style={{ color: "var(--cmms-success)" }}>รหัสสีถูกต้อง</p>
                            ) : (
                              <p className="text-sm" style={{ color: "var(--cmms-danger)" }}>รหัสสีไม่ถูกต้อง — ต้องเป็น #RRGGBB (6 หลัก)</p>
                            )}
                          </VStack>
                        ) : isTextarea ? (
                          <Textarea
                            label={meta.label}
                            isLabelHidden
                            value={form[row.setting_key] ?? ""}
                            disabled={isReadonly || !canManage}
                            rows={row.setting_key === "company_address" ? 3 : 2}
                            onChange={(e) => setForm((f) => ({ ...f, [row.setting_key]: e.target.value }))}
                          />
                        ) : (
                          <Input
                            label={meta.label}
                            isLabelHidden
                            type={isEmail ? "email" : "text"}
                            value={form[row.setting_key] ?? ""}
                            disabled={isReadonly || !canManage}
                            onChange={(e) => setForm((f) => ({ ...f, [row.setting_key]: e.target.value }))}
                          />
                        )}
                      </VStack>
                    );
                  })
                )}

                <HStack hAlign="end" wrap="wrap" gap={2}>
                  <Button
                    variant="secondary"
                    disabled={changedRows.length === 0}
                    onClick={() => {
                      setForm(settingFormValues(settings));
                      setNewSecrets({});
                    }}
                  >
                    รีเซ็ตการแก้ไข
                  </Button>
                  <Button
                    variant="secondary"
                    disabled={changedRows.length === 0}
                    onClick={() => setShowDiff(true)}
                  >
                    <ScaleIcon className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
                    {changedRows.length > 0 ? `เปรียบเทียบก่อนบันทึก (${changedRows.length})` : "เปรียบเทียบก่อนบันทึก"}
                  </Button>
                  <Button
                    disabled={changedRows.length === 0}
                    onClick={handleSave}
                  >
                    {saving ? "กำลังบันทึก…" : changedRows.length > 0 ? `บันทึก (${changedRows.length} รายการ)` : "บันทึกการตั้งค่า"}
                  </Button>
                </HStack>
              </div>
            </Card>
          </Grid>
        )}
      </div>

      {/* ═══ Dialog เปรียบเทียบก่อนบันทึก ═══ */}
      <AnimatedDialog open={showDiff} onClose={() => setShowDiff(false)}>
        <div className="space-y-4 p-5">
          <AnimatedDialog.Title className="text-lg font-semibold">เปรียบเทียบก่อนบันทึก ({diffRows.length} รายการ)</AnimatedDialog.Title>
          <p className="text-sm text-muted-foreground">
            ตรวจสอบความแตกต่างระหว่างค่าปัจจุบันในฐานข้อมูล (ซ้าย แดง) กับค่าที่จะบันทึก (ขวา เขียว) ก่อนยืนยัน
          </p>

          {diffRows.length === 0 ? (
            <p className="text-sm text-muted-foreground">ไม่มีการเปลี่ยนแปลงที่ต้องบันทึก</p>
          ) : (
            <VStack gap={2} style={{ maxHeight: 420, overflow: "auto" }}>
              {diffRows.map(({ row, oldVal, newVal }) => {
                const meta = KEY_META[row.setting_key] ?? { label: row.setting_key };
                const changed = oldVal !== newVal;
                return (
                  <Card padding={0} key={row.id}>
                    <div className="space-y-1.5 p-3">
                      <HStack hAlign="between" vAlign="center" wrap="wrap" gap={2}>
                        <HStack gap={2} vAlign="center">
                          {isSensitiveKey(row.setting_key) && <LockClosedIcon className="h-4 w-4 text-[var(--cmms-warning)]" strokeWidth={1.75} aria-hidden="true" />}
                          <span className="text-sm font-bold">{meta.label}</span>
                          <span className="cmms-andon-chip" style={{ background: "var(--cmms-bg-muted)", color: "var(--cmms-text-secondary)" }}>
                            {row.setting_group}
                          </span>
                        </HStack>
                        <span className="font-mono text-sm text-muted-foreground">
                          {row.setting_key}
                        </span>
                      </HStack>
                      <div className="flex flex-wrap items-stretch gap-2">
                        <div style={{ flex: 1, minWidth: 200, borderRadius: 8, border: "1px solid var(--cmms-danger-light)", background: "var(--cmms-danger-light)", padding: "8px 10px" }}>
                          <p className="text-sm font-bold" style={{ color: "var(--cmms-danger)" }}>ก่อนแก้</p>
                          <p className="whitespace-pre-wrap font-mono text-sm break-all" style={{ color: "var(--cmms-danger-dark)" }}>
                            {valuePreview(row, oldVal)}
                          </p>
                        </div>
                        <div style={{ flex: 1, minWidth: 200, borderRadius: 8, border: "1px solid var(--cmms-success-light)", background: "var(--cmms-success-light)", padding: "8px 10px" }}>
                          <p className="text-sm font-bold" style={{ color: "var(--cmms-success-dark)" }}>หลังแก้</p>
                          <p className="whitespace-pre-wrap font-mono text-sm break-all" style={{ color: "var(--cmms-success-deep)" }}>
                            {valuePreview(row, newVal)}
                          </p>
                        </div>
                      </div>
                      {!changed && (
                        <p className="text-sm text-muted-foreground">คีย์ลับไม่ได้เปลี่ยน — จะคงค่าเดิม</p>
                      )}
                    </div>
                  </Card>
                );
              })}
            </VStack>
          )}

          <HStack hAlign="end" wrap="wrap" gap={2}>
            <Button variant="secondary" onClick={() => setShowDiff(false)}>
              ปิด
            </Button>
            <Button disabled={diffRows.length === 0} onClick={handleSave}>
              {saving ? "กำลังบันทึก…" : `ยืนยันและบันทึก (${diffRows.length} รายการ)`}
            </Button>
          </HStack>
        </div>
      </AnimatedDialog>

      {/* ═══ Dialog ประวัติการแก้ไข (audit log) ═══ */}
      <AnimatedDialog open={showAudit} onClose={() => setShowAudit(false)}>
        <div className="space-y-4 p-5">
          <AnimatedDialog.Title className="text-lg font-semibold">ประวัติการแก้ไขการตั้งค่า ({auditRows.length} รายการ)</AnimatedDialog.Title>
          <p className="text-sm text-muted-foreground">
            บันทึกทุกครั้งที่ค่ามีการเปลี่ยนแปลง — ใคร แก้ key ไหน เมื่อไหร่ จากค่าเดิมเป็นค่าใหม่
          </p>

          {auditLoading ? (
            <HStack hAlign="center" gap={2}>
              <Spinner size={16} />
              <span className="text-sm text-muted-foreground">กำลังโหลดประวัติ…</span>
            </HStack>
          ) : auditRows.length === 0 ? (
            <p className="text-sm text-muted-foreground">ยังไม่มีประวัติการแก้ไข — บันทึกการตั้งค่าครั้งถัดไปจะปรากฏที่นี่</p>
          ) : (
            <VStack gap={2} style={{ maxHeight: 460, overflow: "auto" }}>
              {auditRows.map((a) => {
                const meta = KEY_META[a.setting_key] ?? { label: a.setting_key };
                const fakeRow = { id: 0, setting_key: a.setting_key } as SettingRow;
                return (
                  <Card padding={0} key={a.id}>
                    <div className="space-y-1.5 p-3">
                      <HStack hAlign="between" vAlign="center" wrap="wrap" gap={2}>
                        <HStack gap={2} vAlign="center">
                          <span className="text-sm font-bold">{meta.label}</span>
                          {isSensitiveKey(a.setting_key) && <LockClosedIcon className="h-4 w-4 text-[var(--cmms-warning)]" strokeWidth={1.75} aria-hidden="true" />}
                          <span className="font-mono text-sm text-muted-foreground">{a.setting_key}</span>
                        </HStack>
                        <span className="text-sm text-muted-foreground">
                          {a.user_name || "ผู้ใช้ระบบ"} · {relativeTime(a.created_at)} ({String(a.created_at).slice(0, 16)})
                        </span>
                      </HStack>
                      <div className="flex flex-wrap items-stretch gap-2">
                        <div style={{ flex: 1, minWidth: 180, borderRadius: 8, border: "1px solid var(--cmms-danger-light)", background: "var(--cmms-danger-light)", padding: "8px 10px" }}>
                          <p className="text-sm font-bold" style={{ color: "var(--cmms-danger)" }}>จาก</p>
                          <p className="whitespace-pre-wrap font-mono text-sm break-all" style={{ color: "var(--cmms-danger-dark)" }}>
                            {valuePreview(fakeRow, a.old_value ?? "")}
                          </p>
                        </div>
                        <div style={{ flex: 1, minWidth: 180, borderRadius: 8, border: "1px solid var(--cmms-success-light)", background: "var(--cmms-success-light)", padding: "8px 10px" }}>
                          <p className="text-sm font-bold" style={{ color: "var(--cmms-success-dark)" }}>เป็น</p>
                          <p className="whitespace-pre-wrap font-mono text-sm break-all" style={{ color: "var(--cmms-success-deep)" }}>
                            {valuePreview(fakeRow, a.new_value ?? "")}
                          </p>
                        </div>
                      </div>
                    </div>
                  </Card>
                );
              })}
            </VStack>
          )}

          <HStack hAlign="end">
            <Button variant="secondary" onClick={() => setShowAudit(false)}>
              ปิด
            </Button>
          </HStack>
        </div>
      </AnimatedDialog>
          </div>
    </>
  );
}
