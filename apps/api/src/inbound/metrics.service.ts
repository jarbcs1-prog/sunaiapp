import { Injectable } from "@nestjs/common";
import type { Db } from "@sunai/db";
import { InjectDatabase } from "../database/database.constants";

export interface InboundMetrics {
	windowDays: number;
	generatedAt: string;
	funnel: {
		eventsTotal: number;
		byChannel: Record<string, number>;
		byRoute: Record<string, number>;
		byStatus: Record<string, number>;
		meetingsBooked: number;
		leadsMql: number;
		leadsTotal: number;
		averageLeadScore: number | null;
	};
	approvals: {
		pending: number;
		executed: number;
		rejected: number;
		failed: number;
		averageDecisionMinutes: number | null;
		executionRate: number | null;
	};
	agentQuality: {
		toolCalls: number;
		toolSuccessRate: number | null;
		toolSuccessByTool: Record<string, { total: number; succeeded: number }>;
		guardrailFlaggedReplies: number;
		guardrailWindow: number;
		guardrailFlagRate: number | null;
		handoffRate: number | null;
		averageFirstResponseMinutes: number | null;
		csatAverage: number | null;
		csatCount: number;
	};
	tasks: {
		openByKind: Record<string, number>;
		totalOpen: number;
	};
	operations: {
		needsHumanBacklog: number;
		oldestNeedsHumanHours: number | null;
	};
}

@Injectable()
export class MetricsService {
	constructor(@InjectDatabase() private readonly db: Db) {}

	async compute(windowDays = 30): Promise<InboundMetrics> {
		const since = new Date(Date.now() - windowDays * 86_400_000);

		const [
			byChannelRows,
			byRouteRows,
			byStatusRows,
			eventsTotal,
			meetingsBooked,
			contactsScored,
			leadsMql,
			toolEvents,
			flaggedEvents,
			draftedOrNeedsHuman,
			approvalsPending,
			approvalsDecided,
			openTasks,
			needsHumanBacklog,
			oldestNeedsHuman,
			firstResponses,
			csatEvents,
		] = await Promise.all([
			this.db.inboundEvent.groupBy({
				by: ["channel"],
				_count: { _all: true },
				where: { createdAt: { gte: since } },
			}),
			this.db.inboundEvent.groupBy({
				by: ["route"],
				_count: { _all: true },
				where: { createdAt: { gte: since } },
			}),
			this.db.inboundEvent.groupBy({
				by: ["status"],
				_count: { _all: true },
				where: { createdAt: { gte: since } },
			}),
			this.db.inboundEvent.count({ where: { createdAt: { gte: since } } }),
			this.db.inboundEvent.count({
				where: { channel: "booking", createdAt: { gte: since } },
			}),
			this.db.contact.aggregate({
				_avg: { leadScore: true },
				_count: { _all: true },
				where: { leadScore: { not: null } },
			}),
			this.db.contact.count({
				where: { lifecycleStage: "marketing_qualified_lead" },
			}),
			this.db.agentEvent.findMany({
				where: { type: "tool_call", emittedAt: { gte: since } },
				select: { data: true },
				take: 5000,
			}),
			this.db.inboundEvent.findMany({
				where: {
					createdAt: { gte: since },
					status: { in: ["drafted", "needs_human"] },
				},
				select: { payload: true },
				take: 1000,
			}),
			this.db.inboundEvent.count({
				where: {
					createdAt: { gte: since },
					status: { in: ["drafted", "needs_human"] },
				},
			}),
			this.db.approvalRequest.count({ where: { status: "pending" } }),
			this.db.approvalRequest.findMany({
				where: { decidedAt: { not: null, gte: since } },
				select: { createdAt: true, decidedAt: true, status: true },
				take: 1000,
			}),
			this.db.agentTask.groupBy({
				by: ["kind"],
				_count: { _all: true },
				where: { finishedAt: null },
			}),
			this.db.inboundEvent.count({ where: { status: "needs_human" } }),
			this.db.inboundEvent.findFirst({
				where: { status: "needs_human" },
				orderBy: { createdAt: "asc" },
				select: { createdAt: true },
			}),
			this.db.inboundEvent.findMany({
				where: {
					createdAt: { gte: since },
					firstResponseAt: { not: null },
				},
				select: { createdAt: true, firstResponseAt: true },
				take: 1000,
			}),
			this.db.inboundEvent.findMany({
				where: {
					createdAt: { gte: since },
					channel: "csat",
				},
				select: { payload: true },
				take: 1000,
			}),
		]);

		const byChannel: Record<string, number> = {};
		for (const row of byChannelRows) byChannel[row.channel] = row._count._all;
		const byRoute: Record<string, number> = {};
		for (const row of byRouteRows)
			byRoute[row.route ?? "unrouted"] = row._count._all;
		const byStatus: Record<string, number> = {};
		for (const row of byStatusRows) byStatus[row.status] = row._count._all;

		const toolSuccessByTool: Record<
			string,
			{ total: number; succeeded: number }
		> = {};
		let toolSucceeded = 0;
		for (const event of toolEvents) {
			const data = event.data as { tool?: string; success?: boolean };
			const tool = data.tool ?? "unknown";
			const bucket = (toolSuccessByTool[tool] ??= { total: 0, succeeded: 0 });
			bucket.total += 1;
			if (data.success) {
				bucket.succeeded += 1;
				toolSucceeded += 1;
			}
		}

		let guardrailFlaggedReplies = 0;
		for (const event of flaggedEvents) {
			const payload = event.payload as Record<string, unknown> | null;
			const agentBlocks = [payload?.agent, payload?.success, payload?.content];
			const flagged = agentBlocks.some(
				(block) =>
					block &&
					typeof block === "object" &&
					Array.isArray((block as Record<string, unknown>).guardrail_flags) &&
					((block as Record<string, unknown>).guardrail_flags as unknown[])
						.length > 0,
			);
			if (flagged) guardrailFlaggedReplies += 1;
		}

		const decidedWithTime = approvalsDecided.filter((row) => row.decidedAt);
		const averageDecisionMinutes =
			decidedWithTime.length > 0
				? decidedWithTime.reduce(
						(acc, row) =>
							acc + (row.decidedAt as Date).getTime() - row.createdAt.getTime(),
						0,
					) /
					decidedWithTime.length /
					60_000
				: null;
		const executed = approvalsDecided.filter(
			(r) => r.status === "executed",
		).length;
		const executionRate =
			decidedWithTime.length > 0 ? executed / decidedWithTime.length : null;

		const openByKind: Record<string, number> = {};
		let totalOpen = 0;
		for (const row of openTasks) {
			openByKind[row.kind] = row._count._all;
			totalOpen += row._count._all;
		}

		const needsHumanRoute = byRoute["human_escalation"] ?? 0;

		const averageFirstResponseMinutes =
			firstResponses.length > 0
				? firstResponses.reduce(
						(acc, row) =>
							acc +
							(row.firstResponseAt as Date).getTime() -
							row.createdAt.getTime(),
						0,
					) /
					firstResponses.length /
					60_000
				: null;

		const csatScores = csatEvents
			.map((event) => {
				const payload = event.payload as Record<string, unknown> | null;
				const score = payload?.score;
				return typeof score === "number" ? score : null;
			})
			.filter((score): score is number => score !== null);
		const csatAverage =
			csatScores.length > 0
				? csatScores.reduce((acc, score) => acc + score, 0) / csatScores.length
				: null;

		return {
			windowDays,
			generatedAt: new Date().toISOString(),
			funnel: {
				eventsTotal,
				byChannel,
				byRoute,
				byStatus,
				meetingsBooked,
				leadsMql,
				leadsTotal: contactsScored._count._all,
				averageLeadScore: contactsScored._avg.leadScore,
			},
			approvals: {
				pending: approvalsPending,
				executed: decidedWithTime.filter((r) => r.status === "executed").length,
				rejected: decidedWithTime.filter((r) => r.status === "rejected").length,
				failed: decidedWithTime.filter((r) => r.status === "failed").length,
				averageDecisionMinutes,
				executionRate,
			},
			agentQuality: {
				toolCalls: toolEvents.length,
				toolSuccessRate:
					toolEvents.length > 0 ? toolSucceeded / toolEvents.length : null,
				toolSuccessByTool,
				guardrailFlaggedReplies,
				guardrailWindow: flaggedEvents.length,
				guardrailFlagRate:
					flaggedEvents.length > 0
						? guardrailFlaggedReplies / flaggedEvents.length
						: null,
				handoffRate: eventsTotal > 0 ? needsHumanRoute / eventsTotal : null,
				averageFirstResponseMinutes,
				csatAverage,
				csatCount: csatScores.length,
			},
			tasks: {
				openByKind,
				totalOpen,
			},
			operations: {
				needsHumanBacklog,
				oldestNeedsHumanHours: oldestNeedsHuman
					? (Date.now() - oldestNeedsHuman.createdAt.getTime()) / 3_600_000
					: null,
			},
		};
	}
}
