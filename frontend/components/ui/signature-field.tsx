"use client";

import { useCallback, useEffect, useId, useRef, useState, type PointerEvent as ReactPointerEvent } from "react";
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
  const lastPointRef = useRef<{ x: number; y: number } | null>(null);
  const lastEmitRef = useRef("");
  const [status, setStatus] = useState(value ? "ลงนามแล้ว" : "ยังไม่ได้ลงนาม");

  const describedBy = [hintId, errorId, statusId].filter(Boolean).join(" ");

  const clearCanvas = useCallback(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
  }, []);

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

    const styles = getComputedStyle(canvas);
    ctx.lineWidth = 2.5;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.strokeStyle =
      styles.getPropertyValue("--cmms-success").trim() || styles.color || "#059669";

    const point = pointFromEvent(event);
    ctx.beginPath();
    ctx.moveTo(point.x, point.y);
    lastPointRef.current = point;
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
    ctx.beginPath();
    ctx.moveTo(point.x, point.y);
    lastPointRef.current = point;
  };

  const finishDrawing = () => {
    if (!drawingRef.current) return;
    drawingRef.current = false;
    lastPointRef.current = null;
    const canvas = canvasRef.current;
    if (!canvas) return;

    const dataUrl = canvas.toDataURL("image/png");
    lastEmitRef.current = dataUrl;
    onChange(dataUrl);
    setStatus("ลงนามแล้ว");
  };

  const clearSignature = () => {
    clearCanvas();
    lastEmitRef.current = "";
    lastPointRef.current = null;
    onChange("");
    setStatus("ล้างลายเซ็นแล้ว");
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
