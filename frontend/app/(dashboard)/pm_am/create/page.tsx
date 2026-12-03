"use client";

import { ModuleGuide } from "@/components/dashboard/module-guide";
import { usePageHero } from "@/lib/i18n";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { Card } from "@astryxdesign/core/Card";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { PageHeader } from "@/components/layout";
import { Checkbox } from "@/components/ui/checkbox";
import SuccessDialog from "@/components/SuccessDialog";

export default function PMCreatePage() {
  const hero = usePageHero("pm_am/create");

  const router = useRouter();

  const [assets, setAssets] = useState<any[]>([]);
  const [users, setUsers] = useState<any[]>([]);
  const [assetId, setAssetId] = useState("");
  const [assignedTo, setAssignedTo] = useState("");
  const [teamMembers, setTeamMembers] = useState<number[]>([]);
  const [title, setTitle] = useState("");
  const [frequency, setFrequency] = useState("monthly");
  const [frequencyInterval, setFrequencyInterval] = useState("1");
  const [meterUnit, setMeterUnit] = useState("");
  const [meterReading, setMeterReading] = useState("");
  const [isOutsource, setIsOutsource] = useState(false);
  const [outsourceBy, setOutsourceBy] = useState("");
  const [costOutsource, setCostOutsource] = useState("");
  const [description, setDescription] = useState("");
  const [dueDate, setDueDate] = useState("");

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [submitted, setSubmitted] = useState(false);

  useEffect(() => {
    fetch("/api/v1/asset_registry.php")
      .then((res) => res.json())
      .then((json) => {
        if (Array.isArray(json)) setAssets(json);
      })
      .catch((e) => console.error("Failed to load assets", e));

    // ผู้รับผิดชอบ = ผู้ใช้งานที่ active (ช่าง/ผู้ดูแล) — ข้อมูลจริงจาก users
    fetch("/api/v1/index.php?resource=users")
      .then((res) => res.json())
      .then((json) => {
        const list = Array.isArray(json) ? json : Array.isArray(json?.data) ? json.data : [];
        setUsers(list.filter((u: any) => u.is_active !== 0 && u.is_active !== "0"));
      })
      .catch((e) => console.error("Failed to load users", e));
  }, []);

  const handleSubmit = async () => {
    if (!title.trim()) {
      setError("กรุณาระบุชื่องาน PM");
      return;
    }
    if (!assetId) {
      setError("กรุณาเลือกเครื่องจักร");
      return;
    }
    if (!assignedTo) {
      setError("กรุณาเลือกผู้รับผิดชอบ (ช่างที่จะไปทำ PM หน้างาน)");
      return;
    }
    const intervalNum = Number(frequencyInterval || 1);
    if (!Number.isFinite(intervalNum) || intervalNum < 1) {
      setError("จำนวนรอบความถี่ต้องเป็นตัวเลขตั้งแต่ 1 ขึ้นไป");
      return;
    }
    if (frequency === "meter_based" && !meterUnit.trim()) {
      setError("กรุณาระบุหน่วยมิเตอร์สำหรับงาน PM แบบตามมิเตอร์ (เช่น ชั่วโมง, กม., รอบ)");
      return;
    }
    if (isOutsource && !outsourceBy.trim()) {
      setError("กรุณาระบุชื่อบริษัท/ผู้รับเหมาภายนอก");
      return;
    }

    setLoading(true);
    setError("");

    const payload: Record<string, any> = {
      title: title.trim(),
      description: description.trim(),
      asset_id: Number(assetId),
      assigned_to: Number(assignedTo),
      team_ids: teamMembers,
      frequency_type: frequency,
      frequency_interval: Math.floor(intervalNum),
      due_date: dueDate || null,
      status: "pending",
      is_outsource: isOutsource ? 1 : 0,
      outsource_by: isOutsource && outsourceBy.trim() ? outsourceBy.trim() : null,
      cost_outsource: isOutsource ? Number(costOutsource) || 0 : 0,
    };

    if (meterUnit.trim()) payload.meter_unit = meterUnit.trim();
    if (meterReading.trim() !== "") {
      const mr = Number(meterReading);
      if (Number.isFinite(mr)) payload.meter_reading = mr;
    }

    try {
      const res = await fetch("/api/v1/pm_am.php", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const json = await res.json().catch(() => ({}));
      if (res.ok && (json.success || json.id)) {
        setSubmitted(true);
      } else {
        setError(json.error || "เกิดข้อผิดพลาดในการบันทึกแผน PM");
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
        title="สร้างแผน PM สำเร็จ!"
        message={<>แผนซ่อมบำรุง <strong>{title}</strong> ถูกเพิ่มเข้าตารางเรียบร้อยแล้ว</>}
        primaryLabel="กลับไปหน้าตาราง PM"
        onPrimary={() => router.push("/pm_am")}
        onBackdrop={() => router.push("/pm_am")}
      />
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow={<p className="cmms-eyebrow">PM PLAN · CMMS-TOPPAN</p>}
        title="สร้างแผนบำรุงรักษาเครื่องจักร"
        description="กำหนดแผนบำรุงรักษาเชิงป้องกัน (Preventive Maintenance) สำหรับเครื่องจักร"
      />

      <ModuleGuide
        name="สร้างแผน PM"
        summary="สร้างแผนบำรุงรักษาเชิงป้องกันรายเครื่อง — เลือกเครื่อง ความถี่ของรอบ ผู้รับผิดชอบ และรายละเอียดงานบำรุง"
        steps={[
          "เลือกเครื่องจักรจากทะเบียน (รายการมาจาก /api/v1/asset_registry.php)",
          "กำหนดความถี่/รอบและผู้รับผิดชอบ — เลือกผู้รับผิดชอบจากรายชื่อผู้ใช้ที่ใช้งานอยู่",
          "กรอกรายละเอียดงาน/รายการตรวจที่จะใช้ทำเช็คชีท",
          "บันทึกแผน แล้วตรวจผลได้ที่ “ตารางแผน PM” หรือ “ปฏิทินแผน PM”",
        ]}
        source="บันทึกผ่าน /api/v1/pm_am.php — รายชื่อเครื่องจาก /api/v1/asset_registry.php, ผู้ใช้จาก /api/v1/index.php?resource=users"
        note="ต้องมีเครื่องในทะเบียนก่อน — ถ้ายังไม่มี ให้เพิ่มที่เมนู “ทะเบียนเครื่องจักร”"
        related={[
          { href: "/pm_am", label: "ตารางแผน PM" },
          { href: "/pm_am/batch_schedule", label: "สร้างแบบกลุ่ม" },
          { href: "/asset_registry", label: "ทะเบียนเครื่องจักร" },
        ]}
      />
      <Card padding={0}>
        <div className="max-w-[760px] space-y-5 p-6">
          {error && <Alert variant="danger" description={error} />}

          <Input
            required
            label="ชื่องาน PM"
            placeholder="เช่น ตรวจเช็คสายพานมอเตอร์ประจำเดือน"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
          />

          <div className="space-y-1.5">
            <label htmlFor="pm-create-asset" className="text-sm font-medium text-[var(--cmms-text-primary)]">เครื่องจักรเป้าหมาย <span className="text-destructive" aria-hidden="true">*</span></label>
            <Select value={assetId || "__none__"} onValueChange={(v) => setAssetId(v === "__none__" ? "" : v)}>
              <SelectTrigger id="pm-create-asset" aria-label="เครื่องจักรเป้าหมาย" aria-required="true">
                <SelectValue placeholder="เลือกเครื่องจักร…" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="__none__">เลือกเครื่องจักร…</SelectItem>
                {assets.map((a) => (
                  <SelectItem key={a.id} value={String(a.id)}>{`${a.code} - ${a.name}`}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-1.5">
            <label htmlFor="pm-create-assignee" className="text-sm font-medium text-[var(--cmms-text-primary)]">ผู้รับผิดชอบ (ช่าง) <span className="text-destructive" aria-hidden="true">*</span></label>
            <Select value={assignedTo || "__none__"} onValueChange={(v) => setAssignedTo(v === "__none__" ? "" : v)}>
              <SelectTrigger id="pm-create-assignee" aria-label="ผู้รับผิดชอบ" aria-required="true">
                <SelectValue placeholder="เลือกช่างที่รับผิดชอบงาน PM นี้…" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="__none__">เลือกช่างที่รับผิดชอบงาน PM นี้…</SelectItem>
                {users.map((u) => (
                  <SelectItem key={u.id} value={String(u.id)}>{`${u.full_name || u.username || `#${u.id}`}${u.employee_code ? ` (${u.employee_code})` : ""}`}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-1">
            <p className="font-bold">ทีมผู้ปฏิบัติงาน (เลือกเพิ่มได้หลายคน)</p>
            <p className="text-sm text-[var(--cmms-text-secondary)]">ช่างที่เลือกจะเห็นงาน PM นี้ใน &quot;งานของฉัน&quot; — ไม่บังคับ</p>
            <div className="grid max-h-[180px] gap-1.5 overflow-y-auto rounded-[10px] border p-2" style={{ gridTemplateColumns: "repeat(auto-fill, minmax(180px, 1fr))", borderColor: "var(--cmms-border)" }}>
              {users
                .filter((u) => String(u.id) !== assignedTo)
                .map((u) => {
                  const tid = Number(u.id);
                  const checked = teamMembers.includes(tid);
                  return (
                    <span key={u.id} className="flex min-h-10 items-center gap-2 rounded-lg px-2 py-1.5" style={{ background: checked ? "var(--cmms-primary-wash)" : "transparent" }}>
                      <Checkbox
                        checked={checked}
                        aria-label={`ทีมผู้ปฏิบัติงาน: ${u.full_name || u.username || `#${u.id}`}`}
                        onCheckedChange={() => setTeamMembers((prev) => checked ? prev.filter((x) => x !== tid) : [...prev, tid])}
                      />
                      <span className={`text-sm ${checked ? "font-semibold" : ""}`}>{u.full_name || u.username || `#${u.id}`}</span>
                    </span>
                  );
                })}
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <label htmlFor="pm-create-frequency" className="text-sm font-medium text-[var(--cmms-text-primary)]">รอบความถี่ <span className="text-destructive" aria-hidden="true">*</span></label>
              <Select value={frequency} onValueChange={(v) => setFrequency(v)}>
                <SelectTrigger id="pm-create-frequency" aria-label="รอบความถี่" aria-required="true">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="daily">รายวัน</SelectItem>
                  <SelectItem value="weekly">รายสัปดาห์</SelectItem>
                  <SelectItem value="monthly">รายเดือน</SelectItem>
                  <SelectItem value="quarterly">รายไตรมาส (3 เดือน)</SelectItem>
                  <SelectItem value="semi_annual">ทุก 6 เดือน</SelectItem>
                  <SelectItem value="yearly">รายปี</SelectItem>
                  <SelectItem value="custom">กำหนดเอง (ตามวัน)</SelectItem>
                  <SelectItem value="meter_based">ตามมิเตอร์ (ชั่วโมง/รอบ/ระยะทาง)</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <Input
              label={frequency === "meter_based" ? "จำนวนรอบอ้างอิง (วัน) สำหรับกำหนดเบื้องต้น" : "ทุกกี่หน่วย (interval)"}
              type="number"
              min={1}
              value={frequencyInterval}
              onChange={(e) => setFrequencyInterval(e.target.value)}
              hint={frequency === "meter_based" ? "ระบบจะติดตามถึงกำหนดหลักจากค่ามิเตอร์/แผนแม่แบบ กำหนดค่านี้เป็นรอบอ้างอิงตามวันได้หากต้องการ" : "เช่น 1 = ทุก 1 เดือน, 3 = ทุก 3 เดือน (ขึ้นกับความถี่ที่เลือก)"}
            />
          </div>

          {(frequency === "meter_based" || meterUnit || meterReading) && (
            <div className="space-y-3 rounded-[10px] border p-4" style={{ borderColor: "var(--cmms-border)", background: "var(--cmms-bg-wash)" }}>
              <p className="text-sm font-semibold">ข้อมูลตามมิเตอร์{frequency === "meter_based" ? "" : " (ถ้ามี)"}</p>
              <div className="space-y-1.5">
                <span className="text-sm font-medium text-[var(--cmms-text-primary)]">ประเภทมิเตอร์ (preset)</span>
                <div className="flex flex-wrap gap-2">
                  {[
                    { label: "มิเตอร์ไฟฟ้า", unit: "kWh", desc: "หน่วยไฟฟ้าสะสม" },
                    { label: "มิเตอร์น้ำ", unit: "m³", desc: "ปริมาตรน้ำสะสม" },
                    { label: "ชั่วโมงเดินเครื่อง", unit: "ชั่วโมง", desc: "ชั่วโมงการทำงาน" },
                  ].map((p) => (
                    <Button key={p.unit} type="button" variant={meterUnit === p.unit ? "primary" : "secondary"} size="sm" onClick={() => setMeterUnit(p.unit)} title={p.desc}>
                      {p.label} ({p.unit})
                    </Button>
                  ))}
                  <Button type="button" variant={!["kWh","m³","ชั่วโมง"].includes(meterUnit) ? "ghost" : "secondary"} size="sm" onClick={() => setMeterUnit("")}>กำหนดเอง</Button>
                </div>
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                <Input
                  required={frequency === "meter_based"}
                  label="หน่วยมิเตอร์"
                  placeholder="เช่น kWh, m³, ชั่วโมง, กม., รอบ"
                  value={meterUnit}
                  onChange={(e) => setMeterUnit(e.target.value)}
                  hint={frequency === "meter_based" ? "จำเป็น — ใช้จับคู่กับค่าที่บันทึก (parameter/หน่วย). แนะนำ: ไฟฟ้า kWh, น้ำ m³" : "ระบุถ้าต้องการบันทึกค่ามิเตอร์กับรอบนี้ (แนะนำ kWh / m³)"}
                />
                <Input
                  label="ค่ามิเตอร์ baseline/ล่าสุด (ถ้าทราบ)"
                  type="number"
                  step="any"
                  placeholder="เช่น 1250"
                  value={meterReading}
                  onChange={(e) => setMeterReading(e.target.value)}
                  hint="ใช้เป็นค่าตั้งต้นอ้างอิงรอบปัจจุบัน (ถ้ามี) — ควรสอดคล้องกับหน่วยที่เลือก"
                />
              </div>
              <p className="text-xs text-[var(--cmms-text-secondary)]">
                สำหรับ PM ตามมิเตอร์ (รวมมิเตอร์น้ำ/ไฟ) การถึงกำหนดควรยึดค่ามิเตอร์ปัจจุบันเทียบ baseline/รอบตามแผน (CBM) — บันทึกค่ามิเตอร์ของเครื่องจักรสม่ำเสมอ และใช้หน่วย/พารามิเตอร์ให้ตรงกัน
              </p>
            </div>
          )}

          <div className="flex flex-wrap items-center gap-3">
            <span className="inline-flex min-h-10 items-center gap-2">
              <Checkbox checked={isOutsource} aria-label="งานภายนอก (Outsource)" onCheckedChange={(v) => setIsOutsource(v === true)} />
              <span className="text-sm font-semibold">งานภายนอก (Outsource)</span>
            </span>
            <span className="text-sm text-[var(--cmms-text-secondary)]">เปิดเมื่อจ้างบริษัท/ผู้รับเหมาภายนอกมาทำ PM (เช่น ผู้ผลิตเครื่องจักร)</span>
          </div>

          {isOutsource && (
            <div className="space-y-3 rounded-[10px] border p-4" style={{ borderColor: "var(--cmms-border)", background: "var(--cmms-bg-wash)" }}>
              <Input
                required
                label="ชื่อบริษัท/ผู้รับเหมา"
                placeholder="เช่น บริษัท ไฮโดรเทสต์ จำกัด"
                value={outsourceBy}
                onChange={(e) => setOutsourceBy(e.target.value)}
              />
              <Input
                label="ค่าใช้จ่าย (บาท)"
                type="number"
                min={0}
                placeholder="เช่น 25000"
                value={costOutsource}
                onChange={(e) => setCostOutsource(e.target.value)}
              />
            </div>
          )}

          <Textarea
            label="รายละเอียดวิธีตรวจเช็ค / ขอบเขตงาน"
            placeholder="อธิบายขั้นตอนการตรวจเช็คที่ต้องทำ…"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
          />

          <Input
            label={frequency === "meter_based" ? "กำหนดตรวจครั้งแรก (วันที่อ้างอิง)" : "กำหนดการทำครั้งแรก"}
            type="date"
            value={dueDate}
            onChange={(e) => setDueDate(e.target.value)}
            hint={frequency === "meter_based" ? "ใช้เป็นวันอ้างอิง/แผนเบื้องต้นร่วมกับการติดตามตามมิเตอร์" : "วันครบกำหนดของรอบนี้"}
          />

          <div className="flex justify-end gap-3">
            <Button variant="secondary" onClick={() => router.push("/pm_am")}>ยกเลิก</Button>
            <Button disabled={loading} onClick={handleSubmit}>
              {loading ? "กำลังบันทึก…" : "บันทึกแผนงาน"}
            </Button>
          </div>
        </div>
      </Card>
    </div>
  );
}
