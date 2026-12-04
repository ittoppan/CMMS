import type { Metadata } from "next";
import { AntdRegistry } from "@ant-design/nextjs-registry";
import "./globals.css";
import { AppProviders } from "@/components/AppProviders";
import { AuthProvider } from "@/lib/auth/auth-context";
import { RootShell } from "@/components/RootShell";

export const metadata: Metadata = {
  title: "CMMS-TPT frontend-v2",
  description: "CMMS-TPT frontend v2",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="th">
      <body>
        <AntdRegistry>
          <AppProviders>
            <AuthProvider>
              <RootShell>{children}</RootShell>
            </AuthProvider>
          </AppProviders>
        </AntdRegistry>
      </body>
    </html>
  );
}