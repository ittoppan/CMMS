import type { NextConfig } from "next";
import bundleAnalyzer from "@next/bundle-analyzer";

const withBundleAnalyzer = bundleAnalyzer({
  enabled: process.env.ANALYZE === "true",
});

const nextConfig: NextConfig = {
  // จับ type error ใน next build ด้วย (tsc --noEmit ผ่าน 0 error แล้ว — ล้าง 96 จุด)
  typescript: {
    ignoreBuildErrors: false,
  },
  output: "standalone",
  experimental: {
    optimizePackageImports: ["recharts", "lucide-react"],
    // อัปโหลดรูป (เช่น แปลนผังอาคาร) ผ่าน rewrite /api/* → PHP: ค่าเริ่มต้นของ proxy อยู่ที่ 10 MB
    // ทำให้ไฟล์ขนาด 10 MB พอดีถูกตัดก่อนถึง PHP (ได้ 500) — เผื่อ margin ให้ limit 10 MB ใช้งานได้จริง
    proxyClientMaxBodySize: "12mb",
  },
  // Allow building to an alternate dir while the standalone prod server
  // (node server.js, port 3001) holds a lock on .next/standalone:
  //   $env:NEXT_DIST_DIR=".next-verify"; npm run build
  ...(process.env.NEXT_DIST_DIR ? { distDir: process.env.NEXT_DIST_DIR } : {}),
  turbopack: {
    // Fix: Next.js inferred the workspace root from the parent package-lock.json
    // (C:\inetpub\wwwroot\cmms-tpt), which broke the standalone static-file copy.
    root: __dirname,
  },
  // Allow ngrok, Cloudflare tunnels, and local IPs for HMR
  // รายการจาก env ALLOWED_DEV_ORIGINS (คั่นด้วย comma) — ค่าที่เป็น dev-specific เก็บใน .env.local ไม่ฝังในโค้ด
  allowedDevOrigins: (process.env.ALLOWED_DEV_ORIGINS ?? "127.0.0.1,localhost")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean),
  async headers() {
    const isDev = process.env.NODE_ENV === "development";
    // ตรงข้ามกับที่ Next ส่ง (SSG prerender => Cache-Control: s-maxage=31536000 = 1 ปี)
    // LINE in-app browser (ผ่าน shared cache/relay) เชื่อ s-maxage แล้วแคชหน้า HTML เก่า
    // ทั้งปี => สาเหตุหลัก "เปิดใน LINE เห็นระบบตัวเก่า" ขณะที่นอก LINE เห็นของใหม่
    // ใน dev mode: ไม่ใส่ Cache-Control header สำหรับ _next/static เพื่อไม่ให้ชนกับ Turbopack dev server
    const headers = [
      // 1) HTML / navigation / API — ห้ามแคชทุก shared cache (สั่ง no-store ก่อน -> ข้อ 2-4 ยกเว้นให้)
      {
        source: "/:path*",
        headers: [{ key: "Cache-Control", value: "no-store, max-age=0, must-revalidate" }],
      },
      // 2) icons / fonts — แคชยาวได้ ปลอดภัย (production only; _next/static ใช้ default ของ Next ห้าม custom — จะเตือน)
      ...(isDev
        ? []
        : [
            {
              source: "/icons/:path*",
              headers: [{ key: "Cache-Control", value: "public, max-age=31536000, immutable" }],
            },
            {
              source: "/fonts/:path*",
              headers: [{ key: "Cache-Control", value: "public, max-age=31536000, immutable" }],
            },
          ]),
      // 3) SW / manifest / offline page — ให้ revalidate ทุกครั้งที่เปิด (กัน SW เก่าจุก)
      {
        source: "/sw.js",
        headers: [{ key: "Cache-Control", value: "no-cache, max-age=0, must-revalidate" }],
      },
      {
        source: "/manifest.webmanifest",
        headers: [{ key: "Cache-Control", value: "no-cache, max-age=0, must-revalidate" }],
      },
      {
        source: "/offline.html",
        headers: [{ key: "Cache-Control", value: "no-cache, max-age=0, must-revalidate" }],
      },
      // 5) security headers (ทุก path) — Phase 18 hardening
      {
        source: "/:path*",
        headers: [
          { key: "X-Frame-Options", value: "DENY" },
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          // Phase 24: เปิดกล้องให้ same-origin (สแกน QR ในฟิลด์) — ยังปิด microphone/geolocation
          { key: "Permissions-Policy", value: "camera=(self), microphone=(), geolocation=()" },
          {
            key: "Content-Security-Policy",
            value:
              "default-src 'self'; script-src 'self' 'unsafe-inline' https://static.line-scdn.net https://static.cloudflareinsights.com" +
              (isDev ? " 'unsafe-eval'" : "") +
              "; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob: https:; font-src 'self' data:; connect-src 'self' https:; frame-src 'self' blob:; frame-ancestors 'none'; base-uri 'self'; form-action 'self'",
          },
          { key: "X-Permitted-Cross-Domain-Policies", value: "none" },
        ],
      },
    ];
    return headers;
  },
  async rewrites() {
    // ปลายทาง PHP Backend (IIS) — อ่านจาก env CMMS_BACKEND_URL (ค่าเริ่มต้น localhost:8081)
    const apiUrl = process.env.CMMS_BACKEND_URL || "http://localhost:8081";
    return [
      {
        source: "/api/:path*",
        destination: `${apiUrl}/api/:path*`,
      },
      // Health check (public, ไม่มี auth) → PHP endpoint ที่ IIS
      {
        source: "/health",
        destination: `${apiUrl}/api/health.php`,
      },
      // LINE Login / bind flow ยังใช้ PHP ฝั่ง IIS (8081)
      {
        source: "/line_callback.php",
        destination: `${apiUrl}/line_callback.php`,
      },
      {
        source: "/line_login.php",
        destination: `${apiUrl}/line_login.php`,
      },
      {
        source: "/microsoft_login.php",
        destination: `${apiUrl}/microsoft_login.php`,
      },
      {
        source: "/microsoft_callback.php",
        destination: `${apiUrl}/microsoft_callback.php`,
      },
      {
        source: "/bind_line.php",
        destination: `${apiUrl}/bind_line.php`,
      },
      {
        source: "/login.php",
        destination: `${apiUrl}/login.php`,
      },
      {
        source: "/logout.php",
        destination: `${apiUrl}/logout.php`,
      },
      // รูปอัปโหลด (avatar, รูปซ่อม) — เสิร์ฟจาก IIS (8081) ให้แสดงใน PWA ได้ทันที
      {
        source: "/uploads/:path*",
        destination: `${apiUrl}/uploads/:path*`,
      },
    ];
  },
};

export default withBundleAnalyzer(nextConfig);
