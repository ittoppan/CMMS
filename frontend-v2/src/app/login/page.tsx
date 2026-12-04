"use client";

import { useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Form, Input, Button, Alert, Card, Typography } from "antd";
import { resetCsrfToken } from "@/lib/api";
import { LockOutlined, UserOutlined } from "@ant-design/icons";

function friendlyAuthError(raw: string): string {
  const s = (raw || "").trim();
  const lower = s.toLowerCase();
  if (lower.includes("session_expired") || lower.includes("session expired")) {
    return "เซสชันหมดอายุแล้ว กรุณาเข้าสู่ระบบอีกครั้ง";
  }
  if (lower.includes("invalid_credentials")) return "ชื่อผู้ใช้หรือรหัสผ่านไม่ถูกต้อง";
  if (lower.includes("validation_error")) return "กรุณากรอกชื่อผู้ใช้และรหัสผ่าน";
  if (lower.includes("rate_limited") || lower.includes("account_locked") || lower.includes("account_delayed")) {
    return "พยายามเข้าสู่ระบบหลายครั้งเกินกำหนด กรุณารอสักครู่แล้วลองใหม่";
  }
  if (/system error|failed|unable|expired|error/.test(lower)) {
    return "ระบบขัดข้อง กรุณาลองใหม่อีกครั้ง";
  }
  return s || "ชื่อผู้ใช้หรือรหัสผ่านไม่ถูกต้อง";
}

export default function LoginPage() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    const e = searchParams.get("error");
    if (e) setError(friendlyAuthError(e));
  }, [searchParams]);

  const onFinish = async (values: { username: string; password: string }) => {
    setLoading(true);
    setError("");
    try {
      const res = await fetch("/api/auth/login.php", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify(values),
      });
      const data = await res.json();
      if (data?.success) {
        // session เปลี่ยน (regenerate) แล้ว → ล้าง CSRF cache เก่า
        resetCsrfToken();
        if (data.must_change_password) {
          window.location.href = "/change-password";
          return;
        }
        window.location.href = "/home";
        return;
      }
      setError(friendlyAuthError(data?.error || data?.code || ""));
    } catch {
      setError("ระบบขัดข้อง กรุณาลองใหม่อีกครั้ง");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      style={{
        minHeight: "100vh",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        background: "#f5f5f5",
        padding: 16,
      }}
    >
      <Card style={{ width: "100%", maxWidth: 400 }}>
        <Typography.Title level={3} style={{ textAlign: "center", marginBottom: 24 }}>
          เข้าสู่ระบบ
        </Typography.Title>
        {error ? (
          <Alert
            type="error"
            title={error}
            style={{ marginBottom: 16 }}
            showIcon
          />
        ) : null}
        <Form layout="vertical" onFinish={onFinish} autoComplete="off">
          <Form.Item
            name="username"
            label="ชื่อผู้ใช้"
            rules={[{ required: true, message: "กรุณากรอกชื่อผู้ใช้" }]}
          >
            <Input
              prefix={<UserOutlined />}
              placeholder="เช่น E01117"
              autoComplete="username"
            />
          </Form.Item>
          <Form.Item
            name="password"
            label="รหัสผ่าน"
            rules={[{ required: true, message: "กรุณากรอกรหัสผ่าน" }]}
          >
            <Input.Password
              prefix={<LockOutlined />}
              placeholder="รหัสผ่าน"
              autoComplete="current-password"
            />
          </Form.Item>
          <Form.Item>
            <Button type="primary" htmlType="submit" loading={loading} block>
              เข้าสู่ระบบ
            </Button>
          </Form.Item>
        </Form>
        <Typography.Paragraph
          type="secondary"
          style={{ textAlign: "center", fontSize: 12, marginBottom: 0 }}
        >
          รอบนี้รองรับเฉพาะชื่อผู้ใช้/รหัสผ่าน
        </Typography.Paragraph>
      </Card>
    </div>
  );
}
