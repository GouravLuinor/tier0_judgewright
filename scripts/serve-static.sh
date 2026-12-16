#!/bin/sh
# Boots the REAL production artifact for e2e: the static export in out/,
# served by Cloudflare's own runtime (`wrangler dev`) with the same _headers
# and _redirects production uses. wrangler runs scripts/build-static.sh first
# (build.command in wrangler.jsonc), so every run tests a fresh build.
#
# `exec` replaces this shell with wrangler, so the process Playwright spawns
# IS the server and is killed cleanly: no orphan left holding port 3005.
set -eu

cd "$(dirname "$0")/.."

export WRANGLER_SEND_METRICS=false

echo "serve-static: building and serving out/ on http://127.0.0.1:3005"
exec npx --yes wrangler@4.173.1 dev --ip 127.0.0.1 --port 3005
