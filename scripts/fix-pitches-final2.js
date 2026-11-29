const fs = require("fs");
const path = require("path");

const baseDir = path.join("G:", "sunai", "apps", "agent", "data", "pitches", "inbound_scripts_json");
const industries = fs.readdirSync(baseDir, { withFileTypes: true })
  .filter(d => d.isDirectory())
  .map(d => d.name);

// Phase-specific dialogue variations (Romanian)
const phaseDialogue = {
  "phase-2": [
    "Vrei să îmi spuri mai multe despre situația ta și ce aștepți de la acest apel?",
    "Ce rezultate dorești să obțiți din această conversație?",
    "Există ceva particular despre care ar trebui să știu?",
    "Cum descriezi rezultatul pozitiv pe care doriți să îl vedeți după acest apel?"
  ],
  "phase-3": [
    "Pot explica procesul și să vă ajut cu următorul pas. Voi verifica detaliile cu echipa corespunzătoare.",
    "Pe baza ceea ce mi-ați spus, acestea sunt cele mai relevante opțiuni pentru situația dumneavoastră.",
    "Ați vrea să răspundeți la altceva despre proces înainte să aranjăm următorul pas?"
  ],
  "phase-4": [
    "Există ceva specific despre care ar trebui să știm?",
    "Există cerințe speciale de care ar trebui să știm?",
    "Cât de curând sperați să faceți următorul pas?",
    "Sunteți persoana care ia decizia sau va trebui să fie implicată cineva altcineva?"
  ],
  "phase-5": [
    "Ce altceva doriți înainte să încheiem?",
    "În baza informațiilor pe care mi le-ați dat, pasul următor ar fi cel mai util acțiunea specifică.",
    "Pot programa o întâlnire/aranja o apelare înapoi/vă pun în legătură cu echipa relevantă/trimit informația solicitată, sub reserva disponibilității.",
    "Permiteți-mi să confirm: cererea dumneavoastră, detaliile relevante și acțiunea convenită. Am înțeles corect?"
  ]
};

let filesProcessed = 0;

for (const industryName of industries) {
  const industryDir = path.join(baseDir, industryName);
  const jsonFiles = fs.readdirSync(industryDir).filter(f => f.endsWith(".json"));

  for (const jsonFile of jsonFiles) {
    const filePath = path.join(industryDir, jsonFile);
    let content;
    try {
      content = fs.readFileSync(filePath, "utf8");
    } catch (e) {
      continue;
    }

    let json;
    try {
      json = JSON.parse(content);
    } catch (e) {
      continue;
    }

    let modified = false;

    // Fix dialogue lines - extract text, translate/replace, re-wrap
    if (json.script_structure && json.script_structure.phases) {
      for (const phase of json.script_structure.phases) {
        if (phase.dialogue) {
          const phaseVariants = phaseDialogue[phase.id] || [];
          let variantIndex = 0;

          for (let i = 0; i < phase.dialogue.length; i++) {
            let line = phase.dialogue[i];

            // Fix double-quote nesting: "\"Alex: \"...\"" -> "Alex: \"...\""
            line = line.replace(/^"Alex: "(.*)"$/, '$1');
            line = line.replace(/^Alex: "(.*)"$/, '$1');
            line = line.replace(/^"(.*)"$/, '$1');

            // Skip phase-1 line 1 (already correct greeting)
            if (phase.id === "phase-1" && i === 0) continue;

            // Check if line still contains English
            const englishPatterns = [
              /Are you/i, /Do you/i, /What /i, /May I/i, /Is there/i,
              /Is this/i, /Could you/i, /Based on what/i, /I can explain/i,
              /Can you/i, /Have you/i, /Will you/i, /Would you/i,
              /Are there/i, /don't want/i, /don'\''t want/i
            ];

            const isEnglish = englishPatterns.some(p => p.test(line));

            if (isEnglish) {
              // Use phase-specific variant
              if (phaseVariants.length > 0) {
                line = phaseVariants[variantIndex % phaseVariants.length];
                variantIndex++;
              } else {
                line = "Cu ce vă pot ajuta?";
              }
              phase.dialogue[i] = `Alex: "${line}"`;
              modified = true;
            } else {
              // Ensure proper wrapping: Alex: "text"
              if (!line.startsWith('Alex: "')) {
                phase.dialogue[i] = `Alex: "${line}"`;
                modified = true;
              }
            }
          }
        }
      }
    }

    if (modified) {
      fs.writeFileSync(filePath, JSON.stringify(json, null, 2) + "\n", "utf8");
      filesProcessed++;
    }
  }
}

console.log(`Fixed ${filesProcessed} files`);
