# AWS Demo Handoff — 2026-11-10

Written for the next session starting cold. Read this first, then `docs/voice-ai-cold-calling-handoff.md` (§ Exact next session resume point) and `deploy/README.md`. The tree is the authority; this records what was true on 2026-11-09 evening.

## Environment (VERIFIED)
- OS: Windows 10 Pro, shell PowerShell 7.6.9 `pwsh`, workdir `G:\crm_aws` (NOT a git repo — `git rev-parse` fails; do not run `git commit`, do init + remote first if you need history)
- Node v24.22.1, Bun 1.4.4 (repo pins 1.4.2, compatible), Python 3.13.16 `python`, `yt-dlp` 2026.10.26 (user site)
- Postgres listening on localhost:5432 (PID 4004). Local test DB URL that works: `postgresql://postgres:postgres@localhost:5432/crm?schema=public` (CI default from `.github/workflows/ci.yml`). Root `.env` in this checkout is a smoke env with NO `DATABASE_URL` and throwaway secrets — do not deploy from it.
- REA 6.8.0 configured for OpenCode (`C:\Users\jarbr\.config\opencode\opencode.jsonc`, `doctor healthy:true` for opencode scope). REA is NOT needed for source analysis (use normal tools per skill). `G:\aws_crm` does not exist; the codebase is `G:\crm_aws`.

## Client context
- Video `Qi0C4ECfgN0` = `Arova Preia Apelurile Telefonice` (Arova answers calls), Vila Peștera hospitality. Full breakdown in `AROVA_MODEL.md` (repo root).
- Pending from client: **AWS account credentials + client pitch JSON**. Neither has arrived (as of 2026-11-09 21:00). Until then Tier-1 Telegram demo is the fallback (`POST /internal/telegram/webhook` via Caddy).
- User already told the client: no inbound telephony ready unless he accepts Telegram/WhatsApp/SMS demo, provides an inbound solution, or gives 1–2 extra days. Draft reply with A/B/C choice was provided; Telegram is the only chat demo that works today (WhatsApp Business API and inbound voice DID are not built).

## Baseline (VERIFIED before changes and after)
Run from `G:\crm_aws` with test DB URL above:
```powershell
$env:DATABASE_URL="postgresql://postgres:postgres@localhost:5432/crm?schema=public"
bun run --filter=agent check-types
bun test apps/agent/test/voice-skill.spec.ts apps/agent/test/dialer.spec.ts apps/agent/test/lanes.integration.spec.ts apps/agent/test/tasks.integration.spec.ts
```
- Before Amazon Connect: 54 pass / 0 fail. After all Phase-0 changes (below, incl. pump + sig): full `bun test` in `apps/agent` = **373 pass / 1 skip / 0 fail** (42 files). `check-types` PASS for `agent`, `api`, `app`.
- Install prerequisite: `node_modules` was absent; `bun install --frozen-lockfile` needs `DATABASE_URL` set or `prisma generate` fails (`Cannot resolve DATABASE_URL`). With the URL set it exits 0 ("Checked 1178 installs, no changes").
- House rules: **no code comments in `G:\crm_aws`, ever.** Conventional Commit subjects. New env vars go in `.env.example` (+ `deploy/.env.example` for demo) and `apps/api/src/config/env.validation.ts` iff the API reads them.

## Completed work — Phase 0 step 1: Amazon Connect (6th provider)
Additive only; outbound preserved (appended last in selection order).
- `packages/db/src/settings.ts` — `VOICE_PROVIDERS + amazonconnect`, gated on `CONNECT_INVOKE_URL + CONNECT_INSTANCE_ID + CONNECT_CONTACT_FLOW_ID`
- `apps/agent/agent/lib/dialer.ts` — `amazonConnectConfigured()` + `AmazonConnectDialer` (Lambda-bridge REST: `{action:"placeCall",to,from,instanceId,contactFlowId,crmCallId}` → `{contactId}`, `{action:"status"|"stop",providerCallId}`), wired into `ALL`/`dialerFor`/`providerFromMeta`/`providerStatus`
- `capabilities.ts`, `env.validation.ts` (+ `CONNECT_SOURCE_NUMBER`), `make_call.ts` description, `settings.service.ts` label `Amazon Connect`, `voice-provider.tsx` type
- Docs/env: `docs/VOIP_SETUP.md` table + order `Nonoh → VoIP Studio → Twilio → Plivo → Vapi → Amazon Connect`, `.env.example` + `deploy/.env.example`
- Tests: `dialer.spec.ts` six-provider assertion + 2 Connect cases; `settings-voice-provider.spec.ts` options + env isolation

## Completed work — Phase 0 step 2: loop seam + guards
- **Turn-vs-loop seam** — `channels/voice.ts`: `voiceToken/voiceFromToken`, `POST /internal/voice/utterance` (guarded, `{callId, transcript, taskId?}` → `send(transcript, {auth, continuationToken})`), `session.waiting` checkpoint handler. `channels/crm.ts`: `session.waiting` no longer `completeTask`s a `call`/`voice-batch` task while an `IN_PROGRESS` `Call` for that contact is live.
- **Honest outcome** — `record_call_outcome.ts`: `NO_ANSWER` forbidden when `answeredAt != null` OR `Call.transcript` non-empty (fails closed, row untouched); `live.recordTo(call.id)` before `hangup()` so the WAV flushes; `recordingFile()` falls back to stored `recordingPath`.
- **Transcript durability** — `listen_on_call.ts` appends every non-null transcription to `Call.transcript` (capped 20k).
- **Kokoro path** — already fixed in `voice.ts` (`KOKORO_SCRIPT_PATH` + cwd candidate first). No change.

## Completed work — AWS demo glue (GO, 2026-11-09 evening)
- **Pitch import** — `POST /internal/pitches/import` in `voice.ts` (Bearer-guarded): `{pitch: {id, name, segments|conversation}}` → validated → written to `pitchesDir()` → `201 {pitchId, file}`. `load_pitch` re-`readdir`s per call so no restart needed. Ephemeral in Docker (volume not yet wired).
- **Caddy** (`deploy/Caddyfile`): added `/internal/voice/events`, `/internal/voice/utterance`, `/internal/pitches/import` → `agent:2000` before catch-all.
- **Deploy env** (`deploy/.env.example`): synced voice vars (`TWILIO_TWIML_URL`, `PLIVO_ANSWER_URL`, `VAPI_PHONE_NUMBER_ID/ASSISTANT_ID`, `CONNECT_*`, `TELNYX_*`, `CARTESIA_API_KEY`, `FASTER_WHISPER_LANGUAGE=ro`), corrected Nonoh note to outbound-only.
- **EC2 user-data** (`deploy/user-data.sh`): Ubuntu 24.04, docker, `ufw` (22 restricted, 80/443 open, 5432 closed, no inbound UDP), clone → `cp deploy/.env.example .env` → `docker compose build` → `up -d migrate` + `up -d` → `curl localhost:3001/health`. Bash-syntax verified (`Git bash -n` exit 0).
- **Docs**: `deploy/README.md` (stack + networking correction), `VOIP_SETUP.md` (Nonoh outbound-only header, utterance/import contracts, Connect row).

## Completed work — night batch (11/09, 2–3h pitch-independent)
- **Auto-watcher** — `lib/telephony/session.ts`: `isListening`/`unheardMs()`/`takeUnheard()`; new `lib/voice-pump.ts` (500ms poll, 1500ms min, 50/call cap, `VOICE_PUMP_*` env, self-loopback `POST /internal/voice/utterance` with bridge secret), started in `agent.ts`. Tests `voice-pump.spec.ts` (4).
- **RO STT** — `voice.ts` now reads `FASTER_WHISPER_LANGUAGE` (default `en`) / `FASTER_WHISPER_MODEL` (default `tiny`); demo default `ro` in `deploy/.env.example`.
- **Provider signatures** — `voice.ts` `/internal/voice/events` accepts `application/x-www-form-urlencoded`, validates Twilio `X-Twilio-Signature` (HMAC-SHA1) when token set, else Bearer. Exported `twilioSignatureValid()` + 2 tests in `voice-token.spec.ts`.
- **`resolveSession` fix** — removed single-live-session fallback (privacy cross-call risk). Strict ID match only.
- **Pitch/AWS examples** — `AROVA_MODEL.md` (repo root) is the evidence record for the inbound model. Raw captions were at `G:\rea-agents\alt_test.ro.vtt` (may be gone; re-download with `yt-dlp --js-runtimes node --extractor-args youtube:player_client=android` if needed).

## Key decisions (do not regress)
- Amy/Medical etc. do not exist here; keep `voice-ai-cold-calling-research-first` and `voice-calling` split, product-neutral pitches, `load_pitch` + workspace as wording source.
- Inbound must use a **hosted DID** (Twilio/VoIPStudio/Plivo/Vapi/Connect). **Nonoh is outbound-only** (dial-out INVITE only, no inbound server) — `answer_call.ts` is VoIPStudio-only today.
- Amazon Connect integration is **Lambda-bridge only** (no `@aws-sdk`): CRM posts `placeCall/stop/status` to `CONNECT_INVOKE_URL`; inbound reuses `/internal/voice/events` with Contact Id as `sipCallId`. No Connect Lambda code exists in the repo yet.
- `G:\aws_crm` ≠ `G:\crm_aws`. All work above is in `G:\crm_aws`.

## When AWS creds + pitch arrive (15-min drill)
1. EC2 (`t3.large`, Ubuntu 24.04, EIP, SG: 443+80 open, 22 to operator, 5432 closed). Paste `deploy/user-data.sh`.
2. Edit `.env`: `DOMAIN`, `BETTER_AUTH_SECRET`, `ALLOWED_SIGN_IN`, `POSTGRES_PASSWORD`, `AGENT_BRIDGE_SECRET`, `CRON_SECRET` + one hosted provider + `FASTER_WHISPER_LANGUAGE=ro`.
3. `docker compose up -d` → `curl https://$DOMAIN/health`.
4. Import pitch: `curl -H "Authorization: Bearer $AGENT_BRIDGE_SECRET" -H "Content-Type: application/json" -d '{"pitch":{...}}' https://$DOMAIN/internal/pitches/import` → `load_pitch` (no args) lists it.
5. Point the rented DID’s Voice URL at `https://$DOMAIN/internal/voice/events` (Twilio form URL; set `TWILIO_AUTH_TOKEN` so signature validation turns on) → place a consented test call → verify `Call.transcript`, recording, and that the pump posts the next turn without manual curl.
6. No live call without an explicitly consented test contact (handoff safety gates still unmet: DNC, pitch binding, consent persistence, hangup idempotency, quiet-hours).

## Known failures / do not repeat
- Default YouTube client is IP-blocked (429/bot-check); use Android client + Node runtime for any re-download.
- `bun install` without `DATABASE_URL` fails in `@sunai/db` postinstall. Always pre-set the URL.
- `bun run check-types` without `node_modules` fails (`tsc` not found). Install first.

## Next actions (in order)
1. Commit (init + remote needed — this checkout has no `.git`) with summary: `feat(voice): amazon connect, loop seam, pump, sig, demo glue`.
2. Telegram Tier-1 rehearsal (Compose + bot + pitch import dry-run).
3. On pitch arrival: add hospitality `Property/Reservation/Waitlist/Proforma` domain OR Connect Lambda, whichever matches the pitch.
4. Frontend layer (Calls inbox + Call detail + pitch UI) after the live inbound loop is proven on AWS.
