"use client";

import { useEffect, useMemo } from "react";
import { Alert, Button, Select } from "antd";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import { ReloadOutlined } from "@ant-design/icons";
import { useAuth } from "@/lib/auth/auth-context";
import { getUserGroup } from "@/config/user-groups";
import { useListPage } from "@/lib/use-list-page";
import { usePermission } from "@/lib/use-permission";
import { STATUS_GROUPS, getStatusGroup } from "@/lib/status/status-map";
import {
  BottomNav,
  DataTable,
  ForbiddenState,
  KpiStrip,
  ListToolbar,
  PageHeader,
  StatusTag,
} from "@/components/shared";

interface RepairRow {
  id: number;
  work_order_no: string;
  asset_name: string;
  status: string;
  priority: string;
  assigned_name: string;
  created_at: string;
}

const REPAIR_LIST_DEFAULTS = { q: "", status: "", page: "1" } as const;

function filterRepairRow(r: RepairRow, q: string, state: Record<string, string>) {
  const matchSearch =
    !q ||
    (r.work_order_no || "").toLowerCase().includes(q) ||
    (r.asset_name || "").toLowerCase().includes(q) ||
    (r.assigned_name || "").toLowerCase().includes(q);
  const matchStatus = !state.status || getStatusGroup(r.status) === state.status;
  return matchSearch && matchStatus;
}

export default function RepairListClient() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { user, can } = useAuth();
  const access = usePermission("repair", "view");
  const group = user ? getUserGroup(user.role_id, user.role_name) : null;

  const viewHref = (id: number) => {
    const params = new URLSearchParams(searchParams.toString());
    params.set("id", String(id));
    return `/repair/view?${params.toString()}`;
  };

  const columns = [
    {
      title: "เลขที่",
      dataIndex: "work_order_no",
      key: "work_order_no",
      render: (v: string, r: RepairRow) => (
        <Link href={viewHref(r.id)} style={{ fontWeight: 600 }}>
          {v || "-"}
        </Link>
      ),
    },
    {
      title: "เครื่องจักร",
      dataIndex: "asset_name",
      key: "asset_name",
      render: (v: string) => v || "-",
    },
    {
      title: "สถานะ",
      dataIndex: "status",
      key: "status",
      render: (v: string, r: RepairRow) => (
        <StatusTag status={v} priority={r.priority} size="small" />
      ),
    },
    {
      title: "ผู้รับผิดชอบ",
      dataIndex: "assigned_name",
      key: "assigned_name",
      render: (v: string) => v || "ยังไม่มอบหมาย",
    },
    {
      title: "วันที่แจ้ง",
      dataIndex: "created_at",
      key: "created_at",
      render: (v: string) => (v ? v.slice(0, 10) : "-"),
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
  } = useListPage<RepairRow>({
    apiPath: "/api/v1/repair.php",
    defaults: REPAIR_LIST_DEFAULTS,
    filterFn: filterRepairRow,
  });

  const stats = useMemo(() => {
    const count = (key: string) =>
      rows.filter((r) => getStatusGroup(r.status) === key).length;
    return [
      { key: "total", label: "ทั้งหมด", value: rows.length },
      { key: "new", label: STATUS_GROUPS.new.label, value: count("new") },
      { key: "in_progress", label: STATUS_GROUPS.in_progress.label, value: count("in_progress") },
      { key: "done", label: STATUS_GROUPS.done.label, value: count("done") },
      { key: "critical", label: STATUS_GROUPS.critical.label, value: count("critical") },
    ];
  }, [rows]);

  useEffect(() => {
    if (access === "granted") fetchRows();
  }, [access, fetchRows]);

  if (access === "pending") {
    return null;
  }

  if (access === "denied") {
    return <ForbiddenState message="คุณไม่มีสิทธิ์ดูรายการงานซ่อม กรุณาติดต่อผู้ดูแลระบบหากต้องการสิทธิ์เพิ่มเติม" />;
  }

  return (
    <div style={{ paddingBottom: group ? 72 : 16 }}>
      <PageHeader
        title="งานซ่อม"
        subtitle="รายการใบแจ้งซ่อม"
        actions={
          <>
            <Button icon={<ReloadOutlined />} onClick={fetchRows} loading={loading}>
              รีเฟรช
            </Button>
            {can("repair", "create") && (
              <Button type="primary" onClick={() => router.push("/repair/form")}>
                สร้างงานซ่อม
              </Button>
            )}
          </>
        }
      />

      {error ? (
        <Alert type="error" title="โหลดข้อมูลไม่สำเร็จ" description={error} showIcon style={{ marginBottom: 12 }} />
      ) : null}

      <div style={{ marginBottom: 12 }}>
        <KpiStrip items={stats} max={5} />
      </div>

      <ListToolbar
        searchValue={search}
        onSearchChange={setSearch}
        searchPlaceholder="ค้นหาเลขที่/เครื่องจักร/ผู้รับผิดชอบ"
        filters={
          <Select
            value={listState.status}
            onChange={(v) => setFilter("status", v)}
            style={{ minWidth: 180 }}
            options={[
              { value: "", label: "ทุกสถานะ" },
              ...Object.entries(STATUS_GROUPS).map(([key, g]) => ({
                value: key,
                label: g.label,
              })),
            ]}
          />
        }
      />

      <DataTable<RepairRow>
        columns={columns}
        dataSource={filtered}
        loading={loading}
        rowKey="id"
        emptyText="ไม่มีงานซ่อม"
        pagination={pagination}
      />

      {group ? <BottomNav group={group} /> : null}
    </div>
  );
}