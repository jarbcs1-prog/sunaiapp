# Sunai — Inbound Agentic-First System Plan

Status: draft v1 · 2026-11-15
Source: fork of `G:\crm_aws` (agentic-first CRM, outbound voice focus)
Goal: build the customer-facing **inbound** marketing system described in
`G:\How do I build an inbound marketing automated agen.md` (orchestration layer,
intent router, content/inbound/success agents, tool gateway, guardrails, HITL),
using free resources (PostgreSQL instead of HubSpot, Jambonz instead of Twilio,
local/open models where possible).

## 0. What the fork already gives us (reuse, don't rebuild)

| Capability | Where | Reuse as |
|---|---|---|
| CRM core (contacts, companies, deals, activities, email/calendar sync) | `apps/api`, `packages/db` | System of record — extend schema, don't replace |
| Auth (better-auth, Google SSO, workspaces, scopes) | `packages/auth`, `apps/app` | Internal console auth as-is |
| Agent runtime (eve, model selection, instructions, tools) | `apps/agent` | Agent host; re-scope personas |
| Risk-tiered human approval | `apps/agent/agent/lib/approval.ts` | Tool-gateway approval gate |
| Audit log | `hooks/audit.ts` → `AgentEvent` | Observability/audit requirement |
| Egress guard + capability degradation | `lib/egress-guard.ts`, `lib/capabilities.ts` | Least-privilege controls |
| Voice track + Jambonz-compatible provider | `channels/voice.ts`, `settings/voice-provider.tsx`, inbound scripts (88 JSON, 10 industries) with callType→intake-schema registry | Phone channel inbound; pattern source for web router |
| Google Gmail/Calendar sync | `apps/api/src/google` | Email/calendar baseline automation |
| Next.js internal console shell | `apps/app` | Ops console; add lead inbox + approval queue |
| Docs/ADRs conventions | `docs/` | Planning trail |

## 1. What must be built (gaps vs. the document)

1. **Web/form/chat ingress** — public-facing channel; normalize into canonical event (trace_id, session_id, channel, consent).
2. **Intent planner + router** — rules-first, structured-output LLM classifier, confidence policy (launch default 0.75), clarify/safe-fallback/human routes, evaluation set.
3. **Three narrow agents** behind the router:
   - Content/discovery agent — grounded answers from approved KB, cites sources.
   - Inbound qualification agent — few discovery questions, fit/intent scoring, meeting booking, route hot leads to sales.
   - Customer success agent — onboarding/support answers, tickets, churn/expansion signals.
   (Start with **one** agent + the router; add specialists only when workflows demand.)
4. **Tool gateway** — allowlist per agent, scoped credentials, risk tiers (low auto / medium rate-limited / high approval), consent checks.
5. **Knowledge base + RAG** — approved product/pricing/FAQ/docs corpus; citation-or-refuse; generalize pitch-RAG pattern.
6. **CRM extensions** — Lead fields: lifecycle stage, fit score, intent score, behavioral signals, consent records, form submissions. (No Lead model today; contacts + deals carry it.)
7. **Lead scoring + lifecycle automation** — firmographic fit + behavioral intent (pricing-page views, demo request, downloads); routing rules.
8. **Meeting booking for prospects** — calendar availability check + booking link/flow (extend Google Calendar sync; Jambonz/Cal.com-style free option).
9. **Email nurture sequences** — templated, consent-gated, triggered by demonstrated interest (not time-based drips).
10. **Output guardrails** — grounding/citation check, PII leak check, brand/claims policy, format validation.
11. **Human review queue UI** — approve/edit/reject drafts + context transfer; surfaces in `apps/app`.
12. **Metrics** — engage/delight funnel (qualified rate, meeting-book rate, deflection, CSAT/NPS) + agent quality (accuracy, escalation rate, guardrail triggers, cost/conversation).
13. **Attract-stage tooling (later phase)** — content distribution, retargeting hooks, personalized CTAs. Deferred until engage loop works.

## 2. Target architecture (from the document, adapted)

```
Visitor (web chat / form / email / phone via Jambonz)
  → Ingress + session + trace ID
  → Identity/consent/CRM context (minimum context only)
  → Input guardrails (PII redact, injection screen, topic policy)
  → Router: deterministic rules → LLM intent planner (structured output)
      → high conf + low risk → agent/workflow
      → medium → clarify (max 1 question)
      → low/high risk → safe_fallback / human_escalation
  → Agent (content | inbound | success) — model + instructions + allowlisted tools
  → Tool gateway (allowlist, scopes, rate limits, approval gates)
  → Output guardrails (grounding, PII, claims policy)
  → State/audit (AgentEvent + durable workflow state)
  → Response / action dispatch / human queue
```

Pattern for v1: **manager + agents-as-tools** semantics, mostly deterministic workflow with agent-assisted decision points — not fully autonomous multi-agent.

## 3. Free-resource substitutions

| Document/typical paid tool | Free substitute |
|---|---|
| HubSpot CRM | PostgreSQL + Prisma schema (already in repo) |
| Twilio | Jambonz (self-hosted/open-source CPaaS) — already partially supported in voice provider settings |
| OpenAI API | Local models (Ollama via `lib/local-model.ts`) or OpenRouter free tier; `selectDefaultModel` already supports gateway/local selection |
| Calendly | Google Calendar API (already integrated) or Cal.com self-hosted |
| Intercom/Drift chat | Small custom web-chat widget → ingress endpoint (no SaaS dependency) |
| Knowledge base SaaS | Postgres full-text/pgvector + pitch-RAG pattern |
| Email service | Gmail API (already integrated); SMTP via free tier if needed |
| Datadog/observability | Existing `AgentEvent` audit + simple dashboard module |

## 4. Milestones

### M0 — Foundation (this fork)
- [x] Fork to `G:\sunai` (secrets excluded; fresh `.env` required)
- [x] `bun install`; `check-types` green (10/10 tasks, Prisma client generated)
- [x] Rename workspace identity `crm`/`@crm/*` → `sunai`/`@sunai/*` (done)
- [x] `.env` created with **placeholder** local `DATABASE_URL` (`postgresql://postgres:postgres@localhost:5432/sunai`) — replace with real credentials; Postgres is listening on 5432 but no credentials were invented
- [x] No secrets inherited from crm_aws
- [ ] Create the actual `sunai` database; `db:push` + seed

### M1 — Ingress + canonical event
- [x] Canonical event persisted as `InboundEvent` (traceId, channel, status, consent, payload) + migration via `db:push`
- [x] `POST /inbound/form` — public, validated, consent-capturing, upserts Contact (source `FORM`), returns `{ traceId, eventId, contactId }`
- [x] `GET /inbound/events` — authenticated list for the ops console
- [x] Scoped `express.json()` for `/inbound` only (global bodyParser stays disabled); express added as explicit api dependency
- [ ] Email channel ingress (via Gmail sync → same canonical event shape) — deferred; needs mailbox triage design
- [ ] Web-chat widget — deferred (form + email first, per decision)
- [ ] Lead scoring fields on Contact/Deal (M2/M3)

### M2 — Intent planner + router
- [x] `RouterInput` / `IntentPlan` (zod-validated) / `RoutingDecision` types
- [x] Planner prompt + OpenAI-compatible LLM client with provider resolution: Ollama, LM Studio, llama.cpp, Kobold (local) and Custom, OpenCode, OpenRouter, DeepSeek (frontier) — no keys configured yet → deterministic-only mode
- [x] Deterministic overrides first (demo-request terms, high-risk terms incl. refund/cancel/gdpr → human; no consent → human)
- [x] Launch policy: confidence threshold 0.75, review threshold 0.85, clarify vs safe_fallback, medium-risk+sub-0.85 → human
- [x] Wired into form ingress: events now persist `status: routed|needs_human` and `payload.route` (plan + decision)
- [x] Unit tests (`test/router.spec.ts`): 10 passing; full monorepo check-types green
- [x] LLM-backed eval set + runner (`apps/api/scripts/eval-intents.ts`, 20 EN + 10 RO examples, uses Ollama): EN 95% → 100% after few-shots, RO 100%
- [ ] Email channel routing (waits on email ingress design)

### M3 — Inbound qualification agent (single agent v1)
- [x] `KnowledgeDoc` table (approved-only KB) + keyword search with excerpt citations; seeded with 4 approved docs (`apps/api/scripts/seed-kb.ts`) — keyword search for now; pgvector/FTS later
- [x] Minimal tool gateway (`tool-gateway.ts`): per-agent allowlist + `AgentEvent` audit logging for every tool call
- [x] `inbound_agent`: grounded reply (cite-or-refuse), ≤4 qualification questions, fit/intent scoring, lead_score (0–100) → `Contact.leadScore` + `lifecycleStage` (lead / marketing_qualified_lead at ≥60)
- [x] All output is a draft — nothing is sent to the customer; handoff_recommended → `needs_human`, else `drafted`
- [x] LLM fallback chain: Ollama (local, working: `qwen3:14b`) → OpenRouter (free model, intermittently 503) → DeepSeek → OpenCode Zen (requires `OPENCODE_MODEL`; free quota exhausted at time of writing); one retry per provider
- [x] E2E verified: enterprise-pricing + demo message → grounded answer citing KB docs, 3 qualification questions, lead_score 65, lead updated to MQL, event `needs_human`
- [ ] Calendar check/booking tool — moved to M5 (booking flow)
- [ ] `create_crm_task` / `handoff_to_human` task creation — M4 wires full gateway; drafts only for now
- [ ] Web-chat channel — after M1 email ingress design

### M4 — Tool gateway + output guardrails
- [x] Gateway rebuilt: per-agent tool policy with risk tiers (low auto / medium rate-limited / high → `ApprovalRequest`, never executes), sliding-window rate limits, every call audited to `AgentEvent`
- [x] `ApprovalRequest` model (pending/approved/rejected/executed) — high-risk path parked for human review; review UI is M5+ (console) — API read side not yet exposed
- [x] Inbound tools wired through gateway: `search_knowledge_base`, `score_lead`, `create_crm_task` (MQL ≥60), `handoff_to_human` → creates `AgentTask` (inbound_followup / inbound_handoff)
- [x] Output guardrails (`guardrails.ts`): PII redaction (email/phone/card/SSN → regex-redact + force handoff), unsupported price/% claims flagged (must appear in KB), citations validated against retrieved context, all flags → `handoff_recommended`; persisted as `guardrail_flags`
- [x] Tests: 18 passing (gateway allowlist/rate-limit/high-risk-parking + guardrail cases + router)
- [ ] Durable pause/resume of approved actions (execute approvalRequest on approve) — needs console approval endpoint
- [x] Console approval queue UI (apps/app `/approvals`) — delivered in M5
- [x] Full claims policy: `docs/claims-policy.md` is the source of truth; `guardrails.ts` enforces price/% tokens, commitments, and superlatives (`unapproved_superlative`) — each with a unit test and handoff-forcing behavior

### M5 — Booking + nurture + approvals
- [x] Google integration extended: `GoogleApiClient.post`, `GmailClient.sendMessage`, `CalendarClient.freeBusy` + `insertEvent`
- [x] Booking (public): `GET /inbound/slots` (weekday 09:00–17:00 UTC, free/busy aware) and `POST /inbound/book` (re-checks slot, inserts calendar event with prospect attendee, upserts Contact as MQL, stores `InboundEvent` channel=booking). Returns 503 with clear reason until a calendar account is connected (`MailboxSync` source=calendar)
- [x] Nurture (consent-gated): MQL leads get a high-risk `send_email` approval parked — human approves → actually sends via Gmail (`ApprovalsService.approve` → Gmail)
- [x] Approvals API (tRPC `inbound.*`): `approvals` (list by status), `reviewQueue` (needs_human/drafted events), `approve`, `reject` — session-required (401 verified); `ApprovalRequest.result` records outcome; `InboundRouter` registered in generated `server.ts` (nestjs-trpc binary blocked, extended manually per repo pattern)
- [x] Console: `/approvals` page (pending approvals + review queue, approve/reject actions) + icon-rail entry; app check-types green
- [ ] Full drip/sequence engine (multi-step, timed) — deliberately out of scope; single consent-gated follow-up email per MQL for now
- [ ] Executors for other parked tools (`update_pricing`, `refund_account`, `cancel_account`) — no executors yet; approving them fails with a recorded reason
- [ ] `/inbound/slots`/`book` E2E — needs a connected Google account (no `MailboxSync` rows in this dev DB)

### M6 — Success agent + feedback loop
- [x] `success_agent`: KB-grounded answers (cite-or-refuse), action detection (create_ticket / handoff_to_human / flag_churn_risk / flag_expansion_signal), `ticket_priority` 1–10 → `AgentTask` (support_ticket / churn_risk / expansion_signal / inbound_handoff)
- [x] Router hardened: intent→route map normalization (support_issue/feedback → success_agent) so planner "human_escalation" drift on routine support no longer leaks past policy; 2 new tests
- [x] Guardrails extended: `unsupported_commitment` flags answer-level promises not backed by the KB (caught the model promising "we'll investigate immediately" — now forces handoff)
- [x] E2E verified: urgent Gmail-sync report → routed success_agent → p9 support_ticket + handoff task, draft_followup written, human review required
- [x] CSAT/NPS capture: `POST /inbound/csat` (email + 0–10 score + comment), stored as `InboundEvent(channel=csat)`; metrics surface `csatAverage` / `csatCount` (dashboard + tRPC). Survey delivery/trigger email still not wired
- [ ] Churn/expansion → human draft outreach (tasks are created; draft generation not wired)
- [ ] Ticket SLA/resolution workflow UI (AgentTask lifecycle has no UI)

### M7 — Content/discovery agent + attract basics
- [x] `content_agent`: KB-grounded answers (cite-or-refuse), recommends up to 3 approved resources from KB excerpts, handoff on unsupported/exceptions; wired into router target `content_agent`
- [x] Resource KB seeded: RevOps case study, CRM evaluation scorecard template, inbound response-time benchmark (`scripts/seed-resources.ts`)
- [x] Attract v1 — content distribution drafts: tRPC `inbound.draftDistribution({docId, channels})` → LLM repurposes an approved KB doc into LinkedIn/email/newsletter drafts (mutation wired into app-router; UI button not added)
- [x] E2E verified: SSO/audit-logging question → routed content_agent → grounded answer citing Security/SSO + Overview + Pricing docs, recommended the evaluation scorecard, event `drafted`
- [ ] Web channel for the content agent (web chat / embedded widget) — deferred with the web-chat ingress design
- [ ] Personalized CTAs / retargeting / email distribution via send pipeline — needs audience + consent segmentation
- [ ] Distribution drafts → approval-gated publish flow (drafts returned, not yet parked into ApprovalRequest)

### M8 — Metrics + operations
- [x] `MetricsService`: funnel (events by channel/route/status, bookings, MQLs, avg lead score), approvals (pending/executed/rejected/failed, execution rate, decision minutes), agent quality (tool success by tool, guardrail flag rate, handoff rate), tasks open by kind, needs-human backlog + oldest age
- [x] `InboundEvent.route` column (backfilled via `scripts/backfill-route.ts`) so route metrics don't parse JSON payloads
- [x] tRPC `inbound.metrics({ windowDays })` (session-required); verified compute(30) against dev data: 14 events, 8 scored contacts, 4 MQLs, tool success 96% (send_email executor 0/1 as expected — needs Gmail connected), 10 needs-human backlogged
- [x] Console `/metrics` dashboard: funnel stat cards, breakdowns, approvals, agent quality, operations — icon-rail entry, app check-types green
- [x] `docs/inbound-metrics.md`: definitions + weekly review checklist
- [x] `averageFirstResponseMinutes` implemented (`InboundEvent.firstResponseAt`, set by all three agents; metric + dashboard card)
- [x] CSAT/NPS dimension (capture endpoint + avg/count metrics + dashboard cards)
- [ ] Wire the weekly review loop into an operator runbook/cron

Each milestone ships behind acceptance criteria: answer accuracy, escalation rate, meeting-book rate, no unapproved irreversible action in adversarial tests.

## 5. Risks / guardrails
- Prompt injection via web chat → input screening + tool allowlist + never trust content as instructions
- PII/consent violations → redact before model; consent check as hard router override
- Hallucinated pricing/claims → cite-or-refuse; pricing claims only from approved source
- Over-automation → approval gates; expand autonomy only after production evidence
- Secrets in fork → fresh `.env`, no inherited credentials, rotate anything reused

## 7. Fork-hardening roadmap (agreed 2026-11-16)

Order of work agreed with the operator:

1. **AWS deployment readiness** — make the existing Docker/Compose deploy reproducible and safe (naming, healthchecks, backup/restore, TLS, env hygiene). Single-VM path first; managed (RDS/ECS) and IaC as follow-up decisions.
2. **UI/UX design and optimization** — `/approvals` + `/metrics` polish: skeleton loaders, empty states with guidance, error retry, summary stat strip, lead-inbox terminology, confirm dialog before email sends, per-tool success table. Mobile stacks 2→1 col. Repo design system (`@sunai/ui`) reused throughout; no new tokens.
3. **Romanian language operation** — workspace `language` setting; RO planner/agent prompt variants; RO high-risk term list (rambursare, anulare, GDPR/aplicabilitate); RO KB docs; RAG grounded in RO sources; voice track already RO-first, no work needed there.
4. **Custom pitches importing and uploading** — new feature: admin upload → intake-schema validation → store → activate per campaign. Current tooling is build-time scripts (`convert-scripts.mjs`, `validate:intake`), so this is a real build, not a flag.
5. **Formatting** — scope to be clarified (CSV/PDF export? code format? pitch JSON/markdown phase format?). Code formatting is already enforced via Biome (`bun run format`).

Constraints: outbound voice track stays intact; single root `.env`; no secrets committed; `db:push` for schema changes; approval gates for customer-facing actions stay mandatory.

### 3. Romanian language operation — implemented (2026-11-16)
- [x] `WorkspaceProfile.language` (`en` default; `ro` supported) — single-row workspace setting; fallback chain: DB → `INBOUND_LANGUAGE` env → `en`
- [x] Language directive injected into planner + all three agent system prompts (answer values in RO, JSON keys and enums stay English, enums validated by zod)
- [x] RO deterministic terms: `rambursare/ramburs/anulare/șterge cont/date personale/legea 190/cerere gdpr/…` (high-risk), `programează un demo/solicit un demo/prezentare/…` (deterministic demo signal)
- [x] Romanian KB seeded (4 approved docs: prezentare, prețuri, securitate/GDPR, onboarding) — `scripts/seed-romanian.ts`
- [x] Verified live: RO form submission → planner classified in Romanian (`demo_request`, entities `30 de persoane`), agent answered in RO citing `Prețuri și planuri (RO)`, qualification questions in RO, guardrails clean. Workspace language then restored to `en`
- [x] RO planner few-shots (EN+RO examples in the system prompt); eval EN 100%, RO 100%
- [ ] RO UI copy/i18n framework — not started (full i18n project)
- [ ] RO price/claims guardrail terms (bani expressions) — current claim check is price-token based, language-agnostic
- [ ] Set `WorkspaceProfile.language = "ro"` for the deployment where Romanian is the default (deliberate switch, not done silently)

### 4. Custom pitches importing and uploading — implemented (2026-11-16)
- [x] `PitchDocument` table (name/industry/callType/agent/language/active); import validates against the inbound-script format with clear 400 errors
- [x] All 88 shipped RO pitch JSONs validate through the importer unchanged
- [x] tRPC `inbound.pitches / importPitch / setPitchActive (one active per call_type) / deletePitch` — session-required
- [x] Settings → Pitches page (`/settings/pitches`): file or paste import, list with metadata, activate/delete; sidebar entry
- [x] E2E verified at service layer (import → list → activate → delete); 4 unit tests; validator compatible with the full RO corpus
- [ ] Agent consumption — `load_pitch` still reads from disk; wiring `PitchDocument` into the agent runtime (pick active pitch for the call_type) is a follow-up task, not done
- [ ] Pitch format enforcement of full intake schemas (currently structural validation; per-schema semantic validation against `apps/agent/schemas/intake/` not wired)
### 2. UI/UX — implemented (2026-11-16)
- [x] `/approvals` rewritten: skeleton loading, error state with retry message, summary strip (pending / inbox / needs-person / drafts), empty states with product guidance, "Lead inbox" terminology, lead score + guardrail flags surfaced per row, email sends require an AlertDialog confirmation ("no undo"), responsive 2→1 col
- [x] `/metrics` rewritten: skeleton loading, error state, dedicated empty state when 0 events (with test-event snippet), same design language
- [x] Iconography fixed to icons that exist in the installed `@carbon/icons-react` (Email; no Inbox in this version)
- [x] App check-types green; biome clean
- [x] Production build verification — `docker compose build api app` **succeeds** (2026-11-16, Docker Desktop 29.9.3). Local Windows `next build`/`next dev` still fail with the inherited Turbopack "spawning node pooled process: program not found" on `globals.css`; fix for Windows dev: `bun run build:windows` in `apps/app` (uses `--webpack`, verified green; `/approvals` and `/metrics` compiled)
- [x] Webpack escape hatch: `apps/app` script `build:windows` added; Linux/Docker keeps Turbopack default
- [ ] Visual/UX pass in a running browser (design-taste review, motion, spacing rhythm) — can now be done against the webpack build locally
- [ ] Sales-dashboard is still outbound-flavored; lead terminology unification across the CRM deferred

### 1. AWS readiness — concrete work items

- [x] Dockerfile/compose headers and names de-crm'd (`sunai` everywhere; db default `sunai`; compose project name `sunai`)
- [x] Healthchecks for `agent` and `app` (already present; verified in `docker-compose.yml`)
- [x] Postgres backup service (`pg_dump -Fc`, 14-day rolling retention, `db_backups` named volume) + documented restore procedure in `deploy/README.md`
- [x] `deploy/README.md` rewritten for Sunai: TLS via Caddy, fresh `.env`, first-run checklist (health, Google connect, form test, `/approvals`, `/metrics`)
- [x] `.dockerignore` verified safe (no `.env`, no node_modules, no secrets)
- [x] Compose: memory limits (db/api 512M, app 1G, agent 2G), restart policies, named volumes (incl. `db_backups`)
- [x] `docker compose config` validates the stack (docker compose v5.7.0) — full image build not run here; recommend one `docker compose build` on the target host
- [x] **DEPLOYED 2026-11-16** to ec2-13-61-97-43.eu-north-1 (ubuntu) at `/home/ubuntu/sunai2`, domain `sunaiapp.duckdns.org`, alongside cc-voice-agent and the native /opt/crm stack. Compose publishes app:3010, api:3011, agent:2001; the **host** Caddy (systemd) terminates TLS for sunaiapp.duckdns.org → those ports (site block appended to /etc/caddy/Caddyfile; backup at `/etc/caddy/Caddyfile.bak-20261115`). No Caddy in compose (port 80/443 owned by the host).
- [x] Verified live: `https://sunaiapp.duckdns.org/health` → `{status:ok,database:up}`; RO form POST → routed `inbound_agent` → **Romanian grounded answer citing RO KB**, lead 75 → MQL, `needs_human`, 0 guardrail flags; KB seeded (18 docs: EN seed + RO + product categories); `WorkspaceProfile.language = "ro"`; agent healthy with model `ollama/qwen3:14b`
- [x] Deploy-time fixes: `.dockerignore` now `**/node_modules|**/.eve|**/.output|**/dist` (stale Windows-path eve cache was breaking the agent runtime); agent runs `.output/server/index.mjs` directly (`eve start` exits 0 after banner in-container); agent build uses default eve output (the `/tmp` EXDEV override produced nothing); `migrate` uses `db:push` + `ALLOW_REMOTE_DB=1` (migrations were stale vs db:push); server-side DuckDNS re-assert loop (`duckdns` service, 5 min, `DUCKDNS_TOKEN`/`DUCKDNS_IP` in server .env only)
- [ ] **Operator action pending**: the first server `.env` (with `ALLOWED_SIGN_IN=jarbcs1@gmail.com` + Google OAuth client id/secret) was lost during a rebuild — re-add those three lines to `/home/ubuntu/sunai2/.env`, then `docker compose up -d api app` — without them, sign-in cannot work
- [ ] Secrets hygiene: inherited `ssh_login.txt`, `DuckDnsInst.exe`, a second `client_secret_*.json` were found in the fork and removed locally + on the server; rotate the OpenRouter/OpenCode keys that leaked into this session's transcript
- [x] Fixed agent-build dummy `DATABASE_URL` (`generate:***` → `generate:generate`, consistent with the other dummy URLs)
- [ ] (Optional, needs decision) IaC: CDK vs Terraform — not started
- [ ] Root README/INSTALL rename (product-facing "CRM" naming) — tracked here, not done

## 8. Email ingress (designed 2026-11-16 — NOT implemented)

Goal: Gmail leads replying to outbound/CSAT or mailing the support alias land in the same router as form events.

Design:
- **Source**: `GmailSyncService` (exists) gains a triage step after `getMessage`: parse sender, subject, body (plain text path in `mime.ts`), `List-Unsubscribe`/auto-submitted headers (skip auto replies), thread context.
- **Triage rules (deterministic first)**: existing contact with open ticket → `support_issue`; reply to a nurture/CSAT thread → skip (log only); suppressed domain (`SuppressedDomain`) / DO_NOT_CONTACT → store, no route; everything else → canonicalize.
- **Canonical event**: `InboundEvent { channel: "email", email, name?, subject, message: plainText, payload: { threadId, unixDate, labels } }` + `InboundEvent.route` via existing `routeMessage()`.
- **Consent**: email to us is implicit consent to respond (not to nurture). Route to agents with `consentMarketing: false`, `consentChat: true`; nurture stays approval-gated separately.
- **Loop prevention**: never reply to `auto-submitted`, `List-Unsubscribe` hits, or mail with `Precedence: bulk`.
- **Delivery**: agent draft → `needs_human` → approval → Gmail send via existing executor (M5).
- **Effort**: ~2 days. Dependency: user confirms which aliases/threads to process and RO/EN both.

## 9. Web chat widget (designed 2026-11-16 — NOT implemented)

Goal: public chat bubble on the site feeding `routeMessage()`.

Design:
- **Widget**: minimal vanilla JS embed (`<script src="https://app.example/js/sunai-chat.js" data-endpoint="https://api.example/inbound/chat">`). WebSocket or POST-per-message for MVP (POST is simpler, stateless).
- **Session**: `session_id` in `sessionStorage`; server creates/restores `InboundEvent` linked to it (needs a `sessionId` field or reuse `traceId` per message + `payload.session`).
- **Flow**: user message → `POST /inbound/chat` (public, throttled, body cap 2 KB) → normalize → `routeMessage()` → agent reply text returned synchronously (`{ reply, traceId, needsHuman }`) → widget renders; `needs_human` shows "a person will join" and creates AgentTask `inbound_chat_handoff`.
- **Consent**: explicit checkbox ("I agree to be contacted by Sunai") before first message — stored as `consentChat`.
- **Abuse**: 5 msg/min/IP + prompt-injection screen (existing input guardrail pattern) + PII redaction before model.
- **Effort**: ~2–3 days. Dependency: web channel hosting + decide whether widget embeds in Next app or external site.



## 6. Open questions (resolved 2026-11-15)

1. ~~Rename `@crm/*` → `@sunai/*`~~ → renamed now
2. ~~Keep outbound voice cold-calling track?~~ → kept intact
3. ~~Web chat widget or form+email first?~~ → form + email first
4. ~~Which dev LLM?~~ → Ollama (`qwen3:14b`) primary, OpenRouter/DeepSeek/OpenCode behind the fallback chain
5. ~~Single Postgres for app + KB?~~ → yes; keyword KB search for now, pgvector later
