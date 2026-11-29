import { z } from "zod";

export const IntentSchema = z.enum([
	"product_information",
	"pricing_inquiry",
	"demo_request",
	"lead_qualification",
	"support_issue",
	"account_action",
	"security_or_legal",
	"feedback",
	"unclear",
]);
export type Intent = z.infer<typeof IntentSchema>;

export const RouteSchema = z.enum([
	"content_agent",
	"inbound_agent",
	"success_agent",
	"clarify",
	"safe_fallback",
	"human_escalation",
]);
export type Route = z.infer<typeof RouteSchema>;

export const RiskTierSchema = z.enum(["low", "medium", "high"]);
export type RiskTier = z.infer<typeof RiskTierSchema>;

export const IntentPlanSchema = z.object({
	primary_intent: IntentSchema,
	secondary_intent: IntentSchema.optional(),
	confidence: z.number().min(0).max(1),
	ambiguity: z.boolean(),
	urgency: z.enum(["low", "medium", "high"]).default("low"),
	risk_tier: RiskTierSchema,
	missing_information: z.array(z.string()).default([]),
	entities: z.record(z.string(), z.string()).default({}),
	proposed_route: RouteSchema,
	proposed_workflow: z.string().default("inbound_default_v1"),
	reasoning_summary: z.string().max(500).default(""),
	required_next_step: z.string().default("route"),
});
export type IntentPlan = z.infer<typeof IntentPlanSchema>;

export interface RouterInput {
	eventId: string;
	traceId: string;
	channel: "form" | "email" | "website_chat" | "phone";
	message: string;
	customer: {
		isAuthenticated: boolean;
		lifecycleStage: string;
		consentMarketing: boolean;
		consentChat: boolean;
		hasOpenSupportTicket: boolean;
	};
	language?: "en" | "ro";
}

export interface RoutingDecision {
	route: Route;
	workflow: string;
	decisionSource:
		| "deterministic_rule"
		| "llm_planner"
		| "policy_override"
		| "fallback";
	reason: string;
	confidence: number;
	riskTier: RiskTier;
	requiresHumanReview: boolean;
	plan?: IntentPlan;
}
