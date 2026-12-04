"use client";

import { useEffect, useMemo } from "react";
import { Alert, Button, Select } from "antd";
import { ReloadOutlined, EyeOutlined, EditOutlined } from "@ant-design/icons";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useAuth } from "@/lib/auth/auth-context";
import { getUserGroup } from "@/config/user-groups";
import { useListPage } from "@/lib/use-list-page";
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

interface PmRow {
  id: number;
  title: string;
  asset_id: number | null;
  assigned_to: number | null;
  priority: string;
  status: string;
  due_date: string | null;
}

const PM_LIST_DEFAULTS = { q: "", status: "", page: "1" } as const;

export default function PmListClient() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { user, can, loading: authLoading } = useAuth();
  const group = user ? getUserGroup(user.role_id, user.role_name) : null;

  const viewHref = (id: number) => {
    const params = new URLSearchParams(searchParams.toString());
    params.set("id", String(id));
    return `/pm_am/view?${params.toString()}`;
  };

  const formHref = (id: number) => {
    const params = new URLSearchParams(searchParams.toString());
    params.set("id", String(id));
    return `/pm_am/form?${params.toString()}`;
  };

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
  } = useListPage<PmRow>({
    apiPath: "/api/v1/pm_am.php",
    defaults: PM_LIST_DEFAULTS,
    filterFn: (r, q, state) => {
      const matchSearch =
        !q ||
        (r.title || "").toLowerCase().includes(q) ||
        String(r.asset_id ?? "").includes(q);
      const matchStatus = !state.status || getStatusGroup(r.status) === state.status;
      return matchSearch && matchStatus;
    },
  });

  const columns = [
    { title: "ID", dataIndex: "id", key: "id" },
    {
      title: "ชื่องาน PM",
      dataIndex: "title",
      key: "title",
      render: (v: string, r: PmRow) => (
        <Link href={viewHref(r.id)} style={{ fontWeight: 600 }}>
          {v || "-"}
        </Link>
      ),
    },
    {
      title: "จัดการ",
      key: "actions",
      render: (_: unknown, r: PmRow) => (
        <span style={{ display: "flex", gap: 4 }}>
          <Button size="small" icon={<EyeOutlined />} onClick={() => router.push(viewHref(r.id))} />
          {can("pm_am", "edit") && (
            <Button size="small" icon={<EditOutlined />} onClick={() => router.push(formHref(r.id))} />
          )}
        </span>
      ),
    },
    {
      title: "ทรัพย์สิน (ID)",
      dataIndex: "asset_id",
      key: "asset_id",
      render: (v: number | null) => (v != null ? v : "-"),
    },
    {
      title: "สถานะ",
      dataIndex: "status",
      key: "status",
      render: (v: string, r: PmRow) => (
        <StatusTag status={v} priority={r.priority} size="small" />
      ),
    },
    {
      title: "กำหนดเสร็จ",
      dataIndex: "due_date",
      key: "due_date",
      render: (v: string | null) => (v ? String(v).slice(0, 10) : "-"),
    },
    {
      title: "ผู้รับผิดชอบ (ID)",
      dataIndex: "assigned_to",
      key: "assigned_to",
      render: (v: number | null) => (v != null ? v : "ยังไม่มอบหมาย"),
    },
  ];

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
    if (!authLoading && user && can("pm_am", "view")) fetchRows();
  }, [authLoading, user, can, fetchRows]);

  if (authLoading || !user) {
    return null;
  }

  if (!can("pm_am", "view")) {
    return <ForbiddenState message="คุณไม่มีสิทธิ์ดูรายการงาน PM กรุณาติดต่อผู้ดูแลระบบหากต้องการสิทธิ์เพิ่มเติม" />;
  }

  return (
    <div style={{ paddingBottom: group ? 72 : 16 }}>
      <PageHeader
        title="บำรุงรักษา (PM)"
        subtitle="รายการงาน preventive maintenance"
        actions={
          <>
            <Button icon={<ReloadOutlined />} onClick={fetchRows} loading={loading}>
              รีเฟรช
            </Button>
            {can("pm_am", "create") && (
              <Button type="primary" onClick={() => router.push("/pm_am/form")}>
                สร้างแผน PM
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
        searchPlaceholder="ค้นหาชื่องาน/ทรัพย์สิน"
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

      <DataTable<PmRow>
        columns={columns}
        dataSource={filtered}
        loading={loading}
        rowKey="id"
        emptyText="ไม่มีงาน PM"
        pagination={pagination}
      />

      {group ? <BottomNav group={group} /> : null}
    </div>
  );
}