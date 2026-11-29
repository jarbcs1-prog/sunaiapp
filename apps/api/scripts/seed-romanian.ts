import { db } from "@sunai/db";

const DOCS = [
	{
		title: "Prezentare generală Sunai (RO)",
		sourceUri: "https://sunai.example.com/ro/prezentare",
		tags: ["produs", "prezentare", "funcționalități"],
		content:
			"Sunai este un CRM agentic pentru echipe B2B. Combină contacte, companii și pipeline-ul de deal-uri cu agenți AI care cercetează lead-urile, redactează mesaje și programează follow-up-uri. Modulele principale: contacte și companii, pipeline deal-uri, activități și timeline, sincronizare Gmail și Google Calendar, coadă de lucru pentru agenți cu aprobare umană pentru acțiuni riscante, jurnal de audit al fiecărei acțiuni. Implementare self-hosted cu PostgreSQL, autentificare prin Google SSO.",
	},
	{
		title: "Prețuri și planuri (RO)",
		sourceUri: "https://sunai.example.com/ro/pret",
		tags: ["prețuri", "planuri", "enterprise"],
		content:
			"Sunai are trei planuri. Starter: până la 3 utilizatori, CRM de bază, sincronizare Gmail. Growth: până la 15 utilizatori, pipeline deal-uri, activități, coadă agent cu aprobare umană. Enterprise: utilizatori nelimitați, SSO/SAML, export audit, onboarding dedicat, suport SLA, integrări personalizate. Prețurile Enterprise sunt personalizate și necesită discuție cu vânzările. Toate planurile includ opțiunea de host self-hosted pe PostgreSQL. Fără comision per înregistrare. Factură anuală preferată.",
	},
	{
		title: "Securitate, SSO și conformitate (RO)",
		sourceUri: "https://sunai.example.com/ro/securitate",
		tags: ["securitate", "sso", "gdpr", "conformitate"],
		content:
			"Sunai suportă Google SSO și SAML/OIDC pentru Enterprise. Datele sunt stocate în baza ta PostgreSQL; noi nu accesăm datele clienților. Fiecare acțiune a agenților este scrisă în jurnalul de audit. Acces pe bază de roluri în workspace. Export și ștergere de date conforme GDPR la cerere (legea 190/2018). Acțiunile agenților către clienți pot necesita aprobare umană. Criptare în tranzit și în repaus este responsabilitatea celui care face deploy (self-hosted).",
	},
	{
		title: "Listă de onboarding (RO)",
		sourceUri: "https://sunai.example.com/ro/onboarding",
		tags: ["onboarding", "implementare", "configurare"],
		content:
			"Onboarding-ul tipic durează 1-2 săptămâni: (1) provisioning workspace și SSO, (2) import date CRM + mapare câmpuri, (3) conectare Gmail/Calendar, (4) configurare model agent și verificare guardrails, (5) pilot cu o echipă mică, (6) rollout complet. Inginer de onboarding dedicat pe planul Enterprise. Migrare de date din HubSpot, Salesforce sau Pipedrive suportată.",
	},
];

for (const doc of DOCS) {
	const exists = await db.knowledgeDoc.findFirst({
		where: { title: doc.title },
	});
	if (exists) {
		console.log(`skip (exists): ${doc.title}`);
		continue;
	}
	await db.knowledgeDoc.create({ data: { ...doc, approved: true } });
	console.log(`seeded: ${doc.title}`);
}
process.exit(0);
