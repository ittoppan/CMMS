"use client";

import { useState } from "react";
import { Alert } from "@/components/ui/alert";
import { Skeleton } from "@astryxdesign/core/Skeleton";

export interface Provenance {
  endpoint?: string;
  generated_at?: string;
  source_tables?: string[];
  stale_warning?: boolean;
  stale_tables?: string[];
  stale_threshold_days?: number;
  data_quality?: {
    repair_cost_coverage_pct?: number;
    repair_cost_recorded?: number;
    repair_cost_total?: number;
    repair_downtime_coverage_pct?: number;
    repair_downtime_recorded?: number;
    pm_on_time_pct?: number | null;
    pm_completed?: number;
    pm_overdue?: number;
    mtbf_coverage_months?: number;
    mtbf_coverage_pct?: number;
    note?: string;
  };
}

function coverageColor(pct: number): string {
  if (pct >= 90) return "var(--cmms-success)";
  if (pct >= 60) return "var(--cmms-warning)";
  return "var(--cmms-danger)";
}

export function CoverageBadge({ pct, label }: { pct: number; label: string }) {
  return (
    <span
      className="inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-semibold"
      style={{ background: `${coverageColor(pct)}22`, color: coverageColor(pct), border: `1px solid ${coverageColor(pct)}55` }}
      title={label}
    >
      {label}: {pct}%
    </span>
  );
}

export default function ProvenanceFooter({ provenance, loading }: { provenance: Provenance | null; loading?: boolean }) {
  const dq = provenance?.data_quality;
  if (loading) {
    return (
      <div aria-busy="true" className="rounded-xl border border-border bg-card p-4">
        <Skeleton width={192} height={16} radius={2} />
      </div>
    );
  }
  if (!provenance) return null;
  const generated = provenance.generated_at ? new Date(provenance.generated_at).toLocaleString("th-TH") : "—";
  return (
    <div className="space-y-3">
      {provenance.stale_warning && (
        <Alert variant="warning" title="ข้อมูลอาจล้าสมัย" description={`ตาราง: ${(provenance.stale_tables || []).join(", ")} — ไม่มีข้อมูลใหม่เกิน ${provenance.stale_threshold_days} วัน`} />
      )}
      <div className="flex flex-wrap items-center gap-2 rounded-xl border border-border bg-card px-4 py-3 text-xs text-[var(--cmms-text-secondary)]">
        <span>คำนวณจาก: {(provenance.source_tables || []).join(", ")}</span>
        <span>·</span>
        <span>เมื่อ {generated}</span>
        {dq && (
          <>
            <span>·</span>
            <CoverageBadge pct={dq.repair_cost_coverage_pct ?? 0} label="cost coverage" />
            <CoverageBadge pct={dq.repair_downtime_coverage_pct ?? 0} label="downtime coverage" />
            {dq.pm_on_time_pct != null && <CoverageBadge pct={dq.pm_on_time_pct} label="PM on-time" />}
            <CoverageBadge pct={dq.mtbf_coverage_pct ?? 0} label="MTBF coverage" />
          </>
        )}
      </div>
      {dq?.note && <p className="text-xs text-[var(--cmms-text-secondary)]">{dq.note}</p>}
    </div>
  );
}
