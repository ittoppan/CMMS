"use client";

import { Button, Space, Typography } from "antd";
import { ArrowLeftOutlined } from "@ant-design/icons";
import { useRouter } from "next/navigation";
import type { ReactNode } from "react";
import { hasUnsavedChanges, UNSAVED_CHANGES_MESSAGE } from "@/lib/use-unsaved-changes-guard";

export interface PageHeaderProps {
  title: string;
  subtitle?: string;
  statusTag?: ReactNode;
  actions?: ReactNode;
  backHref?: string;
  onBack?: () => void;
  showBack?: boolean;
}

export function PageHeader({
  title,
  subtitle,
  statusTag,
  actions,
  backHref,
  onBack,
  showBack,
}: PageHeaderProps) {
  const shouldShowBack =
    showBack !== undefined ? showBack : Boolean(backHref) || Boolean(onBack);
  const router = useRouter();

  const handleBack = () => {
    if (hasUnsavedChanges() && !window.confirm(UNSAVED_CHANGES_MESSAGE)) {
      return;
    }
    if (onBack) {
      onBack();
      return;
    }
    if (backHref) {
      router.push(backHref);
    } else {
      router.back();
    }
  };

  return (
    <div
      style={{
        display: "flex",
        alignItems: "center",
        justifyContent: "space-between",
        gap: 12,
        marginBottom: 16,
        flexWrap: "wrap",
      }}
    >
      <div style={{ display: "flex", alignItems: "center", gap: 12, flexWrap: "wrap" }}>
        {shouldShowBack ? (
          <Button
            type="text"
            icon={<ArrowLeftOutlined />}
            onClick={handleBack}
            aria-label="ย้อนกลับ"
            style={{ minHeight: 44, minWidth: 44 }}
          />
        ) : null}
        <div>
          <Typography.Title level={3} style={{ margin: 0 }}>
            {title}
          </Typography.Title>
          {subtitle ? (
            <Typography.Text type="secondary" style={{ fontSize: 14 }}>
              {subtitle}
            </Typography.Text>
          ) : null}
        </div>
        {statusTag ? <div>{statusTag}</div> : null}
      </div>
      {actions ? <Space wrap>{actions}</Space> : null}
    </div>
  );
}
