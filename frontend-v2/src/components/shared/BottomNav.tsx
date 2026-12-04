"use client";

import { Button } from "antd";
import {
  HomeOutlined,
  PlusOutlined,
  UnorderedListOutlined,
  ScanOutlined,
  BellOutlined,
  ToolOutlined,
  CalendarOutlined,
  TeamOutlined,
  AppstoreOutlined,
  CheckCircleOutlined,
} from "@ant-design/icons";
import { usePathname, useRouter } from "next/navigation";
import type { ReactNode } from "react";
import type { UserGroup } from "@/config/user-groups";

export interface BottomNavItem {
  key: string;
  label: string;
  href: string;
  icon: ReactNode;
}

const DEFAULT_ITEMS: Partial<Record<UserGroup, BottomNavItem[]>> = {
  G1: [
    { key: "home", label: "หน้าแรก", href: "/home", icon: <HomeOutlined /> },
    { key: "repair-request", label: "แจ้งซ่อม", href: "/repair/request", icon: <PlusOutlined /> },
    { key: "my-repairs", label: "งานที่ฉันแจ้ง", href: "/repair?view=mine", icon: <UnorderedListOutlined /> },
    { key: "scan", label: "สแกน", href: "/scan", icon: <ScanOutlined /> },
    { key: "notifications", label: "แจ้งเตือน", href: "/notifications", icon: <BellOutlined /> },
  ],
  G2: [
    { key: "home", label: "หน้าแรก", href: "/home", icon: <HomeOutlined /> },
    { key: "my-work", label: "งานของฉัน", href: "/repair?view=my", icon: <ToolOutlined /> },
    { key: "pm", label: "PM", href: "/pm_am", icon: <CalendarOutlined /> },
    { key: "scan", label: "สแกน", href: "/scan", icon: <ScanOutlined /> },
    { key: "notifications", label: "แจ้งเตือน", href: "/notifications", icon: <BellOutlined /> },
  ],
  G3: [
    { key: "home", label: "หน้าแรก", href: "/home", icon: <HomeOutlined /> },
    { key: "assign", label: "มอบหมาย", href: "/repair/assign", icon: <TeamOutlined /> },
    { key: "kanban", label: "Kanban", href: "/repair/kanban", icon: <AppstoreOutlined /> },
    { key: "approve", label: "อนุมัติ", href: "/approvals", icon: <CheckCircleOutlined /> },
    { key: "notifications", label: "แจ้งเตือน", href: "/notifications", icon: <BellOutlined /> },
  ],
};

export interface BottomNavProps {
  group: UserGroup;
  items?: BottomNavItem[];
  activeKey?: string;
}

export function BottomNav({ group, items, activeKey }: BottomNavProps) {
  const router = useRouter();
  const pathname = usePathname();

  const navItems = items ?? DEFAULT_ITEMS[group];
  if (!navItems) return null;

  const currentKey =
    activeKey ??
    navItems.find((item) => pathname?.startsWith(item.href.split("?")[0]))?.key;

  return (
    <nav
      aria-label="bottom navigation"
      style={{
        position: "fixed",
        left: 0,
        right: 0,
        bottom: 0,
        zIndex: 1000,
        background: "#fff",
        borderTop: "1px solid #f0f0f0",
        display: "flex",
        justifyContent: "space-around",
        padding: "4px 0",
      }}
      className="mobile-only"
    >
      {navItems.map((item) => {
        const active = item.key === currentKey;
        return (
          <Button
            key={item.key}
            type="text"
            onClick={() => router.push(item.href)}
            style={{
              display: "flex",
              flexDirection: "column",
              alignItems: "center",
              justifyContent: "center",
              height: 56,
              minWidth: 44,
              padding: "4px 6px",
              color: active ? "#1677ff" : "#595959",
            }}
            aria-current={active ? "page" : undefined}
          >
            <span style={{ fontSize: 18, lineHeight: 1 }}>{item.icon}</span>
            <span style={{ fontSize: 11, marginTop: 2 }}>{item.label}</span>
          </Button>
        );
      })}
    </nav>
  );
}
