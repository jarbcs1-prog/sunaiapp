import { readFileSync, readdirSync, statSync } from "fs";
import { join, resolve } from "path";
import { fileURLToPath } from "url";
import { validateIntake } from "../src/lib/intake-validator.js";

const __dirname = resolve(fileURLToPath(import.meta.url), "..");

const EXAMPLES_DIR = resolve(__dirname, "../examples/intake");
const SCRIPTS_DIR = resolve(__dirname, "../data/pitches/inbound_scripts_json");

let allValid = true;
let totalChecked = 0;

function validateDir(dir, label) {
	const files = readdirSync(dir);
	for (const file of files) {
		const fullPath = join(dir, file);
		const stat = statSync(fullPath);
		if (stat.isDirectory()) {
			validateDir(fullPath, label);
		} else if (file.endsWith(".json")) {
			const content = JSON.parse(readFileSync(fullPath, "utf8"));
			if (content.intake_schema && content.example_payload) {
				totalChecked++;
				try {
					const result = validateIntake(
						content.intake_schema,
						content.example_payload,
					);
					const status = result.valid ? "✅" : "❌";
					console.log(
						`${status} ${content.metadata.industry}/${content.metadata.call_type} (${content.intake_schema})`,
					);
					if (!result.valid) {
						console.error(
							`  Errors: ${JSON.stringify(result.errors, null, 2)}`,
						);
						allValid = false;
					}
				} catch (err) {
					console.error(
						`❌ ${content.metadata.industry}/${content.metadata.call_type}: ${err.message}`,
					);
					allValid = false;
				}
			}
		}
	}
}

function validateExamples() {
	console.log("Validating example payloads...");
	const files = readdirSync(EXAMPLES_DIR).filter((f) => f.endsWith(".json"));
	for (const file of files) {
		const schemaName = file.replace(".valid.json", "");
		const payload = JSON.parse(readFileSync(join(EXAMPLES_DIR, file), "utf8"));
		totalChecked++;
		try {
			const result = validateIntake(schemaName, payload);
			const status = result.valid ? "✅" : "❌";
			console.log(`${status} examples/${file} (${schemaName})`);
			if (!result.valid) {
				console.error(`  Errors: ${JSON.stringify(result.errors, null, 2)}`);
				allValid = false;
			}
		} catch (err) {
			console.error(`❌ examples/${file}: ${err.message}`);
			allValid = false;
		}
	}
}

function main() {
	console.log("=== Intake Schema Validation ===\n");

	validateExamples();
	console.log("");
	validateDir(SCRIPTS_DIR, "scripts");

	console.log(`\nTotal checked: ${totalChecked}`);
	if (!allValid) {
		console.error("\n❌ Some validations failed");
		process.exit(1);
	} else {
		console.log("\n✅ All validations passed");
	}
}

main();
