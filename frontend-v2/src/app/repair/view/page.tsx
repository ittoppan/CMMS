"use client";

import { Suspense, useEffect, useMemo, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import {
  Alert,
  Button,
  Card,
  Descriptions,
  Image,
  Spin,
  Timeline,
  Typography,
} from "antd";
import { useAuth } from "@/lib/auth/auth-context";
import { getUserGroup } from "@/config/user-groups";
import { apiJson } from "@/lib/api";
import { buildBackHref } from "@/lib/use-url-list-state";
import { usePermission } from "@/lib/use-permission";
import {
  PageHeader,
  BottomNav,
  StatusTag,
  ForbiddenState,
} from "@/components/shared";
import {
  contaminateLabel,
  formatDateTime,
  formatMoney,
  splitPaths,
} from "@/lib/repair/format";

interface CostBreakdown {
  total?: number;
  parts?: { total?: number; lines_count?: number };
  labor?: { value?: number };
  external?: { value?: number };
  unavailable?: string[];
}

interface RepairDetail {
  id: number;
  work_order_no: string | null;
  title: string | null;
  description: string | null;
  failure_report: string | null;
  status: string | null;
  priority: string | null;
  asset_id: number | null;
  asset_name: string | null;
  department_id: number | null;
  assigned_name: string | null;
  creator_name: string | null;
  receiver_name: string | null;
  created_at: string | null;
  updated_at: string | null;
  actual_start_at: string | null;
  completed_at: string | null;
  downtime_start: string | null;
  downtime_end: string | null;
  downtime_minutes: number | null;
  estimated_completion_date: string | null;
  sla_due_at: string | null;
  diagnosis: string | null;
  root_cause: string | null;
  solution: string | null;
  resolution: string | null;
  notes: string | null;
  outsource_by: string | null;
  failure_code: string | null;
  repair_code: string | null;
  contaminate_checking: string | null;
  machine_status: string | null;
  production_line_status: string | null;
  product_lot_no: string | null;
  safety_related: number | string | null;
  cost_labor: number | null;
  cost_outsource: number | null;
  repair_time_minutes: number | null;
  parts_cost: number | null;
  cost_breakdown: CostBreakdown | null;
  rating_score: number | null;
  rating_comment: string | null;
  before_image_path: string | null;
  after_image_path: string | null;
  receiver_signature_path: string | null;
}

interface DeptOption {
  id: number;
  name: string;
}

interface ActivityRow {
  id: number;
  action: string;
  description: string | null;
  created_at: string | null;
  user_name: string | null;
}

interface PartRow {
  code: string;
  name: string;
  quantity_used: number | null;
  unit_price: number | null;
}

const text = (value: string | number | null | undefined) =>
  value === null || value === undefined || value === "" ? "-" : String(value);

function RepairViewContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { user, can } = useAuth();
  const access = usePermission("repair", "view");
  const group = user ? getUserGroup(user.role_id, user.role_name) : null;
  const id = searchParams.get("id");
  const backHref = useMemo(
    () => buildBackHref("/repair", searchParams),
    [searchParams]
  );

  const [data, setData] = useState<RepairDetail | null>(null);
  const [departments, setDepartments] = useState<DeptOption[]>([]);
  const [activity, setActivity] = useState<ActivityRow[]>([]);
  const [parts, setParts] = useState<PartRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!id || access !== "granted") return;
    let active = true;
    (async () => {
      setLoading(true);
      setError(null);
      try {
        const [detail, deptData, activityRows, partRows] = await Promise.all([
          apiJson<RepairDetail>(`/api/v1/repair.php?id=${id}`),
          apiJson<DeptOption[]>("/api/v1/departments.php").catch(() => []),
          apiJson<ActivityRow[]>(`/api/v1/repair.php?activity=1&id=${id}`).catch(
            () => []
          ),
          apiJson<PartRow[]>(`/api/v1/repair.php?parts=1&id=${id}`).catch(
            () => []
          ),
        ]);
        if (!active) return;
        if (!detail) throw new Error("ไม่พบข้อมูลงาน");
        setData(detail);
        setDepartments(Array.isArray(deptData) ? deptData : []);
        setActivity(Array.isArray(activityRows) ? activityRows : []);
        setParts(Array.isArray(partRows) ? partRows : []);
      } catch (e) {
        if (active) setError(e instanceof Error ? e.message : "โหลดข้อมูลไม่สำเร็จ");
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [id, access]);

  if (access === "pending") {
    return null;
  }

  if (access === "denied") {
    return (
      <ForbiddenState message="คุณไม่มีสิทธิ์ดูรายละเอียดงานซ่อม กรุณาติดต่อผู้ดูแลระบบหากต้องการสิทธิ์เพิ่มเติม" />
    );
  }

  if (!id) {
    return <Alert type="error" title="ไม่พบเลขที่งาน" showIcon />;
  }

  if (loading) {
    return (
      <div style={{ display: "flex", justifyContent: "center", padding: 48 }}>
        <Spin />
      </div>
    );
  }

  if (error || !data) {
    return (
      <Alert
        type="error"
        title="โหลดข้อมูลไม่สำเร็จ"
        description={error || "ไม่พบข้อมูล"}
        showIcon
      />
    );
  }

  const deptName =
    departments.find((d) => d.id === data.department_id)?.name ||
    text(data.department_id);
  const beforeImages = splitPaths(data.before_image_path);
  const afterImages = splitPaths(data.after_image_path);
  const cost = data.cost_breakdown;
  const partsTotal = cost?.parts?.total ?? data.parts_cost ?? 0;

  return (
    <div style={{ paddingBottom: group ? 72 : 16 }}>
      <PageHeader
        title={data.work_order_no || `WO-${data.id}`}
        subtitle={data.title || undefined}
        statusTag={<StatusTag status={data.status} priority={data.priority} />}
        actions={
          can("repair", "edit") ? (
            <Button
              type="primary"
              onClick={() =>
                router.push(buildBackHref("/repair/form", searchParams, []))
              }
            >
              แก้ไข
            </Button>
          ) : null
        }
        showBack
        backHref={backHref}
      />

      <Card title="ข้อมูลใบแจ้งซ่อม" style={{ marginBottom: 12 }}>
        <Descriptions column={{ xs: 1, md: 2 }} bordered size="small">
          <Descriptions.Item label="เลขที่ใบงาน">
            {text(data.work_order_no)}
          </Descriptions.Item>
          <Descriptions.Item label="ชื่องาน">{text(data.title)}</Descriptions.Item>
          <Descriptions.Item label="เครื่องจักร">
            {text(data.asset_name || data.asset_id)}
          </Descriptions.Item>
          <Descriptions.Item label="แผนก">{deptName}</Descriptions.Item>
          <Descriptions.Item label="ผู้แจ้ง">
            {text(data.creator_name || data.receiver_name)}
          </Descriptions.Item>
          <Descriptions.Item label="ผู้รับผิดชอบ">
            {text(data.assigned_name) === "-" ? "ยังไม่มอบหมาย" : data.assigned_name}
          </Descriptions.Item>
          <Descriptions.Item label="วันที่แจ้ง">
            {formatDateTime(data.created_at)}
          </Descriptions.Item>
          <Descriptions.Item label="สถานะเครื่อง">
            {text(data.machine_status)}
          </Descriptions.Item>
          <Descriptions.Item label="สถานะไลน์ผลิต">
            {text(data.production_line_status)}
          </Descriptions.Item>
          <Descriptions.Item label="Lot No.">
            {text(data.product_lot_no)}
          </Descriptions.Item>
          <Descriptions.Item label="Safety related">
            {Number(data.safety_related) === 1 ? "ใช่" : "ไม่ใช่"}
          </Descriptions.Item>
          <Descriptions.Item label="รายละเอียด">
            {text(data.description)}
          </Descriptions.Item>
          <Descriptions.Item label="อาการ / รายงานความเสียหาย" span={2}>
            {text(data.failure_report)}
          </Descriptions.Item>
        </Descriptions>
      </Card>

      <Card title="การวินิจฉัยและซ่อม" style={{ marginBottom: 12 }}>
        <Descriptions column={{ xs: 1, md: 2 }} bordered size="small">
          <Descriptions.Item label="อาการที่วินิจฉัย">
            {text(data.diagnosis)}
          </Descriptions.Item>
          <Descriptions.Item label="สาเหตุราก">
            {text(data.root_cause)}
          </Descriptions.Item>
          <Descriptions.Item label="วิธีแก้ไข" span={2}>
            {text(data.solution || data.resolution)}
          </Descriptions.Item>
          <Descriptions.Item label="หมายเหตุ">{text(data.notes)}</Descriptions.Item>
          <Descriptions.Item label="Outsource By">
            {text(data.outsource_by)}
          </Descriptions.Item>
          <Descriptions.Item label="Failure Code">
            {text(data.failure_code)}
          </Descriptions.Item>
          <Descriptions.Item label="Repair Code">
            {text(data.repair_code)}
          </Descriptions.Item>
          <Descriptions.Item label="ผลตรวจการปนเปื้อน" span={2}>
            {contaminateLabel(data.contaminate_checking)}
          </Descriptions.Item>
        </Descriptions>
      </Card>

      <Card title="เวลาและค่าใช้จ่าย" style={{ marginBottom: 12 }}>
        <Descriptions column={{ xs: 1, md: 2 }} bordered size="small">
          <Descriptions.Item label="เริ่มซ่อมจริง">
            {formatDateTime(data.actual_start_at)}
          </Descriptions.Item>
          <Descriptions.Item label="เสร็จซ่อม">
            {formatDateTime(data.completed_at)}
          </Descriptions.Item>
          <Descriptions.Item label="Downtime เริ่ม">
            {formatDateTime(data.downtime_start)}
          </Descriptions.Item>
          <Descriptions.Item label="Downtime สิ้นสุด">
            {formatDateTime(data.downtime_end)}
          </Descriptions.Item>
          <Descriptions.Item label="BD Time (นาที)">
            {text(data.downtime_minutes)}
          </Descriptions.Item>
          <Descriptions.Item label="เวลาซ่อมจริง (นาที)">
            {text(data.repair_time_minutes)}
          </Descriptions.Item>
          <Descriptions.Item label="คาดว่าจะเสร็จ">
            {formatDateTime(data.estimated_completion_date)}
          </Descriptions.Item>
          <Descriptions.Item label="SLA ครบกำหนด">
            {formatDateTime(data.sla_due_at)}
          </Descriptions.Item>
          <Descriptions.Item label="ค่าอะไหล่">
            {formatMoney(partsTotal)} บาท
          </Descriptions.Item>
          <Descriptions.Item label="ค่าแรง">
            {formatMoney(cost?.labor?.value ?? data.cost_labor)} บาท
          </Descriptions.Item>
          <Descriptions.Item label="ค่าจ้างภายนอก">
            {formatMoney(cost?.external?.value ?? data.cost_outsource)} บาท
          </Descriptions.Item>
          <Descriptions.Item label="รวมทั้งสิ้น">
            <Typography.Text strong>
              {formatMoney(cost?.total)} บาท
            </Typography.Text>
          </Descriptions.Item>
        </Descriptions>
      </Card>

      {parts.length > 0 ? (
        <Card title="อะไหล่ที่ใช้ซ่อม" style={{ marginBottom: 12 }}>
          <Descriptions column={1} bordered size="small">
            {parts.map((part) => (
              <Descriptions.Item key={`${part.code}-${part.name}`} label={part.code}>
                {part.name} × {formatMoney(part.quantity_used)} @{" "}
                {formatMoney(part.unit_price)} บาท
              </Descriptions.Item>
            ))}
          </Descriptions>
        </Card>
      ) : null}

      <Card title="ผู้รับงาน" style={{ marginBottom: 12 }}>
        <Descriptions column={1} bordered size="small">
          <Descriptions.Item label="ชื่อผู้รับงาน">
            {text(data.receiver_name)}
          </Descriptions.Item>
          <Descriptions.Item label="ลายเซ็น">
            {data.receiver_signature_path ? (
              <Image
                src={data.receiver_signature_path}
                alt="ลายเซ็นผู้รับงาน"
                width={220}
              />
            ) : (
              "ยังไม่มีลายเซ็น"
            )}
          </Descriptions.Item>
          {data.rating_score ? (
            <Descriptions.Item label="คะแนนประเมิน">
              {data.rating_score} / 5 {data.rating_comment ? `— ${data.rating_comment}` : ""}
            </Descriptions.Item>
          ) : null}
        </Descriptions>
      </Card>

      {beforeImages.length > 0 || afterImages.length > 0 ? (
        <Card title="รูปภาพประกอบ" style={{ marginBottom: 12 }}>
          {(["before", "after"] as const).map((kind) => {
            const images = kind === "before" ? beforeImages : afterImages;
            if (images.length === 0) return null;
            return (
              <div key={kind} style={{ marginBottom: 12 }}>
                <Typography.Text type="secondary">
                  {kind === "before" ? "ก่อนซ่อม" : "หลังซ่อม"}
                </Typography.Text>
                <Image.PreviewGroup>
                  <div style={{ display: "flex", flexWrap: "wrap", gap: 8, marginTop: 8 }}>
                    {images.map((src, index) => (
                      <Image
                        key={`${kind}-${index}`}
                        src={src}
                        alt={`${kind === "before" ? "ก่อนซ่อม" : "หลังซ่อม"} ${index + 1}`}
                        width={140}
                        height={100}
                        style={{ objectFit: "cover", borderRadius: 6 }}
                      />
                    ))}
                  </div>
                </Image.PreviewGroup>
              </div>
            );
          })}
        </Card>
      ) : null}

      {activity.length > 0 ? (
        <Card title="ไทม์ไลน์การซ่อม">
          <Timeline
            items={activity.map((row) => ({
              key: row.id,
              children: (
                <div>
                  <Typography.Text strong>
                    {row.description || row.action}
                  </Typography.Text>
                  <div>
                    <Typography.Text type="secondary" style={{ fontSize: 12 }}>
                      {formatDateTime(row.created_at)}
                      {row.user_name ? ` · ${row.user_name}` : ""}
                    </Typography.Text>
                  </div>
                </div>
              ),
            }))}
          />
        </Card>
      ) : null}

      {group ? <BottomNav group={group} /> : null}
    </div>
  );
}

export default function RepairViewPage() {
  return (
    <Suspense
      fallback={
        <div style={{ display: "flex", justifyContent: "center", padding: 48 }}>
          <Spin />
        </div>
      }
    >
      <RepairViewContent />
    </Suspense>
  );
}
