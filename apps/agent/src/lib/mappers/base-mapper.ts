import {
	CallTypeMapper,
	ScriptPhase,
	CRMMapping,
	InboundScriptJSON,
} from "./types.js";

export abstract class BaseMapper implements CallTypeMapper {
	abstract readonly callType: string;
	abstract readonly intakeSchema: string;
	readonly industryOverrides?: Partial<Record<string, string>>;

	protected readonly commonCRMMapping: CRMMapping = {
		"contact.name": "Caller name/organization",
		"contact.phone": "Callback details.phone",
		"contact.email": "Callback details.email",
		"contact.intent": "Caller intent",
		"contact.preferred_contact_method": "Callback details.preferred_method",
		intake_status: "Qualification status",
		"escalation.reason": "Outstanding questions",
		"escalation.recommended_action": "Agreed next action",
		"escalation.severity": "Urgency",
		"escalation.deadline": "Promised timeframe",
		notes: "Outstanding questions",
	};

	extractPhases(content: string): ScriptPhase[] {
		const phases: ScriptPhase[] = [];

		// Match phase headers like "### 1. Welcome & Booking Intent" or "### 1. Welcome & Desired Outcome"
		const phaseRegex =
			/###\s+(\d+)\.\s+([^\n]+)\n\*Obiectiv:\s*([^\n]+)\n([\s\S]*?)(?=\n###\s+\d+\.|$)/g;

		let match;
		while ((match = phaseRegex.exec(content)) !== null) {
			const [, num, title, objective, dialogueBlock] = match;

			// Extract dialogue lines (lines starting with **Alex:** or **Agent:**)
			const dialogueLines: string[] = [];
			const dialogueRegex = /\*\*(Alex|Agent):\*\*\s*"([^"]+)"/g;
			let dialogueMatch;
			while ((dialogueMatch = dialogueRegex.exec(dialogueBlock)) !== null) {
				dialogueLines.push(`${dialogueMatch[1]}: "${dialogueMatch[2]}"`);
			}

			phases.push({
				id: `phase-${num}`,
				title: title.trim(),
				objective: objective.trim(),
				dialogue: dialogueLines,
			});
		}

		return phases;
	}

	abstract extractCRMMapping(): CRMMapping;

	abstract buildExamplePayload(industry: string): Record<string, unknown>;

	buildScriptJSON(
		industry: string,
		metadata: Omit<
			InboundScriptJSON["metadata"],
			"intake_schema" | "crm_mapping" | "example_payload"
		>,
		content: string,
	): InboundScriptJSON {
		return {
			metadata: {
				...metadata,
				intake_schema: this.intakeSchema,
				crm_mapping: this.extractCRMMapping(),
				example_payload: this.buildExamplePayload(industry),
			},
			script_structure: {
				phases: this.extractPhases(content),
			},
			intake_schema: this.intakeSchema,
			crm_mapping: this.extractCRMMapping(),
			example_payload: this.buildExamplePayload(industry),
		};
	}
}
