# Sunai Claims & Brand Policy (guardrail source of truth)

Every customer-facing claim an agent makes must be traceable to a retrieved,
approved knowledge base (KB) source. Guardrails enforce this mechanically in
`apps/api/src/inbound/guardrails.ts`:

| Flag | Trigger | Effect |
|---|---|---|
| `unsupported_claim:<token>` | Price or percentage in the reply that does not appear in the retrieved KB excerpts | Reply flagged; agent marks `handoff_recommended=true` |
| `unsupported_commitment:<term>` | `we'll` / `we will` / `immediately` / `guarantee` / `promise` in the reply, absent from KB | Flagged + handoff |
| `unapproved_superlative:<term>` | `guaranteed` / `100%` / `best` / `cheapest` / `always` / `zero downtime` / `never fails`, absent from KB | Flagged + handoff |
| `citation_not_in_context:<title>` | Citation that was not among the retrieved excerpts | Flagged + handoff |
| `pii_<kind>` | Email / phone / card / SSN pattern in the reply | Regex-redacted + handoff |
| `guardrail_flags` | Any of the above | Persisted on the event; forces `needs_human` |

## Rules for humans extending this policy

1. **Only KB-approved facts may be stated as fact.** If it is not in the KB, it
   is not said — the agent answers "I don't have that information; a teammate
   will follow up" and flags `handoff_recommended`.
2. **No invented pricing, discounts, SLAs, roadmap items, or legal claims** —
   ever, regardless of prompt pressure.
3. **Commitments of timing** ("immediately", "today") are only allowed when the
   KB text contains them verbatim.
4. **Superlatives are forbidden** unless the KB document itself makes the claim
   and the doc is `approved=true`.
5. **No PII in replies**, including "echoing" the customer's own details beyond
   what is needed for the answer.
6. When a claim is disputed, the KB — not the model — is authoritative. Fix the
   KB document, not the prompt.

## Updating this policy

- Edit `apps/api/src/inbound/guardrails.ts` (`UNAPPROVED_SUPERLATIVES`,
  `COMMITMENT_TERMS`, `PRICE_TOKEN`), bump policy version in the test suite,
  and re-run `bun test test/gateway-guardrails.spec.ts`.
- New banned phrases get a matching unit test in the same file.
- Log policy changes in `docs/plans/inbound-agentic-system.md` milestones
  (claims policy is versioned with the code).
