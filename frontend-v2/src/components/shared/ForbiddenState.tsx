"use client";

import { Button } from "antd";
import { useRouter } from "next/navigation";

export interface ForbiddenStateProps {
  message?: string;
}

export function ForbiddenState({ message }: ForbiddenStateProps) {
  const router = useRouter();
  return (
    <div style={{ textAlign: "center", padding: "64px 24px" }}>
      <div style={{ fontSize: 48, marginBottom: 16, color: "#ff4d4f" }}>⛔</div>
      <h3 style={{ marginBottom: 8 }}>ไม่มีสิทธิ์เข้าถึง</h3>
      <p style={{ color: "#8c8c8c", marginBottom: 24 }}>
        {message || "คุณไม่มีสิทธิ์เข้าถึงหน้านี้ กรุณาติดต่อผู้ดูแลระบบหากต้องการสิทธิ์เพิ่มเติม"}
      </p>
      <Button onClick={() => router.push("/home")}>กลับหน้าแรก</Button>
    </div>
  );
}