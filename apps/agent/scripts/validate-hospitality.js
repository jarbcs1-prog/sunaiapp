const fs = require("fs");
const path = require("path");
const Ajv = require("ajv");

const configPath = path.join(__dirname, "..", "data", "hospitality.config.json");
const schemaPath = path.join(
	__dirname,
	"..",
	"..",
	"schemas",
	"intake",
	"hospitality.schema.json",
);

function main() {
	let config;
	let schema;
	try {
		config = JSON.parse(fs.readFileSync(configPath, "utf8"));
	} catch (err) {
		console.error(`[hospitality] failed to parse config: ${err.message}`);
		process.exit(1);
	}
	try {
		schema = JSON.parse(fs.readFileSync(schemaPath, "utf8"));
	} catch (err) {
		console.error(`[hospitality] failed to parse schema: ${err.message}`);
		process.exit(1);
	}

	const ajv = new Ajv({ allErrors: true, strict: false });
	const validate = ajv.compile(schema);
	const valid = validate(config);

	if (!valid) {
		console.error("[hospitality] config validation failed:");
		for (const error of validate.errors) {
			const path = error.instancePath || "(root)";
			console.error(`  - ${path}: ${error.message}`);
		}
		process.exit(1);
	}

	console.log("[hospitality] config validated successfully");
}

main();
