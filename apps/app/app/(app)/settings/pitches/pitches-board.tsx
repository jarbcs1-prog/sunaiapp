"use client";

import { Button } from "@sunai/ui/components/button";
import { Input } from "@sunai/ui/components/input";
import { Textarea } from "@sunai/ui/components/textarea";
import {
	Empty,
	EmptyDescription,
	EmptyHeader,
	EmptyMedia,
	EmptyTitle,
} from "@sunai/ui/components/empty";
import { Icon } from "@sunai/ui/components/icon";
import { Skeleton } from "@sunai/ui/components/skeleton";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { toast } from "sonner";
import Upload from "@carbon/icons-react/es/Upload";
import { useTRPC } from "@/lib/trpc/client";

type PitchRow = {
	id: string;
	name: string;
	industry: string | null;
	callType: string | null;
	agent: string | null;
	language: string | null;
	active: boolean;
	createdAt: string | Date;
};

export function PitchesBoard() {
	const trpc = useTRPC();
	const queryClient = useQueryClient();
	const [name, setName] = useState("");
	const [rawJson, setRawJson] = useState("");

	const pitchesQuery = useQuery(trpc.inbound.pitches.queryOptions());
	const pitches = (pitchesQuery.data ?? []) as PitchRow[];

	const invalidate = () =>
		queryClient.invalidateQueries({
			predicate: (query) => JSON.stringify(query.queryKey).includes("pitches"),
		});

	const importMutation = useMutation(
		trpc.inbound.importPitch.mutationOptions({
			onSuccess: async () => {
				toast.success("Pitch imported");
				setName("");
				setRawJson("");
				await invalidate();
			},
			onError: (error) =>
				toast.error(error instanceof Error ? error.message : "Import failed"),
		}),
	);

	const toggleMutation = useMutation(
		trpc.inbound.setPitchActive.mutationOptions({
			onSuccess: async () => {
				await invalidate();
			},
			onError: (error) =>
				toast.error(error instanceof Error ? error.message : "Toggle failed"),
		}),
	);

	const deleteMutation = useMutation(
		trpc.inbound.deletePitch.mutationOptions({
			onSuccess: async () => {
				toast("Pitch deleted");
				await invalidate();
			},
			onError: (error) =>
				toast.error(error instanceof Error ? error.message : "Delete failed"),
		}),
	);

	const handleFile = (file: File | undefined) => {
		if (!file) return;
		setName(file.name.replace(/\.json$/i, ""));
		void file.text().then(setRawJson);
	};

	return (
		<div className="flex flex-col gap-8">
			<section className="flex max-w-2xl flex-col gap-3">
				<h2 className="text-sm font-medium">Import pitch</h2>
				<p className="text-xs text-muted-foreground">
					Upload a pitch JSON file (the inbound-script format:{" "}
					<code>metadata.call_type</code>, <code>script_structure.phases[]</code>).
					The payload is validated before it is stored; nothing is sent to
					customers automatically.
				</p>
				<div className="flex flex-wrap items-center gap-2">
					<Input
						value={name}
						onChange={(event) => setName(event.target.value)}
						placeholder="Pitch name"
						className="max-w-xs"
					/>
					<label className="inline-flex cursor-pointer items-center gap-1 text-sm text-primary hover:underline">
						<Icon icon={Upload} />
						Choose file
						<input
							type="file"
							accept="application/json,.json"
							className="hidden"
							onChange={(event) => handleFile(event.target.files?.[0])}
						/>
					</label>
				</div>
				<Textarea
					value={rawJson}
					onChange={(event) => setRawJson(event.target.value)}
					placeholder='{"metadata": {"call_type": "appointment_booking"}, ...}'
					className="h-40 font-mono text-xs"
				/>
				<div>
					<Button
						size="sm"
						disabled={!name.trim() || !rawJson.trim() || importMutation.isPending}
						onClick={() =>
							importMutation.mutate({ name: name.trim(), rawJson })
						}
					>
						Import pitch
					</Button>
				</div>
			</section>

			<section className="flex flex-col gap-2">
				<h2 className="text-sm font-medium">Imported pitches</h2>
				{pitchesQuery.isPending ? (
					<Skeleton className="h-24 w-full rounded-md" />
				) : pitchesQuery.isError ? (
					<Empty>
						<EmptyHeader>
							<EmptyTitle>Couldn&apos;t load pitches</EmptyTitle>
							<EmptyDescription>
								{pitchesQuery.error?.message ?? "Unknown error"}
							</EmptyDescription>
						</EmptyHeader>
					</Empty>
				) : pitches.length === 0 ? (
					<Empty>
						<EmptyHeader>
							<EmptyMedia variant="icon">
								<Icon icon={Upload} />
							</EmptyMedia>
							<EmptyTitle>No pitches imported</EmptyTitle>
							<EmptyDescription>
								Import an inbound script (e.g. from the 88 included RO scripts)
								or a custom pitch JSON. Activating one pitch deactivates the
								others in the same call type.
							</EmptyDescription>
						</EmptyHeader>
					</Empty>
				) : (
					<ul className="flex flex-col gap-2">
						{pitches.map((pitch) => (
							<li
								key={pitch.id}
								className="flex flex-wrap items-center justify-between gap-2 rounded-md border p-3"
							>
								<div className="min-w-0">
									<p className="truncate text-sm font-medium">{pitch.name}</p>
									<p className="text-xs text-muted-foreground">
										{[pitch.industry, pitch.callType, pitch.agent, pitch.language]
											.filter(Boolean)
											.join(" · ") || "no metadata"}
									</p>
								</div>
								<div className="flex shrink-0 items-center gap-2">
									<Button
										size="sm"
										variant={pitch.active ? "secondary" : "outline"}
										onClick={() =>
											toggleMutation.mutate({ id: pitch.id, active: !pitch.active })
										}
										disabled={toggleMutation.isPending}
									>
										{pitch.active ? "Active" : "Activate"}
									</Button>
									<Button
										size="sm"
										variant="ghost"
										onClick={() => deleteMutation.mutate({ id: pitch.id })}
										disabled={deleteMutation.isPending}
									>
										Delete
									</Button>
								</div>
							</li>
						))}
					</ul>
				)}
			</section>
		</div>
	);
}
