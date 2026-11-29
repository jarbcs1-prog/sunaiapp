const fs = require("fs");
const path = require("path");

const baseDir = path.join("G:", "sunai", "apps", "agent", "data", "pitches", "inbound_scripts_json");
const industries = fs.readdirSync(baseDir, { withFileTypes: true })
	.filter(d => d.isDirectory())
	.map(d => d.name);

console.log("=== PITCH CATALOG ===\n");

for (const industryName of industries) {
	const industryDir = path.join(baseDir, industryName);
	const jsonFiles = fs.readdirSync(industryDir).filter(f => f.endsWith(".json")).sort();
	
	console.log("INDUSTRY: " + industryName.toUpperCase());
	console.log("  Files: " + jsonFiles.length);
	
	for (const jsonFile of jsonFiles) {
		const filePath = path.join(industryDir, jsonFile);
		let content;
		try {
			content = fs.readFileSync(filePath, "utf8");
		} catch (e) {
			console.log("    ERROR reading: " + jsonFile);
			continue;
		}
		
		let parsed;
		try {
			parsed = JSON.parse(content);
		} catch (e) {
			console.log("    ERROR parsing: " + jsonFile + " - " + e.message);
			continue;
		}
		
		const meta = parsed.metadata || {};
		const phases = parsed.script_structure?.phases || [];
		const ep = parsed.example_payload || {};
		
		console.log("  - " + jsonFile);
		console.log("    call_type: " + (meta.call_type || "?"));
		console.log("    agent: " + (meta.agent || "?"));
		console.log("    language: " + (meta.language || "?"));
		console.log("    phases: " + phases.length + " (" + phases.map(p => p.id + ":" + (p.dialogue ? p.dialogue.length : 0)).join(", ") + ")");
		console.log("    contact: " + (ep.contact?.name || "?") + " | " + (ep.contact?.phone || "?"));
		console.log("    service: " + (ep.service || "?"));
		console.log("    timezone: " + (ep.requested_slot?.timezone || "?"));
		console.log("");
	}
}

console.log("=== END CATALOG ===");
