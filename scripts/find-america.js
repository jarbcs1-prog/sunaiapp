const fs = require("fs");
function findAmerica(obj, path = "") {
	if (typeof obj === "string") {
		if (/America\//i.test(obj)) {
			console.log("  Found at " + path + ": " + obj);
		}
	} else if (Array.isArray(obj)) {
		obj.forEach((v, i) => findAmerica(v, path + "[" + i + "]"));
	} else if (typeof obj === "object" && obj !== null) {
		for (const [key, value] of Object.entries(obj)) {
			findAmerica(value, path + "." + key);
		}
	}
}

const c = JSON.parse(fs.readFileSync("G:\\sunai\\apps\\agent\\data\\pitches\\inbound_scripts_json\\agency\\appointment_booking.json", "utf8"));
console.log("File: agency/appointment_booking.json");
findAmerica(c);
