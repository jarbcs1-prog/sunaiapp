import {
	db,
	FactBand,
	FactStatus,
	VerificationMethod,
	VerificationResult,
} from "@sunai/db";
import { type Evidence, scoreEvidence } from "./evidence";
import { currentFocus } from "./focus";
import { isDerivedName, splitName } from "./names";
import { enqueueResolution, type ResolutionTask } from "./resolution";

const FIELDS = {
	name: { column: null },
	title: { column: "title" },
	linkedinUrl: { column: "linkedinUrl" },
	twitterUrl: { column: "twitterUrl" },
	githubUrl: { column: "githubUrl" },
	email: { column: null },
	phone: { column: null },
	referralPhone: { column: null },
	address: { column: null },
	employer: { column: null },
	seniority: { column: null },
	function: { column: null },
	location: { column: null },
	tenure: { column: null },
} as const;

export type FactField = keyof typeof FIELDS;

export const FACT_FIELDS = Object.keys(FIELDS) as FactField[];

export type RecordFactInput = {
	contactId: string;
	field: FactField;
	value: string;
	evidence: Evidence[];
	method: string;
	sourceUrl?: string;
	verifyMethod?: VerificationMethod | null;
	verifyResult?: VerificationResult | null;
	resolveBy?: string | null;
	challenge?: {
		kind: string;
		question: string;
		answer?: string | null;
		usable?: boolean;
	} | null;
};

export type RecordFactResult = {
	stored: boolean;
	applied: boolean;
	band: FactBand | null;
	score: number;
	rationale: string;
	reason?: string;
	resolutionQueued?: boolean;
	resolutionSkipped?: string;
};

export async function recordFact(
	input: RecordFactInput,
): Promise<RecordFactResult> {
	const { contactId, field, value } = input;
	const trimmed = value.trim();

	const scored = scoreEvidence(input.evidence);
	const base = {
		score: scored.score,
		band: scored.band,
		rationale: scored.rationale,
	};

	if (!trimmed) {
		return { ...base, stored: false, applied: false, reason: "Empty value." };
	}

	// A claim needs evidence to earn a band. A verification attempt does not: an
	// outcome of PENDING or NO_CHALLENGE_AVAILABLE is exactly the record that carries
	// no evidence and is still the thing worth keeping, because it is what stops the
	// next session from starting the same attempt over.
	const isAttempt = input.verifyResult != null;

	if (scored.band === null && !isAttempt) {
		return {
			...base,
			stored: false,
			applied: false,
			reason:
				"Below the floor for keeping — not stored. Find a source that identifies them or leave the field alone.",
		};
	}

	const contact = await db.contact.findUnique({
		where: { id: contactId },
		select: {
			id: true,
			email: true,
			firstName: true,
			lastName: true,
			title: true,
			linkedinUrl: true,
			twitterUrl: true,
			githubUrl: true,
		},
	});

	if (!contact) {
		return {
			...base,
			stored: false,
			applied: false,
			reason: "No such contact.",
		};
	}

	const existing = await db.contactFact.findMany({
		where: { contactId, field },
		select: { id: true, value: true, status: true },
	});

	if (
		existing.some(
			(fact) =>
				fact.status === FactStatus.DISMISSED && sameValue(fact.value, trimmed),
		)
	) {
		return {
			...base,
			stored: false,
			applied: false,
			reason:
				"A person has already dismissed this exact value. Do not offer it again.",
		};
	}

	const currentApplied = existing.find(
		(fact) => fact.status === FactStatus.APPLIED,
	);

	if (currentApplied && sameValue(currentApplied.value, trimmed)) {
		return {
			...base,
			stored: false,
			applied: false,
			reason: "Already on the record, from this same source. Nothing changed.",
		};
	}

	const column = FIELDS[field].column;

	if (
		humanOwns({ field, column, contact, hasAgentFact: Boolean(currentApplied) })
	) {
		return {
			...base,
			stored: false,
			applied: false,
			reason: `A person already filled in ${field}. That outranks anything found on the web.`,
		};
	}

	// An attempt stored without a band still needs one on the row: `band` is not
	// nullable. It lands at the floor and stays PROPOSED, which is correct — the
	// attempt is recorded, and the claim is still only a suggestion.
	const band = scored.band ?? FactBand.POSSIBLE;
	const applies = band === FactBand.VERIFIED;
	const sessionId = currentFocus().sessionId;
	// A holder rather than a plain variable: the assignment happens inside the
	// transaction callback, which control-flow analysis does not follow.
	const out: { resolution: ResolutionTask | null } = { resolution: null };

	await db.$transaction(async (tx) => {
		if (applies && currentApplied) {
			await tx.contactFact.update({
				where: { id: currentApplied.id },
				data: { status: FactStatus.SUPERSEDED, supersededAt: new Date() },
			});
		}

		const created = await tx.contactFact.create({
			data: {
				contactId,
				field,
				value: trimmed,
				score: scored.score,
				band: band,
				evidence: input.evidence as unknown as object,
				method: input.method,
				sourceUrl: input.sourceUrl ?? null,
				sessionId,
				status: applies ? FactStatus.APPLIED : FactStatus.PROPOSED,
				verifyMethod: input.verifyMethod ?? null,
				verifyResult: input.verifyResult ?? null,
				resolveBy: input.resolveBy ?? null,
			},
			select: { id: true },
		});

		// Recorded in the same transaction as the fact it resolves, so a challenge
		// can never be attached to a claim that was not written.
		if (input.challenge) {
			await tx.contactChallenge.create({
				data: {
					contactId,
					factId: created.id,
					kind: input.challenge.kind,
					question: input.challenge.question,
					answer: input.challenge.answer ?? null,
					usable: input.challenge.usable ?? false,
				},
			});
		}

		// resolveBy is only worth writing if something works it. Queueing it here,
		// inside the same transaction, is what stops it being a note an agent learns
		// to skip.
		if (input.resolveBy && input.resolveBy.trim()) {
			out.resolution = await enqueueResolution(tx, {
				contactId,
				factId: created.id,
				resolveBy: input.resolveBy.trim(),
			});
		}

		if (!applies) return;

		if (column) {
			await tx.contact.update({
				where: { id: contactId },
				data: { [column]: trimmed },
			});
		}

		if (field === "name") {
			const split = splitName(trimmed);
			if (split) {
				await tx.contact.update({
					where: { id: contactId },
					data: { firstName: split.firstName, lastName: split.lastName },
				});
			}
		}
	});

	return {
		...base,
		stored: true,
		applied: applies,
		resolutionQueued: out.resolution?.created ?? false,
		...(out.resolution?.skipped
			? { resolutionSkipped: out.resolution.skipped }
			: {}),
		reason: applies
			? undefined
			: "Kept as a proposal for a rep to accept or dismiss. This is a normal outcome, not a failure — do not try to raise the score.",
	};
}

export async function lastEmployerChange(contactId: string) {
	const [previous, current] = await Promise.all([
		db.contactFact.findFirst({
			where: { contactId, field: "employer", status: FactStatus.SUPERSEDED },
			orderBy: { supersededAt: "desc" },
			select: { value: true, supersededAt: true },
		}),
		db.contactFact.findFirst({
			where: { contactId, field: "employer", status: FactStatus.APPLIED },
			orderBy: { observedAt: "desc" },
			select: { value: true, observedAt: true, sourceUrl: true },
		}),
	]);

	if (!previous || !current || sameValue(previous.value, current.value)) {
		return null;
	}

	return {
		from: previous.value,
		to: current.value,
		observedAt: current.observedAt,
		sourceUrl: current.sourceUrl,
	};
}

export type BriefSections = {
	currentRole?: string;
	tenure?: string;
	previousRoles?: string[];
	seniority?: string;
	function?: string;
	location?: string;
};

export async function writeBrief(input: {
	contactId: string;
	narrative: string;
	sections: BriefSections;
	evidence: Evidence[];
	sourceUrl?: string;
}): Promise<{ written: boolean; score: number; reason?: string }> {
	const scored = scoreEvidence(input.evidence);

	if (scored.band === null) {
		return {
			written: false,
			score: scored.score,
			reason: "Nothing here is sourced well enough to put on the record.",
		};
	}

	const data = {
		narrative: input.narrative.trim(),
		sections: input.sections as unknown as object,
		score: scored.score,
		sourceUrl: input.sourceUrl ?? null,
		sessionId: currentFocus().sessionId,
		refreshedAt: new Date(),
	};

	await db.contactBrief.upsert({
		where: { contactId: input.contactId },
		create: { contactId: input.contactId, ...data },
		update: data,
	});

	return { written: true, score: scored.score };
}

function humanOwns({
	field,
	column,
	contact,
	hasAgentFact,
}: {
	field: FactField;
	column: string | null;
	contact: {
		email: string | null;
		firstName: string;
		lastName: string | null;
	} & Record<string, unknown>;
	hasAgentFact: boolean;
}): boolean {
	if (field === "name") {
		return !isDerivedName(contact.email, contact.firstName, contact.lastName);
	}

	if (!column || hasAgentFact) return false;

	return Boolean(contact[column]);
}

function sameValue(a: string, b: string): boolean {
	return a.trim().toLowerCase() === b.trim().toLowerCase();
}
