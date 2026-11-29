const fs = require("fs");
const path = require("path");

const baseDir = path.join("G:", "sunai", "apps", "agent", "data", "pitches", "inbound_scripts_json");
const industries = fs.readdirSync(baseDir, { withFileTypes: true })
	.filter(d => d.isDirectory())
	.map(d => d.name);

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

		const str = JSON.stringify(parsed);

		// Check for US timezones
		if (/America\//i.test(str)) {
			console.log("US TZ: " + industryName + "/" + jsonFile);
			// Find where
			if (parsed.example_payload) {
				if (parsed.example_payload.requested_slot?.timezone?.includes("America")) {
					console.log("   example.requested_slot.timezone: " + parsed.example_payload.requested_slot.timezone);
				}
				if (parsed.example_payload.intake?.requested_slot?.timezone?.includes("America")) {
					console.log("   example.intake.requested_slot.timezone: " + parsed.example_payload.intake.requested_slot.timezone);
				}
			}
		}

		// Check for English names
		if (/(John Doe|James Wilson|Maria Rodriguez|Priya Desai)/i.test(str)) {
			console.log("US NAME: " + industryName + "/" + jsonFile);
		}
	}
}
