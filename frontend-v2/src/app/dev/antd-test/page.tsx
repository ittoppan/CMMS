"use client";

import { useState } from "react";
import { Button, DatePicker, Form, Input, Modal, Space, Table, Tag } from "antd";
import { zodResolver } from "@hookform/resolvers/zod";
import { Controller, useForm } from "react-hook-form";
import dayjs from "dayjs";
import { z } from "zod";

const schema = z.object({
  name: z.string().min(2, "กรุณากรอกชื่ออย่างน้อย 2 ตัวอักษร"),
  date: z.any().refine((value) => !!value, "กรุณาเลือกวันที่"),
});

type FormValues = z.infer<typeof schema>;

const tableData = [
  { key: "1", name: "ใบแจ้งซ่อม #001", status: "กำลังดำเนินการ" },
  { key: "2", name: "ใบแจ้งซ่อม #002", status: "รออะไหล่" },
];

export default function AntdTestPage() {
  const [open, setOpen] = useState(false);
  const {
    control,
    handleSubmit,
    formState: { errors },
  } = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: { name: "", date: null },
  });

  const onSubmit = (values: FormValues) => {
    console.log("antd-test submit", values);
    setOpen(true);
  };

  return (
    <div className="space-y-6">
      <h1 className="text-xl font-semibold text-slate-900">Ant Design Test</h1>

      <Space wrap>
        <Button type="primary">ปุ่มหลัก</Button>
        <Button>ปุ่มรอง</Button>
        <Button danger>ปุ่มลบ</Button>
      </Space>

      <div className="flex flex-wrap gap-2">
        <Tag color="default">ใหม่/รอ</Tag>
        <Tag color="processing">กำลังดำเนินการ</Tag>
        <Tag color="warning">รอ</Tag>
        <Tag color="success">เสร็จ</Tag>
        <Tag color="error">ยกเลิก/วิกฤต</Tag>
      </div>

      <Table
        dataSource={tableData}
        columns={[
          { title: "รายการ", dataIndex: "name", key: "name" },
          { title: "สถานะ", dataIndex: "status", key: "status" },
        ]}
        pagination={false}
      />

      <Form layout="vertical" onFinish={handleSubmit(onSubmit)}>
        <Form.Item
          label="ชื่อ"
          validateStatus={errors.name ? "error" : ""}
          help={errors.name?.message}
        >
          <Controller
            name="name"
            control={control}
            render={({ field }) => <Input {...field} placeholder="กรอกชื่อ" />}
          />
        </Form.Item>

        <Form.Item
          label="วันที่"
          validateStatus={errors.date ? "error" : ""}
          help={errors.date?.message as string | undefined}
        >
          <Controller
            name="date"
            control={control}
            render={({ field }) => (
              <DatePicker
                value={field.value ? dayjs(field.value) : null}
                onChange={(value) => field.onChange(value ? value.toISOString() : null)}
                format="DD/MM/YYYY"
                className="w-full"
              />
            )}
          />
        </Form.Item>

        <Button type="primary" htmlType="submit">
          บันทึก
        </Button>
      </Form>

      <Modal
        title="บันทึกสำเร็จ"
        open={open}
        onOk={() => setOpen(false)}
        onCancel={() => setOpen(false)}
      >
        <p>ฟอร์มผ่านการ validate แล้ว</p>
      </Modal>
    </div>
  );
}