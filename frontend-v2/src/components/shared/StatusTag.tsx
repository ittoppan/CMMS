"use client";

import { Tag } from "antd";
import {
  ClockCircleOutlined,
  SyncOutlined,
  PauseCircleOutlined,
  CheckCircleOutlined,
  CloseCircleOutlined,
  ArrowDownOutlined,
  MinusOutlined,
  ArrowRightOutlined,
  ExclamationCircleOutlined,
  FireOutlined,
  WarningFilled,
} from "@ant-design/icons";
import {
  getStatusGroup,
  getStatusLabel,
  getPriorityConfig,
  STATUS_GROUPS,
  type StatusGroupKey,
  type PriorityKey,
} from "@/lib/status/status-map";

const STATUS_ICON: Record<StatusGroupKey, React.ReactNode> = {
  new: <ClockCircleOutlined />,
  in_progress: <SyncOutlined spin />,
  waiting: <PauseCircleOutlined />,
  done: <CheckCircleOutlined />,
  critical: <CloseCircleOutlined />,
};

const PRIORITY_ICON: Record<PriorityKey, React.ReactNode> = {
  low: <ArrowDownOutlined />,
  normal: <MinusOutlined />,
  medium: <ArrowRightOutlined />,
  high: <ExclamationCircleOutlined />,
  critical: <FireOutlined />,
  urgent: <WarningFilled />,
};

export interface StatusTagProps {
  status?: string | null;
  statusGroup?: StatusGroupKey;
  label?: string;
  priority?: string | number | null;
  showPriority?: boolean;
  size?: "small" | "default";
}

export function StatusTag({
  status,
  statusGroup,
  label,
  priority,
  showPriority = true,
  size = "default",
}: StatusTagProps) {
  const groupKey = statusGroup ?? getStatusGroup(status);
  const group = STATUS_GROUPS[groupKey] ?? STATUS_GROUPS.new;
  const text = label ?? (status ? getStatusLabel(status) : group.label);

  const pc = priority != null ? getPriorityConfig(priority) : null;

  return (
    <span style={{ display: "inline-flex", gap: 4, flexWrap: "wrap" }}>
      <Tag
        color={group.color}
        icon={STATUS_ICON[groupKey] ?? undefined}
        style={{ margin: 0, fontSize: size === "small" ? 12 : undefined }}
      >
        {text || group.label}
      </Tag>
      {showPriority && pc ? (
        <Tag
          color={pc.color}
          icon={PRIORITY_ICON[pc.key] ?? undefined}
          style={{ margin: 0, fontSize: size === "small" ? 12 : undefined }}
        >
          {pc.label}
        </Tag>
      ) : null}
    </span>
  );
}

