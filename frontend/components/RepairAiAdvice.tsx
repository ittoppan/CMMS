"use client";

import { useEffect, useId, useState } from "react";
import { Info, MessageSquare, ShieldAlert } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@astryxdesign/core/Card";
import { buildRepairAdvice, type RepairAdvice } from "@/lib/repair-advice";

interface RepairAiAdviceProps {
  symptoms: string;
  machineName?: string;
  jobDescription?: string;
  machineStatus?: string;
}

function toneClasses(urgency: RepairAdvice["urgency"]) {
  if (urgency === "critical") return "border-red-200 bg-red-50/70";
  if (urgency === "high") return "border-amber-200 bg-amber-50/70";
  return "border-sky-200 bg-sky-50/70";
}

export default function RepairAiAdvice({
  symptoms,
  machineName,
  jobDescription,
  machineStatus,
}: RepairAiAdviceProps) {
  const panelId = useId();
  const [advice, setAdvice] = useState<RepairAdvice | null>(null);
  const ready = symptoms.trim().length >= 5;

  useEffect(() => {
    setAdvice(null);
  }, [symptoms, machineName, jobDescription, machineStatus]);

  return (
    <div className="mt-2">
      <Button
        type="button"
        variant="outline"
        size="sm"
        disabled={!ready}
        aria-expanded={!!advice}
        aria-controls={panelId}
        title={ready ? undefined : "ต้องมีรายละเอียดปัญหาอย่างน้อย 5 ตัวอักษรก่อนดูคำแนะนำ"}
        onClick={() =>
          setAdvice(
            buildRepairAdvice({
              symptoms,
              machineName,
              jobDescription,
              machineStatus,
            })
          )
        }
      >
        <MessageSquare className="h-4 w-4" aria-hidden="true" />
        ดูคำแนะนำเบื้องต้น
      </Button>

      {!ready && (
        <p className="mt-1 text-2xs text-[var(--cmms-text-muted)]">
          ต้องมีรายละเอียดปัญหาอย่างน้อย 5 ตัวอักษรก่อนดูคำแนะนำ
        </p>
      )}

      <div id={panelId} role="status" aria-live="polite" aria-atomic="true">
        {advice && (
          <Card padding={0} className={`mt-3 ${toneClasses(advice.urgency)}`}>
            <div className="space-y-3 p-4">
              <div className="flex items-start gap-2">
                <MessageSquare
                  className="mt-0.5 h-4 w-4 shrink-0 text-sky-700"
                  aria-hidden="true"
                />
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-foreground">
                    คำแนะนำเบื้องต้น · {advice.category}
                  </p>
                  <p className="mt-1 text-xs text-[var(--cmms-text-secondary)]">
                    {advice.summary}
                  </p>
                </div>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <section>
                  <p className="text-xs font-semibold text-foreground">
                    สาเหตุที่ควรตรวจ
                  </p>
                  <ul className="mt-1 list-disc space-y-1 pl-4 text-xs text-[var(--cmms-text-secondary)]">
                    {advice.causes.map((item) => (
                      <li key={item}>{item}</li>
                    ))}
                  </ul>
                </section>

                <section>
                  <p className="text-xs font-semibold text-foreground">
                    ข้อมูลที่ควรใส่ในใบแจ้งซ่อม
                  </p>
                  <ul className="mt-1 list-disc space-y-1 pl-4 text-xs text-[var(--cmms-text-secondary)]">
                    {advice.reportTips.map((item) => (
                      <li key={item}>{item}</li>
                    ))}
                  </ul>
                </section>
              </div>

              <section>
                <p className="text-xs font-semibold text-foreground">
                  จุดที่ควรตรวจเพิ่ม
                </p>
                <ul className="mt-1 list-disc space-y-1 pl-4 text-xs text-[var(--cmms-text-secondary)]">
                  {advice.checks.map((item) => (
                    <li key={item}>{item}</li>
                  ))}
                </ul>
              </section>

              {advice.safety && (
                <p className="flex items-start gap-2 rounded-md border border-red-200 bg-red-50 px-3 py-2 text-xs font-medium text-red-800">
                  <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>{advice.safety}</span>
                </p>
              )}

              <p className="flex items-start gap-1.5 text-2xs text-[var(--cmms-text-muted)]">
                <Info className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>
                  คำแนะนำนี้สร้างจากกฎการวิเคราะห์ในเครื่อง (rule-based) ไม่ได้ใช้โมเดล AI/LLM
                  — เป็นแนวทางเบื้องต้น ไม่ใช่การวินิจฉัยขั้นสุดท้าย
                </span>
              </p>
            </div>
          </Card>
        )}
      </div>
    </div>
  );
}
