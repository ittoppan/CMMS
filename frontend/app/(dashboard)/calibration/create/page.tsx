"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { PageHeader } from "@/components/layout";
import SuccessDialog from "@/components/SuccessDialog";
import { t } from "@/lib/i18n";
import { usePageHero } from "@/lib/i18n";
import { Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Alert } from "@/components/ui/alert";
import { Card } from "@astryxdesign/core/Card";
import { FormErrorSummary } from "@/components/ui/form-error-summary";
import { focusFirstInvalid, toErrorItems } from "@/lib/form-errors";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

type ISODate = `${number}${number}${number}${number}-${number}${number}-${number}${number}`;

export default function CalibrationCreatePage() {
  const hero = usePageHero("calibration/create");

  const router = useRouter();
  
  const [assets, setAssets] = useState<any[]>([]);
  const [assetId, setAssetId] = useState("");
  const [calType, setCalType] = useState("Internal");
  const [calDate, setCalDate] = useState<ISODate | undefined>(undefined);
  const [dueDate, setDueDate] = useState<ISODate | undefined>(undefined);
  const [certNo, setCertNo] = useState("");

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

  const fieldOrder = ["cal-create-asset", "cal-create-last-date", "cal-create-due-date"];

  const handleSubmit = async () => {
    const nextErrors: Record<string, string> = {};
    if (!assetId) nextErrors["cal-create-asset"] = "กรุณาเลือกเครื่องมือวัดที่ต้องการสอบเทียบ";
    if (!calDate) nextErrors["cal-create-last-date"] = "กรุณาระบุวันที่สอบเทียบครั้งล่าสุด";
    if (!dueDate) nextErrors["cal-create-due-date"] = "กรุณาระบุวันครบกำหนดสอบเทียบครั้งถัดไป";
    setFieldErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) {
      focusFirstInvalid(fieldOrder.filter((id) => nextErrors[id]));
      return;
    }
    setLoading(true);
    setError("");

    try {
      const res = await fetch("/api/v1/calibration.php", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          asset_id: assetId,
          calibration_type: calType,
          calibration_date: calDate,
          next_calibration_date: dueDate,
          certificate_number: certNo,
          status: "pending"
        }),
      });
      const json = await res.json();
      if (json.success || json.id) {
        setSubmitted(true);
      } else {
        setError(json.error || t("msg.cal_create_error"));
      }
    } catch {
      setError(t("msg.conn_fail_retry"));
    } finally {
      setLoading(false);
    }
  };

  if (submitted) {
    return (
      <SuccessDialog
        title={t("msg.tool_registered")}
        message={t("msg.cal_plan_added")}
        primaryLabel={t("action.back_to_list")}
        onPrimary={() => router.push("/calibration")}
        onBackdrop={() => router.push("/calibration")}
      />
    );
  }

  return (
    <>
      <PageHeader
      eyebrow={<p className="cmms-eyebrow">CALIBRATION · CMMS-TOPPAN</p>}
      breadcrumbs={[
        { label: "หน้าแรก", href: "/dashboard" },
        { label: "การสอบเทียบ", href: "/calibration" },
        { label: t("form.cal_register") },
      ]}
      title={t("form.cal_register_tool_title")}
      description={t("hero.cal_create_desc")}
      />
      <div className="space-y-6">
      <Card padding={0} className="mx-auto w-full max-w-[640px]">
        <div className="space-y-5">
          <FormErrorSummary items={toErrorItems(fieldErrors, fieldOrder)} />
          {error && <Alert variant="danger" aria-live="assertive">{error}</Alert>}

          <div className="space-y-1.5">
            <Label htmlFor="cal-create-asset">{t("form.measuring_tool_req")}<span className="text-destructive" aria-hidden="true"> *</span></Label>
            <Select
              value={assetId || undefined}
              onValueChange={(v) => {
                setAssetId(v);
                if (fieldErrors["cal-create-asset"]) setFieldErrors((s) => ({ ...s, "cal-create-asset": "" }));
              }}
            >
              <SelectTrigger
                aria-required="true"
                id="cal-create-asset"
                aria-invalid={fieldErrors["cal-create-asset"] ? true : undefined}
                aria-describedby={fieldErrors["cal-create-asset"] ? "cal-create-asset-error" : undefined}
              >
                <SelectValue placeholder={t("placeholder.select_tool")} />
              </SelectTrigger>
              <SelectContent>
                {assets.map((a) => (
                  <SelectItem key={a.id} value={String(a.id)}>
                    {a.code} - {a.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            {fieldErrors["cal-create-asset"] && (
              <p id="cal-create-asset-error" role="alert" className="text-xs font-medium text-[var(--cmms-danger)]">
                {fieldErrors["cal-create-asset"]}
              </p>
            )}
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="cal-create-type">{t("form.cal_type_req")}<span className="text-destructive" aria-hidden="true"> *</span></Label>
            <Select value={calType} onValueChange={(v) => setCalType(v)}>
              <SelectTrigger aria-required="true" id="cal-create-type">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="Internal">{t("form.cal_internal")}</SelectItem>
                <SelectItem value="External Lab">{t("form.cal_external")}</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="cal-create-last-date">{t("form.last_cal_date_req")}<span className="text-destructive" aria-hidden="true"> *</span></Label>
              <Input
                required
                id="cal-create-last-date"
                type="date"
                error={fieldErrors["cal-create-last-date"]}
                value={calDate ?? ""}
                onChange={(e) => {
                  setCalDate(e.target.value ? (e.target.value as ISODate) : undefined);
                  if (fieldErrors["cal-create-last-date"]) setFieldErrors((s) => ({ ...s, "cal-create-last-date": "" }));
                }}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="cal-create-due-date">{t("form.due_date_req")}<span className="text-destructive" aria-hidden="true"> *</span></Label>
              <Input
                required
                id="cal-create-due-date"
                type="date"
                error={fieldErrors["cal-create-due-date"]}
                value={dueDate ?? ""}
                onChange={(e) => {
                  setDueDate(e.target.value ? (e.target.value as ISODate) : undefined);
                  if (fieldErrors["cal-create-due-date"]) setFieldErrors((s) => ({ ...s, "cal-create-due-date": "" }));
                }}
              />
            </div>
          </div>

          <Input
            id="cal-create-cert-no"
            label={t("form.certificate_no")}
            placeholder={t("placeholder.certificate_no")}
            value={certNo}
            onChange={(e) => setCertNo(e.target.value)}
          />
        </div>

        <div className="justify-end gap-2">
          <Button variant="secondary" onClick={() => router.push("/calibration")}>
            {t("action.cancel")}
          </Button>
          <Button variant="primary" disabled={loading} onClick={handleSubmit}>
            <Plus className="w-4 h-4" />
            {loading ? t("common.saving") : t("action.save_data")}
          </Button>
        </div>
      </Card>
      </div>
    </>
  );
}
