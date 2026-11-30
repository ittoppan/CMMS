"use client";

import { useEffect, useState } from "react";

/**
 * อ่าน breakpoint ฝั่ง client อย่างปลอดภัยกับ hydration
 * - ก่อน hydrate: hydrated = false (SSR กับ client render แรกตรงกัน)
 * - หลัง hydrate: isWide = viewport >= minWidth และอัปเดตเมื่อ resize
 *
 * ใช้กับหน้าที่มีทั้ง desktop table และ mobile card ที่ซ่อนกันด้วย CSS:
 * ฝั่งที่มองไม่เห็นจะถูกทำเครื่องหมาย inert + aria-hidden เพิ่มจาก display:none
 * เพื่อไม่ให้ screen reader และ keyboard เข้าถึงได้ แม้มี CSS อื่นทับ display
 */
export function useResponsiveView(minWidth: number) {
  const [hydrated, setHydrated] = useState(false);
  const [isWide, setIsWide] = useState(false);

  useEffect(() => {
    const mq = window.matchMedia(`(min-width: ${minWidth}px)`);
    const update = () => setIsWide(mq.matches);
    update();
    mq.addEventListener("change", update);
    setHydrated(true);
    return () => mq.removeEventListener("change", update);
  }, [minWidth]);

  return { hydrated, isWide };
}
