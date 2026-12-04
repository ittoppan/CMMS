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
  Table,
  Tag,
  Typography,
} from "antd";
import type { ColumnsType } from "antd/es/table";
import { useAuth } from "@/lib/auth/auth-context";
import { getUserGroup } from "@/config/user-groups";
import { apiJson } from "@/lib/api";
import { buildBackHref } from "@/lib/use-url-list-state";
import {
  PageHeader,
  BottomNav,
  ForbiddenState,
} from "@/components/shared";
import { formatDateTime, formatMoney } from "@/lib/format";
import {
  availableQty,
  stockStatus,
  txTypeLabel,
} from "@/lib/spare-parts/format";

interface SpareDetail {
  id: number;
  supplier_id: number | null;
  supplier_name: string | null;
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
  safety_stock: number | null;
  reorder_point: number | null;
  reorder_qty: number | null;
  lead_time_days: number | null;
  location: string | null;
  unit_price: number | null;
  image_url: string | null;
  sage_item_no: string | null;
  sage_sync_status: string | null;
  last_synced_at: string | null;
  last_movement_at: string | null;
  abc_class: string | null;
  created_at: string | null;
  updated_at: string | null;
}

interface SupplierOption {
  id: number;
  name: string;
}

interface TxRow {
  id: number;
  type: string | null;
  quantity: number | null;
  unit_price: number | null;
  reference_no: string | null;
  notes: string | null;
  created_at: string | null;
  qty_before: number | null;
  qty_after: number | null;
}

const text = (value: string | number | null | undefined) =>
  value === null || value === undefined || value === "" ? "-" : String(value);

function SparePartViewContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { user, can, loading: authLoading } = useAuth();
  const group = user ? getUserGroup(user.role_id, user.role_name) : null;
  const id = searchParams.get("id");

  const backHref = useMemo(
    () => buildBackHref("/spare_parts", searchParams),
    [searchParams]
  );

  const [data, setData] = useState<SpareDetail | null>(null);
  const [suppliers, setSuppliers] = useState<SupplierOption[]>([]);
  const [history, setHistory] = useState<TxRow[]>([]);
  const [historyUnavailable, setHistoryUnavailable] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!id || authLoading || !user || !can("spare_parts", "view")) return;
    let active = true;
    (async () => {
      setLoading(true);
      setError(null);
      try {
        const [detail, supplierData, historyData] = await Promise.all([
          apiJson<SpareDetail>(`/api/v1/spare_parts.php?id=${id}`),
          apiJson<SupplierOption[]>("/api/v1/suppliers.php").catch(() => []),
          apiJson<{ items?: TxRow[]; unavailable?: boolean }>(
            `/api/v1/spare_parts.php?id=${id}&history=1&limit=50`
          ).catch(() => ({ items: [] }) as { items?: TxRow[]; unavailable?: boolean }),
        ]);
        if (!active) return;
        if (!detail) throw new Error("ไม่พบข้อมูลอะไหล่");
        setData(detail);
        setSuppliers(Array.isArray(supplierData) ? supplierData : []);
        setHistory(Array.isArray(historyData?.items) ? historyData.items : []);
        setHistoryUnavailable(Boolean(historyData?.unavailable));
      } catch (e) {
        if (active) setError(e instanceof Error ? e.message : "โหลดข้อมูลไม่สำเร็จ");
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [id, authLoading, user, can]);

  if (authLoading || !user) {
    return null;
  }

  if (!can("spare_parts", "view")) {
    return (
      <ForbiddenState message="คุณไม่มีสิทธิ์ดูรายละเอียดอะไหล่ กรุณาติดต่อผู้ดูแลระบบหากต้องการสิทธิ์เพิ่มเติม" />
    );
  }

  if (!id) {
    return <Alert type="error" title="ไม่พบรหัสอะไหล่" showIcon />;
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

  const status = stockStatus(data.stock_qty, data.min_stock);
  const supplierName =
    data.supplier_name ||
    suppliers.find((s) => s.id === data.supplier_id)?.name ||
    (data.supplier_id ? `#${data.supplier_id}` : "-");
  const unit = data.unit || "";
  const available = availableQty(data.stock_qty, data.reserved_qty);
  const stockValue = Number(data.stock_qty ?? 0) * Number(data.unit_price ?? 0);

  const historyColumns: ColumnsType<TxRow> = [
    {
      title: "วันที่",
      dataIndex: "created_at",
      key: "created_at",
      render: (v: string | null) => formatDateTime(v),
    },
    {
      title: "ประเภท",
      dataIndex: "type",
      key: "type",
      render: (v: string | null) => <Tag>{txTypeLabel(v)}</Tag>,
    },
    {
      title: "จำนวน",
      dataIndex: "quantity",
      key: "quantity",
      render: (v: number | null) => (
        <Typography.Text strong>{formatMoney(v)}</Typography.Text>
      ),
    },
    {
      title: "คงเหลือ",
      key: "balance",
      render: (_, row) =>
        `${formatMoney(row.qty_before)} → ${formatMoney(row.qty_after)}`,
    },
    {
      title: "อ้างอิง",
      dataIndex: "reference_no",
      key: "reference_no",
      render: (v: string | null) => text(v),
    },
    {
      title: "หมายเหตุ",
      dataIndex: "notes",
      key: "notes",
      render: (v: string | null) => text(v),
    },
  ];

  return (
    <div style={{ paddingBottom: group ? 72 : 16 }}>
      <PageHeader
        title={data.code || `SP-${data.id}`}
        subtitle={data.name || undefined}
        statusTag={<Tag color={status.color}>{status.label}</Tag>}
        actions={
          can("spare_parts", "edit") ? (
            <Button
              type="primary"
              onClick={() =>
                router.push(buildBackHref("/spare_parts/form", searchParams, []))
              }
            >
              แก้ไข
            </Button>
          ) : null
        }
        showBack
        backHref={backHref}
      />

      <Card style={{ marginBottom: 12 }}>
        <div
          style={{
            display: "flex",
            gap: 16,
            flexWrap: "wrap",
            alignItems: "flex-start",
          }}
        >
          <Image
            src={`/api/v1/spare_image.php?id=${data.id}`}
            alt={data.name || data.code || "รูปอะไหล่"}
            width={160}
            height={160}
            style={{ objectFit: "cover", borderRadius: 8 }}
          />
          <div style={{ flex: 1, minWidth: 240 }}>
            <Descriptions column={{ xs: 1, md: 2 }} size="small" bordered>
              <Descriptions.Item label="รหัส">{text(data.code)}</Descriptions.Item>
              <Descriptions.Item label="ชื่ออะไหล่">
                {text(data.name)}
              </Descriptions.Item>
              <Descriptions.Item label="หมวด">{text(data.category)}</Descriptions.Item>
              <Descriptions.Item label="หมวด Sage">
                {text(data.sage_category)}
              </Descriptions.Item>
              <Descriptions.Item label="หน่วย">{text(data.unit)}</Descriptions.Item>
              <Descriptions.Item label="ที่เก็บ">
                {text(data.location)}
              </Descriptions.Item>
              <Descriptions.Item label="ผู้ขาย">{supplierName}</Descriptions.Item>
              <Descriptions.Item label="ราคา/หน่วย">
                {formatMoney(data.unit_price)} บาท
              </Descriptions.Item>
              <Descriptions.Item label="รายละเอียด" span={2}>
                {text(data.description)}
              </Descriptions.Item>
            </Descriptions>
          </div>
        </div>
      </Card>

      <Card title="สต็อก" style={{ marginBottom: 12 }}>
        <Descriptions column={{ xs: 1, md: 3 }} size="small" bordered>
          <Descriptions.Item label="คงเหลือ">
            <Typography.Text strong>
              {formatMoney(data.stock_qty)} {unit}
            </Typography.Text>
          </Descriptions.Item>
          <Descriptions.Item label="ถูกจอง">
            {formatMoney(data.reserved_qty)} {unit}
          </Descriptions.Item>
          <Descriptions.Item label="ใช้ได้จริง">
            {formatMoney(available)} {unit}
          </Descriptions.Item>
          <Descriptions.Item label="ขั้นต่ำ">
            {formatMoney(data.min_stock)} {unit}
          </Descriptions.Item>
          <Descriptions.Item label="สูงสุด">
            {formatMoney(data.max_stock)} {unit}
          </Descriptions.Item>
          <Descriptions.Item label="Safety stock">
            {formatMoney(data.safety_stock)} {unit}
          </Descriptions.Item>
          <Descriptions.Item label="Reorder point">
            {data.reorder_point == null
              ? "คำนวณจากความต้องการจริง"
              : `${formatMoney(data.reorder_point)} ${unit}`}
          </Descriptions.Item>
          <Descriptions.Item label="Reorder qty">
            {data.reorder_qty == null
              ? "-"
              : `${formatMoney(data.reorder_qty)} ${unit}`}
          </Descriptions.Item>
          <Descriptions.Item label="Lead time">
            {data.lead_time_days == null ? "-" : `${data.lead_time_days} วัน`}
          </Descriptions.Item>
          <Descriptions.Item label="มูลค่าคงคลัง">
            {formatMoney(stockValue)} บาท
          </Descriptions.Item>
          <Descriptions.Item label="ABC class">
            {text(data.abc_class)}
          </Descriptions.Item>
          <Descriptions.Item label="เคลื่อนไหวล่าสุด">
            {formatDateTime(data.last_movement_at)}
          </Descriptions.Item>
        </Descriptions>
      </Card>

      <Card title="Sage 300" style={{ marginBottom: 12 }}>
        <Descriptions column={{ xs: 1, md: 2 }} size="small" bordered>
          <Descriptions.Item label="Sage Item No.">
            {text(data.sage_item_no)}
          </Descriptions.Item>
          <Descriptions.Item label="สถานะซิงก์">
            {text(data.sage_sync_status)}
          </Descriptions.Item>
          <Descriptions.Item label="ซิงก์ล่าสุด">
            {formatDateTime(data.last_synced_at)}
          </Descriptions.Item>
          <Descriptions.Item label="แก้ไขล่าสุด">
            {formatDateTime(data.updated_at)}
          </Descriptions.Item>
        </Descriptions>
      </Card>

      <Card title="ประวัติรับ–จ่าย">
        {historyUnavailable ? (
          <Alert
            type="info"
            showIcon
            title="ยังอ่านประวัติการเคลื่อนไหวไม่ได้"
            description="ตาราง ledger ยังไม่พร้อมใช้งาน — ข้อมูลสต็อกด้านบนยังใช้งานได้ตามปกติ"
          />
        ) : (
          <Table<TxRow>
            size="small"
            rowKey="id"
            columns={historyColumns}
            dataSource={history}
            pagination={false}
            scroll={{ x: "max-content" }}
            locale={{ emptyText: "ยังไม่มีการเคลื่อนไหว" }}
          />
        )}
      </Card>

      {group ? <BottomNav group={group} /> : null}
    </div>
  );
}

export default function SparePartViewPage() {
  return (
    <Suspense
      fallback={
        <div style={{ display: "flex", justifyContent: "center", padding: 48 }}>
          <Spin />
        </div>
      }
    >
      <SparePartViewContent />
    </Suspense>
  );
}
