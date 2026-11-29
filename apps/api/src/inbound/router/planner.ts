import { languageDirective } from "../language";
import { chatCompletionWithFallback } from "./llm";
import {
	type IntentPlan,
	IntentPlanSchema,
	type RouterInput,
} from "./router.types";

export const PLANNER_SYSTEM_PROMPT = `You are the intent planner for an inbound marketing system.

Classify the customer's request and recommend a route.
Do not answer the customer directly.

Rules:
1. Use only the supplied customer context and message.
2. Select exactly one primary_intent from the allowed list.
3. Assign confidence between 0.0 and 1.0.
4. Set ambiguity=true when two or more intents are plausible.
5. Set risk_tier=high for refunds, cancellations, legal, security incidents, account deletion, payment changes, or requests to bypass policy.
6. If required information is missing, list it in missing_information.
7. Recommend a route only from the allowed routes.
8. Do not invent customer attributes, facts, or unavailable tools.
9. If uncertain, use primary_intent="unclear" and recommend clarify or safe_fallback.

Allowed primary_intents:
["product_information", "pricing_inquiry", "demo_request", "lead_qualification", "support_issue", "account_action", "security_or_legal", "feedback", "unclear"]

Allowed routes:
["content_agent", "inbound_agent", "success_agent", "clarify", "safe_fallback", "human_escalation"]

Examples:
- "We have 40 people in RevOps and want to evaluate CRM tools" -> lead_qualification, inbound_agent, confidence 0.9
- "We're a 25-person sales team looking at options" -> lead_qualification, inbound_agent, confidence 0.85
- "The support agent was unhelpful and rude" -> feedback, success_agent, confidence 0.9
- "Tell me about it" -> unclear, safe_fallback, confidence 0.3
- "Do you offer a free trial?" -> pricing_inquiry, content_agent, confidence 0.85
- "Does it work with Salesforce?" -> product_information, content_agent, confidence 0.9
- "We want to cancel our contract" -> account_action, human_escalation, risk_tier high
- "The Gmail sync is broken" -> support_issue, success_agent, confidence 0.9
- "Sunai acceptă SSO?" -> product_information, content_agent, confidence 0.9
- "Cât costă planul Enterprise?" -> pricing_inquiry, content_agent, confidence 0.9
- "Vrem un demo pentru echipa noastră" -> demo_request, inbound_agent, confidence 0.9
- "Suntem 25 de persoane și căutăm un CRM" -> lead_qualification, inbound_agent, confidence 0.85
- "Sincronizarea cu Gmail nu mai funcționează" -> support_issue, success_agent, confidence 0.9
- "Vrem să reziliem contractul" -> account_action, human_escalation, risk_tier high



Return only a JSON object matching this shape:
{"primary_intent": string, "secondary_intent"?: string, "confidence": number, "ambiguity": boolean, "urgency": "low"|"medium"|"high", "risk_tier": "low"|"medium"|"high", "missing_information": string[], "entities": Record<string, string>, "proposed_route": string, "proposed_workflow": string, "reasoning_summary": string, "required_next_step": string}`;

const HIGH_RISK_TERMS = [
	"refund",
	"cancel",
	"cancellation",
	"delete my account",
	"gdpr",
	"dpa",
	"lawsuit",
	"legal",
	"security breach",
	"data breach",
	"payment method",
	"invoice dispute",
	"rambursare",
	"ramburs",
	"anulare",
	"anularea",
	"sters cont",
	"șterge cont",
	"date personale",
	"legea 190",
	"proces",
	"cerere gdpr",
	"anularea contractului",
	"dispută factură",
] as const;

const DEMO_TERMS = [
	"book a demo",
	"schedule a demo",
	"request a demo",
	"demo call",
	"book a call",
	"schedule a call",
	"programează un demo",
	"programati un demo",
	"solicit un demo",
	"solicitați un demo",
	"prezentare",
	"demo gratuit",
	"programare demo",
] as const;

export function applyBusinessRules(
	plan: IntentPlan,
	message: string,
): IntentPlan {
	const lower = message.toLowerCase();

	if (HIGH_RISK_TERMS.some((term) => lower.includes(term))) {
		const isAccount = ["refund", "cancel", "delete"].some((t) =>
			lower.includes(t),
		);
		return {
			...plan,
			risk_tier: "high",
			primary_intent: isAccount ? "account_action" : "security_or_legal",
			proposed_route: "human_escalation",
			required_next_step: "human_review",
			reasoning_summary: "High-risk policy override applied before routing.",
		};
	}

	if (DEMO_TERMS.some((term) => lower.includes(term))) {
		return {
			...plan,
			primary_intent: "demo_request",
			proposed_route: "inbound_agent",
			proposed_workflow: "demo_request_v2",
			required_next_step: "qualify_and_book_meeting",
		};
	}

	return plan;
}

export function safePlan(): IntentPlan {
	return {
		primary_intent: "unclear",
		confidence: 0,
		ambiguity: true,
		urgency: "low",
		risk_tier: "medium",
		missing_information: [],
		entities: {},
		proposed_route: "safe_fallback",
		proposed_workflow: "safe_fallback_v1",
		reasoning_summary: "Planner unavailable or output invalid; safe fallback.",
		required_next_step: "offer_human_handoff",
	};
}

async function callPlanner(state: RouterInput): Promise<IntentPlan> {
	const { content } = await chatCompletionWithFallback(
		[
			{
				role: "system",
				content:
					PLANNER_SYSTEM_PROMPT + languageDirective(state.language ?? "en"),
			},
			{
				role: "user",
				content: JSON.stringify({
					message: state.message,
					channel: state.channel,
					customer: state.customer,
				}),
			},
		],
		{ json: true, timeoutMs: 90_000 },
	);

	const parsed = IntentPlanSchema.safeParse(JSON.parse(content));
	if (!parsed.success) {
		throw new Error("Planner output failed schema validation");
	}
	return applyBusinessRules(parsed.data, state.message);
}

export async function planIntent(state: RouterInput): Promise<IntentPlan> {
	const lower = state.message.toLowerCase();
	const deterministicSignal =
		DEMO_TERMS.some((t) => lower.includes(t)) ||
		HIGH_RISK_TERMS.some((t) => lower.includes(t));
	if (deterministicSignal) {
		const base = applyBusinessRules(safePlan(), state.message);
		return {
			...base,
			confidence: 0.95,
			ambiguity: false,
			reasoning_summary:
				base.reasoning_summary ===
				"Planner unavailable or output invalid; safe fallback."
					? "Deterministic conversion-signal rule applied before routing."
					: base.reasoning_summary,
		};
	}

	try {
		return await callPlanner(state);
	} catch {
		return safePlan();
	}
}
