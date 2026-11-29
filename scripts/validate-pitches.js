const fs = require("fs");
const path = require("path");

const baseDir = path.join("G:", "sunai", "apps", "agent", "data", "pitches", "inbound_scripts_json");
const industries = fs.readdirSync(baseDir, { withFileTypes: true })
  .filter(d => d.isDirectory())
  .map(d => d.name);

let totalFiles = 0;
let usPhoneCount = 0;
let englishDialogueCount = 0;
let invalidJson = 0;
let noRomanianGreeting = 0;

const englishPatterns = [
  /Are you/i, /Do you/i, /What /i, /May I/i, /Is there/i,
  /Is this/i, /Could you/i, /Based on what/i, /I can explain/i,
  /Can you/i, /Have you/i, /Will you/i, /Would you/i,
  /Are there/i, /don't want/i
];

for (const industryName of industries) {
  const industryDir = path.join(baseDir, industryName);
  const jsonFiles = fs.readdirSync(industryDir).filter(f => f.endsWith(".json"));

  for (const jsonFile of jsonFiles) {
    totalFiles++;
    const filePath = path.join(industryDir, jsonFile);
    let content;
    try { content = fs.readFileSync(filePath, "utf8"); } catch { invalidJson++; continue; }
    let parsed;
    try { parsed = JSON.parse(content); } catch { invalidJson++; continue; }

    const str = JSON.stringify(parsed);
    if (str.includes("+1555555")) usPhoneCount++;

    if (parsed.script_structure && parsed.script_structure.phases) {
      for (const phase of parsed.script_structure.phases) {
        if (phase.dialogue) {
          for (const line of phase.dialogue) {
            if (englishPatterns.some(p => p.test(line))) englishDialogueCount++;
          }
        }
      }
    }

    if (parsed.script_structure && parsed.script_structure.phases) {
      const p1 = parsed.script_structure.phases.find(p => p.id === "phase-1");
      if (p1 && p1.dialogue && p1.dialogue[0]) {
        if (!p1.dialogue[0].includes("recepcionera virtuală")) noRomanianGreeting++;
      }
    }
  }
}

console.log("Total files:", totalFiles);
console.log("Invalid JSON:", invalidJson);
console.log("Files with US phones:", usPhoneCount);
console.log("English dialogue lines:", englishDialogueCount);
console.log("Files without Romanian greeting:", noRomanianGreeting);
