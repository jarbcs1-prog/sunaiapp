# Sunai — Inbound Voice Product Plan

Status: draft v1 · 2026-11-16
Source: `G:\sunai\Inbound_automated_agent_system.md` (Perplexity research export)
Goal: build the inbound voice product — prospects call business number → AI agent answers → offers guidance → call is recorded → CRM updated → owner gets Telegram notification.

## 0. What the fork already gives us (reuse, don't rebuild)

| Capability | Where | Reuse as |
|---|---|---|
| CRM core (contacts, companies, deals, activities, email/calendar sync) | `apps/api`, `packages/db` | System of record — call records, notes, lead status |
| Auth (better-auth, Google SSO, workspaces) | `packages/auth`, `apps/app` | Internal console auth as-is |
| Agent runtime (eve, model selection, instructions, tools) | `apps/agent` | Agent host; add inbound voice agent profile |
| Risk-tiered human approval | `apps/agent/agent/lib/approval.ts` | Tool-gateway approval gate |
| Audit log | `hooks/audit.ts` → `AgentEvent` | Observability |
| Orchestration layer (router, guardrails, tool gateway, metrics) | `apps/api/src/inbound/` | Reuse as-is — voice is just another channel |
| Knowledge base + RAG | `apps/api/src/inbound/kb.service.ts` | Reuse — agent answers from KB |
| Deepgram STT | `apps/agent/agent/lib/voice.ts` | Already configured + tested (nova-2, ro) |
| ElevenLabs TTS | `apps/agent/agent/lib/voice.ts` | Already configured + tested (multilingual_v2, RO) |
| Inbound call scripts (RO, 88 files, 8 call types) | `apps/agent/data/pitches/inbound_scripts_json/` | Reuse as-is |
| Pitch import (DB-backed, 88 RO scripts validated) | `apps/api/src/inbound/pitches.service.ts` | Reuse as-is |
| Telegram channel | `apps/agent/agent/channels/telegram.ts` | Needs post-call workflow wiring |
| Metrics dashboard | `apps/app/app/(app)/metrics/` | Extend with voice metrics |
| Approvals console | `apps/app/app/(app)/approvals/` | Reuse as-is |

## 1. What must be built (gaps vs. the document)

1. **Jambonz local setup** — Docker Compose with MySQL, Redis, drachtio, FreeSWITCH, rtpengine. No PSTN needed for dev.
2. **Echo app** — WebSocket echo app to verify audio loop (WebRTC browser test or SIP softphone).
3. **Jambonz `agent` verb** — STT (Deepgram ro), LLM (OpenRouter), TTS (ElevenLabs), tool webhooks (check_availability, create_booking_request, escalate_to_human).
4. **Inbound voice webhook** — Jambonz inbound event → our API creates `Call` record, normalizes to canonical `InboundEvent` (channel="phone").
5. **Voice agent policy** — narrower action set: answer from KB (auto), capture details (auto), CRM updates (auto), notes (auto), Telegram (auto), meeting links (auto but don't claim booked), transfer (auto for selected intents), NO discounts/refunds/cancellations/legal advice, NO claiming meeting confirmed, NO payment/gov ID storage.
6. **Language selection IVR** — press 1 = Romanian, press 2 = English (Jambonz `gather` verb).
7. **Consent/recording disclosure** — disclosure before recording starts; caller can decline or request a person.
8. **Post-call workflow (2-stage)** — Stage 1: preliminary CRM note + Telegram #1 (call-ended). Stage 2: transcript-ready → final CRM note + Telegram #2 (summary, qualification, recommended action).
9. **Recording + storage** — Jambonz recording callback → S3 upload; signed playback links; retention/lifecycle policy.
10. **Human transfer path** — SIP transfer to a person; escalation task creation.
11. **Voice latency budget + barge-in** — turn detection, interim responses, CI release gate.
12. **Call state persistence** — `Call`/`CallEvent` models with stream_sid, two-stage post-call tracking.
13. **RO language profile formalization** — CRM language preference, RO fallback scripts in agent, RO evals in test suite.
14. **Telegram notification wiring** — 2 notifications (call-ended + transcript-ready).

## 2. Target architecture (from the document, adapted for Jambonz)

```text
Caller (WebRTC browser or SIP softphone for dev; PSTN number for prod)
        ↓
Jambonz SBC (drachtio + FreeSWITCH + rtpengine)
        ↓
Jambonz `agent` verb
  ├── STT: Deepgram (ro)
  ├── LLM: OpenRouter (OpenAI-compatible)
  ├── TTS: ElevenLabs (multilingual_v2, ro voice)
  └── Tools: HTTP webhooks → our API
        ↓
Our orchestration layer (existing)
  ├── Router (intent classification)
  ├── Guardrails (input/output, claims policy)
  ├── Tool gateway (allowlist, risk tiers, approvals)
  ├── CRM (contacts, companies, deals, activities)
  ├── Knowledge base (RAG)
  ├── Metrics (funnel, agent quality)
  └── Telegram notification (2-stage)
        ↓
Post-call pipeline
  ├── Stage 1: preliminary CRM note + Telegram #1
  └── Stage 2: transcript-ready → final CRM note + Telegram #2
```

## 3. Free-resource substitutions

| Document/typical paid tool | Free substitute |
|---|---|
| Twilio | Jambonz (self-hosted, open-source) + SIP softphone/WebRTC for dev |
| OpenAI Realtime API | Jambonz `agent` verb with OpenRouter LLM + Deepgram STT + ElevenLabs TTS |
| HubSpot CRM | PostgreSQL + Prisma (already in repo) |
| S3 recording storage | Local filesystem for dev; S3/MinIO for prod |
| Telegram Bot | Telegram Bot API (already configured) |

## 4. Build sequence (from the document)

1. **V0 — Local echo (no PSTN, no AI):** Jambonz + echo app + WebRTC test. Verify audio loop.
2. **V1 — Read-only voice agent:** Jambonz `agent` verb → Deepgram ro + OpenRouter + ElevenLabs. Agent answers from RO KB. Test via WebRTC + SIP softphone.
3. **V2 — CRM capture + call state:** Jambonz inbound webhook → our API creates `Call` record. Agent captures details → CRM write. Post-call: preliminary CRM note + Telegram #1.
4. **V3 — Recording + post-call:** Jambonz recording callback → S3. Post-call summary agent → final CRM note + Telegram #2.
5. **V4 — Scheduling + transfer:** Booking link (not auto-reserve), human transfer, language selection IVR, consent disclosure.
6. **V5 — Production:** SIP carrier + Romanian number, real PSTN smoke tests, consent/recording notice, monitoring, human fallback.

## 5. Milestones

### V0 — Local echo (Jambonz setup, no PSTN, no AI)
- [ ] Create Jambonz project directory (`C:\projects\jambonz-local`)
- [ ] Clone `jambonz-feature-server` repo
- [ ] Create `docker-compose.local.yaml` (MySQL, Redis, drachtio, FreeSWITCH, rtpengine)
- [ ] Create `.env` with required variables
- [ ] Start the platform: `docker compose up -d`
- [ ] Create echo WebSocket app (Python FastAPI)
- [ ] Create Jambonz application in portal (webhook URL)
- [ ] Test with WebRTC browser client (no PSTN needed)
- [ ] Verify audio loop: browser → Jambonz → echo → browser

### V1 — Read-only voice agent (FAQ answers only)
- [ ] Configure Jambonz `agent` verb: Deepgram ro STT + OpenRouter LLM + ElevenLabs TTS
- [ ] System prompt = Romanian inbound agent prompt (from the document)
- [ ] Tool webhook: `search_knowledge_base` → our API
- [ ] Test via WebRTC browser + SIP softphone
- [ ] Verify: caller asks "What does Sunai do?" → agent answers from RO KB

### V2 — CRM capture + call state
- [ ] Jambonz inbound webhook → our API creates `Call` record (caller number, trace ID, status, duration)
- [ ] Agent captures name, company, use case, timeline → CRM write via tool webhooks
- [ ] Post-call: preliminary CRM note + Telegram notification #1
- [ ] Verify: call ends → CRM contact created/updated, Telegram alert received

### V3 — Recording + post-call
- [ ] Jambonz recording callback → S3 upload (or local filesystem for dev)
- [ ] Post-call summary agent generates structured summary (intent, fit, next action)
- [ ] Final CRM note + Telegram notification #2 (transcript-ready)
- [ ] Retention/lifecycle policy on storage
- [ ] Verify: recording playable via signed URL; final note in CRM; second Telegram alert

### V4 — Scheduling + transfer
- [ ] Agent sends single-use booking link (not auto-reserve)
- [ ] Human transfer for legal, security, billing, cancellation, complaints, repeated confusion
- [ ] Language selection IVR (press 1 RO / 2 EN)
- [ ] Consent disclosure before recording starts
- [ ] Verify: demo request → booking link sent; cancellation request → transfer + escalation task

### V5 — Production launch
- [ ] SIP carrier + Romanian number
- [ ] Real PSTN smoke tests
- [ ] Consent/recording notice, monitoring, human fallback
- [ ] Voice latency budget CI gate
- [ ] Verify: real caller dials, agent answers, conversation works, CRM updated, Telegram alerts

## 6. Romanian language profile (first-class, not just a prompt)

- [ ] Realtime STT language set to `ro` (Deepgram `language=ro`)
- [ ] Agent instructions in Romanian (dumneavoastră form, one question at a time, no literal translation)
- [ ] Romanian-capable TTS voice (ElevenLabs multilingual_v2 with RO voice)
- [ ] Romanian fallback scripts (model unavailable, knowledge unavailable, high-risk, repeated failure, clarify)
- [ ] Romanian knowledge sources (tagged `ro`) — already seeded
- [ ] Language selection IVR (press 1 RO / 2 EN)
- [ ] CRM language preference per contact
- [ ] Romanian evaluation tests in test suite
- [ ] OpenAI Realtime accepts ISO-639-1 language hints; Twilio uses `ro-RO` for Romanian recognition

## 7. Voice agent policy (narrower than web)

| Action | Policy |
|---|---|
| Answer product/service questions | Automatic, grounded in approved knowledge |
| Capture name, company, use case, timeline | Automatic |
| Update CRM fields | Automatic after caller provides the information |
| Create CRM note | Automatic after the call |
| Send Telegram notification | Automatic after the call |
| Create meeting link | Automatic, but do not claim a meeting is booked |
| Transfer to human | Automatic for selected intents |
| Promise discounts, refunds, cancellations, legal advice | Prohibited; escalate |
| Claim a meeting is confirmed | Prohibited unless calendar confirms it |
| Store payment card or government ID data | Prohibited |

## 8. Key decisions (made 2026-11-16)

1. **Carrier**: Jambonz (self-hosted, bring-your-own-carrier) — user chose this
2. **Hardware**: Ryzen 5 5600 + 32GB RAM + RTX 3060 12GB (local dev), AWS EC2 for staging/prod
3. **Dev testing**: WebRTC/SIP softphone (no PSTN needed)
4. **Telegram**: bot token + chat ID already in `.env`
5. **Voice architecture**: Jambonz `agent` verb (Jambonz orchestrates STT/LLM/TTS/turn detection/barge-in)
6. **STT**: Deepgram (nova-2, language=ro) — tested working
7. **TTS**: ElevenLabs (multilingual_v2, RO voice) — tested working
8. **LLM**: OpenRouter (OpenAI-compatible) — primary; Ollama (qwen3:14b) for local dev
9. **Language**: Romanian-first (ro-RO), with English fallback
10. **No IaC**: single-VM compose + deploy/README.md

## 9. What's already built (reusable as-is)

| Component | Status | Notes |
|---|---|---|
| Orchestration layer (router, guardrails, tool gateway, metrics) | ✅ | 100% RO eval accuracy |
| CRM (contacts, companies, deals, activities) | ✅ | Serves as the "Eve CRM" role |
| Knowledge base + RAG | ✅ | EN + RO docs, categorized |
| Telegram channel | ✅ | Exists in agent; needs post-call workflow wiring |
| Deepgram STT (ro) | ✅ | Tested working |
| ElevenLabs TTS (ro) | ✅ | Tested working |
| Inbound call scripts (RO, 88 files, 8 call types) | ✅ | Reusable as-is |
| Pitch import (DB-backed, 88 RO scripts validated) | ✅ | Reusable as-is |
| Metrics dashboard | ✅ | Funnel, agent quality, operations |
| Approvals console | ✅ | Human-in-the-loop UI |
| Voice latency budget + barge-in | ❌ | Not built |
| Recording + storage | ❌ | Not built |
| Post-call pipeline (2-stage) | ❌ | Not built |
| Jambonz setup | ❌ | Not built |
| Language selection IVR | ❌ | Not built |
| Consent/recording disclosure | ❌ | Not built |
| Human transfer path (inbound) | ❌ | Not built |
| Call state persistence (stream_sid, two-stage) | ❌ | Not built |

## 10. What needs to be built

| Component | Effort | Priority |
|---|---|---|
| Jambonz local dev setup | 2-3 days | Critical — first step |
| Echo app (WebSocket echo) | 1 day | Critical — V0 |
| WebRTC browser test client | 1 day | Critical — V0 |
| Jambonz `agent` verb + tool webhooks | 3-5 days | High — V1 |
| Inbound voice webhook | 1-2 days | High — V2 |
| Voice agent policy (narrower action set) | 1 day | High — V1 |
| Language selection IVR | 1 day | Medium — V4 |
| Consent/recording disclosure | 1 day | Critical — V4 |
| Post-call workflow (2-stage) | 2-3 days | High — V3 |
| Recording + S3 storage | 2-3 days | High — V3 |
| Human transfer path | 1-2 days | Medium — V4 |
| Voice latency budget + barge-in | 2-3 days | High — V4 |
| RO language profile formalization | 1-2 days | Medium — V1 |
| Telegram notification wiring | 1-2 days | High — V2 |
| Call state persistence (stream_sid, two-stage) | 1 day | Medium — V2 |

## 11. Build sequence (from the document, adapted)

1. **V0 — Local echo (no PSTN, no AI):** Jambonz + echo app + WebRTC test. Verify audio loop.
2. **V1 — Read-only voice agent:** Jambonz `agent` verb → Deepgram ro + OpenRouter + ElevenLabs. Agent answers from RO KB. Test via WebRTC + SIP softphone.
3. **V2 — CRM capture + call state:** Jambonz inbound webhook → our API creates `Call` record. Agent captures details → CRM write. Post-call: preliminary CRM note + Telegram #1.
4. **V3 — Recording + post-call:** Jambonz recording callback → S3. Post-call summary agent → final CRM note + Telegram #2.
5. **V4 — Scheduling + transfer:** Booking link (not auto-reserve), human transfer, language selection IVR, consent disclosure.
6. **V5 — Production:** SIP carrier + Romanian number, real PSTN smoke tests, consent/recording notice, monitoring, human fallback.

## 12. Key decisions (made 2026-11-16)

1. **Carrier**: Jambonz (self-hosted, bring-your-own-carrier)
2. **Hardware**: Ryzen 5 5600 + 32GB RAM + RTX 3060 12GB (local dev), AWS EC2 for staging/prod
3. **Dev testing**: WebRTC/SIP softphone (no PSTN needed)
4. **Telegram**: bot token + chat ID already in `.env`
5. **Voice architecture**: Jambonz `agent` verb (Jambonz orchestrates STT/LLM/TTS/turn detection/barge-in)
6. **STT**: Deepgram (nova-2, language=ro) — tested working
7. **TTS**: ElevenLabs (multilingual_v2, RO voice) — tested working
8. **LLM**: OpenRouter (OpenAI-compatible) — primary; Ollama (qwen3:14b) for local dev
9. **Language**: Romanian-first (ro-RO), with English fallback
10. **No IaC**: single-VM compose + deploy/README.md

## 13. Important caveats (from the document)

- "Free of charge" means **free software**, not **free phone service**. A real caller dialing the Romanian business number requires carrier connectivity, a phone number and per-minute usage; those costs generally cannot be eliminated with open-source software alone.
- For a true zero-cost prototype, use WebRTC/browser-based calls or a SIP softphone.
- For a real customer-facing business number, budget for the SIP trunk and call usage even if the CPaaS software itself is free.
- The voice agent should have a much narrower action set than a web agent because callers cannot easily review a screen before an action occurs.
- Do not begin recording until the caller has received the disclosure and had an opportunity to decline or request a person.
- The most important design decision is to keep the voice agent **helpful but conservative**: it can converse, capture details, write notes, notify human and prepare follow-up — but it should not make binding commitments or take irreversible actions without a human-approved path.
