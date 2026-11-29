import { db } from "@sunai/db";

const DOCS = [
	{
		title: "Features: CRM core",
		sourceUri: "https://sunai.example.com/docs/features-crm",
		tags: ["features", "crm", "core"],
		content:
			"Sunai's CRM core: contacts and companies with enrichment and verification status, deals pipeline with stages, unified activities timeline (emails, meetings, calls), Gmail and Google Calendar sync, multi-tenant workspaces with SSO/SAML, role-based access. AI agents work the CRM as their workspace — they research, qualify, draft and book, with humans approving anything customer-facing.",
	},
	{
		title: "Features: AI agents and orchestration",
		sourceUri: "https://sunai.example.com/docs/features-agents",
		tags: ["features", "agents", "orchestration"],
		content:
			"Sunai runs narrowly scoped agents, not one autonomous marketing AI: a content/discovery agent (answers from approved KB, cites sources), an inbound qualification agent (questions, fit/intent scoring, booking), and a customer-success agent (onboarding, tickets, churn signals). Orchestration decides which agent runs and what it may touch. Every answer is grounded; every action is allowlisted; risky sends require human approval.",
	},
	{
		title: "Features: Inbound qualification pipeline",
		sourceUri: "https://sunai.example.com/docs/features-inbound",
		tags: ["features", "inbound", "pipeline"],
		content:
			"Inbound pipeline: form or (planned) email ingress -> normalization and trace ID -> identity/consent/CRM context -> input guardrails -> rules-first router (deterministic overrides, then LLM intent planner with 0.75 confidence threshold) -> specialist agent -> tool gateway (risk tiers + approvals) -> output guardrails -> CRM updates and tasks. High-risk actions (sends, pricing changes) are parked for human approval.",
	},
	{
		title: "FAQ: Do agents send anything without human approval?",
		sourceUri: "https://sunai.example.com/docs/faq-approval",
		tags: ["faq", "guardrails", "approval"],
		content:
			"No. Customer-facing actions are gated by risk tier. Low-risk reversible actions (KB search, CRM field updates, task creation) run automatically. Medium-risk runs rate-limited. High-risk actions — custom outbound email, pricing exceptions, refunds, cancellations, account changes — are parked as ApprovalRequests and only execute after a human approves in the console. Rejected actions never fire.",
	},
	{
		title: "FAQ: How does the agent avoid making things up?",
		sourceUri: "https://sunai.example.com/docs/faq-grounded",
		tags: ["faq", "grounding", "knowledge-base"],
		content:
			"Answers must be grounded in the approved KB. The agent retrieves approved excerpts at query time; unsupported price/percentage claims, commitments and superlatives are mechanically flagged by guardrails and force human handoff. If the KB lacks a needed detail, the answer is 'not in KB' plus a human follow-up — never an invented feature or SLA.",
	},
	{
		title: "FAQ: What does Sunai cost?",
		sourceUri: "https://sunai.example.com/docs/faq-pricing",
		tags: ["faq", "pricing"],
		content:
			"Three tiers: Starter (3 seats), Growth (15 seats), Enterprise (unlimited seats, SSO/SAML, audit export, dedicated onboarding, SLA support). Enterprise pricing is custom and requires a sales conversation. Self-hosted PostgreSQL is included in all tiers. See the Pricing and Plans doc for details.",
	},
	{
		title: "Security: Authentication and access",
		sourceUri: "https://sunai.example.com/docs/security-auth",
		tags: ["security", "sso", "access"],
		content:
			"Sign-in is Google (or SSO/SAML on Enterprise). Authorization is an environment allow-list — one variable defines who may enter; the whole authorization model is that list. Workspaces enforce role-based membership. Every agent action and tool call is written to an audit log (AgentEvent). Agents use scoped credentials and an allowlisted tool set; no master keys.",
	},
	{
		title: "Compliance: GDPR and data",
		sourceUri: "https://sunai.example.com/docs/compliance-gdpr",
		tags: ["compliance", "gdpr", "data"],
		content:
			"Sunai deploys into your own PostgreSQL database; we do not read customer data. GDPR-aligned controls: consent capture at ingress, data export and deletion on request, PII redaction in agent replies, audit logs for all agent actions. Data residency is wherever your Postgres lives.",
	},
	{
		title: "Support SLAs: current policy",
		sourceUri: "https://sunai.example.com/docs/support-sla",
		tags: ["support", "sla"],
		content:
			"Sunai does not currently publish standard support SLAs. Enterprise includes dedicated onboarding and SLA-backed support by contract. For anything urgent, contact the team directly — a human will respond. There is no guaranteed response time today.",
	},
	{
		title: "Product positioning: agent-first, not agent-only",
		sourceUri: "https://sunai.example.com/docs/positioning",
		tags: ["features", "positioning", "icp"],
		content:
			"Sunai is the inbound-marketing agentic system for B2B teams: the CRM where narrowly scoped agents work, humans keep judgment for brand-sensitive and consequential actions. Ideal customers: mid-market B2B RevOps/sales teams (25-100 people) evaluating CRM replacement, who want agent leverage without losing control. Attract -> Engage -> Delight. Metrics: answer accuracy, meeting-book rate, escalation rate, guardrail triggers, CSAT.",
	},
];

for (const doc of DOCS) {
	const exists = await db.knowledgeDoc.findFirst({
		where: { title: doc.title },
	});
	if (exists) {
		console.log(`skip (exists): ${doc.title}`);
		continue;
	}
	await db.knowledgeDoc.create({ data: { ...doc, approved: true } });
	console.log(`seeded: ${doc.title}`);
}
process.exit(0);
