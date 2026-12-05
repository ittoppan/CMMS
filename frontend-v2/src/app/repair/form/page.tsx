"use client";

import { Suspense, useEffect, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import {
  App,
  Button,
  Card,
  Descriptions,
  Form,
  Input,
  InputNumber,
  Select,
  Spin,
  Switch,
} from "antd";
import { useAuth } from "@/lib/auth/auth-context";
import { getUserGroup } from "@/config/user-groups";
import { apiJson } from "@/lib/api";
import {
  PageHeader,
  BottomNav,
  ForbiddenState,
  SignaturePad,
} from "@/components/shared";
import { useUnsavedChangesGuard } from "@/lib/use-unsaved-changes-guard";
import { usePermission } from "@/lib/use-permission";
import { buildBackHref } from "@/lib/use-url-list-state";
import {
  CONTAMINATE_OPTIONS,
  formatDateTime,
} from "@/lib/repair/format";

interface AssetOption {
  id: number;
  code: string;
  name: string;
}

interface DeptOption {
  id: number;
  name: string;
}

interface CodeOption {
  id: number;
  code: string;
  name: string;
}

interface ReferenceCodes {
  failure_codes?: CodeOption[];
  repair_codes?: CodeOption[];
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
  created_at: string | null;
  actual_start_at: string | null;
  completed_at: string | null;
  downtime_start: string | null;
  downtime_end: string | null;
  downtime_minutes: number | null;
  cost_labor: number | null;
  cost_outsource: number | null;
  contaminate_checking: string | null;
  outsource_by: string | null;
  receiver_name: string | null;
  receiver_signature_path: string | null;
  failure_code_id: number | null;
  repair_code_id: number | null;
  root_cause: string | null;
  solution: string | null;
  notes: string | null;
  machine_status: string | null;
  product_lot_no: string | null;
  safety_related: number | string | null;
  updated_at: string | null;
}

const PRIORITY_OPTIONS = [
  { value: "low", label: "ต่ำ" },
  { value: "medium", label: "ปานกลาง" },
  { value: "high", label: "สูง" },
  { value: "critical", label: "วิกฤต" },
];

const STATUS_OPTIONS = [
  { value: "open", label: "เปิดงาน / รอดำเนินการ" },
  { value: "pending", label: "รอ" },
  { value: "in_progress", label: "กำลังซ่อม" },
  { value: "waiting_parts", label: "รออะไหล่" },
  { value: "completed", label: "ซ่อมเสร็จแล้ว" },
  { value: "cancelled", label: "ยกเลิก" },
];

const NEW_REPAIR_DEFAULTS = {
  priority: "medium",
  status: "open",
  contaminate_checking: "not_checked",
};

function RepairFormContent() {
  const searchParams = useSearchParams();
  const id = searchParams.get("id");
  const isEdit = Boolean(id);
  const backHref = buildBackHref("/repair", searchParams);

  const { message } = App.useApp();
  const { user } = useAuth();
  // Technicians carry complete/start/pause but never edit, and this form is the
  // only way they close a job out, so "complete" also authorises the edit screen.
  const allowed = usePermission("repair", isEdit ? ["edit", "complete"] : "create");
  const group = user ? getUserGroup(user.role_id, user.role_name) : null;

  const [form] = Form.useForm();
  const currentStatus = Form.useWatch("status", form) as string | undefined;
  const isClosing = currentStatus === "completed";

  const [assets, setAssets] = useState<AssetOption[]>([]);
  const [departments, setDepartments] = useState<DeptOption[]>([]);
  const [failureCodes, setFailureCodes] = useState<CodeOption[]>([]);
  const [repairCodes, setRepairCodes] = useState<CodeOption[]>([]);
  const [detail, setDetail] = useState<RepairDetail | null>(null);
  const [initialStatus, setInitialStatus] = useState<string>("open");
  const [signature, setSignature] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const updatedAt = useRef<string | null>(null);
  useUnsavedChangesGuard(form, submitting);

  useEffect(() => {
    if (!allowed) return;
    let active = true;
    (async () => {
      setLoading(true);
      try {
        const [assetData, deptData] = await Promise.all([
          apiJson<AssetOption[]>("/api/v1/asset_registry.php"),
          apiJson<DeptOption[]>("/api/v1/departments.php"),
        ]);
        if (!active) return;
        setAssets(Array.isArray(assetData) ? assetData : []);
        setDepartments(Array.isArray(deptData) ? deptData : []);

        if (!id) return;

        const [res, codes] = await Promise.all([
          apiJson<RepairDetail>(`/api/v1/repair.php?id=${id}`),
          apiJson<ReferenceCodes>("/api/v1/repair.php?reference=codes").catch(
            () => ({}) as ReferenceCodes
          ),
        ]);
        if (!active) return;
        if (!res) throw new Error("ไม่พบข้อมูลงาน");
        updatedAt.current = res.updated_at || null;
        setDetail(res);
        setInitialStatus(res.status || "open");
        setSignature(res.receiver_signature_path || null);
        setFailureCodes(Array.isArray(codes?.failure_codes) ? codes.failure_codes : []);
        setRepairCodes(Array.isArray(codes?.repair_codes) ? codes.repair_codes : []);
        form.setFieldsValue({
          title: res.title || "",
          description: res.description || "",
          failure_report: res.failure_report || "",
          priority: res.priority || NEW_REPAIR_DEFAULTS.priority,
          status: res.status || NEW_REPAIR_DEFAULTS.status,
          asset_id: res.asset_id ?? undefined,
          department_id: res.department_id ?? undefined,
          machine_status: res.machine_status || "",
          product_lot_no: res.product_lot_no || "",
          safety_related: Number(res.safety_related) === 1,
          contaminate_checking:
            res.contaminate_checking || NEW_REPAIR_DEFAULTS.contaminate_checking,
          root_cause: res.root_cause || "",
          solution: res.solution || "",
          notes: res.notes || "",
          outsource_by: res.outsource_by || "",
          downtime_minutes: res.downtime_minutes ?? null,
          cost_labor: res.cost_labor ?? null,
          cost_outsource: res.cost_outsource ?? null,
          failure_code_id: res.failure_code_id ?? undefined,
          repair_code_id: res.repair_code_id ?? undefined,
          receiver_name: res.receiver_name || "",
        });
      } catch (e) {
        if (active) message.error(e instanceof Error ? e.message : "โหลดข้อมูลไม่สำเร็จ");
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [id, form, message, allowed]);

  const needsSignature = isClosing && initialStatus !== "completed" && !signature;

  const handleUpdate = async (values: Record<string, unknown>) => {
    if (needsSignature) {
      message.error("กรุณาให้ผู้แจ้งเซ็นรับงานก่อนปิดงาน");
      return;
    }
    setSubmitting(true);
    try {
      const payload: Record<string, unknown> = {
        status: values.status,
        priority: values.priority,
        root_cause: values.root_cause || "",
        solution: values.solution || "",
        notes: values.notes || "",
        outsource_by: String(values.outsource_by || "").trim(),
        contaminate_checking: values.contaminate_checking,
        downtime_minutes: values.downtime_minutes ?? null,
        cost_labor: values.cost_labor ?? null,
        cost_outsource: values.cost_outsource ?? null,
        failure_code_id: values.failure_code_id ?? null,
        repair_code_id: values.repair_code_id ?? null,
        receiver_name: values.receiver_name || "",
      };
      if (signature) payload.receiver_signature_path = signature;
      if (updatedAt.current) payload.base_updated_at = updatedAt.current;

      const data = await apiJson<{
        success?: boolean;
        error?: string;
        updated_at?: string;
      }>(`/api/v1/repair.php?id=${id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      if (data?.success === false) throw new Error(data?.error || "บันทึกไม่สำเร็จ");
      message.success("บันทึกสำเร็จ");
      if (data?.updated_at) updatedAt.current = data.updated_at;
      setInitialStatus(String(values.status || initialStatus));
    } catch (e) {
      message.error(e instanceof Error ? e.message : "บันทึกไม่สำเร็จ");
    } finally {
      setSubmitting(false);
    }
  };

  const handleCreate = async (values: Record<string, unknown>) => {
    setSubmitting(true);
    try {
      const data = await apiJson<{
        id?: number;
        work_order_no?: string;
        success?: boolean;
      }>("/api/v1/repair.php", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: values.title,
          description: values.description || "",
          failure_report: values.failure_report || "",
          priority: values.priority,
          status: NEW_REPAIR_DEFAULTS.status,
          asset_id: values.asset_id ?? null,
          department_id: values.department_id ?? null,
          machine_status: values.machine_status || "",
          product_lot_no: values.product_lot_no || "",
          safety_related: values.safety_related ? 1 : 0,
        }),
      });
      message.success(
        `ส่งแจ้งซ่อมสำเร็จ: ${
          data?.work_order_no || (data?.id ? `WO-${data.id}` : "สำเร็จ")
        }`
      );
      form.resetFields();
      form.setFieldsValue(NEW_REPAIR_DEFAULTS);
    } catch (e) {
      message.error(e instanceof Error ? e.message : "บันทึกไม่สำเร็จ");
    } finally {
      setSubmitting(false);
    }
  };

  if (!allowed) {
    return (
      <ForbiddenState
        message={
          isEdit
            ? "คุณไม่มีสิทธิ์แก้ไขงานซ่อม กรุณาติดต่อผู้ดูแลระบบหากต้องการสิทธิ์เพิ่มเติม"
            : "คุณไม่มีสิทธิ์แจ้งซ่อม กรุณาติดต่อผู้ดูแลระบบหากต้องการสิทธิ์เพิ่มเติม"
        }
      />
    );
  }

  if (loading) {
    return (
      <div style={{ display: "flex", justifyContent: "center", padding: 48 }}>
        <Spin />
      </div>
    );
  }

  return (
    <div style={{ paddingBottom: group ? 72 : 16 }}>
      <PageHeader
        title={isEdit ? "บันทึกข้อมูลซ่อม" : "แจ้งซ่อม"}
        subtitle={
          isEdit
            ? detail?.work_order_no || (id ? `WO-${id}` : undefined)
            : "เปิดใบแจ้งซ่อมใหม่"
        }
        showBack
        backHref={backHref}
      />

      {isEdit && detail ? (
        <Card size="small" style={{ marginBottom: 16 }}>
          <Descriptions column={{ xs: 1, md: 2 }} size="small">
            <Descriptions.Item label="เครื่องจักร">
              {detail.asset_name || detail.asset_id || "-"}
            </Descriptions.Item>
            <Descriptions.Item label="วันที่แจ้ง">
              {formatDateTime(detail.created_at)}
            </Descriptions.Item>
            <Descriptions.Item label="เริ่มซ่อมจริง">
              {formatDateTime(detail.actual_start_at)}
            </Descriptions.Item>
            <Descriptions.Item label="เสร็จซ่อม">
              {formatDateTime(detail.completed_at)}
            </Descriptions.Item>
            <Descriptions.Item label="Downtime เริ่ม">
              {formatDateTime(detail.downtime_start)}
            </Descriptions.Item>
            <Descriptions.Item label="Downtime สิ้นสุด">
              {formatDateTime(detail.downtime_end)}
            </Descriptions.Item>
          </Descriptions>
          <div style={{ marginTop: 8, fontSize: 12, color: "rgba(0,0,0,0.45)" }}>
            เวลาเริ่ม/เสร็จซ่อมถูกประทับอัตโนมัติตามการเปลี่ยนสถานะ ไม่สามารถแก้ไขได้
          </div>
        </Card>
      ) : null}

      <Form
        form={form}
        layout="vertical"
        onFinish={isEdit ? handleUpdate : handleCreate}
        initialValues={NEW_REPAIR_DEFAULTS}
      >
        {isEdit ? (
          <>
            <Form.Item
              name="status"
              label="สถานะงาน"
              rules={[{ required: true, message: "กรุณาเลือกสถานะ" }]}
            >
              <Select options={STATUS_OPTIONS} />
            </Form.Item>

            <Form.Item
              name="priority"
              label="ความเร่งด่วน"
              rules={[{ required: true, message: "กรุณาเลือกความเร่งด่วน" }]}
            >
              <Select options={PRIORITY_OPTIONS} />
            </Form.Item>

            <Form.Item
              name="contaminate_checking"
              label="ผลตรวจการปนเปื้อน"
              rules={[
                {
                  validator: (_, value) =>
                    isClosing && (!value || value === "not_checked")
                      ? Promise.reject(
                          new Error("ต้องระบุผลตรวจการปนเปื้อนก่อนปิดงาน")
                        )
                      : Promise.resolve(),
                },
              ]}
              extra="จำเป็นเมื่อเปลี่ยนสถานะเป็น “ซ่อมเสร็จแล้ว”"
            >
              <Select options={[...CONTAMINATE_OPTIONS]} />
            </Form.Item>

            <Form.Item
              name="root_cause"
              label="Root Cause (สาเหตุของปัญหา)"
              rules={
                isClosing
                  ? [{ required: true, message: "กรุณาระบุสาเหตุของปัญหา" }]
                  : []
              }
            >
              <Input.TextArea rows={3} />
            </Form.Item>

            <Form.Item
              name="solution"
              label="Solution (รายละเอียดการซ่อม)"
              rules={
                isClosing
                  ? [{ required: true, message: "กรุณาระบุรายละเอียดการซ่อม" }]
                  : []
              }
            >
              <Input.TextArea rows={3} />
            </Form.Item>

            <Form.Item name="failure_code_id" label="Failure Code (รหัสการเสีย)">
              <Select
                allowClear
                showSearch
                optionFilterProp="label"
                placeholder="เลือกรหัสการเสีย"
                options={failureCodes.map((c) => ({
                  value: c.id,
                  label: `${c.code} — ${c.name}`,
                }))}
              />
            </Form.Item>

            <Form.Item name="repair_code_id" label="Repair Code (รหัสการซ่อม)">
              <Select
                allowClear
                showSearch
                optionFilterProp="label"
                placeholder="เลือกรหัสการซ่อม"
                options={repairCodes.map((c) => ({
                  value: c.id,
                  label: `${c.code} — ${c.name}`,
                }))}
              />
            </Form.Item>

            <Form.Item name="notes" label="หมายเหตุ">
              <Input.TextArea rows={2} />
            </Form.Item>

            <Form.Item name="outsource_by" label="Outsource By">
              <Input placeholder="ชื่อบริษัท/ผู้รับเหมาภายนอก (ถ้ามี)" />
            </Form.Item>

            <Form.Item name="downtime_minutes" label="BD Time (นาที)">
              <InputNumber min={0} style={{ width: "100%" }} />
            </Form.Item>

            <Form.Item name="cost_labor" label="ค่าแรง (บาท)">
              <InputNumber min={0} style={{ width: "100%" }} />
            </Form.Item>

            <Form.Item name="cost_outsource" label="ค่าจ้างภายนอก (บาท)">
              <InputNumber min={0} style={{ width: "100%" }} />
            </Form.Item>

            <Form.Item name="receiver_name" label="ชื่อผู้รับงาน / ผู้แจ้ง">
              <Input placeholder="ชื่อผู้เซ็นรับงาน" />
            </Form.Item>

            <Form.Item
              label="ลายเซ็นผู้รับงาน"
              required={isClosing && initialStatus !== "completed"}
              extra={
                isClosing
                  ? "จำเป็นเมื่อปิดงาน — ให้ผู้แจ้งเซ็นรับงานจากช่าง"
                  : "เซ็นได้เมื่อต้องปิดงาน"
              }
            >
              <SignaturePad value={signature} onChange={setSignature} />
            </Form.Item>
          </>
        ) : (
          <>
            <Form.Item
              name="title"
              label="หัวข้อ/ชื่องาน"
              rules={[{ required: true, message: "กรุณากรอกหัวข้อ" }]}
            >
              <Input placeholder="เช่น เครื่องจักรหยุดทำงาน" />
            </Form.Item>

            <Form.Item name="asset_id" label="เครื่องจักร">
              <Select
                showSearch
                allowClear
                optionFilterProp="label"
                placeholder="เลือกเครื่องจักร (ถ้ามี)"
                options={assets.map((a) => ({
                  value: a.id,
                  label: `${a.code} - ${a.name}`,
                }))}
              />
            </Form.Item>

            <Form.Item name="department_id" label="แผนก">
              <Select
                showSearch
                allowClear
                optionFilterProp="label"
                placeholder="เลือกแผนก"
                options={departments.map((d) => ({
                  value: d.id,
                  label: d.name,
                }))}
              />
            </Form.Item>

            <Form.Item
              name="priority"
              label="ความเร่งด่วน"
              rules={[{ required: true, message: "กรุณาเลือกความเร่งด่วน" }]}
            >
              <Select options={PRIORITY_OPTIONS} />
            </Form.Item>

            <Form.Item name="description" label="รายละเอียด">
              <Input.TextArea rows={4} placeholder="อธิบายปัญหาที่พบ" />
            </Form.Item>

            <Form.Item name="failure_report" label="อาการ / รายงานความเสียหาย">
              <Input.TextArea rows={3} />
            </Form.Item>

            <Form.Item name="machine_status" label="สถานะเครื่อง">
              <Input placeholder="เช่น stopped, running, limited" />
            </Form.Item>

            <Form.Item name="product_lot_no" label="Lot No.">
              <Input />
            </Form.Item>

            <Form.Item
              name="safety_related"
              label="เกี่ยวกับความปลอดภัย"
              valuePropName="checked"
            >
              <Switch />
            </Form.Item>
          </>
        )}

        <Form.Item>
          <Button type="primary" htmlType="submit" loading={submitting}>
            {isEdit ? "บันทึก" : "ส่งแจ้งซ่อม"}
          </Button>
        </Form.Item>
      </Form>

      {group ? <BottomNav group={group} /> : null}
    </div>
  );
}

export default function RepairFormPage() {
  return (
    <Suspense
      fallback={
        <div style={{ display: "flex", justifyContent: "center", padding: 48 }}>
          <Spin />
        </div>
      }
    >
      <RepairFormContent />
    </Suspense>
  );
}
