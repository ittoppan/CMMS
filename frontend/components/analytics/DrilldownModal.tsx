"use client";

import { useState, useEffect } from "react";
import { Dialog } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@astryxdesign/core/Skeleton";
import { Alert } from "@/components/ui/alert";

interface DrilldownModalProps {
  open: boolean;
  onClose: () => void;
  kind: "cost" | "downtime" | "pm" | "mtbf";
  year: number;
  month?: number;
  status?: string;
  title: string;
}

export default function DrilldownModal({ open, onClose, kind, year, month, status, title }: DrilldownModalProps) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [data, setData] = useState<any>(null);

  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    (async () => {
      setLoading(true);
      setError(null);
      setData(null);
      try {
        const params = new URLSearchParams({ kind, year: String(year) });
        if (month) params.set("month", String(month));
        if (status) params.set("status", status);
        const res = await fetch(`/api/v1/analytics_drilldown.php?${params.toString()}`);
        const json = await res.json();
        if (!res.ok) throw new Error(json?.error || "โหลดข้อมูลไม่สำเร็จ");
        if (!cancelled) setData(json);
      } catch (e: any) {
        if (!cancelled) setError(e.message || "โหลดข้อมูลไม่สำเร็จ");
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => { cancelled = true; };
  }, [open, kind, year, month, status]);

  const rows = data?.rows || [];
  return (
    <Dialog open={open} onClose={onClose} title={title} description={`แหล่งข้อมูล: ${(data?.source_tables || []).join(", ")}`} className="max-w-3xl">
      {error && <Alert variant="danger" title="เกิดข้อผิดพลาด" description={error} />}
      {loading && <Skeleton width="100%" height={128} radius={2} />}
      {!loading && !error && (
        <div className="space-y-3">
          <div className="flex flex-wrap items-center gap-3 text-sm text-[var(--cmms-text-secondary)]">
            <span>จำนวน {data?.total ?? rows.length} รายการ</span>
            {data?.sum != null && <span>ผลรวม: {Number(data.sum).toLocaleString("th-TH")} บาท</span>}
            {data?.sum_minutes != null && <span>รวม {data.sum_minutes} นาที</span>}
            {data?.generated_at && <span>· {new Date(data.generated_at).toLocaleString("th-TH")}</span>}
          </div>
          <div className="max-h-[50vh] overflow-auto rounded-lg border border-border">
            <table className="w-full text-sm">
              <thead className="sticky top-0 bg-card">
                <tr className="border-b border-border">
                  {kind === "cost" && (
                    <>
                      <th className="px-3 py-2 text-left">เลขที่ WO</th>
                      <th className="px-3 py-2 text-left">ชื่องาน</th>
                      <th className="px-3 py-2 text-left">อะไหล่</th>
                      <th className="px-3 py-2 text-right">ค่าแรง</th>
                      <th className="px-3 py-2 text-right">จ้างเหมา</th>
                      <th className="px-3 py-2 text-right">รวม</th>
                    </>
                  )}
                  {kind === "downtime" && (
                    <>
                      <th className="px-3 py-2 text-left">เลขที่ WO</th>
                      <th className="px-3 py-2 text-left">ชื่องาน</th>
                      <th className="px-3 py-2 text-right">นาทีหยุด</th>
                      <th className="px-3 py-2 text-left">สถานะ</th>
                    </>
                  )}
                  {kind === "pm" && (
                    <>
                      <th className="px-3 py-2 text-left">สินทรัพย์</th>
                      <th className="px-3 py-2 text-left">กำหนด</th>
                      <th className="px-3 py-2 text-left">เสร็จ</th>
                      <th className="px-3 py-2 text-left">สถานะ</th>
                    </>
                  )}
                  {kind === "mtbf" && (
                    <>
                      <th className="px-3 py-2 text-left">เลขที่ WO</th>
                      <th className="px-3 py-2 text-left">ชื่องาน</th>
                      <th className="px-3 py-2 text-left">RCA</th>
                    </>
                  )}
                </tr>
              </thead>
              <tbody>
                {rows.length === 0 && (
                  <tr><td colSpan={6} className="px-3 py-6 text-center text-[var(--cmms-text-secondary)]">ไม่มีข้อมูล</td></tr>
                )}
                {rows.map((r: any) => (
                  <tr key={r.id} className="border-b border-border/60">
                    {kind === "cost" && (
                      <>
                        <td className="px-3 py-2">{r.work_order_no}</td>
                        <td className="px-3 py-2">{r.title}</td>
                        <td className="px-3 py-2 text-right">{Number(r.parts_cost || 0).toLocaleString("th-TH")}</td>
                        <td className="px-3 py-2 text-right">{Number(r.cost_labor || 0).toLocaleString("th-TH")}</td>
                        <td className="px-3 py-2 text-right">{Number(r.cost_outsource || 0).toLocaleString("th-TH")}</td>
                        <td className="px-3 py-2 text-right font-semibold">{(Number(r.parts_cost || 0) + Number(r.cost_labor || 0) + Number(r.cost_outsource || 0)).toLocaleString("th-TH")}</td>
                      </>
                    )}
                    {kind === "downtime" && (
                      <>
                        <td className="px-3 py-2">{r.work_order_no}</td>
                        <td className="px-3 py-2">{r.title}</td>
                        <td className="px-3 py-2 text-right">{r.downtime_minutes}</td>
                        <td className="px-3 py-2">{r.status}</td>
                      </>
                    )}
                    {kind === "pm" && (
                      <>
                        <td className="px-3 py-2">{r.asset_code || r.asset_name}</td>
                        <td className="px-3 py-2">{r.due_date}</td>
                        <td className="px-3 py-2">{r.completed_at || "—"}</td>
                        <td className="px-3 py-2">{r.status}</td>
                      </>
                    )}
                    {kind === "mtbf" && (
                      <>
                        <td className="px-3 py-2">{r.work_order_no}</td>
                        <td className="px-3 py-2">{r.title}</td>
                        <td className="px-3 py-2">{r.rca_category || r.source_type}</td>
                      </>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
      <div className="flex justify-end">
        <Button variant="outline" onClick={onClose}>ปิด</Button>
      </div>
    </Dialog>
  );
}
