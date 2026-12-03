"use client";

import { ModuleGuide } from "@/components/dashboard/module-guide";
import { usePageHero } from "@/lib/i18n";

import { useState, useEffect } from "react";
import { useToast } from "@/components/ToastProvider";
import { Card } from "@astryxdesign/core/Card";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Checkbox } from "@/components/ui/checkbox";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { DetailHeader } from "@/components/layout";
import { swalConfirm } from "@/lib/swal";
import { Spinner } from "@/components/ui/spinner";
import {
  Plus,
  SquarePen,
  Trash2,
  ClipboardList,
  CheckCircle2,
} from "lucide-react";

const FREQ_LABELS: Record<string, string> = {
  daily: "รายวัน", weekly: "รายสัปดาห์", monthly: "รายเดือน",
  quarterly: "รายไตรมาส", yearly: "รายปี", one_time: "ครั้งเดียว",
};

const ITEM_TYPES: { value: string; label: string }[] = [
  { value: "check", label: "ตรวจ (ผ่าน/ไม่ผ่าน)" },
  { value: "yes_no", label: "ใช่/ไม่ใช่" },
  { value: "pass_fail", label: "ผ่าน/ไม่ผ่าน" },
  { value: "numeric", label: "# ตัวเลข (เกณฑ์ min-max)" },
  { value: "measurement", label: "# วัดค่า (บันทึกเป็นข้อมูล)" },
  { value: "text", label: "ข้อความ" },
  { value: "dropdown", label: "ตัวเลือก (dropdown)" },
  { value: "date_time", label: "วัน/เวลา" },
];

const NUMERIC_TYPES = ["numeric", "measurement", "value"];

interface Item {
  id?: number; task: string; topic: string; check_detail: string; check_method: string; type: string;
  standard: string; min_value: string; max_value: string; unit: string;
  options: string; is_required: boolean; photo_required: boolean; remark_required: boolean;
  failure_action: string; pass_criteria: string;
}

export default function InspectionTemplatesPage() {
  const hero = usePageHero("inspections/templates");

  const [templates, setTemplates] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const { showToast } = useToast();

  // form สร้าง/แก้ template
  const [editingId, setEditingId] = useState<number | null>(null);
  const [form, setForm] = useState({ code: "", title: "", category: "", frequency: "daily", description: "" });
  const [items, setItems] = useState<Item[]>([]);

  // สิทธิ์จัดการ Template: บทบาท 1, 2, 6, 7 — null = ยังไม่ทราบ ให้แสดงตามทำเดิม
  const [canManage, setCanManage] = useState<boolean | null>(null);
  useEffect(() => {
    let alive = true;
    fetch("/api/v1/menu_permissions.php?user=1")
      .then((r) => (r.ok ? r.json() : null))
      .then((j) => {
        if (!alive || !j?.user) return;
        setCanManage([1, 2, 6, 7].includes(Number(j.user.role_id || 0)));
      })
      .catch(() => { /* ไม่ทราบบทบาท → ไม่บล็อก UI */ });
    return () => { alive = false; };
  }, []);

  const fetchTemplates = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/v1/inspections.php");
      const json = await res.json();
      if (Array.isArray(json)) setTemplates(json);
    } catch (e) {
      console.error(e);
      setError("ไม่สามารถโหลดรายการ Template ได้");
    }
    setLoading(false);
  };

  useEffect(() => { fetchTemplates(); }, []);

  const flash = (msg: string) => { showToast("info", msg); };

  const resetForm = () => {
    setEditingId(null);
    setForm({ code: "", title: "", category: "", frequency: "daily", description: "" });
    setItems([]);
  };

  const openTemplate = async (t: any) => {
    setEditingId(t.id);
    setForm({ code: t.code, title: t.title, category: t.category || "", frequency: t.frequency || "daily", description: t.description || "" });
    try {
      const res = await fetch(`/api/v1/inspections.php?template=${t.id}`);
      const json = await res.json();
      setItems((json.items || []).map((i: any) => ({
        id: i.id, task: i.task || "", topic: i.topic || "", check_detail: i.check_detail || "", check_method: i.check_method || "", type: i.type, standard: i.standard || "",
        min_value: i.min_value != null ? String(i.min_value) : "", max_value: i.max_value != null ? String(i.max_value) : "",
        unit: i.unit || "",
        options: i.options ? (Array.isArray(i.options) ? i.options.join("\n") : String(i.options)) : "",
        is_required: Number(i.is_required ?? 1) === 1,
        photo_required: Number(i.photo_required ?? 0) === 1,
        remark_required: Number(i.remark_required ?? 0) === 1,
        failure_action: i.failure_action || "",
        pass_criteria: i.pass_criteria || "",
      })));
    } catch { setItems([]); }
  };

  const saveTemplate = async () => {
    if (!form.code.trim() || !form.title.trim()) { setError("กรุณากรอก Code และชื่อ Template"); return; }
    try {
      let tplId = editingId;
      if (editingId) {
        await fetch(`/api/v1/inspections.php?template=${editingId}`, { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify(form) });
      } else {
        const res = await fetch("/api/v1/inspections.php", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(form) });
        const json = await res.json();
        if (!json.success) { setError(json.error || "สร้างไม่สำเร็จ"); return; }
        tplId = json.id;
      }
      // Merge items แบบปลอดภัย (ห้าม DELETE template — จะลบ schedules ที่ผูกอยู่ด้วย!)
      let existing: any[] = [];
      try {
        const res = await fetch(`/api/v1/inspections.php?template=${tplId}`);
        existing = (await res.json()).items || [];
      } catch { /* ignore */ }
      const existingIds = new Set(existing.map((e) => e.id));
      const keepIds = new Set(items.map((it) => it.id).filter(Boolean));
      for (const idx of items.keys()) {
        const it = items[idx];
        const body = JSON.stringify({
          task: it.task || it.topic || "", topic: it.topic || "", check_detail: it.check_detail || "", check_method: it.check_method || "",
          type: it.type, standard: it.standard,
          min_value: it.min_value || null, max_value: it.max_value || null, unit: it.unit, seq: idx,
          options: it.type === "dropdown" ? it.options.split(/\r?\n/).map((s) => s.trim()).filter(Boolean) : null,
          is_required: it.is_required ? 1 : 0,
          photo_required: it.photo_required ? 1 : 0,
          remark_required: it.remark_required ? 1 : 0,
          failure_action: it.failure_action || "",
          pass_criteria: it.pass_criteria || "",
        });
        if (it.id) {
          await fetch(`/api/v1/inspections.php?item=${it.id}`, { method: "PUT", headers: { "Content-Type": "application/json" }, body });
        } else {
          await fetch(`/api/v1/inspections.php?action=item&template=${tplId}`, { method: "POST", headers: { "Content-Type": "application/json" }, body });
        }
      }
      for (const id of existingIds) {
        if (!keepIds.has(id)) {
          await fetch(`/api/v1/inspections.php?item=${id}`, { method: "DELETE" });
        }
      }
      flash(editingId ? "บันทึก Template แล้ว" : "สร้าง Template แล้ว");
      resetForm();
      fetchTemplates();
    } catch (e) {
      console.error(e);
      setError("เกิดข้อผิดพลาดในการบันทึก");
    }
  };

  const deleteTemplate = async (t: any) => {
    if (!(await swalConfirm({ title: `ลบ Template "${t.title}"?`, text: "รอบตรวจที่ผูกอยู่จะถูกลบด้วย", destructive: true, confirmText: "ลบเลย" }))) return;
    try {
      await fetch(`/api/v1/inspections.php?template=${t.id}`, { method: "DELETE" });
      if (editingId === t.id) resetForm();
      flash("ลบ Template แล้ว");
      fetchTemplates();
    } catch { setError("ลบไม่สำเร็จ กรุณาลองใหม่อีกครั้ง"); }
  };

  const updateItem = (idx: number, patch: Partial<Item>) => {
    setItems((prev) => prev.map((it, i) => (i === idx ? { ...it, ...patch } : it)));
  };

  const addItem = () => {
    setItems((prev) => [...prev, { task: "", topic: "", check_detail: "", check_method: "", type: "check", standard: "", min_value: "", max_value: "", unit: "", options: "", is_required: true, photo_required: false, remark_required: false, failure_action: "", pass_criteria: "" }]);
  };

  const removeItem = (idx: number) => {
    setItems((prev) => prev.filter((_, i) => i !== idx));
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center gap-3 py-16">
        <Spinner size={28} />
        <span className="text-[var(--cmms-text-secondary)]">กำลังโหลด Template…</span>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {error && <Alert variant="danger" title="Error" description={error} />}

      {/* Hero */}
      <DetailHeader
        eyebrow={<p className="cmms-eyebrow">INSPECTIONS TEMPLATES · CMMS-TOPPAN</p>}
        title="จัดการ Template ตรวจเช็ค"
        description="สร้างหัวข้อตรวจเช็ครอบ (รายวัน/สัปดาห์/เดือน/ปี) — กำหนดข้อตรวจ ค่าเกณฑ์ และความถี่"
        status={
          <span className="rounded-full bg-[var(--cmms-bg-muted)] px-3 py-1 text-sm text-[var(--cmms-text-secondary)]">
            <ClipboardList size={14} strokeWidth={1.75} aria-hidden="true" className="inline mr-1" /> ครอบคลุม F-EN-07~63
          </span>
        }
        primaryAction={
          editingId === null ? (
            <button
              type="button"
              onClick={() => { setError(null); window.scrollTo({ top: 0, behavior: "smooth" }); }}
              className="cmms-btn-primary inline-flex items-center gap-2 rounded-[var(--cmms-radius)] px-6 py-3 text-sm font-semibold text-white"
            >
              <Plus size={16} strokeWidth={1.75} aria-hidden="true" />
              สร้าง Template ใหม่
            </button>
          ) : undefined
        }
      />

      <ModuleGuide
        name="Template ตรวจเช็ค"
        summary="นิยามหัวข้อตรวจเช็คที่ใช้ซ้ำได้ — ข้อตรวจ ชนิดคำตอบ ค่าเกณฑ์ และความถี่ (รายวัน/สัปดาห์/เดือน/ปี) เพื่อนำไปสร้างรอบตรวจ"
        steps={[
          "สร้าง Template ใหม่ หรือกดแก้ไขจากรายการด้านล่าง",
          "เพิ่มข้อตรวจ: ชนิดคำตอบ (ผ่าน/ไม่ผ่าน, ค่าที่วัดได้, ข้อความ) และเกณฑ์ที่ถือว่าผ่าน",
          "กำหนดความถี่ เพื่อใช้เป็นแม่แบบตอนสร้างรอบตรวจ",
          "บันทึก แล้วไปสร้างรอบจริงที่หน้า “ตรวจเช็ค”",
        ]}
        source="อ่าน/บันทึกผ่าน /api/v1/inspections.php (template และ item)"
        note="การแก้ Template มีผลกับรอบตรวจที่จะสร้างใหม่ — รอบที่สร้างไปแล้วเก็บข้อตรวจตามที่บันทึกไว้ตอนนั้น"
        related={[
          { href: "/inspections", label: "กำหนดการตรวจ" },
          { href: "/inspections/run", label: "ทำรายการตรวจ" },
        ]}
      />
      {/* Form สร้าง/แก้ */}
      {canManage === false ? (
        <Alert
          variant="info"
          title="ดู Template ได้ แต่แก้ไขไม่ได้ในบทบาทของคุณ"
          description="การสร้าง/แก้ไข/ลบ Template สงวนไว้สำหรับหัวหน้างานหรือผู้วางแผน (บทบาท 1, 2, 6, 7) — ติดต่อผู้ดูแลระบบหากต้องแก้ไขข้อตรวจ"
        />
      ) : (
      <Card padding={0}>
        <div className="space-y-4 p-5">
          <div className="flex items-center justify-between">
            <h4 className="font-bold">{editingId ? "แก้ไข Template" : "สร้าง Template ใหม่"}</h4>
            {editingId !== null && (
              <Button variant="secondary" onClick={resetForm}>
                ยกเลิก
              </Button>
            )}
          </div>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Input required label="รหัส Template (เช่น CHK-CCTV-D)" placeholder="CHK-CCTV-D" value={form.code} onChange={(e) => setForm({ ...form, code: e.target.value })} />
            <div className="space-y-1.5">
              <span className="text-sm font-medium text-[var(--cmms-text-primary)]">ความถี่ <span aria-hidden="true">*</span></span>
              <Select value={form.frequency} onValueChange={(v) => setForm({ ...form, frequency: v })}>
                <SelectTrigger aria-label="ความถี่" aria-required="true">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {Object.entries(FREQ_LABELS).map(([value, label]) => (
                    <SelectItem key={value} value={value}>{label}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
          <Input required label="ชื่อ Template (เช่น ใบตรวจเช็ค CCTV ประจำวัน)" placeholder="ใบตรวจเช็ค CCTV ประจำวัน" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} />
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Input label="หมวดหมู่" placeholder="สาธารณูปโภค / เครื่องจักร / ความปลอดภัย…" value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })} />
            <Input label="คำอธิบาย" placeholder="เทียบเอกสาร F-EN-xx…" value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
          </div>

          {/* Items */}
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <h4 className="font-bold">รายการตรวจ ({items.length} ข้อ)</h4>
              <Button variant="secondary" onClick={addItem}>
                <Plus size={14} strokeWidth={1.75} aria-hidden="true" />
                เพิ่มข้อ
              </Button>
            </div>

            {items.length === 0 && (
              <p className="text-sm text-[var(--cmms-text-secondary)]">ยังไม่มีรายการตรวจ — กด &quot;เพิ่มข้อ&quot; เพื่อเริ่ม (ตัวอย่าง: ตรวจสภาพโดยรวม / วัดอุณหภูมิ ≤ 40°C)</p>
            )}

            {items.map((it, idx) => (
              <div key={idx} className="rounded-[10px] border p-3.5" style={{ borderColor: "var(--cmms-border)", backgroundColor: "var(--cmms-bg-muted)" }}>
                <div className="space-y-3">
                  <div className="flex flex-wrap items-start gap-2">
                    <div className="mt-1 flex h-[26px] w-[26px] shrink-0 items-center justify-center rounded-full text-[13px] font-bold" style={{ backgroundColor: "var(--cmms-primary)", color: "white" }}>{idx + 1}</div>
                    <div className="min-w-[220px] flex-1">
                      <Input
                        label="หัวข้อการตรวจสอบ"
                        placeholder="เช่น อุณหภูมิห้องอบ / สภาพทั่วไป"
                        value={it.topic}
                        onChange={(e) => updateItem(idx, { topic: e.target.value, task: e.target.value || it.task })}
                      />
                    </div>
                    <div className="w-[190px]">
                      <div className="space-y-1.5">
                        <span className="sr-only">ประเภท</span>
                        <Select value={it.type} onValueChange={(v) => updateItem(idx, { type: v })}>
                          <SelectTrigger aria-label="ประเภท">
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            {ITEM_TYPES.map((t) => (
                              <SelectItem key={t.value} value={t.value}>{t.label}</SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </div>
                    </div>
                    <button
                      type="button"
                      title="ลบข้อ"
                      aria-label={`ลบข้อที่ ${idx + 1}`}
                      onClick={() => removeItem(idx)}
                      className="inline-flex h-10 w-10 items-center justify-center rounded-lg transition-[background-color,color,box-shadow] duration-300"
                      style={{ background: "var(--cmms-danger-light)", color: "var(--cmms-danger-dark)" }}
                    >
                      <Trash2 size={16} strokeWidth={1.75} aria-hidden="true" />
                    </button>
                  </div>
                  <div className="grid grid-cols-1 gap-2 pl-[34px] sm:grid-cols-2">
                    <Textarea
                      label="รายละเอียดการตรวจสอบ"
                      placeholder="เช่น ตรวจสอบอุณหภูมิแสดงผลและสภาพการทำงานของห้องอบ"
                      value={it.check_detail}
                      onChange={(e) => updateItem(idx, { check_detail: e.target.value })}
                    />
                    <Textarea
                      label="รายละเอียดวิธีการตรวจสอบ"
                      placeholder="เช่น อ่านค่าจากเทอร์โมมิเตอร์/จอแสดงผล เปรียบเทียบเกณฑ์มาตรฐาน และบันทึกผล"
                      value={it.check_method}
                      onChange={(e) => updateItem(idx, { check_method: e.target.value })}
                    />
                  </div>
                  <div className="pl-[34px]">
                    <Input
                      label="ข้อความตรวจ (สรุป/คำสั่งตรวจ)"
                      placeholder="เช่น ตรวจสอบอุณหภูมิห้องอบให้อยู่ในเกณฑ์"
                      value={it.task}
                      onChange={(e) => updateItem(idx, { task: e.target.value })}
                    />
                  </div>
                  {NUMERIC_TYPES.includes(it.type) && (
                    <div className="flex flex-wrap gap-2 pl-[34px]">
                      <div className="w-[160px]">
                        <Input label="เกณฑ์อ้างอิง" placeholder="เช่น อุณหภูมิมอเตอร์" value={it.standard} onChange={(e) => updateItem(idx, { standard: e.target.value })} />
                      </div>
                      <div className="w-[110px]">
                        <Input label="ค่าต่ำสุด" placeholder="ต่ำสุด" value={it.min_value} onChange={(e) => updateItem(idx, { min_value: e.target.value })} />
                      </div>
                      <div className="w-[110px]">
                        <Input label="ค่าสูงสุด" placeholder="สูงสุด" value={it.max_value} onChange={(e) => updateItem(idx, { max_value: e.target.value })} />
                      </div>
                      <div className="w-[90px]">
                        <Input label="หน่วย" placeholder="°C" value={it.unit} onChange={(e) => updateItem(idx, { unit: e.target.value })} />
                      </div>
                    </div>
                  )}
                  {it.type === "dropdown" && (
                    <div className="pl-[34px]">
                      <Textarea
                        label="ตัวเลือก (บรรทัดละ 1 ตัวเลือก)"
                        placeholder={"ตัวอย่าง:\nปกติ\nผิดปกติ (จุดหลอดไฟแดง)"}
                        value={it.options}
                        onChange={(e) => updateItem(idx, { options: e.target.value })}
                      />
                    </div>
                  )}
                  <div className="flex flex-wrap items-center gap-x-5 gap-y-2 pl-[34px] pt-1">
                    <label className="flex items-center gap-2 text-sm" style={{ color: "var(--cmms-text-secondary)" }}>
                      <Checkbox checked={it.is_required} onCheckedChange={(v) => updateItem(idx, { is_required: v === true })} />
                      จําเป็นต้องตอบ
                    </label>
                    <label className="flex items-center gap-2 text-sm" style={{ color: "var(--cmms-text-secondary)" }}>
                      <Checkbox checked={it.photo_required} onCheckedChange={(v) => updateItem(idx, { photo_required: v === true })} />
                      ต้องถ่ายรูปหลักฐาน
                    </label>
                    <label className="flex items-center gap-2 text-sm" style={{ color: "var(--cmms-text-secondary)" }}>
                      <Checkbox checked={it.remark_required} onCheckedChange={(v) => updateItem(idx, { remark_required: v === true })} />
                      ต้องระบุหมายเหตุ
                    </label>
                    <div className="w-[180px]">
                      <div className="space-y-1.5">
                        <span className="sr-only">การจัดการเมื่อไม่ผ่าน</span>
                        <Select value={it.failure_action || "none"} onValueChange={(v) => updateItem(idx, { failure_action: v === "none" ? "" : v })}>
                          <SelectTrigger aria-label="การจัดการเมื่อไม่ผ่าน">
                            <SelectValue placeholder="ผลเมื่อไม่ผ่าน…" />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="none">ผลเมื่อไม่ผ่าน: ปกติ</SelectItem>
                            <SelectItem value="critical">วิกฤต (หยุดเครื่อง/สร้างงานด่วน)</SelectItem>
                          </SelectContent>
                        </Select>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            ))}
          </div>

          <div className="flex gap-2">
            <Button onClick={saveTemplate}>
              <CheckCircle2 size={16} strokeWidth={1.75} aria-hidden="true" />
              {editingId ? "บันทึก Template" : "สร้าง Template"}
            </Button>
          </div>
        </div>
      </Card>
      )}

      {/* รายการ templates */}
      <div className="space-y-3">
        <h4 className="font-bold">Template ทั้งหมด ({templates.length})</h4>
        {templates.length === 0 && (
          <Card padding={0}>
            <div className="p-5">
              <p className="text-[var(--cmms-text-secondary)]">ยังไม่มี Template — สร้างชุดแรกเพื่อเริ่มใช้งาน เช่น &quot;ใบตรวจเช็ค CCTV ประจำวัน&quot; (F-EN-49)</p>
            </div>
          </Card>
        )}
        {templates.map((tpl) => (
          <Card padding={0} key={tpl.id}>
            <div className="flex flex-wrap items-center justify-between gap-3 p-4">
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[10px]" style={{ backgroundColor: "var(--cmms-bg-wash)", color: "var(--cmms-primary)" }}>
                  <ClipboardList size={20} strokeWidth={1.75} aria-hidden="true" />
                </div>
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-bold">{tpl.title}</span>
                    <span className="cmms-andon-chip" style={{ background: "var(--cmms-primary-light)", color: "var(--cmms-primary-hover)" }}>{tpl.code}</span>
                    <span className="cmms-andon-chip" style={{ background: "var(--cmms-bg-muted)", color: "var(--cmms-text-muted)" }}>{FREQ_LABELS[tpl.frequency] || tpl.frequency}</span>
                    {!tpl.is_active && <span className="cmms-andon-chip" style={{ background: "var(--cmms-bg-muted)", color: "var(--cmms-text-muted)" }}>ปิดใช้งาน</span>}
                  </div>
                  <p className="text-sm text-[var(--cmms-text-secondary)]">
                    {tpl.item_count} รายการตรวจ • {tpl.open_schedules} รอบที่เปิดค้าง{tpl.category ? ` • ${tpl.category}` : ""}
                  </p>
                  {tpl.updated_at && (
                    <p className="text-xs text-[var(--cmms-text-muted)]">
                      แก้ไขล่าสุด: {String(tpl.updated_at).slice(0, 16).replace("T", " ")}
                    </p>
                  )}
                </div>
              </div>
              {canManage !== false && (
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => openTemplate(tpl)}
                  className="inline-flex min-h-10 items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-semibold transition-[background-color,color,box-shadow] duration-300"
                  style={{ background: "var(--cmms-bg-muted)", color: "var(--cmms-text-secondary)" }}
                >
                  <SquarePen size={14} strokeWidth={1.75} aria-hidden="true" />
                  แก้ไข
                </button>
                <button
                  type="button"
                  onClick={() => deleteTemplate(tpl)}
                  className="inline-flex min-h-10 items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-semibold transition-[background-color,color,box-shadow] duration-300"
                  style={{ background: "var(--cmms-danger-light)", color: "var(--cmms-danger-dark)" }}
                >
                  <Trash2 size={14} strokeWidth={1.75} aria-hidden="true" />
                  ลบ
                </button>
              </div>
              )}
            </div>
          </Card>
        ))}
      </div>

    </div>
  );
}
