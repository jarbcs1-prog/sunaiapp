const fs = require("fs");
const path = require("path");

const baseDir = path.join("G:", "sunai", "apps", "agent", "data", "pitches", "inbound_scripts_json");
const industries = fs.readdirSync(baseDir, { withFileTypes: true })
	.filter(d => d.isDirectory())
	.map(d => d.name);

// Industry-specific service translations for example_payload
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

let filesProcessed = 0;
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

		// 1. Fix HARDCODED_OPTION: phase-3 line 1 in appointment_booking.json
		if (
			parsed.script_structure &&
			parsed.script_structure.phases
		) {
			for (const phase of parsed.script_structure.phases) {
				if (phase.dialogue && phase.id === "phase-3") {
					for (let i = 0; i < phase.dialogue.length; i++) {
						const line = phase.dialogue[i];
						if (/prima opțiune verificată/i.test(line) || /a doua opțiune verificată/i.test(line)) {
							phase.dialogue[i] = `Alex: "Ce ați prefera, {prima opțiune verificată} sau {a doua opțiune verificată}?"`;
							modified = true;
							fixesApplied++;
							console.log("  FIXED HARDCODED_OPTION: " + industryName + "/" + jsonFile + " phase-3 line " + i);
						}
					}
				}
			}
		}

		// 2. Fix ENGLISH_EXAMPLE_DATA: service field and timezone
		if (parsed.example_payload) {
			const ep = parsed.example_payload;

			// Fix service field
			if (ep.service === "General consultation") {
				ep.service = industryService[industryName] || "Consultație generală";
				modified = true;
				fixesApplied++;
				console.log("  FIXED SERVICE: " + industryName + "/" + jsonFile + " → " + ep.service);
			}

			// Fix timezone
			if (ep.requested_slot && ep.requested_slot.timezone === "America/Chicago") {
				ep.requested_slot.timezone = "Europe/Bucharest";
				modified = true;
				fixesApplied++;
				console.log("  FIXED TIMEZONE: " + industryName + "/" + jsonFile + " → Europe/Bucharest");
			}
		}

		// 3. Fix ENGLISH_REMAINING: ecommerce new_inquiry.json phase-4 line 1
		if (
			parsed.script_structure &&
			parsed.script_structure.phases
		) {
			for (const phase of parsed.script_structure.phases) {
				if (phase.dialogue && phase.id === "phase-4") {
					for (let i = 0; i < phase.dialogue.length; i++) {
						const line = phase.dialogue[i];
						if (/Is your main concern/i.test(line)) {
							phase.dialogue[i] = `Alex: "Care este preocuparea dumneavoastră principală: disponibilitate, livrare, compatibilitate sau altceva?"`;
							modified = true;
							fixesApplied++;
							console.log("  FIXED ENGLISH_DIALOGUE: " + industryName + "/" + jsonFile + " phase-4 line " + i);
						}
					}
				}
			}
		}

		if (modified) {
			fs.writeFileSync(filePath, JSON.stringify(parsed, null, 2) + "\n", "utf8");
			filesProcessed++;
		}
	}
}

console.log("");
console.log("=== FIX RESULTS ===");
console.log("Files modified:", filesProcessed);
console.log("Total fixes applied:", fixesApplied);
