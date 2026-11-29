const FILLER_TEMPLATES = [
	"Alright {firstName}, understood.",
	"I hear you {firstName}, I got it.",
	"Got it, one moment.",
];

let index = 0;

export function resetFillers(): void {
	index = 0;
}

export function nextFiller(firstName?: string): string {
	const template = FILLER_TEMPLATES[index % FILLER_TEMPLATES.length] ?? "";
	index += 1;
	const name = firstName?.trim();
	if (!name || !template.includes("{firstName}")) {
		return template;
	}
	return template.split("{firstName}").join(name);
}

export function fillerCount(): number {
	return FILLER_TEMPLATES.length;
}
