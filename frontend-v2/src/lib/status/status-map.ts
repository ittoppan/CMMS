// src/lib/status/status-map.ts
// Mapping ค่าสถานะจริงจาก API (repair.php, pm_am.php, supervisor_core.php, ฯลฯ)
// ลง 5 กลุ่มสีกลางตาม UX_SPEC.md หมวด 5

export type StatusGroupKey = "new" | "in_progress" | "waiting" | "done" | "critical";

export interface StatusGroup {
  key: StatusGroupKey;
  label: string; // ชื่อกลุ่ม (ไทย)
  color: "default" | "processing" | "warning" | "success" | "error";
  // สี hex สำหรับใช้ในจุดที่ไม่ใช้ antd Tag (เช่น chart)
  hex: string;
  icon: string; // ชื่อ icon (Ant Design) ที่แนะนำ
}

export const STATUS_GROUPS: Record<StatusGroupKey, StatusGroup> = {
  new: {
    key: "new",
    label: "ใหม่/รอ",
    color: "default",
    hex: "#8c8c8c",
    icon: "ClockCircleOutlined",
  },
  in_progress: {
    key: "in_progress",
    label: "กำลังดำเนินการ",
    color: "processing",
    hex: "#1677ff",
    icon: "SyncOutlined",
  },
  waiting: {
    key: "waiting",
    label: "รอ (อะไหล่/อนุมัติ/ตรวจรับ)",
    color: "warning",
    hex: "#faad14",
    icon: "PauseCircleOutlined",
  },
  done: {
    key: "done",
    label: "เสร็จ/ปิด",
    color: "success",
    hex: "#52c41a",
    icon: "CheckCircleOutlined",
  },
  critical: {
    key: "critical",
    label: "ยกเลิก/เลยกำหนด/วิกฤต",
    color: "error",
    hex: "#ff4d4f",
    icon: "CloseCircleOutlined",
  },
};

// ค่าสถานะจริง -> กลุ่ม
const STATUS_TO_GROUP: Record<string, StatusGroupKey> = {
  // ใหม่/รอ
  draft: "new",
  open: "new",
  acknowledged: "new",
  pending: "new",
  pending_approval: "new",
  pending_review: "new",
  requested: "new",
  unassigned: "new",
  // กำลังดำเนินการ
  approved: "in_progress",
  assigned: "in_progress",
  accepted: "in_progress",
  in_progress: "in_progress",
  active: "in_progress",
  resolved: "in_progress",
  partial: "in_progress",
  // รอ (อะไหล่/อนุมัติ/ตรวจรับ)
  paused: "waiting",
  waiting_parts: "waiting",
  pending_parts: "waiting",
  waiting_external: "waiting",
  waiting_approval: "waiting",
  pending_verification: "waiting",
  waiting: "waiting",
  verification: "waiting",
  // เสร็จ/ปิด
  completed: "done",
  verified: "done",
  closed: "done",
  done: "done",
  skipped: "done",
  superseded_partially: "done",
  obsolete: "done",
  archived: "done",
  // ยกเลิก/เลยกำหนด/วิกฤต
  cancelled: "critical",
  rejected: "critical",
  overdue: "critical",
  expired: "critical",
  // scan statuses
  superseded: "done",
};

// ป้ายกำกับภาษาไทย (ถ้าไม่มีจะแปลง underscore -> space + capitalize)
const STATUS_LABELS: Record<string, string> = {
  draft: "ร่าง",
  open: "เปิด",
  acknowledged: "รับทราบ",
  pending: "รอ",
  pending_approval: "รอการอนุมัติ",
  pending_review: "รอตรวจสอบ",
  requested: "ร้องขอ",
  unassigned: "ยังไม่มอบหมาย",
  approved: "อนุมัติแล้ว",
  assigned: "มอบหมายแล้ว",
  accepted: "รับงานแล้ว",
  in_progress: "กำลังดำเนินการ",
  active: "ใช้งาน",
  resolved: "แก้ไขแล้ว",
  partial: "บางส่วน",
  paused: "หยุดชั่วคราว",
  waiting_parts: "รออะไหล่",
  pending_parts: "รออะไหล่",
  waiting_external: "รอภายนอก",
  waiting_approval: "รอการอนุมัติ",
  pending_verification: "รอตรวจรับ",
  waiting: "รอ",
  verification: "รอตรวจรับ",
  completed: "เสร็จ",
  verified: "ตรวจรับแล้ว",
  closed: "ปิด",
  done: "เสร็จ",
  skipped: "ข้าม",
  cancelled: "ยกเลิก",
  rejected: "ปฏิเสธ",
  overdue: "เลยกำหนด",
  expired: "หมดอายุ",
};

export function normalizeStatus(status?: string | null): string {
  return String(status ?? "")
    .trim()
    .toLowerCase();
}

export function getStatusGroup(status?: string | null): StatusGroupKey {
  const key = normalizeStatus(status);
  return STATUS_TO_GROUP[key] ?? "new";
}

export function getStatusGroupInfo(status?: string | null): StatusGroup {
  return STATUS_GROUPS[getStatusGroup(status)];
}

export function getStatusLabel(status?: string | null): string {
  const key = normalizeStatus(status);
  if (!key) return "-";
  if (STATUS_LABELS[key]) return STATUS_LABELS[key];
  return key.replace(/_/g, " ");
}

// ความเร่งด่วน (priority) — ชุดสี/สัญลักษณ์แยกจากสถานะ
export type PriorityKey = "low" | "normal" | "medium" | "high" | "critical" | "urgent";

export interface PriorityConfig {
  key: PriorityKey;
  label: string;
  color: "default" | "processing" | "warning" | "error";
  hex: string;
  icon: string; // Ant Design icon name
}

export const PRIORITY_CONFIG: Record<PriorityKey, PriorityConfig> = {
  low: { key: "low", label: "ต่ำ", color: "default", hex: "#8c8c8c", icon: "ArrowDownOutlined" },
  normal: { key: "normal", label: "ปกติ", color: "default", hex: "#595959", icon: "MinusOutlined" },
  medium: { key: "medium", label: "ปานกลาง", color: "processing", hex: "#1677ff", icon: "ArrowRightOutlined" },
  high: { key: "high", label: "สูง", color: "warning", hex: "#fa8c16", icon: "ExclamationCircleOutlined" },
  critical: { key: "critical", label: "วิกฤต", color: "error", hex: "#ff4d4f", icon: "FireOutlined" },
  urgent: { key: "urgent", label: "เร่งด่วน", color: "error", hex: "#cf1322", icon: "WarningFilled" },
};

const PRIORITY_ALIASES: Record<string, PriorityKey> = {
  "": "normal",
  normal: "normal",
  medium: "medium",
  low: "low",
  high: "high",
  critical: "critical",
  urgent: "urgent",
  "1": "low",
  "2": "medium",
  "3": "high",
  "4": "critical",
};

export function normalizePriority(priority?: string | number | null): PriorityKey {
  const key = String(priority ?? "")
    .trim()
    .toLowerCase();
  return PRIORITY_ALIASES[key] ?? (key as PriorityKey) ?? "normal";
}

export function getPriorityConfig(priority?: string | number | null): PriorityConfig {
  const key = normalizePriority(priority);
  return PRIORITY_CONFIG[key] ?? PRIORITY_CONFIG.normal;
}
