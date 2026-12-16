/**
 * Writes out/_headers, the file Cloudflare Workers static assets reads to set
 * response headers, from security-headers.ts. Always the production variant
 * (no 'unsafe-eval'), whatever NODE_ENV this script runs under.
 * Run after `next build`; scripts/build-static.sh does both.
 */
import { existsSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import {
  buildSecurityHeaders,
  cloudflareHeadersFile,
  EXTENSIONLESS_PNGS,
  UTF8_TEXT_FILES,
} from "../security-headers";

const outDir = join(process.cwd(), "out");
if (!existsSync(outDir)) {
  console.error("write-cf-headers: out/ not found; run `next build` first");
  process.exit(1);
}

// A renamed or removed image route would leave a header rule pointing at
// nothing and the real file with the wrong type: stop the build instead.
const missing = [...EXTENSIONLESS_PNGS, ...UTF8_TEXT_FILES].filter(
  (path) => !existsSync(join(outDir, path))
);
if (missing.length > 0) {
  console.error(`write-cf-headers: expected in out/ but missing: ${missing.join(", ")}`);
  process.exit(1);
}

writeFileSync(
  join(outDir, "_headers"),
  cloudflareHeadersFile(buildSecurityHeaders(false))
);
console.log("write-cf-headers: wrote out/_headers");
