const fs = require("fs");
const path = require("path");

const baseDir = path.join("G:", "sunai", "apps", "agent", "data", "pitches", "inbound_scripts_json");
const files = [
	"agency/appointment_booking.json",
	"ecommerce/appointment_booking.json",
	"ecommerce/lead_qualification.json",
	"ecommerce/new_inquiry.json",
	"education/appointment_booking.json",
	"financial_services/appointment_booking.json",
	"legal/appointment_booking.json",
	"manufacturing/appointment_booking.json",
];

for (const f of files) {
	const fp = path.join(baseDir, f);
	const c = JSON.parse(fs.readFileSync(fp, "utf8"));
	if (c.example_payload) {
		console.log("=== " + f + " ===");
		console.log(JSON.stringify(c.example_payload, null, 2));
		console.log("");
	}
}
