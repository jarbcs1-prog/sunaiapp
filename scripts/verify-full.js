const fs = require("fs");
const c = JSON.parse(fs.readFileSync("G:\\sunai\\apps\\agent\\data\\pitches\\inbound_scripts_json\\hospitality\\appointment_booking.json", "utf8"));
console.log("Full example_payload:");
console.log(JSON.stringify(c.example_payload, null, 2));
