import { Suspense } from "react";
import { Skeleton } from "antd";
import PmListClient from "./client";

export default function Page() {
  return (
    <Suspense
      fallback={
        <div style={{ padding: 24 }}>
          <Skeleton active paragraph={{ rows: 8 }} />
        </div>
      }
    >
      <PmListClient />
    </Suspense>
  );
}
