"use client";

import { useState, useMemo, useEffect } from "react";
import { usePageHero, t } from "@/lib/i18n";
import { useToast } from "@/components/ToastProvider";
import { useRouter } from "next/navigation";
import { type ColumnDef } from "@tanstack/react-table";
import { Search, UserPlus, RefreshCw, CheckCircle2 } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Alert } from "@/components/ui/alert";
import { PageHeader } from "@/components/layout";
import { DataTable, type UiTableFeatures } from "@/components/ui/table";
import { Dialog } from "@/components/ui/dialog";
import { ProblemPhotoThumb, ProblemPhotoDialog, type ProblemPhotoPreview } from "@/components/repair/ProblemPhoto";
import { getAssignCheck, type AssignCheckResponse } from "@/lib/planning";

interface AssignWO extends Record<string, unknown> {
  id: string;
  rawId: number;
  woNumber: string;
  asset: string;
  title: string;
  priority: string;
  status: string;
  assignee: string;
  assigneeId: number | null;
  teamIds: number[];
  assigneeAvatar?: string | null;
  requestDate: string;
  description: string;
  /** รูปปัญหา (มาก่อน) — จาก repair_attachments หรือ before_image_path (API เติมให้แล้ว) */
  photoUrl?: string | null;
  photoCount?: number;
  /** เวลาคาดเสร็จที่บันทึกไว้ (ใช้ prefilled ตอนเปลี่ยนช่าง) */
  estimatedCompletion?: string | null;
  /** เวลาเริ่มงานตามแผนที่บันทึกไว้ (planned window) */
  plannedStart?: string | null;
}

interface Technician {
  value: string;
  label: string;
  avatar?: string | null;
}

/** ทีมซ่อมของใบงาน ที่เปิดดูรายชื่อจาก avatar ในตาราง */
interface TeamPreviewState {
  woNumber: string;
  leader: { name: string; avatar?: string | null };
  members: { id: number; name: string; avatar?: string | null }[];
}

const priorityColors: Record<string, React.CSSProperties> = {
  critical: { background: "var(--cmms-danger-light)", color: "var(--cmms-danger-dark)" },
  Critical: { background: "var(--cmms-danger-light)", color: "var(--cmms-danger-dark)" },
  high: { background: "var(--cmms-warning-light)", color: "var(--cmms-warning-dark)" },
  High: { background: "var(--cmms-warning-light)", color: "var(--cmms-warning-dark)" },
  medium: { background: "var(--cmms-primary-light)", color: "var(--cmms-primary-hover)" },
  Medium: { background: "var(--cmms-primary-light)", color: "var(--cmms-primary-hover)" },
  low: { background: "var(--cmms-bg-muted)", color: "var(--cmms-text-secondary)" },
  Low: { background: "var(--cmms-bg-muted)", color: "var(--cmms-text-secondary)" },
};

const statusColors: Record<string, React.CSSProperties> = {
  open: { background: "var(--cmms-warning-light)", color: "var(--cmms-warning-dark)" },
  pending: { background: "var(--cmms-warning-light)", color: "var(--cmms-warning-dark)" },
  assigned: { background: "var(--cmms-primary-light)", color: "var(--cmms-primary-hover)" },
  accepted: { background: "var(--cmms-primary-light)", color: "var(--cmms-primary-hover)" },
  in_progress: { background: "var(--cmms-primary-light)", color: "var(--cmms-primary-hover)" },
  waiting_parts: { background: "var(--cmms-bg-muted)", color: "var(--cmms-text-secondary)" },
  pending_parts: { background: "var(--cmms-bg-muted)", color: "var(--cmms-text-secondary)" },
};

// สถานะที่ยังรอจ่ายงาน / ทำงานอยู่ (ยังไม่เสร็จ)
const OPEN_STATUSES = ["open", "pending", "assigned", "accepted", "in_progress", "waiting_parts", "pending_parts"];

// ค่าเริ่มต้น SLA (ชั่วโมง) — ใช้ก่อน API ตอบ แล้วถูกแทนด้วยค่าจริงจาก settings
const SLA_FALLBACK_HOURS: Record<string, number> = { critical: 4, high: 24, medium: 72, low: 168 };

/** Date → ค่าสำหรับ <input type="datetime-local"> (เวลา local ของเครื่อง) */
function toLocalInput(d: Date): string {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

/** ค่า datetime-local → รูปแบบ SQL DATETIME */
function toSqlDateTime(v: string): string | null {
  if (!v) return null;
  const s = v.length === 16 ? `${v}:00` : v;
  return s.replace("T", " ");
}

/** เวลาแบบ HH:mm จาก datetime ของ API (Y-m-d H:i:s) */
function hhmm(v?: string | null): string {
  if (!v) return "—";
  const s = String(v).replace("T", " ");
  return s.length >= 16 ? s.slice(11, 16) : s;
}

// Avatar เล็ก (รูปจริง / initial) — ui kit ยังไม่มี Avatar component
function TechAvatar({ name, src, size = 28 }: { name: string; src?: string | null; size?: number }) {
  const initial = (name || "?").trim().charAt(0).toUpperCase();
  if (src) {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img loading="lazy" decoding="async"
        src={src}
        alt=""
        width={size}
        height={size}
        className="shrink-0 rounded-full border border-[var(--cmms-border)] object-cover"
        style={{ width: size, height: size }}
      />
    );
  }
  return (
    <span
      aria-hidden="true"
      className="flex shrink-0 items-center justify-center rounded-full bg-[var(--cmms-primary-light)] text-xs font-bold text-[var(--cmms-primary-hover)]"
      style={{ width: size, height: size }}
    >
      {initial}
    </span>
  );
}

// แปลง path รูปโปรไฟล์จาก API (avatar = base64 data URL รูปจริง, avatar_path = ไฟล์ default บนดิสก์)
// ใช้ avatar (data URL) ก่อนเสมอ — avatar_path เป็นค่า default ร่วมกัน (user_male.jpg) ไม่ใช่รูปเฉพาะคน
function normalizeAvatar(avatar?: string | null, avatarPath?: string | null): string | null {
  const raw = avatar || avatarPath || "";
  if (!raw) return null;
  const cleaned = String(raw).replace(/\\/g, "/");
  return cleaned.startsWith("data:") || cleaned.startsWith("/") ? cleaned : "/" + cleaned;
}

export default function RepairAssignPage() {
  const hero = usePageHero("repair/assign");
  const router = useRouter();
  const [workOrders, setWorkOrders] = useState<AssignWO[]>([]);
  const [technicians, setTechnicians] = useState<Technician[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  /** พรีวิวรูปปัญหาแบบเต็มจอ (คลิกที่ thumbnail ในตาราง) */
  const [photoPreview, setPhotoPreview] = useState<ProblemPhotoPreview | null>(null);
  /** รายชื่อทีมซ่อมร่วม — เปิดเมื่อคลิก avatar ในคอลัมน์สถานะ/ผู้รับผิดชอบ */
  const [teamPreview, setTeamPreview] = useState<TeamPreviewState | null>(null);

  // Dialog state
  const [assignOpen, setAssignOpen] = useState(false);
  const [selectedWo, setSelectedWo] = useState<AssignWO | null>(null);
  const [selectedTech, setSelectedTech] = useState("");
  const [selectedTeam, setSelectedTeam] = useState<number[]>([]);
  // เวลาคาดเสร็จ (SLA) — บังคับกรอกตอนจ่ายงาน เพื่อให้ KPI overdue มีความหมาย
  const [dueAt, setDueAt] = useState("");
  const [startAt, setStartAt] = useState("");
  const [slaHours, setSlaHours] = useState<Record<string, number>>(SLA_FALLBACK_HOURS);
  // มอบหมายอย่างเดียว (ไม่เริ่มงาน) → actual_start_at จะประทับตอนช่างกดเริ่มงานจริง
  // ทำให้ "เวลาซ่อมจริง" (repair_time_minutes) ไม่นับเวลารอช่าง
  const [startNow, setStartNow] = useState(false);
  // บทบาทที่ backend อนุญาตให้ตั้งสถานะ "assigned" ได้ (canSupervisor = 1,2,6,7)
  const [canAssignOnly, setCanAssignOnly] = useState(false);
  const [saving, setSaving] = useState(false);
  const { showToast } = useToast();

  // พรีวิวจากเอนจินวางแผน (planning.php?action=assign_check) — เตือนงานชนเวลา/กำลังคน ไม่บล็อกการจ่ายงาน
  const [assignCheck, setAssignCheck] = useState<AssignCheckResponse | null>(null);
  const [assignCheckLoading, setAssignCheckLoading] = useState(false);
  const [assignCheckError, setAssignCheckError] = useState<string | null>(null);

  const teamKey = selectedTeam.join(",");
  useEffect(() => {
    if (!assignOpen || !selectedWo || !selectedTech || !dueAt) {
      setAssignCheck(null);
      setAssignCheckError(null);
      setAssignCheckLoading(false);
      return;
    }
    const dueAtSql = toSqlDateTime(dueAt);
    if (!dueAtSql) {
      setAssignCheck(null);
      return;
    }
    const startAtSql = startAt ? toSqlDateTime(startAt) : null;
    let alive = true;
    setAssignCheckLoading(true);
    setAssignCheckError(null);
    // debounce 400ms — กันเรียก API ถี่ตอนผู้ใช้แก้เวลา/เลือกทีม
    const timer = setTimeout(() => {
      getAssignCheck({
        technician_id: Number(selectedTech),
        due_at: dueAtSql,
        start_at: startAtSql ?? undefined,
        work_order_id: selectedWo.rawId,
        team_ids: selectedTeam,
      })
        .then((res) => { if (alive) setAssignCheck(res); })
        .catch((e: unknown) => {
          if (!alive) return;
          setAssignCheck(null);
          // 401/403 = ไม่มีสิทธิ์วางแผน → ไม่ต้องรบกวน (ปุ่มจ่ายงานปกติยังใช้ได้)
          const status = Number((e as { status?: number })?.status ?? 0);
          setAssignCheckError(
            status === 401 || status === 403
              ? null
              : "ตรวจงานชนเวลาไม่สำเร็จ — ยังจ่ายงานได้ แต่ควรตรวจตารางช่างเอง"
          );
        })
        .finally(() => { if (alive) setAssignCheckLoading(false); });
    }, 400);
    return () => { alive = false; clearTimeout(timer); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [assignOpen, selectedWo, selectedTech, teamKey, dueAt, startAt]);

  useEffect(() => {
    let alive = true;
    fetch("/api/v1/menu_permissions.php?user=1")
      .then((r) => (r.ok ? r.json() : null))
      .then((j) => {
        if (!alive || !j?.user) return;
        setCanAssignOnly([1, 2, 6, 7].includes(Number(j.user.role_id || 0)));
      })
      .catch(() => { /* ไม่ทราบบทบาท → ใช้พฤติกรรมเดิม (เริ่มงานทันที) */ });
    return () => { alive = false; };
  }, []);

  const fetchData = async () => {
    setLoading(true);
    setError(null);
    try {
      const [woRes, userRes, refRes] = await Promise.all([
        fetch("/api/v1/repair.php"),
        fetch("/api/v1/users.php"),
        fetch("/api/v1/repair.php?reference=codes"),
      ]);
      const woJson = await woRes.json();
      const userJson = await userRes.json();
      const refJson = await refRes.json().catch(() => null);
      if (refJson?.sla?.hours) {
        const hours: Record<string, number> = { ...SLA_FALLBACK_HOURS };
        Object.entries(refJson.sla.hours as Record<string, unknown>).forEach(([k, v]) => {
          const n = Number(v);
          if (n > 0) hours[k] = n;
        });
        setSlaHours(hours);
      }
      if (Array.isArray(woJson)) {
        const fetched = woJson
          .filter((row: any) => !row.status || OPEN_STATUSES.includes(row.status))
          .map((row: any) => ({
            rawId: row.id,
            id: `wo-${row.id}`,
            woNumber: row.work_order_no || `WO-${row.id}`,
            asset: row.asset_name || "ไม่ระบุ",
            title: row.title || "",
            priority: row.priority || "medium",
            status: row.status || "open",
            assignee: row.assigned_name || "ยังไม่มอบหมาย",
            assigneeId: row.assigned_to || null,
            teamIds: Array.isArray(row.team_ids) ? row.team_ids.map((t: any) => Number(t)) : [],
            requestDate: row.created_at ? row.created_at.split(" ")[0] : "-",
            description: row.description || row.failure_report || row.symptoms || "",
            photoUrl: row.photo_url || null,
            photoCount: Number(row.photo_count || 0),
            estimatedCompletion: row.estimated_completion_date || null,
            plannedStart: row.planned_start_at || null,
          }));
        setWorkOrders(fetched);
      }
      if (Array.isArray(userJson)) {
        const techs: Technician[] = userJson
          .filter((u: any) => u.is_active !== 0)
          .map((u: any) => ({
            value: String(u.id),
            label: `${u.full_name}${u.role ? ` (${u.role})` : ""}`,
            avatar: normalizeAvatar(u.avatar, u.avatar_path),
          }));
        setTechnicians(techs);
        // ผูก avatar กับใบงานที่มอบหมายแล้ว (สำหรับคอลัมน์ผู้รับผิดชอบ)
        const avatarByUser = new Map(techs.map((t) => [t.value, t.avatar]));
        setWorkOrders((prev) =>
          prev.map((wo) =>
            wo.assigneeId ? { ...wo, assigneeAvatar: avatarByUser.get(String(wo.assigneeId)) || null } : wo
          )
        );
      }
    } catch (e) {
      console.error("Failed to fetch assign data", e);
      setError("ไม่สามารถโหลดรายการงานซ่อมได้ กรุณาลองใหม่อีกครั้ง");
    }
    setLoading(false);
  };

  useEffect(() => {
    fetchData();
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
      return matchSearch && matchStatus;
    });
  }, [search, statusFilter, workOrders]);

  const stats = useMemo(() => {
    const unassigned = workOrders.filter((w) => !w.assigneeId).length;
    const assigned = workOrders.filter((w) => w.assigneeId && w.status !== "in_progress").length;
    const inprog = workOrders.filter((w) => w.status === "in_progress").length;
    return { total: workOrders.length, unassigned, assigned, inprog };
  }, [workOrders]);

  /** ช่างที่ถูกเลือกเป็นหัวหน้าชุด — ใช้โชว์รูปในช่องเลือก */
  const selectedTechInfo = technicians.find((tech) => tech.value === selectedTech) || null;

  const handleAssignClick = (wo: AssignWO) => {
    setSelectedWo(wo);
    setSelectedTech(wo.assigneeId ? String(wo.assigneeId) : "");
    setSelectedTeam((wo.teamIds || []).filter((id) => id !== wo.assigneeId));
    setStartNow(!canAssignOnly || wo.status === "in_progress");
    setStartAt(wo.plannedStart ? wo.plannedStart.replace(" ", "T").slice(0, 16) : "");
    if (wo.estimatedCompletion) {
      // API ส่งมาเป็น "YYYY-MM-DD HH:MM:SS" — แปลงเป็นค่า datetime-local
      setDueAt(wo.estimatedCompletion.replace(" ", "T").slice(0, 16));
    } else {
      const hours = slaHours[String(wo.priority || "medium").toLowerCase()] ?? slaHours.medium ?? 72;
      setDueAt(toLocalInput(new Date(Date.now() + hours * 3600 * 1000)));
    }
    setAssignOpen(true);
  };

  const submitAssign = async () => {
    if (!selectedWo || !selectedTech) return;
    if (!dueAt) {
      showToast("error", "กรุณาระบุเวลาคาดเสร็จ (SLA) ก่อนจ่ายงาน");
      return;
    }
    const dueAtSql = toSqlDateTime(dueAt);
    if (!dueAtSql || new Date(dueAt).getTime() <= Date.now()) {
      showToast("error", "เวลาคาดเสร็จต้องเป็นเวลาในอนาคต");
      return;
    }
    const startAtSql = startAt ? toSqlDateTime(startAt) : null;
    if (startAt && !startAtSql) {
      showToast("error", "รูปแบบเวลาเริ่มงานไม่ถูกต้อง");
      return;
    }
    if (startAtSql && startAtSql >= dueAtSql) {
      showToast("error", "เวลาเริ่มงานตามแผนต้องมาก่อนเวลาคาดเสร็จ");
      return;
    }
    setSaving(true);
    setError(null);
    try {
      const res = await fetch(`/api/v1/repair.php?id=${selectedWo.rawId}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          // กันส่งซ้ำ (ดับเบิลคลิก/เน็ตหลุดแล้ว retry) — API ใช้ client_action_id กันการจ่ายงานซ้ำ (src/helpers/idempotency.php)
          client_action_id: `assign-${selectedWo.rawId}-${Date.now()}`,
          assigned_to: Number(selectedTech),
          team_ids: [Number(selectedTech), ...selectedTeam],
          estimated_completion_date: dueAtSql,
          sla_due_at: dueAtSql,
          // รอบเวลาตามแผน (planned window) — ใช้ตรวจงานชนและให้ Planning Center เห็นกรอบเวลาจริง
          ...(startAtSql ? { planned_start_at: startAtSql, planned_end_at: dueAtSql } : {}),
          status: startNow || !canAssignOnly ? "in_progress" : "assigned",
          ...(startNow || !canAssignOnly
            ? {
                acknowledged_at: new Date().toISOString().slice(0, 19).replace("T", " "),
                actual_start_at: new Date().toISOString().slice(0, 19).replace("T", " "),
              }
            : {}),
        }),
      });
      const json = await res.json().catch(() => ({}));
      if (json.success) {
        setAssignOpen(false);
        showToast("success", `จ่ายงาน ${selectedWo.woNumber} เรียบร้อยแล้ว`);
        fetchData();
      } else {
        const q = Array.isArray(json.qualification_errors) ? ` (${json.qualification_errors.join("; ")})` : "";
        const msg = (json.error || "ไม่สามารถบันทึกการจ่ายงานได้") + q;
        setError(msg);
        showToast("error", msg);
      }
    } catch (e) {
      console.error(e);
      const msg = "เกิดข้อผิดพลาดในการบันทึก กรุณาลองใหม่";
      setError(msg);
      showToast("error", msg);
    }
    setSaving(false);
  };

  /** สมาชิกทีมซ่อมร่วม (ไม่รวมหัวหน้าชุด) พร้อมรูป — เรียงตาม team_ids ของใบงาน */
  const teamMembersOf = (wo: AssignWO) =>
    (wo.teamIds || [])
      .filter((id) => id !== wo.assigneeId)
      .map((id) => {
        const tech = technicians.find((t) => t.value === String(id));
        return {
          id,
          name: tech ? tech.label.split(" (")[0] : `ช่าง #${id}`,
          avatar: tech?.avatar ?? null,
        };
      });

  const columns: ColumnDef<UiTableFeatures, AssignWO>[] = [
    {
      accessorKey: "woNumber",
      header: t("tbl.work_order_no"),
      cell: ({ row }: { row: { original: AssignWO } }) => (
        <span className="font-bold text-[var(--cmms-primary)]">{row.original.woNumber}</span>
      ),
    },
    {
      id: "photo",
      header: t("tbl.problem_photo"),
      enableSorting: false,
      // ไม่ใส่ URL รูปใน CSV (คอลัมน์ไว้ดูบนจอเท่านั้น)
      meta: { exportable: false },
      cell: ({ row }: { row: { original: AssignWO } }) => {
        const item = row.original;
        return (
          <ProblemPhotoThumb
            url={item.photoUrl}
            label={item.woNumber}
            count={item.photoCount ?? 0}
            onOpen={() =>
              setPhotoPreview({
                url: String(item.photoUrl),
                label: item.woNumber,
                count: item.photoCount ?? 1,
              })
            }
          />
        );
      },
    },
    {
      accessorKey: "priority",
      header: t("tbl.priority"),
      cell: ({ row }: { row: { original: AssignWO } }) => (
        <span className="cmms-andon-chip" style={priorityColors[row.original.priority] || { background: "var(--cmms-bg-muted)", color: "var(--cmms-text-secondary)" }}>
          {row.original.priority}
        </span>
      ),
    },
    {
      accessorKey: "asset",
      header: t("tbl.asset"),
      cell: ({ row }: { row: { original: AssignWO } }) => (
        <div className="flex flex-col gap-0">
          <span className="font-semibold">{row.original.asset}</span>
          {row.original.title && (
            <span className="text-sm text-[var(--cmms-text-secondary)]">{row.original.title}</span>
          )}
        </div>
      ),
    },
    { accessorKey: "requestDate", header: t("tbl.request_date") },
    {
      id: "status_assignee",
      header: t("tbl.status_assignee"),
      cell: ({ row }: { row: { original: AssignWO } }) => {
        const item = row.original;
        if (!item.assigneeId) {
          return <span className="cmms-andon-chip" style={{ background: "var(--cmms-bg-muted)", color: "var(--cmms-text-secondary)" }}>รอมอบหมายงาน</span>;
        }
        const members = teamMembersOf(item);
        const openTeam = () =>
          setTeamPreview({
            woNumber: item.woNumber,
            leader: { name: item.assignee, avatar: item.assigneeAvatar },
            members,
          });
        return (
          <div className="flex flex-wrap items-center gap-2">
            <span className="cmms-andon-chip" style={statusColors[item.status] || { background: "var(--cmms-bg-muted)", color: "var(--cmms-text-secondary)" }}>
              {item.status === "in_progress"
                ? "กำลังซ่อม"
                : item.status === "accepted"
                ? "ช่างรับงานแล้ว"
                : "มอบหมายแล้ว"}
            </span>
            <TechAvatar name={item.assignee} src={item.assigneeAvatar} />
            <span className="text-sm">{item.assignee}</span>
            {members.length > 0 && (
              /* ทีมซ่อมร่วม — รูปช่างต่อจากหัวหน้าชุด คลิกเพื่อดูรายชื่อ */
              <div className="flex items-center gap-1" role="group" aria-label={`ทีมซ่อมร่วม ${members.length} คน`}>
                <div className="flex -space-x-2">
                  {members.slice(0, 3).map((m) => (
                    <button
                      key={m.id}
                      type="button"
                      onClick={openTeam}
                      title={m.name}
                      aria-label={`ดูรายชื่อทีมซ่อมร่วม (${m.name})`}
                      className="relative rounded-full ring-2 ring-[var(--cmms-bg-card)] transition-transform hover:z-10 hover:scale-110 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--cmms-border-focus)]"
                    >
                      <TechAvatar name={m.name} src={m.avatar} size={24} />
                    </button>
                  ))}
                </div>
                {members.length > 3 && (
                  <button
                    type="button"
                    onClick={openTeam}
                    aria-label={`ดูรายชื่อทีมซ่อมร่วมทั้งหมด ${members.length} คน`}
                    title={`และอีก ${members.length - 3} คน`}
                    className="cmms-andon-chip"
                    style={{ background: "var(--cmms-primary-light)", color: "var(--cmms-primary)", fontSize: "0.75rem", padding: "2px 8px" }}
                  >
                    +{members.length - 3}
                  </button>
                )}
              </div>
            )}
          </div>
        );
      },
    },
    {
      id: "actions",
      header: t("tbl.actions"),
      enableSorting: false,
      cell: ({ row }: { row: { original: AssignWO } }) => {
        const item = row.original;
        return item.assigneeId ? (
          <Button size="sm" variant="secondary" onClick={() => handleAssignClick(item)} className="gap-1.5" aria-label={`เปลี่ยนช่าง ${item.woNumber}`}>
            <RefreshCw size={14} strokeWidth={2} aria-hidden="true" />
            เปลี่ยนช่าง
          </Button>
        ) : (
          <Button size="sm" onClick={() => handleAssignClick(item)} className="gap-1.5" aria-label={`จ่ายงาน ${item.woNumber}`}>
            <UserPlus size={14} strokeWidth={2} aria-hidden="true" />
            จ่ายงาน
          </Button>
        );
      },
    },
  ];

  return (
    <div className="space-y-6">
      {error && (
        <Alert variant="danger" title="Error" description={error} />
      )}

      {/* Header */}
      <PageHeader
        eyebrow={<p className="cmms-eyebrow">{hero.eyebrow}</p>}
        title={hero.title}
        description={hero.desc}
        actions={[
          <Button key="refresh" variant="secondary" onClick={fetchData} className="gap-2">
            <RefreshCw size={16} strokeWidth={1.75} aria-hidden="true" />
            {t("action.refresh")}
          </Button>,
        ]}
      />

      {/* Stat badges */}
      <div className="flex flex-wrap items-center gap-2">
        <span className="cmms-andon-chip" style={{ background: "var(--cmms-bg-muted)", color: "var(--cmms-text-secondary)" }}>
          งานที่ยังไม่เสร็จ: {stats.total}
        </span>
        <span className="cmms-status warn"><span className="cmms-status-dot" />รอมอบหมาย: {stats.unassigned}</span>
        <span className="cmms-andon-chip" style={{ background: "var(--cmms-primary-light)", color: "var(--cmms-primary-hover)" }}>
          มอบหมายแล้ว: {stats.assigned}
        </span>
        <span className="cmms-andon-chip" style={{ background: "var(--cmms-primary-light)", color: "var(--cmms-primary-hover)" }}>
          กำลังซ่อม: {stats.inprog}
        </span>
      </div>

      {/* Filter Toolbar */}
      <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center">
        <div className="relative min-w-0 flex-1 sm:max-w-xs">
          <Search
            size={16}
            strokeWidth={1.75}
            aria-hidden="true"
            className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[var(--cmms-text-muted)]"
          />
          <Input
            aria-label="ค้นหาเลขงานหรือเครื่องจักร"
            placeholder="ค้นหาเลขงาน, เครื่องจักร…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="pl-9"
          />
        </div>
        <Select
          value={statusFilter || "__all__"}
          onValueChange={(v) => setStatusFilter(v === "__all__" ? "" : v)}
        >
          <SelectTrigger aria-label="กรองตามสถานะ" className="sm:w-64">
            <SelectValue placeholder={t("action.filter_all_status")} />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="__all__">{t("action.filter_all_status")}</SelectItem>
            <SelectItem value="open">รอมอบหมาย / รอดำเนินการ</SelectItem>
            <SelectItem value="in_progress">กำลังซ่อม</SelectItem>
            <SelectItem value="waiting_parts">รออะไหล่</SelectItem>
          </SelectContent>
        </Select>
      </div>

      {/* Table */}
      <DataTable
        exportFileName="repair-assign"
        columns={columns}
        data={filtered}
        loading={loading}
        pageSize={10}
        getRowId={(row) => row.id}
        emptyTitle="ไม่มีงานที่ต้องจ่าย"
        emptyDescription="งานซ่อมทั้งหมดมอบหมายครบแล้ว หรือลองเปลี่ยนตัวกรอง"
      />

      {/* Assign Dialog */}
      <Dialog
        open={assignOpen}
        onClose={() => setAssignOpen(false)}
        title={selectedWo?.assigneeId ? "เปลี่ยนผู้รับผิดชอบงานซ่อม" : "มอบหมายงานซ่อม"}
        footer={
          <>
            <Button variant="outline" onClick={() => setAssignOpen(false)}>
              ยกเลิก
            </Button>
            <Button disabled={!selectedTech || saving} onClick={submitAssign} className="gap-2">
              <CheckCircle2 size={16} strokeWidth={2} aria-hidden="true" />
              {saving ? "กำลังบันทึก…" : "ยืนยันการจ่ายงาน"}
            </Button>
          </>
        }
      >
        <div className="space-y-4">
          <div className="space-y-1 text-sm">
            <p className="text-[var(--cmms-text-secondary)]">ใบงาน:</p>
            <p className="font-bold">{selectedWo?.woNumber}</p>
            <p className="text-[var(--cmms-text-secondary)]">เครื่องจักร:</p>
            <p className="font-semibold">{selectedWo?.asset}</p>
            {selectedWo?.description && (
              <>
                <p className="text-[var(--cmms-text-secondary)]">รายละเอียด:</p>
                <p>{selectedWo.description}</p>
              </>
            )}
          </div>

          <div className="space-y-1.5">
            <label htmlFor="assign-tech" className="block text-sm font-bold">
              หัวหน้าชุด (ผู้รับผิดชอบหลัก) <span aria-hidden="true">*</span>
            </label>
            <Select
              value={selectedTech || "__none__"}
              onValueChange={(v) => setSelectedTech(v === "__none__" ? "" : v)}
            >
              {/* รูปช่างแสดงทั้งในช่องที่เลือกแล้ว (div ครอบ เพื่อไม่ให้ line-clamp ของ trigger บีบ flex) และในรายการเลือก */}
              <SelectTrigger id="assign-tech" aria-required="true">
                <div className="flex min-w-0 items-center gap-2">
                  {selectedTechInfo && (
                    <TechAvatar
                      name={selectedTechInfo.label.split(" (")[0]}
                      src={selectedTechInfo.avatar}
                      size={22}
                    />
                  )}
                  <SelectValue placeholder="เลือกหัวหน้าชุด…" />
                </div>
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="__none__">เลือกหัวหน้าชุด…</SelectItem>
                {technicians.map((tech) => (
                  <SelectItem key={tech.value} value={tech.value} textValue={tech.label}>
                    <span className="flex items-center gap-2">
                      <TechAvatar name={tech.label.split(" (")[0]} src={tech.avatar} size={22} />
                      <span>{tech.label}</span>
                    </span>
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-1.5">
            <p className="text-sm font-bold">ทีมซ่อมร่วม (เลือกเพิ่มได้หลายคน)</p>
            <p className="text-sm text-[var(--cmms-text-secondary)]">
              ช่างในทีมจะเห็นงานนี้ใน &ldquo;งานของฉัน&rdquo; และรับ LINE แจ้งเตือนด้วย
            </p>
            <div
              className="grid max-h-[200px] gap-1.5 overflow-y-auto rounded-[10px] border border-[var(--cmms-border)] p-2"
              style={{ gridTemplateColumns: "repeat(auto-fill, minmax(180px, 1fr))" }}
            >
              {technicians
                .filter((tech) => tech.value !== selectedTech)
                .map((tech) => {
                  const tid = Number(tech.value);
                  const checked = selectedTeam.includes(tid);
                  return (
                    <label
                      key={tech.value}
                      className="flex cursor-pointer items-center gap-2 rounded-lg px-2 py-1.5"
                      style={{ background: checked ? "var(--cmms-primary-wash)" : "transparent" }}
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() =>
                          setSelectedTeam((prev) =>
                            checked ? prev.filter((x) => x !== tid) : [...prev, tid]
                          )
                        }
                      />
                      <TechAvatar name={tech.label.split(" (")[0]} src={tech.avatar} size={24} />
                      <span className={`text-sm ${checked ? "font-semibold" : ""}`}>
                        {tech.label.split(" (")[0]}
                      </span>
                    </label>
                  );
                })}
            </div>
          </div>

          <div className="space-y-1.5 rounded-[10px] border border-[var(--cmms-border)] p-3">
            <label htmlFor="assign-start-at" className="block text-sm font-bold">
              เวลาเริ่มงานตามแผน{" "}
              <span className="font-normal text-[var(--cmms-text-secondary)]">(ไม่บังคับ)</span>
            </label>
            <input
              id="assign-start-at"
              type="datetime-local"
              value={startAt}
              onChange={(e) => setStartAt(e.target.value)}
              className="w-full rounded-lg border border-[var(--cmms-border)] bg-[var(--cmms-surface)] px-3 py-2 text-sm"
            />
            <p className="text-sm text-[var(--cmms-text-secondary)]">
              ใช้เป็นรอบเวลาของใบงาน (planned) และให้ระบบตรวจงานชนตรงช่วงจริง — ถ้าเว้นว่าง ระบบจะประมาณจาก
              ระยะเวลางานก่อนถึงเวลาคาดเสร็จ
            </p>
          </div>

          <div className="space-y-1.5 rounded-[10px] border border-[var(--cmms-border)] p-3">
            <label htmlFor="assign-due-at" className="block text-sm font-bold">
              เวลาคาดเสร็จ (SLA) <span aria-hidden="true" style={{ color: "var(--cmms-danger)" }}>*</span>
            </label>
            <input aria-required="true"
              id="assign-due-at"
              type="datetime-local"
              value={dueAt}
              onChange={(e) => setDueAt(e.target.value)}
              required
              className="w-full rounded-lg border border-[var(--cmms-border)] bg-[var(--cmms-surface)] px-3 py-2 text-sm"
            />
            <p className="text-sm text-[var(--cmms-text-secondary)]">
              ระบบตั้งต้นจาก SLA ของงานระดับ <b>{selectedWo?.priority || "medium"}</b>{" "}
              ({(slaHours[String(selectedWo?.priority || "medium").toLowerCase()] ?? slaHours.medium ?? 72)} ชม.) —
              ใบงานจะถูกนับ &quot;เกินกำหนด&quot; เมื่อเลยเวลานี้
            </p>
          </div>

          {/* ตรวจตารางก่อนจ่ายงาน (เอนจิน planning) — เตือนเท่านั้น ไม่บล็อกการจ่ายงาน */}
          {selectedTech && dueAt && (
            <div className="space-y-1.5 rounded-[10px] border border-[var(--cmms-border)] p-3">
              <p className="text-sm font-bold">ตรวจตารางก่อนจ่ายงาน</p>
              {assignCheckLoading && (
                <p className="text-sm text-[var(--cmms-text-secondary)]">กำลังตรวจงานชนเวลาและกำลังคน…</p>
              )}
              {!assignCheckLoading && assignCheckError && (
                <p className="text-sm" style={{ color: "var(--cmms-warning-dark)" }}>{assignCheckError}</p>
              )}
              {!assignCheckLoading && assignCheck && (
                <div className="space-y-1.5 text-sm">
                  {assignCheck.conflicts.length > 0 ? (
                    <Alert variant="warning">
                      <div className="space-y-1">
                        <p className="font-semibold">
                          พบงานชนกัน {assignCheck.conflicts.length} รายการ ในช่วง{" "}
                          {hhmm(assignCheck.window.start)}–{hhmm(assignCheck.window.end)} น.
                        </p>
                        <ul className="list-disc pl-4 text-sm">
                          {assignCheck.conflicts.slice(0, 3).map((c, i) => (
                            <li key={`${c.wo.id}-${i}`}>
                              {c.wo.work_order_no} — {c.wo.title}
                              {c.type === "pm" ? " (รอบ PM บนเครื่องเดียวกัน)" : c.type === "asset" ? " (เครื่องจักรเดียวกัน)" : ""}
                            </li>
                          ))}
                        </ul>
                        {assignCheck.conflicts.length > 3 && (
                          <p>และอีก {assignCheck.conflicts.length - 3} รายการ — ดูได้ที่หน้าวางแผน</p>
                        )}
                      </div>
                    </Alert>
                  ) : (
                    <p className="text-[var(--cmms-text-secondary)]">
                      ไม่มีงานที่ชนกับช่วง {hhmm(assignCheck.window.start)}–{hhmm(assignCheck.window.end)} น.
                      {assignCheck.window.source === "estimated"
                        ? ` (ประมาณ ${assignCheck.window.duration_minutes} นาทีก่อนถึงกำหนด — ระบุเวลาเริ่มงานเพื่อตรวจตรงช่วงจริง)`
                        : ""}
                    </p>
                  )}

                  {assignCheck.capacity && (
                    <p
                      style={{
                        color: assignCheck.capacity.overloaded
                          ? "var(--cmms-danger-dark)"
                          : "var(--cmms-text-secondary)",
                      }}
                    >
                      ภาระงานวันที่ {assignCheck.date}: ใช้ {assignCheck.capacity.utilization}% ของ{" "}
                      {Math.round(assignCheck.capacity.total_minutes / 60)} ชม. ({assignCheck.capacity.active_jobs} งาน)
                      {assignCheck.capacity.overloaded ? " — เต็ม/เกินกำลังแล้ว ควรเลื่อนงานหรือแบ่งให้ช่างอื่น" : ""}
                    </p>
                  )}

                  {assignCheck.existing_jobs.length > 0 && (
                    <p className="text-[var(--cmms-text-secondary)]">
                      ช่างคนนี้มีงานค้างครบกำหนดไม่เกินเวลานี้ {assignCheck.existing_jobs.length}
                      {assignCheck.existing_jobs.length >= 8 ? "+" : ""} งาน
                      {assignCheck.existing_jobs.some((j) => j.overlaps_window) ? " (มีงานที่ชนช่วงเวลาด้วย)" : ""}:{" "}
                      {assignCheck.existing_jobs.slice(0, 3).map((j) => j.work_order_no).join(", ")}
                    </p>
                  )}
                </div>
              )}
            </div>
          )}

          {canAssignOnly && (
          <div className="rounded-[10px] border border-[var(--cmms-border)] p-3">
            <label className="flex cursor-pointer items-start gap-2">
              <input
                type="checkbox"
                checked={startNow}
                onChange={(e) => setStartNow(e.target.checked)}
                className="mt-0.5"
              />
              <span className="space-y-0.5">
                <span className="block text-sm font-bold">เริ่มงานทันที (ช่างลงมือซ่อมตอนนี้)</span>
                <span className="block text-sm text-[var(--cmms-text-secondary)]">
                  ถ้าไม่ติ๊ก ระบบจะบันทึกเป็น &ldquo;มอบหมายแล้ว&rdquo; และเริ่มนับเวลาซ่อมจริงเมื่อช่างกดรับงาน/เริ่มงาน
                  ใน &ldquo;งานของฉัน&rdquo; — ทำให้ MTTR ไม่ปนเวลารอช่าง
                </span>
              </span>
            </label>
          </div>
          )}
        </div>
      </Dialog>

      {/* Photo preview — คลิก thumbnail ในตาราง */}
      <ProblemPhotoDialog preview={photoPreview} onClose={() => setPhotoPreview(null)} />

      {/* รายชื่อทีมซ่อมของใบงาน — คลิก avatar ของทีมซ่อมร่วมในตาราง */}
      <Dialog
        open={!!teamPreview}
        onClose={() => setTeamPreview(null)}
        title={teamPreview ? `ทีมซ่อม ${teamPreview.woNumber}` : "ทีมซ่อม"}
        footer={
          <Button variant="outline" onClick={() => setTeamPreview(null)}>
            ปิด
          </Button>
        }
      >
        {teamPreview && (
          <ul className="space-y-2">
            <li className="flex items-center gap-2">
              <TechAvatar name={teamPreview.leader.name} src={teamPreview.leader.avatar} size={28} />
              <span className="min-w-0 truncate text-sm font-semibold">{teamPreview.leader.name}</span>
              <span className="ml-auto shrink-0 text-xs text-[var(--cmms-text-secondary)]">หัวหน้าชุด</span>
            </li>
            {teamPreview.members.map((m) => (
              <li key={m.id} className="flex items-center gap-2">
                <TechAvatar name={m.name} src={m.avatar} size={28} />
                <span className="min-w-0 truncate text-sm">{m.name}</span>
                <span className="ml-auto shrink-0 text-xs text-[var(--cmms-text-secondary)]">ทีมซ่อมร่วม</span>
              </li>
            ))}
          </ul>
        )}
      </Dialog>
    </div>
  );
}
