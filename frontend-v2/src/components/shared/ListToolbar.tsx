"use client";

import { Button, Input, Space } from "antd";
import { PlusOutlined, SearchOutlined } from "@ant-design/icons";
import type { ReactNode } from "react";

export interface ListToolbarProps {
  searchValue?: string;
  onSearchChange?: (value: string) => void;
  searchPlaceholder?: string;
  filters?: ReactNode;
  onCreate?: () => void;
  createLabel?: string;
  extra?: ReactNode;
}

export function ListToolbar({
  searchValue,
  onSearchChange,
  searchPlaceholder = "ค้นหา...",
  filters,
  onCreate,
  createLabel = "สร้างใหม่",
  extra,
}: ListToolbarProps) {
  return (
    <div
      className="list-toolbar"
      style={{
        display: "flex",
        alignItems: "center",
        justifyContent: "space-between",
        gap: 12,
        marginBottom: 12,
        flexWrap: "wrap",
      }}
    >
      <Space wrap style={{ flex: 1, minWidth: 0 }} className="list-toolbar-search">
        <Input
          allowClear
          prefix={<SearchOutlined />}
          placeholder={searchPlaceholder}
          value={searchValue}
          onChange={(e) => onSearchChange?.(e.target.value)}
          style={{ minWidth: 0, maxWidth: 360, width: "100%" }}
        />
        {filters}
      </Space>
      <Space wrap>
        {extra}
        {onCreate ? (
          <Button type="primary" icon={<PlusOutlined />} onClick={onCreate}>
            {createLabel}
          </Button>
        ) : null}
      </Space>
    </div>
  );
}
