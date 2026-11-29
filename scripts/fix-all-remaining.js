const fs = require("fs");
const path = require("path");

const baseDir = path.join("G:", "sunai", "apps", "agent", "data", "pitches", "inbound_scripts_json");
const industries = fs.readdirSync(baseDir, { withFileTypes: true })
	.filter(d => d.isDirectory())
	.map(d => d.name);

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

// Recursively fix all timezone and name fields in any object
function fixObject(obj, entityContact, industryName) {
	let modified = false;

	if (typeof obj === "string") {
		return { value: obj, modified: false };
	}

	if (Array.isArray(obj)) {
		let arrModified = false;
		for (let i = 0; i < obj.length; i++) {
			const result = fixObject(obj[i], entityContact, industryName);
			if (result.modified) {
				obj[i] = result.value;
				arrModified = true;
			}
		}
		return { value: obj, modified: arrModified };
	}

	if (typeof obj === "object" && obj !== null) {
		for (const [key, value] of Object.entries(obj)) {
			// Fix timezone fields
			if (key === "timezone" && typeof value === "string" && value.startsWith("America/")) {
				obj[key] = "Europe/Bucharest";
				modified = true;
				console.log("  FIXED TZ at ." + key + ": " + value + " → Europe/Bucharest");
			}
			// Fix attendee name fields
			if (key === "name" && typeof value === "string" && /(John Doe|James Wilson|Maria Rodriguez|Priya Desai)/i.test(value)) {
				obj[key] = entityContact.name;
				modified = true;
				console.log("  FIXED NAME at ." + key + ": " + value + " → " + entityContact.name);
			}
			// Recurse into nested objects
			const result = fixObject(value, entityContact, industryName);
			if (result.modified) {
				obj[key] = result.value;
				modified = true;
			}
		}
	}

	return { value: obj, modified: modified };
}

let filesModified = 0;
let fixesApplied = 0;

for (const industryName of industries) {
	const entityContact = industryContact[industryName];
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

		const result = fixObject(parsed, entityContact, industryName);
		if (result.modified) {
			fs.writeFileSync(filePath, JSON.stringify(parsed, null, 2) + "\n", "utf8");
			filesModified++;
		}
	}
}

console.log("");
console.log("=== FINAL CLEANUP RESULTS ===");
console.log("Files modified:", filesModified);
console.log("Total fixes applied:", fixesApplied);
