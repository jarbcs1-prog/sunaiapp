const fs = require("fs");
const c1 = JSON.parse(fs.readFileSync("G:\\sunai\\apps\\agent\\data\\pitches\\inbound_scripts_json\\ecommerce\\lead_qualification.json", "utf8"));
const c2 = JSON.parse(fs.readFileSync("G:\\sunai\\apps\\agent\\data\\pitches\\inbound_scripts_json\\ecommerce\\new_inquiry.json", "utf8"));
console.log("=== lead_qualification.json ===");
console.log(JSON.stringify(c1.example_payload, null, 2));
console.log("");
console.log("=== new_inquiry.json ===");
console.log(JSON.stringify(c2.example_payload, null, 2));
