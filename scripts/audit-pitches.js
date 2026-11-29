const fs = require("fs");
const path = require("path");

const baseDir = path.join("G:", "sunai", "apps", "agent", "data", "pitches", "inbound_scripts_json");
const industries = fs.readdirSync(baseDir, { withFileTypes: true })
	.filter(d => d.isDirectory())
	.map(d => d.name);

const results = {
	totalFiles: 0,
	issues: [],
	byIndustry: {}
};

const hardcodedOptionPatterns = [
	/prima opțiune verificată/i,
	/a doua opțiune verificată/i,
	/first verified option/i,
	/second verified option/i,
	/prima opțiune/i,
	/a doua opțiune/i,
];

const englishRemainingPatterns = [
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
];

for (const industryName of industries) {
	results.byIndustry[industryName] = { files: 0, issues: [] };
	const industryDir = path.join(baseDir, industryName);
	const jsonFiles = fs.readdirSync(industryDir).filter(f => f.endsWith(".json"));

	for (const jsonFile of jsonFiles) {
		results.totalFiles++;
		results.byIndustry[industryName].files++;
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
			results.issues.push({ file: filePath, type: "INVALID_JSON", detail: e.message });
			results.byIndustry[industryName].issues.push({ file: jsonFile, type: "INVALID_JSON", detail: e.message });
			continue;
		}

		// Check script_structure dialogue lines
		if (parsed.script_structure && parsed.script_structure.phases) {
			for (const phase of parsed.script_structure.phases) {
				if (phase.dialogue) {
					for (let i = 0; i < phase.dialogue.length; i++) {
						const line = phase.dialogue[i];

						// Check for hardcoded option references
						for (const pat of hardcodedOptionPatterns) {
							if (pat.test(line)) {
								results.issues.push({
									file: filePath,
									phase: phase.id,
									lineIndex: i,
									type: "HARDCODED_OPTION",
									detail: line,
								});
								results.byIndustry[industryName].issues.push({
									file: jsonFile,
									phase: phase.id,
									lineIndex: i,
									type: "HARDCODED_OPTION",
									detail: line,
								});
								break;
							}
						}

						// Check for remaining English
						for (const pat of englishRemainingPatterns) {
							if (pat.test(line)) {
								results.issues.push({
									file: filePath,
									phase: phase.id,
									lineIndex: i,
									type: "ENGLISH_REMAINING",
									detail: line,
								});
								results.byIndustry[industryName].issues.push({
									file: jsonFile,
									phase: phase.id,
									lineIndex: i,
									type: "ENGLISH_REMAINING",
									detail: line,
								});
								break;
							}
						}
					}
				}
			}
		}

		// Check example_payload for English intent descriptions
		if (parsed.example_payload) {
			const epStr = JSON.stringify(parsed.example_payload);
			if (/General inquiry|General consultation|Evaluating SaaS|Looking for 3BR|Book chiller/i.test(epStr)) {
				results.issues.push({
					file: filePath,
					type: "ENGLISH_EXAMPLE_DATA",
					detail: "English example payload data",
				});
				results.byIndustry[industryName].issues.push({
					file: jsonFile,
					type: "ENGLISH_EXAMPLE_DATA",
					detail: "English example payload data",
				});
			}
		}
	}
}

console.log("=== AUDIT RESULTS ===");
console.log("Total files:", results.totalFiles);
console.log("Total issues:", results.issues.length);
console.log("");
console.log("=== BY ISSUE TYPE ===");
const typeCounts = {};
for (const issue of results.issues) {
	typeCounts[issue.type] = (typeCounts[issue.type] || 0) + 1;
}
for (const [type, count] of Object.entries(typeCounts)) {
	console.log("  " + type + ": " + count);
}
console.log("");
console.log("=== BY INDUSTRY ===");
for (const [ind, data] of Object.entries(results.byIndustry)) {
	console.log("  " + ind + ": " + data.files + " files, " + data.issues.length + " issues");
}
console.log("");
console.log("=== ALL ISSUES ===");
for (const issue of results.issues) {
	console.log("  [" + issue.type + "] " + issue.file + (issue.phase ? " (" + issue.phase + ", line " + issue.lineIndex + ")" : "") + ": " + issue.detail.slice(0, 120));
}
