# Sunai — ICP (ideal customer profile)

Source: positioning in `Inbound_automated_agent_system.md` + repo docs. The source
document does not define a formal ICP, so this is derived and labeled as such.

## Primary profile (in-market now)
- **Mid-market B2B companies, ~25–100 go-to-market people** (RevOps, sales, success)
- Actively **evaluating or replacing a CRM**; dissatisfied with "database + chatbox" AI CRMs
- Have **inbound demand** (forms, demo requests, pricing page traffic, inbound calls)
- Willing to run **agent-first with human approval gates** — not seeking full autonomy
- Technical enough for **self-hosted or managed** PostgreSQL+Google SSO

## Buyer / user map
- **Buyer**: Head of RevOps / VP Sales / Head of Growth; cares about pipeline,
  sales-accepted leads, meeting-book rate, rep time saved
- **Admin**: Ops/IT (workspace, SSO, Google connections); cares about audit + security
- **Users**: SDRs/AEs/CSMs — agents draft, approve-and-send, book; humans approve

## Fit scoring guidance (used by the inbound agent)
- **High fit**: 25–100 people, dedicated RevOps/sales team, evaluating replacement,
  explicit demo request, budget/timeline signals
- **Medium fit**: smaller teams (<10), or exploratory pricing research without urgency
- **Low fit**: consumer/personal use, non-B2B, asking for refunds/cancel of an
  existing account, no buying authority signals
- **Intent signals**: pricing-page visits, repeated visits, demo request, downloads,
  "we have 25–40 people", competitor mention, timeline mention

## Disqualifiers / escalate to human
- Legal/security/procurement requests (DPA, security review, MSA)
- Refund/cancel/account deletion
- Enterprise pricing exceptions without approval flow

## Messaging tests that work (from the source doc's funnel)
- Lead with approved KB answers; qualify with max 4 questions
- Demo-first CTA for high-intent; resource recommendations for mid-intent
- Never claim 82% deflection as a launch target — aspirational benchmark only
