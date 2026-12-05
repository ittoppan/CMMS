"use client";

import { useEffect, useMemo } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Alert, Button, Select, Typography } from "antd";
import { PlusOutlined, ReloadOutlined } from "@ant-design/icons";
import { useAuth } from "@/lib/auth/auth-context";
import { getUserGroup } from "@/config/user-groups";
import { useListPage } from "@/lib/use-list-page";
import { usePermission } from "@/lib/use-permission";
import { buildListHref } from "@/lib/use-url-list-state";
import {
  BottomNav,
  DataTable,
  ForbiddenState,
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

const SPARE_LIST_DEFAULTS = {
  q: "",
  category: "",
  page: "1",
} as const;

function filterSpareRow(row: SpareRow, q: string, state: Record<string, string>) {
  const matchSearch =
    !q ||
    (row.code || "").toLowerCase().includes(q) ||
    (row.name || "").toLowerCase().includes(q) ||
    (row.category || "").toLowerCase().includes(q);
  const matchCategory = !state.category || row.category === state.category;
  return matchSearch && matchCategory;
}

export default function SparePartsListClient() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { user } = useAuth();
  const group = user ? getUserGroup(user.role_id, user.role_name) : null;
  const allowed = usePermission("spare_parts", "view");
  const canEdit = usePermission("spare_parts", "edit");

  const columns = [
    {
      title: "รหัส",
      dataIndex: "code",
      key: "code",
      render: (v: string, r: SpareRow) => (
        <Link
          href={buildListHref("/spare_parts/view", searchParams, { id: r.id })}
          style={{ fontWeight: 600 }}
        >
          {v || "-"}
        </Link>
      ),
    },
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

  const {
    rows,
    loading,
    error,
    filtered,
    search,
    listState,
    setSearch,
    setFilter,
    fetchRows,
    pagination,
  } = useListPage<SpareRow>({
    apiPath: "/api/v1/spare_parts.php",
    defaults: SPARE_LIST_DEFAULTS,
    filterFn: filterSpareRow,
  });

  const categories = useMemo(
    () => [...new Set(rows.map((r) => r.category).filter(Boolean))],
    [rows]
  );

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

  useEffect(() => {
    if (allowed) fetchRows();
  }, [allowed, fetchRows]);

  if (!allowed) {
    return <ForbiddenState message="คุณไม่มีสิทธิ์ดูรายการอะไหล่ กรุณาติดต่อผู้ดูแลระบบหากต้องการสิทธิ์เพิ่มเติม" />;
  }

  return (
    <div style={{ paddingBottom: group ? 72 : 16 }}>
      <PageHeader
        title="อะไหล่"
        subtitle="รายการอะไหล่และสต็อก"
        actions={
          <>
            {canEdit ? (
              <Button
                type="primary"
                icon={<PlusOutlined />}
                onClick={() =>
                  router.push(buildListHref("/spare_parts/form", searchParams))
                }
              >
                เพิ่มอะไหล่
              </Button>
            ) : null}
            <Button icon={<ReloadOutlined />} onClick={fetchRows} loading={loading}>
              รีเฟรช
            </Button>
          </>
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
        pagination={pagination}
      />

      {group ? <BottomNav group={group} /> : null}
    </div>
  );
}