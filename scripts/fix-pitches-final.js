const fs = require("fs");
const path = require("path");

const baseDir = path.join("G:", "sunai", "apps", "agent", "data", "pitches", "inbound_scripts_json");
const industries = fs.readdirSync(baseDir, { withFileTypes: true })
  .filter(d => d.isDirectory())
  .map(d => d.name);

const industryData = {
  agency: { name: "Ionuț Popescu", phone: "+40722123456", intent: "Întrebare generală despre servicii", email: "ionut.popescu@email.com", service: "Consultație generală", timezone: "Europe/Bucharest" },
  ecommerce: { name: "Elena Ionescu", phone: "+40731234567", intent: "Întrebare despre produs sau comandă", email: "elena.ionescu@email.com", service: "Demo produs e-commerce", timezone: "Europe/Bucharest" },
  education: { name: "Andrei Popa", phone: "+40742234567", intent: "Întrebare despre cursuri sau admitsie", email: "andrei.popa@email.com", service: "Consultație educațională", timezone: "Europe/Bucharest" },
  financial_services: { name: "Maria Stan", phone: "+40753234567", intent: "Întrebare despre servicii financiare", email: "maria.stan@email.com", service: "Consultație financiară", timezone: "Europe/Bucharest" },
  healthcare: { name: "Cristina Munteanu", phone: "+40764234567", intent: "Programare sau informații medicale", email: "cristina.munteanu@email.com", service: "Consultație medicală", timezone: "Europe/Bucharest" },
  home_services: { name: "Vasile Dobre", phone: "+40775234567", intent: "Cerere servicii pentru casă", email: "vasile.dobre@email.com", service: "Intervenție domiciliu", timezone: "Europe/Bucharest" },
  hospitality: { name: "Alexandra Rizea", phone: "+40786234567", intent: "Rezervare sau disponibilitate", email: "alexandra.rizea@email.com", service: "Rezervare cameră/masă", timezone: "Europe/Bucharest" },
  legal: { name: "Daniel Marinescu", phone: "+40797234567", intent: "Asistență juridică", email: "daniel.marinescu@email.com", service: "Consultație juridică", timezone: "Europe/Bucharest" },
  manufacturing: { name: "Gheorghe Ilie", phone: "+40721234568", intent: "Întrebare despre producție sau parteneriat", email: "gheorghe.ilie@email.com", service: "Consultație industrială", timezone: "Europe/Bucharest" },
  real_estate: { name: "Simona Radu", phone: "+40732234568", intent: "Căutare sau vânzare imobil", email: "simona.radu@email.com", service: "Vizionare proprietate", timezone: "Europe/Bucharest" },
  saas: { name: "Raluca Varga", phone: "+40743234568", intent: "Evaluare platformă SaaS", email: "raluca.varga@email.com", service: "Demo platformă SaaS", timezone: "Europe/Bucharest" },
};

let filesProcessed = 0;

for (const industryName of industries) {
  const data = industryData[industryName];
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

    // Fix example_payload with Romanian data
    if (json.example_payload && data) {
      json.example_payload.contact.name = data.name;
      json.example_payload.contact.phone = data.phone;
      json.example_payload.contact.intent = data.intent;
      json.example_payload.contact.email = data.email;
      modified = true;

      if (json.example_payload.intake) {
        json.example_payload.intake.contact.name = data.name;
        json.example_payload.intake.contact.phone = data.phone;
        json.example_payload.intake.contact.intent = data.intent;
        json.example_payload.intake.service = data.service;
        json.example_payload.intake.requested_slot.timezone = data.timezone;
        modified = true;
      }

      if (json.example_payload.notes) {
        for (const note of json.example_payload.notes) {
          note.title = "Rezumat apel";
          if (note.body === "Needs follow-up to determine specific requirements.") {
            note.body = "Are nevoie de urmărire pentru a determina cerințele specifice.";
          } else if (note.body === "Interested in Enterprise plan. Needs SSO and API access. Decision in 2 weeks.") {
            note.body = "Interesată de planul Enterprise. Are nevoie de SSO și acces API. Decizie în 2 săptămâni.";
          } else if (note.body.match(/Pre-approved for/)) {
            note.body = "Pre-aprobat pentru 600.000 de lei. Dorește un cartier accesibil pe jos. Timpul: 60 de zile.";
          } else {
            note.body = "Înregistrare apel. Cerere de urmărire pentru detaliile specifice.";
          }
          modified = true;
        }
      }
    }

    // Fix remaining English dialogue lines
    if (json.script_structure && json.script_structure.phases) {
      for (const phase of json.script_structure.phases) {
        if (phase.dialogue) {
          for (let i = 0; i < phase.dialogue.length; i++) {
            let line = phase.dialogue[i];

            // Skip already-Romanian lines and phase-1 line 1 (greeting already set)
            if (phase.id === "phase-1" && i === 0) continue;

            // Check if line is still English-only
            const englishPatterns = [
              /Are you/i, /Do you/i, /What /i, /May I/i, /Is there/i,
              /Is this/i, /Could you/i, /Based on what/i, /I can explain/i,
              /Can you/i, /Have you/i, /Will you/i, /Would you/i
            ];

            const isEnglish = englishPatterns.some(p => p.test(line));

            if (isEnglish) {
              // Replace with generic Romanian based on phase
              if (phase.id === "phase-2") {
                line = '"Alex: "Vrei să îmi spuri mai multe despre situația ta și ce aștepți de la acest apel?"';
              } else if (phase.id === "phase-3") {
                line = '"Alex: "Pot explica procesul și să vă ajut cu următorul pas. Voi verifica detaliile cu echipa corespunzătoare."';
              } else if (phase.id === "phase-4") {
                line = '"Alex: "Există ceva specific despre care ar trebui să știm?"';
              } else if (phase.id === "phase-5") {
                line = '"Alex: "Ce altceva doriți înainte să încheiem?"';
              } else {
                line = '"Alex: "Cu ce vă pot ajuta?"';
              }
              phase.dialogue[i] = line;
              modified = true;
            }

            // Fix remaining bracket placeholders
            line = phase.dialogue[i];
            if (line.includes("[") || line.includes("]") || line.includes("{agency}")) {
              line = line.replace(/\[reformulați pe scurt motivul apelului\]/g, "motivul apelului");
              line = line.replace(/\[specific action\]/g, "acțiunea specifică");
              line = line.replace(/\[repetă cererea apelantului, detaliile relevante și acțiunea ulterioară convenită\]/g, "cererea dumneavoastră, detaliile relevante și acțiunea convenită");
              line = line.replace(/\[programa o întâlnire\/aranja o apelare înapoi\/vă pun în legătură cu echipa relevantă\/trimit informația solicitată\]/g, "programa o întâlnire/aranja o apelare înapoi/vă pun în legătură cu echipa relevantă/trimit informația solicitată");
              line = line.replace(/\[opțiune verificată A\]/g, "prima opțiune verificată");
              line = line.replace(/\[opțiune verificată B\]/g, "a doua opțiune verificată");
              line = line.replace(/\[appointment type\]/g, "tipul de programare");
              line = line.replace(/\[date\]/g, "data");
              line = line.replace(/\[time\]/g, "ora");
              line = line.replace(/\[location or contact method\]/g, "locația sau metoda de contact");
              line = line.replace(/\[name\]/g, "numele");
              line = line.replace(/\[referință verificată\]/g, "referința verificată");
              line = line.replace(/\[instrucțiuni de pregătire verificate\]/g, "instrucțiunile de pregătire verificate");
              line = line.replace(/\[proces de modificare sau anulare verificat\]/g, "procesul de modificare sau anulare verificat");
              line = line.replace(/{agency}/g, "Raw Ideas");
              // Fix double question marks
              line = line.replace(/\?\?+/g, "?");
              phase.dialogue[i] = line;
              modified = true;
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
