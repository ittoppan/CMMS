"use client";

import { Suspense, useEffect, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import { Alert, Button, Form, Input, Select, Spin } from "antd";
import { useAuth } from "@/lib/auth/auth-context";
import { getUserGroup } from "@/config/user-groups";
import { apiJson } from "@/lib/api";
import { PageHeader, BottomNav, ForbiddenState } from "@/components/shared";
import { useUnsavedChangesGuard } from "@/lib/use-unsaved-changes-guard";
import { buildBackHref } from "@/lib/use-url-list-state";

interface AssetOption {
  id: number;
  code: string;
  name: string;
}

interface DeptOption {
  id: number;
  name: string;
}

interface RepairDetail {
  id: number;
  title: string;
  description: string;
  status: string;
  priority: string;
  asset_id: number | null;
  department_id: number | null;
  root_cause: string;
  solution: string;
  notes: string;
  outsource_by: string;
  downtime_minutes: number;
  updated_at: string;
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

const NEW_REPAIR_DEFAULTS = { priority: "medium", status: "open" };

function RepairFormContent() {
  const searchParams = useSearchParams();
  const id = searchParams.get("id");
  const isEdit = Boolean(id);
  const backHref = buildBackHref("/repair", searchParams);

  const { user, can, loading: authLoading } = useAuth();
  const group = user ? getUserGroup(user.role_id, user.role_name) : null;

  const [form] = Form.useForm();
  const currentStatus = Form.useWatch("status", form) as string | undefined;

  const [assets, setAssets] = useState<AssetOption[]>([]);
  const [departments, setDepartments] = useState<DeptOption[]>([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  useUnsavedChangesGuard(form, submitting);
  const [error, setError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const updatedAt = useRef<string | null>(null);

  useEffect(() => {
    let active = true;
    (async () => {
      setLoading(true);
      setError(null);
      try {
        const [assetData, deptData] = await Promise.all([
          apiJson<AssetOption[]>("/api/v1/asset_registry.php"),
          apiJson<DeptOption[]>("/api/v1/departments.php"),
        ]);
        if (!active) return;
        setAssets(Array.isArray(assetData) ? assetData : []);
        setDepartments(Array.isArray(deptData) ? deptData : []);

        if (id) {
          const res = await apiJson<RepairDetail | RepairDetail[]>(`/api/v1/repair.php?id=${id}`);
          const detail = Array.isArray(res) ? res[0] : res;
          if (!active) return;
          if (!detail) throw new Error("ไม่พบข้อมูลงาน");
          updatedAt.current = detail.updated_at || null;
          form.setFieldsValue({
            title: detail.title || "",
            description: detail.description || "",
            priority: detail.priority || NEW_REPAIR_DEFAULTS.priority,
            status: detail.status || NEW_REPAIR_DEFAULTS.status,
            asset_id: detail.asset_id ?? undefined,
            department_id: detail.department_id ?? undefined,
            root_cause: detail.root_cause || "",
            solution: detail.solution || "",
            notes: detail.notes || "",
            outsource_by: detail.outsource_by || "",
            downtime_minutes: detail.downtime_minutes || 0,
          });
        }
      } catch (e) {
        if (active) setError(e instanceof Error ? e.message : "โหลดข้อมูลไม่สำเร็จ");
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [id, form]);

  const onFinish = async (values: Record<string, unknown>) => {
    setSubmitting(true);
    setError(null);
    setSuccessMessage(null);
    try {
      if (isEdit && id) {
        const payload: Record<string, unknown> = {
          status: values.status,
          priority: values.priority,
          root_cause: values.root_cause || "",
          solution: values.solution || "",
          notes: values.notes || "",
          outsource_by: String(values.outsource_by || "").trim(),
          downtime_minutes: Number(values.downtime_minutes) || null,
        };
        if (updatedAt.current) payload.base_updated_at = updatedAt.current;
        const data = await apiJson<{ success?: boolean; error?: string; updated_at?: string }>(
          `/api/v1/repair.php?id=${id}`,
          {
            method: "PUT",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(payload),
          }
        );
        if (data?.success === false) throw new Error(data?.error || "บันทึกไม่สำเร็จ");
        setSuccessMessage("บันทึกสำเร็จ");
        if (data?.updated_at) updatedAt.current = data.updated_at;
      } else {
        const data = await apiJson<{ id?: number; work_order_no?: string; success?: boolean }>(
          "/api/v1/repair.php",
          {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              title: values.title,
              description: values.description || "",
              priority: values.priority,
              status: NEW_REPAIR_DEFAULTS.status,
              asset_id: values.asset_id,
              department_id: values.department_id,
            }),
          }
        );
        setSuccessMessage(
          `ส่งแจ้งซ่อมสำเร็จ: ${data?.work_order_no || (data?.id ? `WO-${data.id}` : "สำเร็จ")}`
        );
        form.resetFields();
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : "บันทึกไม่สำเร็จ");
    } finally {
      setSubmitting(false);
    }
  };

  if (authLoading || !user) {
    return null;
  }

  if (!can("repair", isEdit ? "edit" : "create")) {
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

  const requiredWhenCompleted = (message: string) =>
    currentStatus === "completed" ? [{ required: true, message }] : [];

  return (
    <div style={{ paddingBottom: group ? 72 : 16 }}>
      <PageHeader
        title={isEdit ? "แก้ไขงานซ่อม" : "แจ้งซ่อม"}
        subtitle={isEdit ? undefined : "เปิดใบแจ้งซ่อมใหม่"}
        showBack
        backHref={backHref}
      />

      {successMessage ? (
        <Alert type="success" title={successMessage} showIcon style={{ marginBottom: 12 }} />
      ) : null}
      {error ? (
        <Alert type="error" title="ผิดพลาด" description={error} showIcon style={{ marginBottom: 12 }} />
      ) : null}

      <Form form={form} layout="vertical" onFinish={onFinish} initialValues={NEW_REPAIR_DEFAULTS}>
        <Form.Item
          name="title"
          label="หัวข้อ/ชื่องาน"
          rules={[{ required: !isEdit, message: "กรุณากรอกหัวข้อ" }]}
        >
          <Input placeholder="เช่น เครื่องจักรหยุดทำงาน" disabled={isEdit} />
        </Form.Item>

        <Form.Item
          name="asset_id"
          label="เครื่องจักร"
          rules={[{ required: !isEdit, message: "กรุณาเลือกเครื่องจักร" }]}
        >
          <Select
            showSearch
            optionFilterProp="label"
            placeholder="เลือกเครื่องจักร"
            disabled={isEdit}
            options={assets.map((a) => ({
              value: a.id,
              label: `${a.code} - ${a.name}`,
            }))}
          />
        </Form.Item>

        <Form.Item
          name="department_id"
          label="แผนก"
          rules={[{ required: !isEdit, message: "กรุณาเลือกแผนก" }]}
        >
          <Select
            showSearch
            optionFilterProp="label"
            placeholder="เลือกแผนก"
            disabled={isEdit}
            options={departments.map((d) => ({
              value: d.id,
              label: d.name,
            }))}
          />
        </Form.Item>

        <Form.Item name="description" label="รายละเอียด">
          <Input.TextArea rows={4} placeholder="อธิบายปัญหาที่พบ" disabled={isEdit} />
        </Form.Item>

        <Form.Item
          name="priority"
          label="ความเร่งด่วน"
          rules={[{ required: true, message: "กรุณาเลือกความเร่งด่วน" }]}
        >
          <Select options={PRIORITY_OPTIONS} />
        </Form.Item>

        {isEdit && (
          <>
            <Form.Item
              name="status"
              label="สถานะ"
              rules={[{ required: true, message: "กรุณาเลือกสถานะ" }]}
            >
              <Select options={STATUS_OPTIONS} />
            </Form.Item>

            <Form.Item
              name="root_cause"
              label="Root Cause (สาเหตุ)"
              rules={requiredWhenCompleted("กรุณาระบุสาเหตุของปัญหา (Root Cause)")}
            >
              <Input.TextArea rows={3} />
            </Form.Item>

            <Form.Item
              name="solution"
              label="Solution (รายละเอียดการซ่อม)"
              rules={requiredWhenCompleted("กรุณาระบุรายละเอียดการซ่อม")}
            >
              <Input.TextArea rows={3} />
            </Form.Item>

            <Form.Item name="notes" label="หมายเหตุ">
              <Input.TextArea rows={2} />
            </Form.Item>

            <Form.Item name="outsource_by" label="Outsource By">
              <Input />
            </Form.Item>

            <Form.Item name="downtime_minutes" label="BD Time (นาที)">
              <Input type="number" />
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
