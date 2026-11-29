import type { AgentReply } from "./inbound-agent.service";

export interface GroundingSource {
	title: string;
	excerpt: string;
}

export interface GuardrailResult {
	ok: boolean;
	flags: string[];
	reply: AgentReply;
}

const EMAIL_PATTERN = /[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}/gi;
const PHONE_PATTERN = /(\+?\d[\d\s().-]{7,}\d)/g;
const CARD_PATTERN = /\b(?:\d[ -]*?){13,19}\b/g;
const SSN_PATTERN = /\b\d{3}-\d{2}-\d{4}\b/g;

const PRICE_TOKEN = /([$€£])\s?\d[\d,.]*|\d+(?:\.\d+)?\s?%/g;

const COMMITMENT_TERMS = [
	"we'll",
	"we will",
	"immediately",
	"guarantee",
	"promise",
] as const;

const UNAPPROVED_SUPERLATIVES = [
	"guaranteed",
	"100%",
	"best",
	"cheapest",
	"always",
	"zero downtime",
	"never fails",
] as const;

function redact(text: string, patterns: RegExp[]): string {
	let result = text;
	for (const pattern of patterns) {
		pattern.lastIndex = 0;
		result = result.replace(pattern, "[redacted]");
	}
	return result;
}

export function checkOutput(
	reply: AgentReply,
	sources: GroundingSource[],
): GuardrailResult {
	const flags: string[] = [];
	const answer = reply.answer;

	for (const [name, pattern] of [
		["email", EMAIL_PATTERN],
		["phone", PHONE_PATTERN],
		["card", CARD_PATTERN],
		["ssn", SSN_PATTERN],
	] as const) {
		pattern.lastIndex = 0;
		if (pattern.test(answer)) {
			flags.push(`pii_${name}`);
		}
	}

	const sourceText = sources
		.map((source) => `${source.title} ${source.excerpt}`)
		.join(" ")
		.toLowerCase();

	PRICE_TOKEN.lastIndex = 0;
	for (const match of answer.matchAll(PRICE_TOKEN)) {
		const token = match[0].toLowerCase().replace(/\s+/g, "");
		if (!sourceText.includes(token)) {
			flags.push(`unsupported_claim:${match[0]}`);
		}
	}

	const lowerAnswer = answer.toLowerCase();
	for (const term of COMMITMENT_TERMS) {
		if (lowerAnswer.includes(term) && !sourceText.includes(term)) {
			flags.push(`unsupported_commitment:${term}`);
		}
	}

	for (const term of UNAPPROVED_SUPERLATIVES) {
		if (lowerAnswer.includes(term) && !sourceText.includes(term)) {
			flags.push(`unapproved_superlative:${term}`);
		}
	}

	const knownTitles = new Set(sources.map((source) => source.title));
	for (const citation of reply.citations) {
		if (citation.length > 0 && !knownTitles.has(citation)) {
			flags.push(`citation_not_in_context:${citation}`);
		}
	}

	let sanitized = answer;
	if (flags.some((flag) => flag.startsWith("pii_"))) {
		sanitized = redact(answer, [
			EMAIL_PATTERN,
			PHONE_PATTERN,
			CARD_PATTERN,
			SSN_PATTERN,
		]);
	}

	const hasBlockingFlag = flags.length > 0;
	return {
		ok: !hasBlockingFlag,
		flags,
		reply: {
			...reply,
			answer: sanitized,
			handoff_recommended: reply.handoff_recommended || flags.length > 0,
		},
	};
}
