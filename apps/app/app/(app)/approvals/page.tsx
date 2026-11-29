import type { Metadata } from "next";
import {
	PageShell,
	PageShellContent,
	PageShellDescription,
	PageShellHeader,
	PageShellHeading,
	PageShellTitle,
} from "@/components/page-shell";
import { requireSession } from "@/lib/session";
import { HydrateClient } from "@/lib/trpc/hydrate";
import { getServerQueryClient, getServerTrpc } from "@/lib/trpc/server";
import { ApprovalsBoard } from "./approvals-board";

export const metadata: Metadata = {
	title: "Approvals",
};

export default async function ApprovalsPage() {
	await requireSession();

	const trpc = getServerTrpc();
	const queryClient = getServerQueryClient();

	await Promise.all([
		queryClient.prefetchQuery(
			trpc.inbound.approvals.queryOptions({ status: "pending", limit: 25 }),
		),
		queryClient.prefetchQuery(
			trpc.inbound.reviewQueue.queryOptions({ limit: 25 }),
		),
	]);

	return (
		<PageShell className="min-h-0">
			<PageShellHeader>
				<PageShellHeading>
					<PageShellTitle>Approvals</PageShellTitle>
					<PageShellDescription>
						Outbound actions waiting on your approval, and inbound conversations
						needing review.
					</PageShellDescription>
				</PageShellHeading>
			</PageShellHeader>

			<PageShellContent className="min-h-0">
				<HydrateClient>
					<ApprovalsBoard />
				</HydrateClient>
			</PageShellContent>
		</PageShell>
	);
}
