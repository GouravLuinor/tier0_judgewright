import type { NextConfig } from "next";
import { securityHeaders } from "./security-headers";

// Production is a static export (`out/`) served by Cloudflare Workers static
// assets (wrangler.jsonc); there is no Node server to run headers(), so the
// production headers ship as out/_headers, written from the same list in
// security-headers.ts by scripts/write-cf-headers.ts. `next dev` keeps serving
// them through headers() so CSP violations still show up while developing.
const isDev = process.env.NODE_ENV !== "production";

const nextConfig: NextConfig = {
  output: "export",
  reactStrictMode: true,
  // Don't advertise the framework; a client-only workstation gains nothing
  // from the X-Powered-By fingerprint.
  poweredByHeader: false,
  typescript: {
    ignoreBuildErrors: false,
  },
  ...(isDev
    ? {
        async headers() {
          return [{ source: "/(.*)", headers: securityHeaders }];
        },
      }
    : {}),
};

export default nextConfig;
