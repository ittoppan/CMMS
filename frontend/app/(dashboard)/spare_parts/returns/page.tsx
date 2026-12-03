"use client";

import { ModuleGuide } from "@/components/dashboard/module-guide";
import { usePageHero } from "@/lib/i18n";

import { useState, useEffect } from "react";
import { Grid, PageHeader } from "@/components/layout";
import { Undo2, Clock3, History, Save } from "lucide-react";
import { useToast } from "@/components/ToastProvider";
import { useCan } from "@/lib/useCan";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card } from "@astryxdesign/core/Card";
import { Table } from "@astryxdesign/core/Table";
import { Skeleton } from "@astryxdesign/core/Skeleton";
import {
  Tabs,
  TabsList,
  TabsTrigger,
  TabsContent,
} from "@/components/ui/tabs";

interface ReturnItem {
  item_id: number;
  request_id: number | null;
  part_code: string;
  part_name: string;
  unit: string;
  qty_issued: number;
  qty_returned: number;
  remaining: number;
  return_reason: string | null;
  returned_at: string | null;
  returned_by_name: string | null;
  work_order_no: string | null;
  wo_title: string | null;
  request_status: string | null;
}

export default function SpareReturnsPage() {
  const hero = usePageHero("spare_parts/returns");

  // บทบาทที่ดูได้แต่คืนชากไม่ได้ → เห็นรายการอย่างเดียว
  const canReturn = useCan("spare_parts")("return");
  const { showToast } = useToast();
  const [tab, setTab] = useState<"pending" | "returned">("pending");
  const [pending, setPending] = useState<ReturnItem[]>([]);
  const [returned, setReturned] = useState<ReturnItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const load = async (scope: "pending" | "returned") => {
    setLoading(true);
    try {
      const res = await fetch(
        scope === "pending"
          ? "/api/v1/spare_issue.php?pending=1"
          : "/api/v1/spare_issue.php?returned=1"
      );
      const json = await res.json();
      if (Array.isArray(json)) {
        if (scope === "pending") setPending(json);
        else setReturned(json);
      } else {
        showToast("error", json.error || "โหลดข้อมูลไม่สำเร็จ");
      }
    } catch {
      showToast("error", "ไม่สามารถเชื่อมต่อเซิร์ฟเวอร์ได้ กรุณาลองใหม่อีกครั้ง");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load("pending");
  }, []);

  const switchTab = (t: "pending" | "returned") => {
    setTab(t);
    if ((t === "pending" && pending.length === 0) || (t === "returned" && returned.length === 0)) {
      load(t);
    }
  };

  return (
    <>
      <PageHeader
        breadcrumbs={[
          { label: "หน้าแรก", href: "/dashboard" },
          { label: "คลังอะไหล่", href: "/spare_parts" },
          { label: "รับคืนซากอะไหล่" },
        ]}
        eyebrow={<p className="cmms-eyebrow">SPARE PART RETURNS</p>}
        title="สต็อกอะไหล่คืนซาก"
        description="บันทึกการคืนซากอะไหล่ที่เบิกใช้แล้ว (ทิ้งซาก ไม่เข้าคลังใหม่) ตามใบแจ้งซ่อม"
      />
      <div className="space-y-6">
      <ModuleGuide
        name="รับคืนซากอะไหล่"
        summary="บันทึกการคืนซากอะไหล่ที่เบิกไปใช้แล้ว (ทิ้งซาก ไม่กลับเข้าคลัง) พร้อมประวัติย้อนหลังตามใบแจ้งซ่อม"
        steps={[
          "เปิดแท็บ “เตรียมคืนซาก” เพื่อดูรายการที่ยังค้างคืน",
          "เลือกรายการ ระบุจำนวนที่คืนและหมายเหตุ แล้วบันทึก",
          "ตรวจย้อนหลังได้ที่แท็บ “ประวัติคืนซาก”",
        ]}
        source="อ่าน/บันทึกผ่าน /api/v1/spare_issue.php (รายการรอคืนซากและประวัติ)"
        note="การคืนซากไม่เพิ่มยอดคงเหลือในคลัง — ถ้าต้องการนับเข้าคลังจริงต้องทำผ่านการรับเข้า (PO/Sage)"
        related={[
          { href: "/spare_parts/issue_center", label: "ศูนย์จ่ายอะไหล่" },
          { href: "/spare_parts/balances", label: "ยอดคงเหลืออะไหล่" },
        ]}
      />
      <Grid columns={{ minWidth: 200, max: 3 }} gap={4}>
        <Card padding={0} className="p-4">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg bg-[var(--cmms-warning-light)] text-[var(--cmms-warning-dark)]">
              <Undo2 className="w-5 h-5" strokeWidth={1.75} aria-hidden="true" />
            </div>
            <div>
              <p className="text-sm text-muted-foreground">รายการรอคืนซาก</p>
              <div className="cmms-kpi-value">
                {(pending.length)}
                <span className="cmms-kpi-unit">รายการ</span>
              </div>
            </div>
          </div>
        </Card>
        <Card padding={0} className="p-4">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg bg-[var(--cmms-success-light)] text-[var(--cmms-success-dark)]">
              <History className="w-5 h-5" strokeWidth={1.75} aria-hidden="true" />
            </div>
            <div>
              <p className="text-sm text-muted-foreground">คืนซากแล้ว</p>
              <div className="cmms-kpi-value">
                {(returned.length)}
                <span className="cmms-kpi-unit">รายการ</span>
              </div>
            </div>
          </div>
        </Card>
        <Card padding={0} className="p-4">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg bg-[var(--cmms-primary-light)] text-[var(--cmms-primary-hover)]">
              <Clock3 className="w-5 h-5" strokeWidth={1.75} aria-hidden="true" />
            </div>
            <div>
              <p className="text-sm text-muted-foreground">จำนวนที่คืนแล้ว</p>
              <div className="cmms-kpi-value">
                {(returned.reduce((s, r) => s + r.qty_returned, 0)).toLocaleString("th-TH", { minimumFractionDigits: (1), maximumFractionDigits: (1) })}
                <span className="cmms-kpi-unit">หน่วย</span>
              </div>
            </div>
          </div>
        </Card>
      </Grid>

      <Tabs value={tab} onValueChange={(v) => switchTab(v as "pending" | "returned")}>
        <TabsList>
          <TabsTrigger value="pending">เตรียมคืนซาก ({pending.length})</TabsTrigger>
          <TabsTrigger value="returned">ประวัติคืนซาก ({returned.length})</TabsTrigger>
        </TabsList>

        <TabsContent value="pending">
          {loading ? (
            <div aria-busy="true" className="space-y-3">
              <Skeleton width="100%" height={112} radius={2} />
              <Skeleton width="100%" height={112} radius={2} />
            </div>
          ) : pending.length === 0 ? (
            <Card padding={0} className="p-8 text-center text-sm text-muted-foreground">
              ไม่มีอะไหล่ที่เบิกแล้วรอคืนซาก
            </Card>
          ) : (
            <div className="space-y-3">
              {!canReturn && (
                <Card padding={0} className="p-4 text-sm text-muted-foreground">
                  คุณมีสิทธิ์ดูรายการคืนซากเท่านั้น — การบันทึกคืนซากเป็นหน้าที่ของหัวหน้าชุด/ผู้ดูแลสต็อก
                </Card>
              )}
              {canReturn && pending.map((it) => (
                <ReturnEntryCard
                  key={it.item_id}
                  item={it}
                  onSaved={() => load("pending")}
                />
              ))}
            </div>
          )}
        </TabsContent>

        <TabsContent value="returned">
          {loading ? (
            <div aria-busy="true" className="space-y-2">
              <Skeleton width="100%" height={40} radius={2} />
              <Skeleton width="100%" height={40} radius={2} />
            </div>
          ) : returned.length === 0 ? (
            <Card padding={0} className="p-8 text-center text-sm text-muted-foreground">
              ยังไม่มีประวัติคืนซาก
            </Card>
          ) : (
            <Card padding={0} className="p-4">
              <div className="overflow-x-auto">
                <Table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-border text-left text-xs uppercase text-muted-foreground">
                      <th scope="col" className="py-2 pr-2 font-semibold">รหัส / ชื่ออะไหล่</th>
                      <th scope="col" className="py-2 pr-2 font-semibold">ใบแจ้งซ่อม</th>
                      <th scope="col" className="py-2 pr-2 text-right font-semibold">เบิก</th>
                      <th scope="col" className="py-2 pr-2 text-right font-semibold">คืนซาก</th>
                      <th scope="col" className="py-2 pr-2 font-semibold">เหตุผล</th>
                      <th scope="col" className="py-2 pr-2 font-semibold">ผู้บันทึก</th>
                      <th scope="col" className="py-2 font-semibold">วันที่</th>
                    </tr>
                  </thead>
                  <tbody>
                    {returned.map((it) => (
                      <tr key={it.item_id} className="border-b border-border/60">
                        <td className="py-2 pr-2">
                          <p className="font-mono text-xs font-medium">{it.part_code}</p>
                          <p className="font-semibold">{it.part_name}</p>
                        </td>
                        <td className="py-2 pr-2">
                          <p className="font-mono text-xs">{it.work_order_no || "-"}</p>
                          <p className="text-xs text-muted-foreground">{it.wo_title || ""}</p>
                        </td>
                        <td className="py-2 pr-2 text-right">{it.qty_issued.toLocaleString("th-TH")}</td>
                        <td className="py-2 pr-2 text-right font-semibold text-[var(--cmms-danger-dark)]">
                          {it.qty_returned.toLocaleString("th-TH")}
                        </td>
                        <td className="py-2 pr-2 text-xs">{it.return_reason || "-"}</td>
                        <td className="py-2 pr-2">{it.returned_by_name || "-"}</td>
                        <td className="py-2">{it.returned_at || "-"}</td>
                      </tr>
                    ))}
                  </tbody>
                </Table>
              </div>
            </Card>
          )}
        </TabsContent>
      </Tabs>
      </div>
    </>
  );
}

function ReturnEntryCard({
  item,
  onSaved,
}: {
  item: ReturnItem;
  onSaved: () => void;
}) {
  const { showToast } = useToast();
  const [qty, setQty] = useState("");
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);

  const submit = async () => {
    if (!reason.trim()) {
      showToast("error", "กรุณาระบุเหตุผลการคืนซาก");
      return;
    }
    const q = Number(qty);
    if (!q || q <= 0) {
      showToast("error", "กรุณาระบุจำนวนที่มากกว่า 0");
      return;
    }
    setBusy(true);
    try {
      const res = await fetch("/api/v1/spare_issue.php", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "return", id: item.item_id, qty: q, reason: reason.trim() }),
      });
      const json = await res.json();
      if (json.success) {
        showToast("success", json.message);
        onSaved();
      } else {
        showToast("error", json.error || `ผิดพลาด (HTTP ${res.status})`);
      }
    } catch {
      showToast("error", "ไม่สามารถเชื่อมต่อเซิร์ฟเวอร์ได้ กรุณาลองใหม่อีกครั้ง");
    } finally {
      setBusy(false);
    }
  };

  return (
    <Card padding={0} className="p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <p className="text-sm font-semibold">
            <span className="font-mono text-xs">{item.part_code}</span> — {item.part_name}
          </p>
          <p className="text-xs text-muted-foreground">
            ใบแจ้งซ่อม: {item.work_order_no || "-"} · เบิก {item.qty_issued.toLocaleString("th-TH")}{" "}
            {item.unit || ""} · คืนแล้ว {item.qty_returned.toLocaleString("th-TH")} · เหลือคืน{" "}
            <span className="font-semibold text-[var(--cmms-danger-dark)]">
              {item.remaining.toLocaleString("th-TH")}
            </span>{" "}
            {item.unit || ""}
          </p>
        </div>
        {item.request_status && (
          <span className="text-xs text-muted-foreground">สถานะใบเบิก: {item.request_status}</span>
        )}
      </div>

      <div className="mt-3 flex flex-wrap items-end gap-2">
        <div className="w-full max-w-[160px] space-y-1">
          <p className="text-xs font-semibold text-muted-foreground">จำนวนคืนซาก</p>
          <Input
            type="number"
            min={0}
            step="0.01"
            label="จำนวนคืนซาก"
            isLabelHidden
            placeholder={String(item.remaining)}
            value={qty}
            onChange={(e) => setQty(e.target.value)}
          />
        </div>
        <div className="w-full max-w-[280px] space-y-1">
          <p className="text-xs font-semibold text-muted-foreground">เหตุผลคืนซาก</p>
          <Input
            label="เหตุผลคืนซาก"
            isLabelHidden
            placeholder="เช่น สึกเดียวไม่สามารถซ่อมได้ / ของเสียตามการตรวจสอบ"
            value={reason}
            onChange={(e) => setReason(e.target.value)}
          />
        </div>
        <Button variant="primary" size="sm" disabled={busy} loading={busy} loadingText="กำลังบันทึก…" onClick={submit}>
          <Save className="h-4 w-4" />
          บันทึกคืนซาก
        </Button>
      </div>
    </Card>
  );
}