const fs = require("fs");
function findMatches(obj, path = "", patterns) {
	if (typeof obj === "string") {
		for (const [name, pat] of Object.entries(patterns)) {
			if (pat.test(obj)) {
				console.log("  " + name + " at " + path + ": " + obj.slice(0, 100));
			}
		}
	} else if (Array.isArray(obj)) {
		obj.forEach((v, i) => findMatches(v, path + "[" + i + "]", patterns));
	} else if (typeof obj === "object" && obj !== null) {
		for (const [key, value] of Object.entries(obj)) {
			findMatches(value, path + "." + key, patterns);
		}
	}
}

const fs2 = require("fs");
const baseDir = "G:\\sunai\\apps\\agent\\data\\pitches\\inbound_scripts_json";
const files = [
	"healthcare/appointment_booking.json",
	"home_services/appointment_booking.json",
	"hospitality/appointment_booking.json",
	"real_estate/appointment_booking.json",
	"saas/appointment_booking.json",
];

const patterns = {
	"USTZ": /America\//i,
	"USNAME": /(John Doe|James Wilson|Maria Rodriguez|Priya Desai)/i,
};

for (const f of files) {
	const filePath = baseDir + "\\" + f;
	const c = JSON.parse(fs2.readFileSync(filePath, "utf8"));
	console.log("File: " + f);
	findMatches(c, "", patterns);
}
