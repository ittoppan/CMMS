"use client";

import { Typography, Card, Tag } from "antd";
import { useAuth } from "@/lib/auth/auth-context";
import { getUserGroup, groupLabel } from "@/config/user-groups";
import { MENU } from "@/config/menu";

export default function HomePage() {
  const { user, modulePerms, can } = useAuth();

  if (!user) return null;

  const group = getUserGroup(user.role_id, user.role_name);
  const permittedModules = Object.keys(modulePerms).filter((m) =>
    Object.values(modulePerms[m] || {}).some(Boolean)
  );

  const visibleMenu = MENU.filter(
    (m) => m.ready && (m.module === null || can(m.module, m.action))
  );

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
      <Card>
        <Typography.Title level={3} style={{ marginBottom: 8 }}>
          หน้าแรก (ชั่วคราว)
        </Typography.Title>
        <Typography.Paragraph style={{ marginBottom: 4 }}>
          ชื่อ: {user.full_name || user.username}
        </Typography.Paragraph>
        <Typography.Paragraph style={{ marginBottom: 4 }}>
          บทบาท: {user.role_name || user.role_id}
        </Typography.Paragraph>
        <Typography.Paragraph style={{ marginBottom: 0 }}>
          กลุ่ม: {groupLabel(group)}
        </Typography.Paragraph>
      </Card>

      <Card title="สิทธิ์ที่ได้ (module)">
        {permittedModules.length === 0 ? (
          <Typography.Text type="secondary">ไม่มีสิทธิ์</Typography.Text>
        ) : (
          <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
            {permittedModules.map((m) => (
              <div
                key={m}
                style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}
              >
                <Typography.Text>{m}</Typography.Text>
                <span>
                  {Object.entries(modulePerms[m] || {})
                    .filter(([, v]) => v)
                    .map(([a]) => (
                      <Tag key={a} style={{ marginLeft: 4 }}>
                        {a}
                      </Tag>
                    ))}
                </span>
              </div>
            ))}
          </div>
        )}
      </Card>

      <Card title="เมนูที่เห็น">
        {visibleMenu.length === 0 ? (
          <Typography.Text type="secondary">ไม่มีเมนู</Typography.Text>
        ) : (
          <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
            {visibleMenu.map((m) => (
              <div key={m.href}>
                <Typography.Text>{m.label}</Typography.Text>
              </div>
            ))}
          </div>
        )}
      </Card>
    </div>
  );
}
