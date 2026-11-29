import { readdir, readFile } from "node:fs/promises";
import { join } from "node:path";
import { z } from "zod";
import { pitchesDir } from "../lib/data-dir";
import { defineTool } from "../lib/tool-factory";
import {
	activeDbPitchForCallType,
	dbPitchSegments,
	listDbPitches,
} from "../lib/db-pitches";

const PITCHES_DIR = pitchesDir();
const DEFAULT_LISTEN_MS = 8000;
const MIN_LISTEN_MS = 1000;
const MAX_LISTEN_MS = 30_000;
const PLACEHOLDER = /\{[^{}\n]{1,64}\}/g;

type ListedPitch = {
	id: string;
	name: string;
	segmentCount: number;
};

type PitchSegment = {
	id: string;
	text: string;
	listenAfter: boolean;
	listenMs: number;
	stage?: string;
};

type RefusalBranch = {
	id: string;
	trigger: string[];
	action: string;
	text: string;
	stage?: string;
	nextStage?: string;
	onMatch?: string;
};

type PitchFile = {
	stem: string;
	parsed: unknown;
	readError?: string;
};

function describe(error: unknown): string {
	return error instanceof Error ? error.message : String(error);
}

function asRecord(value: unknown): Record<string, unknown> | undefined {
	return typeof value === "object" && value !== null && !Array.isArray(value)
		? (value as Record<string, unknown>)
		: undefined;
}

function clampListenMs(value: unknown): number {
	if (typeof value !== "number" || !Number.isFinite(value)) {
		return DEFAULT_LISTEN_MS;
	}
	return Math.min(MAX_LISTEN_MS, Math.max(MIN_LISTEN_MS, Math.round(value)));
}

async function readPitchFiles(): Promise<PitchFile[]> {
	let names: string[];
	try {
		names = await readdir(PITCHES_DIR);
	} catch (error) {
		throw new Error(
			`The pitches directory could not be read: ${describe(error)}`,
		);
	}

	const files = names
		.filter((name) => name.toLowerCase().endsWith(".json"))
		.sort();

	return Promise.all(
		files.map(async (name) => {
			const stem = name.slice(0, -".json".length);
			try {
				const raw = await readFile(join(PITCHES_DIR, name), "utf8");
				return { stem, parsed: JSON.parse(raw) as unknown };
			} catch (error) {
				return { stem, parsed: undefined, readError: describe(error) };
			}
		}),
	);
}

function listPitches(files: PitchFile[]): ListedPitch[] {
	return files.map((file) => {
		const record = asRecord(file.parsed);
		const id =
			record && typeof record.id === "string" && record.id.length > 0
				? record.id
				: file.stem;
		const name =
			record && typeof record.name === "string" && record.name.length > 0
				? record.name
				: file.stem;
		const segments = record?.segments;
		const conversation = record?.conversation;
		return {
			id,
			name,
			segmentCount: Array.isArray(segments)
				? segments.length
				: Array.isArray(conversation)
					? conversation.length
					: 0,
		};
	});
}

function variablesOf(record: Record<string, unknown>): string[] {
	const variables = record.variables;
	if (!Array.isArray(variables)) {
		return ["firstName"];
	}
	const names = variables.filter(
		(value): value is string => typeof value === "string" && value.length > 0,
	);
	return names.includes("firstName") ? names : ["firstName", ...names];
}

const NAME_VARIABLES = new Set(["firstName", "lastName", "fullName"]);

function substitute(
	text: string,
	variables: string[],
	firstName: string,
	lastName: string,
	values?: Record<string, string>,
): { text: string; missing: string[] } {
	const fullName = [firstName, lastName]
		.map((part) => part.trim())
		.filter((part) => part.length > 0)
		.join(" ");
	const unsupplied = new Set<string>();
	let out = text
		.split("{firstName}")
		.join(firstName)
		.split("{lastName}")
		.join(lastName)
		.split("{fullName}")
		.join(fullName);
	for (const variable of variables) {
		if (NAME_VARIABLES.has(variable)) {
			continue;
		}
		const value = values?.[variable];
		if (value === undefined) {
			unsupplied.add(variable);
		}
		out = out.split(`{${variable}}`).join(value === undefined ? "" : value);
	}
	if (values) {
		for (const [key, value] of Object.entries(values)) {
			out = out.split(`{${key}}`).join(value);
		}
	}
	const missing: string[] = [];
	for (const match of out.matchAll(PLACEHOLDER)) {
		const key = match[0].slice(1, -1);
		if (!NAME_VARIABLES.has(key) && !missing.includes(key)) {
			missing.push(key);
		}
	}
	for (const key of unsupplied) {
		if (!missing.includes(key)) {
			missing.push(key);
		}
	}
	return { text: out, missing };
}

function entriesOf(value: unknown): Array<[string, string]> {
	const record = asRecord(value);
	if (record === undefined) {
		return [];
	}
	return Object.entries(record).filter(
		(entry): entry is [string, string] =>
			typeof entry[1] === "string" && entry[1].length > 0,
	);
}

function refusalBranchesOf(
	record: Record<string, unknown>,
): RefusalBranch[] | undefined {
	const branches = record.refusal_branches;
	if (!Array.isArray(branches)) {
		return undefined;
	}
	return branches.flatMap((entry) => {
		const branch = asRecord(entry);
		if (
			branch === undefined ||
			typeof branch.id !== "string" ||
			branch.id.length === 0 ||
			!Array.isArray(branch.trigger) ||
			typeof branch.action !== "string" ||
			typeof branch.text !== "string" ||
			branch.text.trim().length === 0
		) {
			return [];
		}
		const stage =
			typeof branch.stage === "string" && branch.stage.length > 0
				? branch.stage
				: undefined;
		const nextStage =
			typeof branch.nextStage === "string" && branch.nextStage.length > 0
				? branch.nextStage
				: undefined;
		const onMatch =
			typeof branch.on_match === "string" && branch.on_match.length > 0
				? branch.on_match
				: undefined;
		return [
			{
				id: branch.id,
				trigger: branch.trigger.filter(
					(value): value is string =>
						typeof value === "string" && value.length > 0,
				),
				action: branch.action,
				text: branch.text,
				...(stage === undefined ? {} : { stage }),
				...(nextStage === undefined ? {} : { nextStage }),
				...(onMatch === undefined ? {} : { onMatch }),
			},
		];
	});
}

function passthroughOf(record: Record<string, unknown>, key: string): unknown {
	const value = record[key];
	return value === undefined ? undefined : value;
}

function vapiOf(
	segments: PitchSegment[],
	extra?: {
		refusalBranches?: RefusalBranch[];
		consentRules?: unknown;
	},
): {
	messages: Array<{ role: string; content: string }>;
	refusalBranches?: RefusalBranch[];
	consentRules?: unknown;
} {
	return {
		messages: segments.map((segment) => ({
			role: "assistant",
			content: segment.text,
		})),
		...(extra?.refusalBranches === undefined
			? {}
			: { refusalBranches: extra.refusalBranches }),
		...(extra?.consentRules === undefined
			? {}
			: { consentRules: extra.consentRules }),
	};
}

export default defineTool({
	description:
		"Loads a stored call pitch so it does not have to be pasted into the prompt. Call it with no pitchId to list the available pitches. With a pitchId it returns the segments in order, each with the listenMs to hand to listen_on_call, with {firstName} placeholders already filled in from the contact's real first name. Versioned schemas are supported: legacy pitches expose segments[], policy pitches (scam-recovery-v2.1 shape) expose conversation[] plus refusal_branches, consent_rules, states and policy, with deployment placeholders filled from values. Never throws: an unknown id returns the list of pitches instead and a broken file comes back with a reason.",
	inputSchema: z.object({
		pitchId: z
			.string()
			.min(1)
			.optional()
			.describe(
				"The pitch to load, as returned in the pitch list. Omit it to list what is available.",
			),
		callType: z
			.string()
			.min(1)
			.optional()
			.describe(
				"When given without pitchId, returns the currently active database pitch for this call type (e.g. appointment_booking).",
			),
		firstName: z
			.string()
			.optional()
			.describe(
				"The contact's real first name, used for {firstName} in the pitch text. Omit it only when the name is unknown.",
			),
		lastName: z
			.string()
			.optional()
			.describe(
				"The contact's real last name, used for {lastName} and to build {fullName} in the pitch text. Omit it only when the name is unknown.",
			),
		values: z
			.record(z.string(), z.string())
			.optional()
			.describe(
				"Deployment values for pitch placeholders such as company_name, call_purpose, callback_window_1, callback_window_2, principal_name, verified_callback_number, verification_url, case_reference, principal_role, approved_case_description, approved_case_development and approved_source_description. Omitted keys are reported in missing instead of being cleared.",
			),
	}),
	async execute({ pitchId, firstName, lastName, values, callType }) {
		const requestedCallType = callType;
		let effectivePitchId = pitchId;
		const dbList = await listDbPitches();

		if (requestedCallType !== undefined && effectivePitchId === undefined) {
			const active = await activeDbPitchForCallType(requestedCallType);
			if (active) {
				effectivePitchId = active.id;
			}
		}

		if (
			effectivePitchId !== undefined &&
			dbList.some((pitch) => pitch.id === effectivePitchId)
		) {
			const dbPitch = await dbPitchSegments(effectivePitchId);
			if (dbPitch) {
				const substituted = dbPitch.segments.map((segment) => ({
					...segment,
					text: segment.text
						.split("{firstName}")
						.join(firstName?.trim() ?? "")
						.split("{lastName}")
						.join(lastName?.trim() ?? ""),
				}));
				return {
					pitchId: dbPitch.id,
					name: dbPitch.name,
					schema: dbPitch.schema,
					segmentCount: substituted.length,
					segments: substituted,
					...(callType ? { callType } : {}),
				};
			}
		}

		let files: PitchFile[];
		try {
			files = await readPitchFiles();
		} catch (error) {
			return {
				pitches: [...dbList],
				reason: describe(error),
			};
		}

		const pitches = [...listPitches(files), ...dbList];
		if (effectivePitchId === undefined) {
			return { pitches };
		}

		const match =
			files.find((file) => file.stem === pitchId) ??
			files.find((file) => {
				const record = asRecord(file.parsed);
				return record?.id === pitchId;
			});

		if (match === undefined) {
			return {
				pitches,
				note: `No pitch matched "${pitchId}"; these are the pitches that exist.`,
			};
		}

		if (match.readError !== undefined) {
			return {
				pitchId,
				reason: `The pitch file "${match.stem}.json" could not be read: ${match.readError}`,
				pitches,
			};
		}

		const record = asRecord(match.parsed);
		if (record === undefined) {
			return {
				pitchId,
				reason: `The pitch file "${match.stem}.json" is not a JSON object, so it has no segments to speak.`,
				pitches,
			};
		}

		const name =
			typeof record.name === "string" && record.name.length > 0
				? record.name
				: match.stem;

		const rawSegments = Array.isArray(record.segments)
			? { kind: "segments" as const, entries: record.segments }
			: Array.isArray(record.conversation)
				? { kind: "conversation" as const, entries: record.conversation }
				: undefined;
		if (rawSegments === undefined) {
			return {
				pitchId,
				name,
				reason: `The pitch "${name}" has neither a "segments" array nor a "conversation" array, so there is nothing to speak.`,
				pitches,
			};
		}
		if (rawSegments.entries.length === 0) {
			return {
				pitchId,
				name,
				reason: `The pitch "${name}" has no segments, so there is nothing to speak.`,
				pitches,
			};
		}

		const variables = variablesOf(record);
		const given = firstName?.trim() ?? "";
		const givenLastName = lastName?.trim() ?? "";
		const supplied =
			values !== undefined ? Object.fromEntries(entriesOf(values)) : undefined;
		const segments: PitchSegment[] = [];
		let missingName = false;
		let clearedOther = false;
		const missingRuntime: string[] = [];
		let missingLastName = false;

		for (const [index, entry] of rawSegments.entries.entries()) {
			const segment = asRecord(entry);
			const id =
				segment && typeof segment.id === "string" && segment.id.length > 0
					? segment.id
					: `s${index + 1}`;
			if (
				segment === undefined ||
				typeof segment.text !== "string" ||
				segment.text.trim().length === 0
			) {
				return {
					pitchId,
					name,
					reason: `Segment ${index + 1} ("${id}") of the pitch "${name}" has no "text" string, so the pitch cannot be spoken.`,
					pitches,
				};
			}
			for (const variable of variables) {
				if (!segment.text.includes(`{${variable}}`)) {
					continue;
				}
				if (variable === "firstName") {
					if (given.length === 0) {
						missingName = true;
					}
				} else if (variable === "lastName" || variable === "fullName") {
					if (givenLastName.length === 0) {
						missingLastName = true;
					}
				} else if (supplied?.[variable] === undefined) {
					clearedOther = true;
				}
			}

			const substituted =
				rawSegments.kind === "segments"
					? {
							text: substitute(
								segment.text,
								variables,
								given,
								givenLastName,
							).text.replace(PLACEHOLDER, ""),
							missing: [] as string[],
						}
					: substitute(segment.text, variables, given, givenLastName, supplied);
			for (const key of substituted.missing) {
				if (!missingRuntime.includes(key)) {
					missingRuntime.push(key);
				}
			}
			const segmentStage =
				segment && typeof segment.stage === "string" && segment.stage.length > 0
					? segment.stage
					: undefined;
			segments.push({
				id,
				text: substituted.text,
				listenAfter:
					typeof segment.listenAfter === "boolean" ? segment.listenAfter : true,
				listenMs: clampListenMs(segment.listenMs),
				...(segmentStage === undefined ? {} : { stage: segmentStage }),
			});
		}

		const note = missingName
			? clearedOther
				? "No first name was supplied, so {firstName} was replaced with an empty string and the other placeholders were cleared too because no value was given for them. Never read a placeholder aloud: leave the name out of the sentence instead."
				: "No first name was supplied, so {firstName} was replaced with an empty string. Never read a placeholder aloud: leave the name out of the sentence instead."
			: clearedOther
				? "Placeholders other than {firstName} were cleared because no value was supplied for them."
				: missingLastName
					? "No last name was supplied, so {fullName} was reduced to the first name alone. Never read a placeholder aloud: leave the name out of the sentence instead."
					: undefined;

		if (rawSegments.kind === "conversation") {
			const rawBranches = refusalBranchesOf(record);
			const resolvedBranches = rawBranches?.map((branch) => {
				const resolved = substitute(
					branch.text,
					variables,
					given,
					givenLastName,
					supplied,
				);
				for (const key of resolved.missing) {
					if (key !== "firstName" && !missingRuntime.includes(key)) {
						missingRuntime.push(key);
					}
				}
				return { ...branch, text: resolved.text };
			});
			const missing = missingRuntime.filter((key) => !NAME_VARIABLES.has(key));
			const consentRules = passthroughOf(record, "consent_rules");
			const stages: string[] = [];
			for (const candidate of [
				...segments.map((segment) => segment.stage),
				...(resolvedBranches ?? []).map((branch) => branch.stage),
			]) {
				if (candidate !== undefined && !stages.includes(candidate)) {
					stages.push(candidate);
				}
			}
			return {
				pitchId:
					typeof record.id === "string" && record.id.length > 0
						? record.id
						: match.stem,
				name,
				schema: "conversation",
				segmentCount: segments.length,
				segments,
				vapi: vapiOf(segments, {
					...(resolvedBranches === undefined
						? {}
						: { refusalBranches: resolvedBranches }),
					...(consentRules === undefined ? {} : { consentRules }),
				}),
				...(resolvedBranches === undefined
					? {}
					: { refusalBranches: resolvedBranches }),
				...(stages.length === 0
					? {}
					: {
							stages,
							stageNote:
								"These are the stages of this pitch. Branches tagged with a stage only match while listen_on_call is given that same stage, which is how two questions answered with the same word are told apart. Pass stage to listen_on_call on every turn, and when a match returns nextStage use that value for the following turn. A stage with no match means the words are understood but no approved answer was heard: re-ask that stage's question, do not guess.",
						}),
				...(record.consent_rules === undefined
					? {}
					: { consentRules: passthroughOf(record, "consent_rules") }),
				...(record.states === undefined
					? {}
					: { states: passthroughOf(record, "states") }),
				...(record.policy === undefined
					? {}
					: { policy: passthroughOf(record, "policy") }),
				...(missing.length === 0
					? {}
					: {
							missing,
							missingNote:
								"These placeholders have no deployment value, so the sentence around them reads as a gap. Do not read the gap aloud and do not invent a value. Either pass the value in values when you call load_pitch, or leave that whole sentence out of the call.",
						}),
				...(note === undefined ? {} : { note }),
			};
		}

		return {
			pitchId:
				typeof record.id === "string" && record.id.length > 0
					? record.id
					: match.stem,
			name,
			schema: "segments",
			segmentCount: segments.length,
			segments,
			vapi: vapiOf(segments),
			...(note === undefined ? {} : { note }),
		};
	},
});
