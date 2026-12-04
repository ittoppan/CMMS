"use client";

import { Suspense, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import {
  App,
  Button,
  Form,
  Image,
  Input,
  InputNumber,
  Select,
  Spin,
} from "antd";
import { useAuth } from "@/lib/auth/auth-context";
import { getUserGroup } from "@/config/user-groups";
import { apiJson } from "@/lib/api";
import { PageHeader, BottomNav, ForbiddenState } from "@/components/shared";
import { useUnsavedChangesGuard } from "@/lib/use-unsaved-changes-guard";
import { buildBackHref } from "@/lib/use-url-list-state";

interface SupplierOption {
  id: number;
  code?: string | null;
  name: string;
}

interface SpareDetail {
  id: number;
  supplier_id: number | null;
  code: string | null;
  name: string | null;
  description: string | null;
  category: string | null;
  sage_category: string | null;
  unit: string | null;
  stock_qty: number | null;
  reserved_qty: number | null;
  min_stock: number | null;
  max_stock: number | null;
  location: string | null;
  unit_price: number | null;
  sage_item_no: string | null;
  sage_sync_status: string | null;
  image_url: string | null;
}

const NEW_SPARE_DEFAULTS = {
  unit: "อัน",
  sage_category: "Spare Parts",
  sage_sync_status: "synced",
  stock_qty: 0,
  min_stock: 0,
  max_stock: 0,
};

function SparePartFormContent() {
  const searchParams = useSearchParams();
  const id = searchParams.get("id");
  const isEdit = Boolean(id);
  const backHref = buildBackHref("/spare_parts", searchParams);

  const { message } = App.useApp();
  const { user, can, loading: authLoading } = useAuth();
  const group = user ? getUserGroup(user.role_id, user.role_name) : null;

  const [form] = Form.useForm();
  const [suppliers, setSuppliers] = useState<SupplierOption[]>([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  useUnsavedChangesGuard(form, submitting);

  useEffect(() => {
    let active = true;
    (async () => {
      setLoading(true);
      try {
        const supplierData = await apiJson<SupplierOption[]>(
          "/api/v1/suppliers.php"
        );
        if (!active) return;
        setSuppliers(Array.isArray(supplierData) ? supplierData : []);

        if (!id) return;
        const res = await apiJson<SpareDetail>(`/api/v1/spare_parts.php?id=${id}`);
        if (!active) return;
        if (!res) throw new Error("ไม่พบข้อมูลอะไหล่");
        form.setFieldsValue({
          code: res.code || "",
          name: res.name || "",
          description: res.description || "",
          category: res.category || "",
          sage_category: res.sage_category || NEW_SPARE_DEFAULTS.sage_category,
          unit: res.unit || NEW_SPARE_DEFAULTS.unit,
          supplier_id: res.supplier_id ?? undefined,
          location: res.location || "",
          stock_qty: Number(res.stock_qty ?? 0),
          min_stock: Number(res.min_stock ?? 0),
          max_stock: Number(res.max_stock ?? 0),
          unit_price: Number(res.unit_price ?? 0),
          sage_item_no: res.sage_item_no || "",
          sage_sync_status:
            res.sage_sync_status || NEW_SPARE_DEFAULTS.sage_sync_status,
          image_url: res.image_url || "",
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
  }, [id, form, message]);

  const onFinish = async (values: Record<string, unknown>) => {
    setSubmitting(true);
    try {
      const payload = {
        code: String(values.code || "").trim(),
        name: String(values.name || "").trim(),
        description: values.description || "",
        category: values.category || "",
        sage_category: values.sage_category || NEW_SPARE_DEFAULTS.sage_category,
        unit: values.unit || NEW_SPARE_DEFAULTS.unit,
        supplier_id: values.supplier_id ?? null,
        location: values.location || "",
        stock_qty: Number(values.stock_qty ?? 0),
        min_stock: Number(values.min_stock ?? 0),
        max_stock: Number(values.max_stock ?? 0),
        unit_price: Number(values.unit_price ?? 0),
        sage_item_no: values.sage_item_no || "",
        sage_sync_status:
          values.sage_sync_status || NEW_SPARE_DEFAULTS.sage_sync_status,
        image_url: values.image_url || "",
      };
      if (isEdit && id) {
        const data = await apiJson<{ success?: boolean; error?: string }>(
          `/api/v1/spare_parts.php?id=${id}`,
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
          "/api/v1/spare_parts.php",
          {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(payload),
          }
        );
        if (data?.success === false) throw new Error(data?.error || "บันทึกไม่สำเร็จ");
        message.success(
          data?.id ? `เพิ่มอะไหล่สำเร็จ: ID-${data.id}` : "เพิ่มอะไหล่สำเร็จ"
        );
        form.resetFields();
        form.setFieldsValue(NEW_SPARE_DEFAULTS);
      }
    } catch (e) {
      message.error(e instanceof Error ? e.message : "บันทึกไม่สำเร็จ");
    } finally {
      setSubmitting(false);
    }
  };

  if (authLoading || !user) {
    return null;
  }

  if (!can("spare_parts", "edit")) {
    return (
      <ForbiddenState message="คุณไม่มีสิทธิ์เพิ่มหรือแก้ไขอะไหล่ กรุณาติดต่อผู้ดูแลระบบหากต้องการสิทธิ์เพิ่มเติม" />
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
        title={isEdit ? "แก้ไขอะไหล่" : "เพิ่มอะไหล่"}
        subtitle={isEdit ? (id ? `ID-${id}` : undefined) : "ลงทะเบียนอะไหล่ใหม่"}
        showBack
        backHref={backHref}
      />

      {isEdit && id ? (
        <div style={{ marginBottom: 16 }}>
          <Image
            src={`/api/v1/spare_image.php?id=${id}`}
            alt="รูปอะไหล่"
            width={120}
            height={120}
            style={{ objectFit: "cover", borderRadius: 8 }}
          />
        </div>
      ) : null}

      <Form
        form={form}
        layout="vertical"
        onFinish={onFinish}
        initialValues={NEW_SPARE_DEFAULTS}
      >
        <Form.Item
          name="code"
          label="รหัสอะไหล่"
          rules={[{ required: true, message: "กรุณากรอกรหัสอะไหล่" }]}
        >
          <Input placeholder="เช่น SP-0001" />
        </Form.Item>

        <Form.Item
          name="name"
          label="ชื่ออะไหล่"
          rules={[{ required: true, message: "กรุณากรอกชื่ออะไหล่" }]}
        >
          <Input placeholder="เช่น Bearing 6204" />
        </Form.Item>

        <Form.Item name="category" label="หมวด">
          <Input placeholder="เช่น Bearing, Belt, Seal" />
        </Form.Item>

        <Form.Item name="sage_category" label="หมวด Sage">
          <Input />
        </Form.Item>

        <Form.Item name="unit" label="หน่วย">
          <Input placeholder="เช่น อัน, ชุด, เมตร" />
        </Form.Item>

        <Form.Item name="supplier_id" label="ผู้ขาย">
          <Select
            allowClear
            showSearch
            optionFilterProp="label"
            placeholder="เลือกผู้ขาย (ถ้ามี)"
            options={suppliers.map((s) => ({
              value: s.id,
              label: s.code ? `${s.code} - ${s.name}` : s.name,
            }))}
          />
        </Form.Item>

        <Form.Item name="location" label="ที่เก็บ">
          <Input placeholder="เช่น ชั้น A-1" />
        </Form.Item>

        <Form.Item name="unit_price" label="ราคา/หน่วย (บาท)">
          <InputNumber min={0} style={{ width: "100%" }} />
        </Form.Item>

        <Form.Item name="stock_qty" label="สต็อกคงเหลือ">
          <InputNumber min={0} style={{ width: "100%" }} />
        </Form.Item>

        <Form.Item name="min_stock" label="สต็อกขั้นต่ำ">
          <InputNumber min={0} style={{ width: "100%" }} />
        </Form.Item>

        <Form.Item name="max_stock" label="สต็อกสูงสุด">
          <InputNumber min={0} style={{ width: "100%" }} />
        </Form.Item>

        <Form.Item name="sage_item_no" label="Sage Item No.">
          <Input />
        </Form.Item>

        <Form.Item name="sage_sync_status" label="สถานะซิงก์ Sage">
          <Input placeholder="เช่น synced, pending" />
        </Form.Item>

        <Form.Item name="image_url" label="URL รูปอะไหล่">
          <Input placeholder="ถ้าเว้นว่าง ระบบจะแสดงรูป placeholder ตามรหัส" />
        </Form.Item>

        <Form.Item name="description" label="รายละเอียด">
          <Input.TextArea rows={3} />
        </Form.Item>

        <Form.Item>
          <Button type="primary" htmlType="submit" loading={submitting}>
            {isEdit ? "บันทึก" : "เพิ่มอะไหล่"}
          </Button>
        </Form.Item>
      </Form>

      {group ? <BottomNav group={group} /> : null}
    </div>
  );
}

export default function SparePartFormPage() {
  return (
    <Suspense
      fallback={
        <div style={{ display: "flex", justifyContent: "center", padding: 48 }}>
          <Spin />
        </div>
      }
    >
      <SparePartFormContent />
    </Suspense>
  );
}
