import { dialers } from "./agent/lib/dialer";
import { synthesizeSpeech, transcribeDeepGram } from "./agent/lib/voice";
import { readFile } from "node:fs/promises";

console.log("=== Voice preflight (no dialing) ===");
for (const dialer of dialers()) {
	console.log(`dialer ${dialer.name}: configured=${dialer.isConfigured()}`);
}
console.log("VOICE_LANGUAGE:", process.env.VOICE_LANGUAGE ?? "(unset)");
console.log("DEEPGRAM:", process.env.DEEPGRAM_MODEL, process.env.DEEPGRAM_LANGUAGE);
console.log("ELEVENLABS key:", process.env.ELEVENLABS_API_KEY ? "set" : "unset");

const tts = await synthesizeSpeech(
	"Bună ziua, domnule John! Vă contactează Sunai. Pregătim un apel de test în limba română.",
);
console.log("tts (pcm_8000 → wav):", tts.ok ? `ok (${tts.path})` : `fail: ${tts.reason}`);

if (tts.ok && tts.path) {
	const data = await readFile(tts.path);
	console.log("wav header:", data.subarray(0, 4).toString(), "bytes:", data.length);
	const transcript = await transcribeDeepGram({
		data: new Blob([new Uint8Array(data)]),
		mime: "audio/wav",
	});
	console.log("stt roundtrip:", transcript ?? "(null)");
}
process.exit(0);
