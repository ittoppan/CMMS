// src/config/user-groups.ts
// Mapping role -> UX group G1-G7 (UX_SPEC หมวด 1)
// กลุ่มเป็นการจัดหน้าตา UX เท่านั้น; สิทธิ์จริงยังตัดสินที่ API/permission matrix

export type UserGroup = "G1" | "G2" | "G3" | "G4" | "G5" | "G6" | "G7";

export interface UserGroupInfo {
  group: UserGroup;
  label: string;
}

const GROUP_LABEL: Record<UserGroup, string> = {
  G1: "G1 ผู้แจ้งซ่อม",
  G2: "G2 ช่าง",
  G3: "G3 หัวหน้างาน",
  G4: "G4 ผู้บริหารงานซ่อม",
  G5: "G5 เจ้าหน้าที่/คลัง",
  G6: "G6 ผู้ดูข้อมูล",
  G7: "G7 ผู้ดูแลระบบ",
};

export function groupLabel(g: UserGroup): string {
  return GROUP_LABEL[g];
}

/**
 * แปลง role เป็นกลุ่ม G1-G7
 * - role อาจเป็น role_id (number) หรือ role_name (string)
 * - Officer-Read resolve ด้วยชื่อ role (role_id อาจต่างกันในแต่ละ DB)
 */
export function getUserGroup(role: number | string, roleName?: string): UserGroup {
  const name = (roleName || (typeof role === "string" ? role : "")).trim();

  // resolve by name first for Officer-Read (role_id ไม่แน่นอน)
  if (name === "Officer-Read") return "G6";

  const id = typeof role === "number" ? role : Number(role);

  switch (id) {
    case 9: // User
    case 4: // Operator
      return "G1";
    case 3: // Operate
      return "G2";
    case 7: // Foreman
      return "G3";
    case 2: // Manager
    case 6: // Asst.Manager
      return "G4";
    case 8: // Officer
      return "G5";
    case 5: // Viewer
      return "G6";
    case 1: // Admin
      return "G7";
    default:
      break;
  }

  // fallback by name
  const lower = name.toLowerCase();
  if (lower === "admin") return "G7";
  if (lower === "manager" || lower === "asst.manager" || lower === "asst manager") return "G4";
  if (lower === "operate" || lower === "technician") return "G2";
  if (lower === "operator") return "G1";
  if (lower === "foreman") return "G3";
  if (lower === "officer") return "G5";
  if (lower === "viewer") return "G6";
  if (lower === "user") return "G1";
  return "G6";
}
