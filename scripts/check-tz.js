const fs = require("fs");
const c = JSON.parse(fs.readFileSync("G:\\sunai\\apps\\agent\\data\\pitches\\inbound_scripts_json\\agency\\appointment_booking.json", "utf8"));
console.log(JSON.stringify(c.example_payload, null, 2));
