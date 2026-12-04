"use client";

import { Button, Result } from "antd";
import type { ErrorInfo, ReactNode } from "react";

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <div style={{ padding: 24 }}>
      <Result
        status="error"
        title="เกิดข้อผิดพลาด"
        subTitle={error?.message || "กรุณาลองใหม่อีกครั้ง"}
        extra={
          <Button type="primary" onClick={reset}>
            ลองใหม่
          </Button>
        }
      />
    </div>
  );
}
