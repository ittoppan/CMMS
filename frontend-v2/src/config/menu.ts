// src/config/menu.ts
// เมนูเดียวของ frontend-v2 (UX_SPEC หมวด 3.2)
// แต่ละรายการระบุ module + action ที่ต้องมีสิทธิ์ view
// ready = true เมื่อหน้านั้นสร้างแล้ว; ready=false ห้ามแสดงให้ผู้ใช้เห็น

export interface MenuItem {
  key: string;
  label: string;
  href: string;
  module: string | null; // null = แสดงเมื่อ login แล้ว (ไม่เช็ค module)
  action: string;
  ready: boolean;
}

export const MENU: MenuItem[] = [
  { key: "home", label: "หน้าแรก", href: "/home", module: "dashboard", action: "view", ready: true },
  { key: "repair", label: "งานซ่อม", href: "/repair", module: "repair", action: "view", ready: true },
  { key: "pm", label: "บำรุงรักษา", href: "/pm_am", module: "pm_am", action: "view", ready: true },
  { key: "spare", label: "อะไหล่", href: "/spare_parts", module: "spare_parts", action: "view", ready: true },
  { key: "asset", label: "เครื่องจักร", href: "/asset_registry", module: "asset_registry", action: "view", ready: true },
  { key: "report", label: "รายงานและวิเคราะห์", href: "/reports", module: "report", action: "view", ready: false },
  { key: "settings", label: "ตั้งค่า", href: "/settings", module: "settings", action: "view", ready: false },
];

export const MENU_MODULES: string[] = Array.from(
  new Set(MENU.map((m) => m.module).filter((m): m is string => !!m))
);
