const fs = require("fs");
const path = require("path");

const baseDir = path.join("G:", "sunai", "apps", "agent", "data", "pitches", "inbound_scripts_json");
const industries = fs.readdirSync(baseDir, { withFileTypes: true })
	.filter(d => d.isDirectory())
	.map(d => d.name);

const romanianTimezone = "Europe/Bucharest";
let filesModified = 0;
let fixesApplied = 0;
const timezonesFound = new Set();

for (const industryName of industries) {
	const industryDir = path.join(baseDir, industryName);
	const jsonFiles = fs.readdirSync(industryDir).filter(f => f.endsWith(".json"));

	for (const jsonFile of jsonFiles) {
		const filePath = path.join(industryDir, jsonFile);
		let content;
		try {
			content = fs.readFileSync(filePath, "utf8");
		} catch (e) {
			continue;
		}

		let parsed;
		try {
			parsed = JSON.parse(content);
		} catch (e) {
			continue;
		}

		let modified = false;

		// Fix example_payload.requested_slot.timezone
		if (parsed.example_payload && parsed.example_payload.requested_slot) {
			const tz = parsed.example_payload.requested_slot.timezone;
			timezonesFound.add(tz);
			if (tz && tz !== romanianTimezone) {
				parsed.example_payload.requested_slot.timezone = romanianTimezone;
				modified = true;
				fixesApplied++;
				console.log("  FIXED TZ (example): " + industryName + "/" + jsonFile + " " + tz + " → " + romanianTimezone);
			}
		}

		// Fix intake.requested_slot.timezone
		if (parsed.example_payload && parsed.example_payload.intake && parsed.example_payload.intake.requested_slot) {
			const tz = parsed.example_payload.intake.requested_slot.timezone;
			timezonesFound.add(tz);
			if (tz && tz !== romanianTimezone) {
				parsed.example_payload.intake.requested_slot.timezone = romanianTimezone;
				modified = true;
				fixesApplied++;
				console.log("  FIXED TZ (intake): " + industryName + "/" + jsonFile + " " + tz + " → " + romanianTimezone);
			}
		}

		if (modified) {
			fs.writeFileSync(filePath, JSON.stringify(parsed, null, 2) + "\n", "utf8");
			filesModified++;
		}
	}
}

console.log("");
console.log("=== TIMEZONE FIX RESULTS ===");
console.log("Files modified:", filesModified);
console.log("Total fixes applied:", fixesApplied);
console.log("");
console.log("=== ALL TIMEZONES FOUND ===");
for (const tz of [...timezonesFound].sort()) {
	console.log("  " + tz);
}
