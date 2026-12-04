import type { NextConfig } from "next";

const backendUrl = (process.env.CMMS_BACKEND_URL || "http://localhost:8081").replace(/\/$/, "");

const nextConfig: NextConfig = {
  allowedDevOrigins: ["127.0.0.1", "localhost"],
  output: "standalone",
  turbopack: {
    root: __dirname,
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
  async rewrites() {
    return [
      {
        source: "/api/:path*",
        destination: `${backendUrl}/api/:path*`,
      },
      {
        source: "/logout.php",
        destination: `${backendUrl}/logout.php`,
      },
      {
        source: "/line_callback.php",
        destination: `${backendUrl}/line_callback.php`,
      },
      {
        source: "/microsoft_callback.php",
        destination: `${backendUrl}/microsoft_callback.php`,
      },
      {
        source: "/approve.php",
        destination: `${backendUrl}/approve.php`,
      },
    ];
  },
};

export default nextConfig;