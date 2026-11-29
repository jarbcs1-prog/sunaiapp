import { db } from "@sunai/db";

const RESOURCES = [
	{
		title: "Case Study: 40-Person RevOps Team Migration",
		sourceUri: "https://sunai.example.com/resources/revops-case-study",
		tags: ["resource", "case-study", "revops"],
		content:
			"Case study: a 40-person RevOps team migrated from a spreadsheet CRM to Sunai in 3 weeks. Results: 60% faster lead response, discovery calls booked 2x more often, and full pipeline visibility for the leadership team. Covers data import, field mapping, and agent-assisted follow-up workflow setup.",
	},
	{
		title: "Template: CRM Evaluation Scorecard",
		sourceUri: "https://sunai.example.com/resources/evaluation-scorecard",
		tags: ["resource", "template", "evaluation"],
		content:
			"A free scorecard template for evaluating CRM platforms: 25 weighted criteria across data model, AI/agent capabilities, security & SSO, migration effort, and total cost of ownership. Includes example weightings for a 25-40 person RevOps team and questions to ask vendors about audit logging and approval gates.",
	},
	{
		title: "Benchmark: Inbound Lead Response Times",
		sourceUri: "https://sunai.example.com/resources/response-time-benchmark",
		tags: ["resource", "benchmark", "inbound"],
		content:
			"Benchmark report: companies contacting inbound leads within 5 minutes see 3-5x higher qualification rates than those responding after 30 minutes. Covers routing rules, first-responder automation, and after-hours callback strategies for mid-market B2B teams.",
	},
];

for (const resource of RESOURCES) {
	const exists = await db.knowledgeDoc.findFirst({
		where: { title: resource.title },
	});
	if (exists) {
		console.log(`skip (exists): ${resource.title}`);
		continue;
	}
	await db.knowledgeDoc.create({ data: { ...resource, approved: true } });
	console.log(`seeded: ${resource.title}`);
}
process.exit(0);
