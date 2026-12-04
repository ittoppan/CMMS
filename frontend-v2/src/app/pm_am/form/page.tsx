"use client";

import { Suspense, useEffect, useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import { Alert, Button, Form, Input, Select, Spin, Switch } from "antd";
import { useAuth } from "@/lib/auth/auth-context";
import { useModuleGuard } from "@/lib/use-module-guard";
import { getUserGroup } from "@/config/user-groups";
import { apiJson } from "@/lib/api";
import { PageHeader, BottomNav } from "@/components/shared";
import { useUnsavedChangesGuard } from "@/lib/use-unsaved-changes-guard";

interface AssetOption {
  id: number;
  code: string;
  name: string;
}

interface UserOption {
  id: number;
  full_name: string | null;
  username: string | null;
  is_active: number | string | null;
}

interface PmDetail {
  id: number;
  title: string | null;
  description: string | null;
  status: string | null;
  priority: string | null;
  asset_id: number | null;
  assigned_to: number | null;
  due_date: string | null;
  frequency_type: string | null;
  frequency_interval: number | null;
  meter_unit: string | null;
  meter_reading: number | null;
  notes: string | null;
  is_outsource: number | null;
  outsource_by: string | null;
  cost_outsource: number | null;
}

const FREQUENCY_OPTIONS = [
  { value: "daily", label: "รายวัน" },
  { value: "weekly", label: "รายสัปดาห์" },
  { value: "monthly", label: "รายเดือน" },
  { value: "quarterly", label: "รายไตรมาส" },
  { value: "semi_annual", label: "ทุก 6 เดือน" },
  { value: "yearly", label: "รายปี" },
  { value: "custom", label: "กำหนดเอง" },
  { value: "meter_based", label: "ตามมิเตอร์" },
];

const STATUS_OPTIONS = [
  { value: "pending", label: "รอดำเนินการ" },
  { value: "in_progress", label: "กำลังทำ" },
  { value: "completed", label: "เสร็จ" },
  { value: "overdue", label: "เลยกำหนด" },
  { value: "skipped", label: "ข้าม" },
  { value: "cancelled", label: "ยกเลิก" },
];

function PmFormContent() {
  const searchParams = useSearchParams();
  const id = searchParams.get("id");
  const isEdit = Boolean(id);

  const backHref = useMemo(() => {
    const params = new URLSearchParams();
    searchParams.forEach((value, key) => {
      if (key !== "id") params.set(key, value);
    });
    const qs = params.toString();
    return qs ? `/pm_am?${qs}` : "/pm_am";
  }, [searchParams]);

  const { user } = useAuth();
  const { allowed } = useModuleGuard("pm_am");
  const group = user ? getUserGroup(user.role_id, user.role_name) : null;

  const [form] = Form.useForm();
  const isOutsource = Form.useWatch("is_outsource", form) as boolean | undefined;

  const [assets, setAssets] = useState<AssetOption[]>([]);
  const [users, setUsers] = useState<UserOption[]>([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  useUnsavedChangesGuard(form, submitting);
  const [error, setError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    (async () => {
      setLoading(true);
      setError(null);
      try {
        const [assetData, userData] = await Promise.all([
          apiJson<AssetOption[]>("/api/v1/asset_registry.php"),
          apiJson<UserOption[] | { data?: UserOption[] }>("/api/v1/index.php?resource=users"),
        ]);
        if (!active) return;
        setAssets(Array.isArray(assetData) ? assetData : []);
        const list = Array.isArray(userData) ? userData : Array.isArray(userData?.data) ? userData.data : [];
        setUsers(list.filter((u) => u.is_active !== 0 && u.is_active !== "0"));

        if (id) {
          const res = await apiJson<PmDetail>(`/api/v1/pm_am.php?id=${id}`);
          if (!active) return;
          if (!res) throw new Error("ไม่พบข้อมูล");
          form.setFieldsValue({
            title: res.title || "",
            description: res.description || "",
            status: res.status || "pending",
            asset_id: res.asset_id ?? undefined,
            assigned_to: res.assigned_to ?? undefined,
            frequency_type: res.frequency_type || "monthly",
            frequency_interval: res.frequency_interval ?? 1,
            meter_unit: res.meter_unit || "",
            meter_reading: res.meter_reading ?? undefined,
            due_date: res.due_date ? String(res.due_date).slice(0, 10) : "",
            notes: res.notes || "",
            is_outsource: Boolean(res.is_outsource),
            outsource_by: res.outsource_by || "",
            cost_outsource: res.cost_outsource ?? undefined,
          });
        } else {
          form.setFieldsValue({
            status: "pending",
            frequency_type: "monthly",
            frequency_interval: 1,
            is_outsource: false,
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
      const payload: Record<string, unknown> = {
        title: values.title,
        description: values.description || "",
        status: values.status,
        asset_id: values.asset_id ? Number(values.asset_id) : null,
        assigned_to: values.assigned_to ? Number(values.assigned_to) : null,
        frequency_type: values.frequency_type,
        frequency_interval: Number(values.frequency_interval) || 1,
        meter_unit: values.meter_unit || null,
                    meter_reading:
          values.meter_reading != null && values.meter_reading !== ""
            ? Number(values.meter_reading)
            : null,
        due_date: values.due_date || null,
        notes: values.notes || "",
        is_outsource: values.is_outsource ? 1 : 0,
        outsource_by: values.is_outsource ? values.outsource_by || null : null,
        cost_outsource: values.is_outsource ? Number(values.cost_outsource) || 0 : 0,
      };

      if (isEdit && id) {
        const data = await apiJson<{ success?: boolean; error?: string }>(`/api/v1/pm_am.php?id=${id}`, {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        });
        if (data?.success === false) throw new Error(data?.error || "บันทึกไม่สำเร็จ");
        setSuccessMessage("บันทึกสำเร็จ");
      } else {
        const data = await apiJson<{ success?: boolean; id?: number; error?: string }>("/api/v1/pm_am.php", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ ...payload, status: "pending" }),
        });
        if (data?.success === false) throw new Error(data?.error || "บันทึกไม่สำเร็จ");
        setSuccessMessage(data?.id ? `บันทึกสำเร็จ: PM-${data.id}` : "บันทึกสำเร็จ");
        form.resetFields();
        form.setFieldsValue({
          status: "pending",
          frequency_type: "monthly",
          frequency_interval: 1,
          is_outsource: false,
        });
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : "บันทึกไม่สำเร็จ");
    } finally {
      setSubmitting(false);
    }
  };

  if (!allowed || loading) {
    return (
      <div style={{ display: "flex", justifyContent: "center", padding: 48 }}>
        <Spin />
      </div>
    );
  }

  return (
    <div style={{ paddingBottom: group ? 72 : 16 }}>
      <PageHeader
        title={isEdit ? "แก้ไขแผน PM" : "สร้างแผน PM"}
        subtitle={isEdit ? (id ? `PM-${id}` : undefined) : "ลงทะเบียนแผนบำรุงรักษา"}
        showBack
        backHref={backHref}
      />

      {successMessage ? (
        <Alert type="success" title="บันทึกสำเร็จ" description={successMessage} showIcon style={{ marginBottom: 12 }} />
      ) : null}
      {error ? (
        <Alert type="error" title="ผิดพลาด" description={error} showIcon style={{ marginBottom: 12 }} />
      ) : null}

      <Form form={form} layout="vertical" onFinish={onFinish}>
        <Form.Item
          name="title"
          label="ชื่องาน PM"
          rules={[{ required: true, message: "กรุณากรอกชื่องาน" }]}
        >
          <Input placeholder="เช่น ตรวจเช็คสายพานมอเตอร์" />
        </Form.Item>

        <Form.Item
          name="asset_id"
          label="เครื่องจักร"
          rules={[{ required: true, message: "กรุณาเลือกเครื่องจักร" }]}
        >
          <Select
            showSearch
            optionFilterProp="label"
            placeholder="เลือกเครื่องจักร"
            options={assets.map((a) => ({ value: a.id, label: `${a.code} - ${a.name}` }))}
          />
        </Form.Item>

        <Form.Item
          name="assigned_to"
          label="ผู้รับผิดชอบ"
          rules={[{ required: true, message: "กรุณาเลือกผู้รับผิดชอบ" }]}
        >
          <Select
            showSearch
            optionFilterProp="label"
            placeholder="เลือกผู้รับผิดชอบ"
            options={users.map((u) => ({
              value: u.id,
              label: `${u.full_name || u.username || `#${u.id}`}`,
            }))}
          />
        </Form.Item>

        {isEdit && (
          <Form.Item name="status" label="สถานะ">
            <Select options={STATUS_OPTIONS} />
          </Form.Item>
        )}

        <Form.Item name="frequency_type" label="รอบความถี่">
          <Select options={FREQUENCY_OPTIONS} />
        </Form.Item>

        <Form.Item name="frequency_interval" label="ทุกกี่หน่วย">
          <Input type="number" min={1} />
        </Form.Item>

        <Form.Item name="meter_unit" label="หน่วยมิเตอร์">
          <Input placeholder="เช่น kWh, m³, ชั่วโมง" />
        </Form.Item>

        <Form.Item name="meter_reading" label="ค่ามิเตอร์">
          <Input type="number" step="any" />
        </Form.Item>

        <Form.Item name="due_date" label="กำหนดเสร็จ">
          <Input type="date" />
        </Form.Item>

        <Form.Item name="description" label="รายละเอียด">
          <Input.TextArea rows={3} />
        </Form.Item>

        <Form.Item name="notes" label="หมายเหตุ">
          <Input.TextArea rows={2} />
        </Form.Item>

        <Form.Item name="is_outsource" label="งานภายนอก (Outsource)" valuePropName="checked">
          <Switch />
        </Form.Item>

        {isOutsource && (
          <>
            <Form.Item name="outsource_by" label="ผู้รับเหมา">
              <Input />
            </Form.Item>
            <Form.Item name="cost_outsource" label="ค่าใช้จ่าย (บาท)">
              <Input type="number" min={0} />
            </Form.Item>
          </>
        )}

        <Form.Item>
          <Button type="primary" htmlType="submit" loading={submitting}>
            {isEdit ? "บันทึก" : "สร้างแผน PM"}
          </Button>
        </Form.Item>
      </Form>

      {group ? <BottomNav group={group} /> : null}
    </div>
  );
}

export default function PmAmFormPage() {
  return (
    <Suspense
      fallback={
        <div style={{ display: "flex", justifyContent: "center", padding: 48 }}>
          <Spin />
        </div>
      }
    >
      <PmFormContent />
    </Suspense>
  );
}
