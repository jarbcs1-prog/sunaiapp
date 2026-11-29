import { VerificationMethod, VerificationResult } from "@sunai/db";
import { z } from "zod";
import type { Evidence, EvidenceKind } from "../lib/evidence";
import { WEIGHTS } from "../lib/evidence";
import { FACT_FIELDS, type FactField, recordFact } from "../lib/facts";
import { focusOn } from "../lib/focus";
import { defineTool } from "../lib/tool-factory";

export default defineTool({
	description:
		"Record one claim about a contact — title, employer, a profile URL, seniority — together with the evidence for it. The evidence decides whether it is written to the record or offered to a rep as a suggestion. Never invent evidence you did not observe.",
	inputSchema: z.object({
		contactId: z.string(),
		field: z
			.enum(FACT_FIELDS as [FactField, ...FactField[]])
			.describe("Which fact about them this is."),
		value: z
			.string()
			.describe("The claim itself, exactly as the source states it."),
		evidence: z
			.array(
				z.object({
					kind: z
						.enum(Object.keys(WEIGHTS) as [EvidenceKind, ...EvidenceKind[]])
						.describe(
							"What kind of thing you saw. Use `contradiction` when two sources disagree.",
						),
					detail: z
						.string()
						.describe(
							"What it actually said, in one line a rep would understand.",
						),
					sourceUrl: z.string().optional(),
				}),
			)
			.describe(
				"Everything you observed. One entry per independent source. Leave empty only when you are recording a verification attempt rather than a claim — an attempt carries no evidence and is still worth keeping.",
			),
		method: z
			.string()
			.describe(
				'Where it came from: "linkedin.profile", "github.api", "crm.thread", "web".',
			),
		verifyMethod: z
			.enum(VerificationMethod)
			.optional()
			.describe(
				"How you confirmed it, as distinct from method, which says where the value came from. Set this only if you actually attempted confirmation.",
			),
		verifyResult: z
			.enum(VerificationResult)
			.optional()
			.describe(
				[
					"MATCH - the challenge was met and the claim holds.",
					"STALE - the person existed at this detail and no longer does. Ask whether they left a forwarding number, or who would know their new one.",
					"MISATTRIBUTED - the detail was never this person's; it belongs to a stranger, and there is nothing to ask them about the contact.",
					"UNKNOWN - you reached and spoke, and learned nothing usable.",
					"PENDING - contact established, nothing settled, a call was consumed.",
					"NEVER_ATTEMPTED - no attempt on record.",
					"IN_PROGRESS - an attempt is under way.",
					"NO_CHALLENGE_AVAILABLE - the record holds no email, phone or address that could be challenged. Record this rather than retrying.",
				].join(" "),
			),
		resolveBy: z
			.string()
			.optional()
			.describe(
				"The one action that would settle an unresolved claim. Without it a contradiction only relocates the work.",
			),
		challenge: z
			.object({
				kind: z
					.enum(["email-spelling", "phone-prefix", "detail-qa", "address-detail"])
					.describe(
						"email-spelling: ask them to spell their own address. phone-prefix: read a deliberately shortened number back and let them correct it. detail-qa: ask something only they could answer. address-detail: a detail of the address the record gets wrong.",
					),
				question: z
					.string()
					.describe("The question you actually asked, in the words you used."),
				answer: z.string().optional().describe("What came back."),
				usable: z
					.boolean()
					.optional()
					.describe(
						"Whether the answer resolved anything. A wrong party will often still answer something; it just settles nothing.",
					),
			})
			.optional(),
		sourceUrl: z
			.string()
			.optional()
			.describe("The page a rep should open to check."),
	}),
	async execute(input) {
		focusOn({ contactId: input.contactId });

		const result = await recordFact({
			contactId: input.contactId,
			field: input.field,
			value: input.value,
			evidence: input.evidence as Evidence[],
			method: input.method,
			sourceUrl: input.sourceUrl,
			verifyMethod: input.verifyMethod,
			verifyResult: input.verifyResult,
			resolveBy: input.resolveBy,
			challenge: input.challenge,
		});

		return {
			stored: result.stored,
			applied: result.applied,
			band: result.band,
			score: Number(result.score.toFixed(2)),
			rationale: result.rationale,
			...(input.verifyResult ? { verifyResult: input.verifyResult } : {}),
			...(input.challenge ? { challengeRecorded: true } : {}),
			...(result.resolutionQueued ? { resolutionQueued: true } : {}),
			...(result.resolutionSkipped ? { resolutionSkipped: result.resolutionSkipped } : {}),
			...(result.reason ? { reason: result.reason } : {}),
		};
	},
});
