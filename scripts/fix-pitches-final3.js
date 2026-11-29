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

    // Fix example_payload inside metadata
    if (json.metadata && json.metadata.example_payload && data) {
      const ep = json.metadata.example_payload;
      ep.contact.name = data.name;
      ep.contact.phone = data.phone;
      ep.contact.intent = data.intent;
      ep.contact.email = data.email;
      modified = true;

      if (ep.intake) {
        ep.intake.contact.name = data.name;
        ep.intake.contact.phone = data.phone;
        ep.intake.contact.intent = data.intent;
        ep.intake.service = data.service;
        ep.intake.requested_slot.timezone = data.timezone;
        modified = true;
      }

      if (ep.notes) {
        for (const note of ep.notes) {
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

    // Also fix top-level example_payload if still has US data
    if (json.example_payload && data) {
      const ep = json.example_payload;
      if (ep.contact && ep.contact.phone === "+15555550000") {
        ep.contact.name = data.name;
        ep.contact.phone = data.phone;
        ep.contact.intent = data.intent;
        ep.contact.email = data.email;
        modified = true;
      }
      if (ep.intake && ep.intake.contact && ep.intake.contact.phone === "+15555550000") {
        ep.intake.contact.name = data.name;
        ep.intake.contact.phone = data.phone;
        ep.intake.contact.intent = data.intent;
        ep.intake.service = data.service;
        ep.intake.requested_slot.timezone = data.timezone;
        modified = true;
      }
      if (ep.notes) {
        for (const note of ep.notes) {
          if (note.body === "Needs follow-up to determine specific requirements.") {
            note.body = "Are nevoie de urmărire pentru a determina cerințele specifice.";
            modified = true;
          } else if (note.body === "Interested in Enterprise plan. Needs SSO and API access. Decision in 2 weeks.") {
            note.body = "Interesată de planul Enterprise. Are nevoie de SSO și acces API. Decizie în 2 săptămâni.";
            modified = true;
          } else if (note.body.match(/Pre-approved for/)) {
            note.body = "Pre-aprobat pentru 600.000 de lei. Dorește un cartier accesibil pe jos. Timpul: 60 de zile.";
            modified = true;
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
