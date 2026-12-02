"use client";

import { EmployeeAvatar } from "@/components/ui/employee-avatar";
import { assetUrl } from "@/lib/utils";
import { cn } from "@/lib/cn";

export interface TeamMember {
  id: number | string;
  name: string;
  /** path รูปโปรไฟล์ (avatars/…) — ถ้าไม่มีจะแสดงอักษรย่อ */
  avatar?: string | null;
}

/**
 * ชุด avatar ทีมซ่อมร่วม (ซ้อนเหลื่อม) — หน้าตาเดียวกับคอลัมน์ผู้รับผิดชอบของ /repair/assign
 * ใช้ในตารางเพื่อให้เห็นว่าใครอยู่ในทีมโดยไม่ต้องเปิดใบงาน
 * (แสดง 3 คนแรก + ชิป "+N" พร้อม tooltip ชื่อทุกคน)
 */
export function TeamAvatarStack({
  members,
  size = 24,
  max = 3,
  className,
  label = "ทีมซ่อมร่วม",
}: {
  members?: TeamMember[] | null;
  size?: 24 | 28 | 32;
  max?: number;
  className?: string;
  label?: string;
}) {
  const list = (members || []).filter((m) => m && m.name);
  if (list.length === 0) return null;

  const shown = list.slice(0, max);
  const rest = list.length - shown.length;
  const names = list.map((m) => m.name).join(", ");

  return (
    <span
      className={cn("inline-flex items-center gap-1", className)}
      role="group"
      aria-label={`${label} ${list.length} คน: ${names}`}
    >
      <span className="flex -space-x-2">
        {shown.map((m) => (
          <span
            key={m.id}
            title={m.name}
            className="relative inline-flex rounded-full ring-2 ring-[var(--cmms-bg-card)]"
          >
            <EmployeeAvatar
              name={m.name}
              photoUrl={m.avatar ? assetUrl(m.avatar) : null}
              size={size}
            />
          </span>
        ))}
      </span>
      {rest > 0 && (
        <span
          className="cmms-andon-chip"
          style={{
            background: "var(--cmms-primary-light)",
            color: "var(--cmms-primary)",
            fontSize: "0.75rem",
            padding: "2px 8px",
          }}
          title={list.slice(max).map((m) => m.name).join(", ")}
        >
          +{rest}
        </span>
      )}
    </span>
  );
}
