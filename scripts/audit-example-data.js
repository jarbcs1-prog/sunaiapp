const fs = require("fs");
const path = require("path");

const baseDir = path.join("G:", "sunai", "apps", "agent", "data", "pitches", "inbound_scripts_json");
const industries = fs.readdirSync(baseDir, { withFileTypes: true })
	.filter(d => d.isDirectory())
	.map(d => d.name);

const englishPatterns = [
	/America\/Chicago/i,
	/America\/New_York/i,
	/America\/Los_Angeles/i,
	/General consultation/i,
	/Commercial chiller assessment/i,
	/Property showing/i,
	/Chiller system assessment/i,
	/SaaS platform demo/i,
];

let issues = 0;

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

		if (parsed.example_payload) {
			const epStr = JSON.stringify(parsed.example_payload);
			for (const pat of englishPatterns) {
				if (pat.test(epStr)) {
					console.log("  [ENGLISH_DATA] " + industryName + "/" + jsonFile + ": matched " + pat);
					issues++;
				}
			}
		}
	}
}

console.log("\nTotal remaining English data issues: " + issues);
