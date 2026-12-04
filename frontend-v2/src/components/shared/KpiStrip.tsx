"use client";

import { Card, Col, Row, Statistic, Typography } from "antd";
import type { ReactNode } from "react";

export interface KpiItem {
  key: string;
  label: string;
  value: number | string;
  suffix?: ReactNode;
  trend?: ReactNode;
  onClick?: () => void;
}

export interface KpiStripProps {
  items: KpiItem[];
  max?: number;
}

export function KpiStrip({ items, max = 4 }: KpiStripProps) {
  const shown = items.slice(0, max);

  return (
    <Row gutter={[12, 12]}>
      {shown.map((item) => (
        <Col key={item.key} xs={12} sm={12} md={6} lg={6}>
          <Card
            hoverable={!!item.onClick}
            onClick={item.onClick}
            style={{
              cursor: item.onClick ? "pointer" : "default",
              minHeight: 88,
            }}
            styles={{ body: { padding: 12 } }}
          >
            <Typography.Text type="secondary" style={{ fontSize: 13 }}>
              {item.label}
            </Typography.Text>
            <div style={{ display: "flex", alignItems: "baseline", gap: 4, marginTop: 4 }}>
              <Statistic
                value={item.value}
                suffix={item.suffix}
                styles={{ content: { fontSize: 22, lineHeight: 1.2 } }}
              />
            </div>
            {item.trend ? (
              <div style={{ marginTop: 4, fontSize: 12 }}>{item.trend}</div>
            ) : null}
          </Card>
        </Col>
      ))}
    </Row>
  );
}
