import { db } from "@sunai/db";
const existing = await db.workspaceProfile.findFirst();
if (existing) {
  await db.workspaceProfile.update({ where: { id: existing.id }, data: { language: "en" } });
  console.log("restored language=en");
}
process.exit(0);
