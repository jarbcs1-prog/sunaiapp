import "@sunai/env/load";

export type RouterLlmProvider =
	| "ollama"
	| "lmstudio"
	| "llamacpp"
	| "kobold"
	| "custom"
	| "openrouter"
	| "opencode"
	| "deepseek";

export interface RouterLlmConfig {
	provider: RouterLlmProvider;
	endpoint: string;
	model: string;
	apiKey?: string;
}

function read(key: string): string | undefined {
	const value = process.env[key]?.trim();
	return value ? value : undefined;
}

function openAiBase(url: string): string {
	const trimmed = url.replace(/\/+$/, "");
	return trimmed.endsWith("/v1") ? trimmed : `${trimmed}/v1`;
}

const LOCAL_ORDER: Array<{
	provider: RouterLlmProvider;
	endpointEnv: string;
	defaultEndpoint: string;
	modelEnv: string;
}> = [
	{
		provider: "ollama",
		endpointEnv: "OLLAMA_BASE_URL",
		defaultEndpoint: "http://localhost:11434",
		modelEnv: "OLLAMA_MODEL",
	},
	{
		provider: "lmstudio",
		endpointEnv: "LMSTUDIO_BASE_URL",
		defaultEndpoint: "http://localhost:1234/v1",
		modelEnv: "LMSTUDIO_MODEL",
	},
	{
		provider: "llamacpp",
		endpointEnv: "LLAMA_CPP_BASE_URL",
		defaultEndpoint: "http://localhost:8080",
		modelEnv: "LLAMA_CPP_MODEL",
	},
	{
		provider: "kobold",
		endpointEnv: "KOBOLD_BASE_URL",
		defaultEndpoint: "http://localhost:5001",
		modelEnv: "KOBOLD_MODEL",
	},
];

export async function chatCompletion(
	config: RouterLlmConfig,
	messages: Array<{ role: string; content: string }>,
	options: { json?: boolean; timeoutMs?: number; maxTokens?: number } = {},
): Promise<string> {
	const controller = new AbortController();
	const timeout = setTimeout(
		() => controller.abort(),
		options.timeoutMs ?? 30_000,
	);
	try {
		const response = await fetch(`${config.endpoint}/chat/completions`, {
			method: "POST",
			signal: controller.signal,
			headers: {
				"content-type": "application/json",
				...(config.apiKey ? { authorization: `Bearer ${config.apiKey}` } : {}),
			},
			body: JSON.stringify({
				model: config.model,
				temperature: 0,
				...(options.maxTokens ? { max_tokens: options.maxTokens } : {}),
				...(options.json ? { response_format: { type: "json_object" } } : {}),
				messages,
			}),
		});
		if (!response.ok) {
			throw new Error(`LLM HTTP ${response.status}`);
		}
		const body = (await response.json()) as {
			choices?: Array<{ message?: { content?: string } }>;
		};
		const content = body.choices?.[0]?.message?.content;
		if (!content) throw new Error("LLM returned no content");
		return content;
	} finally {
		clearTimeout(timeout);
	}
}

export function resolveRouterLlmCandidates(): RouterLlmConfig[] {
	const candidates: RouterLlmConfig[] = [];

	for (const local of LOCAL_ORDER) {
		const endpoint = read(local.endpointEnv) ?? local.defaultEndpoint;
		const model = read(local.modelEnv);
		if (read(local.endpointEnv) && model) {
			candidates.push({
				provider: local.provider,
				endpoint: openAiBase(endpoint),
				model,
			});
		}
	}

	if (read("CUSTOM_BASE_URL") && read("CUSTOM_MODEL")) {
		candidates.push({
			provider: "custom",
			endpoint: openAiBase(read("CUSTOM_BASE_URL") as string),
			model: read("CUSTOM_MODEL") as string,
			apiKey: read("CUSTOM_API_KEY"),
		});
	}

	if (read("OPENROUTER_API_KEY")) {
		candidates.push({
			provider: "openrouter",
			endpoint: "https://openrouter.ai/api/v1",
			model: read("OPENROUTER_MODEL") ?? "openai/gpt-4o-mini",
			apiKey: read("OPENROUTER_API_KEY"),
		});
	}

	if (read("DEEPSEEK_API_KEY")) {
		candidates.push({
			provider: "deepseek",
			endpoint: "https://api.deepseek.com/v1",
			model: read("DEEPSEEK_MODEL") ?? "deepseek-chat",
			apiKey: read("DEEPSEEK_API_KEY"),
		});
	}

	if (
		read("OPENCODE_API_URL") &&
		read("OPENCODE_API_KEY") &&
		read("OPENCODE_MODEL")
	) {
		candidates.push({
			provider: "opencode",
			endpoint: openAiBase(read("OPENCODE_API_URL") as string),
			model: read("OPENCODE_MODEL") ?? "opencode/default",
			apiKey: read("OPENCODE_API_KEY"),
		});
	}

	return candidates;
}

export function resolveRouterLlm(): RouterLlmConfig | undefined {
	return resolveRouterLlmCandidates()[0];
}

export async function chatCompletionWithFallback(
	messages: Array<{ role: string; content: string }>,
	options: { json?: boolean; timeoutMs?: number; maxTokens?: number } = {},
): Promise<{ content: string; provider: RouterLlmProvider }> {
	const candidates = resolveRouterLlmCandidates();
	if (candidates.length === 0) {
		throw new Error("No LLM provider configured");
	}

	let lastError: Error | undefined;
	for (const candidate of candidates) {
		for (let attempt = 0; attempt < 2; attempt += 1) {
			try {
				const content = await chatCompletion(candidate, messages, options);
				return { content, provider: candidate.provider };
			} catch (error) {
				lastError = error instanceof Error ? error : new Error(String(error));
			}
		}
	}

	throw lastError ?? new Error("All LLM providers failed");
}
