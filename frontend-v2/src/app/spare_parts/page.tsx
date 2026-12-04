"use client";

import { useEffect, useMemo, useState } from "react";
import { Alert, Button, Select, Spin, Typography } from "antd";
import { ReloadOutlined } from "@ant-design/icons";
import { useAuth } from "@/lib/auth/auth-context";
import { useModuleGuard } from "@/lib/use-module-guard";
import { useListPageState } from "@/lib/use-url-list-state";
import { getUserGroup } from "@/config/user-groups";
import { apiJson } from "@/lib/api";
import {
  BottomNav,
  DataTable,
  KpiStrip,
  ListToolbar,
  PageHeader,
} from "@/components/shared";

interface SpareRow {
  id: number;
  code: string;
  name: string;
  category: string;
  unit: string;
  stock_qty: number;
  reserved_qty: number;
  min_stock: number;
  unit_price: number | null;
}

const SPARE_LIST_DEFAULTS: Record<string, string> = {
  q: "",
  category: "",
  page: "1",
};

export default function SparePartsListPage() {
  const { user } = useAuth();
  const { allowed } = useModuleGuard("spare_parts");
  const group = user ? getUserGroup(user.role_id, user.role_name) : null;

  const [rows, setRows] = useState<SpareRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const { state: listState, search, page, setSearch, setFilter, setPage } = useListPageState(SPARE_LIST_DEFAULTS);
  const pageSize = 10;

  const fetchRows = async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await apiJson<SpareRow[]>("/api/v1/spare_parts.php");
      setRows(Array.isArray(data) ? data : []);
    } catch (e) {
      setError(e instanceof Error ? e.message : "โหลดข้อมูลไม่สำเร็จ");
      setRows([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchRows();
  }, []);

  const categories = useMemo(
    () => Array.from(new Set(rows.map((r) => r.category).filter(Boolean))),
    [rows]
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return rows.filter((r) => {
      const matchSearch =
        !q ||
        (r.code || "").toLowerCase().includes(q) ||
        (r.name || "").toLowerCase().includes(q) ||
        (r.category || "").toLowerCase().includes(q);
      const matchCategory = !listState.category || r.category === listState.category;
      return matchSearch && matchCategory;
    });
  }, [rows, search, listState.category]);

  const stats = useMemo(() => {
    const low = rows.filter((r) => Number(r.stock_qty) <= Number(r.min_stock)).length;
    const out = rows.filter((r) => Number(r.stock_qty) <= 0).length;
    const reserved = rows.reduce((s, r) => s + Number(r.reserved_qty || 0), 0);
    return [
      { key: "total", label: "รายการทั้งหมด", value: rows.length },
      { key: "low", label: "สต็อกต่ำ", value: low },
      { key: "out", label: "หมดสต็อก", value: out },
      { key: "reserved", label: "ถูกจอง", value: reserved },
    ];
  }, [rows]);

  const columns = [
    { title: "รหัส", dataIndex: "code", key: "code", render: (v: string) => <Typography.Text strong>{v || "-"}</Typography.Text> },
    { title: "ชื่ออะไหล่", dataIndex: "name", key: "name" },
    { title: "หมวด", dataIndex: "category", key: "category" },
    { title: "หน่วย", dataIndex: "unit", key: "unit" },
    {
      title: "สต็อก",
      dataIndex: "stock_qty",
      key: "stock_qty",
      render: (v: number, r: SpareRow) => {
        const low = Number(v) <= Number(r.min_stock);
        return (
          <Typography.Text type={low ? "danger" : undefined} strong={low}>
            {v}
          </Typography.Text>
        );
      },
    },
    { title: "จอง", dataIndex: "reserved_qty", key: "reserved_qty" },
    { title: "ขั้นต่ำ", dataIndex: "min_stock", key: "min_stock" },
    {
      title: "ราคา/หน่วย",
      dataIndex: "unit_price",
      key: "unit_price",
      render: (v: number | null) => (v != null ? Number(v).toLocaleString() : "-"),
    },
  ];

  if (!allowed) {
    return (
      <div style={{ display: "flex", justifyContent: "center", padding: 48 }}>
        <Spin />
      </div>
    );
  }

  return (
    <div style={{ paddingBottom: group ? 72 : 16 }}>
      <PageHeader
        title="อะไหล่"
        subtitle="รายการอะไหล่และสต็อก"
        actions={
          <Button icon={<ReloadOutlined />} onClick={fetchRows} loading={loading}>
            รีเฟรช
          </Button>
        }
      />

      {error ? (
        <Alert type="error" title="โหลดข้อมูลไม่สำเร็จ" description={error} showIcon style={{ marginBottom: 12 }} />
      ) : null}

      <div style={{ marginBottom: 12 }}>
        <KpiStrip items={stats} />
      </div>

      <ListToolbar
        searchValue={search}
        onSearchChange={setSearch}
        searchPlaceholder="ค้นหารหัส/ชื่อ/หมวด"
        filters={
          <Select
            value={listState.category}
            onChange={(v) => setFilter("category", v)}
            style={{ minWidth: 180 }}
            options={[
              { value: "", label: "ทุกหมวด" },
              ...categories.map((c) => ({ value: c, label: c })),
            ]}
          />
        }
      />

      <DataTable<SpareRow>
        columns={columns}
        dataSource={filtered}
        loading={loading}
        rowKey="id"
        emptyText="ไม่มีอะไหล่"
        pagination={{
          current: page,
          pageSize,
          total: filtered.length,
          onChange: (nextPage) => setPage(nextPage),
        }}
      />

      {group ? <BottomNav group={group} /> : null}
    </div>
  );
}
