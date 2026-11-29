import { db } from "@sunai/db";

const DOCS = [
	{
		title: "Sunai Platform Overview",
		sourceUri: "https://sunai.example.com/docs/overview",
		tags: ["product", "overview", "features"],
		content:
			"Sunai is an agentic-first CRM for B2B teams. It combines contacts, companies, deals and a unified activity timeline with AI agents that research leads, draft outreach and book follow-ups. Core modules: contacts & companies, deals pipeline, activities timeline, Gmail and Google Calendar sync, agent work queue with human approval gates, audit logging of every agent action. Single-tenant per workspace with Google SSO. Deployed self-hosted with PostgreSQL.",
	},
	{
		title: "Pricing and Plans",
		sourceUri: "https://sunai.example.com/pricing",
		tags: ["pricing", "plans", "enterprise"],
		content:
			"Sunai offers three tiers. Starter: up to 3 seats, core CRM, Gmail sync. Growth: up to 15 seats, deals pipeline, activities, agent queue with approval gates. Enterprise: unlimited seats, SSO/SAML, audit export, dedicated onboarding, SLA support, custom integrations. Enterprise pricing is custom and requires a sales conversation. All plans include PostgreSQL self-hosting option. No per-record fees. Annual billing preferred.",
	},
	{
		title: "Security, SSO and Compliance",
		sourceUri: "https://sunai.example.com/security",
		tags: ["security", "sso", "compliance", "gdpr"],
		content:
			"Sunai supports Google SSO and SAML/OIDC for enterprise. Data is stored in your own PostgreSQL database; we do not read customer data. Every agent action is written to an audit log. Role-based access with workspace scopes. GDPR-compliant data export and deletion on request. All customer-facing agent actions can require human approval. Encryption in transit and at rest is the deployer's responsibility (self-hosted).",
	},
	{
		title: "Onboarding Checklist",
		sourceUri: "https://sunai.example.com/docs/onboarding",
		tags: ["onboarding", "setup", "implementation"],
		content:
			"Typical onboarding takes 1-2 weeks: (1) workspace provisioning and SSO, (2) CRM data import + field mapping, (3) Gmail/Calendar connection, (4) agent model configuration and guardrail review, (5) pilot with a small team, (6) full rollout. Dedicated onboarding engineer included on Enterprise. Data migration from HubSpot, Salesforce or Pipedrive supported via import tooling.",
	},
];

const count = await db.knowledgeDoc.count();
if (count > 0) {
	console.log(`knowledgeDoc already has ${count} rows; skipping seed`);
	process.exit(0);
}
for (const doc of DOCS) {
	await db.knowledgeDoc.create({ data: { ...doc, approved: true } });
}
console.log(`Seeded ${DOCS.length} approved knowledge docs`);
process.exit(0);
