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
import { PitchesBoard } from "./pitches-board";

export const metadata: Metadata = {
	title: "Pitches",
};

export default async function PitchesPage() {
	await requireSession();

	const trpc = getServerTrpc();
	const queryClient = getServerQueryClient();

	await queryClient.prefetchQuery(trpc.inbound.pitches.queryOptions());

	return (
		<PageShell className="min-h-0">
			<PageShellHeader>
				<PageShellHeading>
					<PageShellTitle>Pitches</PageShellTitle>
					<PageShellDescription>
						Import and manage custom inbound pitches for the voice and chat tracks.
					</PageShellDescription>
				</PageShellHeading>
			</PageShellHeader>

			<PageShellContent className="min-h-0">
				<HydrateClient>
					<PitchesBoard />
				</HydrateClient>
			</PageShellContent>
		</PageShell>
	);
}
