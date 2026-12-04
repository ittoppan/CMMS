import { Suspense } from "react";
import { Spin } from "antd";
import LoginClient from "./client";

export default function LoginPage() {
  return (
    <Suspense
      fallback={
        <div style={{ display: "flex", justifyContent: "center", padding: 48 }}>
          <Spin />
        </div>
      }
    >
      <LoginClient />
    </Suspense>
  );
}