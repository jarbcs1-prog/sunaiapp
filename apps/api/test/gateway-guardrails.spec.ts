import { describe, expect, test } from "bun:test";
import type { Db } from "@sunai/db";
import { checkOutput } from "../src/inbound/guardrails";
import { AgentReplySchema } from "../src/inbound/inbound-agent.service";
import { ToolGateway } from "../src/inbound/tool-gateway";

const context = { sessionId: "s1", traceId: "t1", contactId: null };

function mockDb() {
	const events: unknown[] = [];
	const approvals: Array<Record<string, unknown>> = [];
	const db = {
		agentEvent: {
			create: async ({ data }: { data: unknown }) => {
				events.push(data);
				return data;
			},
		},
		approvalRequest: {
			create: async ({ data }: { data: Record<string, unknown> }) => {
				const row = { id: `appr_${approvals.length + 1}`, ...data };
				approvals.push(row);
				return row;
			},
		},
	} as unknown as Db;
	return { db, events, approvals };
}

describe("ToolGateway", () => {
	test("rejects tools not allowlisted for the agent", async () => {
		const { db } = mockDb();
		const gateway = new ToolGateway(db);
		await expect(
			gateway.execute(
				"content_agent",
				"send_email",
				context,
				{},
				async () => "x",
			),
		).rejects.toThrow("not allowlisted");
	});

	test("executes low-risk tools and logs the call", async () => {
		const { db, events } = mockDb();
		const gateway = new ToolGateway(db);
		const result = await gateway.execute(
			"inbound_agent",
			"search_knowledge_base",
			context,
			{ query: "pricing" },
			async () => ["hit"],
		);
		expect(result).toEqual(["hit"]);
		expect(events).toHaveLength(1);
	});

	test("high-risk tools park for human approval and never run", async () => {
		const { db, approvals } = mockDb();
		const gateway = new ToolGateway(db);
		let ran = false;
		const result = await gateway.execute(
			"inbound_agent",
			"send_email",
			context,
			{ to: "prospect@example.com" },
			async () => {
				ran = true;
				return "sent";
			},
		);
		expect(ran).toBe(false);
		expect(approvals).toHaveLength(1);
		expect(result).toMatchObject({ status: "pending_approval" });
	});

	test("medium-risk tools are rate limited", async () => {
		const { db } = mockDb();
		const gateway = new ToolGateway(db);
		for (let i = 0; i < 10; i += 1) {
			await gateway.execute(
				"inbound_agent",
				"send_email_draft",
				context,
				{},
				async () => i,
			);
		}
		await expect(
			gateway.execute(
				"inbound_agent",
				"send_email_draft",
				context,
				{},
				async () => "x",
			),
		).rejects.toThrow("rate limited");
	});
});

describe("checkOutput", () => {
	const sources = [
		{
			title: "Pricing and Plans",
			excerpt: "Growth up to 15 seats. Enterprise pricing is custom.",
		},
	];

	function reply(overrides: Record<string, unknown> = {}) {
		return AgentReplySchema.parse({
			answer: "Enterprise pricing is custom and requires a sales conversation.",
			citations: ["Pricing and Plans"],
			qualification_questions: [],
			fit: "medium",
			intent: "high",
			lead_score: 65,
			next_step: "book demo",
			handoff_recommended: false,
			...overrides,
		});
	}

	test("passes clean grounded replies", () => {
		const result = checkOutput(reply(), sources);
		expect(result.ok).toBe(true);
		expect(result.flags).toHaveLength(0);
	});

	test("redacts PII and forces handoff", () => {
		const result = checkOutput(
			reply({ answer: "Reach us at sales@example.com or +1 555 123 4567." }),
			sources,
		);
		expect(result.flags.some((f) => f.startsWith("pii_"))).toBe(true);
		expect(result.reply.handoff_recommended).toBe(true);
		expect(result.reply.answer).not.toContain("sales@example.com");
	});

	test("flags unsupported price claims", () => {
		const result = checkOutput(
			reply({
				answer: "Enterprise costs $4,999 per month with a 40% discount.",
			}),
			sources,
		);
		expect(result.flags.some((f) => f.startsWith("unsupported_claim"))).toBe(
			true,
		);
		expect(result.reply.handoff_recommended).toBe(true);
	});

	test("flags superlatives not backed by the KB", () => {
		const result = checkOutput(
			reply({ answer: "Sunai is the best CRM for growing teams." }),
			sources,
		);
		expect(
			result.flags.some((f) => f.startsWith("unapproved_superlative")),
		).toBe(true);
		expect(result.reply.handoff_recommended).toBe(true);
	});

	test("flags commitments not backed by the KB", () => {
		const result = checkOutput(
			reply({
				answer: "We'll investigate immediately and get this fixed today.",
			}),
			sources,
		);
		expect(
			result.flags.some((f) => f.startsWith("unsupported_commitment")),
		).toBe(true);
		expect(result.reply.handoff_recommended).toBe(true);
	});

	test("flags citations not present in retrieved context", () => {
		const result = checkOutput(
			reply({ citations: ["Secret Pricing Sheet"] }),
			sources,
		);
		expect(
			result.flags.some((f) => f.startsWith("citation_not_in_context")),
		).toBe(true);
	});
});
