import Ajv2020 from "ajv/dist/2020.js";
import addFormats from "ajv-formats";
import { readFileSync, readdirSync } from "fs";
import { join, resolve } from "path";
import { fileURLToPath } from "url";

const __dirname = resolve(fileURLToPath(import.meta.url), "..");

const ajv = new Ajv2020({ strict: false });
addFormats(ajv);

const schemasDir = resolve(__dirname, "../../schemas/intake");

for (const file of readdirSync(schemasDir)) {
	if (file.endsWith(".schema.json")) {
		const schema = JSON.parse(readFileSync(join(schemasDir, file), "utf8"));
		ajv.addSchema(schema, schema.$id);
	}
}

export interface ValidationResult {
	valid: boolean;
	errors?: import("ajv").ErrorObject[];
}

export function validateIntake(
	schemaName: string,
	payload: unknown,
): ValidationResult {
	const schemaId = `https://kaicalls.github.io/intake-schemas/intake/v1/${schemaName}.schema.json`;
	const validate = ajv.getSchema(schemaId);
	if (!validate) {
		throw new Error(
			`Schema ${schemaName} not registered. Available: ${Object.keys(ajv.schemas).join(", ")}`,
		);
	}
	const valid = validate(payload);
	return { valid: !!valid, errors: validate.errors ?? undefined };
}

export function getRegisteredSchemas(): string[] {
	return Object.keys(ajv.schemas);
}
