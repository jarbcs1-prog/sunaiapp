import { readFile } from "node:fs/promises";

const apiKey = process.env.DEEPGRAM_API_KEY?.trim();
const data = await readFile("/recordings/bcf9cf1d-5d63-4a71-8a2b-444b72ee2a15.wav");

const form = new FormData();
form.append("file", new Blob([new Uint8Array(data)]), "recording.wav");

const response = await fetch(
	`https://api.deepgram.com/v1/listen?model=nova-2&language=ro&smart_format=true`,
	{ method: "POST", headers: { Authorization: `Token ${apiKey}` }, body: form },
);
console.log("status:", response.status);
const text = await response.text();
console.log("body:", text.slice(0, 500));
process.exit(0);
