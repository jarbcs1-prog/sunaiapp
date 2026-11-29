const fs = require("fs");
const path = require("path");

// Demo entities per industry - full Romanian business profiles
const demoEntities = {
	agency: {
		name: "Agentia de Publicitate VizualPro SRL",
		shortName: "VizualPro",
		address: "Strada Calea Victoriei nr. 14, etaj 3, sector 1, Bucuresti",
		phone: "+40722123456",
		email: "contact@vizualpro.ro",
		website: "www.vizualpro.ro",
		floors: 5,
		rooms: 12,
		services: ["identitate vizuala", "campagne publicitare", "social media", "design grafic", "branding"],
		details: "Agentie de publicitate cu 12 de birouri pe 5 etaje, specializata in identitate vizuala si campane publicitare pentru PME-uri din Bucuresti.",
	},
	ecommerce: {
		name: "Magazin Online RoShop SRL",
		shortName: "RoShop",
		address: "Strada Dorobantilor nr. 45, etaj 2, sector 1, Bucuresti",
		phone: "+40731234567",
		email: "comenzi@roshop.ro",
		website: "www.roshop.ro",
		floors: 3,
		rooms: 8,
		services: ["vanzare online", "livrare rapida", "retururi", "garantie", "asistenta clienti"],
		details: "Magazin online cu livrare la tara intreaga, specializat in electronice si electrocasnice, cu 8 de birouri de operatiuni pe 3 etaje.",
	},
	education: {
		name: "Scoli de Limbi Strraine LinguaVox SRL",
		shortName: "LinguaVox",
		address: "Bulevardul Magheru nr. 22, etaj 4, sector 1, Bucuresti",
		phone: "+40742234567",
		email: "secretariat@linguavox.ro",
		website: "www.linguavox.ro",
		floors: 4,
		rooms: 10,
		services: ["curse de limbi strraine", "pregatire examene", "traduceri", "interpretariat", "cursuri individuale"],
		details: "Scoli de limbi strraine cu 10 de sali de curs pe 4 etaje, cursuri de engleza, franceza, germanza si spaniola pentru adulti si copii.",
	},
	financial_services: {
		name: "Banca Privat Invest SA",
		shortName: "Privat Invest",
		address: "Piața Constitutiei nr. 1, etaj 12, sector 3, Bucuresti",
		phone: "+40753234567",
		email: "contact@privatinvest.ro",
		website: "www.privatinvest.ro",
		floors: 15,
		rooms: 25,
		services: ["conturi curente", "imprumuturi", "ipoteci", "asigurari", "investitii"],
		details: "Banca privata cu 25 de birouri pe 15 etaje, servicii financiare pentru persoane fizice si juridice, inclusiv imprumuturi si ipoteci.",
	},
	healthcare: {
		name: "Cabinet Medical Sanitas SRL",
		shortName: "Sanitas",
		address: "Strada Plantelor nr. 30, etaj 1, sector 3, Bucuresti",
		phone: "+40764234567",
		email: "programare@sanitas.ro",
		website: "www.sanitas.ro",
		floors: 2,
		rooms: 6,
		services: ["consultatii medicale", "analize", "imagistică", "reabilitare", "vaccinare"],
		details: "Cabinet medical cu 6 de cabinete de consultatie pe 2 etaje, servicii de medicina de familie, analize de laborator si imagistica.",
	},
	home_services: {
		name: "Servicii Casa RapidRepar SRL",
		shortName: "RapidRepar",
		address: "Strada Industriilor nr. 78, etajul parter, sector 6, Bucuresti",
		phone: "+40775234567",
		email: "contact@rapidrepar.ro",
		website: "www.rapidrepar.ro",
		floors: 1,
		rooms: 4,
		services: ["instalatii incalzire", "reparatii electrocasnice", "servicii electrician", "servicii instaltator", "menanta"],
		details: "Servicii de intretinere si reparatii pentru case si apartamente, echipa de 4 specialisti, interventii rapide in tot Bucurestiul.",
	},
	hospitality: {
		name: "Hotel Cișmigiu SRL",
		shortName: "Cișmigiu",
		address: "Bulevardul Regina Elisabeta nr. 5, sector 3, Bucuresti",
		phone: "+40786234567",
		email: "receptie@cismigiu.ro",
		website: "www.hotelcismigiu.ro",
		floors: 6,
		rooms: 45,
		services: ["cazare", "mic dejun", "serviciu in camera", "sala de conferinte", "parcare"],
		details: "Hotel de 45 de camere pe 6 etaje, in centrul Bucurestiului, aproape de parc Cismigiu, cu sala de conferinte si serviciu in camera 24/7.",
		roomDetails: [
			"Camera 105 la etajul 1, cu vedere la parc",
			"Camera 214 la etajul 2, cu pat dublu",
			"Camera 308 la etajul 3, suită nuntă",
			"Camera 412 la etajul 4, cu vedere la oraș",
			"Camera 520 la etajul 5, accesibil persoanele cu dizabilități",
			"Camera 601 la etajul 6, suite presidentială cu terasă",
		],
	},
	legal: {
		name: "Cabinet de Avocati Justitia SRL",
		shortName: "Justitia",
		address: "Strada Franceza nr. 18, etaj 5, sector 3, Bucuresti",
		phone: "+40797234567",
		email: "contact@justitia.ro",
		website: "www.justitia.ro",
		floors: 5,
		rooms: 9,
		services: ["consultatie juridica", "litigiu civil", "litigiu penal", "contracte", "divorturi"],
		details: "Cabinet de avocati cu 9 de birouri pe 5 etaje, servicii juridice pentru persoane fizice si firme, inclusiv litigii civile si penale.",
	},
	manufacturing: {
		name: "Fabrica de Mecanica MetalPro SRL",
		shortName: "MetalPro",
		address: "Strada Industriilor nr. 200, sector 6, Bucuresti",
		phone: "+40721234568",
		email: "office@metalpro.ro",
		website: "www.metalpro.ro",
		floors: 2,
		rooms: 6,
		services: ["mecanica de precizie", "soudare", "fraisare", "tournere", "control calitate"],
		details: "Fabrica de mecanica cu 6 de birouri de birou pe 2 etaje, mecanica de precizie, soudare si control calitate pentru industria auto.",
	},
	real_estate: {
		name: "Agentie Imobiliare CityHome SRL",
		shortName: "CityHome",
		address: "Strada Aviatorilor nr. 33, etaj 4, sector 1, Bucuresti",
		phone: "+40732234568",
		email: "contact@cityhome.ro",
		website: "www.cityhome.ro",
		floors: 4,
		rooms: 10,
		services: ["vanzare apartamente", "inchiriere", "administrare imobile", "evaluare", "credit imobiliar"],
		details: "Agentie imobiliare cu 10 de birouri pe 4 etaje, vanzare si inchiriere apartamente si case in Bucuresti si judetul Ilfov.",
		propertyDetails: [
			"Apartament 3 camere, sector 1, 85 mp, etajul 2",
			"Apartament 2 camere, sector 3, 60 mp, parter",
			"Villa 4 camere, Pipera, 150 mp, curte",
			"Studio, sector 2, 35 mp, mobilat",
		],
	},
	saas: {
		name: "Platforma SaaS CloudFlow SRL",
		shortName: "CloudFlow",
		address: "Strada Polonă nr. 7, etaj 6, sector 1, Bucuresti",
		phone: "+40743234568",
		email: "sales@cloudflow.ro",
		website: "www.cloudflow.ro",
		floors: 6,
		rooms: 8,
		services: ["software ca serviciu", "hosting cloud", "API integrari", "analiza date", "asistenta tehnica"],
		details: "Platforma SaaS cu 8 de birouri pe 6 etaje, software ca serviciu pentru gestionarea afacerii, hosting cloud si integrari API.",
	},
};

// Save each entity as a JSON file
const entitiesDir = path.join("G:", "sunai", "apps", "agent", "data", "demo_entities");
if (!fs.existsSync(entitiesDir)) {
	fs.mkdirSync(entitiesDir, { recursive: true });
}

for (const [industryName, entity] of Object.entries(demoEntities)) {
	const entityFile = path.join(entitiesDir, industryName + ".json");
	fs.writeFileSync(entityFile, JSON.stringify(entity, null, 2) + "\n", "utf8");
	console.log("Saved entity: " + entityFile);
}

console.log("");
console.log("=== Demo entities created for " + Object.keys(demoEntities).length + " industries ===");
