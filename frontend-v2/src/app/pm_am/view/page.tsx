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
import { getStatusLabel, getPriorityConfig } from "@/lib/status/status-map";

interface PmDetail {
  id: number;
  title: string | null;
  description: string | null;
  status: string | null;
  priority: string | null;
  asset_id: number | null;
  asset_name: string | null;
  assigned_to: number | null;
  assigned_name: string | null;
  due_date: string | null;
  frequency_type: string | null;
  frequency_interval: number | null;
  meter_unit: string | null;
  meter_reading: number | null;
  notes: string | null;
  is_outsource: number | null;
  outsource_by: string | null;
  cost_outsource: number | null;
  last_done_date: string | null;
  created_at: string | null;
}

function PmViewContent() {
  const { user } = useAuth();
  const { allowed } = useModuleGuard("pm_am");
  const group = user ? getUserGroup(user.role_id, user.role_name) : null;
  const router = useRouter();
  const searchParams = useSearchParams();
  const id = searchParams.get("id");

  const [data, setData] = useState<PmDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!id) {
      setError("ไม่พบหมายเลขแผน PM");
      setLoading(false);
      return;
    }
    let active = true;
    (async () => {
      setLoading(true);
      setError(null);
      try {
        const res = await apiJson<PmDetail>(`/api/v1/pm_am.php?id=${id}`);
        if (!active) return;
        if (!res) throw new Error("ไม่พบข้อมูล");
        setData(res);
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
        title={data.title || `PM-${data.id}`}
        subtitle={data.asset_name || (data.asset_id != null ? `เครื่อง #${data.asset_id}` : undefined)}
        statusTag={<StatusTag status={data.status || ""} priority={data.priority || "normal"} />}
        actions={
          <Button type="primary" onClick={() => router.push(`/pm_am/form?id=${data.id}`)}>
            แก้ไข
          </Button>
        }
        showBack
        backHref="/pm_am"
      />

      <Card style={{ marginBottom: 12 }}>
        <Descriptions column={1} bordered size="small">
          <Descriptions.Item label="ชื่องาน">{data.title || "-"}</Descriptions.Item>
          <Descriptions.Item label="รายละเอียด">{data.description || "-"}</Descriptions.Item>
          <Descriptions.Item label="เครื่องจักร">{data.asset_name || data.asset_id || "-"}</Descriptions.Item>
          <Descriptions.Item label="ผู้รับผิดชอบ">{data.assigned_name || (data.assigned_to != null ? data.assigned_to : "ยังไม่มอบหมาย")}</Descriptions.Item>
          <Descriptions.Item label="ความเร่งด่วน">{data.priority ? getPriorityConfig(data.priority).label : "-"}</Descriptions.Item>
          <Descriptions.Item label="สถานะ">{getStatusLabel(data.status)}</Descriptions.Item>
          <Descriptions.Item label="รอบความถี่">{data.frequency_type || "-"}</Descriptions.Item>
          <Descriptions.Item label="ทุกกี่หน่วย">{data.frequency_interval ?? "-"}</Descriptions.Item>
          <Descriptions.Item label="หน่วยมิเตอร์">{data.meter_unit || "-"}</Descriptions.Item>
          <Descriptions.Item label="ค่ามิเตอร์">{data.meter_reading ?? "-"}</Descriptions.Item>
          <Descriptions.Item label="กำหนดเสร็จ">{data.due_date ? String(data.due_date).slice(0, 10) : "-"}</Descriptions.Item>
          <Descriptions.Item label="ทำล่าสุด">{data.last_done_date ? String(data.last_done_date).slice(0, 10) : "-"}</Descriptions.Item>
          <Descriptions.Item label="Outsource">{data.is_outsource ? "ใช่" : "ไม่"}</Descriptions.Item>
          {data.is_outsource && (
            <>
              <Descriptions.Item label="ผู้รับเหมา">{data.outsource_by || "-"}</Descriptions.Item>
              <Descriptions.Item label="ค่าใช้จ่าย">{data.cost_outsource ?? "-"}</Descriptions.Item>
            </>
          )}
          <Descriptions.Item label="หมายเหตุ">{data.notes || "-"}</Descriptions.Item>
          <Descriptions.Item label="วันที่สร้าง">{data.created_at ? String(data.created_at).slice(0, 19) : "-"}</Descriptions.Item>
        </Descriptions>
      </Card>

      {group ? <BottomNav group={group} /> : null}
    </div>
  );
}

export default function PmAmViewPage() {
  return (
    <Suspense
      fallback={
        <div style={{ display: "flex", justifyContent: "center", padding: 48 }}>
          <Spin />
        </div>
      }
    >
      <PmViewContent />
    </Suspense>
  );
}
