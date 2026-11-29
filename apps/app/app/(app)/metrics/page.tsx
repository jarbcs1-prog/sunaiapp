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
import { MetricsBoard } from "./metrics-board";

export const metadata: Metadata = {
	title: "Metrics",
};

export default async function MetricsPage() {
	await requireSession();

	const trpc = getServerTrpc();
	const queryClient = getServerQueryClient();

	await queryClient.prefetchQuery(
		trpc.inbound.metrics.queryOptions({ windowDays: 30 }),
	);

	return (
		<PageShell className="min-h-0">
			<PageShellHeader>
				<PageShellHeading>
					<PageShellTitle>Metrics</PageShellTitle>
					<PageShellDescription>
						Inbound funnel, agent quality and operations — last 30 days.
					</PageShellDescription>
				</PageShellHeading>
			</PageShellHeader>

			<PageShellContent className="min-h-0">
				<HydrateClient>
					<MetricsBoard />
				</HydrateClient>
			</PageShellContent>
		</PageShell>
	);
}
