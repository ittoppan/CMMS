"use client";

import { useEffect, useMemo, useState } from "react";
import { Alert, Button, Select, Tag, Typography } from "antd";
import { ReloadOutlined, DeleteOutlined, EyeOutlined, EditOutlined } from "@ant-design/icons";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import { useAuth } from "@/lib/auth/auth-context";
import { getUserGroup } from "@/config/user-groups";
import { apiJson } from "@/lib/api";
import { useListPage } from "@/lib/use-list-page";
import { usePermission } from "@/lib/use-permission";
import {
  BottomNav,
  ConfirmModal,
  DataTable,
  ForbiddenState,
  KpiStrip,
  ListToolbar,
  PageHeader,
  StatusTag,
} from "@/components/shared";

interface AssetRow {
  id: number;
  code: string;
  name: string;
  category: string;
  location: string;
  criticality: string;
  status: string;
  serial_number: string;
}

const STATUS_OPTIONS = [
  { value: "", label: "ทุกสถานะ" },
  { value: "active", label: "ใช้งาน" },
  { value: "under_repair", label: "กำลังซ่อม" },
  { value: "inactive", label: "ไม่ใช้งาน" },
  { value: "disposed", label: "จำหน่ายแล้ว" },
];

const CRITICALITY_OPTIONS = [
  { value: "", label: "ทุกระดับ" },
  { value: "A", label: "A" },
  { value: "B", label: "B" },
  { value: "C", label: "C" },
];

const CRITICALITY_COLOR: Record<string, string> = {
  A: "red",
  B: "orange",
  C: "default",
};

const ASSET_LIST_DEFAULTS = {
  q: "",
  criticality: "",
  status: "",
  page: "1",
} as const;

export default function AssetRegistryListClient() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { user, can } = useAuth();
  const access = usePermission("asset_registry", "view");
  const group = user ? getUserGroup(user.role_id, user.role_name) : null;

  const viewHref = (id: number) => {
    const params = new URLSearchParams(searchParams.toString());
    params.set("id", String(id));
    return `/asset_registry/view?${params.toString()}`;
  };

  const formHref = (id: number) => {
    const params = new URLSearchParams(searchParams.toString());
    params.set("id", String(id));
    return `/asset_registry/form?${params.toString()}`;
  };

  const [deleteTarget, setDeleteTarget] = useState<AssetRow | null>(null);
  const [deleting, setDeleting] = useState(false);

  const {
    rows,
    setRows,
    loading,
    error,
    setError,
    filtered,
    search,
    listState,
    setSearch,
    setFilter,
    fetchRows,
    pagination,
  } = useListPage<AssetRow>({
    apiPath: "/api/v1/asset_registry.php",
    defaults: ASSET_LIST_DEFAULTS,
    filterFn: (r, q, state) => {
      const matchSearch =
        !q ||
        (r.code || "").toLowerCase().includes(q) ||
        (r.name || "").toLowerCase().includes(q) ||
        (r.serial_number || "").toLowerCase().includes(q);
      const matchCrit = !state.criticality || r.criticality === state.criticality;
      const matchStatus = !state.status || r.status === state.status;
      return matchSearch && matchCrit && matchStatus;
    },
  });

  const stats = useMemo(() => {
    const total = rows.length;
    const active = rows.filter((r) => r.status === "active").length;
    const underRepair = rows.filter((r) => r.status === "under_repair").length;
    const criticalA = rows.filter((r) => r.criticality === "A").length;
    return [
      { key: "total", label: "ทั้งหมด", value: total },
      { key: "active", label: "ใช้งาน", value: active },
      { key: "repair", label: "กำลังซ่อม", value: underRepair },
      { key: "critical", label: "คลาส A", value: criticalA },
    ];
  }, [rows]);

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      const data = await apiJson<{ success?: boolean; error?: string }>(
        `/api/v1/asset_registry.php?id=${deleteTarget.id}`,
        { method: "DELETE" }
      );
      if (data?.success === false) throw new Error(data?.error || "ลบไม่สำเร็จ");
      // Update rows via the hook's setRows
      setRows((prev) => prev.filter((r) => r.id !== deleteTarget.id));
      setDeleteTarget(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : "ลบไม่สำเร็จ");
    } finally {
      setDeleting(false);
    }
  };

  const columns = [
    {
      title: "รหัส",
      dataIndex: "code",
      key: "code",
      render: (v: string, r: AssetRow) => (
        <Link href={viewHref(r.id)} style={{ fontWeight: 600 }}>
          {v || "-"}
        </Link>
      ),
    },
    {
      title: "ชื่อเครื่องจักร",
      dataIndex: "name",
      key: "name",
      render: (v: string, r: AssetRow) => (
        <div>
          <Typography.Text strong>{v || "-"}</Typography.Text>
          <div style={{ fontSize: 12, color: "#888" }}>
            {r.category || "-"} · {r.location || "-"}
          </div>
        </div>
      ),
    },
    {
      title: "ระดับ",
      dataIndex: "criticality",
      key: "criticality",
      render: (v: string) => <Tag color={CRITICALITY_COLOR[v] || "default"}>{v || "-"}</Tag>,
    },
    {
      title: "สถานะ",
      dataIndex: "status",
      key: "status",
      render: (v: string) => <StatusTag status={v} showPriority={false} size="small" />,
    },
    {
      title: "จัดการ",
      key: "actions",
      render: (_: unknown, r: AssetRow) => (
        <span style={{ display: "flex", gap: 4 }}>
          <Button
            size="small"
            icon={<EyeOutlined />}
            onClick={() => router.push(viewHref(r.id))}
          />
          {can("asset_registry", "edit") && (
            <Button
              size="small"
              icon={<EditOutlined />}
              onClick={() => router.push(formHref(r.id))}
            />
          )}
          {can("asset_registry", "delete") && (
            <Button
              size="small"
              danger
              icon={<DeleteOutlined />}
              onClick={() => setDeleteTarget(r)}
            />
          )}
        </span>
      ),
    },
  ];

  useEffect(() => {
    if (access === "granted") fetchRows();
  }, [access, fetchRows]);

  if (access === "pending") {
    return null;
  }

  if (access === "denied") {
    return <ForbiddenState message="คุณไม่มีสิทธิ์ดูรายการเครื่องจักร กรุณาติดต่อผู้ดูแลระบบหากต้องการสิทธิ์เพิ่มเติม" />;
  }

  return (
    <div style={{ paddingBottom: group ? 72 : 16 }}>
      <PageHeader
        title="เครื่องจักร"
        subtitle="ทะเบียนเครื่องจักร"
        actions={
          <>
            <Button icon={<ReloadOutlined />} onClick={fetchRows} loading={loading}>
              รีเฟรช
            </Button>
            {can("asset_registry", "create") && (
              <Button type="primary" onClick={() => router.push("/asset_registry/form")}>
                เพิ่มเครื่องจักร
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
        searchPlaceholder="ค้นหารหัส/ชื่อ/Serial No"
        filters={
          <>
            <Select
              value={listState.criticality}
              onChange={(v) => setFilter("criticality", v)}
              style={{ minWidth: 120 }}
              options={CRITICALITY_OPTIONS}
            />
            <Select
              value={listState.status}
              onChange={(v) => setFilter("status", v)}
              style={{ minWidth: 140 }}
              options={STATUS_OPTIONS}
            />
          </>
        }
      />

      <DataTable<AssetRow>
        columns={columns}
        dataSource={filtered}
        loading={loading}
        rowKey="id"
        emptyText="ไม่มีเครื่องจักร"
        pagination={pagination}
      />

      <ConfirmModal
        open={!!deleteTarget}
        title="ยืนยันการลบเครื่องจักร"
        description={deleteTarget ? `ลบ ${deleteTarget.code} - ${deleteTarget.name} ?` : undefined}
        danger
        loading={deleting}
        onConfirm={handleDelete}
        onCancel={() => setDeleteTarget(null)}
      />

      {group ? <BottomNav group={group} /> : null}
    </div>
  );
}