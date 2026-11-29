import { Logger } from "@nestjs/common";
import { createApp } from "./create-app";
import Ajv from "ajv";
import * as fs from "node:fs";
import * as path from "node:path";

async function validateHospitalConfig() {
	const logger = new Logger("Bootstrap");
	const configPath = path.join(process.cwd(), "apps", "agent", "data", "hospital.config.json");
	const schemaPath = path.join(process.cwd(), "apps", "agent", "schemas", "intake", "hospital.schema.json");
	let config: unknown;
	let schema: unknown;
	try {
		config = JSON.parse(fs.readFileSync(configPath, "utf8"));
	} catch (err) {
		logger.error(`[hospital] failed to parse config: ${err instanceof Error ? err.message : String(err)}`);
		process.exit(1);
	}
	try {
		schema = JSON.parse(fs.readFileSync(schemaPath, "utf8"));
	} catch (err) {
		logger.error(`[hospital] failed to parse schema: ${err instanceof Error ? err.message : String(err)}`);
		process.exit(1);
	}
	const ajv = new Ajv({ allErrors: true, strict: false });
	const validate = ajv.compile(schema as any);
	const valid = validate(config);
	if (!valid) {
		logger.error("[hospital] config validation failed:");
		for (const error of validate.errors ?? []) {
			logger.error(`  - ${error.instancePath ?? "(root)"}: ${error.message}`);
		}
		process.exit(1);
	}
	logger.log("[hospital] config validated successfully");
}

async function bootstrap() {
	await validateHospitalConfig();
	const app = await createApp();
	app.enableShutdownHooks();

	const port = process.env.PORT ?? 3001;
	await app.listen(port);

	new Logger("Bootstrap").log({
		message: `API listening on http://localhost:${port}`,
		port: Number(port),
		environment: process.env.NODE_ENV ?? "development",
	});
}

void bootstrap().catch((error: unknown) => {
	new Logger("Bootstrap").fatal(
		{ message: "API failed to start" },
		error instanceof Error ? error.stack : String(error),
	);
	process.exit(1);
});
