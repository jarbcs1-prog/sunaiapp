const fs = require("fs");
const path = require("path");

const baseDir = path.join("G:", "sunai", "apps", "agent", "data", "pitches", "inbound_scripts_json");
const industries = fs.readdirSync(baseDir, { withFileTypes: true })
	.filter(d => d.isDirectory())
	.map(d => d.name);

const englishPatterns = [
	/Are you making/i,
	/Are you enquiring/i,
	/Do you have the product/i,
	/What are you hoping/i,
	/Could you briefly describe/i,
	/Is there a deadline/i,
	/Are you contacting/i,
	/Are you calling to book/i,
	/Is there a particular practitioner/i,
	/Is this an administrative question/i,
	/Are you looking to buy/i,
	/Which location or area/i,
	/What property type/i,
	/May I ask you a couple/i,
	/Is your main concern/i,
	/I can explain the general process/i,
	/I don't want to guess/i,
	/Are there/i,
	/General inquiry|General consultation|Commercial chiller|Property showing|SaaS platform|MRI calibration|HVAC seasonal/i,
];

let totalFiles = 0;
let totalIssues = 0;
let usTimezones = 0;
let usPhones = 0;
let englishNames = 0;

for (const industryName of industries) {
	const industryDir = path.join(baseDir, industryName);
	const jsonFiles = fs.readdirSync(industryDir).filter(f => f.endsWith(".json"));

	for (const jsonFile of jsonFiles) {
		totalFiles++;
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
		if (/America\//i.test(str)) usTimezones++;

		// Check for US phones
		if (/\+1\d{10}/i.test(str)) usPhones++;

		// Check for English names
		if (/(John Doe|James Wilson|Maria Rodriguez|Priya Desai)/i.test(str)) englishNames++;

		// Check for English dialogue
		if (parsed.script_structure && parsed.script_structure.phases) {
			for (const phase of parsed.script_structure.phases) {
				if (phase.dialogue) {
					for (const line of phase.dialogue) {
						if (englishPatterns.some(p => p.test(line))) {
							totalIssues++;
							console.log("  [ENGLISH] " + industryName + "/" + jsonFile + " phase-" + phase.id + ": " + line.slice(0, 80));
						}
					}
				}
			}
		}
	}
}

console.log("=== FINAL AUDIT ===");
console.log("Total files:", totalFiles);
console.log("US timezones:", usTimezones);
console.log("US phones:", usPhones);
console.log("English names:", englishNames);
console.log("English dialogue issues:", totalIssues);
console.log("");
console.log(totalIssues === 0 && usTimezones === 0 && usPhones === 0 && englishNames === 0 ? "✅ ALL CLEAN - No issues found" : "⚠️ ISSUES REMAIN");
