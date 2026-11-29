const fs = require("fs");
const c = JSON.parse(fs.readFileSync("G:\\sunai\\apps\\agent\\data\\pitches\\inbound_scripts_json\\healthcare\\appointment_booking.json", "utf8"));
console.log("service:", c.example_payload.service);
console.log("timezone:", c.example_payload.requested_slot.timezone);
console.log("contact:", JSON.stringify(c.example_payload.contact));
