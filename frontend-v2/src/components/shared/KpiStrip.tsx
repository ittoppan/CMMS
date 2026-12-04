"use client";

import { Card, Col, Row, Statistic } from "antd";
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
        <Col key={item.key} xs={24} sm={12} md={6} lg={6}>
          <Card
            hoverable={!!item.onClick}
            onClick={item.onClick}
            style={{
              cursor: item.onClick ? "pointer" : "default",
            }}
            styles={{ body: { padding: 12 } }}
          >
            <Statistic
              title={item.label}
              value={item.value}
              suffix={item.suffix}
              styles={{ content: { fontSize: 22, lineHeight: 1.2 } }}
            />
            {item.trend ? (
              <div style={{ marginTop: 4, fontSize: 12 }}>{item.trend}</div>
            ) : null}
          </Card>
        </Col>
      ))}
    </Row>
  );
}
