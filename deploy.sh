#!/usr/bin/env bash
# Deploy Judgewright to the Nor AI VPS, following ../DEPLOYMENT_PLAYBOOK.md:
# back up, rsync, build and restart as the `deploy` user, then verify.
# Run from your laptop, in the judgewright/ directory:  ./deploy.sh
# Needs DEPLOY_CONFIRM=1 (or the `confirm` argument), so it never runs by accident.
set -euo pipefail

# Server details live in an untracked .deploy.env (DEPLOY_TARGET, DEPLOY_KEY).
[ -f .deploy.env ] && . ./.deploy.env

VPS="${DEPLOY_TARGET:?Set DEPLOY_TARGET (e.g. in .deploy.env), e.g. deploy@your-server}"
KEY="${DEPLOY_KEY:-${HOME}/.ssh/norai_deploy_ed25519}"
TARGET_DIR="/var/www/judge"
PM2_NAME="judge-norai"
PORT=3005
URL="https://judge.norai.tech"

if [ "${DEPLOY_CONFIRM:-}" != "1" ] && [ "${1:-}" != "confirm" ]; then
  echo "Refusing to deploy: set DEPLOY_CONFIRM=1 or pass 'confirm'." >&2
  exit 1
fi
[ -f "${KEY}" ] || { echo "SSH key not found at ${KEY}" >&2; exit 1; }

ssh_vps() { ssh -i "${KEY}" -o IdentitiesOnly=yes "${VPS}" "$@"; }

echo "=== 1. Backup to /home/deploy/deploy-backups ==="
ssh_vps "mkdir -p /home/deploy/deploy-backups && tar --exclude=node_modules --exclude=.next -czf /home/deploy/deploy-backups/judge-\$(date +%Y%m%d-%H%M).tgz -C /var/www judge"

echo "=== 2. Sync code (server .env* files are never touched) ==="
rsync -az --delete \
  --exclude='node_modules' --exclude='.next' --exclude='.git' --exclude='.env*' --exclude='.deploy.env' \
  --exclude='.impeccable' --exclude='test-results' --exclude='coverage' \
  -e "ssh -i ${KEY} -o IdentitiesOnly=yes" \
  ./ "${VPS}:${TARGET_DIR}/"

echo "=== 3. Build as deploy, then restart ${PM2_NAME} ==="
ssh_vps "cd ${TARGET_DIR} && npm ci --no-audit --no-fund && npm run build"
ssh_vps "pm2 restart ${PM2_NAME} || (cd ${TARGET_DIR} && pm2 start ecosystem.config.cjs); pm2 save"

echo "=== 4. Verify ==="
sleep 3
ssh_vps "curl -fsS -o /dev/null -w 'local :${PORT} -> %{http_code}\n' http://127.0.0.1:${PORT}/tools/judgewright"
curl -fsS -o /dev/null -w "${URL} -> %{http_code}\n" "${URL}/tools/judgewright"
echo "deploy crontab:"
ssh_vps "crontab -l || true"
