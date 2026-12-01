"use client";

import { useEffect, useId, useRef, useState, type PointerEvent as ReactPointerEvent } from "react";
import { cn } from "@/lib/cn";

export interface SignatureFieldProps {
  /** data URL ของลายเซ็น (ค่าเดิมที่ส่งไป API) */
  value: string;
  onChange: (value: string) => void;
  label?: string;
  hint?: string;
  error?: string;
  required?: boolean;
  disabled?: boolean;
  /** แสดงช่องพิมพ์ชื่อแทนการวาด สำหรับผู้ไม่สะดวกใช้เมาส์/นิ้ว */
  allowTypedName?: boolean;
  typedNameLabel?: string;
  id?: string;
  className?: string;
  canvasWidth?: number;
  canvasHeight?: number;
}

/**
 * SignatureField — พื้นที่วาดลายเซ็นมาตรฐาน
 * - group label ด้วย <fieldset>/<legend> (อ่านชื่อกลุ่มก่อนเข้าพื้นที่วาด)
 * - canvas ผูก aria-labelledby + aria-describedby (hint/error/status)
 * - live region บอกสถานะ ยังไม่ได้ลงนาม / กำลังลงนาม / ลงนามแล้ว / ล้างแล้ว
 * - value/onChange เป็น data URL เหมือนเดิม (ไม่กระทบ payload)
 */
export function SignatureField({
  value,
  onChange,
  label = "ลายเซ็นผู้รับมอบงาน (วาดด้วยเมาส์/นิ้ว)",
  hint = "ใช้เมาส์ นิ้ว หรือปากกาวาดลายเซ็นในช่อง",
  error,
  required,
  disabled,
  allowTypedName = false,
  typedNameLabel = "หรือพิมพ์ชื่อ-นามสกุลแทนการวาด",
  id,
  className,
  canvasWidth = 280,
  canvasHeight = 90,
}: SignatureFieldProps) {
  const autoId = useId();
  const baseId = id ?? `signature-${autoId}`;
  const labelId = `${baseId}-label`;
  const hintId = hint ? `${baseId}-hint` : undefined;
  const errorId = error ? `${baseId}-error` : undefined;
  const statusId = `${baseId}-status`;

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const drawingRef = useRef(false);
  const strokeDrawnRef = useRef(false);
  const lastEmitRef = useRef("");
  const typedDebounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [status, setStatus] = useState(value ? "ลงนามแล้ว" : "ยังไม่ได้ลงนาม");
  const [typedName, setTypedName] = useState("");

  const describedBy = [hintId, errorId, statusId].filter(Boolean).join(" ");

  // แสดงลายเซ็นเดิมเมื่อ value ถูกโหลดจากภายนอก และล้าง canvas เมื่อ value ว่าง
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    // ค่าที่ component เพิ่ง emit เอง (วาด/ล้าง) — handler ตั้งสถานะไว้แล้ว
    if (value === lastEmitRef.current) return;

    if (!value) {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      setTypedName("");
      setStatus("ยังไม่ได้ลงนาม");
      return;
    }

    const img = new Image();
    img.onload = () => {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      const scale = Math.min(canvas.width / img.width, canvas.height / img.height);
      const w = img.width * scale;
      const h = img.height * scale;
      ctx.drawImage(img, (canvas.width - w) / 2, (canvas.height - h) / 2, w, h);
      setStatus("ลงนามแล้ว");
    };
    img.src = value;
  }, [value]);

  // ล้าง debounce timer เมื่อ unmount
  useEffect(() => {
    return () => {
      if (typedDebounceRef.current) clearTimeout(typedDebounceRef.current);
    };
  }, []);

  const pointFromEvent = (event: ReactPointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return { x: 0, y: 0 };
    const rect = canvas.getBoundingClientRect();
    return {
      x: (event.clientX - rect.left) * (canvas.width / Math.max(rect.width, 1)),
      y: (event.clientY - rect.top) * (canvas.height / Math.max(rect.height, 1)),
    };
  };

  const handlePointerDown = (event: ReactPointerEvent<HTMLCanvasElement>) => {
    if (disabled) return;
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;

    event.preventDefault();
    canvas.setPointerCapture(event.pointerId);
    drawingRef.current = true;
    strokeDrawnRef.current = false;
    if (typedDebounceRef.current) {
      clearTimeout(typedDebounceRef.current);
      typedDebounceRef.current = null;
    }
    if (typedName) {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      setTypedName("");
    }

    const styles = getComputedStyle(canvas);
    ctx.lineWidth = 2.5;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.strokeStyle =
      styles.getPropertyValue("--cmms-success").trim() || styles.color || "#059669";

    const point = pointFromEvent(event);
    ctx.beginPath();
    ctx.moveTo(point.x, point.y);
    setStatus("กำลังลงนาม…");
  };

  const handlePointerMove = (event: ReactPointerEvent<HTMLCanvasElement>) => {
    if (!drawingRef.current || disabled) return;
    const ctx = canvasRef.current?.getContext("2d");
    if (!ctx) return;

    event.preventDefault();
    const point = pointFromEvent(event);
    ctx.lineTo(point.x, point.y);
    ctx.stroke();
    strokeDrawnRef.current = true;
    ctx.beginPath();
    ctx.moveTo(point.x, point.y);
  };

  const finishDrawing = () => {
    if (!drawingRef.current) return;
    if (typedDebounceRef.current) {
      clearTimeout(typedDebounceRef.current);
      typedDebounceRef.current = null;
    }
    const hadStroke = strokeDrawnRef.current;
    drawingRef.current = false;
    strokeDrawnRef.current = false;
    const canvas = canvasRef.current;
    if (!canvas) return;

    // ต้องมีเส้นจริงก่อนจึงถือว่าลงนามแล้วและส่ง data URL
    if (!hadStroke) {
      setStatus(value ? "ลงนามแล้ว" : "ยังไม่ได้ลงนาม");
      return;
    }

    const dataUrl = canvas.toDataURL("image/png");
    lastEmitRef.current = dataUrl;
    onChange(dataUrl);
    setStatus("ลงนามแล้ว");
  };

  const clearSignature = () => {
    if (typedDebounceRef.current) {
      clearTimeout(typedDebounceRef.current);
      typedDebounceRef.current = null;
    }
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (canvas && ctx) ctx.clearRect(0, 0, canvas.width, canvas.height);
    lastEmitRef.current = "";
    setTypedName("");
    onChange("");
    setStatus("ล้างลายเซ็นแล้ว");
  };

  // ทางเลือกสำหรับผู้ไม่สะดวกวาด: พิมพ์ชื่อ แล้ว render เป็นรูปลายเซ็น (data URL เดิม)
  const handleTypedName = (name: string) => {
    setTypedName(name);
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;

    const trimmed = name.trim();
    if (typedDebounceRef.current) clearTimeout(typedDebounceRef.current);
    if (!trimmed) {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      lastEmitRef.current = "";
      onChange("");
      setStatus("ยังไม่ได้ลงนาม");
      typedDebounceRef.current = null;
      return;
    }

    const styles = getComputedStyle(canvas);
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.fillStyle = styles.getPropertyValue("--cmms-text-primary").trim() || "#111827";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.font = `600 ${Math.round(canvas.height * 0.38)}px "Sarabun", "Noto Sans Thai", sans-serif`;
    ctx.fillText(trimmed, canvas.width / 2, canvas.height / 2, canvas.width - 16);

    const dataUrl = canvas.toDataURL("image/png");
    lastEmitRef.current = dataUrl;
    onChange(dataUrl);
    // ประกาศสถานะแบบ debounce เพื่อไม่ให้ screen reader พูดซ้ำทุกตัวอักษรขณะพิมพ์
    typedDebounceRef.current = setTimeout(() => {
      setStatus(`พิมพ์ชื่อแล้ว: ${trimmed}`);
    }, 400);
  };

  return (
    <fieldset
      id={baseId}
      className={cn("m-0 min-w-0 space-y-1.5 border-0 p-0", className)}
      aria-describedby={describedBy || undefined}
    >
      <legend id={labelId} className="text-sm font-medium text-[var(--cmms-text-primary)]">
        {label}
        {required && <span className="text-destructive" aria-hidden="true"> *</span>}
        {required && <span className="sr-only"> (จำเป็น)</span>}
      </legend>

      <canvas
        id={`${baseId}-canvas`}
        ref={canvasRef}
        role="img"
        tabIndex={0}
        aria-labelledby={labelId}
        aria-describedby={describedBy || undefined}
        aria-disabled={disabled || undefined}
        width={canvasWidth}
        height={canvasHeight}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={finishDrawing}
        onPointerCancel={finishDrawing}
        onPointerLeave={finishDrawing}
        className={cn(
          "w-full touch-none rounded-xl border-2 border-dashed bg-white",
          error ? "border-[var(--cmms-danger)]" : "border-[var(--cmms-success)]",
          disabled ? "cursor-not-allowed opacity-60" : "cursor-crosshair"
        )}
      />

      {hint && (
        <p id={hintId} className="text-xs text-muted-foreground">
          {hint}
        </p>
      )}

      {allowTypedName && (
        <div className="space-y-1 pt-1">
          <label
            htmlFor={`${baseId}-typed-name`}
            className="text-xs font-medium text-[var(--cmms-text-primary)]"
          >
            {typedNameLabel}
          </label>
          <input
            id={`${baseId}-typed-name`}
            type="text"
            value={typedName}
            onChange={(event) => handleTypedName(event.target.value)}
            disabled={disabled}
            aria-describedby={describedBy || undefined}
            placeholder="พิมพ์ชื่อ-นามสกุล…"
            className="h-10 w-full rounded-lg border border-input bg-card px-3 text-base text-[var(--cmms-text-primary)] placeholder:text-[var(--cmms-text-muted)] focus-visible:border-[var(--cmms-border-focus)] focus-visible:outline-none sm:text-sm"
          />
        </div>
      )}

      {error && (
        <p id={errorId} role="alert" className="text-xs font-medium text-[var(--cmms-danger)]">
          {error}
        </p>
      )}

      <div className="flex items-center justify-between gap-3 text-xs">
        <p id={statusId} role="status" aria-live="polite" className="text-muted-foreground">
          {status}
        </p>
        <button
          type="button"
          onClick={clearSignature}
          disabled={disabled || !value}
          className="font-semibold text-[var(--cmms-danger)] hover:underline disabled:cursor-not-allowed disabled:opacity-50"
        >
          ล้างลายเซ็น
        </button>
      </div>
    </fieldset>
  );
}
