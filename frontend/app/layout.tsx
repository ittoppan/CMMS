import type { Metadata, Viewport } from "next";
import "./globals.css";
import "./tower.css";
import "@astryxdesign/core/reset.css";
import "@astryxdesign/core/astryx.css";
import PwaRegister from "../components/PwaRegister";
import SplashScreen from "../components/SplashScreen";
import Providers from "../components/Providers";
import AstryxThemeProvider from "../components/AstryxThemeProvider";

export const metadata: Metadata = {
  title: "CMMS-TOPPAN — Enterprise Maintenance Suite",
  description:
    "TOPPAN Flexible Packaging (Thailand) Co., Ltd. — CMMS Login",
  manifest: "/manifest.webmanifest",
  applicationName: "CMMS-TOPPAN",
  appleWebApp: {
    capable: true,
    title: "CMMS-TOPPAN",
    statusBarStyle: "default",
  },
  icons: {
    icon: [
      { url: "/favicon.ico", sizes: "32x32", type: "image/x-icon" },
      { url: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
      { url: "/icons/icon-512.png", sizes: "512x512", type: "image/png" },
    ],
    apple: [{ url: "/icons/icon-192.png", sizes: "192x192", type: "image/png" }],
  },
};

export const viewport: Viewport = {
  // ต้องตรงกับพื้นหลังแถบหัวจริง (.cmms-mobile-app-bar = #FFFFFF) — ไม่งั้น
  // แถบ URL/status bar ของมือถือเป็นน้ำเงินตัดกับหัวขาวเป็นเส้นชัด
  themeColor: "#FFFFFF",
  width: "device-width",
  initialScale: 1,
  // a11y: เปิด zoom ได้ (WCAG 1.4.4) — ไม่จำกัด maximumScale/userScalable
  viewportFit: "cover",
};

/**
 * Inline splash (PWA-friendly)
 * - แสดงทันทีจาก HTML shell (ไม่ต้องรอ JS/React) — ป้องกันหน้าขาวตอนเปิดแอป
 * - SplashScreen (client) จะ fade-out หลัง window load + hydration
 */
const SPLASH_CSS = `
#cmms-splash {
  position: fixed; inset: 0; z-index: 9999;
  display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 20px;
  background: linear-gradient(165deg, #193264 0%, #12244A 60%, #0B1F4B 100%);
  color: #fff;
  transition: opacity 0.35s ease, visibility 0.35s ease;
}
#cmms-splash.cmms-splash-hidden { opacity: 0; visibility: hidden; pointer-events: none; }
.cmms-splash-logo {
  width: 84px; height: 84px; border-radius: 20px;
  background: rgba(255,255,255,0.1); border: 1px solid rgba(255,255,255,0.18);
  display: flex; align-items: center; justify-content: center;
  font-size: 40px; font-weight: 800; letter-spacing: -0.02em;
  animation: cmmsSplashPop 0.5s ease;
}
.cmms-splash-title { font-size: 18px; font-weight: 700; letter-spacing: 0.01em; }
.cmms-splash-sub { font-size: 12px; opacity: 0.72; font-weight: 500; letter-spacing: 0.04em; }
.cmms-splash-loading {
  width: 160px; height: 160px; object-fit: contain;
}
@keyframes cmmsSplashPop { 0% { transform: scale(0.7); opacity: 0; } 100% { transform: scale(1); opacity: 1; } }
`;

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    // suppressHydrationWarning: OpenWork/Electron shell ฉีด attribute
    // (data-openwork-shell, className) เข้า <html> หลัง SSR — กัน warning ปลอม
    <html lang="th" suppressHydrationWarning>
      <body>
        {/* Skip link — คีย์บอร์ด/screen reader ข้ามเมนูไปเนื้อหาหลักได้ทุกหน้า */}
        <a
          href="#cmms-main-scroll"
          className="sr-only focus:not-sr-only focus:fixed focus:left-2 focus:top-2 focus:z-[100] focus:rounded-lg focus:border focus:border-border focus:bg-card focus:px-4 focus:py-2 focus:text-sm focus:font-semibold focus:text-foreground focus-visible:shadow-lg"
        >
          ข้ามไปยังเนื้อหา
        </a>
        <style>{SPLASH_CSS}</style>
        <div id="cmms-splash" aria-hidden="true">
          <img src="/loading.svg" alt="" className="cmms-splash-loading" width={200} height={200} />
          <div>
            <div className="cmms-splash-title">CMMS-TOPPAN</div>
            <div className="cmms-splash-sub">ระบบบริหารงานซ่อมบำรุง</div>
          </div>
        </div>
        <PwaRegister />
        <SplashScreen />
        <AstryxThemeProvider>
          <Providers>{children}</Providers>
        </AstryxThemeProvider>
      </body>
    </html>
  );
}
