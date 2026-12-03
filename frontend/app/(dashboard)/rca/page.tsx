"use client";

import { ModuleGuide } from "@/components/dashboard/module-guide";
import { useEffect, useState, useCallback } from "react";
import { usePageHero } from "@/lib/i18n";
import { Card } from "@astryxdesign/core/Card";
import { Table } from "@astryxdesign/core/Table";
import { Badge } from "@/components/ui/badge";
import { Alert } from "@/components/ui/alert";
import { Button, buttonVariants } from "@/components/ui/button";
import { DetailHeader } from "@/components/layout";
import { useCan } from "@/lib/useCan";
import { Skeleton } from "@/components/ui/skeleton";
import { EmptyState } from "@/components/ui/empty-state";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { ResponsiveContainer, BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, LineChart, Line } from "recharts";
import {
  Activity, AlertTriangle, ClipboardList, FlaskConical, Plus, TrendingUp, History, ListChecks, ArrowRight, Clock, Wallet, Wrench,
} from "lucide-react";
import {
  DashboardResponse, TrendRow, Rca, fetchDashboard, fetchTrend, fetchAssetsWos, fetchRcas,
  RCA_STATUS_LABELS, RCA_STATUS_FLOW, fmtDuration, FAILURE_SEVERITIES, severityTone,
} from "@/lib/rca";
import type { AssetOption } from "@/lib/rca";

const STATUS_TONE: Record<string, string> = {
  neutral: "neutral", blue: "info", amber: "warning", orange: "warning",
  purple: "info", green: "success", red: "danger",
};

function statusBadge(s: string) {
  const lbl = RCA_STATUS_LABELS[s];
  const tone = STATUS_TONE[lbl?.tone || "neutral"] || "neutral";
  return <Badge variant={tone as never} dot>{lbl?.th || s}</Badge>;
}

function StatCard({ icon: Icon, label, value, sub, tone }: {
  icon: React.ElementType; label: string; value: React.ReactNode; sub?: React.ReactNode; tone?: "primary" | "success" | "warning" | "danger" | "info" | "neutral";
}) {
  return (
    <Card padding={0}>
      <div className="flex items-start justify-between gap-3 p-5">
        <div className="min-w-0">
          <p className="text-xs font-semibold text-[var(--cmms-text-secondary)]">{label}</p>
          <p className="mt-1.5 text-2xl font-bold tracking-tight text-[var(--cmms-text-primary)]">{value}</p>
          {sub && <p className="mt-1 text-xs text-[var(--cmms-text-secondary)]">{sub}</p>}
        </div>
        <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[var(--cmms-bg-muted)] text-[var(--cmms-text-secondary)]">
          <Icon size={19} strokeWidth={1.75} aria-hidden="true" />
        </span>
      </div>
    </Card>
  );
}

export default function RcaDashboardPage() {
  const can = useCan("failure");
  const hero = usePageHero("rca");
  const [assets, setAssets] = useState<AssetOption[]>([]);
  const [assetId, setAssetId] = useState("");
  const [severity, setSeverity] = useState("");
  const [dashboard, setDashboard] = useState<DashboardResponse | null>(null);
  const [trend, setTrend] = useState<TrendRow[]>([]);
  const [trackRcas, setTrackRcas] = useState<Rca[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    fetchAssetsWos().then((r) => setAssets(r.assets || [])).catch(() => {});
  }, []);

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const p = { asset_id: assetId, severity };
      const [d, t, r] = await Promise.all([
        fetchDashboard(p),
        fetchTrend(p),
        fetchRcas({ asset_id: assetId, sort: "due", page: "1", per: "10" } as any).catch(() => ({ rcas: { items: [], total: 0, page: 1, per: 10, pages: 0, can_manage: false } })),
      ]);
      setDashboard(d);
      setTrend(t.trend || []);
      const items = (r as any)?.rcas?.items ?? [];
      setTrackRcas(items.filter((x: Rca) => Number(x.open_actions || 0) > 0 || !["closed", "cancelled"].includes(String(x.status))).slice(0, 8));
    } catch (e: any) {
      setError(e?.message || "โหลดข้อมูลวิเคราะห์ความเสียหายไม่สำเร็จ");
    } finally {
      setLoading(false);
    }
  }, [assetId, severity]);

  useEffect(() => { load(); }, [load]);

  const s = dashboard?.dashboard.summary;
  const modes = dashboard?.dashboard.top_failure_modes ?? [];
  const topAssets = dashboard?.dashboard.top_assets ?? [];
  const repeat = dashboard?.repeat_suspects ?? [];
  const mtbf = dashboard?.dashboard.mtbf_mttr;

  return (
    <div className="space-y-6">
      {error && <Alert variant="danger" title="เกิดข้อผิดพลาด" description={error} />}

      <DetailHeader
        eyebrow={<p className="cmms-eyebrow">{hero.eyebrow}</p>}
        title={hero.title}
        description={hero.desc}
        status={<Badge variant="primary" dot><FlaskConical size={13} aria-hidden="true" /> Phase 27 · RCA</Badge>}
        actions={[
          <a key="events" href="/rca/events" className={buttonVariants({ variant: "secondary" })}><History size={16} aria-hidden="true" /> เหตุการณ์</a>,
          <a key="taxonomy" href="/rca/taxonomy" className={buttonVariants({ variant: "secondary" })}><ListChecks size={16} aria-hidden="true" /> Taxonomy</a>,
          ...(can("create") ? [<a key="new" href="/rca/new" className={buttonVariants({ variant: "primary" })}><Plus size={16} aria-hidden="true" /> บันทึกเหตุการณ์ใหม่</a>] : []),
        ]}
      />

      <ModuleGuide
        name="RCA (วิเคราะห์สาเหตุราก)"
        summary="ภาพรวมงานวิเคราะห์สาเหตุราก (Root Cause Analysis) — ติดตามสถานะเหตุการณ์ แนวโน้ม และรายการ RCA ที่กำลังดำเนินการ"
        steps={[
          "ตั้งค่าตัวกรอง (สินทรัพย์/ความรุนแรง ฯลฯ) เพื่อดูภาพรวมและแนวโน้ม",
          "เปิดเหตุการณ์หรือรายการ RCA เพื่อดูรายละเอียดและความคืบหน้า",
          "สร้าง/ติดตาม RCA และมาตรการแก้ไขผ่านหน้าที่เกี่ยวข้อง (events/taxonomy/รายละเอียด)",
        ]}
        source="อ่านผ่าน lib/rca.ts และ /api/v1/rca.php (dashboard, trend, assets/wos, rcas) — ข้อมูลเหตุการณ์และ RCA จริงจากระบบ"
        note="คุณภาพผล RCA ขึ้นกับการบันทึกเหตุการณ์ สาเหตุ และมาตรการอย่างครบถ้วน — สถานะงานสะท้อนตาม workflow ที่ระบบกำหนด"
        related={[
          { href: "/rca/events", label: "เหตุการณ์ความเสียหาย" },
          { href: "/rca/taxonomy", label: "Taxonomy (ประเภท/สาเหตุ)" },
          { href: "/reliability/failure-modes", label: "รูปแบบการเสีย & Pareto" },
        ]}
      />

      <div className="flex flex-wrap items-center gap-2">
        <Select value={assetId} onValueChange={setAssetId}>
          <SelectTrigger className="w-[260px]" aria-label="กรองตามเครื่องจักร"><SelectValue placeholder="เครื่องจักรทั้งหมด" /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">เครื่องจักรทั้งหมด</SelectItem>
            {assets.map((a) => (
              <SelectItem key={a.id} value={String(a.id)}>{a.code} — {a.name}</SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Select value={severity} onValueChange={setSeverity}>
          <SelectTrigger className="w-44" aria-label="กรองตามความรุนแรง"><SelectValue placeholder="ความรุนแรงทั้งหมด" /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">ความรุนแรงทั้งหมด</SelectItem>
            {FAILURE_SEVERITIES.map((sev) => (
              <SelectItem key={sev.value} value={sev.value}>{sev.label}</SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      {loading && (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {Array.from({ length: 6 }).map((_, i) => <Skeleton key={i} className="h-28 rounded-2xl" />)}
        </div>
      )}

      {!loading && s && (
        <>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <StatCard icon={Activity} label="เหตุการณ์ทั้งหมด" value={s.events_total} sub={mtbf ? `MTBF ${mtbf.mtbf_hours ?? "—"} ชม. · MTTR ${mtbf.mttr_hours ?? "—"} ชม.` : undefined} tone="primary" />
            <StatCard icon={ClipboardList} label="RCA ที่ยังเปิด" value={s.rca_open}
              sub={<>{s.rca_overdue} รายการเกินกำหนด</>} tone="warning" />
            <StatCard icon={AlertTriangle} label="ต้องทำ RCA" value={`${s.rca_required_open} / ${s.rca_required_total}`}
              sub="ครบกำหนดทำแล้ว ยังไม่เปิด" tone="danger" />
            <StatCard icon={TrendingUp} label="สงสัยเสียซ้ำ" value={s.events_repeat_suspected}
              sub="Repeated Failure Suspected" tone="info" />
          </div>

          <div className="grid gap-6 lg:grid-cols-2">
            <Card padding={0}>
              <div className="border-b p-5">
                <h2 className="text-base font-semibold text-[var(--cmms-text-primary)]">สถานะ RCA</h2>
                <p className="text-[var(--cmms-text-secondary)]">จำนวนตามขั้นตอนของกระบวนการสืบหาสาเหตุ</p>
              </div>
              <div className="flex flex-wrap gap-2">
                {RCA_STATUS_FLOW.map((st) => {
                  const lbl = RCA_STATUS_LABELS[st];
                  return (
                    <div key={st} className="flex min-w-[120px] flex-col gap-1 rounded-xl border border-[var(--cmms-border)] bg-[var(--cmms-bg)] p-3">
                      {statusBadge(st)}
                      <span className="text-xl font-bold text-[var(--cmms-text-primary)]">
                        {dashboard?.dashboard.status_counts[st] ?? 0}
                      </span>
                    </div>
                  );
                })}
              </div>
            </Card>

            <Card padding={0}>
              <div className="border-b p-5">
                <h2 className="text-base font-semibold text-[var(--cmms-text-primary)]">แนวโน้มรายเดือน</h2>
                <p className="text-[var(--cmms-text-secondary)]">จำนวนเหตุการณ์ / RCA / นาที downtime</p>
              </div>
              <div>
                <ResponsiveContainer width="100%" height={220}>
                  <BarChart data={trend}>
                    <CartesianGrid strokeDasharray="3 3" stroke="var(--cmms-border)" vertical={false} />
                    <XAxis dataKey="month" tick={{ fontSize: 11, fill: "var(--cmms-text-secondary)" }} />
                    <YAxis width={34} tick={{ fontSize: 11, fill: "var(--cmms-text-secondary)" }} allowDecimals={false} />
                    <Tooltip contentStyle={{ borderRadius: 12, border: "1px solid var(--cmms-border)", fontSize: 12 }} />
                    <Bar dataKey="events" name="เหตุการณ์" fill="var(--cmms-primary)" radius={[4, 4, 0, 0]} />
                    <Bar dataKey="rcas" name="RCA" fill="var(--cmms-warning)" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </Card>

            <Card padding={0}>
              <div className="border-b p-5 flex-row items-center justify-between">
                <div>
                  <h2 className="text-base font-semibold text-[var(--cmms-text-primary)]">Top Failure Modes (Pareto)</h2>
                  <p className="text-[var(--cmms-text-secondary)]">โหมดความเสียหายที่พบบ่อยที่สุด</p>
                </div>
                <TrendingUp size={18} className="text-[var(--cmms-text-secondary)]" aria-hidden="true" />
              </div>
              <div>
                {modes.length === 0 ? (
                  <EmptyState title="ยังไม่มีข้อมูล" description="ยังไม่มีเหตุการณ์ความเสียหายที่มีโหมดระบุ" icon={<Activity size={40} />} />
                ) : (
                  <ul className="space-y-3">
                    {modes.map((m, i) => (
                      <li key={i} className="flex items-center justify-between gap-3">
                        <div className="min-w-0">
                          <p className="truncate text-sm font-medium text-[var(--cmms-text-primary)]">{m.name}</p>
                          {m.component && <p className="text-xs text-[var(--cmms-text-secondary)]">{m.component}</p>}
                        </div>
                        <span className="shrink-0 text-sm font-bold text-[var(--cmms-text-primary)]">{m.c} ครั้ง</span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </Card>

            <Card padding={0}>
              <div className="border-b p-5 flex-row items-center justify-between">
                <div>
                  <h2 className="text-base font-semibold text-[var(--cmms-text-primary)]">Top เครื่องจักร</h2>
                  <p className="text-[var(--cmms-text-secondary)]">เครื่องที่มีเหตุการณ์ความเสียหายมากที่สุด</p>
                </div>
                <Wrench size={18} className="text-[var(--cmms-text-secondary)]" aria-hidden="true" />
              </div>
              <div>
                {topAssets.length === 0 ? (
                  <EmptyState title="ยังไม่มีข้อมูล" description="ยังไม่มีเหตุการณ์ความเสียหาย" icon={<Wrench size={40} />} />
                ) : (
                  <ul className="space-y-3">
                    {topAssets.map((a, i) => (
                      <li key={i} className="flex items-center justify-between gap-3">
                        <div className="min-w-0">
                          <p className="truncate text-sm font-medium text-[var(--cmms-text-primary)]">
                            <span className="font-mono text-xs text-[var(--cmms-text-secondary)]">{a.code}</span> {a.name}
                          </p>
                          <p className="text-xs text-[var(--cmms-text-secondary)]">{fmtDuration(a.downtime_minutes)} downtime</p>
                        </div>
                        <span className="shrink-0 text-sm font-bold text-[var(--cmms-text-primary)]">{a.c} ครั้ง</span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </Card>
          </div>

          <Card padding={0}>
            <div className="border-b p-5 flex-row items-center justify-between">
              <div>
                <h2 className="text-base font-semibold text-[var(--cmms-text-primary)]">สัญญาณ "เสียซ้ำ" (Repeat Failure Suspected)</h2>
                <p className="text-[var(--cmms-text-secondary)]">คำนวณจากข้อมูลจริงในหน้าต่าง {dashboard?.dashboard.config.repeat_window_days} วัน — เป็นข้อสังเกต ไม่ใช่ข้อสรุปสาเหตุอัตโนมัติ</p>
              </div>
              <AlertTriangle size={18} className="text-[var(--cmms-warning)]" aria-hidden="true" />
            </div>
            <div>
              {repeat.length === 0 ? (
                <EmptyState title="ไม่มีสัญญาณเสียซ้ำ" description="ยังไม่มีเหตุการณ์ที่เข้าข่ายเกิดซ้ำในหน้าต่างที่กำหนด" icon={<AlertTriangle size={40} />} />
              ) : (
                <div className="overflow-x-auto">
                  <Table className="w-full min-w-[640px] text-left text-sm">
                    <thead>
                      <tr className="border-b border-[var(--cmms-border)] text-xs  text-[var(--cmms-text-secondary)]">
                        <th scope="col" className="px-3 py-2">เหตุการณ์</th>
                        <th scope="col" className="px-3 py-2">เครื่องจักร</th>
                        <th scope="col" className="px-3 py-2">โหมด</th>
                        <th scope="col" className="px-3 py-2">ครั้งในหน้าต่าง</th>
                        <th scope="col" className="px-3 py-2">Downtime</th>
                        <th scope="col" className="px-3 py-2"><span className="sr-only">การกระทำ</span></th>
                      </tr>
                    </thead>
                    <tbody>
                      {repeat.map((r) => (
                        <tr key={r.id} className="border-b border-[var(--cmms-border)] last:border-0 hover:bg-[var(--cmms-bg-muted)]">
                          <td className="px-3 py-2 font-mono text-xs">{r.event_code}</td>
                          <td className="px-3 py-2">{r.asset_code} — {r.asset_name}</td>
                          <td className="px-3 py-2">{r.failure_mode_name ?? "—"}</td>
                          <td className="px-3 py-2"><Badge variant="danger" dot>{r.occurrences} ครั้ง</Badge></td>
                          <td className="px-3 py-2">{fmtDuration(r.downtime_minutes)}</td>
                          <td className="px-3 py-2">
                            <a href={`/rca/events?q=${r.event_code}`} className={buttonVariants({ variant: "ghost", size: "icon-xs" })} aria-label={`เปิดเหตุการณ์ ${r.event_code}`}><ArrowRight size={14} aria-hidden="true" /></a>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </Table>
                </div>
              )}
            </div>
          </Card>

          <Card padding={0}>
            <div className="border-b p-5 flex-row items-center justify-between">
              <div>
                <h2 className="text-base font-semibold text-[var(--cmms-text-primary)]">RCA ที่ต้องติดตาม (CAPA/Actions)</h2>
                <p className="text-[var(--cmms-text-secondary)]">รายการ RCA ที่ยังไม่ปิดหรือมี action ค้าง เพื่อปิดวงจรการแก้ไขและป้องกันซ้ำ</p>
              </div>
              <ClipboardList size={18} className="text-[var(--cmms-text-secondary)]" aria-hidden="true" />
            </div>
            <div>
              {trackRcas.length === 0 ? (
                <EmptyState title="ไม่มี RCA ที่ต้องติดตาม" description="ไม่มี RCA ที่เปิดอยู่หรือมี action ค้างในขณะนี้" icon={<ClipboardList size={40} />} />
              ) : (
                <div className="overflow-x-auto">
                  <Table className="w-full min-w-[760px] text-left text-sm">
                    <thead>
                      <tr className="border-b border-[var(--cmms-border)] text-xs  text-[var(--cmms-text-secondary)]">
                        <th scope="col" className="px-3 py-2">RCA</th>
                        <th scope="col" className="px-3 py-2">หัวข้อ/เครื่องจักร</th>
                        <th scope="col" className="px-3 py-2">สถานะ</th>
                        <th scope="col" className="px-3 py-2">Actions ค้าง</th>
                        <th scope="col" className="px-3 py-2">กำหนดเสร็จ</th>
                        <th scope="col" className="px-3 py-2">ผู้รับผิดชอบ</th>
                        <th scope="col" className="px-3 py-2"><span className="sr-only">การกระทำ</span></th>
                      </tr>
                    </thead>
                    <tbody>
                      {trackRcas.map((r) => {
                        const overdue = r.due_date ? new Date(r.due_date).getTime() < Date.now() && !["closed", "cancelled"].includes(String(r.status)) : false;
                        return (
                          <tr key={r.id} className="border-b border-[var(--cmms-border)] last:border-0 hover:bg-[var(--cmms-bg-muted)]">
                            <td className="px-3 py-2 font-mono text-xs">{r.rca_code}</td>
                            <td className="px-3 py-2">
                              <div className="font-medium text-[var(--cmms-text-primary)]">{r.title || "—"}</div>
                              <div className="text-xs text-[var(--cmms-text-secondary)]">{[r.asset_code, r.asset_name].filter(Boolean).join(" — ") || "—"}</div>
                            </td>
                            <td className="px-3 py-2">{statusBadge(String(r.status))}</td>
                            <td className="px-3 py-2">
                              <Badge variant={Number(r.open_actions || 0) > 0 ? "warning" : "neutral"} dot>
                                {Number(r.open_actions || 0)} / {Number(r.total_actions || 0)}
                              </Badge>
                            </td>
                            <td className="px-3 py-2">
                              {r.due_date ? (
                                <span className={overdue ? "font-medium text-[var(--cmms-danger)]" : ""}>
                                  {String(r.due_date).slice(0, 10)}{overdue ? " (เกินกำหนด)" : ""}
                                </span>
                              ) : "—"}
                            </td>
                            <td className="px-3 py-2">{r.assignee_name || "—"}</td>
                            <td className="px-3 py-2">
                              <a href={`/rca/${r.id}`} className={buttonVariants({ variant: "ghost", size: "icon-xs" })} aria-label={`เปิด ${r.rca_code}`}>
                                <ArrowRight size={14} aria-hidden="true" />
                              </a>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </Table>
                </div>
              )}
            </div>
          </Card>
        </>
      )}
    </div>
  );
}