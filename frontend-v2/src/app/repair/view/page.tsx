"use client";

import { Suspense, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { Alert, Button, Card, Descriptions, Spin } from "antd";
import { useRouter } from "next/navigation";
import { useAuth } from "@/lib/auth/auth-context";
import { useModuleGuard } from "@/lib/use-module-guard";
import { getUserGroup } from "@/config/user-groups";
import { apiJson } from "@/lib/api";
import { PageHeader, BottomNav, StatusTag } from "@/components/shared";

interface RepairDetail {
  id: number;
  work_order_no: string;
  title: string;
  description: string;
  status: string;
  priority: string;
  asset_name: string;
  asset_id: number | null;
  department_id: number | null;
  assigned_name: string;
  created_at: string;
  failure_report: string;
  machine_status: string;
  receiver_name: string;
  source_type: string;
}

function RepairViewContent() {
  const { user, can } = useAuth();
  const { allowed } = useModuleGuard("repair");
  const group = user ? getUserGroup(user.role_id, user.role_name) : null;
  const router = useRouter();
  const searchParams = useSearchParams();
  const id = searchParams.get("id");

  const [data, setData] = useState<RepairDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!id) {
      setError("ไม่พบเลขที่งาน");
      setLoading(false);
      return;
    }
    let active = true;
    (async () => {
      setLoading(true);
      setError(null);
      try {
        const res = await apiJson<RepairDetail | RepairDetail[]>(`/api/v1/repair.php?id=${id}`);
        const detail = Array.isArray(res) ? res[0] : res;
        if (!active) return;
        if (!detail) throw new Error("ไม่พบข้อมูลงาน");
        setData(detail);
      } catch (e) {
        if (active) setError(e instanceof Error ? e.message : "โหลดข้อมูลไม่สำเร็จ");
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [id]);

  if (!allowed || loading) {
    return (
      <div style={{ display: "flex", justifyContent: "center", padding: 48 }}>
        <Spin />
      </div>
    );
  }

  if (error || !data) {
    return <Alert type="error" title="โหลดข้อมูลไม่สำเร็จ" description={error || "ไม่พบข้อมูล"} showIcon />;
  }

  return (
    <div style={{ paddingBottom: group ? 72 : 16 }}>
      <PageHeader
        title={data.work_order_no || `WO-${data.id}`}
        subtitle={data.title}
        statusTag={<StatusTag status={data.status} priority={data.priority} />}
        actions={can("repair", "edit") && <Button type="primary" onClick={() => router.push(`/repair/form?id=${data.id}`)}>แก้ไข</Button>}
        showBack
        backHref="/repair"
      />

      <Card style={{ marginBottom: 12 }}>
        <Descriptions column={1} bordered size="small">
          <Descriptions.Item label="ชื่องาน">{data.title || "-"}</Descriptions.Item>
          <Descriptions.Item label="รายละเอียด">{data.description || "-"}</Descriptions.Item>
          <Descriptions.Item label="เครื่องจักร">{data.asset_name || data.asset_id || "-"}</Descriptions.Item>
          <Descriptions.Item label="แผนก">{data.department_id ?? "-"}</Descriptions.Item>
          <Descriptions.Item label="ผู้รับผิดชอบ">{data.assigned_name || "ยังไม่มอบหมาย"}</Descriptions.Item>
          <Descriptions.Item label="ผู้แจ้ง">{data.receiver_name || "-"}</Descriptions.Item>
          <Descriptions.Item label="สถานะเครื่อง">{data.machine_status || "-"}</Descriptions.Item>
          <Descriptions.Item label="ประเภทงาน">{data.source_type || "-"}</Descriptions.Item>
          <Descriptions.Item label="วันที่แจ้ง">{data.created_at ? data.created_at.slice(0, 19) : "-"}</Descriptions.Item>
          <Descriptions.Item label="Failure report">{data.failure_report || "-"}</Descriptions.Item>
        </Descriptions>
      </Card>

      {group ? <BottomNav group={group} /> : null}
    </div>
  );
}

export default function RepairViewPage() {
  return (
    <Suspense
      fallback={
        <div style={{ display: "flex", justifyContent: "center", padding: 48 }}>
          <Spin />
        </div>
      }
    >
      <RepairViewContent />
    </Suspense>
  );
}
