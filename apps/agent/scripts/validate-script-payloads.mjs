import { readFileSync, readdirSync, statSync } from "fs";
import { join, resolve } from "path";
import { fileURLToPath } from "url";
import { validateIntake } from "../src/lib/intake-validator.js";

const __dirname = resolve(fileURLToPath(import.meta.url), "..");

const SCRIPTS_DIR = resolve(__dirname, "data/pitches/inbound_scripts_json");

let allValid = true;
let totalChecked = 0;

function walkDir(dir) {
	const files = readdirSync(dir);
	for (const file of files) {
		const fullPath = join(dir, file);
		const stat = statSync(fullPath);
		if (stat.isDirectory()) {
			walkDir(fullPath);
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

walkDir(SCRIPTS_DIR);

console.log(`\nTotal checked: ${totalChecked}`);
if (!allValid) {
	console.error("\nSome validations failed");
	process.exit(1);
} else {
	console.log("\n✅ All example payloads valid");
}
