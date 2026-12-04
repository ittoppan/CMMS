"use client";

import { useEffect, useRef, useState } from "react";
import type { PointerEvent as ReactPointerEvent } from "react";
import { Button, Space, Typography } from "antd";

export interface SignaturePadProps {
  /** Existing signature image (data URL or path) — drawn on the pad when set. */
  value?: string | null;
  /** Called with a PNG data URL after each stroke, or null when cleared. */
  onChange: (dataUrl: string | null) => void;
  label?: string;
  height?: number;
}

const WIDTH = 600;

/**
 * Minimal canvas signature pad used when closing a repair work order — the API
 * refuses to close a work order without `receiver_signature_path`.
 */
export function SignaturePad({
  value,
  onChange,
  label = "ลายเซ็นผู้รับงาน",
  height = 180,
}: SignaturePadProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const drawingRef = useRef(false);
  const [hasInk, setHasInk] = useState(false);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !value) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const img = new Image();
    img.onload = () => {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      setHasInk(true);
    };
    img.src = value;
  }, [value]);

  const pointFor = (event: ReactPointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return { x: 0, y: 0 };
    const rect = canvas.getBoundingClientRect();
    const scaleX = canvas.width / rect.width;
    const scaleY = canvas.height / rect.height;
    return {
      x: (event.clientX - rect.left) * scaleX,
      y: (event.clientY - rect.top) * scaleY,
    };
  };

  const start = (event: ReactPointerEvent<HTMLCanvasElement>) => {
    const ctx = canvasRef.current?.getContext("2d");
    if (!ctx) return;
    event.preventDefault();
    canvasRef.current?.setPointerCapture?.(event.pointerId);
    drawingRef.current = true;
    const { x, y } = pointFor(event);
    ctx.beginPath();
    ctx.moveTo(x, y);
  };

  const move = (event: ReactPointerEvent<HTMLCanvasElement>) => {
    if (!drawingRef.current) return;
    const ctx = canvasRef.current?.getContext("2d");
    if (!ctx) return;
    event.preventDefault();
    const { x, y } = pointFor(event);
    ctx.lineWidth = 2.5;
    ctx.lineCap = "round";
    ctx.strokeStyle = "#111827";
    ctx.lineTo(x, y);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(x, y);
  };

  const finish = (event: ReactPointerEvent<HTMLCanvasElement>) => {
    if (!drawingRef.current) return;
    drawingRef.current = false;
    canvasRef.current?.releasePointerCapture?.(event.pointerId);
    const canvas = canvasRef.current;
    if (canvas) onChange(canvas.toDataURL("image/png"));
  };

  const clear = () => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (canvas && ctx) ctx.clearRect(0, 0, canvas.width, canvas.height);
    setHasInk(false);
    onChange(null);
  };

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
      <Typography.Text>{label}</Typography.Text>
      <div
        style={{
          border: "1px solid #d9d9d9",
          borderRadius: 8,
          background: "#fff",
          padding: 4,
        }}
      >
        <canvas
          ref={canvasRef}
          width={WIDTH}
          height={height}
          role="img"
          aria-label={label}
          style={{
            display: "block",
            width: "100%",
            height,
            touchAction: "none",
            borderRadius: 4,
          }}
          onPointerDown={start}
          onPointerMove={move}
          onPointerUp={finish}
          onPointerLeave={finish}
        />
      </div>
      <Space>
        <Button size="small" onClick={clear} disabled={!hasInk && !value}>
          ล้างลายเซ็น
        </Button>
        {hasInk || value ? (
          <Typography.Text type="success" style={{ fontSize: 12 }}>
            มีลายเซ็นแล้ว
          </Typography.Text>
        ) : (
          <Typography.Text type="secondary" style={{ fontSize: 12 }}>
            ให้ผู้แจ้งเซ็นในกรอบก่อนปิดงาน
          </Typography.Text>
        )}
      </Space>
    </div>
  );
}
