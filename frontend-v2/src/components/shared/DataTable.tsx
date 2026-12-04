"use client";

import { Card, Pagination, Table, Typography } from "antd";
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
  pagination?: DataTablePagination;
  emptyText?: string;
}

function getRowKey<T extends object>(
  record: T,
  rowKey: DataTableProps<T>["rowKey"],
  index: number
): React.Key {
  if (typeof rowKey === "function") return rowKey(record);
  const value = (record as Record<string, unknown>)[rowKey];
  return (value as React.Key) ?? index;
}

function getCellValue<T extends object>(record: T, col: ColumnsType<T>[number]): unknown {
  const dataIndex = (col as { dataIndex?: string }).dataIndex;
  if (typeof dataIndex === "string") {
    return (record as Record<string, unknown>)[dataIndex];
  }
  return undefined;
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
  pagination?: DataTablePagination;
  emptyText: string;
  loading?: boolean;
}) {
  const currentPage = pagination?.current ?? 1;
  const pageSize = pagination?.pageSize ?? dataSource.length;
  const start = (currentPage - 1) * pageSize;
  const pageData = pagination ? dataSource.slice(start, start + pageSize) : dataSource;

  if (loading) {
    return (
      <div style={{ display: "flex", justifyContent: "center", padding: 24 }}>
        <Typography.Text type="secondary">กำลังโหลด...</Typography.Text>
      </div>
    );
  }

  if (pageData.length === 0) {
    return <Typography.Text type="secondary">{emptyText}</Typography.Text>;
  }

  return (
    <>
      {pageData.map((record, index) => {
        const titleCol = columns[0];
        const titleValue = titleCol
          ? titleCol.render
            ? titleCol.render(getCellValue(record, titleCol), record, index)
            : getCellValue(record, titleCol)
          : getRowKey(record, rowKey, index);

        return (
          <Card key={String(getRowKey(record, rowKey, index))} size="small" style={{ marginBottom: 8 }}>
            <div style={{ fontWeight: 600, marginBottom: 6 }}>{titleValue as ReactNode}</div>
            {columns.slice(1).map((col, colIndex) => {
              const raw = getCellValue(record, col);
              const rendered = col.render ? col.render(raw, record, index) : raw;
              if (col.title == null) return null;
              return (
                <div
                  key={String(col.key ?? (col as { dataIndex?: unknown }).dataIndex ?? colIndex)}
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    gap: 8,
                    fontSize: 13,
                    padding: "2px 0",
                  }}
                >
                  <span style={{ color: "#8c8c8c" }}>{col.title as ReactNode}</span>
                  <span style={{ textAlign: "right" }}>{rendered as ReactNode}</span>
                </div>
              );
            })}
          </Card>
        );
      })}
      {pagination && (
        <div style={{ marginTop: 12, textAlign: "center" }}>
          <Pagination
            current={pagination.current}
            pageSize={pagination.pageSize}
            total={pagination.total}
            onChange={pagination.onChange}
            size="small"
          />
        </div>
      )}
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
  const antdPagination = pagination
    ? {
        current: pagination.current,
        pageSize: pagination.pageSize,
        total: pagination.total,
        onChange: pagination.onChange,
      }
    : false;

  return (
    <div>
      <div className="desktop-only">
        <Table<T>
          columns={columns}
          dataSource={dataSource}
          loading={loading}
          rowKey={rowKey}
          pagination={antdPagination}
          locale={{ emptyText }}
          size="middle"
        />
      </div>

      <div className="mobile-only">
        <MobileCardList
          dataSource={dataSource}
          columns={columns}
          rowKey={rowKey}
          pagination={pagination}
          emptyText={emptyText}
          loading={loading}
        />
      </div>
    </div>
  );
}