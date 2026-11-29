import {
	BadRequestException,
	Injectable,
	NotFoundException,
} from "@nestjs/common";
import type { Db } from "@sunai/db";
import { z } from "zod";
import { InjectDatabase } from "../database/database.constants";

export const PitchPayloadSchema = z.object({
	metadata: z
		.object({
			industry: z.string().max(100).optional(),
			call_type: z.string().max(100).optional(),
			agent: z.string().max(100).optional(),
			language: z.string().max(10).optional(),
		})
		.passthrough()
		.optional(),
	script_structure: z
		.object({
			phases: z.array(
				z
					.object({
						id: z.string().max(100).optional(),
						title: z.string().max(200).optional(),
						objective: z.string().max(500).optional(),
						dialogue: z.array(z.string().max(4000)).optional(),
					})
					.passthrough(),
			),
		})
		.passthrough()
		.optional(),
});

export type PitchPayload = z.infer<typeof PitchPayloadSchema>;

export function parsePitchJson(raw: string): PitchPayload {
	let parsed: unknown;
	try {
		parsed = JSON.parse(raw);
	} catch (error) {
		throw new BadRequestException(
			`Pitch file is not valid JSON: ${error instanceof Error ? error.message : String(error)}`,
		);
	}
	const result = PitchPayloadSchema.safeParse(parsed);
	if (!result.success) {
		throw new BadRequestException(
			`Pitch file does not match the expected format: ${result.error.issues
				.map((issue) => `${issue.path.join(".") || "(root)"}: ${issue.message}`)
				.join("; ")}`,
		);
	}
	return result.data;
}

@Injectable()
export class PitchesService {
	constructor(@InjectDatabase() private readonly db: Db) {}

	async importPitch(name: string, rawJson: string) {
		const trimmedName = name.trim();
		if (!trimmedName) {
			throw new BadRequestException("Pitch name is required");
		}
		const payload = parsePitchJson(rawJson);
		return this.db.pitchDocument.create({
			data: {
				name: trimmedName,
				industry: payload.metadata?.industry ?? null,
				callType: payload.metadata?.call_type ?? null,
				agent: payload.metadata?.agent ?? null,
				language: payload.metadata?.language ?? null,
				json: payload as never,
			},
		});
	}

	async list() {
		return this.db.pitchDocument.findMany({
			orderBy: { createdAt: "desc" },
			select: {
				id: true,
				name: true,
				industry: true,
				callType: true,
				agent: true,
				language: true,
				active: true,
				createdAt: true,
			},
		});
	}

	async setActive(id: string, active: boolean) {
		const pitch = await this.db.pitchDocument.findUnique({ where: { id } });
		if (!pitch) throw new NotFoundException("Pitch not found");

		if (active && pitch.callType) {
			await this.db.pitchDocument.updateMany({
				where: { callType: pitch.callType, active: true, NOT: { id } },
				data: { active: false },
			});
		}

		return this.db.pitchDocument.update({
			where: { id },
			data: { active },
		});
	}

	async remove(id: string) {
		const pitch = await this.db.pitchDocument.findUnique({ where: { id } });
		if (!pitch) throw new NotFoundException("Pitch not found");
		await this.db.pitchDocument.delete({ where: { id } });
		return { deleted: true };
	}
}
