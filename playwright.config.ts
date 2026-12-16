import { defineConfig, devices } from "@playwright/test";

/**
 * Judgewright Playwright config — reconciled to the real production runtime.
 *
 * Production is a static export (out/) served by Cloudflare Workers static
 * assets. So the webServer builds the export and serves it with Cloudflare's
 * own runtime (`wrangler dev`, scripts/serve-static.sh), with the same
 * _headers and _redirects production uses — e2e exercises the shipped
 * artifact (CSP, worker packaging, hydration), not a loose dev server.
 *
 * The Supabase env keys are pinned EMPTY below, which is the default state of
 * the tool: `isSupabaseConfigured` is false, the auth path is a no-op, and no
 * Supabase origin can ever be observed. That is what makes the zero-egress
 * request guard (AC-20) meaningful rather than aspirational.
 *
 * Overrides for local iteration only:
 *   - PW_DEV=1            → boot `next dev` instead (fast to start, but slow
 *                          first-compile here; use for quick debugging).
 *   - reuseExistingServer → if a 3005 server is already up it is adopted, so
 *     `sh scripts/serve-static.sh` in one terminal and `npm run test:e2e` in
 *     another runs against the production build with near-zero overhead.
 */
export default defineConfig({
  testDir: "./e2e",
  outputDir: "test-results",
  // Serial execution: the workstation leans on worker debounce + font-load
  // timing that parallel workers on one server make flaky.
  fullyParallel: false,
  workers: 1,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 2 : 0,
  reporter: "list",
  use: {
    baseURL: "http://127.0.0.1:3005",
    trace: "on-first-retry",
    screenshot: "only-on-failure",
  },
  projects: [
    {
      name: "chromium",
      use: { ...devices["Desktop Chrome"] },
    },
  ],
  webServer: {
    // Boots the real static artifact (scripts/serve-static.sh builds out/ and
    // `exec`s wrangler dev, so Playwright's own child is the server — nothing
    // is left orphaned on port 3005 to be re-adopted as a stale build by the
    // next run). PW_DEV=1 swaps to the dev server for quick local debugging.
    command: process.env.PW_DEV ? "npm run dev" : "sh scripts/serve-static.sh",
    url: "http://127.0.0.1:3005",
    // Pinned empty so the auth path is a genuine no-op during e2e (AC-20).
    env: {
      NEXT_PUBLIC_SUPABASE_URL: "",
      NEXT_PUBLIC_SUPABASE_ANON_KEY: "",
    },
    reuseExistingServer: !process.env.CI,
    timeout: 180_000,
  },
});
