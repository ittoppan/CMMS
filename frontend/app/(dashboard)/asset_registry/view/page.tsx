"use client";

// Machine Detail (asset_registry/view) — Phase 10
// แสดงข้อมูลเครื่องจักรครบทั้ง 13 ฟิลด์ + Quick Actions + ประวัติ (Repair/PM/Cal/Inspection)
// + ความสัมพันธ์ (BOM part, ผู้รับผิดชอบ) + QR — ใช้ data จริงจาก API เติม
// Responsive: Desktop grid / Tablet 2-col / Mobile stack (quick actions เต็มความกว้าง)

import { useState, useEffect, useMemo, useRef, useCallback } from "react";
import { useRouter } from "next/navigation";
import QRCode from "qrcode";
import { qrDarkColor } from "@/lib/qr-color";
import { usePageHero } from "@/lib/i18n";
import { useMenuPermission } from "@/lib/useMenuPermission";
import { fetchKnRelated } from "@/lib/knowledge";
import type { KnArticle } from "@/lib/knowledge";
import { Grid, VStack, HStack, PageHeader } from "@/components/layout";
import { KpiStrip } from "@/components/layout/kpi-strip";
import { Card } from "@astryxdesign/core/Card";
import { Table } from "@astryxdesign/core/Table";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { Alert } from "@/components/ui/alert";
import { EmptyState } from "@/components/ui/empty-state";
import { Spinner } from "@/components/ui/spinner";
import { Dialog } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import {
  Building2,
  Wrench,
  QrCode,
  SquarePen,
  ArrowLeft,
  Timer,
  Scale,
  Layers,
  User,
  MapPin,
  CalendarClock,
  ClipboardCheck,
  History,
  Network,
  PackageOpen,
  ArrowRight,
  ShieldAlert,
  Gauge,
  Droplets,
  Zap,
  Plus,
  Cable,
  Box,
} from "lucide-react";

// ── mobile detection (pattern เดียวกับ spare_parts page) ──
function useIsNarrow(): boolean {
  const [narrow, setNarrow] = useState(false);
  useEffect(() => {
    const mq = window.matchMedia("(max-width: 1024px)");
    const update = () => setNarrow(mq.matches);
    update();
    mq.addEventListener("change", update);
    return () => mq.removeEventListener("change", update);
  }, []);
  return narrow;
}

// ── แปลงสถานะจริงจาก DB (asset_registry.status enum) เป็นค่าที่ UI ใช้ ──
const dbStatusToUi: Record<string, string> = {
  active: "running",
  under_repair: "maintenance",
  inactive: "standby",
  disposed: "standby",
};

const statusMap: Record<string, { label: string }> = {
  running: { label: "กำลังทำงานปกติ" },
  breakdown: { label: "เครื่องเสีย" },
  maintenance: { label: "กำลังทำซ่อมบำรุง" },
  standby: { label: "พร้อมใช้งาน" },
};

const statusBadgeVariant: Record<string, "success" | "danger" | "warning" | "info"> = {
  running: "success",
  breakdown: "danger",
  maintenance: "warning",
  standby: "info",
};

const criticalityBadgeVariant: Record<string, "danger" | "warning" | "neutral"> = {
  A: "danger",
  B: "warning",
  C: "neutral",
};

type TimelineKind = "repair" | "pm" | "calibration" | "inspection";

type TimelineEvent = {
  key: string;
  kind: TimelineKind;
  date: string;
  title: string;
  detail: string;
  status?: string;
  statusVariant: "success" | "danger" | "warning" | "info" | "neutral";
  href?: string;
  cost?: number;
  assignee?: string;
};

const kindMeta: Record<TimelineKind, { label: string; icon: typeof Wrench }> = {
  repair: { label: "งานซ่อม", icon: Wrench },
  pm: { label: "PM/AM", icon: Timer },
  calibration: { label: "สอบเทียบ", icon: Scale },
  inspection: { label: "ตรวจเช็ค", icon: ClipboardCheck },
};

const INSPECTION_RESULT_LABELS: Record<string, string> = {
  pass: "ผ่าน", pass_with_warning: "ผ่าน (ข้อสังเกต)", fail: "ไม่ผ่าน", critical_fail: "วิกฤต",
};

function repairStatusVariant(s?: string): TimelineEvent["statusVariant"] {
  switch (s) {
    case "completed": return "success";
    case "in_progress": return "info";
    case "open": return "warning";
    case "cancelled": case "rejected": return "neutral";
    default: return "info";
  }
}

function pmStatusVariant(s?: string): TimelineEvent["statusVariant"] {
  switch (s) {
    case "completed": return "success";
    case "in_progress": return "info";
    case "overdue": return "danger";
    case "pending": return "warning";
    default: return "info";
  }
}

interface BomPart {
  id: number;
  part_code?: string;
  part_name?: string;
  unit?: string;
  stock_qty?: string | number;
  default_qty?: string | number;
  remarks?: string;
}

interface AssetData {
  id: number | string;
  code: string;
  name: string;
  description?: string;
  category?: string;
  location?: string;
  criticality?: "A" | "B" | "C";
  department?: string;
  department_id?: string | number;
  manufacturer?: string;
  model?: string;
  serial_number?: string;
  purchase_date?: string | null;
  warranty_expiry?: string | null;
  status?: string;
  responsible_user_id?: string | number;
  location_id?: string | number;
  work_zone_id?: string | number;
  barcode?: string;
  qr_code_path?: string;
  image_path?: string;
  instruction_manual?: string;
  in_place_edit?: string | number;
  running_hours_month?: string | number;
  created_at?: string;
  updated_at?: string;
}

interface UserRow {
  id: number | string;
  full_name: string;
}

interface PickingRow {
  id: number | string;
  asset_id?: string | number;
  asset_code?: string;
  title?: string;
  status?: string;
  assigned_to_name?: string;
  [k: string]: unknown;
}

interface RepairRow {
  id: number | string;
  work_order_no: string;
  title?: string;
  status?: string;
  assigned_name?: string;
  created_at?: string;
  completed_at?: string;
  parts_cost?: string | number;
  cost_labor?: string | number;
  [k: string]: unknown;
}

interface CalibrationRow {
  id: number | string;
  asset_id?: string | number;
  standard_used?: string;
  result?: string;
  status?: string;
  performed_name?: string;
  calibration_date?: string;
  next_calibration_date?: string;
  total_cost?: string | number;
  [k: string]: unknown;
}

interface ScheduleRow {
  id: number | string;
  template_title?: string;
  status?: string;
  assignee_name?: string;
  due_date?: string;
  [k: string]: unknown;
}

// สถานะ CBM ต่อแผน PM ตามมิเตอร์ (จาก /api/v1/pm_plans.php?asset_id=&meters=1)
interface CbmItem {
  plan_id: number;
  plan_code: string;
  plan_name: string;
  meter_unit: string;
  meter_interval: number;
  status: "due" | "near" | "ok" | "no_reading" | "no_baseline";
  current: number | null;
  baseline: number | null;
  baseline_source: string;
  baseline_since: string | null;
  target: number | null;
  used: number | null;
  remaining: number | null;
  used_pct: number | null;
  open_pm_id: number | null;
  open_pm_status: string | null;
  open_pm_due_date: string | null;
  meter_id?: number | null;
  meter_code?: string | null;
  meter_name?: string | null;
  meter_source?: string | null;
}

interface MeterItem {
  id: number | null;
  legacy_key?: string | null;
  asset_id?: number;
  meter_code?: string | null;
  meter_type?: string | null;
  name?: string | null;
  serial_number?: string | null;
  location_note?: string | null;
  unit?: string | null;
  reading_mode?: string | null;
  is_active?: number | boolean;
  source?: "registered" | "legacy_derived" | string;
  plan_refs?: Array<{ plan_id?: number; plan_code?: string | null; meter_interval?: number | null }>;
  has_measurements?: boolean;
}

interface MetersResponse {
  asset_id: number;
  items: MeterItem[];
  mode?: "registered" | "legacy_derived";
  schema?: { register_ready?: boolean; plan_link_ready?: boolean; readings_ready?: boolean };
  migration_note?: string | null;
}

interface CbmResponse {
  asset_id: number;
  items: CbmItem[];
  summary: Record<string, number>;
}

interface MeasurementRow {
  id: number;
  parameter: string;
  value_numeric: number | string | null;
  unit: string | null;
  method: string | null;
  measured_at: string | null;
  notes: string | null;
  created_at?: string | null;
}

const getCsrfToken = (): string | null => {
  if (typeof document === "undefined") return null;
  const v = document.cookie.match(/(?:^|; )csrf_token=([^;]+)/)?.[1] ?? null;
  try { return v ? decodeURIComponent(v) : null; } catch { return v; }
};

const cbmStatusUi: Record<string, { label: string; variant: "neutral" | "primary" | "success" | "warning" | "danger" | "info" }> = {
  due: { label: "ถึงกำหนด/เกิน", variant: "danger" },
  near: { label: "ใกล้ถึง (≥90%)", variant: "warning" },
  ok: { label: "ยังไม่ถึง", variant: "success" },
  no_reading: { label: "ยังไม่มีค่าวัด", variant: "neutral" },
  no_baseline: { label: "ยังไม่มี baseline", variant: "info" },
};

const getAppBase = () =>
  typeof window !== "undefined"
    ? window.location.origin
    : process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3001";

export default function AssetRegistryViewPage() {
  const router = useRouter();
  const hero = usePageHero("asset_registry");
  const isNarrow = useIsNarrow();
  const { canShow } = useMenuPermission();

  const [assetId, setAssetId] = useState<string>("");
  const [asset, setAsset] = useState<AssetData | null>(null);
  const [relatedKnowledge, setRelatedKnowledge] = useState<KnArticle[]>([]);
  const [users, setUsers] = useState<UserRow[]>([]);
  const [bom, setBom] = useState<BomPart[]>([]);
  const [repairs, setRepairs] = useState<RepairRow[]>([]);
  const [pmTasks, setPmTasks] = useState<PickingRow[]>([]);
  const [calibrations, setCalibrations] = useState<CalibrationRow[]>([]);
  const [schedules, setSchedules] = useState<ScheduleRow[]>([]);
  const [cbm, setCbm] = useState<CbmResponse | null>(null);
  const [measurements, setMeasurements] = useState<MeasurementRow[]>([]);
  const [meters, setMeters] = useState<MetersResponse | null>(null);
  const [selectedMeterKey, setSelectedMeterKey] = useState<string>("");
  const [facilityLayout, setFacilityLayout] = useState<any | null>(null);
  const [measLoading, setMeasLoading] = useState(false);
  const [measSaving, setMeasSaving] = useState(false);
  const [measError, setMeasError] = useState("");
  const [measOk, setMeasOk] = useState("");
  const [measPreset, setMeasPreset] = useState<"electric" | "water" | "hours" | "custom">("electric");
  const [measForm, setMeasForm] = useState({ parameter: "มิเตอร์ไฟฟ้า", value: "", unit: "kWh", measured_at: new Date().toISOString().slice(0, 16), notes: "" });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [kindFilter, setKindFilter] = useState<"all" | TimelineKind>("all");
  const [qrUrl, setQrUrl] = useState("");
  const [qrOpen, setQrOpen] = useState(false);
  const [qrGenerating, setQrGenerating] = useState(false);

  const filtersApplied = useRef(false);

  // ── read ?id= from URL (pattern เดียวกับหน้า edit/checksheet) ──
  useEffect(() => {
    try {
      const p = new URLSearchParams(window.location.search);
      const id = p.get("id")?.trim();
      if (id) setAssetId(id);
    } catch { /* ignore */ }
  }, []);

  const buildTimeline = useCallback((
    assetCode: string
  ): TimelineEvent[] => {
    const events: TimelineEvent[] = [];

    for (const r of repairs) {
      events.push({
        key: `repair-${r.id}`,
        kind: "repair",
        date: r.created_at || r.completed_at || "",
        title: r.work_order_no,
        detail: r.title || "ใบสั่งงานซ่อม",
        status: r.status,
        statusVariant: repairStatusVariant(r.status),
        href: `/repair/view?id=${r.id}`,
        cost: Number(r.parts_cost || 0) + Number(r.cost_labor || 0),
        assignee: r.assigned_name,
      });
    }

    for (const p of pmTasks) {
      events.push({
        key: `pm-${p.id}`,
        kind: "pm",
        date: String(p.due_date || p.created_at || ""),
        title: p.title || `PM ${assetCode}`,
        detail: `งาน PM/AM · ${assetCode}`,
        status: p.status,
        statusVariant: pmStatusVariant(p.status),
        href: `/pm_am/view?id=${p.id}`,
        assignee: p.assigned_to_name || undefined,
      });
    }

    for (const c of calibrations) {
      events.push({
        key: `cal-${c.id}`,
        kind: "calibration",
        date: c.calibration_date || c.next_calibration_date || "",
        title: c.standard_used ? `สอบเทียบด้วย ${c.standard_used}` : "รายการสอบเทียบ",
        detail: c.status ? `ผล ${c.status}` : "",
        status: c.result || c.status,
        statusVariant: String(c.status).toLowerCase() === "passed" ? "success" : String(c.status).toLowerCase() === "failed" ? "danger" : "info",
        href: `/calibration?id=${c.id}`,
        cost: Number(c.total_cost || 0) || undefined,
        assignee: c.performed_name || undefined,
      });
    }

    for (const s of schedules) {
      const done = s.status === "completed";
      const res = String(s.result || "");
      const failCount = Number(s.fail_count || 0);
      events.push({
        key: `ins-${s.id}`,
        kind: "inspection",
        date: String(s.completed_at || s.due_date || ""),
        title: String(s.template_title || "ตารางตรวจเช็ค"),
        detail: done
          ? `ผลตรวจ: ${INSPECTION_RESULT_LABELS[res] || res || "-"}${failCount > 0 ? ` (ไม่ผ่าน ${failCount} ข้อ)` : ""}`
          : s.status === "overdue"
            ? "เกินกำหนดตรวจ (ยังไม่ทำ)"
            : "แผนตรวจเช็ครอบ — กดเพื่อทำตรงนี้",
        status: done ? (INSPECTION_RESULT_LABELS[res] || res) : s.status === "overdue" ? "เกินกำหนด" : "รอดำเนินการ",
        statusVariant: res === "fail" || res === "critical_fail"
          ? "danger"
          : res === "pass_with_warning" ? "warning"
            : done ? "success"
              : s.status === "overdue" ? "danger" : pmStatusVariant(String(s.status)),
        href: done ? `/inspections/history?asset_id=${String(s.asset_id ?? assetId)}` : `/inspections/run?schedule_id=${s.id}`,
        assignee: s.assignee_name ? String(s.assignee_name) : undefined,
      });
    }

    return events.sort((a, b) => (b.date || "").localeCompare(a.date || ""));
  }, [repairs, pmTasks, calibrations, schedules]);

  const timeline = useMemo(() => buildTimeline(asset?.code || ""), [buildTimeline, asset?.code]);

  const filteredTimeline = useMemo(() => {
    if (kindFilter === "all") return timeline;
    return timeline.filter((e) => e.kind === kindFilter);
  }, [timeline, kindFilter]);

  const repairCount = repairs.length;
  const openRepairCount = repairs.filter((r) => ["open", "in_progress"].includes(String(r.status))).length;
  const totalCost = repairs.reduce((sum, r) => sum + Number(r.parts_cost || 0) + Number(r.cost_labor || 0), 0);

  const responsibleUser = useMemo(() => {
    if (!asset?.responsible_user_id) return undefined;
    return users.find((u) => String(u.id) === String(asset.responsible_user_id))?.full_name;
  }, [asset, users]);

  const layoutInfo = useMemo(() => {
    if (!facilityLayout) return null as any;
    const locId = asset?.location_id ? Number(asset.location_id) : null;
    const roomCfg = locId ? ((facilityLayout.config?.rooms || {})[String(locId)] || null) : null;
    const roomPorts: any[] = roomCfg?.ports || [];
    const cabinets: any[] = roomCfg?.cabinets || [];
    const assetPorts: any[] = ((facilityLayout.config?.assets || {})[String(assetId || "")]?.ports) || [];
    const loc = locId ? (facilityLayout.locations || []).find((l: any) => Number(l.id) === locId) : null;
    return { locId, loc, roomCfg, roomPorts, cabinets, assetPorts };
  }, [facilityLayout, asset?.location_id, assetId]);

  

  const fetchMeasurements = useCallback(async (id: string) => {
    if (!id) return;
    setMeasLoading(true);
    try {
      const res = await fetch(`/api/v1/asset_measurements.php?asset_id=${encodeURIComponent(id)}`);
      const j = await res.json().catch(() => ({}));
      const list = Array.isArray(j?.measurements) ? j.measurements : Array.isArray(j) ? j : [];
      setMeasurements(list as MeasurementRow[]);
    } catch {
      // ignore
    } finally {
      setMeasLoading(false);
    }
  }, []);

  useEffect(() => {
    let mounted = true;
    (async () => {
      try {
        const res = await fetch("/api/v1/facility_layout.php");
        const json = await res.json().catch(() => null);
        if (!mounted) return;
        if (res.ok && json?.success) setFacilityLayout(json);
        else setFacilityLayout(null);
      } catch {
        if (mounted) setFacilityLayout(null);
      }
    })();
    return () => { mounted = false; };
  }, []);

  const applyMeasPreset = (p: "electric" | "water" | "hours" | "custom") => {
    setMeasPreset(p);
    setSelectedMeterKey("");
    if (p === "electric") setMeasForm((f) => ({ ...f, parameter: "มิเตอร์ไฟฟ้า", unit: "kWh" }));
    else if (p === "water") setMeasForm((f) => ({ ...f, parameter: "มิเตอร์น้ำ", unit: "m³" }));
    else if (p === "hours") setMeasForm((f) => ({ ...f, parameter: "ชั่วโมงเดินเครื่อง", unit: "ชั่วโมง" }));
  };

  const selectMeterForMeasurement = (key: string) => {
    setSelectedMeterKey(key);
    setMeasError(""); setMeasOk("");
    if (!key) return;
    const m = meters?.items?.find((x) => String(x.id ?? x.legacy_key ?? "") === key);
    if (!m) return;
    setMeasPreset("custom");
    setMeasForm((f) => ({ ...f, parameter: String(m.name || f.parameter || ""), unit: String(m.unit || f.unit || "") }));
  };

  const saveMeasurement = async () => {
    if (!assetId) return;
    const val = Number(measForm.value);
    if (!Number.isFinite(val)) { setMeasError("กรุณาระบุค่ามิเตอร์เป็นตัวเลข"); return; }
    if (!String(measForm.parameter || "").trim()) { setMeasError("กรุณาระบุชื่อพารามิเตอร์/ประเภทมิเตอร์"); return; }
    setMeasSaving(true); setMeasError(""); setMeasOk("");
    try {
      const csrf = getCsrfToken();
      const selectedMeter = meters?.items?.find((x) => String(x.id ?? x.legacy_key ?? "") === selectedMeterKey);
      const meterId = selectedMeter && typeof selectedMeter.id === "number" && selectedMeter.id > 0 ? selectedMeter.id : null;
      const body: any = {
        action: "add",
        asset_id: Number(assetId),
        parameter: String(measForm.parameter || "").trim(),
        value_numeric: val,
        unit: String(measForm.unit || "").trim() || null,
        measured_at: measForm.measured_at ? new Date(measForm.measured_at).toISOString().slice(0, 19).replace("T", " ") : null,
        notes: String(measForm.notes || "").trim() || null,
      };
      if (meterId) body.meter_id = meterId; // ผูกทะเบียนจริงเมื่อมี (หลัง migration); มิเตอร์สังเคราะห์ fallback asset_measurements เดิม
      const res = await fetch("/api/v1/asset_measurements.php", {
        method: "POST",
        headers: { "Content-Type": "application/json", ...(csrf ? { "X-CSRF-Token": csrf } : {}) },
        body: JSON.stringify(body),
      });
      const j = await res.json().catch(() => ({}));
      if (!res.ok || j?.error || j?.error_code || j?.success === false) throw new Error(j?.message || j?.error || "บันทึกไม่สำเร็จ");
      setMeasOk(j?.mode === "registered" ? "บันทึกค่ามิเตอร์เรียบร้อย (ผูกทะเบียนมิเตอร์)" : "บันทึกค่ามิเตอร์เรียบร้อย");
      setMeasForm((f) => ({ ...f, value: "", notes: "" }));
      await fetchMeasurements(assetId);
      try {
        const [r, mt] = await Promise.all([
          fetch(`/api/v1/pm_plans.php?asset_id=${encodeURIComponent(assetId)}&meters=1`),
          fetch(`/api/v1/asset_meters.php?asset_id=${encodeURIComponent(assetId)}`),
        ]);
        const [jj, mtj] = await Promise.all([r.json().catch(() => ({})), mt.json().catch(() => ({}))]);
        if (Array.isArray(jj?.items)) setCbm(jj as CbmResponse);
        if (Array.isArray(mtj?.items)) setMeters(mtj as MetersResponse);
      } catch {}
    } catch (e: any) {
      setMeasError(e?.message || "บันทึกค่ามิเตอร์ไม่สำเร็จ (ตรวจสอบสิทธิ์/การเชื่อมต่อ)");
    } finally {
      setMeasSaving(false);
    }
  };

  // ── load asset + related ──
  useEffect(() => {
    if (!assetId || filtersApplied.current) return;
    filtersApplied.current = true;
    setLoading(true);
    setError("");

    const run = async () => {
      try {
        const [assetRes, usersRes] = await Promise.allSettled([
          fetch(`/api/v1/asset_registry.php?id=${encodeURIComponent(assetId)}`),
          fetch("/api/v1/index.php?resource=users"),
        ]);

        const ark = assetRes.status === "fulfilled" ? assetRes.value : null;
        if (!ark) throw new Error("Asset request failed");
        const assetJson = await ark.json();
        if (!assetJson || typeof assetJson !== "object" || !assetJson.code) {
          throw new Error("Not found");
        }
        setAsset(assetJson as AssetData);
        try {
          const rel = await fetchKnRelated("asset", String(assetId));
          if (Array.isArray(rel?.articles)) setRelatedKnowledge(rel.articles);
        } catch {}


        if (usersRes.status === "fulfilled") {
          const uj = await usersRes.value.json();
          if (Array.isArray(uj?.data)) setUsers(uj.data as UserRow[]);
        }

        const code = String(assetJson.code);
        const urlId = Number(assetId) || 0;

        const [p1, p2, p3, p4, p5, p6] = await Promise.allSettled([
          fetch(`/api/v1/repair.php?asset_code=${encodeURIComponent(code)}&limit=100`),
          fetch("/api/v1/index.php?resource=pm-plans"),
          fetch("/api/v1/calibration.php"),
          fetch(`/api/v1/machine_bom.php?asset_id=${encodeURIComponent(assetId)}`),
          fetch(`/api/v1/inspections.php?schedules=1&asset_id=${encodeURIComponent(assetId)}`),
          fetch(`/api/v1/pm_plans.php?asset_id=${encodeURIComponent(assetId)}&meters=1`),
        ]);

        if (p1.status === "fulfilled") {
          const j = await p1.value.json();
          if (Array.isArray(j)) setRepairs(j as RepairRow[]);
        }
        if (p2.status === "fulfilled") {
          const j = await p2.value.json();
          const list = Array.isArray(j?.data) ? (j.data as PickingRow[]) : [];
          setPmTasks(list.filter((x) => String(x.asset_code) === code || String(x.asset_id) === String(assetId)));
        }
        if (p3.status === "fulfilled") {
          const j = await p3.value.json();
          if (Array.isArray(j)) setCalibrations((j as CalibrationRow[]).filter((c) => String(c.asset_id) === String(assetId)));
        }
        if (p4.status === "fulfilled") {
          const j = await p4.value.json();
          const list = Array.isArray(j?.data) ? j.data : [];
          setBom(list as BomPart[]);
        }
        if (p5.status === "fulfilled") {
          const j = await p5.value.json();
          if (Array.isArray(j)) setSchedules(j as ScheduleRow[]);
        }
        if (p6.status === "fulfilled") {
          const j = await p6.value.json();
          if (Array.isArray(j?.items)) setCbm(j as CbmResponse);
        }
        try {
          const [mr, mt] = await Promise.all([
            fetch(`/api/v1/asset_measurements.php?asset_id=${encodeURIComponent(assetId)}`),
            fetch(`/api/v1/asset_meters.php?asset_id=${encodeURIComponent(assetId)}`),
          ]);
          const [mj, mtj] = await Promise.all([mr.json().catch(() => ({})), mt.json().catch(() => ({}))]);
          const mlist = Array.isArray(mj?.measurements) ? mj.measurements : Array.isArray(mj) ? mj : [];
          setMeasurements(mlist as MeasurementRow[]);
          if (Array.isArray(mtj?.items)) setMeters(mtj as MetersResponse); else setMeters(null);
        } catch {
          setMeters(null);
        }
      } catch (e) {
        console.error("Fetch asset detail error:", e);
        setError("ไม่พบข้อมูลเครื่องจักร หรือโหลดข้อมูลไม่สำเร็จ");
      } finally {
        setLoading(false);
      }
    };

    run();
  }, [assetId]);

  // ── generate QR (ไปหน้า /scan?asset_code=) ──
  const openQr = async () => {
    if (!asset?.code || qrGenerating) return;
    setQrGenerating(true);
    try {
      const url = `${getAppBase()}/scan?asset_code=${encodeURIComponent(asset.code)}`;
      const dataUrl = await QRCode.toDataURL(url, {
        width: 280,
        margin: 1,
        errorCorrectionLevel: "M",
        color: { dark: qrDarkColor(), light: "#FFFFFF" },
      });
      setQrUrl(dataUrl);
      setQrOpen(true);
    } catch {
      setError("สร้าง QR Code ไม่สำเร็จ");
    } finally {
      setQrGenerating(false);
    }
  };

  // ── loading skeleton ──
  if (loading) {
    return (
      <>
        <PageHeader
          breadcrumbs={[{ label: "หน้าแรก", href: "/dashboard" }, { label: "เครื่องจักร", href: "/asset_registry" }, { label: "รายละเอียดเครื่องจักร" }]}
          title="รายละเอียดเครื่องจักร"
          description="กำลังโหลดข้อมูล…"
        />
        <div className="space-y-6">
          <Card padding={0}>
            <div className="flex items-center justify-center p-10">
              <Spinner label="กำลังโหลดข้อมูลเครื่องจักร…" />
            </div>
          </Card>
        </div>
      </>
    );
  }

  if (error || !asset) {
    return (
      <>
        <PageHeader
          breadcrumbs={[{ label: "หน้าแรก", href: "/dashboard" }, { label: "เครื่องจักร", href: "/asset_registry" }, { label: "รายละเอียดเครื่องจักร" }]}
          title="รายละเอียดเครื่องจักร"
        />
        <div className="space-y-6">
          {error && <Alert variant="danger" title="เกิดข้อผิดพลาด" description={error} />}
          <EmptyState
            icon={<Building2 size={32} strokeWidth={1.5} />}
            title="ไม่พบเครื่องจักร"
            description="อาจถูกแก้ไขหรือลบไปแล้ว ลองเลือกเครื่องจักรจากรายการ"
            action={
              <Button onClick={() => router.push("/asset_registry")}>
                <ArrowLeft size={16} strokeWidth={1.75} aria-hidden="true" />
                กลับไปหน้ารายการเครื่องจักร
              </Button>
            }
          />
        </div>
      </>
    );
  }

  const uiStatus = dbStatusToUi[String(asset.status).toLowerCase()] || String(asset.status || "running");
  const image = asset.image_path
    ? (() => {
        const cleaned = String(asset.image_path).replace(/\\/g, "/");
        return cleaned.startsWith("data:") || cleaned.startsWith("/") || cleaned.startsWith("http") ? cleaned : "/" + cleaned;
      })()
    : null;

  const quickActions = (
    <HStack gap={2} vAlign="center" className="flex-wrap">
      {canShow("asset_registry") && (
        <Button variant="secondary" onClick={() => router.push(`/asset_registry/edit?id=${assetId}`)}>
          <SquarePen size={16} strokeWidth={1.75} aria-hidden="true" />
          แก้ไข
        </Button>
      )}
      <Button variant="secondary" onClick={openQr} disabled={qrGenerating}>
        <QrCode size={16} strokeWidth={1.75} aria-hidden="true" />
        QR Code
      </Button>
      {canShow("repair/request") && (
        <Button variant="secondary" onClick={() => router.push(`/repair/create?asset_code=${encodeURIComponent(asset.code)}`)}>
          <Wrench size={16} strokeWidth={1.75} aria-hidden="true" />
          สร้างงานซ่อม
        </Button>
      )}
      {canShow("repair/request") && (
        <Button variant="secondary" onClick={() => router.push(`/repair/request?asset_code=${encodeURIComponent(asset.code)}`)}>
          <ArrowRight size={16} strokeWidth={1.75} aria-hidden="true" />
          แจ้งซ่อมด่วน
        </Button>
      )}
      {canShow("pm_am/checksheet") && (
        <Button variant="secondary" onClick={() => router.push(`/pm_am/checksheet?asset_code=${encodeURIComponent(asset.code)}`)}>
          <ClipboardCheck size={16} strokeWidth={1.75} aria-hidden="true" />
          ทำเช็คชีท PM
        </Button>
      )}
      {canShow("spare_parts/issue_center") && (
        <Button variant="secondary" onClick={() => router.push(`/spare_parts/issue_center`)}>
          <PackageOpen size={16} strokeWidth={1.75} aria-hidden="true" />
          เบิกอะไหล่
        </Button>
      )}
      <Button variant="outline" onClick={() => router.push("/asset_registry")}>
        <ArrowLeft size={16} strokeWidth={1.75} aria-hidden="true" />
        กลับ
      </Button>
    </HStack>
  );

  // ── 13 ฟิลด์ที่ต้องแสดง ──
  const infoFields: { label: string; icon: typeof MapPin; value: React.ReactNode }[] = [
    { label: "รหัสเครื่องจักร", icon: Building2, value: <span className="font-semibold">{asset.code}</span> },
    { label: "ชื่อเครื่องจักร", icon: Building2, value: asset.name || "ยังไม่ได้กรอก" },
    { label: "ประเภท", icon: Layers, value: asset.category || "ยังไม่ได้กรอก" },
    { label: "Serial Number", icon: Timer, value: asset.serial_number || "ยังไม่ได้กรอก" },
    { label: "รุ่น (Model)", icon: Layers, value: asset.model || "ยังไม่ได้กรอก" },
    { label: "ผู้ผลิต", icon: Building2, value: asset.manufacturer || "ยังไม่ได้กรอก" },
    {
      label: "ตำแหน่งที่ตั้ง",
      icon: MapPin,
      value: asset.location_id ? (
        <button className="text-left text-primary hover:underline inline-flex items-center gap-1" onClick={() => router.push(`/facility-layout?room=${asset.location_id}&asset=${assetId}`)}>
          {asset.location || `ห้อง #${asset.location_id}`} <ArrowRight size={14} aria-hidden="true" />
        </button>
      ) : (asset.location || "ยังไม่ได้กรอก"),
    },
    { label: "แผนก", icon: User, value: asset.department || "ยังไม่ได้กรอก" },
    { label: "วันที่ติดตั้ง", icon: CalendarClock, value: asset.purchase_date ? String(asset.purchase_date).slice(0, 10) : "ยังไม่ได้กรอก" },
    { label: "ประกันหมดอายุ", icon: CalendarClock, value: asset.warranty_expiry ? String(asset.warranty_expiry).slice(0, 10) : "ยังไม่ได้กรอก" },
    {
      label: "ความสำคัญ", icon: ShieldAlert,
      value: asset.criticality ? (
        <Badge variant={criticalityBadgeVariant[asset.criticality] || "neutral"}>เกรด {asset.criticality}</Badge>
      ) : "ยังไม่ได้กรอก",
    },
    {
      label: "สถานะปัจจุบัน", icon: Network,
      value: (
        <Badge variant={statusBadgeVariant[uiStatus] || "info"} dot>
          {statusMap[uiStatus]?.label || uiStatus}
        </Badge>
      ),
    },
    { label: "สภาพ", icon: Timer, value: Number(asset.in_place_edit) === 1 ? "ซ่อมได้ในสถานที่ (In-place)" : asset.description || "ยังไม่ได้กรอก" },
  ];

  const extraFields: { label: string; value: React.ReactNode }[] = [
    { label: "ผู้รับผิดชอบ", value: responsibleUser || "ยังไม่ได้กรอก" },
    { label: "โซนทำงาน / Work Zone", value: String(asset.work_zone_id ?? "-") },
    { label: "ชั่วโมงเดินเครื่อง/เดือน", value: String(asset.running_hours_month ?? "-") },
    { label: "Barcode", value: asset.barcode || "ยังไม่ได้กรอก" },
    { label: "คู่มือ/เอกสารแนบ", value: asset.instruction_manual ? String(asset.instruction_manual) : "ยังไม่ได้กรอก" },
  ];

  return (
    <>
      <PageHeader
        breadcrumbs={[{ label: "หน้าแรก", href: "/dashboard" }, { label: "เครื่องจักร", href: "/asset_registry" }, { label: hero.title }]}
        eyebrow={<p className="cmms-eyebrow">{hero.eyebrow}</p>}
        title={`${asset.code} — ${asset.name}`}
        description={asset.description || "รายละเอียดเครื่องจักร"}
      />
      <div className="space-y-6">
      {/* Quick actions (stack บนมือถือ) */}
      <Card padding={0}>
        <div className="p-4">{quickActions}</div>

      {canShow("asset_registry") && (() => {
        const fields = [
          asset.manufacturer, asset.model, asset.serial_number, asset.location || asset.location_id,
          asset.department, asset.responsible_user_id, asset.purchase_date, asset.warranty_expiry,
          asset.category, asset.criticality,
        ];
        const filled = fields.filter((v) => v != null && String(v).trim() !== "" && String(v) !== "ยังไม่ได้กรอก").length;
        return (
          <Card padding={0}>
            <div className="p-4">
              <div className="flex items-center justify-between text-sm">
                <span className="text-muted-foreground">ข้อมูลเครื่องครบ {filled}/10 ช่อง</span>
                <Button variant="secondary" onClick={() => router.push(`/asset_registry/edit?id=${assetId}`)}>ไปหน้าแก้ไขเครื่องนี้</Button>
              </div>
              <div className="mt-2 h-2 w-full rounded-full bg-[var(--cmms-bg-muted)] overflow-hidden">
                <div className="h-full bg-[var(--cmms-primary)]" style={{ width: `${(filled/10)*100}%` }} />
              </div>
            </div>
          </Card>
        );
      })()}
      </Card>

      {/* KPI strip */}
      <Grid columns={{ minWidth: 200, max: 4 }} gap={4}>
        <Card padding={0}>
          <div className="flex items-center gap-3 p-4">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg" style={{ background: "var(--cmms-info-light)", color: "var(--cmms-info)" }}>
              <History size={20} strokeWidth={1.75} aria-hidden="true" />
            </div>
            <div className="space-y-1">
              <p className="text-sm text-muted-foreground">ใบสั่งงานซ่อมทั้งหมด</p>
              <h2 className="text-xl font-semibold tabular-nums">{repairCount}</h2>
            </div>
          </div>
        </Card>
        <Card padding={0}>
          <div className="flex items-center gap-3 p-4">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg" style={{ background: "var(--cmms-warning-light)", color: "var(--cmms-warning-dark)" }}>
              <Wrench size={20} strokeWidth={1.75} aria-hidden="true" />
            </div>
            <div className="space-y-1">
              <p className="text-sm text-muted-foreground">งานที่ยังเปิดอยู่</p>
              <h2 className="text-xl font-semibold tabular-nums">{openRepairCount}</h2>
            </div>
          </div>
        </Card>
        <Card padding={0}>
          <div className="flex items-center gap-3 p-4">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg" style={{ background: "var(--cmms-primary-light)", color: "var(--cmms-primary)" }}>
              <PackageOpen size={20} strokeWidth={1.75} aria-hidden="true" />
            </div>
            <div className="space-y-1">
              <p className="text-sm text-muted-foreground">ชิ้นส่วนใน BOM</p>
              <h2 className="text-xl font-semibold tabular-nums">{bom.length}</h2>
            </div>
          </div>
        </Card>
        <Card padding={0}>
          <div className="flex items-center gap-3 p-4">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg" style={{ background: "var(--cmms-danger-light)", color: "var(--cmms-danger)" }}>
              <Scale size={20} strokeWidth={1.75} aria-hidden="true" />
            </div>
            <div className="space-y-1">
              <p className="text-sm text-muted-foreground">ค่าซ่อมรวม</p>
              <h2 className="text-xl font-semibold tabular-nums">{totalCost.toLocaleString("th-TH")} <span className="text-sm font-normal">บาท</span></h2>
            </div>
          </div>
        </Card>
      </Grid>

      <Tabs defaultValue="overview">
        <TabsList className="w-full overflow-x-auto">
          <TabsTrigger value="overview">ภาพรวม</TabsTrigger>
          <TabsTrigger value="history">ประวัติซ่อม</TabsTrigger>
          <TabsTrigger value="pm">PM & ตรวจเช็ค</TabsTrigger>
          <TabsTrigger value="spare">อะไหล่ & BOM</TabsTrigger>
          <TabsTrigger value="docs">เอกสาร</TabsTrigger>
          <TabsTrigger value="reliability">ความน่าเชื่อถือ</TabsTrigger>
          <TabsTrigger value="technical">เทคนิค</TabsTrigger>
        </TabsList>

        {/* ═══ ภาพรวม ═══ */}
        <TabsContent value="overview" className="space-y-5">
          <Grid columns={isNarrow ? 1 : { minWidth: 240, max: 4 }} gap={4}>
            {/* รูป + QR + ข้อมูลหลัก */}
            <Card padding={0} className={isNarrow ? "" : "md:col-span-1"}>
              <div className="flex flex-col items-center gap-3 p-4">
                {image ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={image} alt={asset.name} width={160} height={160} className="h-40 w-40 rounded-xl border border-border object-cover"
                    onError={(e) => { (e.currentTarget as HTMLImageElement).style.display = "none"; }}
                  />
                ) : (
                  <div className="flex h-40 w-40 items-center justify-center rounded-xl bg-[var(--cmms-bg-muted)] text-base text-[var(--cmms-text-muted)]">
                    <Building2 size={48} strokeWidth={1.25} aria-hidden="true" />
                  </div>
                )}
                <Badge variant={statusBadgeVariant[uiStatus] || "info"} dot className="text-sm">
                  {statusMap[uiStatus]?.label || uiStatus}
                </Badge>
                <div className="flex items-center gap-2">
                  <Badge variant={criticalityBadgeVariant[asset.criticality || "B"] || "neutral"}>เกรด {asset.criticality || "B"}</Badge>
                  <Badge variant="primary" className="font-mono">{asset.code}</Badge>
                </div>
              </div>
            </Card>

            {/* ข้อมูลหลัก 13 ฟิลด์ */}
            <Card padding={0} className={isNarrow ? "" : "md:col-span-3"}>
              <div className="border-b p-5">
                <h2 className="text-base font-semibold text-[var(--cmms-text-primary)]">ข้อมูลทรัพย์สิน</h2>
              </div>
              <div>
                <Grid columns={{ minWidth: 200, max: 3 }} gap={4}>
                  {infoFields.map((f) => (
                    <VStack key={f.label} gap={1} className="rounded-lg border border-[var(--cmms-border)] p-3">
                      <HStack gap={1.5} vAlign="center">
                        <f.icon size={14} strokeWidth={1.75} aria-hidden="true" className="text-[var(--cmms-text-muted)]" />
                        <p className="text-xs text-muted-foreground">{f.label}</p>
                      </HStack>
                      <div className="text-sm font-medium">{f.value}</div>
                    </VStack>
                  ))}
                </Grid>
              </div>
            </Card>
          </Grid>

          {/* ข้อมูลเพิ่มเติม */}
          <Card padding={0}>
            <div className="border-b p-5">
              <h2 className="text-base font-semibold text-[var(--cmms-text-primary)]">ข้อมูลเพิ่มเติม</h2>
            </div>
            <div>
              <Grid columns={{ minWidth: 200, max: 3 }} gap={4}>
                {extraFields.map((f) => (
                  <VStack key={f.label} gap={1}>
                    <p className="text-xs text-muted-foreground">{f.label}</p>
                    <p className="text-sm font-medium">{f.value}</p>
                  </VStack>
                ))}
              </Grid>
            </div>
          </Card>

          {/* ผังอาคาร / ห้อง / พอร์ต */}
          <Card padding={0}>
            <div className="border-b p-5">
              <h2 className="flex items-center justify-between text-base font-semibold text-[var(--cmms-text-primary)]">
                <span className="flex items-center gap-2"><Network size={16} strokeWidth={1.75} aria-hidden="true" />ผังอาคาร / ห้อง / พอร์ต (Facility Layout)</span>
                <Button variant="secondary" size="sm" onClick={() => router.push(layoutInfo?.locId ? `/facility-layout?room=${layoutInfo.locId}&asset=${assetId}` : "/facility-layout")}>
                  <MapPin size={14} strokeWidth={1.75} aria-hidden="true" />เปิดผังอาคาร
                </Button>
              </h2>
            </div>
            <div className="space-y-3">
              {!facilityLayout ? (
                <p className="text-sm text-muted-foreground">กำลังโหลดข้อมูลผัง/พอร์ต…</p>
              ) : !layoutInfo?.locId ? (
                <Alert variant="warning" description="เครื่องนี้ยังไม่ผูกตำแหน่ง (location/ห้อง) — กำหนดตำแหน่งให้เครื่องเพื่อเชื่อมกับผังอาคารและพอร์ตของห้อง" />
              ) : (
                <>
                  <div className="flex flex-wrap items-center gap-2 text-sm">
                    <Badge variant="neutral" className="flex items-center gap-1"><MapPin className="w-3 h-3" />ห้อง/ตำแหน่ง: {layoutInfo.loc?.name || "-"} {layoutInfo.loc?.code ? `(${layoutInfo.loc.code})` : ""}</Badge>
                    <Badge variant="info">พอร์ตห้อง {layoutInfo.roomPorts.length}</Badge>
                    <Badge variant="info">ตู้/แผง {layoutInfo.cabinets.length}</Badge>
                    <Badge variant="info">พอร์ตเครื่อง {layoutInfo.assetPorts.length}</Badge>
                  </div>
                  {layoutInfo.assetPorts.length > 0 && (
                    <div className="space-y-1">
                      <p className="text-xs font-semibold">พอร์ตของเครื่องนี้</p>
                      <div className="flex flex-wrap gap-1">
                        {layoutInfo.assetPorts.slice(0, 12).map((p: any) => (
                          <span key={p.id} className="text-xs px-2 py-0.5 rounded border bg-slate-50"><Cable className="inline w-3 h-3 mr-1" />{p.label || p.port_type || "พอร์ต"} {p.port_no ? `#${p.port_no}` : ""} {p.endpoint ? `→ ${p.endpoint}` : ""} {p.spec ? `(${p.spec})` : ""}</span>
                        ))}
                        {layoutInfo.assetPorts.length > 12 && <span className="text-xs text-muted-foreground">+{layoutInfo.assetPorts.length - 12}</span>}
                      </div>
                    </div>
                  )}
                  {(layoutInfo.roomPorts.length > 0 || layoutInfo.cabinets.length > 0) && (
                    <div className="space-y-1">
                      <p className="text-xs font-semibold">พอร์ต/ตู้ในห้อง (สรุป)</p>
                      <div className="flex flex-wrap gap-1">
                        {layoutInfo.roomPorts.slice(0, 10).map((p: any) => (
                          <span key={p.id} className="text-xs px-2 py-0.5 rounded border">{p.label || p.port_type || "จุด"} {p.port_no ? `#${p.port_no}` : ""}</span>
                        ))}
                        {layoutInfo.cabinets.slice(0, 8).map((c: any) => (
                          <span key={c.id} className="text-xs px-2 py-0.5 rounded border border-amber-200 bg-amber-50"><Box className="inline w-3 h-3 mr-1" />{c.name || c.code || "ตู้"} ({(c.ports||[]).length} จุด)</span>
                        ))}
                        {(layoutInfo.roomPorts.length > 10 || layoutInfo.cabinets.length > 8) && <span className="text-xs text-muted-foreground">ดูทั้งหมดในผังอาคาร</span>}
                      </div>
                    </div>
                  )}
                  {layoutInfo.assetPorts.length === 0 && layoutInfo.roomPorts.length === 0 && layoutInfo.cabinets.length === 0 && (
                    <p className="text-sm text-muted-foreground">ยังไม่มีข้อมูลพอร์ต/ตู้สำหรับห้องหรือเครื่องนี้ — เปิดผังอาคารเพื่อเพิ่มได้ (ข้อมูลใส่ทีหลังได้)</p>
                  )}
                </>
              )}
            </div>
          </Card>

          {/* บันทึกและประวัติค่ามิเตอร์ (น้ำ/ไฟ/ชั่วโมง) */}
          <Card padding={0}>
            <div className="border-b p-5">
              <h2 className="flex items-center gap-2 text-base font-semibold text-[var(--cmms-text-primary)]">
                <Gauge size={16} strokeWidth={1.75} aria-hidden="true" />
                บันทึกค่ามิเตอร์ (น้ำ / ไฟฟ้า / ชั่วโมง)
              </h2>
            </div>
            <div className="space-y-4">
              {measError && <Alert variant="danger" description={measError} />}
              {measOk && <Alert variant="success" description={measOk} />}

              <div className="rounded-lg border border-[var(--cmms-border)] bg-[var(--cmms-bg-subtle)]/30 p-3 space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-sm font-semibold">ทะเบียนมิเตอร์ (เบื้องต้น)</p>
                  <Badge variant={meters?.mode === "registered" ? "success" : "neutral"}>
                    {meters?.mode === "registered" ? "ทะเบียนจริง" : "สังเคราะห์จากข้อมูลเดิม"}
                  </Badge>
                </div>
                {meters?.migration_note && (
                  <p className="text-xs text-[var(--cmms-warning-dark)]">{meters.migration_note}</p>
                )}
                {!meters || meters.items.length === 0 ? (
                  <p className="text-xs text-muted-foreground">ยังไม่พบมิเตอร์ที่สืบค้นได้จากแผน/ค่ามิเตอร์เดิมของเครื่องนี้ — สามารถบันทึกค่าด้วยพารามิเตอร์/หน่วยแบบเดิมได้</p>
                ) : (
                  <div className="flex flex-wrap gap-1.5">
                    {meters.items.slice(0, 12).map((m) => {
                      const key = String(m.id ?? m.legacy_key ?? "");
                      const active = selectedMeterKey === key;
                      return (
                        <button
                          key={key}
                          type="button"
                          onClick={() => selectMeterForMeasurement(key)}
                          className={`rounded-md border px-2 py-1 text-left text-xs transition ${active ? "border-[var(--cmms-primary)] bg-[var(--cmms-primary)]/10" : "border-[var(--cmms-border)] bg-white hover:bg-[var(--cmms-bg-subtle)]"}`}
                          title={m.source === "registered" ? "มิเตอร์ทะเบียน (พร้อมผูก meter_id เมื่อ schema ครบ)" : "มิเตอร์สังเคราะห์จากข้อมูลเดิม (fallback)"}
                        >
                          <div className="font-medium">{m.name || m.meter_code || m.unit || "มิเตอร์"}</div>
                          <div className="text-muted-foreground">{m.unit ? `หน่วย: ${m.unit}` : "ไม่ระบุหน่วย"}{m.meter_type ? ` · ${m.meter_type}` : ""}{m.plan_refs?.length ? ` · ${m.plan_refs.length} แผน` : ""}</div>
                        </button>
                      );
                    })}
                    {meters.items.length > 12 && <span className="text-xs text-muted-foreground self-center">+{meters.items.length - 12}</span>}
                  </div>
                )}
                {selectedMeterKey && (
                  <p className="text-xs text-muted-foreground">
                    เลือกมิเตอร์เพื่อเติมพารามิเตอร์/หน่วยอัตโนมัติ {meters?.mode === "registered" ? "(จะผูก meter_id เมื่อบันทึก)" : "(โหมด fallback: บันทึกผ่าน asset_measurements แบบเดิม)"}
                  </p>
                )}
              </div>

              <div className="flex flex-wrap gap-2">
                <Button type="button" size="sm" variant={measPreset === "electric" ? "primary" : "secondary"} onClick={() => applyMeasPreset("electric")}><Zap size={14} aria-hidden="true" /> มิเตอร์ไฟฟ้า (kWh)</Button>
                <Button type="button" size="sm" variant={measPreset === "water" ? "primary" : "secondary"} onClick={() => applyMeasPreset("water")}><Droplets size={14} aria-hidden="true" /> มิเตอร์น้ำ (m³)</Button>
                <Button type="button" size="sm" variant={measPreset === "hours" ? "primary" : "secondary"} onClick={() => applyMeasPreset("hours")}><Timer size={14} aria-hidden="true" /> ชั่วโมงเดินเครื่อง</Button>
                <Button type="button" size="sm" variant={measPreset === "custom" ? "primary" : "secondary"} onClick={() => applyMeasPreset("custom")}><Plus size={14} aria-hidden="true" /> กำหนดเอง</Button>
              </div>
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                <Input label="พารามิเตอร์/ประเภท" value={measForm.parameter} onChange={(e) => setMeasForm({ ...measForm, parameter: e.target.value })} hint="ใช้จับคู่กับแผน PM ตามมิเตอร์/ทะเบียน (fallback: parameter/unit)" />
                <Input required label="ค่าที่อ่านได้" type="number" step="any" value={measForm.value} onChange={(e) => setMeasForm({ ...measForm, value: e.target.value })} placeholder="เช่น 1250.5" />
                <Input label="หน่วย" value={measForm.unit} onChange={(e) => setMeasForm({ ...measForm, unit: e.target.value })} placeholder="เช่น kWh, m³, ชั่วโมง" hint="ควรตรงกับหน่วยมิเตอร์/แผน (meter_unit)" />
                <Input label="วัน-เวลาที่วัด" type="datetime-local" value={measForm.measured_at} onChange={(e) => setMeasForm({ ...measForm, measured_at: e.target.value })} />
              </div>
              <Input label="หมายเหตุ (ถ้ามี)" value={measForm.notes} onChange={(e) => setMeasForm({ ...measForm, notes: e.target.value })} placeholder="เช่น อ่านจากหน้าปัดรอบบ่าย" />
              <div className="flex flex-wrap items-center gap-3">
                <Button onClick={saveMeasurement} disabled={measSaving || !canShow("asset_registry")}>{measSaving ? "กำลังบันทึก…" : "บันทึกค่ามิเตอร์"}</Button>
                <span className="text-xs text-muted-foreground">บันทึกค่าจริงสม่ำเสมอเพื่อให้ PM ตามมิเตอร์ (CBM) และรอบถัดไปประเมินได้ถูกต้อง</span>
              </div>

              {cbm && cbm.items.some((m) => m.status === "no_reading" && measurements.length > 0) && (
                <Alert variant="warning" description="มีแผน PM ตามมิเตอร์ที่ยังไม่พบค่ามิเตอร์ที่ตรงกัน — ตรวจสอบให้หน่วย/พารามิเตอร์ที่บันทึกตรงกับ meter_unit ของแผน (เช่น ไฟฟ้า kWh, น้ำ m³)" />
              )}

              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <p className="text-sm font-semibold">ประวัติค่ามิเตอร์ล่าสุด</p>
                  {measLoading && <Spinner />}
                </div>
                {measurements.length === 0 ? (
                  <p className="text-sm text-muted-foreground">ยังไม่มีค่ามิเตอร์ที่บันทึก (แสดง N/A ในการประเมิน CBM จนกว่าจะมีข้อมูล) — แนะนำบันทึกค่ามิเตอร์น้ำ/ไฟเป็นประจำ</p>
                ) : (
                  <div className="overflow-x-auto rounded-lg border border-[var(--cmms-border)]">
                    <Table className="min-w-full text-sm">
                      <thead className="bg-[var(--cmms-bg-muted)] text-left">
                        <tr>
                          <th scope="col" className="px-3 py-2 font-medium">เวลา</th>
                          <th scope="col" className="px-3 py-2 font-medium">พารามิเตอร์</th>
                          <th scope="col" className="px-3 py-2 font-medium">ค่า</th>
                          <th scope="col" className="px-3 py-2 font-medium">หน่วย</th>
                          <th scope="col" className="px-3 py-2 font-medium">หมายเหตุ</th>
                        </tr>
                      </thead>
                      <tbody>
                        {measurements.slice(0, 20).map((r) => {
                          const matched = cbm?.items.some((m) => String(m.meter_unit || "") === String(r.unit || "") || String(m.meter_unit || "") === String(r.parameter || ""));
                          return (
                            <tr key={r.id} className="border-t border-[var(--cmms-border)]">
                              <td className="px-3 py-2 whitespace-nowrap">{String(r.measured_at || r.created_at || "-").replace("T", " ").slice(0, 16)}</td>
                              <td className="px-3 py-2">{r.parameter || "-"}</td>
                              <td className="px-3 py-2 font-semibold tabular-nums">{r.value_numeric != null ? Number(r.value_numeric).toLocaleString("th-TH") : "ยังไม่ได้กรอก"}</td>
                              <td className="px-3 py-2">
                                <span className="inline-flex items-center gap-1">{r.unit || "-"}{matched && <span className="inline-flex items-center gap-1 text-xs font-medium text-[var(--cmms-success-dark)]"><span className="inline-block h-1.5 w-1.5 rounded-full bg-[var(--cmms-success-dark)]" aria-hidden="true" />ตรงแผน</span>}</span>
                              </td>
                              <td className="px-3 py-2 text-muted-foreground">{r.notes || "-"}</td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </Table>
                  </div>
                )}
              </div>
            </div>
          </Card>

          {/* สถานะ PM ตามมิเตอร์ (CBM) */}
          {cbm && cbm.items.length > 0 && (
            <Card padding={0}>
              <div className="border-b p-5">
                <h2 className="flex items-center gap-2 text-base font-semibold text-[var(--cmms-text-primary)]">
                  <Gauge size={16} strokeWidth={1.75} aria-hidden="true" />
                  PM ตามมิเตอร์ (CBM)
                </h2>
              </div>
              <div className="space-y-3">
                <p className="text-xs text-muted-foreground">
                  เป้าหมายรอบถัดไป = ค่ามิเตอร์ตอนปิดรอบล่าสุด + รอบของแผน · ค่าปัจจุบันอ่านจากค่าวัดล่าสุดของเครื่อง
                </p>
                <div className="space-y-2">
                  {cbm.items.map((m) => {
                    const ui = cbmStatusUi[m.status] || cbmStatusUi.ok;
                    const unit = m.meter_unit || "";
                    const fmt = (v: number | null) => (v != null ? `${v.toLocaleString("th-TH")} ${unit}`.trim() : "—");
                    return (
                      <div key={m.plan_id} className="rounded-lg border border-[var(--cmms-border)] p-3">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="min-w-0">
                            <p className="text-sm font-semibold">{m.plan_name}</p>
                            <p className="text-xs text-muted-foreground font-mono">{m.plan_code}{m.meter_name ? ` · ${m.meter_name}` : ""}{m.meter_code ? ` (${m.meter_code})` : ""}</p>
                          </div>
                          <Badge variant={ui.variant} dot>{ui.label}</Badge>
                        </div>
                        <div className="mt-2 grid grid-cols-2 gap-2 text-xs sm:grid-cols-4">
                          <div>
                            <p className="text-muted-foreground">ค่าปัจจุบัน</p>
                            <p className="font-semibold">{fmt(m.current)}</p>
                          </div>
                          <div>
                            <p className="text-muted-foreground">Baseline</p>
                            <p className="font-semibold">{fmt(m.baseline)}</p>
                          </div>
                          <div>
                            <p className="text-muted-foreground">เป้าหมาย</p>
                            <p className="font-semibold">{fmt(m.target)}</p>
                          </div>
                          <div>
                            <p className="text-muted-foreground">คงเหลือ</p>
                            <p className="font-semibold">{fmt(m.remaining)}</p>
                          </div>
                        </div>
                        <div className="mt-2 flex flex-wrap items-center gap-3 text-xs text-muted-foreground">
                          <span>ใช้ไป {m.used_pct != null ? `${m.used_pct}%` : "—"} ของรอบ {m.meter_interval.toLocaleString("th-TH")} {unit}</span>
                          {m.baseline_since && <span>baseline จากรอบ {m.baseline_since}</span>}
                          {m.open_pm_id && (
                            <Button variant="ghost" size="sm" className="h-7 px-2 text-xs" onClick={() => router.push(`/pm_am/view?id=${m.open_pm_id}`)}>
                              เปิดรอบ PM <ArrowRight size={12} strokeWidth={2} aria-hidden="true" />
                            </Button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </Card>
          )}
          {relatedKnowledge.length > 0 && (
            <Card padding={0}>
              <div className="border-b p-5">
                <h2 className="text-base font-semibold text-[var(--cmms-text-primary)]">บทความความรู้ที่เกี่ยวข้อง</h2>
              </div>
              <div className="space-y-2">
                {relatedKnowledge.slice(0, 6).map((a) => (
                  <button
                    key={a.id}
                    onClick={() => router.push(`/knowledge/${a.id}`)}
                    className="block w-full text-left rounded border px-3 py-2 hover:bg-muted/40"
                  >
                    <div className="text-sm font-medium">{a.title}</div>
                    <div className="text-xs text-muted-foreground line-clamp-2">{a.summary || a.resolution || a.diagnosis || ""}</div>
                  </button>
                ))}
              </div>
            </Card>
          )}
        </TabsContent>

        {/* ═══ ประวัติ ═══ */}
        <TabsContent value="history">
          <Card padding={0}>
            <div className="border-b p-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h2 className="text-base font-semibold text-[var(--cmms-text-primary)]">ประวัติเครื่องจักร</h2>
                <HStack gap={1} className="flex-wrap">
                  <Button variant="ghost" className={kindFilter === "all" ? "bg-[var(--cmms-bg-muted)]" : ""} onClick={() => setKindFilter("all")}>
                    ทั้งหมด
                  </Button>
                  {(["repair", "pm", "calibration", "inspection"] as const).map((k) => {
                    const Icon = kindMeta[k].icon;
                    const count = timeline.filter((e) => e.kind === k).length;
                    return (
                      <Button key={k} variant="ghost" className={kindFilter === k ? "bg-[var(--cmms-bg-muted)]" : ""} onClick={() => setKindFilter(k)}>
                        <Icon size={14} strokeWidth={1.75} aria-hidden="true" />
                        {kindMeta[k].label} ({count})
                      </Button>
                    );
                  })}
                </HStack>
              </div>
            </div>
            <div>
              {filteredTimeline.length === 0 ? (
                <EmptyState
                  icon={<History size={32} strokeWidth={1.5} />}
                  title="ยังไม่มีประวัติ"
                  description={`ยังไม่มี${kindFilter === "all" ? "การดำเนินการใด" : `งาน${kindMeta[kindFilter].label}`}ของเครื่องนี้`}
                  action={
                    canShow("repair/request") ? (
                      <Button onClick={() => router.push(`/repair/create?asset_code=${encodeURIComponent(asset.code)}`)}>
                        <Wrench size={16} strokeWidth={1.75} aria-hidden="true" />
                        สร้างงานซ่อมแรก
                      </Button>
                    ) : undefined
                  }
                />
              ) : (
                <ol className="relative space-y-4 border-l border-[var(--cmms-border)] pl-5">
                  {filteredTimeline.map((ev) => {
                    const Icon = kindMeta[ev.kind].icon;
                    return (
                      <li key={ev.key} className="relative">
                        <span
                          aria-hidden="true"
                          className="absolute -left-[27px] flex h-5 w-5 items-center justify-center rounded-full border border-[var(--cmms-border)] bg-card"
                        >
                          <Icon size={11} strokeWidth={2} className="text-[var(--cmms-text-muted)]" />
                        </span>
                        <Card padding={0} className="overflow-hidden">
                          <div className="flex flex-col gap-1 p-3 sm:flex-row sm:items-start sm:justify-between sm:gap-3">
                            <div className="min-w-0 space-y-0.5">
                              <div className="flex flex-wrap items-center gap-2">
                                <span className="text-sm font-semibold">{ev.title}</span>
                                <Badge variant={ev.statusVariant}>{ev.status || "—"}</Badge>
                              </div>
                              <p className="text-sm text-muted-foreground">{ev.detail}</p>
                              <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground">
                                {ev.date && <span className="tabular-nums">{ev.date.slice(0, 16).replace("T", " ")}</span>}
                                {ev.assignee && <span>ผู้รับผิดชอบ: {ev.assignee}</span>}
                                {typeof ev.cost === "number" && ev.cost > 0 && (
                                  <span>ค่าใช้จ่าย: {ev.cost.toLocaleString("th-TH")} บาท</span>
                                )}
                              </div>
                            </div>
                            {ev.href && (
                              <Button
                                variant="outline"
                                size="sm"
                                className="shrink-0"
                                onClick={() => router.push(ev.href!)}
                              >
                                <ArrowRight size={14} strokeWidth={1.75} aria-hidden="true" />
                                เปิด
                              </Button>
                            )}
                          </div>
                        </Card>
                      </li>
                    );
                  })}
                </ol>
              )}
            </div>
          </Card>
        </TabsContent>

        {/* ═══ ความสัมพันธ์ ═══ */}
        <TabsContent value="spare" className="space-y-5">
          <Grid columns={isNarrow ? 1 : { minWidth: 260, max: 2 }} gap={4}>
            {/* BOM */}
            <Card padding={0}>
              <div className="border-b p-5">
                <h2 className="flex items-center gap-2 text-base font-semibold text-[var(--cmms-text-primary)]">
                  <PackageOpen size={16} strokeWidth={1.75} aria-hidden="true" />
                  ชิ้นส่วนประกอบ (BOM)
                </h2>
              </div>
              <div>
                {bom.length === 0 ? (
                  <EmptyState
                    icon={<PackageOpen size={28} strokeWidth={1.5} />}
                    title="ยังไม่มี BOM"
                    description="ยังไม่มีชิ้นส่วนบันทึกไว้ใน BOM ของเครื่องนี้"
                  />
                ) : (
                  <ul className="space-y-2">
                    {bom.map((b, i) => (
                      <li key={`${b.id}-${i}`} className="flex items-center justify-between gap-3 rounded-lg border border-[var(--cmms-border)] p-3">
                        <div className="min-w-0 space-y-0.5">
                          <p className="text-sm font-semibold">{b.part_name || `Part #${b.id}`}</p>
                          <p className="text-xs text-muted-foreground font-mono">{b.part_code}</p>
                          {b.remarks && <p className="text-xs text-muted-foreground">{b.remarks}</p>}
                        </div>
                        <div className="shrink-0 text-right">
                          <Badge variant="neutral">ใช้ {String(b.default_qty ?? "-")} {b.unit || ""}</Badge>
                        </div>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </Card>

            {/* ผู้รับผิดชอบ + โซน */}
            <Card padding={0}>
              <div className="border-b p-5">
                <h2 className="flex items-center gap-2 text-base font-semibold text-[var(--cmms-text-primary)]">
                  <User size={16} strokeWidth={1.75} aria-hidden="true" />
                  ผู้รับผิดชอบ & โซน
                </h2>
              </div>
              <div className="space-y-3">
                <VStack gap={1}>
                  <p className="text-xs text-muted-foreground">ผู้รับผิดชอบบำรุงรักษา</p>
                  <p className="text-sm font-semibold">{responsibleUser || "—"}</p>
                </VStack>
                <VStack gap={1}>
                  <p className="text-xs text-muted-foreground">แผนก</p>
                  <p className="text-sm font-medium">{asset.department || "—"}</p>
                </VStack>
                <VStack gap={1}>
                  <p className="text-xs text-muted-foreground">ตำแหน่ง / โซน</p>
                  <p className="text-sm font-medium">{asset.location || "—"}{asset.work_zone_id ? ` · Work Zone ${asset.work_zone_id}` : ""}</p>
                </VStack>
              </div>
            </Card>
          </Grid>

          {/* อะไหล่สต็อกใน BOM */}
          {bom.length > 0 && (
            <Card padding={0}>
              <div className="border-b p-5">
                <h2 className="text-base font-semibold text-[var(--cmms-text-primary)]">อะไหล่ที่เกี่ยวข้อง (สต็อก)</h2>
              </div>
              <div>
                <Grid columns={{ minWidth: 220, max: 4 }} gap={4}>
                  {bom.map((b, i) => (
                    <VStack key={`${b.id}-${i}`} gap={1} className="rounded-lg border border-[var(--cmms-border)] p-3">
                      <p className="text-sm font-semibold truncate">{b.part_name || `Part #${b.id}`}</p>
                      <p className="text-xs text-muted-foreground font-mono truncate">{b.part_code}</p>
                      <p className="text-sm font-semibold tabular-nums">
                        {Number(b.stock_qty || 0).toLocaleString("th-TH")} <span className="text-xs font-normal text-muted-foreground">{b.unit || ""}</span>
                      </p>
                    </VStack>
                  ))}
                </Grid>
              </div>
            </Card>
          )}
        </TabsContent>

        <TabsContent value="pm" className="space-y-5">
          <Card padding={0}>
            <div className="p-4">
              <EmptyState title="ยังไม่มีแผน PM สำหรับเครื่องนี้" description="สร้างแผน PM/AM ที่หน้า PM & AM แล้วผูกกับเครื่องนี้" />
              {canShow("pm_am/checksheet") && (
                <div className="mt-3">
                  <Button variant="secondary" onClick={() => router.push("/pm_am")}><ClipboardCheck size={16} strokeWidth={1.75} aria-hidden="true" />ไปหน้า PM & AM</Button>
                </div>
              )}
            </div>
          </Card>
        </TabsContent>

        <TabsContent value="docs" className="space-y-5">
          <Card padding={0}>
            <div className="p-4">
              <EmptyState title="ยังไม่มีเอกสารสำหรับเครื่องนี้" description="อัปโหลดคู่มือ/SOP/LOTO ที่หน้าเอกสาร" />
            </div>
          </Card>
        </TabsContent>

        <TabsContent value="reliability" className="space-y-5">
          <Card padding={0}>
            <div className="p-4">
              <EmptyState title="ยังไม่มีข้อมูลความน่าเชื่อถือ" description="บันทึกประวัติวงจรชีวิต/MTBF/MTTR เมื่อมีข้อมูลซ่อมที่ปิดแล้ว" />
            </div>
          </Card>
        </TabsContent>

        <TabsContent value="technical" className="space-y-5">
          <Card padding={0}>
            <div className="p-4">
              <p className="text-sm text-muted-foreground">บันทึกค่ามิเตอร์/CBM และจุดหล่อลื่นอยู่ในแท็บภาพรวม (ส่วนบันทึกค่ามิเตอร์)</p>
            </div>
          </Card>
        </TabsContent>
      </Tabs>

      {/* ═══ QR Modal ═══ */}
      <Dialog
        open={qrOpen}
        onClose={() => setQrOpen(false)}
        title={`QR Code — ${asset.code}`}
        description="สแกนด้วย LINE / กล้องเพื่อแจ้งซ่อมหรือทำ PM ตรงเครื่องนี้"
      >
        <div className="flex flex-col items-center gap-3">
          {qrUrl && (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={qrUrl} alt={`QR Code ของ ${asset.code}`} width={224} height={224} className="h-56 w-56 rounded-lg" />
          )}
          <p className="text-sm text-muted-foreground">{asset.code} — {asset.name}</p>
          <Button className="w-full" onClick={() => router.push(`/scan?asset_code=${encodeURIComponent(asset.code)}`)}>
            <QrCode size={16} strokeWidth={1.75} aria-hidden="true" />
            เปิดหน้าแสกนเครื่องนี้
          </Button>
        </div>
      </Dialog>
      </div>
    </>
  );
}