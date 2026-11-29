#!/usr/bin/env bash
set -euo pipefail
REPO_URL="${REPO_URL:-https://github.com/jarbcs1-prog/crm.git}"
WORKDIR="${WORKDIR:-/opt/crm}"
DOMAIN="${DOMAIN:-demo.example.com}"

export DEBIAN_FRONTEND=noninteractive
apt-get update
apt-get install -y --no-install-recommends ca-certificates curl git ufw fail2ban

if ! command -v docker >/dev/null 2>&1; then
  install -m 0755 -d /etc/apt/keyrings
  curl -fsSL https://download.docker.com/linux/ubuntu/gpg -o /etc/apt/keyrings/docker.asc
  chmod a+r /etc/apt/keyrings/docker.asc
  echo "deb [arch=$(dpkg --print-architecture) signed-by=/etc/apt/keyrings/docker.asc] https://download.docker.com/linux/ubuntu $(. /etc/os-release && echo "$VERSION_CODENAME") stable" \
    | tee /etc/apt/sources.list.d/docker.list >/dev/null
  apt-get update
  apt-get install -y --no-install-recommends docker-ce docker-ce-cli containerd.io docker-compose-plugin
  systemctl enable --now docker
fi

ufw allow OpenSSH
ufw allow 'Nginx Full'
ufw allow 80/tcp
ufw allow 443/tcp
ufw --force enable

mkdir -p "$(dirname "$WORKDIR")"
if [ ! -d "$WORKDIR/.git" ]; then
  git clone "$REPO_URL" "$WORKDIR"
else
  git -C "$WORKDIR" pull --ff-only
fi
cd "$WORKDIR"

if [ ! -f .env ]; then
  cp deploy/.env.example .env
  echo "Edit $WORKDIR/.env: DOMAIN, DUCKDNS_IP, DUCKDNS_TOKEN, DNS_EXPECTED_IP, DNS_ALERT_EMAIL, BETTER_AUTH_SECRET, ALLOWED_SIGN_IN, POSTGRES_PASSWORD, AGENT_BRIDGE_SECRET, CRON_SECRET, plus any hosted voice providers you use." >&2
fi

docker compose build
docker compose up -d migrate
docker compose up -d
sleep 5
curl -fsS "http://localhost:3001/health" || true
echo "CRM demo up. Public health: https://$DOMAIN/health"
