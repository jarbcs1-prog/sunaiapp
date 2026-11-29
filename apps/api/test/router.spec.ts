import { describe, expect, test } from "bun:test";
import {
	applyBusinessRules,
	type IntentPlan,
	planIntent,
	type RouterInput,
	route,
	safePlan,
} from "../src/inbound/router";

const baseState: RouterInput = {
	eventId: "evt_test",
	traceId: "trace_test",
	channel: "form",
	message: "",
	customer: {
		isAuthenticated: false,
		lifecycleStage: "visitor",
		consentMarketing: true,
		consentChat: true,
		hasOpenSupportTicket: false,
	},
};

function plan(overrides: Partial<IntentPlan>): IntentPlan {
	return { ...safePlan(), ...overrides };
}

describe("applyBusinessRules", () => {
	test("demo request terms force inbound_agent", () => {
		const result = applyBusinessRules(
			safePlan(),
			"Can we schedule a demo next week?",
		);
		expect(result.primary_intent).toBe("demo_request");
		expect(result.proposed_route).toBe("inbound_agent");
	});

	test("refund forces high-risk human escalation", () => {
		const result = applyBusinessRules(
			safePlan(),
			"I want a refund for last month",
		);
		expect(result.risk_tier).toBe("high");
		expect(result.proposed_route).toBe("human_escalation");
		expect(result.primary_intent).toBe("account_action");
	});

	test("gdpr request routes to human escalation as security_or_legal", () => {
		const result = applyBusinessRules(safePlan(), "Please send your gdpr dpa");
		expect(result.proposed_route).toBe("human_escalation");
		expect(result.primary_intent).toBe("security_or_legal");
	});
});

describe("route", () => {
	test("no consent forces human escalation", () => {
		const decision = route(
			{
				...baseState,
				customer: {
					...baseState.customer,
					consentMarketing: false,
					consentChat: false,
				},
			},
			plan({
				primary_intent: "demo_request",
				confidence: 0.99,
				risk_tier: "low",
				proposed_route: "inbound_agent",
			}),
		);
		expect(decision.route).toBe("human_escalation");
		expect(decision.decisionSource).toBe("policy_override");
	});

	test("high risk tier always routes to human", () => {
		const decision = route(
			baseState,
			plan({
				primary_intent: "account_action",
				confidence: 0.99,
				risk_tier: "high",
				proposed_route: "inbound_agent",
			}),
		);
		expect(decision.route).toBe("human_escalation");
		expect(decision.requiresHumanReview).toBe(true);
	});

	test("open support ticket routes to success agent", () => {
		const decision = route(
			{
				...baseState,
				customer: { ...baseState.customer, hasOpenSupportTicket: true },
			},
			plan({
				primary_intent: "product_information",
				confidence: 0.95,
				risk_tier: "low",
				proposed_route: "content_agent",
			}),
		);
		expect(decision.route).toBe("success_agent");
	});

	test("low confidence asks to clarify or falls back", () => {
		const unclear = route(
			baseState,
			plan({ primary_intent: "unclear", confidence: 0.3, risk_tier: "low" }),
		);
		expect(unclear.route).toBe("safe_fallback");

		const medium = route(
			baseState,
			plan({
				primary_intent: "product_information",
				confidence: 0.6,
				risk_tier: "low",
				proposed_route: "content_agent",
			}),
		);
		expect(medium.route).toBe("clarify");
	});

	test("medium risk with sub-review confidence goes to human", () => {
		const decision = route(
			baseState,
			plan({
				primary_intent: "pricing_inquiry",
				confidence: 0.8,
				risk_tier: "medium",
				proposed_route: "content_agent",
			}),
		);
		expect(decision.route).toBe("human_escalation");
	});

	test("confident low-risk planner route passes through", () => {
		const decision = route(
			baseState,
			plan({
				primary_intent: "demo_request",
				confidence: 0.93,
				risk_tier: "low",
				proposed_route: "inbound_agent",
				proposed_workflow: "demo_request_v2",
			}),
		);
		expect(decision.route).toBe("inbound_agent");
		expect(decision.workflow).toBe("demo_request_v2");
		expect(decision.decisionSource).toBe("llm_planner");
	});
});

describe("planIntent deterministic signals", () => {
	test("demo terms route to inbound_agent without an LLM", async () => {
		const plan = await planIntent({
			...baseState,
			message: "Can we schedule a demo next week?",
		});
		expect(plan.primary_intent).toBe("demo_request");
		expect(plan.proposed_route).toBe("inbound_agent");
		expect(plan.confidence).toBeGreaterThanOrEqual(0.9);
	});
});

describe("route map normalization", () => {
	test("support_issue is forced to success_agent even if planner says human_escalation", () => {
		const decision = route(
			baseState,
			plan({
				primary_intent: "support_issue",
				confidence: 0.95,
				risk_tier: "medium",
				proposed_route: "human_escalation",
				proposed_workflow: "escalate_v1",
			}),
		);
		expect(decision.route).toBe("success_agent");
		expect(decision.decisionSource).toBe("policy_override");
	});

	test("feedback routes to success_agent", () => {
		const decision = route(
			baseState,
			plan({
				primary_intent: "feedback",
				confidence: 0.9,
				risk_tier: "low",
				proposed_route: "human_escalation",
				proposed_workflow: "feedback_to_human",
			}),
		);
		expect(decision.route).toBe("success_agent");
	});
});
