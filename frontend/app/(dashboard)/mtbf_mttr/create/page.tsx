"use client";

import { useState, useEffect } from "react";
import { usePageHero } from "@/lib/i18n";
import { useRouter } from "next/navigation";
import { Grid, PageHeader } from "@/components/layout";
import { Card } from "@astryxdesign/core/Card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Alert } from "@/components/ui/alert";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import SuccessDialog from "@/components/SuccessDialog";
import { FormErrorSummary } from "@/components/ui/form-error-summary";
import { focusFirstInvalid, toErrorItems } from "@/lib/form-errors";
import { Plus } from "lucide-react";

const MONTH_OPTIONS = Array.from({ length: 12 }, (_, i) => ({
  value: String(i + 1),
  label: `เดือน ${i + 1} (${["ม.ค.", "ก.พ.", "มี.ค.", "เม.ย.", "พ.ค.", "มิ.ย.", "ก.ค.", "ส.ค.", "ก.ย.", "ต.ค.", "พ.ย.", "ธ.ค."][i]})`,
}));

export default function MtbfMttrCreatePage() {
  const hero = usePageHero("mtbf_mttr/create");

  const router = useRouter();

  const [assets, setAssets] = useState<any[]>([]);
  const [assetId, setAssetId] = useState("");
  const [year, setYear] = useState(String(new Date().getFullYear()));
  const [month, setMonth] = useState(String(new Date().getMonth() + 1));
  const [operatingHours, setOperatingHours] = useState("");
  const [totalFailures, setTotalFailures] = useState("");
  const [totalDowntime, setTotalDowntime] = useState("");

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [submitted, setSubmitted] = useState(false);

  useEffect(() => {
    fetch("/api/v1/asset_registry.php")
      .then(res => res.json())
      .then(json => {
        if (Array.isArray(json)) {
          setAssets(json);
        }
      })
      .catch(e => console.error("Failed to load assets", e));
  }, []);

  const fieldOrder = ["mtbf-asset", "mtbf-year", "mtbf-month"];

  const handleSubmit = async () => {
    const nextErrors: Record<string, string> = {};
    if (!assetId) nextErrors["mtbf-asset"] = "กรุณาเลือกเครื่องจักร/อุปกรณ์";
    if (!year) nextErrors["mtbf-year"] = "กรุณาระบุปี";
    if (!month) nextErrors["mtbf-month"] = "กรุณาเลือกเดือน";
    setFieldErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) {
      focusFirstInvalid(fieldOrder.filter((id) => nextErrors[id]));
      return;
    }
    const hrs = parseFloat(operatingHours) || 0;
    const fails = parseInt(totalFailures, 10) || 0;
    const downtime = parseInt(totalDowntime, 10) || 0;

    const mtbf = fails > 0 ? Math.round((hrs / fails) * 100) / 100 : null;
    const mttr = fails > 0 ? Math.round((downtime / fails) * 100) / 100 : null;

    setLoading(true);
    setError("");

    try {
      const res = await fetch("/api/v1/mtbf_mttr.php", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          asset_id: assetId,
          year: year,
          month: month,
          operating_hours: hrs,
          total_failures: fails,
          total_downtime_minutes: downtime,
          mtbf_hours: mtbf,
          mttr_minutes: mttr,
        }),
      });
      const json = await res.json();
      if (json.success || json.id) {
        setSubmitted(true);
      } else {
        setError(json.error || "เกิดข้อผิดพลาดในการบันทึกข้อมูล (อาจซ้ำกับรอบเดือนเดิม)");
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
        title="บันทึกข้อมูลสำเร็จ!"
        message="ดัชนีชี้วัด MTBF/MTTR ถูกบันทึกเข้าสู่ระบบเรียบร้อยแล้ว"
        primaryLabel="กลับไปหน้ารายการ"
        onPrimary={() => router.push("/mtbf_mttr")}
        onBackdrop={() => router.push("/mtbf_mttr")}
      />
    );
  }

  return (
    <>
      <PageHeader
        breadcrumbs={[
          { label: "หน้าแรก", href: "/dashboard" },
          { label: "MTBF/MTTR", href: "/mtbf_mttr" },
          { label: "บันทึกข้อมูล" },
        ]}
        eyebrow={<p className="cmms-eyebrow">MTBF / MTTR · CMMS-TOPPAN</p>}
        title="บันทึกข้อมูลดัชนีชี้วัด MTBF / MTTR"
        description="บันทึกชั่วโมงการทำงาน จำนวนครั้งที่เสีย และเวลาหยุดซ่อม — ระบบคำนวณ MTBF/MTTR อัตโนมัติ"
      />
      <div className="space-y-6">
        <Card padding={0}>
        <div className="border-b p-5">
          <h2 className="text-base font-semibold text-[var(--cmms-text-primary)]">บันทึกข้อมูล</h2>
          <p className="text-[var(--cmms-text-secondary)]">เลือกเครื่องจักรและรอบเวลา แล้วกรอกตัวเลขการใช้งาน</p>
        </div>
        <div>
          <div className="max-w-[640px] space-y-5">
            <FormErrorSummary items={toErrorItems(fieldErrors, fieldOrder)} />
            {error && (
              <Alert variant="danger" title="เกิดข้อผิดพลาด" description={error} aria-live="assertive" />
            )}

            <div className="space-y-1.5">
              <Label htmlFor="mtbf-asset">
                เครื่องจักร/อุปกรณ์ <span className="text-destructive" aria-hidden="true">*</span>
              </Label>
              <Select
                value={assetId || undefined}
                onValueChange={(v) => {
                  setAssetId(v);
                  if (fieldErrors["mtbf-asset"]) setFieldErrors((s) => ({ ...s, "mtbf-asset": "" }));
                }}
              >
                <SelectTrigger
                  id="mtbf-asset"
                  aria-required="true"
                  aria-invalid={fieldErrors["mtbf-asset"] ? true : undefined}
                  aria-describedby={fieldErrors["mtbf-asset"] ? "mtbf-asset-error" : undefined}
                >
                  <SelectValue placeholder="เลือกเครื่องจักร…" />
                </SelectTrigger>
                <SelectContent>
                  {assets.map((a) => (
                    <SelectItem key={a.id} value={String(a.id)}>
                      {`${a.code} - ${a.name}`}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              {fieldErrors["mtbf-asset"] && (
                <p id="mtbf-asset-error" role="alert" className="text-xs font-medium text-[var(--cmms-danger)]">
                  {fieldErrors["mtbf-asset"]}
                </p>
              )}
            </div>

            <Grid columns={{ minWidth: 220, max: 2 }} gap={4}>
              <div className="space-y-1.5">
                <Label htmlFor="mtbf-year">
                  ปี <span className="text-destructive" aria-hidden="true">*</span>
                </Label>
                <Input
                  required
                  id="mtbf-year"
                  placeholder="เช่น 2026"
                  error={fieldErrors["mtbf-year"]}
                  value={year}
                  onChange={(e) => {
                    setYear(e.target.value);
                    if (fieldErrors["mtbf-year"]) setFieldErrors((s) => ({ ...s, "mtbf-year": "" }));
                  }}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="mtbf-month">
                  เดือน <span className="text-destructive" aria-hidden="true">*</span>
                </Label>
                <Select
                  value={month}
                  onValueChange={(v) => {
                    setMonth(v);
                    if (fieldErrors["mtbf-month"]) setFieldErrors((s) => ({ ...s, "mtbf-month": "" }));
                  }}
                >
                  <SelectTrigger
                    id="mtbf-month"
                    aria-required="true"
                    aria-invalid={fieldErrors["mtbf-month"] ? true : undefined}
                    aria-describedby={fieldErrors["mtbf-month"] ? "mtbf-month-error" : undefined}
                  >
                    <SelectValue placeholder="เลือกเดือน…" />
                  </SelectTrigger>
                  <SelectContent>
                    {MONTH_OPTIONS.map((opt) => (
                      <SelectItem key={opt.value} value={opt.value}>
                        {opt.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                {fieldErrors["mtbf-month"] && (
                  <p id="mtbf-month-error" role="alert" className="text-xs font-medium text-[var(--cmms-danger)]">
                    {fieldErrors["mtbf-month"]}
                  </p>
                )}
              </div>
            </Grid>

            <Grid columns={{ minWidth: 220, max: 2 }} gap={4}>
              <div className="space-y-1.5">
                <Label htmlFor="mtbf-hours">ชั่วโมงการทำงาน</Label>
                <Input
                  id="mtbf-hours"
                  inputMode="decimal"
                  placeholder="เช่น 720"
                  value={operatingHours}
                  onChange={(e) => setOperatingHours(e.target.value)}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="mtbf-failures">จำนวนครั้งที่เสีย</Label>
                <Input
                  id="mtbf-failures"
                  inputMode="numeric"
                  placeholder="เช่น 2"
                  value={totalFailures}
                  onChange={(e) => setTotalFailures(e.target.value)}
                />
              </div>
            </Grid>

            <div className="space-y-1.5">
              <Label htmlFor="mtbf-downtime">เวลาหยุดซ่อมรวม (นาที)</Label>
              <Input
                id="mtbf-downtime"
                inputMode="numeric"
                placeholder="เช่น 180"
                value={totalDowntime}
                onChange={(e) => setTotalDowntime(e.target.value)}
              />
            </div>

            <p className="text-xs text-muted-foreground">
              ระบบจะคำนวณค่า MTBF (ชม.) = ชั่วโมงการทำงาน ÷ จำนวนครั้งที่เสีย และ MTTR (นาที) = เวลาหยุดซ่อม ÷ จำนวนครั้งที่เสีย โดยอัตโนมัติ
            </p>

            <div className="flex justify-end gap-2 pt-2">
              <Button variant="outline" onClick={() => router.push("/mtbf_mttr")}>
                ยกเลิก
              </Button>
              <Button disabled={loading} onClick={handleSubmit}>
                <Plus className="w-4 h-4" strokeWidth={1.75} aria-hidden="true" />
                {loading ? "กำลังบันทึก…" : "บันทึกข้อมูล"}
              </Button>
            </div>
          </div>
        </div>
      </Card>
      </div>
    </>
  );
}
