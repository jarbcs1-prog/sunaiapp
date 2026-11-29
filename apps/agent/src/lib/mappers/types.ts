export interface ScriptMetadata {
	industry: string;
	call_type: string;
	agent: string;
	agency: string;
	language: string;
	generated: string;
	schema_version: string;
}

export interface ScriptPhase {
	id: string;
	title: string;
	objective: string;
	dialogue: string[];
}

export interface CRMMapping {
	[schemaField: string]: string;
}

export interface InboundScriptJSON {
	metadata: ScriptMetadata;
	script_structure: {
		phases: ScriptPhase[];
	};
	intake_schema: string;
	crm_mapping: CRMMapping;
	example_payload: Record<string, unknown>;
}

export interface CallTypeMapper {
	readonly callType: string;
	readonly intakeSchema: string;
	readonly industryOverrides?: Partial<Record<string, string>>;

	extractPhases(content: string): ScriptPhase[];
	extractCRMMapping(): CRMMapping;
	buildExamplePayload(industry: string): Record<string, unknown>;
}
