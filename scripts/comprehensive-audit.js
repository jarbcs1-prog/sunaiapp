const fs = require("fs");
const path = require("path");

const baseDir = path.join("G:", "sunai", "apps", "agent", "data", "pitches", "inbound_scripts_json");
const industries = fs.readdirSync(baseDir, { withFileTypes: true })
	.filter(d => d.isDirectory())
	.map(d => d.name);

const allServices = new Set();
const allTimezones = new Set();
const allIntents = new Set();
const allContactNames = new Set();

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
			const ep = parsed.example_payload;
			if (ep.contact?.name) allContactNames.add(ep.contact.name);
			if (ep.contact?.phone) allContactNames.add(ep.contact.phone);
			if (ep.contact?.intent) allIntents.add(ep.contact.intent);
			if (ep.contact?.email) allContactNames.add(ep.contact.email);
			if (ep.service) allServices.add(ep.service);
			if (ep.intake?.service) allServices.add(ep.intake.service);
			if (ep.intake?.contact?.intent) allIntents.add(ep.intake.contact.intent);
			if (ep.requested_slot?.timezone) allTimezones.add(ep.requested_slot.timezone);
			if (ep.intake?.requested_slot?.timezone) allTimezones.add(ep.intake.requested_slot.timezone);
		}
	}
}

console.log("=== ALL SERVICES ===");
for (const s of [...allServices].sort()) {
	console.log("  " + s);
}
console.log("");
console.log("=== ALL TIMEZONES ===");
for (const t of [...allTimezones].sort()) {
	console.log("  " + t);
}
console.log("");
console.log("=== ALL CONTACT NAMES ===");
for (const n of [...allContactNames].sort()) {
	console.log("  " + n);
}
console.log("");
console.log("=== ALL INTACTS ===");
for (const i of [...allIntents].sort()) {
	console.log("  " + i);
}
