"use client";

import { useState } from "react";
import { useRouter, usePathname } from "next/navigation";
import { Layout, Menu, Drawer, Button, Typography } from "antd";
import { MenuOutlined } from "@ant-design/icons";
import { useAuth } from "@/lib/auth/auth-context";
import { hasUnsavedChanges } from "@/lib/use-unsaved-changes-guard";
import { MENU } from "@/config/menu";
import { getUserGroup } from "@/config/user-groups";

const { Header, Sider, Content } = Layout;

export function AppShell({ children }: { children: React.ReactNode }) {
  const { user, logout, can } = useAuth();
  const router = useRouter();
  const pathname = usePathname();
  const [drawerOpen, setDrawerOpen] = useState(false);

  const visibleItems = MENU.filter(
    (item) => item.ready && (item.module === null || can(item.module, item.action))
  );

  const menuItems = visibleItems.map((item) => ({
    key: item.href,
    label: item.label,
  }));

  const handleMenuClick = ({ key }: { key: string }) => {
    if (hasUnsavedChanges() && !window.confirm("คุณมีการเปลี่ยนแปลงที่ยังไม่บันทึก ต้องการออกจากหน้านี้หรือไม่?")) {
      return;
    }
    router.push(key);
    setDrawerOpen(false);
  };

  const group = user ? getUserGroup(user.role_id, user.role_name) : null;

  return (
    <Layout style={{ minHeight: "100vh" }}>
      <Header
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          background: "#fff",
          borderBottom: "1px solid #f0f0f0",
          padding: "0 16px",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
          <Button
            type="text"
            icon={<MenuOutlined />}
            className="md:hidden"
            onClick={() => setDrawerOpen(true)}
            aria-label="เปิดเมนู"
          />
          <Typography.Text strong>CMMS-TPT</Typography.Text>
        </div>
        <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
          {user ? (
            <>
              <Typography.Text type="secondary" style={{ fontSize: 13 }}>
                {user.full_name} ({user.role_name || user.role_id})
                {group ? ` · ${group}` : ""}
              </Typography.Text>
              <Button size="small" onClick={logout}>
                ออกจากระบบ
              </Button>
            </>
          ) : null}
        </div>
      </Header>

      <Layout>
        <Sider
          width={240}
          breakpoint="md"
          collapsedWidth={0}
          style={{ background: "#fff" }}
        >
          <Menu
            mode="inline"
            selectedKeys={[pathname]}
            items={menuItems}
            onClick={handleMenuClick}
            style={{ borderRight: 0, height: "100%" }}
          />
        </Sider>
        <Content style={{ padding: 16, minHeight: 280 }}>{children}</Content>
      </Layout>

      <Drawer
        title="เมนู"
        placement="left"
        open={drawerOpen}
        onClose={() => setDrawerOpen(false)}
      >
        <Menu
          mode="inline"
          selectedKeys={[pathname]}
          items={menuItems}
          onClick={handleMenuClick}
        />
      </Drawer>
    </Layout>
  );
}
