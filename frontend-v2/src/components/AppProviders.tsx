"use client";

import { useState } from "react";
import { ConfigProvider } from "antd";
import thTH from "antd/locale/th_TH";
import { StyleProvider } from "@ant-design/cssinjs";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import dayjs from "dayjs";
import "dayjs/locale/th";
import { antdTheme } from "@/theme/tokens";

dayjs.locale("th");

export function AppProviders({ children }: { children: React.ReactNode }) {
  const [queryClient] = useState(() => new QueryClient());
  return (
    <QueryClientProvider client={queryClient}>
      <StyleProvider layer>
        <ConfigProvider locale={thTH} theme={antdTheme as any}>
          {children}
        </ConfigProvider>
      </StyleProvider>
    </QueryClientProvider>
  );
}