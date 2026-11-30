/**
 * ตัวช่วยจัดการ error ราย field ของฟอร์มที่ validate ด้วยมือ
 */

export type FieldErrors = Record<string, string>;

/** คืน id ของ field แรกที่มี error ตามลำดับที่กำหนด */
export function firstFieldErrorId(errors: FieldErrors, order: string[]): string | undefined {
  return order.find((id) => Boolean(errors[id]));
}

/**
 * โฟกัส field แรกที่ผิดหลัง render รอบถัดไป
 * (เรียกหลัง setFieldErrors เพื่อให้ aria-invalid/aria-describedby ถูกใส่แล้ว)
 */
export function focusFirstInvalid(ids: string[]): void {
  if (typeof window === "undefined") return;

  window.requestAnimationFrame(() => {
    for (const id of ids) {
      const el = document.getElementById(id);
      if (el instanceof HTMLElement) {
        el.focus({ preventScroll: true });
        el.scrollIntoView({ block: "center", behavior: "smooth" });
        return;
      }
    }
  });
}

/** แปลง fieldErrors เป็นรายการสำหรับ FormErrorSummary ตามลำดับ field */
export function toErrorItems(
  errors: FieldErrors,
  order: string[]
): { id: string; message: string }[] {
  return order
    .filter((id) => Boolean(errors[id]))
    .map((id) => ({ id, message: errors[id] }));
}
