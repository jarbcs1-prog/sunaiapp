import { contextWindowForModel } from "@sunai/db/settings";
import { createOpenAICompatible } from "@ai-sdk/openai-compatible";
import {
	getConfiguredProviders,
	providerEndpoint,
	providerModel,
	type ProviderName,
} from "./providers";

const LOCAL_PROVIDERS: readonly ProviderName[] = [
	"ollama",
	"lmstudio",
	"kobold",
	"llamacpp",
];

export interface LocalLanguageModel {
	readonly specificationVersion: string;
	readonly provider: string;
	readonly modelId: string;
	doGenerate: (...args: never[]) => unknown;
	doStream: (...args: never[]) => unknown;
}

function openAiBaseUrl(endpoint: string): string {
	const trimmed = endpoint.replace(/\/+$/, "");
	return trimmed.endsWith("/v1") ? trimmed : `${trimmed}/v1`;
}

function bareModelId(modelId: string): string {
	const slash = modelId.indexOf("/");
	return slash === -1 ? modelId : modelId.slice(slash + 1);
}

function readProviderKey(name: ProviderName): string | undefined {
	if (name === "openrouter") return process.env.OPENROUTER_API_KEY?.trim();
	if (name === "opencode") return process.env.OPENCODE_API_KEY?.trim();
	return undefined;
}

export function contextWindowFor(modelId: string): number {
	return contextWindowForModel(modelId);
}

export function localModelId(): string | undefined {
	const local = getConfiguredProviders().find((p) =>
		LOCAL_PROVIDERS.includes(p.name),
	);
	return local?.modelId;
}

export function localContextWindowTokens(): number {
	const modelId = localModelId();
	return modelId ? contextWindowForModel(modelId) : 32768;
}

export function createLocalLanguageModel(): LocalLanguageModel | undefined {
	const configured = getConfiguredProviders();
	if (configured.length === 0) return undefined;

	for (const provider of configured) {
		const endpoint = providerEndpoint(provider.name);
		if (!endpoint) continue;

		const modelId = providerModel(provider.name) ?? bareModelId(provider.modelId);
		if (!modelId) continue;

		const isLocal = LOCAL_PROVIDERS.includes(provider.name);
		const apiKey = readProviderKey(provider.name) ?? (isLocal ? "local" : undefined);
		if (!apiKey) continue;

		return createOpenAICompatible({
			name: provider.name,
			baseURL: openAiBaseUrl(endpoint),
			apiKey,
			includeUsage: true,
		})(modelId);
	}

	return undefined;
}
