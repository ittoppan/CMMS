"use client";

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
import { usePathname } from "next/navigation";
import Link from "next/link";
import type { ReactNode } from "react";
import type { UserGroup } from "@/config/user-groups";

const NAV_ITEMS: Partial<Record<UserGroup, { key: string; label: string; href: string; icon: ReactNode }[]>> = {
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
}

export function BottomNav({ group }: BottomNavProps) {
  const pathname = usePathname();
  const navItems = NAV_ITEMS[group];
  if (!navItems) return null;

  const currentKey = navItems.find((item) => pathname?.startsWith(item.href.split("?")[0]))?.key;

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
          <Link
            key={item.key}
            href={item.href}
            aria-current={active ? "page" : undefined}
            style={{
              display: "flex",
              flexDirection: "column",
              alignItems: "center",
              justifyContent: "center",
              height: 56,
              minWidth: 44,
              padding: "4px 6px",
              color: active ? "#1677ff" : "#595959",
              textDecoration: "none",
            }}
          >
            <span style={{ fontSize: 18, lineHeight: 1 }}>{item.icon}</span>
            <span style={{ fontSize: 11, marginTop: 2 }}>{item.label}</span>
          </Link>
        );
      })}
    </nav>
  );
}