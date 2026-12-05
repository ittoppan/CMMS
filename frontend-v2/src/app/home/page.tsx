"use client";

import { useEffect, useState } from "react";
import { Alert, Card, Spin, Typography } from "antd";
import { useAuth } from "@/lib/auth/auth-context";
import { getUserGroup, groupLabel } from "@/config/user-groups";
import { apiJson } from "@/lib/api";
import { PageHeader, KpiStrip } from "@/components/shared";

interface RepairRow {
  id: number;
  status: string;
}

interface PmRow {
  id: number;
  title: string;
  status: string;
  due_date: string | null;
}

interface SpareRow {
  id: number;
  code: string;
  name: string;
  stock_qty: number | string;
  min_stock: number | string;
}

interface AssetRow {
  id: number;
  status: string;
}

interface DashboardData {
  openRepairs: number;
  overduePms: number;
  lowStock: number;
  totalAssets: number;
  activeAssets: number;
  underRepairAssets: number;
  inactiveAssets: number;
  disposedAssets: number;
  overduePmItems: PmRow[];
  lowStockItems: SpareRow[];
}

const EMPTY: DashboardData = {
  openRepairs: 0,
  overduePms: 0,
  lowStock: 0,
  totalAssets: 0,
  activeAssets: 0,
  underRepairAssets: 0,
  inactiveAssets: 0,
  disposedAssets: 0,
  overduePmItems: [],
  lowStockItems: [],
};

export default function HomePage() {
  const { user, can } = useAuth();
  const [data, setData] = useState<DashboardData>(EMPTY);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!user) return;
    let active = true;

    (async () => {
      setLoading(true);
      setError(null);
      try {
        const [repairRes, pmRes, spareRes, assetRes] = await Promise.allSettled([
          can("repair", "view")
            ? apiJson<RepairRow[] | { data?: RepairRow[] }>("/api/v1/repair.php")
            : Promise.resolve([]),
          can("pm_am", "view")
            ? apiJson<{ data?: PmRow[] } | PmRow[]>("/api/v1/pm_am.php")
            : Promise.resolve({ data: [] }),
          can("spare_parts", "view")
            ? apiJson<{ items?: SpareRow[] } | SpareRow[]>("/api/v1/spare_parts.php")
            : Promise.resolve({ items: [] }),
          can("asset_registry", "view")
            ? apiJson<{ data?: AssetRow[] } | AssetRow[]>("/api/v1/asset_registry.php")
            : Promise.resolve({ data: [] }),
        ]);

        if (!active) return;

        const repairValue = repairRes.status === "fulfilled" ? repairRes.value : [];
        const repairs = Array.isArray(repairValue)
          ? repairValue
          : Array.isArray((repairValue as { data?: RepairRow[] })?.data)
          ? ((repairValue as { data?: RepairRow[] }).data as RepairRow[])
          : [];

        const pmPayload = (pmRes.status === "fulfilled" ? pmRes.value : undefined) as
          | { data?: PmRow[] }
          | PmRow[]
          | undefined;
        const pms = Array.isArray(pmPayload)
          ? pmPayload
          : Array.isArray(pmPayload?.data)
          ? (pmPayload.data as PmRow[])
          : [];

        const sparePayload = (spareRes.status === "fulfilled" ? spareRes.value : undefined) as
          | { items?: SpareRow[] }
          | SpareRow[]
          | undefined;
        const spares = Array.isArray(sparePayload)
          ? sparePayload
          : Array.isArray(sparePayload?.items)
          ? (sparePayload.items as SpareRow[])
          : [];

        const assetPayload = (assetRes.status === "fulfilled" ? assetRes.value : undefined) as
          | { data?: AssetRow[] }
          | AssetRow[]
          | undefined;
        const assets = Array.isArray(assetPayload)
          ? assetPayload
          : Array.isArray(assetPayload?.data)
          ? (assetPayload.data as AssetRow[])
          : [];

        const overduePms = pms.filter((p) => p.status === "overdue");
        const lowStockItems = spares.filter(
          (s) => Number(s.stock_qty) <= Number(s.min_stock)
        );

        setData({
          openRepairs: repairs.filter((r) => r.status === "open").length,
          overduePms: overduePms.length,
          lowStock: lowStockItems.length,
          totalAssets: assets.length,
          activeAssets: assets.filter((a) => a.status === "active").length,
          underRepairAssets: assets.filter((a) => a.status === "under_repair").length,
          inactiveAssets: assets.filter((a) => a.status === "inactive").length,
          disposedAssets: assets.filter((a) => a.status === "disposed").length,
          overduePmItems: overduePms.slice(0, 5),
          lowStockItems: lowStockItems.slice(0, 5),
        });
      } catch (e) {
        if (active) setError(e instanceof Error ? e.message : "โหลดข้อมูลไม่สำเร็จ");
      } finally {
        if (active) setLoading(false);
      }
    })();

    return () => {
      active = false;
    };
  }, [user, can]);

  if (!user) return null;

  const group = getUserGroup(user.role_id, user.role_name);

  if (loading) {
    return (
      <div style={{ display: "flex", justifyContent: "center", padding: 48 }}>
        <Spin />
      </div>
    );
  }

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
      <PageHeader title="หน้าแรก" subtitle={`ภาพรวม CMMS — ${groupLabel(group)}`} />

      {error ? (
        <Alert type="error" title="โหลดข้อมูลไม่สำเร็จ" description={error} showIcon />
      ) : null}

      <KpiStrip
        items={[
          { key: "openRepairs", label: "งานซ่อมเปิดอยู่", value: data.openRepairs },
          { key: "overduePms", label: "PM เกินกำหนด", value: data.overduePms },
          { key: "lowStock", label: "อะไหล้สต็อกต่ำ", value: data.lowStock },
          { key: "totalAssets", label: "เครื่องจักรทั้งหมด", value: data.totalAssets },
        ]}
      />

      <KpiStrip
        items={[
          { key: "active", label: "ใช้งาน", value: data.activeAssets },
          { key: "underRepair", label: "กำลังซ่อม", value: data.underRepairAssets },
          { key: "inactive", label: "ไม่ใช้งาน", value: data.inactiveAssets },
          { key: "disposed", label: "จำหน่ายแล้ว", value: data.disposedAssets },
        ]}
      />

      {data.overduePmItems.length > 0 ? (
        <Card title="PM เกินกำหนด">
          {data.overduePmItems.map((pm) => (
            <Typography.Paragraph key={pm.id} style={{ marginBottom: 4 }}>
              {pm.title} {pm.due_date ? `— ${String(pm.due_date).slice(0, 10)}` : ""}
            </Typography.Paragraph>
          ))}
        </Card>
      ) : null}

      {data.lowStockItems.length > 0 ? (
        <Card title="อะไหล้สต็อกต่ำ">
          {data.lowStockItems.map((item) => (
            <Typography.Paragraph key={item.id} style={{ marginBottom: 4 }}>
              {item.code} — {item.name} ({item.stock_qty}/{item.min_stock})
            </Typography.Paragraph>
          ))}
        </Card>
      ) : null}
    </div>
  );
}
