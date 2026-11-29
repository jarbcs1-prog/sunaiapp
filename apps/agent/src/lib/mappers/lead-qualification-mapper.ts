import { BaseMapper } from "./base-mapper.js";
import { CRMMapping } from "./types.js";

export class LeadQualificationMapper extends BaseMapper {
	readonly callType = "lead_qualification";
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
					intent: "Qualified lead - SaaS Enterprise evaluation",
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
				lead_status: "qualified",
				source: "inbound_call",
				notes:
					"Budget confirmed: $25k/year. Authority: CTO. Need: SSO, API, 50 users. Timeline: 30 days. Competition: evaluating 2 others.",
				intake_status: "complete",
			},
			home_services: {
				contact: {
					name: "Marcus Lee",
					phone: "+15555550199",
					intent: "Qualified lead - HVAC replacement",
					preferred_contact_method: "phone",
				},
				intake: {
					contact: {
						name: "Marcus Lee",
						phone: "+15555550199",
						intent: "HVAC system replacement quote",
					},
					service_type: "HVAC replacement",
					service_address: {
						line1: "412 Birchwood Ave",
						city: "Madison",
						state: "WI",
						postal_code: "53703",
					},
					urgency: "medium",
					problem_description:
						"15-year-old system, frequent breakdowns, high energy bills.",
					preferred_window: {
						start: "2026-07-09T08:00:00Z",
						end: "2026-07-09T17:00:00Z",
					},
					quote: {
						estimate_low: 8000,
						estimate_high: 15000,
						currency: "USD",
					},
					property_type: "single_family",
					intake_status: "complete",
				},
				lead_status: "qualified",
				source: "inbound_call",
				notes:
					"Homeowner. Budget: $10-15k. Decision maker. Wants high-efficiency. Timeline: before winter.",
				intake_status: "complete",
			},
			real_estate: {
				contact: {
					name: "Maria Rodriguez",
					phone: "+15555550202",
					email: "maria.r@email.com",
					intent: "Qualified buyer - downtown condo",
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
				lead_status: "qualified",
				source: "inbound_call",
				notes:
					"Pre-approved $600k. Cash buyer. No contingency. Timeline: 60 days. Viewed 3 properties already.",
				intake_status: "complete",
			},
			default: {
				contact: {
					name: "John Doe",
					phone: "+15555550000",
					intent: "Lead qualification",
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
				lead_status: "needs_followup",
				source: "inbound_call",
				notes: "Requires further qualification.",
				intake_status: "needs_followup",
			},
		};

		return industryExamples[industry] ?? industryExamples.default;
	}
}
