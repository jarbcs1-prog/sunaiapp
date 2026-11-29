const fs = require("fs");
const path = require("path");

const baseDir = path.join("G:", "sunai", "apps", "agent", "data", "pitches", "inbound_scripts_json");
const entitiesDir = path.join("G:", "sunai", "apps", "agent", "data", "demo_entities");
const industries = fs.readdirSync(baseDir, { withFileTypes: true })
	.filter(d => d.isDirectory())
	.map(d => d.name);

// Load demo entities
const entities = {};
for (const industryName of industries) {
	const entityFile = path.join(entitiesDir, industryName + ".json");
	if (fs.existsSync(entityFile)) {
		entities[industryName] = JSON.parse(fs.readFileSync(entityFile, "utf8"));
	}
}

// Intent translations per industry/call_type
const callTypeIntents = {
	new_inquiry: {
		agency: "Întrebare despre servicii de publicitate",
		ecommerce: "Întrebare despre produs sau comandă",
		education: "Întrebare despre curse si admitere",
		financial_services: "Întrebare despre servicii financiare",
		healthcare: "Programare consultatie medicala",
		home_services: "Cerere servicii pentru casa",
		hospitality: "Rezervare sau disponibilitate",
		legal: "Asistenta juridica",
		manufacturing: "Intrebare despre producție",
		real_estate: "Cautare sau vanzare imobil",
		saas: "Evaluare platforma SaaS",
	},
	appointment_booking: {
		agency: "Programare consultatie branding",
		ecommerce: "Urmarire comanda",
		education: "Inregistrare curs limba",
		financial_services: "Deschidere cont bancar",
		healthcare: "Consultatie cu medicul",
		home_services: "Interventie reparatii",
		hospitality: "Rezervare camera",
		legal: "Consultatie juridica",
		manufacturing: "Comanda piese mecanice",
		real_estate: "Vizionare proprietate",
		saas: "Demo platforma SaaS",
	},
	complaint_recovery: {
		agency: "Reclamație despre campaignă",
		ecommerce: "Reclamație despre livrare",
		education: "Reclamație despre curs",
		financial_services: "Reclamație despre cont",
		healthcare: "Reclamație despre serviciu medical",
		home_services: "Reclamație despre intervenție",
		hospitality: "Reclamație despre cazare",
		legal: "Reclamație despre serviciu juridic",
		manufacturing: "Reclamație despre produs",
		real_estate: "Reclamație despre închiriere",
		saas: "Reclamație despre abonament",
	},
	existing_customer: {
		agency: "Actualizare campanță existentă",
		ecommerce: "Urmărire comandă existentă",
		education: "Întrebare despre cursul următor",
		financial_services: "Întrebare despre cont existent",
		healthcare: "Programare control medical",
		home_services: "Întrebare despre garanție",
		hospitality: "Modificare rezervare existentă",
		legal: "Întrebare despre dosar existent",
		manufacturing: "Întrebare despre comandă existentă",
		real_estate: "Întrebare despre proprietate existentă",
		saas: "Întrebare despre abonament existent",
	},
	lead_qualification: {
		agency: "Calificare lead nou",
		ecommerce: "Calificare client nou",
		education: "Calificare student nou",
		financial_services: "Calificare client financiar",
		healthcare: "Calificare pacient nou",
		home_services: "Calificare solicitant serviciu",
		hospitality: "Calificare oaspete nou",
		legal: "Calificare clienț nou",
		manufacturing: "Calificare partener nou",
		real_estate: "Calificare cumparator nou",
		saas: "Calificare utilizator nou",
	},
	pricing_request: {
		agency: "Oferta de pret publicitate",
		ecommerce: "Oferta de pret produs",
		education: "Taxa de curs",
		financial_services: "Oferta de pret serviciu financiar",
		healthcare: "Pret consultatie medicala",
		home_services: "Oferta de pret reparatii",
		hospitality: "Tarife camere",
		legal: "Honorare juridica",
		manufacturing: "Pret piese mecanice",
		real_estate: "Pret proprietate",
		saas: "Pret abonament SaaS",
	},
	service_consultation: {
		agency: "Consultatie branding",
		ecommerce: "Consultatie produs",
		education: "Consultatie educatie",
		financial_services: "Consultatie finantara",
		healthcare: "Consultatie medicala",
		home_services: "Consultatie servicii casa",
		hospitality: "Consultatie cazare",
		legal: "Consultatie juridica",
		manufacturing: "Consultatie industriala",
		real_estate: "Consultatie imobiliara",
		saas: "Consultatie SaaS",
	},
	after_hours_callback: {
		agency: "Apelare inapoi dupa program",
		ecommerce: "Apelare inapoi comanda",
		education: "Apelare inapoi curs",
		financial_services: "Apelare inapoi cont",
		healthcare: "Apelare inapoi consultatie",
		home_services: "Apelare inapoi reparatie",
		hospitality: "Apelare inapoi rezervare",
		legal: "Apelare inapoi dosar",
		manufacturing: "Apelare inapoi comanda",
		real_estate: "Apelare inapoi vizionare",
		saas: "Apelare inapoi demo",
	},
};

// Service descriptions per industry
const industryService = {
	agency: "Consultatie branding si publicitate",
	ecommerce: "Vanzare online electronice si electrocasnice",
	education: "Curse de limbi strraine",
	financial_services: "Servicii bancare si asigurari",
	healthcare: "Consultatii medicale si analize",
	home_services: "Reparatii si intretinere locuințe",
	hospitality: "Cazare si mic dejun",
	legal: "Consultatii si asistenta juridica",
	manufacturing: "Mecanica de precizie si productie",
	real_estate: "Vanzare si inchiriere imobile",
	saas: "Software ca serviciu si hosting cloud",
};

let filesModified = 0;
let fixesApplied = 0;

for (const industryName of industries) {
	const entity = entities[industryName];
	const industryDir = path.join(baseDir, industryName);
	const jsonFiles = fs.readdirSync(industryDir).filter(f => f.endsWith(".json")).sort();

	for (const jsonFile of jsonFiles) {
		const filePath = path.join(industryDir, jsonFile);
		let content;
		try {
			content = fs.readFileSync(filePath, "utf8");
		} catch (e) {
			continue;
		}

		let parsed;
		try {
			parsed = JSON.parse(content);
		} catch (e) {
			continue;
		}

		let modified = false;

		// Get call type from filename or metadata
		const callType = parsed.metadata?.call_type || jsonFile.replace(".json", "");

		// Get intent for this call type + industry
		const intentMap = callTypeIntents[callType];
		const intent = intentMap ? intentMap[industryName] : "Intrebare generala";

		// Update example_payload with entity data
		if (parsed.example_payload) {
			const ep = parsed.example_payload;

			// Update contact info
			if (ep.contact) {
				ep.contact.name = entity.name;
				ep.contact.phone = entity.phone;
				ep.contact.email = entity.email;
				ep.contact.intent = intent;
				modified = true;
				fixesApplied++;
			}

			// Update intake contact
			if (ep.intake && ep.intake.contact) {
				ep.intake.contact.name = entity.name;
				ep.intake.contact.phone = entity.phone;
				ep.intake.contact.intent = intent;
				modified = true;
				fixesApplied++;
			}

			// Update service
			if (ep.service) {
				ep.service = entity.service;
				modified = true;
				fixesApplied++;
			}
			if (ep.intake && ep.intake.service) {
				ep.intake.service = entity.service;
				modified = true;
				fixesApplied++;
			}

			// Update timezone
			if (ep.requested_slot && ep.requested_slot.timezone) {
				ep.requested_slot.timezone = "Europe/Bucharest";
				modified = true;
				fixesApplied++;
			}
			if (ep.intake && ep.intake.requested_slot && ep.intake.requested_slot.timezone) {
				ep.intake.requested_slot.timezone = "Europe/Bucharest";
				modified = true;
				fixesApplied++;
			}

			// Update notes
			if (ep.notes) {
				for (const note of ep.notes) {
					note.title = "Rezumat apel";
					if (note.body.includes("Needs follow-up") || note.body.includes("Are nevoie de")) {
						note.body = "Are nevoie de urmare pentru a detalia cererea clientului.";
						modified = true;
						fixesApplied++;
					} else if (note.body.includes("Interested in")) {
						note.body = "Interesat de serviciile companiei. Decision in 2 saptamani.";
						modified = true;
						fixesApplied++;
					} else if (note.body.includes("Pre-approved")) {
						note.body = "Pre-aprobat. Timp de livrare: 3 zile lucratoare.";
						modified = true;
						fixesApplied++;
					}
				}
			}
		}

		// Update CRM mapping labels to Romanian where they're customer-facing
		if (parsed.crm_mapping) {
			const cm = parsed.crm_mapping;
			const roLabels = {
				"Caller name/organization": "Nume apelant/organizatie",
				"Callback details.phone": "Telefon apelant",
				"Callback details.email": "Email apelant",
				"Caller intent": "Intenta apelant",
				"Callback details.preferred_method": "Metoda preferata de contact",
				"Qualification status": "Starea calificarii",
				"Outstanding questions": "Intrebari nerezolvate",
				"Agreed next action": "Actiunea urmatoare convenita",
				"Urgency": "Urgenta",
				"Promised timeframe": "Intervalul promís",
				"Primary and secondary intent": "Intenta primara si secundara",
				"Industry-specific details.source": "Sursa detaliilor specifice domeniului",
				"Need/requested outcome": "Rezultatul cerut/dorit",
				"Attendee name": "Numele participanta",
				"Attendee email": "Emailul participanta",
				"Alternate slots": "Sloturi alternative",
			};
			for (const [key, value] of Object.entries(cm)) {
				if (roLabels[value]) {
					cm[key] = roLabels[value];
					modified = true;
					fixesApplied++;
				}
			}
		}

		// Update dialogue lines - add variable placeholders for appointment_booking phase-3
		if (parsed.script_structure && parsed.script_structure.phases) {
			for (const phase of parsed.script_structure.phases) {
				if (phase.dialogue) {
					for (let i = 0; i < phase.dialogue.length; i++) {
						let line = phase.dialogue[i];

						// Fix hardcoded option references with variable placeholders
						if (/prima opțiune verificată/i.test(line) || /a doua opțiune verificată/i.test(line)) {
							line = `Alex: "Ce ați prefera, {prima opțiune verificată} sau {a doua opțiune verificată}?"`;
							phase.dialogue[i] = line;
							modified = true;
							fixesApplied++;
						}

						// Extract just the text content (remove "Alex: " prefix and quotes) for further processing
						let textContent = line;
						const textMatch = line.match(/^Alex:\s*"(.*)"$/);
						if (textMatch) {
							textContent = textMatch[1];
						}

						// Fix any remaining English dialogue
						const englishPatterns = [
							/Are you making/i,
							/Are you enquiring/i,
							/Do you have the product/i,
							/What are you hoping/i,
							/Could you briefly describe/i,
							/Is there a deadline/i,
							/Are you contacting/i,
							/Are you calling to book/i,
							/Is there a particular practitioner/i,
							/Is this an administrative question/i,
							/Are you looking to buy/i,
							/Which location or area/i,
							/What property type/i,
							/May I ask you a couple/i,
							/Is your main concern/i,
							/I can explain the general process/i,
							/I don't want to guess/i,
							/Are there/i,
						];

						const isEnglish = englishPatterns.some(p => p.test(textContent));

						if (isEnglish) {
							// Replace with generic Romanian based on phase
							let replacement;
							if (phase.id === "phase-2") {
								replacement = "Vrei să îmi spuri mai multe despre situația ta și ce aștepți de la acest apel?";
							} else if (phase.id === "phase-3") {
								replacement = "Pot explica procesul și să vă ajut cu următorul pas. Voi verifica detaliile cu echipa corespunzătoare.";
							} else if (phase.id === "phase-4") {
								replacement = "Există ceva specific despre care ar trebui să știm?";
							} else if (phase.id === "phase-5") {
								replacement = "Ce altceva doriți înainte să încheiem?";
							} else {
								replacement = "Cu ce vă pot ajuta?";
							}
							line = `Alex: "${replacement}"`;
							phase.dialogue[i] = line;
							modified = true;
							fixesApplied++;
						}

						// Fix double question marks
						line = line.replace(/\?\?+/g, "?");
						phase.dialogue[i] = line;
					}
				}
			}
		}

		if (modified) {
			fs.writeFileSync(filePath, JSON.stringify(parsed, null, 2) + "\n", "utf8");
			filesModified++;
		}
	}
}

console.log("");
console.log("=== FINE-TUNING RESULTS ===");
console.log("Files modified:", filesModified);
console.log("Total fixes applied:", fixesApplied);
console.log("Industries processed:", industries.length);
