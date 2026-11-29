import { db } from "@sunai/db";

const existing = await db.workspaceProfile.findFirst();
if (existing) {
	await db.workspaceProfile.update({
		where: { id: existing.id },
		data: { language: "ro" },
	});
	console.log(`updated ${existing.id} language=ro`);
} else {
	const created = await db.workspaceProfile.create({
		data: {
			id: "default",
			website: "https://sunaiapp.duckdns.org",
			narrative: "Sunai RO workspace",
			sections: {},
			language: "ro",
		},
	});
	console.log(`created ${created.id} language=ro`);
}
const check = await db.workspaceProfile.findFirst();
console.log("current language:", check?.language, "kbDocs:", await db.knowledgeDoc.count());
process.exit(0);
