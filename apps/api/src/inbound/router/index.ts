import { planIntent } from "./planner";
import { route } from "./router";
import type { RouterInput, RoutingDecision } from "./router.types";

export async function routeMessage(
	state: RouterInput,
): Promise<RoutingDecision> {
	const plan = await planIntent(state);
	return route(state, plan);
}

export { applyBusinessRules, planIntent, safePlan } from "./planner";
export { CONFIDENCE_THRESHOLD, REVIEW_THRESHOLD, route } from "./router";
export * from "./router.types";
