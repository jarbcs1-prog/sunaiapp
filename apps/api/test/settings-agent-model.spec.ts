import { beforeEach, describe, expect, mock, test } from "bun:test";
import { BadRequestException } from "@nestjs/common";
import { ModelCatalogService } from "../src/settings/model-catalog.service";
import { SettingsService } from "../src/settings/settings.service";

function makeDb(saved: { id: string | null }) {
	const upsert = mock(async (args: any) => {
		saved.id = args.create.agentModelId ?? null;
		return {};
	});
	const db = {
		appSetting: {
			findUnique: async () => ({
				agentModelId: saved.id,
				agentModelContextWindow: 128_000,
			}),
			findFirst: async () => ({ updatedAt: new Date() }),
			upsert,
		},
	};
	return { db: db as any, upsert };
}

describe("setAgentModel with unreachable AI Gateway", () => {
	const saved = { id: null as string | null };
	let service: SettingsService;

	beforeEach(() => {
		saved.id = null;
		process.env.OLLAMA_BASE_URL = "http://127.0.0.1:11434";
		process.env.OLLAMA_MODEL = "test-model";
		const catalog = {
			models: async () => null,
			find: async () => null,
		} as unknown as ModelCatalogService;
		service = new SettingsService(makeDb(saved).db, catalog);
	});

	test("saves a configured local model instead of throwing", async () => {
		const result = await service.setAgentModel("ollama/test-model");
		expect(saved.id).toBe("ollama/test-model");
		expect(result.selectedId).toBe("ollama/test-model");
	});

	test("still rejects an unknown model id", async () => {
		await expect(service.setAgentModel("nope/unknown")).rejects.toBeInstanceOf(
			BadRequestException,
		);
		expect(saved.id).toBeNull();
	});
});
