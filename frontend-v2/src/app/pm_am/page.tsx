"use client";

import { useEffect, useMemo, useState } from "react";
import { Alert, Button, Select, Spin } from "antd";
import { ReloadOutlined, EyeOutlined, EditOutlined } from "@ant-design/icons";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useAuth } from "@/lib/auth/auth-context";
import { useModuleGuard } from "@/lib/use-module-guard";
import { getUserGroup } from "@/config/user-groups";
import { apiJson } from "@/lib/api";
import { useListPageState } from "@/lib/use-url-list-state";
import { STATUS_GROUPS, getStatusGroup } from "@/lib/status/status-map";
import {
  BottomNav,
  DataTable,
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

const PM_LIST_DEFAULTS: Record<string, string> = { q: "", status: "", page: "1" };

export default function PmListPage() {
  const router = useRouter();
  const { user, can } = useAuth();
  const { allowed } = useModuleGuard("pm_am");
  const group = user ? getUserGroup(user.role_id, user.role_name) : null;

  const [rows, setRows] = useState<PmRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const { state: listState, search, page, setSearch, setFilter, setPage } = useListPageState(PM_LIST_DEFAULTS);
  const pageSize = 10;

  const fetchRows = async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await apiJson<PmRow[]>("/api/v1/pm_am.php");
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


  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return rows.filter((r) => {
      const matchSearch =
        !q ||
        (r.title || "").toLowerCase().includes(q) ||
        String(r.asset_id ?? "").includes(q);
      const matchStatus = !listState.status || getStatusGroup(r.status) === listState.status;
      return matchSearch && matchStatus;
    });
  }, [rows, search, listState.status]);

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

  const columns = [
    { title: "ID", dataIndex: "id", key: "id" },
    {
      title: "ชื่องาน PM",
      dataIndex: "title",
      key: "title",
      render: (v: string, r: PmRow) => (
        <Link href={`/pm_am/view?id=${r.id}`} style={{ fontWeight: 600 }}>
          {v || "-"}
        </Link>
      ),
    },
    {
      title: "จัดการ",
      key: "actions",
      render: (_: unknown, r: PmRow) => (
        <span style={{ display: "flex", gap: 4 }}>
          <Button size="small" icon={<EyeOutlined />} onClick={() => router.push(`/pm_am/view?id=${r.id}`)} />
          {can("pm_am", "edit") && (
            <Button size="small" icon={<EditOutlined />} onClick={() => router.push(`/pm_am/form?id=${r.id}`)} />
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
        <KpiStrip items={stats} />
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
