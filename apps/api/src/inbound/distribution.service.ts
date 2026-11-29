import {
	Injectable,
	NotFoundException,
	ServiceUnavailableException,
} from "@nestjs/common";
import type { Db } from "@sunai/db";
import { InjectDatabase } from "../database/database.constants";
import { chatCompletionWithFallback } from "./router/llm";

export const DISTRIBUTION_CHANNELS = [
	"linkedin",
	"email",
	"newsletter",
] as const;
export type DistributionChannel = (typeof DISTRIBUTION_CHANNELS)[number];

const CHANNEL_GUIDANCE: Record<DistributionChannel, string> = {
	linkedin:
		"a LinkedIn post: hook in the first line, 2-4 short paragraphs, no hashtags spam (max 3), ends with a question to drive comments. Under 200 words.",
	email:
		"a plain-text email to opted-in subscribers: clear subject line, short body, single call to action. Under 150 words.",
	newsletter:
		"a newsletter blurb: one-line summary, 2-3 sentence expansion, link placeholder [LINK]. Under 80 words.",
};

@Injectable()
export class DistributionService {
	constructor(@InjectDatabase() private readonly db: Db) {}

	async draft(docId: string, channels: DistributionChannel[]) {
		const doc = await this.db.knowledgeDoc.findUnique({
			where: { id: docId },
		});
		if (!doc || !doc.approved) {
			throw new NotFoundException("Approved knowledge doc not found");
		}

		const drafts: Partial<Record<DistributionChannel, string>> = {};
		for (const channel of channels) {
			const content = await chatCompletionWithFallback(
				[
					{
						role: "system",
						content: `You repurpose approved marketing content into channel-specific drafts. Write ${CHANNEL_GUIDANCE[channel]} Never invent facts, pricing, or claims beyond the source. Output plain text only.`,
					},
					{
						role: "user",
						content: JSON.stringify({
							source_title: doc.title,
							source_content: doc.content,
							channel,
						}),
					},
				],
				{ maxTokens: 600, timeoutMs: 120_000 },
			).catch(() => {
				throw new ServiceUnavailableException(
					`LLM unavailable for ${channel} draft`,
				);
			});
			drafts[channel] = content.content.trim();
		}

		return { docId: doc.id, title: doc.title, drafts };
	}
}
