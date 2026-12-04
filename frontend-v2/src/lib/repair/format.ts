export { formatDateTime, formatMoney } from "@/lib/format";

export const CONTAMINATE_OPTIONS = [
  { value: "not_checked", label: "ยังไม่ตรวจ" },
  { value: "clean", label: "ไม่พบการปนเปื้อน (ผ่าน)" },
  { value: "contaminated", label: "พบการปนเปื้อน" },
  { value: "not_applicable", label: "ไม่เกี่ยวข้องกับงานนี้" },
] as const;

export function contaminateLabel(value: string | null | undefined): string {
  if (!value) return "ยังไม่ตรวจ";
  return CONTAMINATE_OPTIONS.find((o) => o.value === value)?.label ?? value;
}

/** Splits the pipe-separated path columns written by the legacy repair form. */
export function splitPaths(value: string | null | undefined): string[] {
  if (!value) return [];
  return value
    .split("|")
    .map((p) => p.trim())
    .filter(Boolean);
}
