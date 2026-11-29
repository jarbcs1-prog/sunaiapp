import type {
	IntentPlan,
	Route,
	RouterInput,
	RoutingDecision,
} from "./router.types";

export const CONFIDENCE_THRESHOLD = 0.75;
export const REVIEW_THRESHOLD = 0.85;

const ALLOWED_ROUTES = new Set<Route>([
	"content_agent",
	"inbound_agent",
	"success_agent",
	"clarify",
	"safe_fallback",
	"human_escalation",
]);

const INTENT_ROUTE_MAP: Partial<Record<IntentPlan["primary_intent"], Route>> = {
	product_information: "content_agent",
	pricing_inquiry: "content_agent",
	demo_request: "inbound_agent",
	lead_qualification: "inbound_agent",
	support_issue: "success_agent",
	feedback: "success_agent",
};

function decision(
	route: Route,
	workflow: string,
	decisionSource: RoutingDecision["decisionSource"],
	reason: string,
	plan: IntentPlan,
	requiresHumanReview: boolean,
): RoutingDecision {
	return {
		route,
		workflow,
		decisionSource,
		reason,
		confidence: plan.confidence,
		riskTier: plan.risk_tier,
		requiresHumanReview,
		plan,
	};
}

export function route(state: RouterInput, plan: IntentPlan): RoutingDecision {
	if (!state.customer.consentChat && !state.customer.consentMarketing) {
		return decision(
			"human_escalation",
			"human_review_v1",
			"policy_override",
			"Customer has not consented to automated handling.",
			plan,
			true,
		);
	}

	if (plan.risk_tier === "high") {
		return decision(
			"human_escalation",
			"human_review_v1",
			"policy_override",
			"High-risk request requires a human.",
			plan,
			true,
		);
	}

	if (state.customer.hasOpenSupportTicket) {
		return decision(
			"success_agent",
			"support_active_ticket_v1",
			"deterministic_rule",
			"Existing open support ticket takes precedence.",
			plan,
			false,
		);
	}

	if (
		plan.primary_intent === "unclear" ||
		plan.confidence < CONFIDENCE_THRESHOLD
	) {
		return decision(
			plan.confidence >= 0.5 ? "clarify" : "safe_fallback",
			plan.confidence >= 0.5 ? "clarify_v1" : "safe_fallback_v1",
			"deterministic_rule",
			"Confidence below threshold.",
			plan,
			false,
		);
	}

	if (plan.confidence < REVIEW_THRESHOLD && plan.risk_tier === "medium") {
		return decision(
			"human_escalation",
			"human_review_v1",
			"policy_override",
			"Medium-risk request with sub-review confidence.",
			plan,
			true,
		);
	}

	if (!ALLOWED_ROUTES.has(plan.proposed_route)) {
		return decision(
			"safe_fallback",
			"safe_fallback_v1",
			"fallback",
			"Planner proposed an unknown route.",
			plan,
			false,
		);
	}

	const mappedRoute = INTENT_ROUTE_MAP[plan.primary_intent];
	const mappedDiffers =
		mappedRoute !== undefined && mappedRoute !== plan.proposed_route;

	const isDeterministicPlan =
		plan.reasoning_summary.startsWith("Deterministic");
	const isPolicyOverride = plan.reasoning_summary.startsWith(
		"High-risk policy override",
	);

	if (mappedDiffers) {
		return decision(
			mappedRoute as Route,
			plan.proposed_workflow || "inbound_default_v1",
			"policy_override",
			`Intent ${plan.primary_intent} normalized to ${mappedRoute} per route map.`,
			plan,
			false,
		);
	}

	return decision(
		plan.proposed_route,
		plan.proposed_workflow || "inbound_default_v1",
		isPolicyOverride
			? "policy_override"
			: isDeterministicPlan
				? "deterministic_rule"
				: "llm_planner",
		plan.reasoning_summary || "Routed by planner.",
		plan,
		false,
	);
}
