"use client";

import { useState, useEffect } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { usePageHero } from "@/lib/i18n";
import { Card } from "@astryxdesign/core/Card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { DetailHeader } from "@/components/layout";
import { Alert } from "@/components/ui/alert";
import { EmptyState } from "@/components/ui/empty-state";
import AndonLamp from "@/components/AndonLamp";
import { useMenuPermission } from "@/lib/useMenuPermission";
import { swalConfirm } from "@/lib/swal";
import {
  ArrowLeft,
  Wrench,
  CalendarDays,
  ClipboardList,
  Users,
  FileText,
  CheckCircle2,
  XCircle,
  RefreshCcw,
  FilePlus2,
  Camera,
  Gauge,
} from "lucide-react";

export default function PMDetailPage() {
  const hero = usePageHero("pm_am");
  const router = useRouter();
  const params = useSearchParams();
  const pmId = params.get("id") ? Number(params.get("id")) : 0;
  const { canShow } = useMenuPermission();

  const [pm, setPm] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [woMsg, setWoMsg] = useState("");
  const [woErr, setWoErr] = useState("");
  const [busy, setBusy] = useState(false);
  const [meterCurrent, setMeterCurrent] = useState<{ value: number | null; measuredAt?: string }>({ value: null });
  const [meterInterval, setMeterInterval] = useState<number | null>(null);

  useEffect(() => {
    if (!pmId) { setLoading(false); return; }
    fetch(`/api/v1/pm_am.php?id=${pmId}`)
      .then((r) => r.json())
      .then((j) => {
        if (j?.error) setError(j.error);
        else setPm(j);
      })
      .catch(() => setError("ไม่สามารถเชื่อมต่อระบบได้ กรุณาลองใหม่อีกครั้ง"))
      .finally(() => setLoading(false));
  }, [pmId]);

  if (!pmId) {
    return (
      <div className="space-y-6">
        <h1 className="sr-only">รายละเอียดรอบ PM</h1>
        <EmptyState icon={<ClipboardList size={28} strokeWidth={1.5} />} title="ไม่พบข้อมูล" description="ต้องระบุ id ของรอบ PM" />
      </div>
    );
  }

  const freqLabels: Record<string, string> = {
    daily: "รายวัน", weekly: "รายสัปดาห์", monthly: "รายเดือน", quarterly: "รายไตรมาส",
    semi_annual: "ทุก 6 เดือน", yearly: "รายปี", custom: "กำหนดเอง", meter_based: "ตามมิเตอร์",
  };
  const statusLabel: Record<string, string> = {
    pending: "รอดำเนินการ", in_progress: "กำลังดำเนินการ", completed: "เสร็จสิ้น",
    overdue: "เกินกำหนด", skipped: "ข้ามรอบ", cancelled: "ยกเลิก",
  };

  const parseChecklist = (): any[] => {
    if (!pm?.checklist) return [];
    try {
      const c = typeof pm.checklist === "string" ? JSON.parse(pm.checklist) : pm.checklist;
      return Array.isArray(c) ? c : [];
    } catch { return []; }
  };
  const checklist = parseChecklist();
  const failCount = checklist.filter((i) => i.status === "fail" || (typeof i.value === "number" && pm?.checklist_meta?.fails)).length;


  useEffect(() => {
    if (!pm) return;
    const unit = String(pm.meter_unit || "").trim();
    const isMeter = pm.frequency_type === "meter_based" || unit !== "";
    if (!isMeter) return;
    let cancelled = false;

    // meter interval from cycle or plan
    const directInterval = pm.meter_interval != null && pm.meter_interval !== "" ? Number(pm.meter_interval) : (pm.frequency_interval != null && pm.frequency_interval !== "" ? Number(pm.frequency_interval) : null);
    if (Number.isFinite(directInterval as number) && (directInterval as number) > 0) setMeterInterval(directInterval as number);
    if ((!Number.isFinite(directInterval as number) || (directInterval as number) <= 0) && pm.plan_id) {
      fetch(`/api/v1/pm_plans.php?id=${pm.plan_id}`, { credentials: "include" })
        .then((r) => r.json())
        .then((j) => {
          const p = j?.data || j?.plan || j;
          const mi = p?.meter_interval != null ? Number(p.meter_interval) : null;
          if (!cancelled && Number.isFinite(mi as number)) setMeterInterval(mi as number);
        })
        .catch(() => {});
    }

    if (pm.asset_id && unit) {
      fetch(`/api/v1/asset_measurements.php?asset_id=${pm.asset_id}`, { credentials: "include" })
        .then((r) => r.json())
        .then((j) => {
          const rows = Array.isArray(j?.measurements) ? j.measurements : Array.isArray(j) ? j : [];
          const m = rows.find((r: any) => String(r.parameter || "") === unit || String(r.unit || "") === unit) || rows[0];
          const val = m && m.value_numeric !== undefined && m.value_numeric !== null && m.value_numeric !== "" ? Number(m.value_numeric) : null;
          if (!cancelled) setMeterCurrent({ value: Number.isFinite(val as number) ? (val as number) : null, measuredAt: m?.measured_at });
        })
        .catch(() => { if (!cancelled) setMeterCurrent({ value: null }); });
    }
    return () => { cancelled = true; };
  }, [pm?.id, pm?.asset_id, pm?.plan_id, pm?.meter_unit, pm?.frequency_type, pm?.meter_interval, pm?.frequency_interval]);

  const generateWO = async () => {
    if (!(await swalConfirm({ title: `สร้าง Work Order จากรอบ PM "${pm.title}"?`, text: "ระบบกัน WO ซ้ำสำหรับรอบนี้" }))) return;
    setBusy(true); setWoMsg(""); setWoErr("");
    try {
      const res = await fetch("/api/v1/pm_plans.php?action=generate_wo", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ pm_am_id: pmId }),
      });
      const j = await res.json();
      if (j.success) {
        setWoMsg(`สร้าง Work Order ${j.work_order_no} สำเร็จ`);
      } else {
        setWoErr(j.error || "สร้าง WO ไม่สำเร็จ");
      }
    } catch {
      setWoErr("ไม่สามารถเชื่อมต่อระบบได้ กรุณาลองใหม่อีกครั้ง");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      <DetailHeader
        eyebrow={<p className="cmms-eyebrow">{hero.eyebrow} · PM Detail</p>}
        title={pm?.title || "รอบ PM"}
        description={pm?.description || "รายละเอียดรอบการบำรุงรักษาเชิงป้องกัน"}
        status={<Badge variant="neutral">#{pmId}</Badge>}
        primaryAction={
          <Button disabled={busy} onClick={generateWO}>
            <FilePlus2 size={16} strokeWidth={1.75} aria-hidden="true" />
            {busy ? "กำลังสร้าง…" : "สร้าง Work Order"}
          </Button>
        }
        actions={[
          <Button key="back" variant="secondary" onClick={() => router.back()}>
            <ArrowLeft size={16} strokeWidth={1.75} aria-hidden="true" />กลับ
          </Button>,
        ]}
      />

      {loading ? (
        <p className="p-8 text-center text-sm text-[var(--cmms-text-muted)]">กำลังโหลด…</p>
      ) : error ? (
        <Alert variant="danger" description={error} />
      ) : !pm ? (
        <EmptyState icon={<ClipboardList size={28} strokeWidth={1.5} />} title="ไม่พบรอบ PM" />
      ) : (
        <>
          {woMsg && <Alert variant="success" description={woMsg} />}
          {woErr && <Alert variant="danger" description={woErr} />}

          <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
            {/* ── ข้อมูลรอบ PM ── */}
            <div className="space-y-4">
              <Card padding={0}>
                <div className="space-y-3 p-5">
                  <h2 className="flex items-center gap-2 font-bold"><ClipboardList size={16} strokeWidth={1.75} aria-hidden="true" />ข้อมูลรอบ PM</h2>
                  <div className="grid grid-cols-2 gap-3 text-sm">
                    <span className="flex items-center gap-2 text-[var(--cmms-text-secondary)]">
                      <Wrench size={14} aria-hidden="true" />เครื่องจักร
                    </span>
                    <button onClick={() => pm.asset_id && router.push(`/asset_registry/view?id=${pm.asset_id}`)} className="text-left font-semibold text-[var(--cmms-primary)]">
                      {pm.asset_name || `#${pm.asset_id}`}
                    </button>
                    <span className="text-[var(--cmms-text-secondary)]">ความถี่</span>
                    <span className="font-semibold">{freqLabels[pm.frequency_type] || pm.frequency_type} {pm.frequency_interval > 1 ? `×${pm.frequency_interval}` : ""}</span>
                    <span className="text-[var(--cmms-text-secondary)]">กำหนดตรวจ</span>
                    <span className="font-semibold" style={{ color: pm.status === "overdue" ? "var(--cmms-danger)" : "var(--cmms-text-primary)" }}>
                      {pm.due_date || "-"}
                    </span>
                    {pm.last_done_date && (<>
                      <span className="text-[var(--cmms-text-secondary)]">ทำครั้งล่าสุด</span>
                      <span className="font-semibold">{pm.last_done_date}</span>
                    </>)}
                    <span className="text-[var(--cmms-text-secondary)]">ความเร่งด่วน</span>
                    <span className="font-semibold capitalize">{pm.priority || "medium"}</span>
                    {(pm.meter_reading !== null && pm.meter_reading !== undefined && pm.meter_reading !== "") && (<>
                      <span className="flex items-center gap-1 text-[var(--cmms-text-secondary)]"><Gauge size={14} aria-hidden="true" />ค่ามิเตอร์ (บันทึก)</span>
                      <span className="font-semibold">{pm.meter_reading} {pm.meter_unit || ""}</span>
                    </>)}
                    {(pm.frequency_type === "meter_based" || pm.meter_unit) && meterInterval != null && meterInterval > 0 && (<>
                      <span className="text-[var(--cmms-text-secondary)]">รอบตามมิเตอร์</span>
                      <span className="font-semibold">{Number(meterInterval).toLocaleString("th-TH")} {pm.meter_unit || ""}</span>
                    </>)}
                    {(pm.frequency_type === "meter_based" || pm.meter_unit) && (<>
                      <span className="text-[var(--cmms-text-secondary)]">ค่ามิเตอร์ปัจจุบัน</span>
                      <span className="font-semibold">
                        {meterCurrent.value != null ? `${Number(meterCurrent.value).toLocaleString("th-TH")} ${pm.meter_unit || ""}` : "ไม่มีข้อมูล"}
                        {meterCurrent.measuredAt ? <span className="block text-xs font-normal" style={{ color: "var(--cmms-text-muted)" }}>วัดล่าสุด {String(meterCurrent.measuredAt).replace("T", " ").slice(0, 16)}</span> : null}
                      </span>
                    </>)}
                    {(pm.frequency_type === "meter_based" || pm.meter_unit) && meterCurrent.value != null && pm.meter_reading !== null && pm.meter_reading !== undefined && pm.meter_reading !== "" && meterInterval != null && meterInterval > 0 && (() => {
                      const baseline = Number(pm.meter_reading);
                      const target = baseline + Number(meterInterval);
                      const remaining = target - Number(meterCurrent.value);
                      const due = remaining <= 0;
                      return (<>
                        <span className="text-[var(--cmms-text-secondary)]">เป้าหมาย / คงเหลือ</span>
                        <span className="font-semibold" style={{ color: due ? "var(--cmms-danger)" : undefined }}>
                          {target.toLocaleString("th-TH")} {pm.meter_unit || ""} · {due ? "ถึงกำหนด/เกิน" : `เหลือ ${remaining.toLocaleString("th-TH")} ${pm.meter_unit || ""}`}
                        </span>
                      </>);
                    })()}
                  </div>
                </div>
              </Card>

              <Card padding={0}>
                <div className="space-y-2 p-5">
                  <h2 className="font-bold">สถานะ</h2>
                  <div className="flex items-center gap-3">
                    <AndonLamp status={pm.status === "completed" ? "ok" : pm.status === "overdue" ? "down" : pm.status === "in_progress" ? "warn" : "idle"} decorative />
                    <span className="font-bold">{statusLabel[pm.status] || pm.status}</span>
                    {pm.is_outsource === 1 && <span className="cmms-andon-chip" style={{ background: "var(--cmms-warning-light)", color: "var(--cmms-warning-dark)" }}>จ้างภายนอก: {pm.outsource_by || "-"}</span>}
                  </div>
                  {pm.operator_name && (
                    <p className="text-xs" style={{ color: "var(--cmms-text-secondary)" }}>ผู้ทำ: {pm.operator_name}{pm.completed_at ? ` · ${new Date(pm.completed_at).toLocaleString("th-TH")}` : ""}</p>
                  )}
                  <p className="flex items-center gap-1.5 text-sm font-semibold" style={{ color: "var(--cmms-text-secondary)" }}>
                    <Users size={14} aria-hidden="true" />ช่าง: {pm.assigned_name || "-"}
                  </p>
                </div>
              </Card>

              {pm.plan_id && (
                <Card padding={0}>
                  <div className="p-5">
                    <button onClick={() => router.push(`/pm_am/plans/${pm.plan_id}`)} className="flex w-full items-center gap-2 rounded-lg border px-3 py-2 text-left text-sm hover:bg-[var(--cmms-bg-muted)]" style={{ borderColor: "var(--cmms-border)" }}>
                      <CalendarDays size={14} aria-hidden="true" />
                      <span className="font-semibold">จากแผนแม่แบบ #{pm.plan_id}</span>
                    </button>
                  </div>
                </Card>
              )}
            </div>

            {/* ── เช็คชี้ต + ผลการตรวจ ── */}
            <div className="space-y-4 lg:col-span-2">
              <Card padding={0}>
                <div className="space-y-3 p-5">
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b pb-3" style={{ borderColor: "var(--cmms-border)" }}>
                    <h2 className="flex items-center gap-2 font-bold"><ClipboardList size={16} strokeWidth={1.75} aria-hidden="true" />ผลการตรวจเช็ค ({checklist.length} รายการ)</h2>
                    <span className="flex items-center gap-4 text-sm">
                      <span className="flex items-center gap-1 font-semibold" style={{ color: "var(--cmms-success)" }}>
                        <CheckCircle2 size={14} aria-hidden="true" />ผ่าน {checklist.filter((i) => i.status === "pass" || i.status === "ok").length}
                      </span>
                      <span className="flex items-center gap-1 font-semibold" style={{ color: "var(--cmms-danger)" }}>
                        <XCircle size={14} aria-hidden="true" />ไม่ผ่าน {checklist.filter((i) => i.status === "fail").length}
                      </span>
                    </span>
                  </div>
                  {checklist.length === 0 ? (
                    <p className="text-sm text-[var(--cmms-text-muted)]">รอบนี้ยังไม่มีผลการตรวจ — ช่างต้องทำผ่านเช็คชีท</p>
                  ) : (
                    <div className="space-y-2">
                      {checklist.map((item, idx) => (
                        <div key={idx} className="flex items-start justify-between gap-3 rounded-lg border px-3 py-2" style={{ borderColor: "var(--cmms-border)" }}>
                          <div className="min-w-0">
                            <p className="text-sm font-semibold">{item.task || item.description}</p>
                            <p className="text-xs" style={{ color: "var(--cmms-text-muted)" }}>
                              {item.type || item.item_type} · {item.status || "ยังไม่ตรวจ"}
                              {item.value ? ` · ค่า: ${item.value}` : ""}
                              {item.note ? ` · ${item.note}` : ""}
                            </p>
                          </div>
                          {item.status === "fail" ? (
                            <XCircle size={16} style={{ color: "var(--cmms-danger)" }} aria-hidden="true" />
                          ) : item.status === "pass" || item.status === "ok" ? (
                            <CheckCircle2 size={16} style={{ color: "var(--cmms-success)" }} aria-hidden="true" />
                          ) : null}
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </Card>

              {pm.notes && (
                <Card padding={0}>
                  <div className="p-5">
                    <h2 className="mb-2 flex items-center gap-2 font-bold"><FileText size={16} strokeWidth={1.75} aria-hidden="true" />หมายเหตุ</h2>
                    <p className="whitespace-pre-line text-sm" style={{ color: "var(--cmms-text-secondary)" }}>{pm.notes}</p>
                  </div>
                </Card>
              )}

              {(pm.operator_signature || pm.reviewer_signature) && (
                <Card padding={0}>
                  <div className="grid grid-cols-2 gap-4 p-5">
                    {pm.operator_signature && (
                      <div>
                        <p className="mb-1 text-sm font-semibold">ลายเซ็นผู้ปฏิบัติงาน</p>
                        <img loading="lazy" decoding="async" src={pm.operator_signature} alt="ลายเซ็นผู้ปฏิบัติงาน" width={280} height={90} className="cmms-img-signature rounded border bg-white" style={{ borderColor: "var(--cmms-border)" }} />
                      </div>
                    )}
                    {pm.reviewer_signature && (
                      <div>
                        <p className="mb-1 text-sm font-semibold">ลายเซ็นผู้ตรวจทาน</p>
                        <img loading="lazy" decoding="async" src={pm.reviewer_signature} alt="ลายเซ็นผู้ตรวจทาน" width={280} height={90} className="cmms-img-signature rounded border bg-white" style={{ borderColor: "var(--cmms-border)" }} />
                      </div>
                    )}
                  </div>
                </Card>
              )}

              {pm.status !== "completed" && pm.status !== "cancelled" && pm.status !== "skipped" && (
                <div className="flex flex-wrap gap-3">
                  <Button variant="secondary" onClick={() => router.push(`/pm_am/checksheet?plan_id=${pm.id}`)}>
                    <RefreshCcw size={16} strokeWidth={1.75} aria-hidden="true" />ไปทำเช็คชีท
                  </Button>
                </div>
              )}
            </div>
          </div>
        </>
      )}
    </div>
  );
}