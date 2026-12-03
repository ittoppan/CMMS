"use client";

import { useState, useEffect } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { usePageHero } from "@/lib/i18n";
import { Card } from "@astryxdesign/core/Card";
import { Table } from "@astryxdesign/core/Table";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Button } from "@/components/ui/button";
import { PageHeader } from "@/components/layout";
import { Alert } from "@/components/ui/alert";
import SuccessDialog from "@/components/SuccessDialog";
import { Checkbox } from "@/components/ui/checkbox";
import { CheckCircle2, Plus, Search, X, Gauge } from "lucide-react";

const FREQ_OPTIONS: { value: string; label: string }[] = [
  { value: "daily", label: "รายวัน" },
  { value: "weekly", label: "รายสัปดาห์" },
  { value: "monthly", label: "รายเดือน" },
  { value: "quarterly", label: "ทุก 3 เดือน" },
  { value: "semi_annual", label: "ทุก 6 เดือน" },
  { value: "yearly", label: "รายปี" },
  { value: "custom", label: "กำหนดเอง (วัน)" },
  { value: "meter_based", label: "ตามมิเตอร์ (Meter-Based)" },
];

const PRIORITY_OPTIONS = ["low", "medium", "high", "urgent"];
const TYPE_OPTIONS = ["single", "group", "usage_based"];
const STATUS_OPTIONS = ["draft", "active", "cancelled"];

type MeterOption = {
  key: string;
  id: number | null;
  name: string;
  unit: string;
  meter_code?: string | null;
  source?: string;
  asset_id?: number;
  asset_label?: string;
  linkable?: boolean;
};

export default function PMPlanFormPage() {
  const hero = usePageHero("pm_am/plans");
  const router = useRouter();
  const params = useSearchParams();
  const editId = params.get("edit") ? Number(params.get("edit")) : 0;

  const [assets, setAssets] = useState<any[]>([]);
  const [users, setUsers] = useState<any[]>([]);
  const [templates, setTemplates] = useState<any[]>([]);

  const [form, setForm] = useState({
    code: "",
    name: "",
    description: "",
    instructions: "",
    priority: "medium",
    estimated_duration_minutes: "",
    start_date: "",
    end_date: "",
    plan_type: "single",
    frequency_type: "monthly",
    frequency_interval: "1",
    meter_unit: "",
    meter_id: "",
    meter_interval: "",
    lead_days: "7",
    reminder_days: "3",
    is_active: 1,
    status: "active",
    responsible_user_id: "",
    department_id: "",
    location_id: "",
  });
  const [assetIds, setAssetIds] = useState<number[]>([]);
  const [templateIds, setTemplateIds] = useState<number[]>([]);
  // อะไหล่ตามแผน (Sage Item Code) — plain row; generate_wo จะ snapshot เป็น Pending Issue
  const [plannedParts, setPlannedParts] = useState<{ sage_item_code: string; item_description: string; unit?: string; qty: number; note?: string }[]>([]);
  const [ppSearch, setPpSearch] = useState("");
  const [ppResults, setPpResults] = useState<any[]>([]);
  const [ppSearching, setPpSearching] = useState(false);

  const [loading, setLoading] = useState(false);
  const [loadErr, setLoadErr] = useState("");
  const [error, setError] = useState("");
  const [submitted, setSubmitted] = useState(false);
  const [meterOptions, setMeterOptions] = useState<MeterOption[]>([]);
  const [metersLoading, setMetersLoading] = useState(false);
  const [meterSchema, setMeterSchema] = useState<{ plan_link_ready?: boolean; register_ready?: boolean } | null>(null);
  const [meterMode, setMeterMode] = useState<string>("");

  useEffect(() => {
    fetch("/api/v1/asset_registry.php")
      .then((r) => r.json())
      .then((j) => { if (Array.isArray(j)) setAssets(j); })
      .catch(() => {});
    fetch("/api/v1/index.php?resource=users")
      .then((r) => r.json())
      .then((j) => {
        const list = Array.isArray(j) ? j : Array.isArray(j?.data) ? j.data : [];
        setUsers(list);
      })
      .catch(() => {});
    fetch("/api/v1/checklist_templates.php")
      .then((r) => r.json())
      .then((j) => { if (j?.status === "success" && Array.isArray(j.data)) setTemplates(j.data); })
      .catch(() => {});
  }, []);

  // โหมดแก้ไข — โหลดข้อมูลแผนเดิม
  useEffect(() => {
    if (!editId) return;
    (async () => {
      try {
        const res = await fetch(`/api/v1/pm_plans.php?id=${editId}`, { credentials: "include" });
        const j = await res.json();
        if (j?.status !== "success" || !j.data) { setLoadErr(j?.error || "โหลดแผนไม่สำเร็จ"); return; }
        const p = j.data;
        setForm({
          code: p.code || "",
          name: p.name || "",
          description: p.description || "",
          instructions: p.instructions || "",
          priority: p.priority || "medium",
          estimated_duration_minutes: p.estimated_duration_minutes != null ? String(p.estimated_duration_minutes) : "",
          start_date: p.start_date || "",
          end_date: p.end_date || "",
          plan_type: p.plan_type || "single",
          frequency_type: p.frequency_type || "monthly",
          frequency_interval: String(p.frequency_interval || 1),
          meter_unit: p.meter_unit || "",
          meter_id: p.meter_id != null && p.meter_id !== "" ? String(p.meter_id) : "",
          meter_interval: p.meter_interval != null ? String(p.meter_interval) : "",
          lead_days: String(p.lead_days ?? 7),
          reminder_days: String(p.reminder_days ?? 3),
          is_active: p.is_active === 1 ? 1 : 0,
          status: p.status || "active",
          responsible_user_id: p.responsible_user_id ? String(p.responsible_user_id) : "",
          department_id: p.department_id ? String(p.department_id) : "",
          location_id: p.location_id ? String(p.location_id) : "",
        });
        setAssetIds((p.assets || []).map((a: any) => a.id));
        setTemplateIds((p.templates || []).map((t: any) => t.id));
        setPlannedParts((p.planned_parts || []).map((x: any) => ({
          sage_item_code: x.sage_item_code || "",
          item_description: x.item_description || "",
          unit: x.unit || "",
          qty: Number(x.qty) || 1,
          note: x.note || "",
        })));
      } catch {
        setLoadErr("ไม่สามารถเชื่อมต่อระบบได้ กรุณาลองใหม่อีกครั้ง");
      }
    })();
  }, [editId]);

  const isMeter = form.frequency_type === "meter_based";

  useEffect(() => {
    if (!isMeter) {
      setMeterOptions([]);
      setMetersLoading(false);
      setMeterSchema(null);
      setMeterMode("");
      return;
    }
    if (assetIds.length === 0) {
      setMeterOptions([]);
      setMeterSchema(null);
      setMeterMode("");
      return;
    }
    let cancelled = false;
    setMetersLoading(true);
    (async () => {
      try {
        const results = await Promise.all(
          assetIds.map(async (aid) => {
            try {
              const res = await fetch(`/api/v1/asset_meters.php?asset_id=${aid}`, { credentials: "include" });
              const j = await res.json();
              return { aid, j };
            } catch {
              return { aid, j: null };
            }
          })
        );
        if (cancelled) return;
        const map = new Map();
        let schema = null;
        let mode = "";
        for (const { aid, j } of results) {
          if (!j) continue;
          if (!schema && j.schema) schema = j.schema;
          if (!mode && j.mode) mode = j.mode;
          const a = assets.find((x) => Number(x.id) === Number(aid));
          const assetLabel = a ? `${a.code || a.id} - ${a.name || ""}`.trim() : `Asset #${aid}`;
          const items = Array.isArray(j.items) ? j.items : [];
          for (const it of items) {
            const idNum = it?.id != null && it?.id !== "" ? Number(it.id) : null;
            const hasRealId = typeof idNum === "number" && Number.isFinite(idNum) && idNum > 0;
            const key = hasRealId ? `id:${idNum}` : String(it?.legacy_key || `u:${(it?.unit || it?.name || aid)}`);
            if (map.has(key)) continue;
            const unit = String(it?.unit || "").trim();
            const name = String(it?.name || it?.meter_code || (unit ? `มิเตอร์ (${unit})` : "มิเตอร์")).trim();
            map.set(key, {
              key,
              id: hasRealId ? idNum : null,
              name,
              unit,
              meter_code: it?.meter_code || null,
              source: it?.source || j.mode || "",
              asset_id: aid,
              asset_label: assetLabel,
              linkable: !!(hasRealId && schema?.plan_link_ready),
            });
          }
        }
        const opts = Array.from(map.values()).map((o) => ({ ...o, linkable: !!(o.id && schema?.plan_link_ready) }));
        setMeterOptions(opts);
        setMeterSchema(schema);
        setMeterMode(mode);
      } finally {
        if (!cancelled) setMetersLoading(false);
      }
    })();
    return () => { cancelled = true; };
  }, [isMeter, assetIds.join(","), assets]);

  const toggleAsset = (id: number) =>
    setAssetIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));

  const toggleTemplate = (id: number) =>
    setTemplateIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));

  // ค้นหา Item ใน Sage 300 (debounce) สำหรับอะไหล่ตามแผน
  useEffect(() => {
    const q = ppSearch.trim();
    if (!q) { setPpResults([]); return; }
    setPpSearching(true);
    const t = setTimeout(async () => {
      try {
        const res = await fetch(`/api/v1/sage_items.php?q=${encodeURIComponent(q)}`, { credentials: "include" });
        const j = await res.json();
        setPpResults(Array.isArray(j.items) ? j.items : []);
      } catch {
        setPpResults([]);
      }
      setPpSearching(false);
    }, 400);
    return () => clearTimeout(t);
  }, [ppSearch]);

  const addPlannedPart = (item: any, qty = 1) => {
    if (!item?.item_no) return;
    setPlannedParts(prev => {
      const ex = prev.find((x) => x.sage_item_code.toLowerCase() === String(item.item_no).toLowerCase());
      if (ex) return prev.map((x) => (x.sage_item_code.toLowerCase() === String(item.item_no).toLowerCase() ? { ...x, qty: x.qty + qty } : x));
      return [...prev, { sage_item_code: item.item_no, item_description: item.description || "", unit: item.unit || "", qty }];
    });
    setPpSearch("");
    setPpResults([]);
  };

  const removePlannedPart = (i: number) => setPlannedParts(prev => prev.filter((_, idx) => idx !== i));
  const setPlannedQty = (i: number, qty: number) =>
    setPlannedParts(prev => prev.map((x, idx) => (idx === i ? { ...x, qty: Math.max(1, qty || 1) } : x)));

  const handleSubmit = async () => {
    if (!form.code.trim() || !form.name.trim()) {
      setError("กรุณาระบุรหัสแผน และชื่อแผน");
      return;
    }
    if (assetIds.length === 0) {
      setError("กรุณาเลือกเครื่องจักรอย่างน้อย 1 เครื่อง");
      return;
    }
    const freqIntervalNum = Number(form.frequency_interval);
    if (!isMeter && (!Number.isFinite(freqIntervalNum) || freqIntervalNum < 1)) {
      setError("กรุณาระบุจำนวนรอบ (Interval) ให้ถูกต้อง (อย่างน้อย 1)");
      return;
    }
    if (isMeter) {
      const meterIntervalNum = Number(form.meter_interval);
      if (!form.meter_unit.trim()) {
        setError("แผนแบบตามมิเตอร์ต้องระบุหน่วยมิเตอร์ (เช่น ชั่วโมง, กม., รอบ)");
        return;
      }
      if (!form.meter_interval || !Number.isFinite(meterIntervalNum) || meterIntervalNum <= 0) {
        setError("แผนแบบตามมิเตอร์ต้องระบุช่วงตามมิเตอร์ (meter interval) มากกว่า 0");
        return;
      }
    }
    setLoading(true);
    setError("");
    try {
      const linkMeterId = isMeter && meterSchema?.plan_link_ready && form.meter_id && Number(form.meter_id) > 0 ? Number(form.meter_id) : null;
      const body: any = {
        ...form,
        frequency_interval: Number(form.frequency_interval) || 1,
        estimated_duration_minutes: form.estimated_duration_minutes ? Number(form.estimated_duration_minutes) : null,
        meter_interval: isMeter && form.meter_interval ? Number(form.meter_interval) : null,
        responsible_user_id: form.responsible_user_id ? Number(form.responsible_user_id) : null,
        department_id: form.department_id ? Number(form.department_id) : null,
        location_id: form.location_id ? Number(form.location_id) : null,
        asset_ids: assetIds,
        template_ids: templateIds,
        planned_parts: plannedParts,
        is_active: form.is_active,
      };
      if (linkMeterId) body.meter_id = linkMeterId; else delete body.meter_id;
      const url = editId ? `/api/v1/pm_plans.php?id=${editId}` : "/api/v1/pm_plans.php";
      const res = await fetch(url, {
        method: editId ? "PUT" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const j = await res.json();
      if (j.success || j.id) {
        setSubmitted(true);
      } else {
        setError(j.error || "บันทึกไม่สำเร็จ");
      }
    } catch {
      setError("ไม่สามารถเชื่อมต่อระบบได้ กรุณาลองอีกครั้ง");
    } finally {
      setLoading(false);
    }
  };

  if (submitted) {
    return (
      <SuccessDialog
        title={editId ? "บันทึกแผนเรียบร้อย" : "สร้างแผน PM สำเร็จ!"}
        message={<>แผน <strong>{form.name}</strong> ({form.code}) ถูกบันทึกแล้ว</>}
        primaryLabel="ไปหน้ารายการแผน"
        onPrimary={() => router.push("/pm_am/plans")}
        onBackdrop={() => router.push("/pm_am/plans")}
      />
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow={<p className="cmms-eyebrow">PM PLAN · CMMS-TOPPAN</p>}
        title={editId ? "แก้ไขแผนบำรุงรักษา" : "สร้างแผนบำรุงรักษาใหม่"}
        description="กำหนดแผน Preventive Maintenance แบบแม่แบบ — สร้างรอบอัตโนมัติตามความถี่"
      />

      <Card padding={0}>
        <div className="mx-auto max-w-[720px] space-y-5 p-6">
          {loadErr && <Alert variant="danger" description={loadErr} />}
          {error && <Alert variant="danger" description={error} />}

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Input required label="รหัสแผน (PM Code)" placeholder="เช่น PM-PUMP-001" value={form.code}
              onChange={(e) => setForm({ ...form, code: e.target.value })} />
            <Input required label="ชื่อแผน" placeholder="เช่น ตรวจเช็คปั๊มน้ำประจำเดือน" value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })} />
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div className="space-y-1.5">
              <span className="text-sm font-medium text-[var(--cmms-text-primary)]">ประเภทแผน</span>
              <Select value={form.plan_type} onValueChange={(v) => setForm({ ...form, plan_type: v })}>
                <SelectTrigger aria-label="ประเภทแผน"><SelectValue /></SelectTrigger>
                <SelectContent>
                  {TYPE_OPTIONS.map((o) => (
                    <SelectItem key={o} value={o}>{o === "single" ? "เครื่องเดียว" : o === "group" ? "กลุ่มเครื่อง" : "ตามการใช้งาน"}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <span className="text-sm font-medium text-[var(--cmms-text-primary)]">ความเร่งด่วน</span>
              <Select value={form.priority} onValueChange={(v) => setForm({ ...form, priority: v })}>
                <SelectTrigger aria-label="ความเร่งด่วน"><SelectValue /></SelectTrigger>
                <SelectContent>
                  {PRIORITY_OPTIONS.map((o) => (
                    <SelectItem key={o} value={o}>{o === "low" ? "ต่ำ" : o === "medium" ? "กลาง" : o === "high" ? "สูง" : "ฉุกเฉิน"}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <Input label="ระยะเวลาโดยประมาณ (นาที)" type="number" min={0} placeholder="เช่น 60" value={form.estimated_duration_minutes}
              onChange={(e) => setForm({ ...form, estimated_duration_minutes: e.target.value })} />
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div className="space-y-1.5">
              <span className="text-sm font-medium text-[var(--cmms-text-primary)]">ความถี่ *</span>
              <Select value={form.frequency_type} onValueChange={(v) => setForm({ ...form, frequency_type: v })}>
                <SelectTrigger aria-label="ความถี่" aria-required="true"><SelectValue /></SelectTrigger>
                <SelectContent>
                  {FREQ_OPTIONS.map((o) => (
                    <SelectItem key={o.value} value={o.value}>{o.label}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <Input required label={isMeter ? "ช่วงตามมิเตอร์ (ทุกกี่หน่วย)" : "จำนวนรอบ (Interval)"}
              type="number" min={1} step={isMeter ? "any" : 1} value={isMeter ? (form.meter_interval || "") : form.frequency_interval}
              onChange={(e) => isMeter
                ? setForm({ ...form, meter_interval: e.target.value })
                : setForm({ ...form, frequency_interval: e.target.value })} />
            {isMeter && (
              <div className="space-y-3 sm:col-span-2">
                <div className="space-y-2">
                  <span className="text-sm font-medium text-[var(--cmms-text-primary)]">ลิงก์มิเตอร์จากทะเบียน/รายการที่เตรียมไว้ (ถ้ามี)</span>
                  {assetIds.length === 0 ? (
                    <p className="text-xs text-[var(--cmms-text-muted)]">เลือกเครื่องจักรในแผนก่อนเพื่อโหลดรายการมิเตอร์ของเครื่อง</p>
                  ) : metersLoading ? (
                    <p className="text-xs text-[var(--cmms-text-muted)]">กำลังโหลดรายการมิเตอร์…</p>
                  ) : meterOptions.length === 0 ? (
                    <p className="text-xs text-[var(--cmms-text-muted)]">ยังไม่พบรายการมิเตอร์ — สามารถระบุหน่วยมิเตอร์ด้านล่างเพื่อใช้งานแบบ fallback ได้</p>
                  ) : (
                    <Select
                      value={form.meter_id ? ("id:" + form.meter_id) : (meterOptions.find(o => !o.id && o.unit && o.unit === form.meter_unit)?.key || "__manual__")}
                      onValueChange={(v) => {
                        if (v === "__manual__") { setForm({ ...form, meter_id: "" }); return; }
                        const opt = meterOptions.find((o) => o.key === v);
                        if (!opt) return;
                        setForm({ ...form, meter_id: opt.linkable && opt.id ? String(opt.id) : "", meter_unit: opt.unit || form.meter_unit });
                      }}
                    >
                      <SelectTrigger aria-label="เลือกมิเตอร์"><SelectValue placeholder="เลือกมิเตอร์จากทะเบียน/รายการ…" /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value="__manual__">ไม่ลิงก์ (ระบุหน่วยเอง / fallback)</SelectItem>
                        {meterOptions.map((o) => (
                          <SelectItem key={o.key} value={o.key}>
                            {(o.meter_code ? o.meter_code + " · " : "")}{o.name}{o.unit ? " (" + o.unit + ")" : ""}{o.asset_label ? " — " + o.asset_label : ""}{o.linkable ? " · พร้อมผูก meter_id" : (o.id ? " · ทะเบียน (รอ schema)" : " · ข้อมูลเดิม/fallback")}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  )}
                  <p className="text-xs text-[var(--cmms-text-muted)]">
                    {meterSchema?.plan_link_ready
                      ? "schema พร้อมผูก meter_id — เมื่อเลือกมิเตอร์ทะเบียน ระบบจะส่ง meter_id พร้อมคง meter_unit เป็น fallback"
                      : "ก่อน migration: ยังไม่ผูก meter_id ลงแผนถาวร ระบบจะใช้ meter_unit/ข้อมูลเดิม (fallback) และส่ง meter_id เมื่อ schema พร้อม"}
                    {meterMode ? ` (โหมด: ${meterMode === "registered" ? "ทะเบียน" : "สังเคราะห์จากข้อมูลเดิม"})` : ""}
                  </p>
                </div>

                <span className="text-sm font-medium text-[var(--cmms-text-primary)]">ประเภทมิเตอร์ (preset) / หน่วย</span>
                <div className="flex flex-wrap gap-2">
                  {[{label:"มิเตอร์ไฟฟ้า",unit:"kWh"},{label:"มิเตอร์น้ำ",unit:"m³"},{label:"ชั่วโมงเดินเครื่อง",unit:"ชั่วโมง"}].map((p)=>(
                    <Button key={p.unit} type="button" variant={form.meter_unit===p.unit?"primary":"secondary"} size="sm" onClick={()=>setForm({...form, meter_unit:p.unit, meter_id: ""})}>{p.label} ({p.unit})</Button>
                  ))}
                  <Button type="button" variant={!["kWh","m³","ชั่วโมง"].includes(form.meter_unit)?"ghost":"secondary"} size="sm" onClick={()=>setForm({...form, meter_unit:"", meter_id: ""})}>กำหนดเอง</Button>
                </div>
                <Input required label="หน่วยมิเตอร์" placeholder="เช่น kWh, m³, ชั่วโมง, กม., รอบ" value={form.meter_unit}
                  onChange={(e) => setForm({ ...form, meter_unit: e.target.value, meter_id: "" })}
                  hint="ใช้จับคู่ค่าบันทึกมิเตอร์ของเครื่อง (parameter/หน่วย) และเป็น fallback เสมอ — แนะนำ ไฟฟ้า kWh, น้ำ m³" />
                {form.meter_id && meterSchema?.plan_link_ready && (
                  <p className="text-xs flex items-center gap-1" style={{ color: "var(--cmms-success, #059669)" }}><Gauge size={13} aria-hidden="true" />จะส่ง meter_id #{form.meter_id} พร้อม meter_unit เมื่อบันทึก</p>
                )}
              </div>
            )}
          </div>

          {isMeter ? (
            <div className="rounded-[10px] border p-3 text-sm" style={{ borderColor: "var(--cmms-info, #0284c7)", background: "var(--cmms-info-light, #e0f2fe)" }}>
              แผนแบบตามมิเตอร์ (Meter/CBM) — รวมมิเตอร์น้ำ/ไฟ: การถึงกำหนดขึ้นกับค่ามิเตอร์ที่บันทึกเทียบ baseline/ช่วงที่กำหนด ต้องระบุหน่วยและช่วงให้ถูกต้อง (ไฟฟ้าแนะนำ kWh, น้ำแนะนำ m³) และบันทึกค่ามิเตอร์ของเครื่องสม่ำเสมอโดยใช้หน่วย/พารามิเตอร์ให้ตรงกัน
            </div>
          ) : form.frequency_type === "custom" ? (
            <div className="rounded-[10px] border p-3 text-sm" style={{ borderColor: "var(--cmms-border)", background: "var(--cmms-bg-wash)" }}>
              ความถี่แบบกำหนดเอง: ระบบตีความ interval เป็นจำนวนวันต่อรอบ (เช่น interval = 10 คือทุก 10 วัน)
            </div>
          ) : null}

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Input label="วันเริ่มแผน" type="date" value={form.start_date}
              onChange={(e) => setForm({ ...form, start_date: e.target.value })} />
            <Input label="วันสิ้นสุดแผน (เว้นว่าง = ต่อเนื่อง)" type="date" value={form.end_date}
              onChange={(e) => setForm({ ...form, end_date: e.target.value })} />
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <span className="text-sm font-medium text-[var(--cmms-text-primary)]">ผู้รับผิดชอบ (Responsible)</span>
              <Select value={form.responsible_user_id || "__none__"} onValueChange={(v) => setForm({ ...form, responsible_user_id: v === "__none__" ? "" : v })}>
                <SelectTrigger aria-label="ผู้รับผิดชอบ"><SelectValue placeholder="เลือกผู้รับผิดชอบ…" /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="__none__">ไม่ระบุ</SelectItem>
                  {users.map((u) => (
                    <SelectItem key={u.id} value={String(u.id)}>{u.full_name || u.username || `#${u.id}`}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <span className="text-sm font-medium text-[var(--cmms-text-primary)]">สถานะ</span>
              <Select value={form.status} onValueChange={(v) => setForm({ ...form, status: v })}>
                <SelectTrigger aria-label="สถานะ"><SelectValue /></SelectTrigger>
                <SelectContent>
                  {STATUS_OPTIONS.map((o) => (
                    <SelectItem key={o} value={o}>{o === "draft" ? "ร่าง (Draft)" : o === "active" ? "เปิดใช้งาน (Active)" : "ยกเลิก (Cancelled)"}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          <Textarea label="ขั้นตอน / คำแนะนำ (Instructions)" rows={4} placeholder="ขั้นตอนการตรวจเช็ค คำแนะนำความปลอดภัย มาตรฐานที่ต้องปฏิบัติ…"
            value={form.instructions}
            onChange={(e) => setForm({ ...form, instructions: e.target.value })} />
          <Textarea label="รายละเอียด (Description)" rows={2} placeholder="รายละเอียดเพิ่มเติมของแผน"
            value={form.description}
            onChange={(e) => setForm({ ...form, description: e.target.value })} />

          {/* ── เลือกเครื่องจักร ── */}
          <div className="space-y-2 border-t pt-4" style={{ borderColor: "var(--cmms-border)" }}>
            <p className="font-bold">เครื่องจักรในแผน * ({assetIds.length} เครื่อง)</p>
            <div className="grid max-h-[220px] gap-1.5 overflow-y-auto rounded-[10px] border p-2"
              style={{ gridTemplateColumns: "repeat(auto-fill, minmax(200px, 1fr))", borderColor: "var(--cmms-border)" }}>
              {assets.map((a) => {
                const checked = assetIds.includes(a.id);
                return (
                  <span key={a.id} className="flex items-center gap-2 rounded-lg px-2 py-1.5"
                    style={{ background: checked ? "var(--cmms-primary-wash)" : "transparent" }}>
                    <Checkbox checked={checked} aria-label={`เครื่องจักร: ${a.code} - ${a.name}`} onCheckedChange={() => toggleAsset(a.id)} />
                    <span className={`truncate text-sm ${checked ? "font-semibold" : ""}`}>{a.code} - {a.name}</span>
                  </span>
                );
              })}
              {assets.length === 0 && <p className="text-sm text-[var(--cmms-text-muted)]">ยังไม่มีเครื่องจักรในระบบ</p>}
            </div>
          </div>

          {/* ── เลือก Checklist ── */}
          <div className="space-y-2 border-t pt-4" style={{ borderColor: "var(--cmms-border)" }}>
            <div className="flex items-center justify-between">
              <p className="font-bold">Checklist Templates ({templateIds.length} ชุด)</p>
              <a href="/pm_am/checklists" className="text-sm font-semibold text-[var(--cmms-primary-hover)]">จัดการเทมเพลต →</a>
            </div>
            <div className="grid max-h-[220px] gap-1.5 overflow-y-auto rounded-[10px] border p-2"
              style={{ gridTemplateColumns: "repeat(auto-fill, minmax(220px, 1fr))", borderColor: "var(--cmms-border)" }}>
              {templates.map((tpl) => {
                const checked = templateIds.includes(tpl.id);
                return (
                  <span key={tpl.id} className="flex items-center gap-2 rounded-lg px-2 py-1.5"
                    style={{ background: checked ? "var(--cmms-primary-wash)" : "transparent" }}>
                    <Checkbox checked={checked} aria-label={`Checklist Template: ${tpl.code} - ${tpl.name}`} onCheckedChange={() => toggleTemplate(tpl.id)} />
                    <span className={`truncate text-sm ${checked ? "font-semibold" : ""}`}>{tpl.code} - {tpl.name}</span>
                  </span>
                );
              })}
              {templates.length === 0 && <p className="text-sm text-[var(--cmms-text-muted)]">ยังไม่มี Checklist Template</p>}
            </div>
          </div>

          {/* ── อะไหล่ตามแผน (Sage Item Code) ── */}
          <div className="space-y-2 border-t pt-4" style={{ borderColor: "var(--cmms-border)" }}>
            <div className="flex items-center justify-between">
              <p className="font-bold">อะไหล่ตามแผน ({plannedParts.length} รายการ)</p>
              <span className="text-xs text-[var(--cmms-text-muted)]">
                อ้างอิงด้วย Sage Item Code — เมื่อ generate Work Order จะสร้าง Pending Issue ให้คลังจัดของจริง
              </span>
            </div>

            <div className="relative">
              <Search size={16} strokeWidth={1.75} aria-hidden="true"
                className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
              <input
                className="w-full rounded-lg border border-input bg-card py-2 pl-9 pr-3 text-sm outline-none transition-colors placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/30"
                placeholder="ค้นหา Item Code / ชื่ออะไหล่ใน Sage 300 (เช่น SUP001 · O-RING) และกด + เพื่อเพิ่ม…"
                value={ppSearch}
                onChange={(e) => setPpSearch(e.target.value)}
                enterKeyHint="search"
                aria-label="ค้นหาอะไหล่ตามแผน"
              />
            </div>

            {ppSearching ? (
              <p className="text-xs text-[var(--cmms-text-muted)]">กำลังค้นหาบน Sage 300…</p>
            ) : ppResults.length > 0 ? (
                             <div className="overflow-x-auto rounded-[10px] border" style={{ borderColor: "var(--cmms-border)" }}>
                 <Table className="w-full min-w-[480px] text-sm">
                  <tbody className="divide-y" style={{ borderColor: "var(--cmms-border)" }}>
                    {ppResults.map((it) => (
                      <tr key={it.item_no}>
                        <td className="px-3 py-2">
                          <span className="font-mono text-xs font-semibold">{it.item_no}</span>
                          <div className="text-xs text-[var(--cmms-text-muted)]">
                            {it.description} ({it.unit})
                          </div>
                        </td>
                        <td className="px-3 py-2 text-right">
                          <span className={`mr-2 text-xs font-bold ${Number(it.available) > 0 ? "text-emerald-600" : "text-[var(--cmms-danger)]"}`}>
                            คงเหลือ {Number(it.available).toLocaleString("th-TH")}
                          </span>
                          <button
                            type="button"
                            onClick={() => addPlannedPart(it)}
                            className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-semibold"
                            style={{ background: "var(--cmms-primary-wash)", color: "var(--cmms-primary-hover)" }}
                          >
                            <Plus className="w-3.5 h-3.5" aria-hidden="true" /> เพิ่ม 1
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </Table>
              </div>
            ) : ppSearch.trim() ? (
              <p className="text-xs text-[var(--cmms-text-muted)]">ไม่พบรายการ "{ppSearch.trim()}" — Sage 300 ไม่พร้อมจะแสดงผลจากแคชเท่านั้น</p>
            ) : null}

            {plannedParts.length > 0 && (
              <div className="overflow-x-auto rounded-[10px] border" style={{ borderColor: "var(--cmms-border)" }}>
                <Table className="w-full text-sm">
                  <thead>
                    <tr className="border-b text-left text-xs uppercase text-[var(--cmms-text-muted)]" style={{ borderColor: "var(--cmms-border)" }}>
                      <th scope="col" className="py-2 pl-3 pr-2 font-semibold">Item Code</th>
                      <th scope="col" className="py-2 pr-2 font-semibold">รายการ</th>
                      <th scope="col" className="py-2 pr-2 text-right font-semibold">จำนวน</th>
                      <th scope="col" className="py-2 pr-2 font-semibold">หน่วย</th>
                      <th scope="col" className="py-2 pr-3 text-right font-semibold">ลบ</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y" style={{ borderColor: "var(--cmms-border)" }}>
                    {plannedParts.map((p, i) => (
                      <tr key={`${p.sage_item_code}-${i}`}>
                        <td className="py-2 pl-3 pr-2 font-mono text-xs font-semibold">{p.sage_item_code}</td>
                        <td className="py-2 pr-2">{p.item_description || "-"}</td>
                        <td className="py-2 pr-2 text-right">
                          <input
                            aria-label={`จำนวนอะไหล่ ${p.sage_item_code}`}
                            type="number" min={1}
                            className="w-20 rounded-lg border px-2 py-1 text-right text-sm"
                            style={{ borderColor: "var(--cmms-border)" }}
                            value={p.qty}
                            onChange={(e) => setPlannedQty(i, Number(e.target.value))}
                          />
                        </td>
                        <td className="py-2 pr-2 text-[var(--cmms-text-muted)]">{p.unit || "-"}</td>
                        <td className="py-2 pr-3 text-right">
                          <button type="button" aria-label={`ลบ ${p.sage_item_code}`} onClick={() => removePlannedPart(i)}
                            className="inline-flex items-center rounded-lg p-1.5 text-[var(--cmms-danger)] hover:bg-[var(--cmms-danger-light)]">
                            <X className="w-4 h-4" aria-hidden="true" />
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </Table>
              </div>
            )}
          </div>

          <div className="flex justify-end gap-3 border-t pt-4" style={{ borderColor: "var(--cmms-border)" }}>
            <Button variant="secondary" onClick={() => router.push("/pm_am/plans")}>ยกเลิก</Button>
            <Button disabled={loading} onClick={handleSubmit}>
              {loading ? "กำลังบันทึก…" : editId ? "บันทึกการแก้ไข" : "บันทึกแผนงาน"}
            </Button>
          </div>
        </div>
      </Card>
    </div>
  );
}