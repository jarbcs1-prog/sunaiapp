import "@sunai/env/load";

import { selectDefaultModel } from "@sunai/db/settings";
import { defineAgent, defineDynamic } from "eve";
import { capabilities } from "./lib/capabilities";
import {
  createLocalLanguageModel,
  localContextWindowTokens,
  localModelId,
} from "./lib/local-model";
import { selectedModel } from "./lib/model";
import { startVoicePump } from "./lib/voice-pump";

for (const capability of capabilities()) {
  console.log(
    `[agent] ${capability.enabled ? "on " : "off"}  ${capability.label} (${capability.env})`,
  );
}

const defaultModel = selectDefaultModel();
const localModel = createLocalLanguageModel();
startVoicePump();

if (localModel) {
  console.log(`[agent] model: local ${localModelId()}`);
} else {
  console.log(`[agent] model: gateway ${defaultModel.id}`);
}

const model = defineDynamic({
  fallback: localModel ?? defaultModel.id,
  events: { "session.started": () => selectedModel() },
});

export default defineAgent({
  model: model as Parameters<typeof defineAgent>[0]["model"],
  modelContextWindowTokens: localModel
    ? localContextWindowTokens()
    : defaultModel.contextWindowTokens,
});
