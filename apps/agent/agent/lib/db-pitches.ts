import { z } from "zod";

const PhaseSchema = z.object({
	id: z.string().max(100).optional(),
	title: z.string().max(200).optional(),
	objective: z.string().max(500).optional(),
	dialogue: z.array(z.string().max(4000)).optional(),
});

export interface DbPitchSummary {
	id: string;
	name: string;
	callType: string | null;
	language: string | null;
	segmentCount: number;
}

export interface DbPitchSegment {
	id: string;
	text: string;
	listenAfter: boolean;
	listenMs: number;
	stage?: string;
}

interface PitchDb {
	pitchDocument: {
		findMany(args: unknown): Promise<unknown[]>;
		findFirst(args: unknown): Promise<unknown | null>;
		findUnique(args: unknown): Promise<unknown | null>;
	};
}

interface PitchRow {
	id: string;
	name: string;
	industry: string | null;
	callType: string | null;
	agent: string | null;
	language: string | null;
	active: boolean;
	json?: unknown;
}

async function pitchDb(): Promise<PitchDb | undefined> {
	try {
		const mod = await import("@sunai/db");
		const db = (mod as { db: unknown }).db;
		if (!db || typeof db !== "object") return undefined;
		return db as unknown as PitchDb;
	} catch {
		return undefined;
	}
}

function asPitchRows(value: unknown[]): PitchRow[] {
	return value.filter(
		(row): row is PitchRow =>
			typeof row === "object" &&
			row !== null &&
			typeof (row as PitchRow).id === "string",
	);
}

function phasesOf(
	record: Record<string, unknown> | undefined,
): Array<z.infer<typeof PhaseSchema>> {
	const structure = record?.script_structure as
		| Record<string, unknown>
		| undefined;
	const phases = structure?.phases;
	if (!Array.isArray(phases)) return [];
	return phases
		.map((entry) => PhaseSchema.safeParse(entry))
		.filter((result) => result.success)
		.map((result) => (result as { data: z.infer<typeof PhaseSchema> }).data);
}

export async function listDbPitches(): Promise<DbPitchSummary[]> {
	const db = await pitchDb();
	if (!db) return [];
	try {
		const rows = asPitchRows(
			await db.pitchDocument.findMany({
				select: {
					id: true,
					name: true,
					callType: true,
					language: true,
					active: true,
					industry: true,
					agent: true,
					json: true,
				},
				orderBy: { createdAt: "desc" },
				take: 100,
			}),
		);
		return rows.map((row) => {
			const record = row.json as Record<string, unknown> | undefined;
			return {
				id: row.id,
				name: `${row.name}${row.active ? " (active)" : ""}`,
				callType: row.callType,
				language: row.language,
				segmentCount: phasesOf(record).length,
			};
		});
	} catch {
		return [];
	}
}

export async function activeDbPitchForCallType(
	callType: string,
): Promise<PitchRow | undefined> {
	const db = await pitchDb();
	if (!db) return undefined;
	try {
		const row = await db.pitchDocument.findFirst({
			where: { callType, active: true },
			orderBy: { updatedAt: "desc" },
			select: {
				id: true,
				name: true,
				callType: true,
				language: true,
				active: true,
				industry: true,
				agent: true,
			},
		});
		return (row as PitchRow | null) ?? undefined;
	} catch {
		return undefined;
	}
}

export async function dbPitchSegments(
	pitchId: string,
): Promise<
	| {
			id: string;
			name: string;
			callType: string | null;
			language: string | null;
			schema: "phases";
			segmentCount: number;
			segments: DbPitchSegment[];
	  }
	| undefined
> {
	const db = await pitchDb();
	if (!db) return undefined;

	let row: PitchRow | null = null;
	try {
		const found = await db.pitchDocument.findUnique({
			where: { id: pitchId },
			select: {
				id: true,
				name: true,
				callType: true,
				language: true,
				json: true,
			},
		});
		row = (found as PitchRow | null) ?? null;
	} catch {
		return undefined;
	}
	if (!row || !row.json) return undefined;

	const phases = phasesOf(row.json as Record<string, unknown>);
	if (phases.length === 0) return undefined;

	const segments: DbPitchSegment[] = [];
	for (const [index, phase] of phases.entries()) {
		const text = (phase.dialogue ?? []).join("\n").trim();
		if (!text) continue;
		segments.push({
			id: phase.id ?? `phase-${index + 1}`,
			text,
			listenAfter: true,
			listenMs: 8000,
			...(phase.title ? { stage: phase.title } : {}),
		});
	}
	if (segments.length === 0) return undefined;

	return {
		id: row.id,
		name: row.name,
		callType: row.callType,
		language: row.language,
		schema: "phases",
		segmentCount: segments.length,
		segments,
	};
}
