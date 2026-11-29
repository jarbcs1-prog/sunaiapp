import { existsSync, readdirSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

function looksLikePitches(dir: string): boolean {
	try {
		return (
			existsSync(dir) &&
			readdirSync(dir).some((name) => name.toLowerCase().endsWith(".json"))
		);
	} catch {
		return false;
	}
}

function candidates(): string[] {
	const found: string[] = [];
	const configured = process.env.AGENT_PITCHES_DIR?.trim();
	if (configured) {
		found.push(resolve(configured));
	}
	let current = process.cwd();
	for (;;) {
		found.push(join(current, "data", "pitches"));
		const parent = dirname(current);
		if (parent === current) {
			break;
		}
		current = parent;
	}
	try {
		found.push(
			fileURLToPath(new URL("../../data/pitches", import.meta.url)),
		);
	} catch {
		void 0;
	}
	return found;
}

let cached: string | undefined;

export function pitchesDir(): string {
	if (cached !== undefined) {
		return cached;
	}
	const tried = candidates();
	const hit = tried.find(looksLikePitches) ?? join(process.cwd(), "data", "pitches");
	cached = hit;
	return hit;
}

export function dataDir(): string {
	return dirname(pitchesDir());
}
