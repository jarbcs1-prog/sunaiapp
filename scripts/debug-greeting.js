const fs = require("fs");
const c = fs.readFileSync("G:\\sunai\\apps\\agent\\data\\pitches\\inbound_scripts_json\\hospitality\\new_inquiry.json", "utf8");
const j = JSON.parse(c);
const p1 = j.script_structure.phases.find(p => p.id === "phase-1");
console.log("Greeting:", p1.dialogue[0]);
console.log("Contains recep:", p1.dialogue[0].includes("recepcionera virtuală"));
console.log("Contains Sunai:", p1.dialogue[0].includes("Sunai"));
