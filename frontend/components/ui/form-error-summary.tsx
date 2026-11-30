"use client";

import { cn } from "@/lib/cn";

export interface FormErrorItem {
  /** id ของ control ปลายทาง (ใช้ทั้งลิงก์และโฟกัส) */
  id: string;
  message: string;
}

/**
 * FormErrorSummary — สรุป error ระดับฟอร์ม
 * - role="alert" + aria-live="assertive" → screen reader ประกาศทันทีเมื่อมี error
 * - แต่ละรายการเป็นลิงก์ไปยัง field จริง (กดแล้วโฟกัส field นั้น)
 * ไม่แย่งโฟกัสเอง: ผู้เรียกเป็นคนเลือก field แรกที่ผิดผ่าน focusFirstInvalid()
 */
export function FormErrorSummary({
  items,
  title = "กรุณาตรวจสอบข้อมูลที่กรอก",
  className,
}: {
  items: FormErrorItem[];
  title?: string;
  className?: string;
}) {
  if (items.length === 0) return null;

  return (
    <div
      role="alert"
      aria-live="assertive"
      aria-atomic="true"
      className={cn(
        "rounded-[var(--cmms-radius)] border border-[var(--cmms-danger)]/30 bg-[var(--cmms-danger-light)] p-4 text-sm",
        className
      )}
    >
      <p className="font-semibold text-[var(--cmms-danger)]">{title}</p>
      <ul className="mt-2 list-disc space-y-1 pl-5">
        {items.map((item) => (
          <li key={item.id}>
            <a
              href={`#${item.id}`}
              className="underline underline-offset-2 hover:no-underline"
              onClick={(event) => {
                event.preventDefault();
                const el = document.getElementById(item.id);
                el?.focus();
                el?.scrollIntoView({ block: "center", behavior: "smooth" });
              }}
            >
              {item.message}
            </a>
          </li>
        ))}
      </ul>
    </div>
  );
}
