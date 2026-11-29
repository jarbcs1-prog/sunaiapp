"use client";

import Checkmark from "@carbon/icons-react/es/Checkmark";
import Close from "@carbon/icons-react/es/Close";
import Email from "@carbon/icons-react/es/Email";
import Warning from "@carbon/icons-react/es/Warning";
import {
	AlertDialog,
	AlertDialogAction,
	AlertDialogCancel,
	AlertDialogContent,
	AlertDialogDescription,
	AlertDialogFooter,
	AlertDialogHeader,
	AlertDialogTitle,
	AlertDialogTrigger,
} from "@sunai/ui/components/alert-dialog";
import { Button } from "@sunai/ui/components/button";
import {
	Empty,
	EmptyDescription,
	EmptyHeader,
	EmptyMedia,
	EmptyTitle,
} from "@sunai/ui/components/empty";
import { Icon } from "@sunai/ui/components/icon";
import { Skeleton } from "@sunai/ui/components/skeleton";
import { relativeTimeFromIso } from "@sunai/ui/lib/format";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { useTRPC } from "@/lib/trpc/client";

type ApprovalRow = {
	id: string;
	tool: string;
	agent: string;
	summary: string | null;
	args: unknown;
	createdAt: string | Date;
};

type QueueRow = {
	id: string;
	status: string;
	name: string | null;
	email: string | null;
	company: string | null;
	message: string | null;
	payload: unknown;
	createdAt: string | Date;
};

const SEND_TOOLS = new Set(["send_email"]);

function argsPreview(args: unknown): string {
	if (!args || typeof args !== "object") return "";
	const record = args as Record<string, unknown>;
	const parts: string[] = [];
	if (typeof record.to === "string") parts.push(`to: ${record.to}`);
	if (typeof record.subject === "string")
		parts.push(`subject: ${record.subject}`);
	if (typeof record.body === "string") parts.push(record.body.slice(0, 500));
	return parts.join("\n");
}

function agentBlock(payload: unknown): Record<string, unknown> | null {
	if (!payload || typeof payload !== "object") return null;
	const record = payload as Record<string, unknown>;
	for (const key of ["agent", "success", "content"]) {
		const block = record[key];
		if (block && typeof block === "object") {
			return block as Record<string, unknown>;
		}
	}
	return null;
}

function leadScoreOf(payload: unknown): number | null {
	const block = agentBlock(payload);
	const score = block?.lead_score;
	return typeof score === "number" ? score : null;
}

function guardrailFlagsOf(payload: unknown): string[] {
	const block = agentBlock(payload);
	const flags = block?.guardrail_flags;
	return Array.isArray(flags) ? (flags as string[]) : [];
}

function agentAnswer(payload: unknown): string | null {
	const block = agentBlock(payload);
	const answer = block?.answer;
	return typeof answer === "string" ? answer : null;
}

function AgentBadge({ status }: { status: string }) {
	return (
		<span className="rounded bg-muted px-2 py-0.5 text-xs whitespace-nowrap">
			{status}
		</span>
	);
}

export function ApprovalsBoard() {
	const trpc = useTRPC();
	const queryClient = useQueryClient();

	const approvalsQuery = useQuery(
		trpc.inbound.approvals.queryOptions({ status: "pending", limit: 25 }),
	);
	const queueQuery = useQuery(
		trpc.inbound.reviewQueue.queryOptions({ limit: 25 }),
	);

	const invalidate = async () => {
		await queryClient.invalidateQueries({
			predicate: (query) => JSON.stringify(query.queryKey).includes("inbound"),
		});
	};

	const approve = useMutation(
		trpc.inbound.approve.mutationOptions({
			onSuccess: async () => {
				toast.success("Approved and executed");
				await invalidate();
			},
			onError: (error) =>
				toast.error(error instanceof Error ? error.message : "Approve failed"),
		}),
	);
	const reject = useMutation(
		trpc.inbound.reject.mutationOptions({
			onSuccess: async () => {
				toast("Rejected");
				await invalidate();
			},
			onError: (error) =>
				toast.error(error instanceof Error ? error.message : "Reject failed"),
		}),
	);

	const approvals = (approvalsQuery.data ?? []) as ApprovalRow[];
	const queue = (queueQuery.data ?? []) as QueueRow[];
	const busy = approve.isPending || reject.isPending;
	const mfaLikeTools = approvals.filter((a) => SEND_TOOLS.has(a.tool));

	const loading = approvalsQuery.isPending || queueQuery.isPending;
	const failed = approvalsQuery.isError || queueQuery.isError;

	if (failed) {
		return (
			<Empty>
				<EmptyHeader>
					<EmptyMedia variant="icon">
						<Icon icon={Warning} />
					</EmptyMedia>
					<EmptyTitle>Couldn&apos;t load the Email</EmptyTitle>
					<EmptyDescription>
						{approvalsQuery.error?.message ??
							queueQuery.error?.message ??
							"Unknown error"}
						. Try refreshing; if it persists, the API may be down.
					</EmptyDescription>
				</EmptyHeader>
			</Empty>
		);
	}

	if (loading) {
		return (
			<div className="flex flex-col gap-4">
				{[0, 1, 2].map((i) => (
					<Skeleton key={i} className="h-36 w-full rounded-md" />
				))}
			</div>
		);
	}

	return (
		<div className="flex flex-col gap-8">
			<div className="grid grid-cols-2 gap-3 md:grid-cols-4">
				<div className="rounded-md border p-4">
					<div className="text-3xl font-medium tabular-nums">
						{approvals.length}
					</div>
					<div className="text-xs text-muted-foreground">pending approvals</div>
				</div>
				<div className="rounded-md border p-4">
					<div className="text-3xl font-medium tabular-nums">
						{queue.length}
					</div>
					<div className="text-xs text-muted-foreground">leads in Email</div>
				</div>
				<div className="rounded-md border p-4">
					<div className="text-3xl font-medium tabular-nums">
						{queue.filter((r) => r.status === "needs_human").length}
					</div>
					<div className="text-xs text-muted-foreground">need a person</div>
				</div>
				<div className="rounded-md border p-4">
					<div className="text-3xl font-medium tabular-nums">
						{queue.filter((r) => r.status === "drafted").length}
					</div>
					<div className="text-xs text-muted-foreground">drafts ready</div>
				</div>
			</div>

			<section className="flex flex-col gap-2">
				<h2 className="flex items-center gap-2 text-sm font-medium">
					<Icon icon={Checkmark} className="text-muted-foreground" />
					Pending approvals
					{mfaLikeTools.length > 0 ? (
						<span className="text-xs font-normal text-muted-foreground">
							({mfaLikeTools.length} sends email)
						</span>
					) : null}
				</h2>
				{approvals.length === 0 ? (
					<Empty>
						<EmptyHeader>
							<EmptyMedia variant="icon">
								<Icon icon={Email} />
							</EmptyMedia>
							<EmptyTitle>Nothing waiting on you</EmptyTitle>
							<EmptyDescription>
								High-risk agent actions (sends, pricing changes, refunds) land
								here for a human before anything reaches a customer. When one is
								parked, approve or reject it here.
							</EmptyDescription>
						</EmptyHeader>
					</Empty>
				) : (
					approvals.map((approval) => (
						<div
							key={approval.id}
							className="flex flex-col gap-3 rounded-md border p-4"
						>
							<div className="flex flex-wrap items-center justify-between gap-2">
								<span className="text-sm font-medium">
									{approval.agent} →{" "}
									<span className="text-destructive">{approval.tool}</span>
								</span>
								<span
									className="text-xs text-muted-foreground"
									suppressHydrationWarning
								>
									{relativeTimeFromIso(
										new Date(approval.createdAt).toISOString(),
									)}
								</span>
							</div>
							<pre className="overflow-x-auto whitespace-pre-wrap rounded bg-muted p-2 text-xs text-muted-foreground">
								{argsPreview(approval.args)}
							</pre>
							<div className="flex flex-wrap gap-2">
								{SEND_TOOLS.has(approval.tool) ? (
									<AlertDialog>
										<AlertDialogTrigger asChild>
											<Button size="sm" disabled={busy}>
												<Icon icon={Checkmark} className="mr-1" /> Approve &
												send
											</Button>
										</AlertDialogTrigger>
										<AlertDialogContent>
											<AlertDialogHeader>
												<AlertDialogTitle>Send this email?</AlertDialogTitle>
												<AlertDialogDescription>
													This sends the draft to the prospect immediately. The
													payload above is exactly what will go out. There is no
													undo.
												</AlertDialogDescription>
											</AlertDialogHeader>
											<AlertDialogFooter>
												<AlertDialogCancel>Cancel</AlertDialogCancel>
												<AlertDialogAction
													onClick={() => approve.mutate({ id: approval.id })}
												>
													Send email
												</AlertDialogAction>
											</AlertDialogFooter>
										</AlertDialogContent>
									</AlertDialog>
								) : (
									<Button
										size="sm"
										disabled={busy}
										onClick={() => approve.mutate({ id: approval.id })}
									>
										<Icon icon={Checkmark} className="mr-1" /> Approve
									</Button>
								)}
								<Button
									size="sm"
									variant="outline"
									disabled={busy}
									onClick={() => reject.mutate({ id: approval.id })}
								>
									<Icon icon={Close} className="mr-1" /> Reject
								</Button>
							</div>
						</div>
					))
				)}
			</section>

			<section className="flex flex-col gap-2">
				<h2 className="flex items-center gap-2 text-sm font-medium">
					<Icon icon={Email} className="text-muted-foreground" />
					Lead Email
					<span className="text-xs font-normal text-muted-foreground">
						({queue.length} need review)
					</span>
				</h2>
				{queue.length === 0 ? (
					<Empty>
						<EmptyHeader>
							<EmptyMedia variant="icon">
								<Icon icon={Email} />
							</EmptyMedia>
							<EmptyTitle>Email zero</EmptyTitle>
							<EmptyDescription>
								No conversations are waiting on a human. Inbound form
								submissions are routed automatically; anything risky or
								low-confidence lands here instead of reaching a customer
								unreviewed.
							</EmptyDescription>
						</EmptyHeader>
					</Empty>
				) : (
					queue.map((row) => {
						const score = leadScoreOf(row.payload);
						const flags = guardrailFlagsOf(row.payload);
						const draft = agentAnswer(row.payload);
						return (
							<div
								key={row.id}
								className="flex flex-col gap-2 rounded-md border p-4"
							>
								<div className="flex flex-wrap items-center justify-between gap-2">
									<span className="text-sm font-medium">
										{row.name ?? row.email ?? "Anonymous visitor"}
										{row.company ? ` · ${row.company}` : ""}
									</span>
									<div className="flex items-center gap-2">
										{score !== null ? (
											<span className="text-xs tabular-nums text-muted-foreground">
												score {score}
											</span>
										) : null}
										<AgentBadge status={row.status} />
									</div>
								</div>
								<p className="whitespace-pre-wrap text-xs text-muted-foreground">
									{row.message}
								</p>
								{flags.length > 0 ? (
									<p className="text-xs text-destructive">
										Guardrail flags: {flags.join(", ")}
									</p>
								) : null}
								{draft ? (
									<p className="text-xs">
										<span className="font-medium">Draft: </span>
										{draft}
									</p>
								) : null}
							</div>
						);
					})
				)}
			</section>
		</div>
	);
}
