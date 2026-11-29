import { BaseMapper } from "./base-mapper.js";
import { CRMMapping } from "./types.js";

export class NewInquiryMapper extends BaseMapper {
	readonly callType = "new_inquiry";
	readonly intakeSchema = "crm-handoff";
	readonly industryOverrides = {};

	extractCRMMapping(): CRMMapping {
		return {
			...this.commonCRMMapping,
			intake: "Primary and secondary intent",
			lead_status: "Qualification status",
			source: "Industry-specific details.source",
			notes: "Outstanding questions",
		};
	}

	buildExamplePayload(industry: string): Record<string, unknown> {
		const industryExamples: Record<string, Record<string, unknown>> = {
			saas: {
				contact: {
					name: "Priya Desai",
					phone: "+15555550143",
					email: "priya.desai@example.com",
					intent: "Evaluating SaaS platform for team of 50",
					preferred_contact_method: "email",
				},
				intake: {
					contact: {
						name: "Priya Desai",
						phone: "+15555550143",
						email: "priya.desai@example.com",
						intent: "Evaluating SaaS platform for team of 50",
					},
					action: "book",
					requested_slot: {
						date: "2026-07-15",
						time: "10:00",
						duration_minutes: 30,
						timezone: "America/Chicago",
					},
					service: "SaaS platform demo",
					intake_status: "complete",
				},
				lead_status: "new",
				source: "inbound_call",
				notes:
					"Interested in Enterprise plan. Needs SSO and API access. Decision in 2 weeks.",
				intake_status: "complete",
			},
			home_services: {
				contact: {
					name: "Marcus Lee",
					phone: "+15555550199",
					intent: "New homeowner needs HVAC inspection",
					preferred_contact_method: "phone",
				},
				intake: {
					contact: {
						name: "Marcus Lee",
						phone: "+15555550199",
						intent: "New homeowner needs HVAC inspection",
					},
					service_type: "HVAC inspection",
					service_address: {
						line1: "412 Birchwood Ave",
						city: "Madison",
						state: "WI",
						postal_code: "53703",
					},
					urgency: "low",
					problem_description:
						"Just bought home, want HVAC inspected before winter.",
					preferred_window: {
						start: "2026-07-09T08:00:00Z",
						end: "2026-07-09T17:00:00Z",
					},
					property_type: "single_family",
					intake_status: "complete",
				},
				lead_status: "new",
				source: "inbound_call",
				notes: "First-time homeowner. Flexible on timing. No immediate issues.",
				intake_status: "complete",
			},
			real_estate: {
				contact: {
					name: "Maria Rodriguez",
					phone: "+15555550202",
					email: "maria.r@email.com",
					intent: "Looking for 3BR condo downtown",
					preferred_contact_method: "email",
				},
				intake: {
					contact: {
						name: "Maria Rodriguez",
						phone: "+15555550202",
						email: "maria.r@email.com",
						intent: "Looking for 3BR condo downtown",
					},
					action: "book",
					requested_slot: {
						date: "2026-07-11",
						time: "15:00",
						duration_minutes: 45,
						timezone: "America/Los_Angeles",
					},
					service: "Property showing - downtown condos",
					intake_status: "complete",
				},
				lead_status: "new",
				source: "inbound_call",
				notes:
					"Pre-approved for $600k. Wants walkable neighborhood. Timeline: 60 days.",
				intake_status: "complete",
			},
			default: {
				contact: {
					name: "John Doe",
					phone: "+15555550000",
					intent: "General inquiry",
					preferred_contact_method: "phone",
				},
				intake: {
					contact: {
						name: "John Doe",
						phone: "+15555550000",
						intent: "General inquiry",
					},
					intake_status: "needs_followup",
				},
				lead_status: "new",
				source: "inbound_call",
				notes: "Needs follow-up to determine specific requirements.",
				intake_status: "needs_followup",
			},
		};

		return industryExamples[industry] ?? industryExamples.default;
	}
}
