"use client";

import { Card, Pagination, Spin, Table, Typography } from "antd";
import type { ColumnsType } from "antd/es/table";
import type { ReactNode } from "react";

export interface DataTablePagination {
  current: number;
  pageSize: number;
  total: number;
  onChange: (page: number, pageSize: number) => void;
}

export interface DataTableProps<T extends object> {
  columns: ColumnsType<T>;
  dataSource: T[];
  loading?: boolean;
  rowKey: string | ((record: T) => string);
  pagination: DataTablePagination;
  emptyText?: string;
}

type Column<T> = ColumnsType<T>[number];

function getRowKey<T extends object>(record: T, rowKey: DataTableProps<T>["rowKey"]) {
  return typeof rowKey === "function"
    ? rowKey(record)
    : String((record as Record<string, unknown>)[rowKey]);
}

function renderCell<T extends object>(col: Column<T>, record: T, index: number): ReactNode {
  const dataIndex = (col as { dataIndex?: string }).dataIndex;
  const value = dataIndex ? (record as Record<string, unknown>)[dataIndex] : undefined;
  return col.render ? (col.render(value, record, index) as ReactNode) : (value as ReactNode);
}

function MobileCardList<T extends object>({
  dataSource,
  columns,
  rowKey,
  pagination,
  emptyText,
  loading,
}: {
  dataSource: T[];
  columns: ColumnsType<T>;
  rowKey: DataTableProps<T>["rowKey"];
  pagination: DataTablePagination;
  emptyText: string;
  loading?: boolean;
}) {
  const start = (pagination.current - 1) * pagination.pageSize;
  const pageData = dataSource.slice(start, start + pagination.pageSize);

  if (loading) {
    return (
      <div style={{ display: "flex", justifyContent: "center", padding: 48 }}>
        <Spin size="large" />
      </div>
    );
  }

  if (pageData.length === 0) {
    return <Typography.Text type="secondary">{emptyText}</Typography.Text>;
  }

  const [titleCol, ...detailCols] = columns;

  return (
    <>
      {pageData.map((record, index) => {
        const key = getRowKey(record, rowKey);
        return (
          <Card key={key} size="small" style={{ marginBottom: 8 }}>
            <div style={{ fontWeight: 600, marginBottom: 6 }}>
              {titleCol ? renderCell(titleCol, record, index) : key}
            </div>
            {detailCols.map((col, colIndex) => (
              <div
                key={String(col.key ?? colIndex)}
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  gap: 8,
                  fontSize: 13,
                  padding: "2px 0",
                }}
              >
                <span style={{ color: "#8c8c8c" }}>{col.title as ReactNode}</span>
                <span style={{ textAlign: "right" }}>{renderCell(col, record, index)}</span>
              </div>
            ))}
          </Card>
        );
      })}
      <div style={{ marginTop: 12, textAlign: "center" }}>
        <Pagination {...pagination} size="small" />
      </div>
    </>
  );
}

export function DataTable<T extends object>({
  columns,
  dataSource,
  loading,
  rowKey,
  pagination,
  emptyText = "ไม่มีข้อมูล",
}: DataTableProps<T>) {
  return (
    <>
      <div className="hidden md:block">
        <Table<T>
          columns={columns}
          dataSource={dataSource}
          loading={loading}
          rowKey={rowKey}
          pagination={pagination}
          locale={{ emptyText }}
          size="middle"
        />
      </div>

      <div className="md:hidden">
        <MobileCardList
          dataSource={dataSource}
          columns={columns}
          rowKey={rowKey}
          pagination={pagination}
          emptyText={emptyText}
          loading={loading}
        />
      </div>
    </>
  );
}
