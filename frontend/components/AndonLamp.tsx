"use client";

/**
 * AndonLamp — เสาไฟสัญญาณแบบโรงงาน (Andon tower)
 * โคมแดง/เหลือง/เขียวเรียงกัน — หลอดที่ "ติด" จะเรืองแสง + กระพริบ (เฉพาะแดง)
 * มาจากของจริงบนหัวเครื่องจักร: เขียว = พร้อมใช้งาน, เหลือง = ต้องดูแล, แดง = หยุดทำงาน
 */
export type AndonStatus = "ok" | "warn" | "down" | "idle";

const LABELS: Record<AndonStatus, string> = {
  ok: "พร้อมใช้งาน",
  warn: "ต้องดูแล",
  down: "หยุดทำงาน",
  idle: "ไม่มีการทำงาน",
};

export default function AndonLamp({
  status = "idle",
  size = "md",
  showLabel = false,
  decorative = false,
  label,
}: {
  status?: AndonStatus;
  size?: "sm" | "md" | "lg";
  showLabel?: boolean;
  /** ข้อความสถานะเฉพาะโดเมน (override ป้าย generic พร้อมใช้งาน/ไม่มีการทำงาน) */
  label?: string;
  /** ซ่อนจาก screen reader เมื่อมีข้อความสถานะอยู่ข้าง ๆ แล้ว */
  decorative?: boolean;
}) {
  const px = size === "sm" ? 6 : size === "lg" ? 12 : 9;
  const text = label || LABELS[status];
  const gap = size === "sm" ? 2 : 3;
  return (
    <span
      className={`cmms-andon lit-${status}`}
      role={decorative ? undefined : "img"}
      aria-label={decorative ? undefined : `สถานะ: ${text}`}
      aria-hidden={decorative || undefined}
      title={decorative ? undefined : text}
      style={showLabel ? { flexDirection: "row", alignItems: "center", gap: 8, padding: "4px 10px 4px 6px" } : undefined}
    >
      <span
        className="cmms-andon-lamp down"
        style={{ width: px, height: px }}
      />
      <span
        className="cmms-andon-lamp warn"
        style={{ width: px, height: px, marginTop: gap }}
      />
      <span
        className="cmms-andon-lamp ok"
        style={{ width: px, height: px, marginTop: gap }}
      />
      {showLabel && (
        <span style={{ fontSize: "0.72rem", fontWeight: 600, color: "inherit" }}>
          {text}
        </span>
      )}
    </span>
  );
}
