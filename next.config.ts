import type { NextConfig } from "next";

const isProd = process.env.NODE_ENV === "production";
const r2CdnOrigin = (() => {
  try {
    const raw = process.env.R2_PUBLIC_CDN_URL;
    return raw && !raw.includes("<") ? new URL(raw).origin : "";
  } catch {
    return "";
  }
})();
const r2EndpointOrigin = (() => {
  try {
    const raw = process.env.R2_ENDPOINT;
    return raw && !raw.includes("<") ? new URL(raw).origin : "";
  } catch {
    return "";
  }
})();

const imgSrc = ["'self'", "data:", "blob:", r2CdnOrigin, r2EndpointOrigin].filter(Boolean).join(" ");
const connectSrc = ["'self'", r2EndpointOrigin].filter(Boolean).join(" ");

// Baseline CSP tuned for Next.js App Router, YouTube embeds, and R2 presigned uploads.
// Step 3/6 can tighten script-src further with nonces if needed.
const csp = [
  "default-src 'self'",
  `img-src ${imgSrc}`,
  `connect-src ${connectSrc}`,
  "script-src 'self' 'unsafe-inline'" + (isProd ? "" : " 'unsafe-eval'"),
  "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
  "font-src 'self' https://fonts.gstatic.com data:",
  "frame-src https://www.youtube-nocookie.com https://www.youtube.com",
  "frame-ancestors 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "object-src 'none'",
  ...(isProd ? ["upgrade-insecure-requests"] : []),
].join("; ");

const securityHeaders = [
  { key: "Content-Security-Policy", value: csp },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "camera=(self), microphone=(), geolocation=(), payment=()" },
  { key: "X-DNS-Prefetch-Control", value: "off" },
  ...(isProd
    ? [{ key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains; preload" }]
    : []),
];

const nextConfig: NextConfig = {
  poweredByHeader: false,
  reactStrictMode: true,
  async headers() {
    return [
      {
        source: "/(.*)",
        headers: securityHeaders,
      },
      {
        // Patient QR portal, dashboard, and API responses must never be cached by shared proxies/CDNs.
        source: "/dashboard",
        headers: [{ key: "Cache-Control", value: "no-store, private" }],
      },
      {
        source: "/dashboard/:path*",
        headers: [{ key: "Cache-Control", value: "no-store, private" }],
      },
      {
        source: "/p/:path*",
        headers: [{ key: "Cache-Control", value: "no-store, private" }],
      },
      {
        source: "/api/:path*",
        headers: [{ key: "Cache-Control", value: "no-store, private" }],
      },
    ];
  },
};

export default nextConfig;
