# Inbound Metrics & Weekly Operations Review

Source of truth: `MetricsService.compute(windowDays)` in `apps/api/src/inbound/metrics.service.ts`, exposed as tRPC `inbound.metrics` and rendered at `/metrics` in the app.

## Metric definitions (30-day window unless noted)

| Metric | Definition | Source |
|---|---|---|
| `funnel.eventsTotal` | Inbound events created in window (form/email/booking) | `InboundEvent` |
| `funnel.byRoute` | Events grouped by normalized route (`inbound_agent`, `success_agent`, `content_agent`, `human_escalation`, `safe_fallback`, `booking`) | `InboundEvent.route` |
| `funnel.byStatus` | Events grouped by status (`received`, `routed`, `drafted`, `needs_human`) | `InboundEvent.status` |
| `funnel.meetingsBooked` | Booking-channel events in window | `InboundEvent(channel=booking)` |
| `funnel.leadsMql` | Contacts with `lifecycleStage = marketing_qualified_lead` | `Contact` |
| `funnel.averageLeadScore` | Mean `Contact.leadScore` over scored contacts | `Contact` |
| `approvals.pending` | ApprovalRequests awaiting decision (all-time) | `ApprovalRequest` |
| `approvals.executionRate` | `executed / (executed + rejected + failed)` decided in window | `ApprovalRequest` |
| `approvals.averageDecisionMinutes` | `avg(decidedAt - createdAt)` for decided approvals | `ApprovalRequest` |
| `agentQuality.toolSuccessRate` | `success=true / tool_call AgentEvents` in window | `AgentEvent(type=tool_call)` |
| `agentQuality.guardrailFlagRate` | Share of drafted/needs_human events whose agent block has non-empty `guardrail_flags` | `InboundEvent.payload` (scanned, cap 1000) |
| `agentQuality.handoffRate` | `human_escalation events / eventsTotal` in window | `InboundEvent.route` |
| `tasks.openByKind` | Open `AgentTask` counts by kind (`support_ticket`, `churn_risk`, `expansion_signal`, `inbound_handoff`, `inbound_followup`) | `AgentTask` |
| `operations.needsHumanBacklog` | All-time events in `needs_human` | `InboundEvent` |
| `operations.oldestNeedsHumanHours` | Age of oldest `needs_human` event | `InboundEvent` |

## Weekly review checklist

1. `needsHumanBacklog` — triage oldest first; clear or reassign.
2. `approvals.pending` — approve/reject every pending item; execution failures are bugs, investigate the executor.
3. `agentQuality.guardrailFlagRate` — raise threshold or tighten prompts if > 10%.
4. `toolSuccessByTool` — any tool below 90% success gets an incident note.
5. `handoffRate` — if consistently > 30% with low risk flags, the intent map or prompts are too conservative; tune.
6. `leadsMql` vs `meetingsBooked` — if events are high but bookings low, check the CTA and booking flow.
7. Review misrouted events (route = safe_fallback with confidence > 0.6) — feed into router eval examples, then update thresholds.
8. Re-check after any prompt/tool/KB change; guardrails are versioned with the code, not separately.

## Known gaps

- `averageFirstResponseMinutes` is null — no first-response timestamp captured yet.
- `guardrailFlagRate` scans payloads in JS (fine at current volume).
- No CSAT/NPS dimension until the success-agent survey path ships.
