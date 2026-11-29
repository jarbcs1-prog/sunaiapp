import { Injectable } from "@nestjs/common";
import type { Db } from "@sunai/db";
import { InjectDatabase } from "../database/database.constants";

export interface KnowledgeHit {
	id: string;
	title: string;
	sourceUri: string | null;
	excerpt: string;
	score: number;
}

const EXCERPT_LENGTH = 600;
const STOP_WORDS = new Set([
	"the",
	"and",
	"for",
	"with",
	"that",
	"this",
	"are",
	"you",
	"your",
	"can",
	"how",
	"what",
	"our",
	"about",
	"from",
	"have",
	"does",
	"into",
]);

function tokenize(text: string): string[] {
	return text
		.toLowerCase()
		.split(/[^a-z0-9]+/)
		.filter((t) => t.length > 2 && !STOP_WORDS.has(t));
}

@Injectable()
export class KnowledgeService {
	constructor(@InjectDatabase() private readonly db: Db) {}

	async search(query: string, limit = 3): Promise<KnowledgeHit[]> {
		const terms = tokenize(query);
		if (terms.length === 0) return [];

		const docs = await this.db.knowledgeDoc.findMany({
			where: { approved: true },
			select: {
				id: true,
				title: true,
				sourceUri: true,
				content: true,
				tags: true,
			},
		});

		const scored = docs
			.map((doc) => {
				const haystack =
					`${doc.title} ${doc.tags.join(" ")} ${doc.content}`.toLowerCase();
				const title = doc.title.toLowerCase();
				let score = 0;
				for (const term of terms) {
					if (title.includes(term)) score += 3;
					if (doc.tags.some((t) => t.toLowerCase().includes(term))) score += 2;
					const occurrences = haystack.split(term).length - 1;
					score += Math.min(occurrences, 5);
				}
				return { doc, score };
			})
			.filter(({ score }) => score > 0)
			.sort((a, b) => b.score - a.score)
			.slice(0, limit);

		return scored.map(({ doc, score }) => ({
			id: doc.id,
			title: doc.title,
			sourceUri: doc.sourceUri,
			excerpt: doc.content.slice(0, EXCERPT_LENGTH),
			score,
		}));
	}
}
