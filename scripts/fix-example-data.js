const fs = require("fs");
const path = require("path");

const baseDir = path.join("G:", "sunai", "apps", "agent", "data", "pitches", "inbound_scripts_json");
const industries = fs.readdirSync(baseDir, { withFileTypes: true })
	.filter(d => d.isDirectory())
	.map(d => d.name);

const industryService = {
	agency: "Consultație generală",
	ecommerce: "Consultație produs e-commerce",
	education: "Consultație educațională",
	financial_services: "Consultație financiară",
	healthcare: "Consultație medicală",
	home_services: "Intervenție domiciliu",
	hospitality: "Rezervare cameră/masă",
	legal: "Consultație juridică",
	manufacturing: "Consultație industrială",
	real_estate: "Vizionare proprietate",
	saas: "Demo platformă SaaS",
};

const serviceReplacements = {
	"Commercial chiller assessment": "Rezervare cameră/masă",
	"Property showing": "Vizionare proprietate",
	"SaaS platform demo": "Demo platformă SaaS",
	"General consultation": "Consultație generală",
};

let filesModified = 0;
let fixesApplied = 0;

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

		if (parsed.example_payload) {
			const ep = parsed.example_payload;

			// Fix timezone
			if (ep.requested_slot && ep.requested_slot.timezone && ep.requested_slot.timezone.startsWith("America/")) {
				ep.requested_slot.timezone = "Europe/Bucharest";
				modified = true;
				fixesApplied++;
				console.log("  FIXED TIMEZONE: " + industryName + "/" + jsonFile + " → Europe/Bucharest");
			}

			// Fix service field
			if (ep.service && serviceReplacements[ep.service]) {
				ep.service = serviceReplacements[ep.service];
				modified = true;
				fixesApplied++;
				console.log("  FIXED SERVICE: " + industryName + "/" + jsonFile + " → " + ep.service);
			}

			// Also fix intake.service if present
			if (ep.intake && ep.intake.service && serviceReplacements[ep.intake.service]) {
				ep.intake.service = serviceReplacements[ep.intake.service];
				modified = true;
				fixesApplied++;
				console.log("  FIXED INTAKE SERVICE: " + industryName + "/" + jsonFile + " → " + ep.intake.service);
			}
		}

		if (modified) {
			fs.writeFileSync(filePath, JSON.stringify(parsed, null, 2) + "\n", "utf8");
			filesModified++;
		}
	}
}

console.log("");
console.log("=== RESULTS ===");
console.log("Files modified:", filesModified);
console.log("Total fixes applied:", fixesApplied);
