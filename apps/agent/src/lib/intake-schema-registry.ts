import { validateIntake, getRegisteredSchemas } from "./intake-validator.js";

/**
 * Registry of intake schemas for programmatic access.
 * Provides validation and schema lookup capabilities.
 */

export interface ScriptIntakeMapping {
	callType: string;
	intakeSchema: string;
	industryOverrides?: Record<string, string>;
}

export const INTAKE_SCHEMA_MAPPINGS: ScriptIntakeMapping[] = [
	{ callType: "appointment_booking", intakeSchema: "appointment-request" },
	{ callType: "service_consultation", intakeSchema: "home-service-quote" },
	{ callType: "pricing_request", intakeSchema: "home-service-quote" },
	{ callType: "complaint_recovery", intakeSchema: "emergency-escalation" },
	{ callType: "new_inquiry", intakeSchema: "crm-handoff" },
	{ callType: "lead_qualification", intakeSchema: "crm-handoff" },
	{ callType: "existing_customer", intakeSchema: "missed-call-followup" },
	{ callType: "after_hours_callback", intakeSchema: "missed-call-followup" },
	{ callType: "inbound_concierge", intakeSchema: "hospital-intake" },
	{ callType: "patient_new", intakeSchema: "hospital-intake" },
	{ callType: "patient_returning", intakeSchema: "hospital-intake" },
	{ callType: "emergency_room", intakeSchema: "hospital-intake" },
	{ callType: "lab_results", intakeSchema: "hospital-intake" },
	{ callType: "supplier", intakeSchema: "hospital-intake" },
	{ callType: "third_party", intakeSchema: "hospital-intake" },
	{ callType: "wrong_number", intakeSchema: "hospital-intake" },
	{ callType: "general_caller", intakeSchema: "hospital-intake" },
	{ callType: "food_delivery", intakeSchema: "hospital-intake" },
	{ callType: "other", intakeSchema: "hospital-intake" },
];

export function getIntakeSchemaForCallType(
	callType: string,
): string | undefined {
	return INTAKE_SCHEMA_MAPPINGS.find((m) => m.callType === callType)
		?.intakeSchema;
}

export function validateScriptPayload(
	callType: string,
	payload: unknown,
): { valid: boolean; errors?: any[] } {
	const schema = getIntakeSchemaForCallType(callType);
	if (!schema) {
		return {
			valid: false,
			errors: [{ message: `Unknown call type: ${callType}` }],
		};
	}
	return validateIntake(schema, payload);
}

export function validateCrmHandoffPayload(payload: unknown): {
	valid: boolean;
	errors?: any[];
} {
	return validateIntake("crm-handoff", payload);
}

export { validateIntake, getRegisteredSchemas };
