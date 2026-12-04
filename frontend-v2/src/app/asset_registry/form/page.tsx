"use client";

import { Suspense, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { App, Button, Form, Input, Select, Spin } from "antd";
import { useAuth } from "@/lib/auth/auth-context";
import { getUserGroup } from "@/config/user-groups";
import { apiJson } from "@/lib/api";
import { usePermission } from "@/lib/use-permission";
import { PageHeader, BottomNav, ForbiddenState } from "@/components/shared";
import { useUnsavedChangesGuard } from "@/lib/use-unsaved-changes-guard";
import { buildBackHref } from "@/lib/use-url-list-state";

interface AssetDetail {
  id: number;
  code: string;
  name: string;
  description: string | null;
  category: string | null;
  location: string | null;
  criticality: string | null;
  status: string | null;
  department: string | null;
  manufacturer: string | null;
  model: string | null;
  serial_number: string | null;
  barcode: string | null;
  purchase_date: string | null;
  warranty_expiry: string | null;
}

const CATEGORY_OPTIONS = [
  { value: "Printing Press", label: "เครื่องพิมพ์" },
  { value: "Laminator", label: "เครื่องลามิเนต" },
  { value: "Slitting Machine", label: "เครื่องตัดสลิต" },
  { value: "Conveyor", label: "สายพานลำเลียง" },
  { value: "Utility", label: "ระบบสาธารณูปโภค" },
  { value: "Vehicle", label: "ยานพาหนะ" },
  { value: "Machine", label: "เครื่องจักร" },
];

const CRITICALITY_OPTIONS = [
  { value: "A", label: "A — วิกฤต" },
  { value: "B", label: "B — รอง" },
  { value: "C", label: "C — ทั่วไป" },
];

const STATUS_OPTIONS = [
  { value: "active", label: "ใช้งาน" },
  { value: "under_repair", label: "กำลังซ่อม" },
  { value: "inactive", label: "ไม่ใช้งาน" },
  { value: "disposed", label: "จำหน่ายแล้ว" },
];

function AssetFormContent() {
  const searchParams = useSearchParams();
  const id = searchParams.get("id");
  const isEdit = Boolean(id);

  const backHref = buildBackHref("/asset_registry", searchParams);

  const { message } = App.useApp();
  const { user } = useAuth();
  const access = usePermission("asset_registry", isEdit ? "edit" : "create");
  const group = user ? getUserGroup(user.role_id, user.role_name) : null;

  const [form] = Form.useForm();
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  useUnsavedChangesGuard(form, submitting);

  useEffect(() => {
    if (access !== "granted") return;
    let active = true;
    (async () => {
      setLoading(true);
      try {
        if (id) {
          const res = await apiJson<AssetDetail>(`/api/v1/asset_registry.php?id=${id}`);
          if (!active) return;
          if (!res) throw new Error("ไม่พบข้อมูล");
          form.setFieldsValue({
            code: res.code || "",
            name: res.name || "",
            description: res.description || "",
            category: res.category || "Machine",
            location: res.location || "",
            criticality: res.criticality || "B",
            status: res.status || "active",
            department: res.department || "",
            manufacturer: res.manufacturer || "",
            model: res.model || "",
            serial_number: res.serial_number || "",
            barcode: res.barcode || "",
            purchase_date: res.purchase_date ? String(res.purchase_date).slice(0, 10) : "",
            warranty_expiry: res.warranty_expiry ? String(res.warranty_expiry).slice(0, 10) : "",
          });
        } else {
          form.setFieldsValue({
            category: "Machine",
            criticality: "B",
            status: "active",
          });
        }
      } catch (e) {
        if (active) message.error(e instanceof Error ? e.message : "โหลดข้อมูลไม่สำเร็จ");
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [id, form, message, access]);

  const onFinish = async (values: Record<string, unknown>) => {
    setSubmitting(true);
    try {
      const payload = {
        code: values.code,
        name: values.name,
        description: values.description || "",
        category: values.category,
        location: values.location || "",
        criticality: values.criticality,
        status: values.status,
        department: values.department || "",
        manufacturer: values.manufacturer || "",
        model: values.model || "",
        serial_number: values.serial_number || "",
        barcode: values.barcode || "",
        purchase_date: values.purchase_date || null,
        warranty_expiry: values.warranty_expiry || null,
      };
      if (isEdit && id) {
        const data = await apiJson<{ success?: boolean; error?: string }>(
          `/api/v1/asset_registry.php?id=${id}`,
          {
            method: "PUT",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(payload),
          }
        );
        if (data?.success === false) throw new Error(data?.error || "บันทึกไม่สำเร็จ");
        message.success("บันทึกสำเร็จ");
      } else {
        const data = await apiJson<{ success?: boolean; id?: number; error?: string }>(
          "/api/v1/asset_registry.php",
          {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(payload),
          }
        );
        if (data?.success === false) throw new Error(data?.error || "บันทึกไม่สำเร็จ");
        message.success(data?.id ? `บันทึกสำเร็จ: ID-${data.id}` : "บันทึกสำเร็จ");
        form.resetFields();
        form.setFieldsValue({ category: "Machine", criticality: "B", status: "active" });
      }
    } catch (e) {
      message.error(e instanceof Error ? e.message : "บันทึกไม่สำเร็จ");
    } finally {
      setSubmitting(false);
    }
  };

  if (access === "pending") {
    return null;
  }

  if (access === "denied") {
    return (
      <ForbiddenState
        message={
          isEdit
            ? "คุณไม่มีสิทธิ์แก้ไขเครื่องจักร กรุณาติดต่อผู้ดูแลระบบหากต้องการสิทธิ์เพิ่มเติม"
            : "คุณไม่มีสิทธิ์เพิ่มเครื่องจักร กรุณาติดต่อผู้ดูแลระบบหากต้องการสิทธิ์เพิ่มเติม"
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
        title={isEdit ? "แก้ไขเครื่องจักร" : "เพิ่มเครื่องจักร"}
        subtitle={isEdit ? (id ? `ID-${id}` : undefined) : "ลงทะเบียนเครื่องจักรใหม่"}
        showBack
        backHref={backHref}
      />

      <Form form={form} layout="vertical" onFinish={onFinish}>
        <Form.Item name="code" label="รหัสเครื่องจักร" rules={[{ required: true, message: "กรุณากรอกรหัส" }]}>
          <Input placeholder="เช่น MC-FX-05" />
        </Form.Item>

        <Form.Item name="name" label="ชื่อเครื่องจักร" rules={[{ required: true, message: "กรุณากรอกชื่อ" }]}>
          <Input placeholder="เช่น เครื่องพิมพ์เฟล็กโซ" />
        </Form.Item>

        <Form.Item name="category" label="หมวดหมู่">
          <Select options={CATEGORY_OPTIONS} />
        </Form.Item>

        <Form.Item name="location" label="สถานที่">
          <Input placeholder="เช่น อาคาร A โซน 1" />
        </Form.Item>

        <Form.Item name="criticality" label="ระดับความสำคัญ">
          <Select options={CRITICALITY_OPTIONS} />
        </Form.Item>

        <Form.Item name="status" label="สถานะ">
          <Select options={STATUS_OPTIONS} />
        </Form.Item>

        <Form.Item name="department" label="แผนก">
          <Input />
        </Form.Item>

        <Form.Item name="manufacturer" label="ผู้ผลิต">
          <Input />
        </Form.Item>

        <Form.Item name="model" label="รุ่น">
          <Input />
        </Form.Item>

        <Form.Item name="serial_number" label="Serial No.">
          <Input />
        </Form.Item>

        <Form.Item name="purchase_date" label="วันที่ซื้อ">
          <Input type="date" />
        </Form.Item>

        <Form.Item name="warranty_expiry" label="ประกันหมดอายุ">
          <Input type="date" />
        </Form.Item>

        <Form.Item name="barcode" label="Barcode">
          <Input />
        </Form.Item>

        <Form.Item name="description" label="รายละเอียด">
          <Input.TextArea rows={3} />
        </Form.Item>

        <Form.Item>
          <Button type="primary" htmlType="submit" loading={submitting}>
            {isEdit ? "บันทึก" : "เพิ่มเครื่องจักร"}
          </Button>
        </Form.Item>
      </Form>

      {group ? <BottomNav group={group} /> : null}
    </div>
  );
}

export default function AssetRegistryFormPage() {
  return (
    <Suspense
      fallback={
        <div style={{ display: "flex", justifyContent: "center", padding: 48 }}>
          <Spin />
        </div>
      }
    >
      <AssetFormContent />
    </Suspense>
  );
}
