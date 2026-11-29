"use client";

import Email from "@carbon/icons-react/es/Email";
import {
	Card,
	CardContent,
	CardDescription,
	CardHeader,
	CardTitle,
} from "@sunai/ui/components/card";
import {
	Empty,
	EmptyDescription,
	EmptyHeader,
	EmptyMedia,
	EmptyTitle,
} from "@sunai/ui/components/empty";
import { Icon } from "@sunai/ui/components/icon";
import { Skeleton } from "@sunai/ui/components/skeleton";
import { StatCard } from "@sunai/ui/components/stat-card";
import { useQuery } from "@tanstack/react-query";
import { useTRPC } from "@/lib/trpc/client";

type Metrics = {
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
};

function pct(value: number | null): string {
	return value === null ? "—" : `${Math.round(value * 100)}%`;
}

function num(value: number | null, digits = 0): string {
	return value === null ? "—" : value.toFixed(digits);
}

function CountMap({
	title,
	map,
}: {
	title: string;
	map: Record<string, number>;
}) {
	const entries = Object.entries(map).sort((a, b) => b[1] - a[1]);
	return (
		<div className="flex flex-col gap-1">
			<span className="text-xs font-medium text-muted-foreground">{title}</span>
			{entries.length === 0 ? (
				<span className="text-sm text-muted-foreground">No data</span>
			) : (
				<ul className="flex flex-col gap-0.5">
					{entries.map(([key, count]) => (
						<li
							key={key}
							className="flex items-center justify-between gap-4 text-sm"
						>
							<span className="truncate">{key}</span>
							<span className="tabular-nums text-muted-foreground">
								{count}
							</span>
						</li>
					))}
				</ul>
			)}
		</div>
	);
}

export function MetricsBoard() {
	const trpc = useTRPC();
	const query = useQuery(trpc.inbound.metrics.queryOptions({ windowDays: 30 }));
	const metrics = query.data as Metrics | undefined;

	if (query.isPending) {
		return (
			<div className="flex flex-col gap-4">
				<div className="grid grid-cols-2 gap-3 md:grid-cols-4">
					{[0, 1, 2, 3].map((i) => (
						<Skeleton key={i} className="h-28 rounded-md" />
					))}
				</div>
				{[0, 1, 2].map((i) => (
					<Skeleton key={i} className="h-40 rounded-md" />
				))}
			</div>
		);
	}
	if (query.isError || !metrics) {
		return (
			<Empty>
				<EmptyHeader>
					<EmptyMedia variant="icon">
						<Icon icon={Email} />
					</EmptyMedia>
					<EmptyTitle>Couldn&apos;t load metrics</EmptyTitle>
					<EmptyDescription>
						{query.error?.message ?? "Unknown error"}
					</EmptyDescription>
				</EmptyHeader>
			</Empty>
		);
	}

	const m = metrics;

	if (m.funnel.eventsTotal === 0) {
		return (
			<Empty width="wide">
				<EmptyHeader>
					<EmptyMedia variant="icon">
						<Icon icon={Email} />
					</EmptyMedia>
					<EmptyTitle>No inbound activity yet</EmptyTitle>
					<EmptyDescription>
						Form submissions land here as soon as the first lead arrives. To
						generate a test event, POST to /inbound/form with a name, email, a
						message and consentMarketing=true — then reload this page.
					</EmptyDescription>
				</EmptyHeader>
			</Empty>
		);
	}

	return (
		<div className="flex flex-col gap-6">
			<p className="text-xs text-muted-foreground" suppressHydrationWarning>
				Last {m.windowDays} days · generated{" "}
				{new Date(m.generatedAt).toLocaleString()}
			</p>

			<div className="grid grid-cols-2 gap-3 md:grid-cols-4">
				<StatCard label="Inbound events" value={m.funnel.eventsTotal} />
				<StatCard label="Meetings booked" value={m.funnel.meetingsBooked} />
				<StatCard
					label="MQLs"
					value={m.funnel.leadsMql}
					description={`${m.funnel.leadsTotal} scored contacts`}
				/>
				<StatCard
					label="Avg lead score"
					value={num(m.funnel.averageLeadScore)}
				/>
			</div>

			<Card>
				<CardHeader>
					<CardTitle>Funnel breakdown</CardTitle>
					<CardDescription>
						Where demand enters and how it routes.
					</CardDescription>
				</CardHeader>
				<CardContent className="grid gap-6 sm:grid-cols-3">
					<CountMap title="By channel" map={m.funnel.byChannel} />
					<CountMap title="By route" map={m.funnel.byRoute} />
					<CountMap title="By status" map={m.funnel.byStatus} />
				</CardContent>
			</Card>

			<Card>
				<CardHeader>
					<CardTitle>Approvals</CardTitle>
					<CardDescription>
						High-risk actions parked for human review.
					</CardDescription>
				</CardHeader>
				<CardContent className="grid grid-cols-2 gap-3 md:grid-cols-5">
					<StatCard label="Pending" value={m.approvals.pending} />
					<StatCard label="Executed" value={m.approvals.executed} />
					<StatCard label="Failed" value={m.approvals.failed} />
					<StatCard label="Rejected" value={m.approvals.rejected} />
					<StatCard
						label="Execution rate"
						value={pct(m.approvals.executionRate)}
						description={`avg ${num(m.approvals.averageDecisionMinutes, 1)} min to decide`}
					/>
				</CardContent>
			</Card>

			<Card>
				<CardHeader>
					<CardTitle>Agent quality</CardTitle>
					<CardDescription>
						Tool reliability, guardrail activity and escalation share.
					</CardDescription>
				</CardHeader>
				<CardContent className="flex flex-col gap-4">
					<div className="grid grid-cols-2 gap-3 md:grid-cols-6">
						<StatCard label="Tool calls" value={m.agentQuality.toolCalls} />
						<StatCard
							label="Tool success"
							value={pct(m.agentQuality.toolSuccessRate)}
						/>
						<StatCard
							label="Replies w/ guardrail flags"
							value={`${m.agentQuality.guardrailFlaggedReplies}/${m.agentQuality.guardrailWindow}`}
							description={pct(m.agentQuality.guardrailFlagRate)}
						/>
						<StatCard
							label="Escalated to human"
							value={pct(m.agentQuality.handoffRate)}
						/>
						<StatCard
							label="Avg first response"
							value={
								m.agentQuality.averageFirstResponseMinutes === null
									? "—"
									: `${m.agentQuality.averageFirstResponseMinutes.toFixed(1)} min`
							}
						/>
						<StatCard
							label="CSAT"
							value={
								m.agentQuality.csatAverage === null
									? "—"
									: m.agentQuality.csatAverage.toFixed(1)
							}
							description={`${m.agentQuality.csatCount} responses`}
						/>
					</div>
					{Object.keys(m.agentQuality.toolSuccessByTool).length > 0 ? (
						<div className="flex flex-col gap-1">
							<span className="text-xs font-medium text-muted-foreground">
								Tool success
							</span>
							<ul className="flex flex-col gap-0.5">
								{Object.entries(m.agentQuality.toolSuccessByTool)
									.sort((a, b) => b[1].total - a[1].total)
									.map(([tool, stats]) => (
										<li
											key={tool}
											className="flex items-center justify-between gap-4 text-sm"
										>
											<span className="truncate">{tool}</span>
											<span className="tabular-nums text-muted-foreground">
												{stats.succeeded}/{stats.total}
											</span>
										</li>
									))}
							</ul>
						</div>
					) : null}
				</CardContent>
			</Card>

			<Card>
				<CardHeader>
					<CardTitle>Operations</CardTitle>
					<CardDescription>Open work and human backlog.</CardDescription>
				</CardHeader>
				<CardContent className="grid gap-6 sm:grid-cols-2">
					<div className="grid grid-cols-2 gap-3">
						<StatCard label="Open tasks" value={m.tasks.totalOpen} />
						<StatCard
							label="Needs-human backlog"
							value={m.operations.needsHumanBacklog}
							description={
								m.operations.oldestNeedsHumanHours === null
									? undefined
									: `oldest ${num(m.operations.oldestNeedsHumanHours, 1)}h`
							}
						/>
					</div>
					<CountMap title="Open tasks by kind" map={m.tasks.openByKind} />
				</CardContent>
			</Card>
		</div>
	);
}
