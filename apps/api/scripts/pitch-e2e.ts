import { db } from "@sunai/db";
import { readFileSync } from "node:fs";
import { PitchesService } from "G:/sunai/apps/api/src/inbound/pitches.service";
import { readdirSync } from "node:fs";
import { join } from "node:path";

const svc = new PitchesService(db as never);
const industry = readdirSync("G:/sunai/apps/agent/data/pitches/inbound_scripts_json")[0]!;
const file = readdirSync(`G:/sunai/apps/agent/data/pitches/inbound_scripts_json/${industry}`)[0]!;
const raw = readFileSync(`G:/sunai/apps/agent/data/pitches/inbound_scripts_json/${industry}/${file}`, "utf8");
const created = await svc.importPitch(`test-${industry}-${file.replace(/\.json$/, "")}`.slice(0, 100), raw);
console.log("imported", created.id, created.industry, created.callType, created.agent, created.language);
const list = await svc.list();
console.log("list count", list.length);
const active = await svc.setActive(created.id, true);
console.log("activated", active.active);
await db.pitchDocument.delete({ where: { id: created.id } });
console.log("cleanup done");
process.exit(0);
