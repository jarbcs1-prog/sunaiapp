import { BaseMapper } from "./base-mapper.js";
import { CRMMapping } from "./types.js";

export class ExistingCustomerMapper extends BaseMapper {
	readonly callType = "existing_customer";
	readonly intakeSchema = "missed-call-followup";
	readonly industryOverrides = {};

	extractCRMMapping(): CRMMapping {
		return {
			...this.commonCRMMapping,
			original_call_time: "Industry-specific details.original_call_time",
			reason: "Need/requested outcome",
			callback_window: "Promised timeframe",
			attempted_contact: "Outstanding questions",
		};
	}

	buildExamplePayload(industry: string): Record<string, unknown> {
		const industryExamples: Record<string, Record<string, unknown>> = {
			saas: {
				contact: {
					name: "Priya Desai",
					phone: "+15555550143",
					email: "priya.desai@example.com",
					intent: "Existing customer - billing question",
					preferred_contact_method: "email",
				},
				original_call_time: "2026-07-08T16:30:00Z",
				reason: "Invoice discrepancy - charged for 55 users instead of 50",
				callback_window: {
					start: "2026-07-09T13:00:00Z",
					end: "2026-07-09T17:00:00Z",
				},
				attempted_contact: "Left voicemail and sent email at 16:35",
				intake_status: "needs_followup",
			},
			home_services: {
				contact: {
					name: "Marcus Lee",
					phone: "+15555550199",
					intent: "Existing customer - follow up on HVAC repair",
					preferred_contact_method: "phone",
				},
				original_call_time: "2026-07-08T14:00:00Z",
				reason:
					"Follow-up on furnace repair completed yesterday - confirm everything working",
				callback_window: {
					start: "2026-07-09T08:00:00Z",
					end: "2026-07-09T12:00:00Z",
				},
				attempted_contact: "Technician called at 14:15, no answer",
				intake_status: "complete",
			},
			healthcare: {
				contact: {
					name: "Dr. Sarah Chen",
					phone: "+15555550200",
					intent: "Existing customer - MRI service contract question",
					preferred_contact_method: "email",
				},
				original_call_time: "2026-07-08T10:00:00Z",
				reason: "Question about coverage for emergency calibration service",
				callback_window: {
					start: "2026-07-09T09:00:00Z",
					end: "2026-07-09T17:00:00Z",
				},
				attempted_contact: "Emailed account manager at 10:05",
				intake_status: "needs_followup",
			},
			default: {
				contact: {
					name: "John Doe",
					phone: "+15555550000",
					intent: "Existing customer follow-up",
					preferred_contact_method: "phone",
				},
				original_call_time: "2026-07-08T12:00:00Z",
				reason: "General follow-up",
				callback_window: {
					start: "2026-07-09T08:00:00Z",
					end: "2026-07-09T17:00:00Z",
				},
				attempted_contact: "Attempted contact",
				intake_status: "needs_followup",
			},
		};

		return industryExamples[industry] ?? industryExamples.default;
	}
}
