import { parsePitchJson } from "G:/sunai/apps/api/src/inbound/pitches.service";
import { db } from "@sunai/db";
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";

const root = "G:/sunai/apps/agent/data/pitches/inbound_scripts_json";
let ok = 0, failed: string[] = [];
for (const industry of readdirSync(root)) {
  const dir = join(root, industry);
  for (const file of readdirSync(dir)) {
    if (!file.endsWith(".json")) continue;
    try {
      parsePitchJson(readFileSync(join(dir, file), "utf8"));
      ok += 1;
    } catch (error) {
      failed.push(`${industry}/${file}: ${(error as Error).message.slice(0, 120)}`);
    }
  }
}
console.log(`validated ${ok} pitch JSONs; failures: ${failed.length}`);
for (const f of failed.slice(0, 10)) console.log("  FAIL", f);
process.exit(0);
