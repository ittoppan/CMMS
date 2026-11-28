"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { apiFetch } from "@/lib/api";
import {
  SESSION_STATUS_PATH,
  loginPathForErrorCode,
  responseErrorCode,
  type SessionStatus,
} from "@/lib/session";

// เตือนก่อนหมดอายุ 5 นาที (ถ้า timeout สั้นกว่านั้น เตือนที่ครึ่งทาง)
const WARN_BEFORE_MS = 5 * 60 * 1000;
const MIN_WARN_MS = 30 * 1000;
// ต่ออายุได้ไม่เกิน 1 ครั้ง/นาที แม้ผู้ใช้จะขยับเมาส์/พิมพ์ตลอดเวลา
const TOUCH_THROTTLE_MS = 60 * 1000;
const EXPIRY_RECHECK_MS = 30 * 1000;
const TICK_MS = 1000;

function warnLeadMs(timeoutMs: number): number {
  if (!Number.isFinite(timeoutMs) || timeoutMs <= 0) return 0;
  return Math.min(WARN_BEFORE_MS, Math.max(MIN_WARN_MS, Math.floor(timeoutMs / 2)));
}

function formatRemaining(ms: number): string {
  const totalSeconds = Math.max(0, Math.ceil(ms / 1000));
  const mins = Math.floor(totalSeconds / 60);
  const secs = totalSeconds % 60;
  if (mins <= 0) return `${secs} วินาที`;
  return `${mins} นาที ${secs} วินาที`;
}

/**
 * SessionExpiryGuard — เตือนก่อน idle session หมดอายุ + ต่ออายุเมื่อผู้ใช้ยัง active
 *
 * - อ่าน timeout/เวลาที่เหลือจาก /api/v1/session.php (สิทธิ์ของผู้ใช้เอง)
 * - ผู้ใช้คลิก/พิมพ์/ขยับเมาส์ → keep-alive (throttle 1 นาที)
 * - เหลือ ≤ 5 นาที → แสดงแบนเนอร์พร้อมปุ่มต่ออายุ
 * - ถึงเวลา → ตรวจกับ server ก่อน; ถ้าหมดอายุจริง apiFetch จะพาไป /login?error=session_expired
 */
export default function SessionExpiryGuard() {
  const [expiresAt, setExpiresAt] = useState<number | null>(null);
  const [timeoutMs, setTimeoutMs] = useState(0);
  const [now, setNow] = useState(() => Date.now());
  const [renewing, setRenewing] = useState(false);
  const inFlightRef = useRef(false);
  const lastTouchRef = useRef(0);
  const lastVerifyRef = useRef(0);

  const loadStatus = useCallback(async (): Promise<boolean> => {
    if (inFlightRef.current) return false;
    inFlightRef.current = true;
    try {
      const res = await apiFetch(SESSION_STATUS_PATH, { cache: "no-store" });
      if (res.status === 401) {
        const code = await responseErrorCode(res);
        window.location.assign(loginPathForErrorCode(code));
        return false;
      }
      if (!res.ok) return false;

      const data = (await res.json()) as SessionStatus;
      if (!data?.success) return false;

      const mins = Number(data.timeout_mins ?? 0);
      const seconds = data.expires_in_seconds;
      if (mins > 0 && seconds !== null && Number.isFinite(Number(seconds))) {
        const t = Date.now();
        setTimeoutMs(mins * 60 * 1000);
        setExpiresAt(t + Math.max(0, Number(seconds)) * 1000);
        setNow(t);
        lastTouchRef.current = t;
      } else {
        // timeout ปิดอยู่ — ไม่มีอะไรต้องเตือน/ต่ออายุ
        setTimeoutMs(0);
        setExpiresAt(null);
      }
      return true;
    } catch {
      return false;
    } finally {
      inFlightRef.current = false;
    }
  }, []);

  // สถานะเริ่มต้น (request นี้ต่ออายุ session ให้เองผ่าน requireLogin)
  useEffect(() => {
    void loadStatus();
  }, [loadStatus]);

  // ผู้ใช้ยัง active → ต่ออายุเป็นระยะ; idle จริงจึงปล่อยให้หมดอายุ
  useEffect(() => {
    const onActivity = () => {
      const t = Date.now();
      if (t - lastTouchRef.current < TOUCH_THROTTLE_MS) return;
      lastTouchRef.current = t;
      void loadStatus();
    };

    const events: (keyof WindowEventMap)[] = [
      "pointerdown",
      "keydown",
      "mousemove",
      "scroll",
      "touchstart",
    ];
    for (const event of events) {
      window.addEventListener(event, onActivity, { passive: true });
    }
    return () => {
      for (const event of events) {
        window.removeEventListener(event, onActivity);
      }
    };
  }, [loadStatus]);

  // นับถอยหลัง + ตรวจกับ server เมื่อถึงเวลา (กัน redirect ผิดถ้ามี request อื่นต่ออายุไปแล้ว)
  useEffect(() => {
    if (expiresAt === null) return;
    const id = window.setInterval(() => {
      const t = Date.now();
      setNow(t);
      if (t >= expiresAt && t - lastVerifyRef.current >= EXPIRY_RECHECK_MS) {
        lastVerifyRef.current = t;
        void loadStatus();
      }
    }, TICK_MS);
    return () => window.clearInterval(id);
  }, [expiresAt, loadStatus]);

  const handleRenew = async () => {
    setRenewing(true);
    try {
      await loadStatus();
    } finally {
      setRenewing(false);
    }
  };

  if (expiresAt === null || timeoutMs <= 0) return null;

  const remainingMs = Math.max(0, expiresAt - now);
  if (remainingMs > warnLeadMs(timeoutMs)) return null;

  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-20 z-[80] flex justify-center px-4 lg:bottom-6">
      <Alert
        variant="warning"
        className="pointer-events-auto w-full max-w-xl shadow-lg"
        title="เซสชันใกล้หมดอายุ"
        description={
          remainingMs > 0
            ? `หากไม่มีการใช้งาน ระบบจะออกจากระบบในอีก ${formatRemaining(remainingMs)}`
            : "กำลังตรวจสอบสถานะเซสชันกับเซิร์ฟเวอร์…"
        }
        action={
          <Button size="md" loading={renewing} loadingText="กำลังต่ออายุ…" onClick={handleRenew}>
            ต่ออายุเซสชัน
          </Button>
        }
      />
    </div>
  );
}
