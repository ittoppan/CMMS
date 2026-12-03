"use client";

import { useState, useMemo, useEffect, useRef, useCallback } from "react";
import { usePageHero, t, statusText, priorityText } from "@/lib/i18n";
import { isRepairDueSoon, isRepairOverdue } from "@/lib/repair-status";
import { Grid } from "@/components/layout";
import { PageHeader } from "@/components/layout";
import AndonLamp from "@/components/AndonLamp";
import { usePageLayout } from "@/lib/pageLayout";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { swalConfirm } from "@/lib/swal";
import { useCan } from "@/lib/useCan";
import { apiFetch } from "@/lib/api";
import {
  ArrowPathIcon,
  BookmarkIcon,
  BookmarkSquareIcon,
  ClipboardDocumentListIcon,
  DocumentArrowDownIcon,
  MagnifyingGlassIcon,
  PaperClipIcon,
  PlusIcon,
  TableCellsIcon,
  TrashIcon,
} from "@heroicons/react/24/outline";
import jsPDF from "jspdf";
import html2canvas from "html2canvas";
import WorkOrderClosureDocument, { WorkOrderDocData, WorkOrderPart } from "../../../components/WorkOrderClosureDocument";
import { Button, buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Checkbox } from "@/components/ui/checkbox";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { EmployeeAvatar } from "@/components/ui/employee-avatar";
import { ProblemPhotoThumb, ProblemPhotoDialog, type ProblemPhotoPreview } from "@/components/repair/ProblemPhoto";
import { Card } from "@astryxdesign/core/Card";
import { DataTable, type DataTableProps } from "@/components/ui/table";
import { useToast } from "@/components/ToastProvider";
import { cn } from "@/lib/cn";
import { assetUrl, normalizeAssignee } from "@/lib/utils";
import { TeamAvatarStack, type TeamMember } from "@/components/repair/team-avatars";
import { Dialog } from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  listSavedViews,
  saveSavedView,
  deleteSavedView,
  setDefaultSavedView,
  clearDefaultSavedView,
  type SavedView,
} from "@/lib/saved-views";

interface WorkOrder extends Record<string, unknown> {
  id: string;
  rawId?: number;
  woNumber: string;
  asset: string;
  status: string;
  priority: string;
  assignee: string;
  assigneeAvatar: string | null;
  /** ทีมซ่อมร่วม (ไม่รวมหัวหน้าชุด) — จาก work_assignees ผ่าน API */
  team?: TeamMember[];
  /** รูปก่อนซ่อม — thumbnail จาก before_photo_url / photo_url */
  beforePhotoUrl?: string | null;
  /** จำนวนรูปก่อนซ่อม สำหรับ +N badge */
  beforePhotoCount?: number;
  /** รูปหลังซ่อม — thumbnail จาก after_photo_url / after_image_path */
  afterPhotoUrl?: string | null;
  /** จำนวนรูปหลังซ่อม สำหรับ +N badge */
  afterPhotoCount?: number;
  evidenceCount: number;
  date: string;
  overdue: boolean;
  /** ใกล้ครบกำหนดส่ง (ยังไม่เกิน) ตาม SLA */
  dueSoon: boolean;
  outsourceBy: string;
  costOutsource: number;
}

/** แปลง team จาก API (work_assignees) เป็นรายชื่อทีมซ่อมร่วม — ตัดหัวหน้าชุดออกเพราะแสดงเป็น avatar หลักแล้ว */
function mapTeamMembers(row: any): TeamMember[] {
  const rows = Array.isArray(row?.team) ? row.team : [];
  const leadId = Number(row?.assigned_to || 0);
  return rows
    .map((m: any) => ({
      id: Number(m?.user_id ?? m?.id ?? 0),
      name: String(m?.full_name || m?.name || "").trim(),
      avatar: m?.avatar || m?.avatar_path || null,
    }))
    .filter((m: TeamMember) => m.name && Number(m.id) !== leadId);
}

const statusLabels: Record<string, string> = {
  completed: "เสร็จสิ้น", Completed: "เสร็จสิ้น", closed: "ปิดงาน", resolved: "แก้ไขแล้ว",
  in_progress: "กำลังซ่อม", "In Progress": "กำลังซ่อม", waiting_parts: "รออะไหล่", pending_parts: "รออะไหล่",
  open: "รอดำเนินการ", Open: "รอดำเนินการ", pending: "รอดำเนินการ",
  overdue: "เกินกำหนด", Overdue: "เกินกำหนด",
};

const priorityLabels: Record<string, string> = {
  critical: "วิกฤต", Critical: "วิกฤต",
  high: "สูง", High: "สูง",
  medium: "ปานกลาง", Medium: "ปานกลาง",
  low: "ต่ำ", Low: "ต่ำ",
};

const KPI_TOGGLE_CLASS =
  "block w-full rounded-[var(--cmms-radius)] text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--cmms-border-focus)] cmms-kpi-toggle";

// สถานะ → ไฟ Andon: เขียว=เสร็จ, เหลือง=ต้องดูแล, แดง(กระพริบ)=เกินกำหนด, เทา=รอดำเนินการ
const andonOf = (s: string): "ok" | "warn" | "down" | "idle" => {
  const v = String(s || "").toLowerCase();
  if (v === "completed" || v === "closed" || v === "resolved") return "ok";
  if (v === "in_progress" || v === "waiting_parts" || v === "pending_parts") return "warn";
  if (v === "overdue") return "down";
  return "idle";
};

// สถานะ → Badge variant (semantic tokens)
const statusVariant = (s: string, overdue: boolean): "success" | "warning" | "danger" | "neutral" => {
  if (overdue) return "danger";
  const v = String(s || "").toLowerCase();
  if (v === "completed" || v === "closed" || v === "resolved") return "success";
  if (v === "in_progress" || v === "waiting_parts" || v === "pending_parts") return "warning";
  return "neutral";
};

// ความสำคัญ → Badge variant
const priorityVariant = (p: string): "danger" | "warning" | "primary" | "neutral" => {
  const v = String(p || "").toLowerCase();
  if (v === "critical") return "danger";
  if (v === "high") return "warning";
  if (v === "medium") return "primary";
  return "neutral";
};

const ALL_STATUS = "__all__";
const ALL_PRIORITY = "__all__";
const REPAIR_VIEW_ENTITY = "work_orders";
const REPAIR_VIEW_VERSION = 1 as const;

type RepairOutsource = "all" | "in" | "out";
type RepairEvidence = "all" | "has" | "none";
/** ตัวกรอง "ยังไม่มีรูปหลังซ่อม" — ใช้ตามเก็บหลักฐานของงานที่ปิดแล้ว */
type RepairAfterPhoto = "all" | "missing";
type RepairFilterState = {
  search: string;
  statusFilter: string;
  priorityFilter: string;
  outsourceFilter: RepairOutsource;
  evidenceFilter: RepairEvidence;
  afterPhotoFilter: RepairAfterPhoto;
};

// คำค้นหา sync ลง URL เฉพาะตอน blur/กด Enter (ไม่เขียนตอนพิมพ์ทุกตัวอักษร)
function readRepairFilters(sp: URLSearchParams): RepairFilterState {
  const qParam = sp.get("q");
  const woParam = sp.get("wo");
  const search = (qParam ?? woParam ?? "").trim();
  const status = (sp.get("status") || "").trim();
  const priority = (sp.get("priority") || "").trim();
  const outRaw = (sp.get("outsource") || "all").trim();
  const outsource: RepairOutsource = outRaw === "in" || outRaw === "out" ? outRaw : "all";
  const evidenceRaw = (sp.get("evidence") || "all").trim();
  const evidence: RepairEvidence = evidenceRaw === "has" || evidenceRaw === "none" ? evidenceRaw : "all";
  const afterPhoto: RepairAfterPhoto = (sp.get("after_photo") || "all").trim() === "missing" ? "missing" : "all";
  return { search, statusFilter: status, priorityFilter: priority, outsourceFilter: outsource, evidenceFilter: evidence, afterPhotoFilter: afterPhoto };
}

function buildRepairParams(state: RepairFilterState, base?: URLSearchParams) {
  const sp = new URLSearchParams(base ? base.toString() : "");
  sp.delete("wo");
  const q = state.search.trim();
  if (q) sp.set("q", q); else sp.delete("q");
  if (state.statusFilter) sp.set("status", state.statusFilter); else sp.delete("status");
  if (state.priorityFilter) sp.set("priority", state.priorityFilter); else sp.delete("priority");
  if (state.outsourceFilter && state.outsourceFilter !== "all") sp.set("outsource", state.outsourceFilter); else sp.delete("outsource");
  if (state.evidenceFilter && state.evidenceFilter !== "all") sp.set("evidence", state.evidenceFilter); else sp.delete("evidence");
  if (state.afterPhotoFilter && state.afterPhotoFilter !== "all") sp.set("after_photo", state.afterPhotoFilter); else sp.delete("after_photo");
  return sp;
}

export default function WorkOrdersPage() {
  const hero = usePageHero("repair");
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const { showToast } = useToast();
  // API บังคับ requirePerm('repair','delete') แล้ว — ซ่อนปุ่มถ้า role ไม่มีสิทธิ์ (fail-closed)
  const canRepair = useCan("repair");
  const [workOrders, setWorkOrders] = useState<WorkOrder[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  // เกณฑ์ "ใกล้ครบกำหนด SLA" (ชม.) — อ่านจาก settings เพื่อให้ตรงกับตัวเลขบนแดชบอร์ด
  const [slaRiskHours, setSlaRiskHours] = useState(24);
  const initialFilters = useMemo(() => readRepairFilters(new URLSearchParams(searchParams.toString())), [searchParams]);
  const [search, setSearch] = useState(initialFilters.search);
  const [statusFilter, setStatusFilter] = useState(initialFilters.statusFilter);
  const [priorityFilter, setPriorityFilter] = useState(initialFilters.priorityFilter);
  const [outsourceFilter, setOutsourceFilter] = useState<RepairOutsource>(initialFilters.outsourceFilter);
  const [evidenceFilter, setEvidenceFilter] = useState<RepairEvidence>(initialFilters.evidenceFilter);
  const [afterPhotoFilter, setAfterPhotoFilter] = useState<RepairAfterPhoto>(initialFilters.afterPhotoFilter);
  const [selected, setSelected] = useState<Set<number>>(new Set());
  const [rawMap, setRawMap] = useState<Record<number, any>>({});
  const [pdfBuilding, setPdfBuilding] = useState(false);
  const [pdfProgress, setPdfProgress] = useState("");
  const [partsForBatch, setPartsForBatch] = useState<Record<number, WorkOrderPart[]>>({});
  const [excelBuilding, setExcelBuilding] = useState(false);
  /** พรีวิวรูปปัญหาแบบเต็มจอ (คลิกที่ thumbnail ในตาราง) */
  const [photoPreview, setPhotoPreview] = useState<ProblemPhotoPreview | null>(null);
  const deptMapRef = useRef<Record<number, string>>({});

  const [savedViews, setSavedViews] = useState<SavedView[]>([]);
  const [activeViewId, setActiveViewId] = useState<string>("");
  const [saveViewOpen, setSaveViewOpen] = useState(false);
  const [saveViewName, setSaveViewName] = useState("");
  const [saveAsDefault, setSaveAsDefault] = useState(false);
  const appliedSnapshotRef = useRef<string>("");

  const currentFilterState = useMemo<RepairFilterState>(
    () => ({ search, statusFilter, priorityFilter, outsourceFilter, evidenceFilter, afterPhotoFilter }),
    [search, statusFilter, priorityFilter, outsourceFilter, evidenceFilter, afterPhotoFilter]
  );

  const snapshotOf = useCallback((s: RepairFilterState) => {
    return JSON.stringify({ q: s.search.trim(), status: s.statusFilter || "", priority: s.priorityFilter || "", outsource: s.outsourceFilter || "all", evidence: s.evidenceFilter || "all", after_photo: s.afterPhotoFilter || "all" });
  }, []);

  // เขียน URL ตรงกับ history (ไม่ผ่าน router) — หน้านี้ใช้ state เป็นหลัก
  // จึงไม่ต้องให้ router re-render ตาม query และไม่ชนกับการ replace ของ router
  const syncUrl = useCallback((next: RepairFilterState, mode: "replace" | "push" = "replace") => {
    const sp = buildRepairParams(next, new URLSearchParams(window.location.search));
    const qs = sp.toString();
    const url = qs ? `${pathname}?${qs}` : pathname;
    if (window.location.pathname + window.location.search === url) return;
    if (mode === "push") window.history.pushState(window.history.state, "", url);
    else window.history.replaceState(window.history.state, "", url);
  }, [pathname]);

  const setFilters = useCallback((patch: Partial<RepairFilterState>) => {
    const next = { search, statusFilter, priorityFilter, outsourceFilter, evidenceFilter, afterPhotoFilter, ...patch };
    setSearch(next.search);
    setStatusFilter(next.statusFilter);
    setPriorityFilter(next.priorityFilter);
    setOutsourceFilter(next.outsourceFilter);
    setEvidenceFilter(next.evidenceFilter);
    setAfterPhotoFilter(next.afterPhotoFilter);
    syncUrl(next, "replace");
  }, [afterPhotoFilter, evidenceFilter, outsourceFilter, priorityFilter, search, statusFilter, syncUrl]);


  useEffect(() => {
    setSavedViews(listSavedViews(REPAIR_VIEW_ENTITY));
  }, []);

  // ช่องค้นหา: ตารางกรองทันทีที่พิมพ์ แต่เขียน URL เฉพาะตอน blur หรือกด Enter
  const commitSearch = useCallback(() => {
    syncUrl({ search, statusFilter, priorityFilter, outsourceFilter, evidenceFilter, afterPhotoFilter }, "replace");
  }, [afterPhotoFilter, evidenceFilter, outsourceFilter, priorityFilter, search, statusFilter, syncUrl]);

  useEffect(() => {
    const fromUrl = readRepairFilters(new URLSearchParams(searchParams.toString()));
    setSearch(fromUrl.search);
    setStatusFilter(fromUrl.statusFilter);
    setPriorityFilter(fromUrl.priorityFilter);
    setOutsourceFilter(fromUrl.outsourceFilter);
    setEvidenceFilter(fromUrl.evidenceFilter);
    setAfterPhotoFilter(fromUrl.afterPhotoFilter);
  }, [searchParams]);

  const dirty = snapshotOf(currentFilterState) !== (appliedSnapshotRef.current || snapshotOf({ search: "", statusFilter: "", priorityFilter: "", outsourceFilter: "all", evidenceFilter: "all", afterPhotoFilter: "all" }));

  const fetchWO = async () => {
    setLoading(true);
    try {
      const [res, codesRes] = await Promise.all([
        fetch("/api/v1/repair.php"),
        fetch("/api/v1/repair.php?reference=codes").catch(() => null),
      ]);
      let riskHours = 24;
      try {
        const codes = codesRes && codesRes.ok ? await codesRes.json() : null;
        const h = Number(codes?.sla?.risk_hours);
        if (Number.isFinite(h) && h > 0) riskHours = h;
      } catch {
        // ใช้ค่าเริ่มต้น 24 ชม. ถ้าอ่าน settings ไม่ได้
      }
      setSlaRiskHours(riskHours);
      const json = await res.json();
      if (Array.isArray(json)) {
        const fetched = json.map((row: any) => {
          const assignee = normalizeAssignee(row.assigned_name || row.assigned_to || "");
          return {
          rawId: row.id,
          id: `wo-${row.id}`,
          woNumber: row.work_order_no || `WO-${row.id}`,
          asset: row.asset_name || row.asset_code || row.title || "ไม่ระบุ",
          status: row.status || "pending",
          priority: row.priority || "Medium",
          assignee,
          assigneeAvatar: assignee ? row.assigned_avatar || row.assigned_avatar_legacy || null : null,
          team: mapTeamMembers(row),
          beforePhotoUrl: row.before_photo_url || row.photo_url || null,
          beforePhotoCount: Number(row.before_photo_count ?? row.photo_count ?? 0),
          afterPhotoUrl: row.after_photo_url || null,
          afterPhotoCount: Number(row.after_photo_count ?? 0),
          evidenceCount: [row.before_image_path, row.video_path, row.attachment_path]
            .filter((path) => typeof path === "string" && path.trim() !== "").length,
          date: row.created_at ? row.created_at.split(" ")[0] : "-",
          // กำหนดส่งจริง: sla_due_at ก่อน → estimated_completion_date (ตรงกับ kpi_is_overdue)
          overdue: isRepairOverdue(row.sla_due_at || row.estimated_completion_date, row.status),
          dueSoon: isRepairDueSoon(row.sla_due_at || row.estimated_completion_date, row.status, riskHours),
          outsourceBy: row.outsource_by || "",
          costOutsource: Number(row.cost_outsource || 0)
          };
        });
        setWorkOrders(fetched);
        const map: Record<number, any> = {};
        json.forEach((row: any) => { map[row.id] = row; });
        setRawMap(map);
      }
    } catch (e) {
      console.error("Failed to fetch WO", e);
      setError("โหลดใบแจ้งซ่อมไม่สำเร็จ กรุณาลองใหม่อีกครั้ง");
    }
    setLoading(false);
  };

  const applyViewState = useCallback((view: SavedView | null) => {
    if (!view) {
      const next: RepairFilterState = { search: "", statusFilter: "", priorityFilter: "", outsourceFilter: "all", evidenceFilter: "all", afterPhotoFilter: "all" };
      setSearch(next.search); setStatusFilter(next.statusFilter); setPriorityFilter(next.priorityFilter); setOutsourceFilter(next.outsourceFilter); setEvidenceFilter(next.evidenceFilter); setAfterPhotoFilter(next.afterPhotoFilter);
      appliedSnapshotRef.current = snapshotOf(next);
      setActiveViewId("");
      syncUrl(next, "replace");
      return;
    }
    const f = view.filters || {};
    const next: RepairFilterState = {
      search: (view.search ?? (typeof f.search === "string" ? f.search : typeof f.q === "string" ? f.q : "")) || "",
      statusFilter: typeof f.status === "string" ? f.status : "",
      priorityFilter: typeof f.priority === "string" ? f.priority : "",
      outsourceFilter: (f.outsource === "in" || f.outsource === "out") ? f.outsource : "all",
      evidenceFilter: (f.evidence === "has" || f.evidence === "none") ? f.evidence : "all",
      afterPhotoFilter: f.after_photo === "missing" ? "missing" : "all",
    };
    setSearch(next.search); setStatusFilter(next.statusFilter); setPriorityFilter(next.priorityFilter); setOutsourceFilter(next.outsourceFilter); setEvidenceFilter(next.evidenceFilter); setAfterPhotoFilter(next.afterPhotoFilter);
    appliedSnapshotRef.current = snapshotOf(next);
    setActiveViewId(view.id);
    syncUrl(next, "replace");
  }, [snapshotOf, syncUrl]);

  useEffect(() => {
    fetchWO();
    setError(null);
  }, []);

  useEffect(() => {
    // Initialize applied snapshot from URL on first load (preserves shared/bookmarked URLs)
    appliedSnapshotRef.current = snapshotOf(readRepairFilters(new URLSearchParams(searchParams.toString())));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const openSaveView = () => {
    setSaveViewName(activeViewId ? (savedViews.find(v => v.id === activeViewId)?.name || "") : "");
    setSaveAsDefault(false);
    setSaveViewOpen(true);
  };

  const handleSaveView = () => {
    const input = {
      name: saveViewName,
      filters: { status: statusFilter, priority: priorityFilter, outsource: outsourceFilter, evidence: evidenceFilter, after_photo: afterPhotoFilter } as Record<string, string>,
      search,
      isDefault: saveAsDefault,
    };
    const res = saveSavedView(REPAIR_VIEW_ENTITY, input as any, undefined, activeViewId || undefined);
    if (!res.ok) { showToast("error", res.error); return; }
    setSavedViews(res.views);
    setActiveViewId(res.view.id);
    appliedSnapshotRef.current = snapshotOf(currentFilterState);
    setSaveViewOpen(false);
    showToast("success", activeViewId ? "อัปเดตมุมมองแล้ว" : "บันทึกมุมมองแล้ว");
  };

  const handleDeleteView = (id: string) => {
    const views = deleteSavedView(REPAIR_VIEW_ENTITY, id);
    setSavedViews(views);
    if (activeViewId === id) setActiveViewId("");
    showToast("success", "ลบมุมมองแล้ว");
  };

  const handleSetDefaultView = (id: string) => {
    const views = setDefaultSavedView(REPAIR_VIEW_ENTITY, id);
    setSavedViews(views);
    showToast("success", "ตั้งเป็นมุมมองเริ่มต้นแล้ว");
  };

  const handleResetFilters = () => {
    applyViewState(null);
  };

  const filtered = useMemo(() => {
    const statusGroup = (s: string) => {
      const v = String(s || "").toLowerCase();
      if (v === "completed" || v === "closed" || v === "resolved") return "completed";
      if (v === "in_progress" || v === "waiting_parts" || v === "pending_parts") return "in_progress";
      if (v === "open" || v === "pending" || v === "overdue") return "open";
      return v;
    };
    return workOrders.filter((wo) => {
      const q = search.toLowerCase();
      const matchSearch = !q || wo.woNumber.toLowerCase().includes(q) || wo.asset.toLowerCase().includes(q) || (wo.assignee || "ยังไม่มอบหมาย").toLowerCase().includes(q);
      const matchStatus =
        !statusFilter ||
        (statusFilter === "overdue"
          ? wo.overdue
          : statusFilter === "sla_risk"
            ? wo.dueSoon
            : statusGroup(wo.status) === statusFilter);
      const matchPriority = !priorityFilter || wo.priority === priorityFilter;
      const matchOutsource = outsourceFilter === "all" || (outsourceFilter === "out" ? !!wo.outsourceBy : !wo.outsourceBy);
      const matchEvidence = evidenceFilter === "all" || (evidenceFilter === "has" ? wo.evidenceCount > 0 : wo.evidenceCount === 0);
      // "ยังไม่มีรูปหลังซ่อม" — นับเฉพาะงานที่ปิดแล้ว (completed/closed/resolved) แต่ยังขาดรูปหลังซ่อม
      const matchAfterPhoto = afterPhotoFilter === "all" || (statusGroup(wo.status) === "completed" && (wo.afterPhotoCount ?? 0) === 0);
      return matchSearch && matchStatus && matchPriority && matchOutsource && matchEvidence && matchAfterPhoto;
    });
  }, [search, statusFilter, priorityFilter, outsourceFilter, evidenceFilter, afterPhotoFilter, workOrders]);

  // Compute stats
  const stats = useMemo(() => {
    const total = workOrders.length;
    // งานที่ปิดแล้วแต่ยังขาดรูปหลังซ่อม — เกณฑ์เดียวกับตัวกรอง after_photo=missing
    const afterPhotoMissing = workOrders.filter(
      (w) => ["completed", "Completed", "closed", "resolved"].includes(w.status) && (w.afterPhotoCount ?? 0) === 0
    ).length;
    const open = workOrders.filter(w => ["open", "Open", "pending", "Overdue", "overdue"].includes(w.status)).length;
    const inprog = workOrders.filter(w => ["in_progress", "In Progress", "waiting_parts", "pending_parts"].includes(w.status)).length;
    const done = workOrders.filter(w => ["completed", "Completed", "closed", "resolved"].includes(w.status)).length;
    const overdue = workOrders.filter(w => w.overdue).length;
    const outsourceCount = workOrders.filter(w => !!w.outsourceBy).length;
    const outsourceCost = workOrders.reduce((s, w) => s + (w.costOutsource || 0), 0);
    return { total, open, inprog, done, overdue, outsourceCount, outsourceCost, afterPhotoMissing };
  }, [workOrders]);

  const totalItems = filtered.length;

  const toggleSelect = (id: number) => {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const toggleAll = () => {
    setSelected((prev) => {
      if (filtered.length === 0) return prev;
      if (prev.size === filtered.length) return new Set();
      return new Set(filtered.map((w) => Number(w.rawId)));
    });
  };

  const toDocData = (row: any, parts: WorkOrderPart[] = []): WorkOrderDocData => ({
    id: Number(row.id),
    workOrderNo: row.work_order_no || `EN-${row.id}`,
    assetName: row.asset_name || row.title || "-",
    title: row.title || "-",
    description: row.description || row.failure_report || "-",
    status: row.status || "pending",
    priority: row.priority || "medium",
    assignedName: row.assigned_name || "-",
    receiverName: row.receiver_name || "-",
    beforeImg: row.before_image_path || "",
    afterImg: row.after_image_path || "",
    receiverSignature: row.receiver_signature_path || "",
    completedAt: row.completed_at || row.updated_at || "-",
    createdDate: row.created_at || "-",
    rootCause: row.root_cause || "-",
    solution: row.solution || row.resolution || "-",
    costBreakdown: row.cost_breakdown ?? null,
    downtimeMinutes: Number(row.downtime_minutes || 0),
    contaminateChecking: row.contaminate_checking || "not_checked",
    outsourceBy: row.outsource_by || "",
    actualStartAt: row.actual_start_at || "",
    repairTimeMinutes: Number(row.repair_time_minutes || 0),
    parts,
  });

  const handleBatchDownload = async () => {
    const ids = Array.from(selected);
    if (ids.length === 0 || pdfBuilding) return;
    setPdfBuilding(true);
    try {
      setPdfProgress("กำลังโหลดข้อมูลอะไหล่…");
      const partsRes = await fetch(`/api/v1/repair.php?parts=1&ids=${ids.join(",")}`);
      const partsJson = await partsRes.json();
      const partsMap: Record<number, WorkOrderPart[]> =
        partsJson && typeof partsJson === "object" && !Array.isArray(partsJson) ? partsJson : {};
      setPartsForBatch(partsMap);
      // รอ React re-render โหนดเอกสารให้มีตารางอะไหล่ก่อน capture
      await new Promise((r) => setTimeout(r, 200));

      const pdf = new jsPDF({ orientation: "portrait", unit: "mm", format: "a4" });
      const pw = pdf.internal.pageSize.getWidth();
      const ph = pdf.internal.pageSize.getHeight();
      let first = true;
      for (let i = 0; i < ids.length; i++) {
        const row = rawMap[ids[i]];
        const node = row ? document.getElementById(`batch-doc-${row.id}`) : null;
        if (!row || !node) continue;
        setPdfProgress(`กำลังสร้าง PDF… ${i + 1}/${ids.length}`);
        const canvas = await html2canvas(node, {
          scale: 2,
          useCORS: true,
          backgroundColor: "#ffffff",
          logging: false,
        });
        const img = canvas.toDataURL("image/png");
        if (!first) pdf.addPage();
        const imgHeight = (canvas.height * pw) / canvas.width;
        pdf.addImage(img, "PNG", 0, 0, pw, imgHeight);
        first = false;
        await new Promise((r) => setTimeout(r, 60));
      }
      if (first) {
        showToast("error", "ไม่พบข้อมูลงานที่เลือก — กรุณาลองใหม่");
      } else {
        const date = new Date().toISOString().slice(0, 10).replace(/-/g, "");
        pdf.save(`F-EN-03-Batch-${date}-${ids.length}wo.pdf`);
        setSelected(new Set());
        showToast("success", `สร้าง PDF รวม ${ids.length} ใบเรียบร้อย`);
      }
    } catch (e) {
      console.error("Batch PDF failed", e);
      showToast("error", "ไม่สามารถสร้าง PDF รวมได้ — กรุณาลองใหม่อีกครั้ง");
    }
    setPartsForBatch({});
    setPdfBuilding(false);
    setPdfProgress("");
  };

  // ── ส่งออก F-EN-03 (MT_JOB) เป็น Excel — ดึงข้อมูลจริงจากตาราง repair ──
  const contamLabel: Record<string, string> = {
    not_checked: "ยังไม่ตรวจ",
    clean: "ไม่พบการปนเปื้อน (ผ่าน)",
    contaminated: "พบการปนเปื้อน",
    not_applicable: "ไม่เกี่ยวข้องกับงานนี้",
  };
  const fmtDate = (v: string | null | undefined) => (v ? String(v).slice(0, 10) : "");
  const fmtTime = (v: string | null | undefined) => (v ? String(v).slice(11, 16) : "");

  const handleExportExcel = async () => {
    const ids = selected.size > 0 ? Array.from(selected) : filtered.map((w: any) => Number(w.rawId));
    if (ids.length === 0 || excelBuilding) return;
    setExcelBuilding(true);
    try {
      // ชื่อแผนก (cache ครั้งแรก)
      if (Object.keys(deptMapRef.current).length === 0) {
        try {
          const dRes = await fetch("/api/v1/departments.php");
          const dJson = await dRes.json();
          if (Array.isArray(dJson)) dJson.forEach((d: any) => { if (d && d.id) deptMapRef.current[Number(d.id)] = d.name; });
        } catch { /* ไม่มีชื่อแผนกก็ออกได้ */ }
      }
      // อะไหล่ที่ใช้ซ่อม (map: repair_id → รายการ)
      let partsByRow: Record<number, WorkOrderPart[]> = {};
      try {
        const pRes = await fetch(`/api/v1/repair.php?parts=1&ids=${ids.join(",")}`);
        const pJson = await pRes.json();
        if (pJson && typeof pJson === "object" && !Array.isArray(pJson)) partsByRow = pJson;
      } catch { /* ไม่มีอะไหล่ */ }

      // 31 คอลัมน์ตามฟอร์ม F-EN-03 (MT_JOB)
      const header = [
        "ITEMS / รายการ", "MT_JOB NO. / เลขที่เอกสาร", "JOB STATUS / สถานะ", "DEPARTMENT / แผนก",
        "REQUESTOR / ชื่อผู้แจ้ง", "REQUEST DATE / วันที่แจ้ง", "REQUEST TIME / เวลาแจ้ง", "JOB TYPE / ประเภทงาน",
        "JOB DESCRIPTION / ลักษณะงาน", "MACHINE STATUS / สถานะเครื่องจักร", "MACHINE NAME / ชื่อเครื่องจักร",
        "PROBLEM DESCRIPTION / รายละเอียดของปัญหา", "ROOT CAUSE / สาเหตุของปัญหา", "MAINTENANCE DESCRIPTION / รายละเอียดการซ่อม",
        "MAINTENANCE NOTE / บันทึกการซ่อม", "MTN. ACTION / การดำเนินการ", "SPARE PARTS USED / อะไหล่ที่เปลี่ยน",
        "Q'TY. / จำนวน", "CONTAMINATE CHECKING / ตรวจสอบการปนเปื้อน", "CORRECTIVE ACTION / มาตรการป้องกัน",
        "MAKER BY / ผู้ปฏิบัติงาน", "OUTSOURCE BY / ภายนอก (โดย)", "START DATE / วันที่ซ่อม", "START TIME / เวลาซ่อม",
        "FINISH DATE / วันที่เสร็จ", "FINISH TIME / เวลาเสร็จ", "MTN. TIME / เวลาซ่อม", "BD.TIME / เวลาหยุด",
        "CHECKED BY / ผู้ตรวจรับ", "RESPONSIBLE / ผู้รับผิดชอบ", "REMARK / หมายเหตุ",
      ];
      const esc = (v: any) => String(v ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
      const headHtml = `<tr>${header.map((h) => `<th>${esc(h)}</th>`).join("")}</tr>`;
      const bodyHtml = ids
        .map((id, idx) => {
          const r = rawMap[id];
          if (!r) return "";
          const fr = String(r.failure_report || "");
          const jobType = (fr.match(/JobType:\s*([^|]+)/) || [])[1]?.trim() || r.source_type || "";
          const jobDesc = (fr.match(/JobDescription:\s*([^|]+)/) || [])[1]?.trim() || "";
          const parts = partsByRow[id] || [];
          const cells = [
            idx + 1,
            r.work_order_no || `EN-${r.id}`,
            statusText(r.status, r.status),
            deptMapRef.current[Number(r.department_id)] || "",
            r.receiver_name || "",
            fmtDate(r.created_at),
            fmtTime(r.created_at),
            jobType,
            jobDesc,
            r.machine_status || "",
            r.asset_name || "",
            r.description || r.failure_report || "",
            r.root_cause || "",
            r.solution || r.resolution || "",
            r.notes || "",
            r.diagnosis || "",
            parts.map((p) => `${p.code || "-"} x ${Number(p.quantity_used) || 0}`).join(", "),
            parts.map((p) => Number(p.quantity_used) || 0).join(", "),
            contamLabel[r.contaminate_checking] || "ยังไม่ตรวจ",
            r.rca_category || "",
            r.assigned_name || "",
            r.outsource_by || "",
            fmtDate(r.actual_start_at),
            fmtTime(r.actual_start_at),
            fmtDate(r.completed_at),
            fmtTime(r.completed_at),
            r.repair_time_minutes ? `${r.repair_time_minutes} นาที` : "",
            r.downtime_minutes ? `${r.downtime_minutes} นาที` : "",
            r.receiver_name || "",
            r.assigned_name || "",
            r.notes || "",
          ].map((v) => `<td>${esc(v)}</td>`).join("");
          return `<tr>${cells}</tr>`;
        })
        .join("");

      const html = `<html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:x="urn:schemas-microsoft-com:office:excel"><head><meta charset="utf-8"/></head><body><table border="1">${headHtml}${bodyHtml}</table></body></html>`;
      const blob = new Blob(["\ufeff" + html], { type: "application/vnd.ms-excel;charset=utf-8" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `F-EN-03_MT_JOB_${new Date().toISOString().slice(0, 10)}.xls`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      showToast("success", `ส่งออก F-EN-03 Excel ${ids.length} รายการเรียบร้อย`);
    } catch (e) {
      console.error("Export F-EN-03 failed", e);
      showToast("error", "ไม่สามารถส่งออก F-EN-03 ได้ — กรุณาลองใหม่อีกครั้ง");
    } finally {
      setExcelBuilding(false);
    }
  };

  const columns: DataTableProps<WorkOrder>["columns"] = [
    {
      id: "select",
      header: t("tbl.select"),
      enableSorting: false,
      cell: ({ row }) => (
        <Checkbox
          aria-label={`เลือกงาน ${row.original.woNumber}`}
          checked={selected.has(Number(row.original.rawId))}
          onCheckedChange={() => toggleSelect(Number(row.original.rawId))}
          className="cursor-pointer"
        />
      ),
    },
    {
      accessorKey: "woNumber",
      header: t("tbl.wo_no_short"),
      cell: ({ row }) => {
        const count = row.original.evidenceCount;
        const evidenceLabel = count > 0 ? `มีหลักฐาน ${count} รายการ` : "ไม่มีหลักฐาน";
        return (
          <div className="flex items-center gap-2">
            <Link
              href={`/repair/view?id=${row.original.rawId || row.original.id}`}
              className="whitespace-nowrap font-medium text-[var(--cmms-primary)] hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--cmms-border-focus)]"
            >
              {row.original.woNumber}
            </Link>
            <span
              className={cn(
                "inline-flex shrink-0 items-center gap-0.5 rounded-full px-1.5 py-0.5 text-[10px] font-semibold",
                count > 0
                  ? "bg-[var(--cmms-success-light)] text-[var(--cmms-success-dark)]"
                  : "bg-[var(--cmms-bg-muted)] text-[var(--cmms-text-muted)]"
              )}
              title={evidenceLabel}
              aria-label={evidenceLabel}
            >
              <PaperClipIcon className="h-3 w-3" aria-hidden="true" />
              {count > 0 ? count : "—"}
            </span>
          </div>
        );
      },
    },
    {
      id: "photoBefore",
      header: t("tbl.photo_before"),
      enableSorting: false,
      meta: { exportable: false },
      cell: ({ row }: { row: { original: WorkOrder } }) => {
        const item = row.original;
        return (
          <ProblemPhotoThumb
            url={item.beforePhotoUrl || null}
            label={item.woNumber}
            count={item.beforePhotoCount ?? 0}
            size={32}
            noun="รูปก่อนซ่อม"
            onOpen={() =>
              setPhotoPreview({
                url: String(item.beforePhotoUrl || ""),
                label: item.woNumber,
                count: item.beforePhotoCount ?? 1,
                title: "รูปก่อนซ่อม",
              })
            }
          />
        );
      },
    },
    {
      id: "photoAfter",
      header: t("tbl.photo_after"),
      enableSorting: false,
      meta: { exportable: false },
      cell: ({ row }: { row: { original: WorkOrder } }) => {
        const item = row.original;
        return (
          <ProblemPhotoThumb
            url={item.afterPhotoUrl || null}
            label={item.woNumber}
            count={item.afterPhotoCount ?? 0}
            size={32}
            noun="รูปหลังซ่อม"
            onOpen={() =>
              setPhotoPreview({
                url: String(item.afterPhotoUrl || ""),
                label: item.woNumber,
                count: item.afterPhotoCount ?? 1,
                title: "รูปหลังซ่อม",
              })
            }
          />
        );
      },
    },
    {
      accessorKey: "asset",
      header: t("tbl.asset_full"),
      cell: ({ row }) => (
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-sm">{row.original.asset}</span>
          {row.original.outsourceBy && (
            <Badge variant="warning">ภายนอก{row.original.outsourceBy ? ` · ${row.original.outsourceBy}` : ""}</Badge>
          )}
        </div>
      ),
    },
    {
      accessorKey: "status",
      header: t("tbl.status"),
      cell: ({ row }) => (
        <Badge variant={statusVariant(row.original.status, row.original.overdue)} dot>
          {row.original.overdue ? "เกินกำหนด" : statusText(row.original.status, row.original.status)}
        </Badge>
      ),
    },
    {
      accessorKey: "priority",
      header: t("tbl.priority"),
      cell: ({ row }) => (
        <Badge variant={priorityVariant(row.original.priority)}>
          {priorityText(row.original.priority, row.original.priority)}
        </Badge>
      ),
    },
    {
      accessorKey: "assignee",
      header: t("tbl.assignee"),
      cell: ({ row }) => {
        const assignee = row.original.assignee || "";
        return (
          <div className="flex items-center gap-2">
            {assignee && (
              <EmployeeAvatar
                name={assignee}
                photoUrl={row.original.assigneeAvatar ? assetUrl(row.original.assigneeAvatar) : null}
                size={28}
              />
            )}
            <span className={assignee ? "truncate text-sm" : "truncate text-sm text-muted-foreground"}>
              {assignee || "ยังไม่มอบหมาย"}
            </span>
            <TeamAvatarStack members={row.original.team} />
          </div>
        );
      },
    },
    { accessorKey: "date", header: t("tbl.request_date") },
    {
      id: "actions",
      header: t("tbl.actions"),
      enableSorting: false,
      cell: ({ row }) => {
        const href = `/repair/view?id=${row.original.rawId || row.original.id}`;
        return (
          <div className="flex items-center gap-1.5">
            <Link
              href={href}
              aria-label={`ดูงาน ${row.original.woNumber}`}
              className={buttonVariants({ variant: "primary", size: "sm" })}
            >
              ดู
            </Link>
            <Button
              size="sm"
              variant="secondary"
              onClick={() => router.push(`/repair/edit?id=${row.original.rawId || row.original.id}`)}
            >
              แก้ไข
            </Button>
            {canRepair("delete") && (
              <Button
                size="sm"
                variant="ghost"
                className="text-rose-600 hover:bg-rose-50"
                aria-label="ลบงานซ่อม"
                onClick={async () => {
                  const delId = row.original.rawId || row.original.id;
                  const confirmed = await swalConfirm({
                    title: "ลบงานซ่อมนี้?",
                    text: `งานซ่อม #${delId} และข้อมูลที่เกี่ยวข้อง (spare parts / attachments / ratings) จะถูกลบถาวร`,
                    destructive: true,
                    confirmText: "ลบงานซ่อม",
                  });
                  if (!confirmed) return;
                  try {
                    // apiFetch แนบ X-CSRF-Token ให้อัตโนมัติ (endpoint ใช้ enforceCsrf แล้ว)
                    const res = await apiFetch(`/api/v1/repair.php?id=${delId}`, { method: "DELETE" });
                    if (!res.ok && res.status !== 204) throw new Error(await res.text());
                    await fetchWO();
                    showToast("success", `ลบงานซ่อม #${delId} แล้ว`);
                  } catch (e) {
                    console.error("Delete repair failed", e);
                    showToast("error", "ลบงานซ่อมไม่สำเร็จ กรุณาลองใหม่");
                  }
                }}
              >
                <TrashIcon className="w-4 h-4" aria-hidden="true" />
              </Button>
            )}
          </div>
        );
      },
    },
  ];

  // Page Designer → จัดวาง Layout: เรียง/ซ่อน section ตาม config (default = เรียงเดิม)
  const layout = usePageLayout("/repair", ["hero", "kpi", "content"]);
  const layoutStyle = (id: string) => ({
    order: layout.orderOf(id),
    display: layout.isHidden(id) ? ("none" as const) : undefined,
  });

  // ตัวกรองเปลี่ยน → remount DataTable (reset sorting/pagination)
  const tableKey = `${search}|${statusFilter}|${priorityFilter}|${outsourceFilter}|${evidenceFilter}|${afterPhotoFilter}`;

  return (
    <>
      <PageHeader
      eyebrow={<p className="cmms-eyebrow">{hero.eyebrow}</p>}
      breadcrumbs={[{ label: "หน้าแรก", href: "/dashboard" }, { label: "งานซ่อม", href: "/repair" }, { label: hero.title }]}
      title={hero.title}
      description={hero.desc}
      actions={[
        <>
          <Button
            variant="secondary"
            disabled={pdfBuilding || selected.size === 0}
            onClick={handleBatchDownload}
          >
            <DocumentArrowDownIcon className="h-4 w-4" />
            {pdfBuilding ? (pdfProgress || t("action.building_pdf")) : selected.size > 0 ? `${t("action.download_pdf")} (${selected.size})` : t("action.download_pdf")}
          </Button>
          <Button
            variant="secondary"
            disabled={excelBuilding || filtered.length === 0}
            onClick={handleExportExcel}
            title={selected.size > 0 ? `ส่งออก ${selected.size} รายการที่เลือก` : "ส่งออกรายการที่กรองทั้งหมด"}
            className="border-transparent bg-[var(--cmms-success-dark)] text-white hover:opacity-90"
          >
            <TableCellsIcon className="h-4 w-4" />
            {excelBuilding ? "กำลังสร้าง Excel…" : selected.size > 0 ? `ส่งออก F-EN-03 Excel (${selected.size})` : "ส่งออก F-EN-03 Excel"}
          </Button>
          <Button variant="ghost" onClick={fetchWO}>
            <ArrowPathIcon className="h-4 w-4" />{t("action.refresh")}
          </Button>
          <Button variant="primary" onClick={() => router.push("/repair/create")}>
            <PlusIcon className="h-4 w-4" />{t("action.create_wo")}
          </Button>
        </>
      ]}
    />
      <div className="space-y-6">
      {error && (
        <div role="alert" className="rounded-[var(--cmms-radius)] border border-[var(--cmms-danger)]/30 bg-[var(--cmms-danger-light)] p-4 text-sm text-[var(--cmms-text-primary)]">
          <strong>Error:</strong> {error}
        </div>
      )}

      <div className="flex flex-col gap-6">
      {/* KPI — มินิบอร์ด Andon: กวาดตาเดียวรู้สถานะงาน */}
      <div style={layoutStyle("kpi")}>
      {/* minWidth 150: ให้ KPI 5 ใบเรียงครบแถวเดียวบนเดสก์ท็อป และ 2 คอลัมน์บนมือถือ
          (เดิม 200 ทำให้ใบที่ 5 ตกไปอยู่คนเดียวแถวสอง) */}
      <Grid columns={{ minWidth: 140, repeat: "fit" }} gap={4}>
        <Card padding={0} className="p-4">
          <div className="flex flex-col gap-2">
            <div className="flex items-center justify-between gap-2">
              <span className="text-sm text-muted-foreground">งานซ่อมทั้งหมด</span>
              <AndonLamp status="idle" size="sm" decorative />
            </div>
            <div className="cmms-kpi-value">
              {stats.total}
              <span className="cmms-kpi-unit">รายการ</span>
            </div>
          </div>
        </Card>
        <Card padding={0} className="p-4">
          <div className="flex flex-col gap-2">
            <div className="flex items-center justify-between gap-2">
              <span className="text-sm text-muted-foreground">รอดำเนินการ (Open)</span>
              <AndonLamp status="warn" size="sm" decorative />
            </div>
            <div className="cmms-kpi-value">
              {stats.open}
              <span className="cmms-kpi-unit">รายการ</span>
            </div>
          </div>
        </Card>
        <Card padding={0} className="p-4">
          <div className="flex flex-col gap-2">
            <div className="flex items-center justify-between gap-2">
              <span className="text-sm text-muted-foreground">กำลังซ่อม (In Progress)</span>
              <AndonLamp status="warn" size="sm" decorative />
            </div>
            <div className="cmms-kpi-value">
              {stats.inprog}
              <span className="cmms-kpi-unit">รายการ</span>
            </div>
          </div>
        </Card>
        {stats.overdue > 0 && (
          <Card padding={0} className="p-4">
            <button
              type="button"
              aria-pressed={statusFilter === "overdue"}
              onClick={() => setFilters({ statusFilter: statusFilter === "overdue" ? "" : "overdue" })}
              title={statusFilter === "overdue" ? "ยกเลิกกรองงานเกินกำหนด" : "กรองเฉพาะงานเกินกำหนด"}
              className={KPI_TOGGLE_CLASS}
            >
              <div className="flex flex-col gap-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-sm text-muted-foreground">เกินกำหนด</span>
                  <AndonLamp status="down" size="sm" decorative />
                </div>
                <div className="cmms-kpi-value">
                  {stats.overdue}
                  <span className="cmms-kpi-unit">รายการ</span>
                </div>
              </div>
            </button>
          </Card>
        )}
        <Card padding={0} className="p-4">
          <div className="flex flex-col gap-2">
            <div className="flex items-center justify-between gap-2">
              <span className="text-sm text-muted-foreground">เสร็จสิ้น (Completed)</span>
              <AndonLamp status="ok" size="sm" decorative />
            </div>
            <div className="cmms-kpi-value">
              {stats.done}
              <span className="cmms-kpi-unit">รายการ</span>
            </div>
          </div>
        </Card>
        <Card padding={0} className="p-4">
          <button
            type="button"
            aria-pressed={afterPhotoFilter === "missing"}
            onClick={() => setFilters({ afterPhotoFilter: afterPhotoFilter === "missing" ? "all" : "missing" })}
            title={
              afterPhotoFilter === "missing"
                ? "ยกเลิกกรองงานที่ยังไม่มีรูปหลังซ่อม"
                : "กรองเฉพาะงานที่ปิดแล้วแต่ยังไม่มีรูปหลังซ่อม"
            }
            className={KPI_TOGGLE_CLASS}
          >
            <div className="flex flex-col gap-2">
              <div className="flex items-center justify-between gap-2">
                <span className="text-sm text-muted-foreground">ไม่มีรูปหลังซ่อม</span>
                <AndonLamp status="warn" size="sm" decorative />
              </div>
              <div className="cmms-kpi-value">
                {stats.afterPhotoMissing}
                <span className="cmms-kpi-unit">รายการ</span>
              </div>
              <p className="text-sm text-muted-foreground">เฉพาะงานที่ปิดแล้ว</p>
            </div>
          </button>
        </Card>
        <Card padding={0} className="p-4">
          <button
            type="button"
            aria-pressed={outsourceFilter === "out"}
            onClick={() => setFilters({ outsourceFilter: outsourceFilter === "out" ? "all" : "out" })}
            title={outsourceFilter === "out" ? "ยกเลิกกรองงานภายนอก" : "กรองเฉพาะงานจ้างภายนอก"}
            className={KPI_TOGGLE_CLASS}
          >
            <div className="flex flex-col gap-2">
              <div className="flex items-center justify-between gap-2">
                <span className="text-sm text-muted-foreground">จ้างภายนอก (Outsource)</span>
                <AndonLamp status="warn" size="sm" decorative />
              </div>
              <div className="cmms-kpi-value">
                {stats.outsourceCount}
                <span className="cmms-kpi-unit">ใบ</span>
              </div>
              <p className="text-sm text-muted-foreground">
                ฿{stats.outsourceCost.toLocaleString("th-TH")}
              </p>
            </div>
          </button>
        </Card>
      </Grid>
      </div>

      <div style={layoutStyle("content")} className="space-y-6">
      {/* Filter Toolbar */}
      <Card padding={0}>
        <div className="flex flex-wrap items-center gap-3 p-5">
          <div className="flex items-center gap-2">
            <label className="flex cursor-pointer items-center gap-1.5 whitespace-nowrap text-[13px] text-[var(--cmms-text-secondary)]">
              <Checkbox
                aria-label={t("action.select_all_page")}
                checked={filtered.length > 0 && selected.size === filtered.length}
                onCheckedChange={toggleAll}
                className="cursor-pointer"
              />{t("action.select_all")}</label>
            {selected.size > 0 && (
              <Badge variant="primary">เลือก {selected.size} รายการ</Badge>
            )}
          </div>
          <Input
            label="ค้นหา"
            isLabelHidden
            placeholder="ค้นหาเลขงาน, เครื่องจักร…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            onBlur={commitSearch}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                commitSearch();
              }
            }}
            className="w-full sm:w-56"
          />
          <Select
            value={statusFilter || ALL_STATUS}
            onValueChange={(v) => setFilters({ statusFilter: v === ALL_STATUS ? "" : v })}
          >
            <SelectTrigger aria-label="สถานะ" className="w-full sm:w-44">
              <SelectValue placeholder={t("action.filter_all_status")} />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={ALL_STATUS}>{t("action.filter_all_status")}</SelectItem>
              <SelectItem value="open">งานใหม่ (Open)</SelectItem>
              <SelectItem value="in_progress">กำลังซ่อม</SelectItem>
              <SelectItem value="overdue">เกินกำหนด (ไฟแดง)</SelectItem>
              <SelectItem value="sla_risk">ใกล้ครบกำหนด SLA ({slaRiskHours} ชม.)</SelectItem>
              <SelectItem value="completed">เสร็จสิ้น</SelectItem>
            </SelectContent>
          </Select>
          <Select
            value={priorityFilter || ALL_PRIORITY}
            onValueChange={(v) => setFilters({ priorityFilter: v === ALL_PRIORITY ? "" : v })}
          >
            <SelectTrigger aria-label="ความสำคัญ" className="w-full sm:w-44">
              <SelectValue placeholder={t("action.filter_all_priority")} />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={ALL_PRIORITY}>{t("action.filter_all_priority")}</SelectItem>
              <SelectItem value="critical">วิกฤต (Critical)</SelectItem>
              <SelectItem value="high">ด่วน (High)</SelectItem>
              <SelectItem value="medium">ปกติ (Medium)</SelectItem>
              <SelectItem value="low">ต่ำ (Low)</SelectItem>
            </SelectContent>
          </Select>
          <Select
            value={evidenceFilter}
            onValueChange={(v) => setFilters({ evidenceFilter: v as RepairEvidence })}
          >
            <SelectTrigger aria-label="หลักฐาน" className="w-full sm:w-40">
              <SelectValue placeholder="หลักฐานทั้งหมด" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">หลักฐานทั้งหมด</SelectItem>
              <SelectItem value="has">มีหลักฐาน</SelectItem>
              <SelectItem value="none">ไม่มีหลักฐาน</SelectItem>
            </SelectContent>
          </Select>
          <Select
            value={afterPhotoFilter}
            onValueChange={(v) => setFilters({ afterPhotoFilter: v as RepairAfterPhoto })}
          >
            <SelectTrigger aria-label="รูปหลังซ่อม" className="w-full sm:w-52">
              <SelectValue placeholder="รูปหลังซ่อมทั้งหมด" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">รูปหลังซ่อมทั้งหมด</SelectItem>
              <SelectItem value="missing">ยังไม่มีรูปหลังซ่อม (งานปิดแล้ว)</SelectItem>
            </SelectContent>
          </Select>
          <div className="inline-flex items-center gap-1 rounded-[var(--cmms-radius)] border border-[var(--cmms-border)] bg-[var(--cmms-bg-wash)] p-1">
            {([
              { v: "all", label: "ทั้งหมด" },
              { v: "in", label: "งานใน" },
              { v: "out", label: "งานภายนอก" },
            ] as const).map((opt) => (
              <button
                key={opt.v}
                type="button"
                onClick={() => setFilters({ outsourceFilter: opt.v })}
                className={cn(
                  "min-h-10 rounded-[var(--cmms-radius-sm)] px-3 py-2 text-xs font-semibold transition-colors duration-[var(--cmms-transition-fast)]",
                  outsourceFilter === opt.v
                    ? "bg-[var(--cmms-bg-card)] text-[var(--cmms-primary-hover)] shadow-[var(--cmms-shadow-sm)]"
                    : "text-[var(--cmms-text-secondary)] hover:text-[var(--cmms-text-primary)]"
                )}
              >
                {opt.label}
              </button>
            ))}
          </div>

          {/* Saved views (v1: localStorage per entity, URL เป็น source of truth) */}
          <div className="flex w-full flex-wrap items-center gap-2 border-t border-[var(--cmms-border)] pt-3">
            <div className="flex items-center gap-2 text-sm font-medium text-[var(--cmms-text-secondary)]">
              <BookmarkSquareIcon className="h-4 w-4" aria-hidden="true" />
              <span>มุมมองที่บันทึก</span>
              {dirty && <Badge variant="warning">แก้ไขแล้ว</Badge>}
            </div>
            <Select
              value={activeViewId || "__none__"}
              onValueChange={(v) => {
                if (v === "__none__") return;
                const view = savedViews.find((sv) => sv.id === v);
                if (view) applyViewState(view);
              }}
            >
              <SelectTrigger aria-label="มุมมองที่บันทึก" className="w-full sm:w-56">
                <SelectValue placeholder="เลือกมุมมอง…" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="__none__">— เลือกมุมมอง —</SelectItem>
                {savedViews.map((sv) => (
                  <SelectItem key={sv.id} value={sv.id}>
                    {sv.name}{sv.isDefault ? " (ค่าเริ่มต้น)" : ""}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Button type="button" variant="secondary" size="sm" onClick={openSaveView} className="gap-1.5">
              <BookmarkIcon className="h-4 w-4" aria-hidden="true" />
              {activeViewId ? "บันทึกทับมุมมอง" : "บันทึกมุมมอง"}
            </Button>
            {activeViewId && (
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button type="button" variant="outline" size="sm">จัดการมุมมอง</Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="start">
                  <DropdownMenuItem onClick={() => handleSetDefaultView(activeViewId)}>ตั้งเป็นค่าเริ่มต้น</DropdownMenuItem>
                  <DropdownMenuItem onClick={() => { const v = clearDefaultSavedView(REPAIR_VIEW_ENTITY); setSavedViews(v); showToast("success", "ยกเลิกค่าเริ่มต้นแล้ว"); }}>ยกเลิกค่าเริ่มต้นทั้งหมด</DropdownMenuItem>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem className="text-red-600" onClick={() => handleDeleteView(activeViewId)}>ลบมุมมองนี้</DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            )}
            {dirty && (
              <Button type="button" variant="ghost" size="sm" onClick={handleResetFilters}>
                รีเซ็ตตัวกรอง
              </Button>
            )}
          </div>
        </div>
      </Card>

      <Dialog
        open={saveViewOpen}
        onClose={() => setSaveViewOpen(false)}
        title={activeViewId ? "บันทึกทับมุมมอง" : "บันทึกมุมมองใหม่"}
        description="บันทึกตัวกรองและคำค้นหาปัจจุบันของหน้างานซ่อม (เก็บในเครื่องนี้)"
        footer={
          <>
            <Button type="button" variant="secondary" onClick={() => setSaveViewOpen(false)}>ยกเลิก</Button>
            <Button type="button" onClick={handleSaveView}>บันทึก</Button>
          </>
        }
      >
        <div className="space-y-3">
          <Input
            label="ชื่อมุมมอง"
            placeholder="เช่น งานค้าง/เกินกำหนด, งานจ้างภายนอก"
            value={saveViewName}
            onChange={(e) => setSaveViewName(e.target.value)}
          />
          <label className="flex items-center gap-2 text-sm text-[var(--cmms-text-secondary)]">
            <Checkbox checked={saveAsDefault} onCheckedChange={(v) => setSaveAsDefault(!!v)} />
            ตั้งเป็นมุมมองเริ่มต้นของหน้านี้
          </label>
        </div>
      </Dialog>

      {/* Table */}
      <Card padding={0}>
        <div className="border-b p-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <div className="flex h-8 w-8 items-center justify-center rounded-lg cmms-icon-tile">
                <ClipboardDocumentListIcon className="h-4 w-4" />
              </div>
              <h2 className="text-base font-semibold">รายการงานซ่อม</h2>
              <span className="cmms-count-pill">{totalItems} รายการ</span>
            </div>
            {statusFilter && (
              <p className="text-sm text-muted-foreground">
                ตัวกรองสถานะ: {statusFilter === "open" ? "งานใหม่ (Open)" : statusFilter === "in_progress" ? "กำลังซ่อม" : statusFilter === "overdue" ? "เกินกำหนด" : statusFilter === "sla_risk" ? "ใกล้ครบกำหนด SLA" : "เสร็จสิ้น"}
              </p>
            )}
            {afterPhotoFilter === "missing" && (
              <p
                role="status"
                className="flex items-center gap-2 rounded-[var(--cmms-radius)] border border-[var(--cmms-info)]/30 bg-[var(--cmms-info-light)] px-3 py-1.5 text-sm text-[var(--cmms-text-primary)]"
              >
                <span aria-hidden="true" className="h-1.5 w-1.5 shrink-0 rounded-full bg-[var(--cmms-info)]" />
                กำลังแสดงเฉพาะงานที่ปิดแล้วซึ่งยังไม่มีรูปหลังซ่อม — งานที่ยังเปิดอยู่จะไม่แสดงในมุมมองนี้
              </p>
            )}
          </div>
        </div>
        <div className="p-5">
          <DataTable<WorkOrder>
            exportFileName="work-orders"
            key={tableKey}
            className="repair-table"
            columns={columns}
            data={filtered}
            loading={loading}
            skeletonRows={6}
            pageSize={10}
            caption="รายการงานซ่อม"
            emptyTitle="ไม่พบงานซ่อม"
            emptyDescription="ลองเปลี่ยนตัวกรองหรือสร้างใบสั่งงานใหม่"
          />
        </div>
      </Card>

      {/* Photo preview dialog — คลิก thumbnail ในตาราง */}
      <ProblemPhotoDialog
        preview={photoPreview}
        onClose={() => setPhotoPreview(null)}
      />

      </div>
      </div>

      {/* Hidden off-screen document nodes for batch PDF capture */}
      {selected.size > 0 && (
        <div style={{ position: "fixed", top: 0, left: -9999, width: 794, pointerEvents: "none" }} aria-hidden="true">
          {Array.from(selected).map((id) => {
            const row = rawMap[id];
            if (!row) return null;
            return (
              <div key={id} id={`batch-doc-${id}`} style={{ width: 794 }}>
                <WorkOrderClosureDocument wo={toDocData(row, partsForBatch[id] || [])} />
              </div>
            );
          })}
        </div>
      )}
          </div>
    </>
  );
}
