"use client";

import { Suspense, useState, useEffect, useRef, type MouseEvent, type TouchEvent } from "react";
import { usePageHero } from "@/lib/i18n";
import { useRouter, useSearchParams } from "next/navigation";
import {
  Wrench,
  FileText,
  Clock,
  Camera,
  X,
  Save,
  Check,
} from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { Spinner } from "@/components/ui/spinner";
import { Alert } from "@/components/ui/alert";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { PageHeader } from "@/components/layout";
import SuccessDialog from "@/components/SuccessDialog";
import SagePartAddModal from "@/components/spare/SagePartAddModal";
import { EmployeeAvatar } from "@/components/ui/employee-avatar";
import { assetUrl } from "@/lib/utils";
import { useInlineValidation } from "@/lib/use-inline-validation";

function splitPaths(value: string | null | undefined): string[] {
  return (value ?? "").split("|").map((path) => path.trim()).filter(Boolean);
}

function isVideoPath(path: string): boolean {
  return /^data:video\//i.test(path) || /\.(mp4|m4v|mov|ogv|webm)(?:[?#].*)?$/i.test(path);
}

/* ============================================================
   หน้าแก้ไขงานซ่อม F-EN-03 — ช่างเป็นคนกรอกข้อมูล
   ส่วนที่ช่างกรอก:
   - Root Cause (สาเหตุของปัญหา)
   - Maintenance Description (รายละเอียดการซ่อม)
   - Maintenance Note (บันทึกการซ่อม)
   - MTN. Action (การดำเนินการ)
   - Contaminate Checking (ตรวจสอบการปนเปื้อน)
   - Spare Parts (อะไหล่ที่เปลี่ยน)
   - Start/Finish Date/Time
   - Downtime
   - Cost
   - After Image (รูปหลังซ่อม)
   ============================================================ */

interface RepairData {
  id: number;
  work_order_no: string;
  asset_name: string;
  asset_code: string;
  title: string;
  description: string;
  status: string;
  priority: string;
  assigned_name: string;
  assigned_avatar: string | null;
  assigned_avatar_legacy: string | null;
  receiver_name: string;
  video_path: string | null;
  attachment_path: string | null;
  requested_parts: string;
  creator_name?: string;
  receiver_signature_path: string;
  root_cause: string;
  solution: string;
  resolution: string;
  notes: string;
  diagnosis: string;
  contaminate_checking: string;
  outsource_by: string;
  downtime_start: string;
  downtime_end: string;
  downtime_minutes: number;
  cost_parts: number;
  cost_labor: number;
  cost_outsource: number;
  before_image_path: string | null;
  after_image_path: string | null;
  actual_start_at: string;
  completed_at: string;
  machine_status: string;
  product_lot_no: string;
  updated_at?: string;
}

function EditWorkOrderContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const woId = searchParams.get("id");
  const afterImageRef = useRef<HTMLInputElement>(null);

  const [loadingData, setLoadingData] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  // inline validation — ตรวจเมื่อ blur / หลัง attempt แรก ไม่รอ submit คลิกเดียว
  const iv = useInlineValidation();
  const [submitted, setSubmitted] = useState(false);
  const [woData, setWoData] = useState<RepairData | null>(null);
  const [woUpdatedAt, setWoUpdatedAt] = useState<string | null>(null);

  // Technician fields
  const [rootCause, setRootCause] = useState("");
  const [maintenanceDesc, setMaintenanceDesc] = useState("");
  const [maintenanceNote, setMaintenanceNote] = useState("");

  const [status, setStatus] = useState("open");
  const [priority, setPriority] = useState("medium");
  const [contaminateChecking, setContaminateChecking] = useState("not_checked");
  const [outsourceBy, setOutsourceBy] = useState("");
  const [downtimeStart, setDowntimeStart] = useState("");
  const [downtimeEnd, setDowntimeEnd] = useState("");
  const [downtimeMinutes, setDowntimeMinutes] = useState(0);
  const [costParts, setCostParts] = useState(0);
  const [costLabor, setCostLabor] = useState(0);
  const [costOutsource, setCostOutsource] = useState(0);
  const [afterImages, setAfterImages] = useState<string[]>([]);
  const [spareModalOpen, setSpareModalOpen] = useState(false);
  const [partRows, setPartRows] = useState<any[]>([]);
  const [partsMsg, setPartsMsg] = useState<{ kind: "ok" | "err"; text: string } | null>(null);
  const [actualStartAt, setActualStartAt] = useState("");
  const [completedAt, setCompletedAt] = useState("");
  const [receiverName, setReceiverName] = useState("");
  const [receiverSignature, setReceiverSignature] = useState("");
  const [isDrawing, setIsDrawing] = useState(false);
  const [hasDrawnSignature, setHasDrawnSignature] = useState(false);
  const signatureCanvasRef = useRef<HTMLCanvasElement | null>(null);

  // auto-fill นาที downtime จาก Start/Finish เมื่อกรอกครบและไม่ได้ใส่ค่าเอง (>0) — ตรงกับ fallback ของ backend
  useEffect(() => {
    if (!downtimeStart || !downtimeEnd) return;
    if (downtimeMinutes > 0) return;
    const t1 = new Date(downtimeStart.replace("T", " ")).getTime();
    const t2 = new Date(downtimeEnd.replace("T", " ")).getTime();
    if (Number.isNaN(t1) || Number.isNaN(t2) || t2 <= t1) return;
    setDowntimeMinutes(Math.max(1, Math.round((t2 - t1) / 60000)));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [downtimeStart, downtimeEnd]);

  // ฟิลด์สรุปผลการซ่อมกรอกได้หลังเปลี่ยนสถานะเป็น "ซ่อมเสร็จแล้ว" เท่านั้น
  const closing = status === "completed";
  // computed inline errors — ต้องอยู่หลังประกาศ state ของฟิลด์ที่ใช้อ้างอิง
  const rootCauseError = iv.errorFor("rootCause", closing && !rootCause.trim() ? "กรุณาระบุสาเหตุของปัญหา (Root Cause)" : "");
  const maintenanceDescError = iv.errorFor("maintenanceDesc", closing && !maintenanceDesc.trim() ? "กรุณาระบุรายละเอียดการซ่อม" : "");
  const contaminateError = iv.errorFor(
    "contaminate",
    status === "completed" && contaminateChecking === "not_checked" ? "ต้องระบุผลตรวจการปนเปื้อนก่อนปิดงาน" : ""
  );

  useEffect(() => {
    if (!woId) {
      setError("ไม่ระบุหมายเลขใบแจ้งซ่อม");
      setLoadingData(false);
      return;
    }
    fetch(`/api/v1/repair.php?id=${woId}`)
      .then((res) => res.json())
      .then((json: RepairData) => {
        if (json && !(json as any).error) {
          setWoData(json);
          setWoUpdatedAt(json.updated_at || null);
          setRootCause(json.root_cause || "");
          setMaintenanceDesc(json.solution || json.resolution || "");
          setMaintenanceNote(json.notes || "");

          setStatus(json.status || "open");
          setPriority(json.priority || "medium");
          setContaminateChecking(json.contaminate_checking || "not_checked");
          setOutsourceBy(json.outsource_by || "");
          setDowntimeStart(json.downtime_start || "");
          setDowntimeEnd(json.downtime_end || "");
          setDowntimeMinutes(json.downtime_minutes || 0);
          setCostParts(Number(json.cost_parts) || 0);
          setCostLabor(Number(json.cost_labor) || 0);
          setCostOutsource(Number(json.cost_outsource) || 0);
          setActualStartAt(json.actual_start_at || "");
          setCompletedAt(json.completed_at || "");
          setReceiverName(json.receiver_name || "");
          setReceiverSignature(json.receiver_signature_path || "");
          if (json.receiver_signature_path) setHasDrawnSignature(true);
          if (json.after_image_path) {
            setAfterImages(splitPaths(json.after_image_path));
          }
          void loadParts();
        } else {
          setError("ไม่พบข้อมูลใบแจ้งซ่อม");
        }
      })
      .catch(() => setError("เกิดข้อผิดพลาดในการโหลดข้อมูล กรุณาลองใหม่อีกครั้ง"))
      .finally(() => setLoadingData(false));
  }, [woId]);

  // Resize image
  const resizeImage = (file: File): Promise<string> => {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => {
        const img = new Image();
        img.onload = () => {
          const scale = Math.min(1, 1200 / Math.max(img.width, img.height));
          const canvas = document.createElement("canvas");
          canvas.width = Math.round(img.width * scale);
          canvas.height = Math.round(img.height * scale);
          const ctx = canvas.getContext("2d");
          if (!ctx) { reject(new Error("no ctx")); return; }
          ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
          resolve(canvas.toDataURL("image/jpeg", 0.75));
        };
        img.onerror = () => reject(new Error("img load failed"));
        img.src = String(reader.result);
      };
      reader.onerror = () => reject(new Error("file read failed"));
      reader.readAsDataURL(file);
    });
  };

  const loadParts = async () => {
    if (!woId) return;
    try {
      const res = await fetch(`/api/v1/spare_usage.php?work_order_id=${woId}`, { credentials: "include" });
      const json = await res.json();
      if (json && Array.isArray(json.parts)) {
        const mapped = json.parts.map((p: any) => ({
          id: Number(p.id) || 0,
          spare_part_id: Number(p.spare_part_id) || 0,
          code: p.item_code || p.sage_item_code || "",
          name: p.item_description || "",
          quantity_used: Number(p.quantity_used) || Number(p.qty) || 0,
          unit_price: Number(p.unit_price) || 0,
          image_url: p.image_url || null,
          request_status: String(p.request_status || ""),
        }));
        setPartRows(mapped);
      }
    } catch {
      /* ignore */
    }
  };

  const addAfterImages = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    const next = [...afterImages];
    for (const f of Array.from(files).slice(0, 5 - next.length)) {
      try {
        const uri = await resizeImage(f);
        next.push(uri);
      } catch { /* skip */ }
    }
    setAfterImages(next);
  };

  const getCanvasPos = (e: MouseEvent<HTMLCanvasElement> | TouchEvent<HTMLCanvasElement>) => {
    const canvas = signatureCanvasRef.current;
    if (!canvas) return { x: 0, y: 0 };
    const rect = canvas.getBoundingClientRect();
    const scaleX = canvas.width / rect.width;
    const scaleY = canvas.height / rect.height;
    if ("touches" in e) {
      const t = e.touches[0];
      return { x: (t.clientX - rect.left) * scaleX, y: (t.clientY - rect.top) * scaleY };
    }
    return { x: (e.clientX - rect.left) * scaleX, y: (e.clientY - rect.top) * scaleY };
  };
  const startSignature = (e: MouseEvent<HTMLCanvasElement> | TouchEvent<HTMLCanvasElement>) => {
    e.preventDefault();
    const ctx = signatureCanvasRef.current?.getContext("2d");
    if (!ctx) return;
    const { x, y } = getCanvasPos(e);
    ctx.beginPath();
    ctx.moveTo(x, y);
    setIsDrawing(true);
  };
  const drawSignature = (e: MouseEvent<HTMLCanvasElement> | TouchEvent<HTMLCanvasElement>) => {
    if (!isDrawing) return;
    e.preventDefault();
    const ctx = signatureCanvasRef.current?.getContext("2d");
    if (!ctx) return;
    const { x, y } = getCanvasPos(e);
    ctx.lineWidth = 2.5;
    ctx.lineCap = "round";
    ctx.strokeStyle = "rgb(17, 24, 39)";
    ctx.lineTo(x, y);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(x, y);
  };
  const stopSignature = () => {
    if (!isDrawing) return;
    setIsDrawing(false);
    if (signatureCanvasRef.current) {
      setReceiverSignature(signatureCanvasRef.current.toDataURL("image/png"));
      setHasDrawnSignature(true);
    }
  };
  const clearSignature = () => {
    const canvas = signatureCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (ctx) ctx.clearRect(0, 0, canvas.width, canvas.height);
    setReceiverSignature("");
    setHasDrawnSignature(false);
  };

  const formatStamp = (v: string) => {
    if (!v) return "— ยังไม่ประทับ (ประทับอัตโนมัติตามสถานะ)";
    return v.replace("T", " ").replace(/\.\d+.*/, "").replace(/Z$/, "");
  };

  const handleSubmit = async () => {
    iv.submit();
    if (
      (closing && !rootCause.trim()) ||
      (closing && !maintenanceDesc.trim()) ||
      (closing && contaminateChecking === "not_checked") ||
      (closing && !receiverSignature)
    ) {
      if (closing && !receiverSignature) {
        setError("กรุณาให้ผู้แจ้งเซ็นรับงานก่อนปิดงาน");
      }
      return;
    }
    setSubmitting(true);
    setError("");

    try {
      const payload: Record<string, unknown> = {
        root_cause: rootCause,
        solution: maintenanceDesc,
        notes: maintenanceNote,

        status,
        priority,
        contaminate_checking: contaminateChecking,
        outsource_by: outsourceBy || null,
        downtime_minutes: downtimeMinutes || null,
        cost_parts: costParts || 0,
        cost_labor: costLabor || 0,
        cost_outsource: costOutsource || 0,
        after_image_path: afterImages.length > 0 ? afterImages.join("|") : null,
      };
      if (receiverName) payload.receiver_name = receiverName;
      if (receiverSignature) payload.receiver_signature_path = receiverSignature;
      if (woUpdatedAt) payload.base_updated_at = woUpdatedAt;

      const res = await fetch(`/api/v1/repair.php?id=${woId}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const json = await res.json();
      if (json.success) {
        setSubmitted(true);
      } else {
        setError(json.error || "เกิดข้อผิดพลาดในการบันทึกข้อมูล");
      }
    } catch {
      setError("ไม่สามารถเชื่อมต่อระบบได้ กรุณาลองอีกครั้ง");
    } finally {
      setSubmitting(false);
    }
  };

  if (submitted) {
    return (
      <SuccessDialog
        title="บันทึกข้อมูลซ่อมสำเร็จ!"
        message={<>ใบแจ้งซ่อมเลขที่ <strong>{woData?.work_order_no || woId}</strong> ถูกอัปเดตเรียบร้อยแล้ว</>}
        primaryLabel="กลับไปหน้ารวมใบแจ้งซ่อม"
        onPrimary={() => router.push("/repair")}
        onBackdrop={() => router.push("/repair")}
      />
    );
  }

  const assigneeName = woData?.assigned_name?.trim() || "";
  const assigneePhoto = woData?.assigned_avatar || woData?.assigned_avatar_legacy || null;
  const beforeImages = splitPaths(woData?.before_image_path);
  const attachments = splitPaths(woData?.attachment_path);
  const rawVideoPath = woData?.video_path?.trim() || "";
  const videoSrc = isVideoPath(rawVideoPath) ? rawVideoPath : "";
  const hasBeforeEvidence = beforeImages.length > 0 || attachments.length > 0 || !!videoSrc;

  return (
    <>
      <PageHeader
        breadcrumbs={[{ label: "หน้าแรก", href: "/dashboard" }, { label: "งานซ่อม", href: "/repair" }, { label: "บันทึกข้อมูลซ่อม" }]}
        eyebrow={<p className="cmms-eyebrow">REPAIR ORDER · CMMS-TOPPAN</p>}
        title={woData?.work_order_no ? `${woData.work_order_no} — ${woData.asset_name || woData.asset_code || ""}` : `WO-${woId}`}
        description="กรอกข้อมูลสาเหตุ ผลการซ่อม เวลาหยุดเครื่อง และค่าใช้จ่ายในการซ่อม"
      />
      <div className="max-w-4xl space-y-6">
      {loadingData ? (
        <div className="flex items-center justify-center gap-3 p-12 text-muted-foreground">
          <Spinner size={24} />
          <span>กำลังโหลดข้อมูล…</span>
        </div>
      ) : (
        <div className="max-w-3xl space-y-6">
          {error && (
            <Alert variant="danger" title="ข้อผิดพลาด">
              {error}
            </Alert>
          )}

          {/* ── ส่วนที่ 1: สรุปข้อมูลจากผู้แจ้ง (อ่านอย่างเดียว) ── */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-base">
                <FileText className="w-5 h-5 text-sky-600" />
                <span>ข้อมูลจากผู้แจ้ง</span>
                <span className="text-xs font-normal text-muted-foreground">(อ่านอย่างเดียว)</span>
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-1 gap-4 text-sm sm:grid-cols-2 lg:grid-cols-3">
                <InfoRow label="ผู้แจ้ง" value={woData?.creator_name || woData?.receiver_name || "-"} />
                <InfoRow label="เครื่องจักร" value={`${woData?.asset_code || "-"} ${woData?.asset_name || ""}`} />
                <InfoRow label="สถานะเครื่อง" value={woData?.machine_status || "-"} />
                <InfoRow label="อาการเสีย" value={woData?.title || "-"} />
                <InfoRow label="รายละเอียดปัญหา" value={woData?.description || "-"} />
                <InfoRow label="Lot No." value={woData?.product_lot_no || "-"} />
              </div>

              {/* ผู้รับผิดชอบ (assigned) + รูป */}
              <div className="mt-4 flex items-center gap-3 rounded-xl border border-border bg-muted/40 p-3">
                {assigneeName ? (
                  <EmployeeAvatar
                    name={assigneeName}
                    photoUrl={assigneePhoto ? assetUrl(assigneePhoto) : null}
                    size={48}
                  />
                ) : (
                  <div className="flex h-12 w-12 items-center justify-center rounded-full bg-[var(--cmms-info)] text-white font-bold">
                    ?
                  </div>
                )}
                <div className="min-w-0">
                  <p className="text-xs text-muted-foreground">ผู้รับผิดชอบ</p>
                  <p className="text-sm font-semibold truncate">{assigneeName || "ยังไม่มอบหมาย"}</p>
                </div>
              </div>

              {/* รูป/วิดีโอที่ผู้แจ้งแจ้งมาก่อนซ่อม */}
              {hasBeforeEvidence && (
                <div className="mt-4 space-y-2">
                  <p className="text-sm font-semibold">หลักฐานก่อนซ่อม (จากผู้แจ้ง)</p>
                  {beforeImages.length > 0 && (
                    <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4">
                      {beforeImages.map((path, index) => (
                        <div key={`before-${index}`} className="group relative aspect-square overflow-hidden rounded-xl border border-border bg-muted">
                          <img loading="lazy" decoding="async" src={assetUrl(path)} alt={`รูปก่อนซ่อม ${index + 1}`} className="cmms-img-fill" />
                        </div>
                      ))}
                    </div>
                  )}
                  {attachments.length > 0 && (
                    <div className="flex flex-wrap gap-2">
                      {attachments.map((path, index) => (
                        <a
                          key={`attachment-${index}`}
                          href={assetUrl(path)}
                          download
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex min-h-10 items-center gap-1.5 rounded-md border border-input bg-background px-3 text-sm font-medium transition-colors hover:bg-accent hover:text-accent-foreground"
                        >
                          <FileText className="h-4 w-4" />
                          ไฟล์แนบ {index + 1}
                        </a>
                      ))}
                    </div>
                  )}
                  {videoSrc && (
                    <video
                      controls
                      preload="metadata"
                      playsInline
                      className="max-h-72 w-full rounded-xl border border-border bg-black"
                      src={assetUrl(videoSrc)}
                    />
                  )}
                </div>
              )}
            </CardContent>
          </Card>

          {/* ── ส่วนที่ 2: ข้อมูลช่างกรอก ── */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-base">
                <Wrench className="w-5 h-5 text-sky-600" />
                <span>ข้อมูลซ่อม (ช่างกรอก)</span>
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-5">
              {/* Status + Priority */}
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label htmlFor="wo-edit-status">สถานะงาน (Job Status)<span className="text-destructive" aria-hidden="true"> *</span></Label>
                  <Select value={status} onValueChange={setStatus}>
                    <SelectTrigger id="wo-edit-status" className="w-full" aria-required="true">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="open">เปิดงาน / รอดำเนินการ</SelectItem>
                      <SelectItem value="in_progress">กำลังซ่อม</SelectItem>
                      <SelectItem value="waiting_parts">รออะไหล่</SelectItem>
                      <SelectItem value="completed">ซ่อมเสร็จแล้ว</SelectItem>
                      <SelectItem value="cancelled">ยกเลิก</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="wo-edit-priority">ความสำคัญ (Priority)<span className="text-destructive" aria-hidden="true"> *</span></Label>
                  <Select value={priority} onValueChange={setPriority}>
                    <SelectTrigger id="wo-edit-priority" className="w-full" aria-required="true">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="critical">วิกฤต (Critical)</SelectItem>
                      <SelectItem value="high">ด่วน (High)</SelectItem>
                      <SelectItem value="medium">ปานกลาง (Medium)</SelectItem>
                      <SelectItem value="low">ต่ำ (Low)</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>

              {/* Root Cause */}
              <Textarea
                label={closing ? "Root Cause (สาเหตุของปัญหา) *" : "Root Cause (สาเหตุของปัญหา)"}
                disabled={!closing}
                aria-required={closing || undefined}
                hint={!closing ? "กรอกได้เมื่อเปลี่ยนสถานะเป็น \"ซ่อมเสร็จแล้ว\" เท่านั้น" : undefined}
                placeholder="ระบุสาเหตุของปัญหา เช่น สึกหรอตามอายุการใช้งาน, ไม่ได้ทำความสะอาด, อะไหล่เสื่อมสภาพ…"
                value={rootCause}
                onChange={(e) => setRootCause(e.target.value)}
                onBlur={() => iv.touch("rootCause")}
                error={rootCauseError}
                rows={3}
              />

              {/* Maintenance Description */}
              <Textarea
                label={closing ? "Maintenance Description (รายละเอียดการซ่อม) *" : "Maintenance Description (รายละเอียดการซ่อม)"}
                disabled={!closing}
                aria-required={closing || undefined}
                hint={!closing ? "กรอกได้เมื่อเปลี่ยนสถานะเป็น \"ซ่อมเสร็จแล้ว\" เท่านั้น" : undefined}
                placeholder="อธิบายว่าทำอะไรบ้าง เช่น เปลี่ยน bearing, ปรับตั้ง tension, ทำความสะอาด…"
                value={maintenanceDesc}
                onChange={(e) => setMaintenanceDesc(e.target.value)}
                onBlur={() => iv.touch("maintenanceDesc")}
                error={maintenanceDescError}
                rows={3}
              />

              {/* Maintenance Note */}
              <Textarea
                label="Maintenance Note (บันทึกการซ่อม)"
                placeholder="บันทึกข้อมูลเพิ่มเติม เช่น ข้อควรระวัง, ควรตรวจสอบอีกครั้ง…"
                value={maintenanceNote}
                onChange={(e) => setMaintenanceNote(e.target.value)}
                rows={2}
              />

              {/* Contaminate Checking */}
              <div className="space-y-1.5">
                <Label htmlFor="wo-edit-contam">
                  Contaminate Checking (ตรวจสอบการปนเปื้อน)
                  {closing && <span className="text-destructive" aria-hidden="true"> *</span>}
                </Label>
                <Select value={contaminateChecking} onValueChange={setContaminateChecking} disabled={!closing}>
                  <SelectTrigger
                    id="wo-edit-contam"
                    className="w-full"
                    aria-required={closing || undefined}
                    aria-invalid={contaminateError ? true : undefined}
                    aria-describedby={contaminateError ? "wo-edit-contam-error" : undefined}
                  >
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="not_checked">ยังไม่ตรวจ</SelectItem>
                    <SelectItem value="clean">ไม่พบการปนเปื้อน (ผ่าน)</SelectItem>
                    <SelectItem value="contaminated">พบการปนเปื้อน</SelectItem>
                    <SelectItem value="not_applicable">ไม่เกี่ยวข้องกับงานนี้</SelectItem>
                  </SelectContent>
                </Select>
                {contaminateError && (
                  <p id="wo-edit-contam-error" role="alert" className="text-xs font-medium text-[var(--cmms-danger)]">
                    {contaminateError}
                  </p>
                )}
                {!closing && (
                  <p className="text-xs text-muted-foreground">
                    กรอกได้เมื่อเปลี่ยนสถานะเป็น "ซ่อมเสร็จแล้ว" เท่านั้น
                  </p>
                )}
              </div>

              {/* Outsource By */}
              <Input
                label="Outsource By (ภายนอก โดย)"
                placeholder="ระบุชื่อบริษัท/ผู้รับเหมาภายนอก (ถ้ามี)"
                value={outsourceBy}
                onChange={(e) => setOutsourceBy(e.target.value)}
              />
            </CardContent>
          </Card>

          {/* ── ส่วนที่ 3: เวลาและค่าใช้จ่าย ── */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-base">
                <Clock className="w-5 h-5 text-sky-600" />
                <span>เวลาและค่าใช้จ่าย</span>
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-5">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <span className="text-sm font-medium text-[var(--cmms-text-primary)]">Start Date/Time (วันที่เริ่มซ่อม)</span>
                  <div className="rounded-md border border-input bg-muted/40 px-3 py-2 text-sm text-foreground">
                    {formatStamp(downtimeStart || actualStartAt)}
                  </div>
                  <p className="text-xs text-muted-foreground">ประทับอัตโนมัติตามสถานะงาน แก้ไขไม่ได้</p>
                </div>
                <div className="space-y-1.5">
                  <span className="text-sm font-medium text-[var(--cmms-text-primary)]">Finish Date/Time (วันที่เสร็จซ่อม)</span>
                  <div className="rounded-md border border-input bg-muted/40 px-3 py-2 text-sm text-foreground">
                    {formatStamp(downtimeEnd || completedAt)}
                  </div>
                  <p className="text-xs text-muted-foreground">ประทับอัตโนมัติตามสถานะงาน แก้ไขไม่ได้</p>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
                <Input
                  type="number"
                  label="BD. Time (เวลาหยุดเครื่อง — นาที)"
                  value={downtimeMinutes || ""}
                  onChange={(e) => setDowntimeMinutes(Number(e.target.value) || 0)}
                />
                <Input
                  type="number"
                  label="Cost Parts (ค่าอะไหล่ — บาท)"
                  value={costParts || ""}
                  onChange={(e) => setCostParts(Number(e.target.value) || 0)}
                />
                <Input
                  type="number"
                  label="Cost Labor (ค่าแรง — บาท)"
                  value={costLabor || ""}
                  onChange={(e) => setCostLabor(Number(e.target.value) || 0)}
                />
                <Input
                  type="number"
                  label="Cost Outsource (ค่าจ้างภายนอก — บาท)"
                  value={costOutsource || ""}
                  onChange={(e) => setCostOutsource(Number(e.target.value) || 0)}
                />
              </div>
            </CardContent>
          </Card>

          {/* ── ส่วนที่ 4: รูปหลังซ่อม ── */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-base">
                <Camera className="w-5 h-5 text-sky-600" />
                <span>รูปหลังซ่อม (After Image)</span>
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <input
                ref={afterImageRef}
                type="file"
                accept="image/*"
                multiple
                capture="environment"
                aria-label="อัปโหลดรูปหลังซ่อม"
                className="hidden"
                onChange={(e) => {
                  addAfterImages(e.target.files);
                  e.target.value = "";
                }}
              />

              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-5">
                {afterImages.map((p, i) => (
                  <div key={i} className="group relative aspect-square overflow-hidden rounded-xl border border-border bg-muted">
                    <img loading="lazy" decoding="async" src={p} alt={`รูปหลังซ่อม ${i + 1}`} className="cmms-img-fill" />
                    <button
                      type="button"
                      aria-label={`ลบรูปหลังซ่อม ${i + 1}`}
                      className="absolute right-1.5 top-1.5 rounded-full bg-zinc-900/70 p-1 text-white transition-colors hover:bg-zinc-900"
                      onClick={() => setAfterImages(afterImages.filter((_, x) => x !== i))}
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
                {afterImages.length < 5 && (
                  <button
                    type="button"
                    className="flex aspect-square flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed border-input bg-muted/50 text-muted-foreground transition-colors hover:border-ring hover:text-primary"
                    onClick={() => afterImageRef.current?.click()}
                  >
                    <Camera className="w-6 h-6" />
                    <span className="text-xs font-semibold">ถ่าย / เลือกรูป</span>
                  </button>
                )}
              </div>
            </CardContent>
          </Card>

          {/* ── อะไหล่ที่เบิกใช้ซ่อม (Spare Parts) ── */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-base">
                <Wrench className="w-5 h-5 text-sky-600" />
                <span>อะไหล่ที่เบิกใช้ซ่อม</span>
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex items-center justify-between">
                <p className="text-sm text-muted-foreground">รายการอะไหล่ที่เบิกจากคลัง (Sage 300) — แสดงรูปและยอดรวม</p>
                <Button type="button" variant="primary" size="sm" onClick={() => setSpareModalOpen(true)}>
                  + เบิกอะไหล่
                </Button>
              </div>
              {partsMsg && (
                <Alert variant={partsMsg.kind === "ok" ? "success" : "danger"}>
                  {partsMsg.text}
                </Alert>
              )}
              {partRows.length === 0 ? (
                <p className="text-sm text-muted-foreground">ยังไม่มีการเบิกอะไหล่ในใบงานนี้</p>
              ) : (
                <div className="space-y-3">
                  {partRows.map((r) => (
                    <div key={r.id} className="flex items-center gap-3 rounded-xl border border-border p-2">
                      <img
                        src={r.image_url ? assetUrl(r.image_url) : `/api/v1/spare_image.php?code=${encodeURIComponent(r.code)}&name=${encodeURIComponent(r.name)}`}
                        alt={r.code}
                        className="h-14 w-14 rounded-lg object-cover border border-border bg-muted"
                      />
                      <div className="min-w-0 flex-1">
                        <p className="text-sm font-semibold truncate">{r.code}</p>
                        <p className="text-xs text-muted-foreground truncate">{r.name}</p>
                        <p className="text-xs text-muted-foreground">
                          จำนวน {r.quantity_used} · ราคา {Number(r.unit_price).toLocaleString()} บาท
                        </p>
                      </div>
                      <div className="text-sm font-semibold tabular-nums">
                        {(r.quantity_used * r.unit_price).toLocaleString()} บาท
                      </div>
                    </div>
                  ))}
                  <div className="flex items-center justify-between border-t border-border pt-2 text-sm font-semibold">
                    <span>รวมค่าอะไหล่</span>
                    <span>{partRows.reduce((a, r) => a + r.quantity_used * r.unit_price, 0).toLocaleString()} บาท</span>
                  </div>
                </div>
              )}
            </CardContent>
          </Card>

          {/* ── สรุปค่าใช้จ่ายสุดท้าย ── */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-base">
                <Clock className="w-5 h-5 text-sky-600" />
                <span>สรุปค่าใช้จ่ายสุดท้าย</span>
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-2 text-sm">
              <div className="flex items-center justify-between">
                <span>ค่าอะไหล่</span>
                <span className="tabular-nums">{Number(costParts || 0).toLocaleString()} บาท</span>
              </div>
              <div className="flex items-center justify-between">
                <span>ค่าแรง</span>
                <span className="tabular-nums">{Number(costLabor || 0).toLocaleString()} บาท</span>
              </div>
              <div className="flex items-center justify-between">
                <span>ค่าจ้างภายนอก</span>
                <span className="tabular-nums">{Number(costOutsource || 0).toLocaleString()} บาท</span>
              </div>
              <div className="flex items-center justify-between border-t border-border pt-2 font-semibold">
                <span>รวมทั้งสิ้น</span>
                <span className="tabular-nums">{(Number(costParts || 0) + Number(costLabor || 0) + Number(costOutsource || 0)).toLocaleString()} บาท</span>
              </div>
              <p className="text-xs text-muted-foreground">* Downtime {downtimeMinutes || 0} นาที</p>
            </CardContent>
          </Card>

          {/* ── ลายเซ็นรับงานจากผู้แจ้ง (บังคับเมื่อปิดงาน) ── */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-base">
                <Check className="w-5 h-5 text-sky-600" />
                <span>ลายเซ็นรับงานจากผู้แจ้ง</span>
                {status === "completed" && <span className="text-destructive text-sm" aria-hidden="true">*</span>}
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <p className="text-sm text-muted-foreground">
                {status === "completed"
                  ? "กรุณาให้ผู้แจ้งเซ็นรับงานจากช่างก่อนปิดงาน"
                  : "เมื่อต้องการปิดงาน ให้เปลี่ยนสถานะเป็น \"ซ่อมเสร็จแล้ว\" แล้วให้ผู้แจ้งเซ็นรับงานที่นี่"}
              </p>
              <Input required
                label="ชื่อผู้รับงาน/ผู้แจ้ง"
                placeholder="ชื่อผู้เซ็นรับ"
                value={receiverName}
                onChange={(e) => setReceiverName(e.target.value)}
              />
              <div className="space-y-2">
                <span className="text-sm font-medium text-[var(--cmms-text-primary)]">ลายเซ็นผู้แจ้ง{status === "completed" ? <span className="text-destructive" aria-hidden="true"> *</span> : null}</span>
                <div className="rounded-md border border-input bg-white p-2">
                  <canvas
                    ref={signatureCanvasRef}
                    width={600}
                    height={180}
                    role="img"
                    aria-label="ลายเซ็นผู้แจ้ง"
                    className="h-[180px] w-full touch-none rounded bg-white"
                    style={{ touchAction: "none" }}
                    onMouseDown={startSignature}
                    onMouseMove={drawSignature}
                    onMouseUp={stopSignature}
                    onMouseLeave={stopSignature}
                    onTouchStart={startSignature}
                    onTouchMove={drawSignature}
                    onTouchEnd={stopSignature}
                  />
                </div>
                <div className="flex items-center gap-2">
                  <Button type="button" variant="outline" size="sm" onClick={clearSignature}>
                    ล้างลายเซ็น
                  </Button>
                  {receiverSignature && (
                    <span className="text-xs text-emerald-700">มีลายเซ็นแล้ว</span>
                  )}
                </div>
                {receiverSignature && !hasDrawnSignature && (
                  <p className="text-xs text-muted-foreground">มีลายเซ็นเดิมอยู่ในระบบ (เซ็นใหม่เพื่อแทนที่)</p>
                )}
              </div>
            </CardContent>
          </Card>

          {/* ── ปุ่มบันทึก ── */}
          <div className="flex items-center justify-end gap-3 border-t border-[var(--cmms-border)] pt-4">
            <Button
              type="button"
              variant="outline"
              onClick={() => router.push("/repair")}
              disabled={submitting}
            >
              ยกเลิก
            </Button>
            <Button
              type="button"
              variant="primary"
              onClick={handleSubmit}
              disabled={submitting}
              className="gap-2"
            >
              <Save className="w-4 h-4" />
              <span>{submitting ? "กำลังบันทึก…" : "บันทึกข้อมูลซ่อม"}</span>
            </Button>
          </div>
        </div>
      )}
      </div>
      <SagePartAddModal
        open={spareModalOpen}
        onClose={() => setSpareModalOpen(false)}
        workOrderId={woData?.id ?? (woId ? Number(woId) : null)}
        woNumber={woData?.work_order_no}
        onAdded={() => { void loadParts(); setPartsMsg({ kind: "ok", text: "เพิ่มอะไหล่แล้ว" }); }}
      />
    </>
  );
}

function InfoRow({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt className="block text-xs text-muted-foreground">{label}</dt>
      <dd className="text-sm font-semibold">{value}</dd>
    </div>
  );
}

export default function EditWorkOrderPage() {
  const hero = usePageHero("repair/edit");

  return (
    <Suspense fallback={<div className="p-8 text-muted-foreground">กำลังโหลด…</div>}>
      <EditWorkOrderContent />
    </Suspense>
  );
}
