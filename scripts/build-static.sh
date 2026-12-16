#!/bin/sh
# Production build for Cloudflare Workers static assets: `next build` exports
# the site into out/, then out/_headers is written from security-headers.ts.
# wrangler runs this (build.command in wrangler.jsonc) before `wrangler dev`
# and `wrangler deploy`.
#
# NEXT_PUBLIC_* values are baked into the JS at build time. The site URL is
# pinned to production here so a localhost value in a local .env.local can
# never ship; set NEXT_PUBLIC_SITE_URL yourself to override it.
set -eu

cd "$(dirname "$0")/.."

export NEXT_PUBLIC_SITE_URL="${NEXT_PUBLIC_SITE_URL:-https://judge.norai.tech}"
export NEXT_TELEMETRY_DISABLED=1

npx next build
npx tsx scripts/write-cf-headers.ts
