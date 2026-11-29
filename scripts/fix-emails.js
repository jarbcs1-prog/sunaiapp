const fs = require("fs");
const path = require("path");

const baseDir = path.join("G:", "sunai", "apps", "agent", "data", "pitches", "inbound_scripts_json");
const industries = fs.readdirSync(baseDir, { withFileTypes: true })
	.filter(d => d.isDirectory())
	.map(d => d.name);

const industryEmail = {
	agency: "contact@vizualpro.ro",
	ecommerce: "comenzi@roshop.ro",
	education: "secretariat@linguavox.ro",
	financial_services: "contact@privatinvest.ro",
	healthcare: "programare@sanitas.ro",
	home_services: "contact@rapidrepar.ro",
	hospitality: "receptie@cismigiu.ro",
	legal: "contact@justitia.ro",
	manufacturing: "office@metalpro.ro",
	real_estate: "contact@cityhome.ro",
	saas: "sales@cloudflow.ro",
};

let filesModified = 0;
let fixesApplied = 0;

for (const industryName of industries) {
	const email = industryEmail[industryName];
	const industryDir = path.join(baseDir, industryName);
	const jsonFiles = fs.readdirSync(industryDir).filter(f => f.endsWith(".json")).sort();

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

		// Fix attendee.email and any email fields recursively
		function fixEmails(obj) {
			let localModified = false;
			if (typeof obj === "object" && obj !== null) {
				if (Array.isArray(obj)) {
					for (let i = 0; i < obj.length; i++) {
						if (fixEmails(obj[i])) localModified = true;
					}
				} else {
					for (const [key, value] of Object.entries(obj)) {
						if (key === "email" && typeof value === "string" && /@(grandresort|example|gmail|yahoo|hotmail|outlook)\./i.test(value)) {
							obj[key] = email;
							localModified = true;
							fixesApplied++;
							console.log("  FIXED EMAIL: " + industryName + "/" + jsonFile + " " + value + " → " + email);
						} else if (typeof value === "object" && value !== null) {
							if (fixEmails(value)) localModified = true;
						}
					}
				}
			}
			return localModified;
		}

		if (fixEmails(parsed)) {
			fs.writeFileSync(filePath, JSON.stringify(parsed, null, 2) + "\n", "utf8");
			filesModified++;
		}
	}
}

console.log("");
console.log("=== EMAIL FIX RESULTS ===");
console.log("Files modified:", filesModified);
console.log("Total fixes applied:", fixesApplied);
