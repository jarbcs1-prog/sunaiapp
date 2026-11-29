import { db } from "@sunai/db";
import { MetricsService } from "../src/inbound/metrics.service";

const svc = new MetricsService(db as never);
const started = Date.now();
const m = await svc.compute(30);
console.log("compute ms:", Date.now() - started);
console.log(
	JSON.stringify(
		{
			eventsTotal: m.funnel.eventsTotal,
			meetingsBooked: m.funnel.meetingsBooked,
			mqls: m.funnel.leadsMql,
			pendingApprovals: m.approvals.pending,
			toolCalls: m.agentQuality.toolCalls,
			backlog: m.operations.needsHumanBacklog,
		},
		null,
		1,
	),
);
process.exit(0);
