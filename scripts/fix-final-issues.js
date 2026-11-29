const fs = require("fs");
const path = require("path");

const baseDir = path.join("G:", "sunai", "apps", "agent", "data", "pitches", "inbound_scripts_json");
const industries = fs.readdirSync(baseDir, { withFileTypes: true })
	.filter(d => d.isDirectory())
	.map(d => d.name);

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

const industryIntent = {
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
};

const industryContact = {
	agency: { name: "Agentia de Publicitate VizualPro SRL", phone: "+40722123456", email: "contact@vizualpro.ro" },
	ecommerce: { name: "Magazin Online RoShop SRL", phone: "+40731234567", email: "comenzi@roshop.ro" },
	education: { name: "Scoli de Limbi Strraine LinguaVox SRL", phone: "+40742234567", email: "secretariat@linguavox.ro" },
	financial_services: { name: "Banca Privat Invest SA", phone: "+40753234567", email: "contact@privatinvest.ro" },
	healthcare: { name: "Cabinet Medical Sanitas SRL", phone: "+40764234567", email: "programare@sanitas.ro" },
	home_services: { name: "Servicii Casa RapidRepar SRL", phone: "+40775234567", email: "contact@rapidrepar.ro" },
	hospitality: { name: "Hotel Cișmigiu SRL", phone: "+40786234567", email: "receptie@cismigiu.ro" },
	legal: { name: "Cabinet de Avocati Justitia SRL", phone: "+40797234567", email: "contact@justitia.ro" },
	manufacturing: { name: "Fabrica de Mecanica MetalPro SRL", phone: "+40721234568", email: "office@metalpro.ro" },
	real_estate: { name: "Agentie Imobiliare CityHome SRL", phone: "+40732234568", email: "contact@cityhome.ro" },
	saas: { name: "Platforma SaaS CloudFlow SRL", phone: "+40743234568", email: "sales@cloudflow.ro" },
};

let filesModified = 0;
let fixesApplied = 0;

for (const industryName of industries) {
	const entityContact = industryContact[industryName];
	const entityService = industryService[industryName];
	const entityIntent = industryIntent[industryName];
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

		// Helper to fix a nested example_payload object
		function fixExamplePayload(ep) {
			let localModified = false;
			if (ep.contact) {
				ep.contact.name = entityContact.name;
				ep.contact.phone = entityContact.phone;
				ep.contact.email = entityContact.email;
				ep.contact.intent = entityIntent;
				localModified = true;
				fixesApplied++;
			}
			if (ep.intake && ep.intake.contact) {
				ep.intake.contact.name = entityContact.name;
				ep.intake.contact.phone = entityContact.phone;
				ep.intake.contact.intent = entityIntent;
				localModified = true;
				fixesApplied++;
			}
			if (ep.service) {
				ep.service = entityService;
				localModified = true;
				fixesApplied++;
			}
			if (ep.intake && ep.intake.service) {
				ep.intake.service = entityService;
				localModified = true;
				fixesApplied++;
			}
			if (ep.requested_slot && ep.requested_slot.timezone && ep.requested_slot.timezone.startsWith("America/")) {
				ep.requested_slot.timezone = "Europe/Bucharest";
				localModified = true;
				fixesApplied++;
				console.log("  FIXED TZ: " + industryName + "/" + jsonFile + " example.requested_slot.timezone");
			}
			if (ep.intake && ep.intake.requested_slot && ep.intake.requested_slot.timezone && ep.intake.requested_slot.timezone.startsWith("America/")) {
				ep.intake.requested_slot.timezone = "Europe/Bucharest";
				localModified = true;
				fixesApplied++;
				console.log("  FIXED TZ: " + industryName + "/" + jsonFile + " example.intake.requested_slot.timezone");
			}
			if (ep.notes) {
				for (const note of ep.notes) {
					note.title = "Rezumat apel";
					if (note.body.includes("John") || note.body.includes("James") || note.body.includes("Maria Rodriguez") || note.body.includes("Priya Desai")) {
						note.body = "Are nevoie de urmare pentru a detalia cererea clientului.";
						localModified = true;
						fixesApplied++;
					}
					if (note.body === "Needs follow-up to determine specific requirements.") {
						note.body = "Are nevoie de urmare pentru a determina cerințele specifice.";
						localModified = true;
						fixesApplied++;
					}
				}
			}
			return localModified;
		}

		// Fix top-level example_payload
		if (parsed.example_payload) {
			if (fixExamplePayload(parsed.example_payload)) modified = true;
		}

		// Fix metadata.example_payload (nested)
		if (parsed.metadata && parsed.metadata.example_payload) {
			if (fixExamplePayload(parsed.metadata.example_payload)) modified = true;
		}

		if (modified) {
			fs.writeFileSync(filePath, JSON.stringify(parsed, null, 2) + "\n", "utf8");
			filesModified++;
		}
	}
}

console.log("");
console.log("=== FINAL FIX RESULTS ===");
console.log("Files modified:", filesModified);
console.log("Total fixes applied:", fixesApplied);
