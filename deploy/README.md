# Sunai App - cloud deployment (Docker)

Containerised form of Sunai App (Bun/Turborepo monorepo, agentic-first CRM) for an AWS London (`eu-north-1`) Ubuntu 24.04 host, Docker Compose behind Caddy.

## Stack

- `db` - Postgres 17, not published. `migrate` applies the Prisma schema
  (`db:push` / `migrate deploy`, depending on how you build the image).
- `api` - NestJS/tRPC API on :3001 (`bun build` -> `dist/main.js`).
- `app` - Next.js on :3000; `API_PUBLIC_URL` is baked in at build time.
- `agent` - eve voice/research agent on :2000, bound to `0.0.0.0`; runs
  `eve start` (see "Agent runtime" below).
- `sync` - curl loop re-homing the Google mailbox/calendar sync cron (every 5 min).
- `backup` - daily `pg_dump` to the `db_backups` named volume, rolling 14-day retention.
- `caddy` - single-domain TLS on 443; `/api/*` -> api, agent webhook/voice
  routes -> agent, everything else -> app.

Per-service memory limits are set in `docker-compose.yml` (db 512M, api 512M, app 1G, agent 2G). Adjust to the instance size.

## Bring-up

```bash
cp deploy/.env.example .env       # edit: BETTER_AUTH_SECRET, ALLOWED_SIGN_IN, POSTGRES_PASSWORD, DOMAIN, API_PUBLIC_URL
docker compose build
docker compose up -d migrate
docker compose up -d
docker compose run --rm -e ALLOW_REMOTE_DB=1 seed   # optional demo data
```

First-run checklist after `up -d`:

1. `curl -fsS https://$DOMAIN/health` -> `{"status":"ok","database":"up"}`
2. Sign in with an allowed Google account (`ALLOWED_SIGN_IN`).
3. Connect Google (Settings -> Connections) so mail/calendar sync and the
   inbound booking flow have a calendar account to use.
4. Confirm the inbound form works: `POST https://$DOMAIN/api/inbound/form`
   with `{"name":"Test","email":"you@example.com","message":"demo?","consentMarketing":true}` — expect a `traceId` back.
5. Open `/approvals` and `/metrics` and confirm they render with data.
6. For the Romanian deployment: set `WorkspaceProfile.language = "ro"` in the
   database (single row; update `settings` or run a one-off script) so the
   planner, agents and voice track all serve RO. The English KB remains for
   reference, the RO KB (seeded via `scripts/seed-romanian.ts`) takes over.

## Backups and restore

`db_backups` holds daily `pg_dump -Fc` archives (`sunai-YYYYMMDD-HHMMSS.dump`),
14-day rolling retention. Restore into a fresh database:

```bash
docker compose exec backup sh -c 'ls /backups'
docker compose exec db sh -c 'createdb -U $POSTGRES_USER sunai_restore'
cat backup_file.dump | docker compose exec -T db sh -c 'pg_restore -U $POSTGRES_USER -d sunai_restore --clean --if-exists'
```

For real resilience, ship the `db_backups` volume off-box (e.g. `aws s3 sync`
from a sibling cron) or swap `db` for RDS — neither is done by default.

## Elastic IP and DuckDNS

Associate the AWS Elastic IP with the intended EC2 instance in the AWS Console
(EC2 -> Elastic IP addresses) and do not release it. Set `DUCKDNS_IP` in the
root `.env` to that address, and set `DUCKDNS_TOKEN` to the token from the
DuckDNS account. `DUCKDNS_DOMAIN` defaults to `sunaiapp`. Keep the token out of
git and restrict `.env` permissions (`chmod 600 .env`).

The `duckdns` service sends an update every five minutes. It logs `OK` or
`NOCHANGE`; errors cause the container to exit so Docker restarts it. Check it
with `docker compose logs --tail=20 duckdns`, and re-create it after changing
the address or token with `docker compose up -d --force-recreate duckdns`.

For DNS drift alerts, install `dnsutils` and a configured `mail` command on the
host. Set `DNS_EXPECTED_IP` and `DNS_ALERT_EMAIL` in a root-owned
`/etc/default/sunai-dns-check`, then install this cron entry:

```cron
*/15 * * * * root set -a; . /etc/default/sunai-dns-check; set +a; /bin/sh /opt/crm/deploy/check-duckdns.sh >> /var/log/sunai-dns-check.log 2>&1
```

The checker compares the hostname against Cloudflare, Google, and Quad9 DNS
resolvers. It logs each answer and exits nonzero on any mismatch; if a mismatch
occurs and `mail` is configured, it sends an alert. Review the EC2 security
group for inbound TCP 80/443 and confirm Caddy is serving the hostname. The
Elastic IP and DNS check do not prove the app or Caddy is reachable.

### Current AWS demo configuration

The updater and DNS checker are installed on `/opt/crm`. DuckDNS is set to
`sunaiapp` and the configured Elastic IP; credentials remain only in the
host's root `.env` (mode `0600`). The updater runs under Compose with
`unless-stopped` and logs each DuckDNS response. The DNS checker is scheduled by
`/etc/cron.d/sunai-dns-check` every 15 minutes and appends results to
`/var/log/sunai-dns-check.log`.

The last manual verification confirmed an `OK` update response and the expected
A record from Cloudflare, Google, and Quad9 resolvers. Compose configuration
parsed successfully and the updater container was running. The cron currently
logs mismatches; email delivery is not configured. To check current state:

```sh
cd /opt/crm
docker compose logs --tail=20 duckdns
sudo /bin/sh deploy/check-duckdns.sh
sudo cat /etc/cron.d/sunai-dns-check
sudo tail -n 50 /var/log/sunai-dns-check.log
```
## TLS

Caddy issues and renews Let's Encrypt certificates automatically for
`$DOMAIN`. Ports 80/443 must be reachable; port 80 serves the ACME challenge.
HSTS is enabled. If the host is behind Cloudflare/ALB instead, terminate TLS
there and strip the HSTS line from `deploy/Caddyfile` (or set it to your
policy).

## Agent runtime (read before the demo)

`apps/agent` runs the documented self-hosted path: `eve build` at image-build
time, then `node node_modules/eve/bin/eve.js start --host 0.0.0.0 --port 2000`.
Notes:

1. **Schedules fire natively** with `eve start`; the dispatch runs without the
   API poke (`AGENT_BRIDGE_SECRET` stays set anyway).
2. **`eve build` needs `DATABASE_URL` at build time** (module evaluation); the
   Dockerfile passes the same dummy URL the `app` target uses. Real values come
   from `.env` at runtime.
3. **Run state persists** via the `agent_workflow` named volume.
4. **The server runs under Node, not Bun** (`NODE_OPTIONS=--max-old-space-size=1500`).
5. **Sandbox** is pinned to `justbash` (pure JS) — no KVM required; the sandbox
   tools run against a virtual filesystem.

## Voice on Linux

`lib/voice.ts` and `lib/pitch-tune.ts` resolve STT binary/models and data dirs
from env (`FASTER_WHISPER_BIN`, `FASTER_WHISPER_MODEL_DIR`, `FFMPEG_PATH`,
`TMPDIR`, `AGENT_DATA_DIR`). The image ships ffmpeg, python3 and pip
`faster-whisper`; hosted Deepgram/ElevenLabs are also available.

## Known gaps (do not demo past these)

1. Voice loop gap: a call is a loop but nothing re-prompts the model; unattended live calls are unreliable.
2. `resolveSession` can bind the wrong call's audio (privacy exposure).
3. No code-level do-not-call enforcement; only dial consented test contacts.
4. `channels/voice.ts` (`POST /internal/voice/events`) has no producer yet.

## Networking (security group)

- Ingress: TCP 443 (Caddy), TCP 80 (ACME), TCP 22 restricted to the operator.
- **Postgres 5432 is never published.**
- Hosted voice providers (VoIP Studio/Twilio/Plivo/Vapi) own the DID and media —
  preferred for the inbound demo; no inbound RTP/Elastic IP needed.
