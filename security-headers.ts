import { DECLARED_ORIGINS } from "./app/tools/judgewright/_lib/constants";

// The one source of the security headers. Production is a static export served
// by Cloudflare Workers static assets, which reads them from out/_headers
// (written by scripts/write-cf-headers.ts); `next dev` serves the same list
// through next.config.ts headers(). The CSP tests read this module, so all
// three stay in step.
//
// CSP is the privacy moat in transport form: the app is fully client-side, so
// every allowed origin here is one fewer egress path a payload could take.
// connect-src is built from DECLARED_ORIGINS (the single documented list) —
// 'self' plus the one optional, user-initiated flow:
//   · Supabase hosts: optional OAuth (unset env keys → zero connections)
// The default path therefore contacts nothing beyond its own origin, and the
// e2e request guard (AC-20) proves it by failing on any non-localhost request.
// - unsafe-inline styles are required by Next's runtime CSS and the
//   next-themes no-flash boot script.
// - worker-src covers the compute Web Worker pipeline (same-origin chunks;
//   blob: tolerates blob-URL workers in dev).

export type SecurityHeader = { key: string; value: string };

export function buildSecurityHeaders(isDev: boolean): SecurityHeader[] {
  const csp = [
    "default-src 'self'",
    // Next.js bootstraps with an inline script; HMR in dev additionally needs
    // eval. Production carries inline-only.
    `script-src 'self' 'unsafe-inline' https://static.cloudflareinsights.com${isDev ? " 'unsafe-eval'" : ""}`,
    "style-src 'self' 'unsafe-inline'",
    // A7: images come from this origin only, plus the two inline schemes the
    // UI itself produces (data: URI favicon/exports, blob: object-URL
    // downloads). The OAuth-avatar hosts that used to sit here are GONE: they
    // are not in DECLARED_ORIGINS (the one documented list `connect-src` is
    // built from), nothing in the app fetches an avatar from them, and an
    // unused allow-list entry is an egress path with no owner — exactly what
    // `csp.test.ts` forbids by asserting `img-src` never drifts past
    // DECLARED_ORIGINS ∪ schemata.
    "img-src 'self' data: blob:",
    "font-src 'self' data:",
    `connect-src ${DECLARED_ORIGINS.join(" ")}`,
    "worker-src 'self' blob:",
    "frame-ancestors 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "object-src 'none'",
  ].join("; ");

  return [
    { key: "Content-Security-Policy", value: csp },
    { key: "X-Content-Type-Options", value: "nosniff" },
    { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
    { key: "X-DNS-Prefetch-Control", value: "on" },
    {
      key: "Strict-Transport-Security",
      value: "max-age=63072000; includeSubDomains; preload",
    },
    {
      key: "Permissions-Policy",
      value: "camera=(), microphone=(), geolocation=()",
    },
  ];
}

/** The headers for the current environment: dev adds 'unsafe-eval' for HMR. */
export const securityHeaders = buildSecurityHeaders(
  process.env.NODE_ENV !== "production"
);

/**
 * Next exports the generated favicon and share card as files with no
 * extension, so Cloudflare cannot tell their type and sends none; with
 * `nosniff` a browser may then refuse them. Both are PNG (`contentType` in
 * app/icon.tsx and app/opengraph-image.tsx). scripts/write-cf-headers.ts fails
 * the build if either file is missing from out/.
 */
export const EXTENSIONLESS_PNGS = ["/icon", "/opengraph-image"] as const;

/**
 * Plain-text files whose text is not all ASCII (dashes). Cloudflare sends
 * `text/plain` with no charset, which some browsers read as Windows-1252 and
 * show as garbage; declare UTF-8 explicitly.
 */
export const UTF8_TEXT_FILES = ["/robots.txt", "/llms.txt"] as const;

/**
 * The body of Cloudflare's `_headers` file: the security headers on every
 * path, a one-year immutable cache for Next's content-hashed build files, the
 * PNG type for the extensionless images and UTF-8 for the text files.
 */
export function cloudflareHeadersFile(
  headers: readonly SecurityHeader[]
): string {
  return [
    "/*",
    ...headers.map(({ key, value }) => `  ${key}: ${value}`),
    "",
    "/_next/static/*",
    "  Cache-Control: public, max-age=31536000, immutable",
    "",
    ...EXTENSIONLESS_PNGS.flatMap((path) => [
      path,
      "  Content-Type: image/png",
      "",
    ]),
    ...UTF8_TEXT_FILES.flatMap((path) => [
      path,
      "  Content-Type: text/plain; charset=utf-8",
      "",
    ]),
  ].join("\n");
}
