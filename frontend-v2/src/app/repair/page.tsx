"use client";

import { useEffect, useMemo, useState } from "react";
import { Alert, Button, Select, Spin } from "antd";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { ReloadOutlined } from "@ant-design/icons";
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

interface RepairRow {
  id: number;
  work_order_no: string;
  asset_name: string;
  status: string;
  priority: string;
  assigned_name: string;
  created_at: string;
}

const REPAIR_LIST_DEFAULTS: Record<string, string> = { q: "", status: "", page: "1" };

export default function RepairListPage() {
  const router = useRouter();
  const { user, can } = useAuth();
  const { allowed } = useModuleGuard("repair");
  const group = user ? getUserGroup(user.role_id, user.role_name) : null;

  const [rows, setRows] = useState<RepairRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const { state: listState, search, page, setSearch, setFilter, setPage } = useListPageState(REPAIR_LIST_DEFAULTS);
  const pageSize = 10;

  const fetchRows = async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await apiJson<RepairRow[]>("/api/v1/repair.php");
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
        (r.work_order_no || "").toLowerCase().includes(q) ||
        (r.asset_name || "").toLowerCase().includes(q) ||
        (r.assigned_name || "").toLowerCase().includes(q);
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

  const columns = useMemo(
    () => [
      {
        title: "เลขที่",
        dataIndex: "work_order_no",
        key: "work_order_no",
        render: (v: string, r: RepairRow) => (
          <Link href={`/repair/view?id=${r.id}`} style={{ fontWeight: 600 }}>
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
    ],
    []
  );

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
        <KpiStrip items={stats} />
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
