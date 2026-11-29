const fs = require("fs");
const c = JSON.parse(fs.readFileSync("G:\\sunai\\apps\\agent\\data\\pitches\\inbound_scripts_json\\agency\\appointment_booking.json", "utf8"));
const str = JSON.stringify(c);
const matches = str.match(/America\/[A-Za-z_]+/g);
console.log("America matches:", matches);
console.log("Contains America:", str.includes("America"));
