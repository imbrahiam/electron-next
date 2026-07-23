import type { NextConfig } from "next";

const development = process.env.NODE_ENV === "development";

const nextConfig: NextConfig = {
  output: "standalone",
  serverExternalPackages: ["electron"],
  turbopack: {
    root: process.cwd(),
  },
  async headers() {
    const scriptSource = development
      ? "'self' 'unsafe-inline' 'unsafe-eval'"
      : "'self' 'unsafe-inline'";
    const connectSource = development
      ? "'self' ws://localhost:* http://localhost:*"
      : "'self'";

    return [
      {
        source: "/:path*",
        headers: [
          {
            key: "Content-Security-Policy",
            value: [
              "default-src 'self'",
              `script-src ${scriptSource}`,
              "style-src 'self' 'unsafe-inline'",
              "img-src 'self' data: blob:",
              "font-src 'self' data:",
              `connect-src ${connectSource}`,
              "object-src 'none'",
              "base-uri 'self'",
              "frame-ancestors 'none'",
              "form-action 'self'",
            ].join("; "),
          },
        ],
      },
    ];
  },
};

export default nextConfig;
