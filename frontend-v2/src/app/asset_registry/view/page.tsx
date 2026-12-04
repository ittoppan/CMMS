"use client";

import { Suspense, useEffect, useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import { Alert, Button, Card, Descriptions, Spin, Tag } from "antd";
import { useRouter } from "next/navigation";
import { useAuth } from "@/lib/auth/auth-context";
import { getUserGroup } from "@/config/user-groups";
import { apiJson } from "@/lib/api";
import { usePermission } from "@/lib/use-permission";
import { PageHeader, BottomNav, ForbiddenState } from "@/components/shared";

interface AssetDetail {
  id: number;
  code: string;
  name: string;
  description: string | null;
  category: string | null;
  location: string | null;
  criticality: string | null;
  status: string | null;
  department: string | null;
  manufacturer: string | null;
  model: string | null;
  serial_number: string | null;
  purchase_date: string | null;
  warranty_expiry: string | null;
  barcode: string | null;
}

const STATUS_LABEL: Record<string, string> = {
  active: "ใช้งาน",
  under_repair: "กำลังซ่อม",
  inactive: "ไม่ใช้งาน",
  disposed: "จำหน่ายแล้ว",
};

const CRITICALITY_COLOR: Record<string, string> = {
  A: "red",
  B: "orange",
  C: "default",
};

function AssetViewContent() {
  const { user, can } = useAuth();
  const access = usePermission("asset_registry", "view");
  const group = user ? getUserGroup(user.role_id, user.role_name) : null;
  const router = useRouter();
  const searchParams = useSearchParams();
  const id = searchParams.get("id");

  const backHref = useMemo(() => {
    const params = new URLSearchParams();
    searchParams.forEach((value, key) => {
      if (key !== "id") params.set(key, value);
    });
    const qs = params.toString();
    return qs ? `/asset_registry?${qs}` : "/asset_registry";
  }, [searchParams]);

  const [data, setData] = useState<AssetDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!id || access !== "granted") return;
    let active = true;
    (async () => {
      setLoading(true);
      setError(null);
      try {
        const res = await apiJson<AssetDetail>(`/api/v1/asset_registry.php?id=${id}`);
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
  }, [id, access]);

  if (access === "pending") {
    return null;
  }

  if (access === "denied") {
    return (
      <ForbiddenState message="คุณไม่มีสิทธิ์ดูรายละเอียดเครื่องจักร กรุณาติดต่อผู้ดูแลระบบหากต้องการสิทธิ์เพิ่มเติม" />
    );
  }

  if (!id) {
    return <Alert type="error" title="ไม่พบหมายเลขเครื่องจักร" showIcon />;
  }

  if (loading) {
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
        title={data.code}
        subtitle={data.name}
        actions={
          can("asset_registry", "edit") ? (
            <Button type="primary" onClick={() => {
              const params = new URLSearchParams(searchParams.toString());
              params.set("id", String(data.id));
              router.push(`/asset_registry/form?${params.toString()}`);
            }}>
              แก้ไข
            </Button>
          ) : null
        }
        showBack
        backHref={backHref}
      />

      <Card style={{ marginBottom: 12 }}>
        <Descriptions column={1} bordered size="small">
          <Descriptions.Item label="รหัส">{data.code || "-"}</Descriptions.Item>
          <Descriptions.Item label="ชื่อ">{data.name || "-"}</Descriptions.Item>
          <Descriptions.Item label="รายละเอียด">{data.description || "-"}</Descriptions.Item>
          <Descriptions.Item label="หมวดหมู่">{data.category || "-"}</Descriptions.Item>
          <Descriptions.Item label="สถานที่">{data.location || "-"}</Descriptions.Item>
          <Descriptions.Item label="ระดับ">
            <Tag color={CRITICALITY_COLOR[data.criticality ?? ""] || "default"}>
              {data.criticality || "-"}
            </Tag>
          </Descriptions.Item>
          <Descriptions.Item label="สถานะ">{STATUS_LABEL[data.status ?? ""] || data.status || "-"}</Descriptions.Item>
          <Descriptions.Item label="แผนก">{data.department || "-"}</Descriptions.Item>
          <Descriptions.Item label="ผู้ผลิต">{data.manufacturer || "-"}</Descriptions.Item>
          <Descriptions.Item label="รุ่น">{data.model || "-"}</Descriptions.Item>
          <Descriptions.Item label="Serial No.">{data.serial_number || "-"}</Descriptions.Item>
          <Descriptions.Item label="วันที่ซื้อ">{data.purchase_date ? String(data.purchase_date).slice(0, 10) : "-"}</Descriptions.Item>
          <Descriptions.Item label="ประกันหมดอายุ">{data.warranty_expiry ? String(data.warranty_expiry).slice(0, 10) : "-"}</Descriptions.Item>
          <Descriptions.Item label="Barcode">{data.barcode || "-"}</Descriptions.Item>
        </Descriptions>
      </Card>

      {group ? <BottomNav group={group} /> : null}
    </div>
  );
}

export default function AssetRegistryViewPage() {
  return (
    <Suspense
      fallback={
        <div style={{ display: "flex", justifyContent: "center", padding: 48 }}>
          <Spin />
        </div>
      }
    >
      <AssetViewContent />
    </Suspense>
  );
}
