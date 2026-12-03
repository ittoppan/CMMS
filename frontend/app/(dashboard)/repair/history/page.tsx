"use client";

import { useState, useMemo, useEffect } from "react";
import { t, statusText } from "@/lib/i18n";
import { usePageHero } from "@/lib/i18n";
import { normalizeRepairStatus } from "@/lib/repair-status";
import AndonLamp from "@/components/AndonLamp";
import { COST_COMPONENT_LABELS, COST_AVAILABILITY_LABELS, costAvailabilityLabel, type CostWorkOrderBreakdown } from "@/lib/cost";
import { useRouter } from "next/navigation";
import { type ColumnDef } from "@tanstack/react-table";
import { Search, RefreshCw, ClipboardList } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Card } from "@astryxdesign/core/Card";
import { Alert } from "@/components/ui/alert";
import { PageHeader } from "@/components/layout";
import { DataTable, type UiTableFeatures } from "@/components/ui/table";

interface HistoryWO extends Record<string, unknown> {
  id: string;
  rawId: number;
  woNumber: string;
  asset: string;
  title: string;
  status: string;
  assignee: string;
  requestDate: string;
  completedDate: string;
  rootCause: string;
  cost: CostWorkOrderBreakdown | null;
  downtimeMinutes: number;
  outsourceBy: string;
}

const statusColors: Record<string, React.CSSProperties> = {
  completed: { background: "var(--cmms-success-light)", color: "var(--cmms-success-dark)" },
  closed: { background: "var(--cmms-success-light)", color: "var(--cmms-success-dark)" },
  resolved: { background: "var(--cmms-success-light)", color: "var(--cmms-success-dark)" },
  rejected: { background: "var(--cmms-danger-light)", color: "var(--cmms-danger-dark)" },
  in_progress: { background: "var(--cmms-primary-light)", color: "var(--cmms-primary-hover)" },
  open: { background: "var(--cmms-warning-light)", color: "var(--cmms-warning-dark)" },
};

// สถานะที่ถือเป็น "จบงานแล้ว" (แสดงในประวัติ)
const CLOSED_STATUSES = ["completed", "closed", "resolved", "rejected", "cancelled"];

export default function RepairHistoryPage() {
  const hero = usePageHero("repair/history");

  const router = useRouter();
  const [workOrders, setWorkOrders] = useState<HistoryWO[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [outsourceFilter, setOutsourceFilter] = useState<"all" | "in" | "out">("all");

  const fetchHistory = async () => {
    setLoading(true);
    try {
      // ดึงเฉพาะงานที่ปิดแล้วเมื่อ API รองรับ เพื่อลดปริมาณข้อมูล (fallback: กรองฝั่ง client)
      const res = await fetch("/api/v1/repair.php?status=completed_all");
      if (!res.ok) {
        if (res.status === 403) { setWorkOrders([]); setError(null); setLoading(false); return; }
        throw new Error(`HTTP ${res.status}`);
      }
      const json = await res.json();
      const rows = Array.isArray(json) ? json : (Array.isArray(json?.items) ? json.items : []);
      if (Array.isArray(rows)) {
        const fetched = rows
          .filter((row: any) => {
            const k = normalizeRepairStatus(row.status);
            return !row.status || CLOSED_STATUSES.includes(k) || CLOSED_STATUSES.includes(String(row.status || "").toLowerCase());
          })
          .map((row: any) => ({
            rawId: row.id,
            id: `wo-${row.id}`,
            woNumber: row.work_order_no || `WO-${row.id}`,
            asset: row.asset_name || "ไม่ระบุ",
            title: row.title || "",
            status: row.status || "closed",
            assignee: row.assigned_name || "ไม่ระบุ",
            requestDate: row.created_at ? row.created_at.split(" ")[0] : "-",
            completedDate: row.completed_at ? row.completed_at.split(" ")[0] : "-",
            rootCause: row.root_cause || row.resolution || row.solution || row.diagnosis || "",
            // ใช้ canonical breakdown เดียวกับ /cost (ไม่บวก cost_parts/cost_labor/cost_outsource เอง)
            cost: row.cost_breakdown ?? null,
            downtimeMinutes: parseInt(row.downtime_minutes) || 0,
            outsourceBy: row.outsource_by || "",
          }));
        setWorkOrders(fetched);
      }
    } catch (e) {
      setError("ไม่สามารถโหลดประวัติงานซ่อมได้ กรุณาลองใหม่อีกครั้ง");
    }
    setLoading(false);
  };

  useEffect(() => {
    fetchHistory();
    setError(null);
  }, []);

  const filtered = useMemo(() => {
    return workOrders.filter((wo) => {
      const q = search.toLowerCase();
      const matchSearch =
        !q ||
        wo.woNumber.toLowerCase().includes(q) ||
        wo.asset.toLowerCase().includes(q) ||
        wo.assignee.toLowerCase().includes(q);
      const matchStatus = !statusFilter || wo.status === statusFilter;
      const matchOutsource = outsourceFilter === "all" || (outsourceFilter === "out" ? !!wo.outsourceBy : !wo.outsourceBy);
      return matchSearch && matchStatus && matchOutsource;
    });
  }, [search, statusFilter, outsourceFilter, workOrders]);

  // สถิติรวมของประวัติ
  const stats = useMemo(() => {
    const total = workOrders.length;
    let costParts = 0;
    let costLabor = 0;
    let costOutsource = 0;
    let partsAvailable = true;
    let laborAvailable = true;
    let externalAvailable = true;
    for (const w of workOrders) {
      const c = w.cost;
      if (!c) {
        partsAvailable = false;
        laborAvailable = false;
        externalAvailable = false;
        continue;
      }
      costParts += Number(c.parts.total) || 0;
      costLabor += Number(c.labor.value) || 0;
      costOutsource += Number(c.external.value) || 0;
      if (!c.parts.available) partsAvailable = false;
      if (!c.labor.available) laborAvailable = false;
      if (!c.external.available) externalAvailable = false;
    }
    const downtime = workOrders.reduce((s, w) => s + w.downtimeMinutes, 0);
    return { total, costParts, costLabor, costOutsource, partsAvailable, laborAvailable, externalAvailable, downtime };
  }, [workOrders]);

  const columns: ColumnDef<UiTableFeatures, HistoryWO>[] = [
    {
      accessorKey: "woNumber",
      header: t("tbl.wo_no_short"),
      cell: ({ row }: { row: { original: HistoryWO } }) => (
        <span className="font-bold text-[var(--cmms-primary)]">{row.original.woNumber}</span>
      ),
    },
    {
      accessorKey: "asset",
      header: t("tbl.asset_full"),
      cell: ({ row }: { row: { original: HistoryWO } }) => {
        const item = row.original;
        return (
          <div className="flex flex-col gap-0">
            <span className="font-semibold">{item.asset}</span>
            {(item.title || item.outsourceBy) && (
              <div className="flex flex-wrap items-center gap-2">
                {item.title && <span className="text-sm text-[var(--cmms-text-secondary)]">{item.title}</span>}
                {item.outsourceBy && (
                  <span className="cmms-andon-chip" style={{ background: "var(--cmms-warning-light)", color: "var(--cmms-warning-dark)" }}>
                    ภายนอก{item.outsourceBy ? ` · ${item.outsourceBy}` : ""}
                  </span>
                )}
              </div>
            )}
          </div>
        );
      },
    },
    {
      accessorKey: "status",
      header: t("tbl.status"),
      cell: ({ row }: { row: { original: HistoryWO } }) => (
        <span className="cmms-andon-chip" style={statusColors[row.original.status] || { background: "var(--cmms-bg-muted)", color: "var(--cmms-text-secondary)" }}>
          {statusText(row.original.status, row.original.status)}
        </span>
      ),
    },
    { accessorKey: "assignee", header: t("tbl.assignee") },
    { accessorKey: "requestDate", header: t("tbl.request_date") },
    { accessorKey: "completedDate", header: t("tbl.completed_date") },
    {
      accessorKey: "rootCause",
      header: t("tbl.root_cause"),
      cell: ({ row }: { row: { original: HistoryWO } }) => (
        <span className="line-clamp-2 block text-sm text-[var(--cmms-text-secondary)]">
          {row.original.rootCause || "-"}
        </span>
      ),
    },
    {
      id: "cost",
      header: t("tbl.cost"),
      cell: ({ row }: { row: { original: HistoryWO } }) => {
        const item = row.original;
        const cost = item.cost;
        const total = cost?.total ?? 0;
        if (!cost) {
          return <span className="text-[var(--cmms-text-secondary)]">—</span>;
        }
        if (total <= 0) {
          return <span className="text-[var(--cmms-text-secondary)]">-</span>;
        }
        const incomplete = !cost.parts.available || !cost.labor.available || !cost.external.available;
        return (
          <span className="inline-flex items-center gap-1.5">
            <span className="font-semibold">{total.toLocaleString("th-TH", { minimumFractionDigits: 2 })}</span>
            {incomplete && (
              <span title={COST_AVAILABILITY_LABELS.incomplete}>
                <AndonLamp status="warn" size="sm" decorative />
              </span>
            )}
          </span>
        );
      },
    },
    {
      id: "actions",
      header: t("tbl.actions"),
      enableSorting: false,
      cell: ({ row }: { row: { original: HistoryWO } }) => (
        <Button size="sm" variant="secondary" onClick={() => router.push(`/repair/view?id=${row.original.rawId}`)}>
          ดูรายละเอียด
        </Button>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      {error && (
        <Alert variant="danger" title="เกิดข้อผิดพลาด" description={error} />
      )}
      {(!stats.partsAvailable || !stats.laborAvailable || !stats.externalAvailable) && (
        <Alert
          variant="warning"
          title={`ข้อมูลต้นทุนยังไม่ครบถ้วน — บางส่วนแสดงเป็น ${costAvailabilityLabel(false)}`}
          description="ยอดรวมคำนวณจากค่าที่บันทึกไว้; คอมโพเนนต์ที่ขาดข้อมูลจะแสดงสถานะ Not Available"
        />
      )}

      {/* Header */}
      <PageHeader
        eyebrow={<p className="cmms-eyebrow">Repair History · CMMS-TOPPAN</p>}
        title="ประวัติงานซ่อม"
        description="รายการใบสั่งงานที่เสร็จสิ้นแล้วทั้งหมด"
        actions={[
          <Button key="refresh" variant="secondary" onClick={fetchHistory} className="gap-2">
            <RefreshCw size={16} strokeWidth={1.75} aria-hidden="true" />
            {t("action.refresh")}
          </Button>,
        ]}
      />

      {/* Stat cards */}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-3 xl:grid-cols-5">
        <Card padding={0} className="cmms-kpi-card green">
          <div className="space-y-2 p-5">
            <div className="flex items-center gap-2">
              <AndonLamp status="ok" size="sm" decorative />
              <span className="text-sm text-[var(--cmms-text-secondary)]">งานที่เสร็จสิ้น</span>
            </div>
            <div className="cmms-kpi-value">
              {(stats.total)}
              <span className="cmms-kpi-unit">งาน</span>
            </div>
          </div>
        </Card>
        <Card padding={0} className="cmms-kpi-card blue">
          <div className="space-y-2 p-5">
            <div className="flex items-center gap-2">
              <AndonLamp status={stats.partsAvailable ? "ok" : "warn"} size="sm" decorative />
              <span className="text-sm text-[var(--cmms-text-secondary)]">{COST_COMPONENT_LABELS.parts}</span>
            </div>
            <div className="cmms-kpi-value">
              {(stats.costParts).toLocaleString("th-TH", { minimumFractionDigits: 2 })}
              <span className="cmms-kpi-unit">บาท</span>
            </div>
            <div className="text-xs text-[var(--cmms-text-secondary)]">{costAvailabilityLabel(stats.partsAvailable)}</div>
          </div>
        </Card>
        <Card padding={0} className="cmms-kpi-card cyan">
          <div className="space-y-2 p-5">
            <div className="flex items-center gap-2">
              <AndonLamp status={stats.laborAvailable ? "ok" : "warn"} size="sm" decorative />
              <span className="text-sm text-[var(--cmms-text-secondary)]">{COST_COMPONENT_LABELS.labor}</span>
            </div>
            <div className="cmms-kpi-value">
              {(stats.costLabor).toLocaleString("th-TH", { minimumFractionDigits: 2 })}
              <span className="cmms-kpi-unit">บาท</span>
            </div>
            <div className="text-xs text-[var(--cmms-text-secondary)]">{costAvailabilityLabel(stats.laborAvailable)}</div>
          </div>
        </Card>
        <Card padding={0} className="cmms-kpi-card amber">
          <div className="space-y-2 p-5">
            <div className="flex items-center gap-2">
              <AndonLamp status={stats.externalAvailable ? "ok" : "warn"} size="sm" decorative />
              <span className="text-sm text-[var(--cmms-text-secondary)]">{COST_COMPONENT_LABELS.external}</span>
            </div>
            <div className="cmms-kpi-value">
              {(stats.costOutsource).toLocaleString("th-TH", { minimumFractionDigits: 2 })}
              <span className="cmms-kpi-unit">บาท</span>
            </div>
            <div className="text-xs text-[var(--cmms-text-secondary)]">{costAvailabilityLabel(stats.externalAvailable)}</div>
          </div>
        </Card>
        {stats.downtime > 0 && (
          <Card padding={0} className="cmms-kpi-card red">
            <div className="space-y-2 p-5">
              <div className="flex items-center gap-2">
                <AndonLamp status="down" size="sm" decorative />
                <span className="text-sm text-[var(--cmms-text-secondary)]">เวลาหยุดเครื่องรวม</span>
              </div>
              <div className="cmms-kpi-value">
                {(stats.downtime)}
                <span className="cmms-kpi-unit">นาที</span>
              </div>
            </div>
          </Card>
        )}
      </div>

      {/* Filter Toolbar */}
      <Card padding={0}>
        <div className="border-b p-5">
          <h2 className="flex items-center gap-2 text-base font-semibold text-[var(--cmms-text-primary)]">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg cmms-icon-tile">
              <ClipboardList size={16} strokeWidth={1.75} aria-hidden="true" />
            </span>
            ประวัติใบสั่งงาน
            <span className="cmms-count-pill">{filtered.length} รายการ</span>
          </h2>
        </div>
        <div className="p-5">
          <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center">
            <div className="relative min-w-0 flex-1 sm:max-w-xs">
              <Search
                size={16}
                strokeWidth={1.75}
                aria-hidden="true"
                className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[var(--cmms-text-muted)]"
              />
              <Input
                aria-label="ค้นหา"
                placeholder="ค้นหาเลขงาน, เครื่องจักร, ผู้รับผิดชอบ…"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="pl-9"
              />
            </div>
            <Select
              value={statusFilter || "__all__"}
              onValueChange={(v) => setStatusFilter(v === "__all__" ? "" : v)}
            >
              <SelectTrigger aria-label="สถานะ" className="sm:w-44">
                <SelectValue placeholder={t("action.filter_all_status")} />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="__all__">{t("action.filter_all_status")}</SelectItem>
                <SelectItem value="completed">เสร็จสิ้น</SelectItem>
                <SelectItem value="closed">ปิดงาน</SelectItem>
                <SelectItem value="resolved">แก้ไขแล้ว</SelectItem>
                <SelectItem value="rejected">ปฏิเสธ</SelectItem>
              </SelectContent>
            </Select>
            <div
              className="flex items-center gap-1 rounded-[10px] border border-[var(--cmms-border)] bg-[var(--cmms-bg-wash)] p-[3px]"
              role="group"
              aria-label="กรองงานใน/งานภายนอก"
            >
              {([
                { v: "all", label: "ทั้งหมด" },
                { v: "in", label: "งานใน" },
                { v: "out", label: "งานภายนอก" },
              ] as const).map((opt) => (
                <button
                  key={opt.v}
                  type="button"
                  onClick={() => setOutsourceFilter(opt.v)}
                  aria-pressed={outsourceFilter === opt.v}
                  style={{
                    minHeight: 40, display: "inline-flex", alignItems: "center", justifyContent: "center",
                    padding: "8px 12px", borderRadius: 7, border: "none", cursor: "pointer", fontSize: 12.5, fontWeight: 600,
                    background: outsourceFilter === opt.v ? "var(--cmms-bg-card)" : "transparent",
                    color: outsourceFilter === opt.v ? "var(--cmms-primary-hover)" : "var(--cmms-text-secondary)",
                    boxShadow: outsourceFilter === opt.v ? "0 1px 3px rgba(15,23,42,0.12)" : "none",
                  }}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>
        </div>
      </Card>

      {/* Table */}
      <DataTable
        exportFileName="repair-history"
        columns={columns}
        data={filtered}
        loading={loading}
        pageSize={10}
        getRowId={(row) => row.id}
        emptyTitle="ไม่พบประวัติงานซ่อม"
        emptyDescription="ลองเปลี่ยนตัวกรองหรือค้นหาด้วยคำอื่น"
      />
    </div>
  );
}
