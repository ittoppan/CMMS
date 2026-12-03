"use client";

import { useState, useEffect, useCallback } from "react";
import { useRouter } from "next/navigation";
import { usePageHero } from "@/lib/i18n";
import { Card } from "@astryxdesign/core/Card";
import { Button } from "@/components/ui/button";
import { PageHeader } from "@/components/layout";
import { Input } from "@/components/ui/input";
import { EmptyState } from "@/components/ui/empty-state";
import { Badge } from "@/components/ui/badge";
import { useMenuPermission } from "@/lib/useMenuPermission";
import AndonLamp from "@/components/AndonLamp";
import { apiFetch } from "@/lib/api";
import {
  Plus,
  Search,
  CalendarDays,
  ClipboardList,
  Users,
  Wrench,
  Eye,
  SquarePen,
  CheckCircle2,
  PauseCircle,
  Layers,
  Gauge,
  ArrowRight,
} from "lucide-react";

interface PMPlan {
  id: number;
  code: string;
  name: string;
  description: string | null;
  plan_type: string;
  frequency_type: string;
  frequency_interval: number;
  meter_unit: string | null;
  meter_interval: number | null;
  meter_id?: number | null;
  meter_name?: string | null;
  meter_code?: string | null;
  lead_days: number;
  reminder_days: number;
  is_active: number;
  status: string;
  priority: string;
  estimated_duration_minutes: number | null;
  start_date: string | null;
  end_date: string | null;
  instructions: string | null;
  responsible_name: string | null;
  asset_count: number;
  template_count: number;
  next_due: string | null;
  last_completed_at: string | null;
  cycle_count: number;
}

const freqLabels: Record<string, string> = {
  daily: "รายวัน",
  weekly: "รายสัปดาห์",
  monthly: "รายเดือน",
  quarterly: "รายไตรมาส",
  semi_annual: "ทุก 6 เดือน",
  yearly: "รายปี",
  custom: "กำหนดเอง",
  meter_based: "ตามมิเตอร์",
};

interface CbmPlantRow {
  plan_id: number;
  plan_code: string | null;
  plan_name: string | null;
  asset_id: number;
  asset_code: string | null;
  asset_name: string | null;
  meter_unit: string;
  meter_interval: number;
  status: "due" | "near" | "ok" | "no_reading" | "no_baseline";
  current: number | null;
  baseline: number | null;
  target: number | null;
  remaining: number | null;
  used_pct: number | null;
  open_pm_id: number | null;
}

interface CbmPlantResponse {
  items: CbmPlantRow[];
  summary: { pairs: number; due: number; near: number; ok: number; no_reading: number; no_baseline: number };
  counts: number;
}

const cbmStatusUi: Record<string, { label: string; variant: "neutral" | "primary" | "success" | "warning" | "danger" | "info" }> = {
  due: { label: "ถึงกำหนด/เกิน", variant: "danger" },
  near: { label: "ใกล้ถึง (≥90%)", variant: "warning" },
  ok: { label: "ยังไม่ถึง", variant: "success" },
  no_reading: { label: "ยังไม่มีค่าวัด", variant: "neutral" },
  no_baseline: { label: "ยังไม่มี baseline", variant: "info" },
};

const priorityStyle: Record<string, React.CSSProperties> = {
  low: { background: "var(--cmms-bg-muted)", color: "var(--cmms-text-secondary)" },
  medium: { background: "var(--cmms-warning-light)", color: "var(--cmms-warning-dark)" },
  high: { background: "var(--cmms-danger-light)", color: "var(--cmms-danger-dark)" },
  urgent: { background: "var(--cmms-danger)", color: "#fff" },
};

const freqChipStyle: Record<string, React.CSSProperties> = {
  daily: { background: "var(--cmms-primary-light)", color: "var(--cmms-primary-hover)" },
  weekly: { background: "var(--cmms-warning-light)", color: "var(--cmms-warning-dark)" },
  monthly: { background: "var(--cmms-success-light)", color: "var(--cmms-success-dark)" },
  quarterly: { background: "var(--cmms-primary-light)", color: "var(--cmms-primary-hover)" },
  semi_annual: { background: "var(--cmms-info-light, #e0f2fe)", color: "var(--cmms-info, #0284c7)" },
  yearly: { background: "var(--cmms-bg-muted)", color: "var(--cmms-text-secondary)" },
  custom: { background: "var(--cmms-bg-muted)", color: "var(--cmms-text-secondary)" },
  meter_based: { background: "var(--cmms-info-light, #e0f2fe)", color: "var(--cmms-info, #0284c7)" },
};

export default function PMPlansPage() {
  const hero = usePageHero("pm_am/plans");
  const router = useRouter();
  const { canShow } = useMenuPermission();
  const [plans, setPlans] = useState<PMPlan[]>([]);
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [cbm, setCbm] = useState<CbmPlantResponse | null>(null);
  const [cbmOnlyActionable, setCbmOnlyActionable] = useState(true);
  const [cbmBusy, setCbmBusy] = useState<Record<string, boolean>>({});
  const [cbmNotice, setCbmNotice] = useState<{ kind: "success" | "error"; text: string } | null>(null);

  const load = async () => {
    try {
      setLoading(true);
      const res = await fetch("/api/v1/pm_plans.php", { credentials: "include" });
      const json = await res.json();
      if (json?.status === "success" && Array.isArray(json.data)) setPlans(json.data);
      else setError(json?.error || "โหลดข้อมูลไม่สำเร็จ");
    } catch {
      setError("ไม่สามารถเชื่อมต่อระบบได้ กรุณาลองใหม่อีกครั้ง");
    } finally {
      setLoading(false);
    }
  };

  const loadCbm = useCallback(async () => {
    try {
      const res = await fetch("/api/v1/pm_plans.php?meters=1", { credentials: "include" });
      const j = await res.json();
      if (Array.isArray(j?.items)) setCbm(j as CbmPlantResponse);
    } catch { /* optional */ }
  }, []);

  useEffect(() => {
    let alive = true;
    fetch("/api/v1/pm_plans.php?meters=1", { credentials: "include" })
      .then((r) => r.json())
      .then((j) => { if (alive && Array.isArray(j?.items)) setCbm(j as CbmPlantResponse); })
      .catch(() => {});
    return () => { alive = false; };
  }, []);

  const generateFromCbm = async (r: CbmPlantRow) => {
    const key = `${r.asset_id}-${r.plan_id}`;
    if (cbmBusy[key]) return;
    setCbmBusy((s) => ({ ...s, [key]: true }));
    setCbmNotice(null);
    try {
      const res = await apiFetch("/api/v1/pm_plans.php?action=generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ plan_id: r.plan_id }),
      });
      const j = await res.json();
      if (j?.success) {
        const created = Number(j.created || 0);
        const skipped = Number(j.skipped || 0);
        setCbmNotice({ kind: "success", text: `สร้างรอบ PM แผน ${r.plan_code || r.plan_name || r.plan_id} สำเร็จ ${created} รอบ (ข้าม ${skipped})` });
        await Promise.all([loadCbm(), load()]);
      } else {
        setCbmNotice({ kind: "error", text: j?.error || "สร้างรอบไม่สำเร็จ" });
      }
    } catch {
      setCbmNotice({ kind: "error", text: "ไม่สามารถเชื่อมต่อระบบได้ กรุณาลองใหม่อีกครั้ง" });
    } finally {
      setCbmBusy((s) => ({ ...s, [key]: false }));
    }
  };

  useEffect(() => { load(); }, []);

  const today = new Date().toISOString().slice(0, 10);
  const weekOut = new Date(Date.now() + 7 * 86400000).toISOString().slice(0, 10);
  const filtered = plans.filter((p) => (p.code + " " + p.name + " " + (p.description || "")).toLowerCase().includes(search.toLowerCase()));
  const activeCount = plans.filter((p) => p.status === "active" && p.is_active === 1).length;
  const dueSoonCount = plans.filter((p) => p.next_due && p.next_due <= weekOut && p.next_due >= today).length;
  const overduePlanCount = plans.filter((p) => p.next_due && p.next_due < today && p.status === "active" && p.is_active === 1).length;

  const cbmActionable = (cbm?.items || []).filter((r) => r.status === "due" || r.status === "near");
  const cbmRows = cbmOnlyActionable ? cbmActionable : cbm?.items || [];
  const cbmShown = cbmRows.slice(0, 8);

  if (!canShow("pm_am/plans")) {
    return <EmptyState icon={<ClipboardList size={28} strokeWidth={1.5} />} title="ไม่มีสิทธิ์เข้าถึง" description="โปรดติดต่อผู้ดูแลระบบ" />;
  }

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow={<p className="cmms-eyebrow">{hero.eyebrow}</p>}
        title={hero.title}
        description="แผนแม่แบบบำรุงรักษา (กำหนดความถี่/เครื่องจักร/เช็คชีท) และสถานะรอบถัดไปจากข้อมูลจริง"
        primaryAction={
          <Button onClick={() => router.push("/pm_am/plans/create")}>
            <Plus size={16} strokeWidth={1.75} aria-hidden="true" />สร้างแผน PM ใหม่
          </Button>
        }
        actions={[
          <Button key="cycles" variant="secondary" onClick={() => router.push("/pm_am")}>
            <Layers size={16} strokeWidth={1.75} aria-hidden="true" />รอบงาน PM (PM Cycles)
          </Button>,
        ]}
      />

      <div className="grid grid-cols-2 gap-4 xl:grid-cols-5">
        <Card padding={0} className="cmms-kpi-card blue">
          <div className="flex items-center gap-3 p-4">
            <AndonLamp status="idle" size="sm" decorative />
            <div>
              <p className="text-sm text-[var(--cmms-text-secondary)]">แผนทั้งหมด</p>
              <p className="cmms-kpi-value">{plans.length} <span className="cmms-kpi-unit">แผน</span></p>
            </div>
          </div>
        </Card>
        <Card padding={0} className="cmms-kpi-card green">
          <div className="flex items-center gap-3 p-4">
            <AndonLamp status="ok" size="sm" decorative />
            <div>
              <p className="text-sm text-[var(--cmms-text-secondary)]">เปิดใช้งาน</p>
              <p className="cmms-kpi-value">{activeCount} <span className="cmms-kpi-unit">แผน</span></p>
            </div>
          </div>
        </Card>
        <Card padding={0} className="cmms-kpi-card amber">
          <div className="flex items-center gap-3 p-4">
            <AndonLamp status="warn" size="sm" decorative />
            <div>
              <p className="text-sm text-[var(--cmms-text-secondary)]">ครบกำหนดภายใน 7 วัน</p>
              <p className="cmms-kpi-value">{dueSoonCount} <span className="cmms-kpi-unit">แผน</span></p>
            </div>
          </div>
        </Card>
        <Card padding={0} className="cmms-kpi-card red">
          <div className="flex items-center gap-3 p-4">
            <AndonLamp status={overduePlanCount > 0 ? "down" : "idle"} size="sm" decorative />
            <div>
              <p className="text-sm text-[var(--cmms-text-secondary)]">รอบถัดไปเลยกำหนด (แผนใช้งาน)</p>
              <p className="cmms-kpi-value">{overduePlanCount} <span className="cmms-kpi-unit">แผน</span></p>
            </div>
          </div>
        </Card>
        <Card padding={0} className="cmms-kpi-card cyan">
          <div className="flex items-center gap-3 p-4">
            <AndonLamp status="warn" size="sm" decorative />
            <div>
              <p className="text-sm text-[var(--cmms-text-secondary)]">รอบที่สร้างแล้ว</p>
              <p className="cmms-kpi-value">{plans.reduce((s, p) => s + (p.cycle_count || 0), 0)} <span className="cmms-kpi-unit">รอบ</span></p>
            </div>
          </div>
        </Card>
      </div>

      {error && (
        <div className="rounded-[10px] border p-4 text-sm font-medium" style={{ borderColor: "var(--cmms-danger)", background: "var(--cmms-danger-light)" }}>
          {error}
        </div>
      )}

      {cbm && cbm.summary.pairs > 0 && (
        <Card padding={0}>
          <div className="space-y-4 p-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <div className="cmms-icon-tile"><Gauge size={16} strokeWidth={1.75} aria-hidden="true" /></div>
                <h2 className="font-bold">PM ตามมิเตอร์ (CBM)</h2>
                <span className="cmms-count-pill">{cbm.summary.pairs} คู่เครื่อง×แผน</span>
              </div>
              <div className="flex gap-2">
                <Button variant={cbmOnlyActionable ? "primary" : "outline"} size="sm" onClick={() => setCbmOnlyActionable(true)}>ต้องดำเนินการ {cbmActionable.length}</Button>
                <Button variant={cbmOnlyActionable ? "outline" : "primary"} size="sm" onClick={() => setCbmOnlyActionable(false)}>ทั้งหมด {cbm.summary.pairs}</Button>
              </div>
            </div>

            <div className="grid grid-cols-3 gap-2 text-center">
              <div className="rounded-lg border p-3" style={{ borderColor: "var(--cmms-border)" }}>
                <p className="text-xs text-[var(--cmms-text-secondary)]">ถึงกำหนดแล้ว</p>
                <p className="text-lg font-bold" style={{ color: cbm.summary.due > 0 ? "var(--cmms-danger)" : "var(--cmms-text-primary)" }}>{cbm.summary.due}</p>
              </div>
              <div className="rounded-lg border p-3" style={{ borderColor: "var(--cmms-border)" }}>
                <p className="text-xs text-[var(--cmms-text-secondary)]">ใกล้ถึง (≥90%)</p>
                <p className="text-lg font-bold" style={{ color: cbm.summary.near > 0 ? "var(--cmms-warning-dark)" : "var(--cmms-text-primary)" }}>{cbm.summary.near}</p>
              </div>
              <div className="rounded-lg border p-3" style={{ borderColor: "var(--cmms-border)" }}>
                <p className="text-xs text-[var(--cmms-text-secondary)]">ยังไม่มีค่าวัด</p>
                <p className="text-lg font-bold">{cbm.summary.no_reading + cbm.summary.no_baseline}</p>
              </div>
            </div>

            {cbmNotice && (
              <div
                className="rounded-[10px] border p-3 text-sm font-medium"
                style={cbmNotice.kind === "success"
                  ? { borderColor: "var(--cmms-success)", background: "var(--cmms-success-light)", color: "var(--cmms-success-dark)" }
                  : { borderColor: "var(--cmms-danger)", background: "var(--cmms-danger-light)" }}
              >
                {cbmNotice.text}
              </div>
            )}

            {cbmShown.length === 0 ? (
              <p className="py-4 text-center text-sm text-[var(--cmms-text-muted)]">ไม่มีแผนตามมิเตอร์ที่ถึงหรือใกล้ถึงเป้าหมาย</p>
            ) : (
              <div className="space-y-2">
                {cbmShown.map((r) => {
                  const ui = cbmStatusUi[r.status] || cbmStatusUi.ok;
                  const unit = r.meter_unit || "";
                  const fmt = (v: number | null) => (v != null ? `${v.toLocaleString("th-TH")} ${unit}`.trim() : "—");
                  return (
                    <div key={`${r.asset_id}-${r.plan_id}`} className="flex flex-wrap items-center justify-between gap-2 rounded-lg border p-3" style={{ borderColor: "var(--cmms-border)", background: "var(--cmms-bg-card)" }}>
                      <div className="min-w-0">
                        <p className="text-sm font-bold">{r.asset_code}{r.asset_name ? ` · ${r.asset_name}` : ""}</p>
                        <p className="text-xs text-[var(--cmms-text-secondary)]">{r.plan_code ? `${r.plan_code} · ` : ""}{r.plan_name}</p>
                        <p className="mt-1 text-xs text-[var(--cmms-text-muted)]">ปัจจุบัน {fmt(r.current)} · เป้าหมาย {fmt(r.target)} · คงเหลือ {fmt(r.remaining)}{r.used_pct != null ? ` · ใช้ไป ${r.used_pct}%` : ""}</p>
                      </div>
                      <div className="flex shrink-0 flex-wrap items-center justify-end gap-2">
                        <Badge variant={ui.variant} dot>{ui.label}</Badge>
                        {r.open_pm_id ? (
                          <Button variant="outline" size="sm" onClick={() => router.push(`/pm_am/view?id=${r.open_pm_id}`)}>เปิดรอบ PM <ArrowRight size={13} strokeWidth={2} aria-hidden="true" /></Button>
                        ) : (r.status === "due" || r.status === "near") ? (
                          <Button variant="primary" size="sm" disabled={!!cbmBusy[`${r.asset_id}-${r.plan_id}`]} onClick={() => generateFromCbm(r)}>
                            {cbmBusy[`${r.asset_id}-${r.plan_id}`] ? "กำลังสร้าง…" : "สร้างรอบ PM"}
                          </Button>
                        ) : null}
                        <Button variant="ghost" size="sm" onClick={() => router.push(`/pm_am/plans/${r.plan_id}`)}>แผน</Button>
                      </div>
                    </div>
                  );
                })}
                {cbmRows.length > cbmShown.length && (
                  <p className="text-center text-xs text-[var(--cmms-text-muted)]">แสดง {cbmShown.length} จาก {cbmRows.length} รายการ — ดูที่เหลือได้จากรายละเอียดแผน</p>
                )}
              </div>
            )}
          </div>
        </Card>
      )}

      <Card padding={0}>
        <div className="space-y-4 p-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <div className="cmms-icon-tile"><ClipboardList size={16} strokeWidth={1.75} aria-hidden="true" /></div>
              <h2 className="font-bold">แผนงาน PM ทั้งหมด</h2>
              <span className="cmms-count-pill">{filtered.length} แผน</span>
            </div>
            <div className="relative min-w-0 max-w-[280px]">
              <Search size={16} strokeWidth={1.75} aria-hidden="true" className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[var(--cmms-text-muted)]" />
              <Input aria-label="ค้นหา" className="pl-9" placeholder="ค้นหารหัส / ชื่อแผน…" enterKeyHint="search" value={search} onChange={(e) => setSearch(e.target.value)} />
            </div>
          </div>

          {loading ? (
            <p className="py-8 text-center text-sm text-[var(--cmms-text-muted)]">กำลังโหลดข้อมูล…</p>
          ) : filtered.length === 0 ? (
            <EmptyState icon={<CalendarDays size={28} strokeWidth={1.5} aria-hidden="true" />} title={search ? "ไม่พบแผนที่ค้นหา" : "ยังไม่มีแผน PM"} description={search ? "ลองค้นหาด้วยคำอื่น" : 'กด "สร้างแผน PM ใหม่" เพื่อเริ่มต้น'} />
          ) : (
            <div className="grid grid-cols-1 gap-3 lg:grid-cols-2">
              {filtered.map((p) => {
                const nextDue = p.next_due ? String(p.next_due).slice(0, 10) : "";
                const isOverdueNext = !!(nextDue && nextDue < today && p.status === "active" && p.is_active === 1);
                const isDueSoon = !!(nextDue && nextDue >= today && nextDue <= weekOut && p.status === "active" && p.is_active === 1);
                return (
                  <div key={p.id} className="rounded-lg border p-4 transition hover:shadow-sm" style={{ borderColor: "var(--cmms-border)", background: "var(--cmms-bg-card)" }}>
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0 space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="cmms-andon-chip" style={{ background: "var(--cmms-bg-muted)", color: "var(--cmms-primary-hover)", fontFamily: "'Sarabun', sans-serif" }}>{p.code}</span>
                          <span className="cmms-andon-chip" style={freqChipStyle[p.frequency_type] || freqChipStyle.monthly}>{freqLabels[p.frequency_type] || p.frequency_type}</span>
                          <span className="cmms-andon-chip" style={priorityStyle[p.priority] || priorityStyle.medium}>{p.priority}</span>
                          {isOverdueNext && <span className="cmms-andon-chip" style={{ background: "var(--cmms-danger-light)", color: "var(--cmms-danger-dark)" }}>รอบถัดไปเลยกำหนด</span>}
                          {!isOverdueNext && isDueSoon && <span className="cmms-andon-chip" style={{ background: "var(--cmms-warning-light)", color: "var(--cmms-warning-dark)" }}>ครบกำหนดเร็ว ๆ นี้</span>}
                        </div>
                        <button className="block text-left font-bold hover:text-[var(--cmms-primary)]" onClick={() => router.push(`/pm_am/plans/${p.id}`)}>
                          {p.name}
                        </button>
                        {p.description && <p className="line-clamp-1 text-sm text-[var(--cmms-text-secondary)]">{p.description}</p>}
                        {p.frequency_type === "meter_based" && (
                          <p className="text-xs text-[var(--cmms-text-muted)]">
                            มิเตอร์: {p.meter_unit || "-"}{p.meter_interval != null ? ` · ทุก ${Number(p.meter_interval).toLocaleString("th-TH")} ${p.meter_unit || ""}` : ""}
                            {p.meter_id != null ? ` · ลิงก์ทะเบียน #${p.meter_id}` : " · fallback (หน่วย/ข้อมูลเดิม)"}
                          </p>
                        )}
                      </div>
                      <div className="flex shrink-0 gap-1.5">
                        <button type="button" onClick={() => router.push(`/pm_am/plans/${p.id}`)} aria-label="ดูรายละเอียด" className="inline-flex h-8 w-8 items-center justify-center rounded-lg hover:bg-[var(--cmms-bg-muted)]" style={{ color: "var(--cmms-text-secondary)" }}>
                          <Eye size={16} strokeWidth={1.75} aria-hidden="true" />
                        </button>
                        <button type="button" onClick={() => router.push(`/pm_am/plans/create?edit=${p.id}`)} aria-label="แก้ไขแผน" className="inline-flex h-8 w-8 items-center justify-center rounded-lg hover:bg-[var(--cmms-bg-muted)]" style={{ color: "var(--cmms-text-secondary)" }}>
                          <SquarePen size={16} strokeWidth={1.75} aria-hidden="true" />
                        </button>
                      </div>
                    </div>

                    <div className="mt-3 grid grid-cols-3 gap-2 border-t pt-3 text-center" style={{ borderColor: "var(--cmms-border)" }}>
                      <div>
                        <p className="text-xs text-[var(--cmms-text-secondary)]">เครื่องจักร</p>
                        <p className="flex items-center justify-center gap-1 text-sm font-bold"><Wrench size={13} aria-hidden="true" />{p.asset_count}</p>
                      </div>
                      <div>
                        <p className="text-xs text-[var(--cmms-text-secondary)]">เช็คชีท</p>
                        <p className="flex items-center justify-center gap-1 text-sm font-bold"><ClipboardList size={13} aria-hidden="true" />{p.template_count}</p>
                      </div>
                      <div>
                        <p className="text-xs text-[var(--cmms-text-secondary)]">รอบถัดไป</p>
                        <p className="text-sm font-bold" style={{ color: isOverdueNext ? "var(--cmms-danger)" : isDueSoon ? "var(--cmms-warning-dark)" : "var(--cmms-text-primary)" }}>
                          {nextDue || "-"}
                        </p>
                      </div>
                    </div>

                    <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
                      {p.status === "active" && p.is_active === 1 ? (
                        <span className="flex items-center gap-1.5 text-xs font-semibold" style={{ color: "var(--cmms-success-dark)" }}>
                          <CheckCircle2 size={13} aria-hidden="true" />เปิดใช้งาน
                        </span>
                      ) : (
                        <span className="flex items-center gap-1.5 text-xs font-semibold" style={{ color: "var(--cmms-text-secondary)" }}>
                          <PauseCircle size={13} aria-hidden="true" />{p.status === "cancelled" ? "ยกเลิกแล้ว" : "ปิดใช้งาน"}
                        </span>
                      )}
                      <span className="flex items-center gap-1 text-xs" style={{ color: "var(--cmms-text-secondary)" }}>
                        <Users size={13} aria-hidden="true" />{p.responsible_name || "ไม่ระบุ"}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </Card>
    </div>
  );
}
