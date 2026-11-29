import { BaseMapper } from "./base-mapper.js";
import { CRMMapping } from "./types.js";

export class PricingRequestMapper extends BaseMapper {
	readonly callType = "pricing_request";
	readonly intakeSchema = "home-service-quote";
	readonly industryOverrides = {};

	extractCRMMapping(): CRMMapping {
		return {
			...this.commonCRMMapping,
			service_type: "Need/requested outcome",
			service_address: "Industry-specific details.location",
			urgency: "Urgency",
			problem_description: "Industry-specific details",
			preferred_window: "Promised timeframe",
			"quote.estimate_low": "Industry-specific details.estimate_low",
			"quote.estimate_high": "Industry-specific details.estimate_high",
			"quote.currency": "Industry-specific details.currency",
			property_type: "Industry-specific details.property_type",
		};
	}

	buildExamplePayload(industry: string): Record<string, unknown> {
		const industryExamples: Record<string, Record<string, unknown>> = {
			home_services: {
				contact: {
					name: "Marcus Lee",
					phone: "+15555550199",
					intent: "Request quote for water heater replacement",
				},
				service_type: "water heater replacement",
				service_address: {
					line1: "412 Birchwood Ave",
					city: "Madison",
					state: "WI",
					postal_code: "53703",
				},
				urgency: "medium",
				problem_description:
					"40-gallon tank is leaking from the base, no hot water since this morning.",
				preferred_window: {
					start: "2026-07-09T08:00:00Z",
					end: "2026-07-09T17:00:00Z",
				},
				quote: {
					estimate_low: 1200,
					estimate_high: 1800,
					currency: "USD",
				},
				property_type: "single_family",
				intake_status: "complete",
			},
			saas: {
				contact: {
					name: "Priya Desai",
					phone: "+15555550143",
					email: "priya.desai@example.com",
					intent: "Pricing for Enterprise SaaS plan - 50 users",
				},
				service_type: "SaaS Enterprise plan",
				service_address: {
					line1: "100 Tech Parkway",
					city: "San Francisco",
					state: "CA",
					postal_code: "94105",
				},
				urgency: "medium",
				problem_description:
					"Need pricing for 50 users with SSO, API access, and dedicated support.",
				preferred_window: {
					start: "2026-07-15T13:00:00Z",
					end: "2026-07-15T17:00:00Z",
				},
				quote: {
					estimate_low: 15000,
					estimate_high: 25000,
					currency: "USD",
				},
				property_type: "commercial",
				intake_status: "complete",
			},
			healthcare: {
				contact: {
					name: "Dr. Sarah Chen",
					phone: "+15555550200",
					intent: "Quote for MRI service contract renewal",
				},
				service_type: "MRI service contract",
				service_address: {
					line1: "500 Hospital Drive",
					city: "Boston",
					state: "MA",
					postal_code: "02115",
				},
				urgency: "low",
				problem_description:
					"Annual service contract for 3T MRI system up for renewal. Need pricing for comprehensive coverage.",
				preferred_window: {
					start: "2026-08-01T00:00:00Z",
					end: "2026-08-31T23:59:59Z",
				},
				quote: {
					estimate_low: 45000,
					estimate_high: 65000,
					currency: "USD",
				},
				property_type: "commercial",
				intake_status: "complete",
			},
			default: {
				contact: {
					name: "John Doe",
					phone: "+15555550000",
					intent: "Request pricing information",
				},
				service_type: "General service",
				service_address: {
					line1: "123 Main St",
					city: "Anytown",
					state: "ST",
					postal_code: "12345",
				},
				urgency: "medium",
				problem_description: "Need pricing for service.",
				preferred_window: {
					start: "2026-07-09T08:00:00Z",
					end: "2026-07-09T17:00:00Z",
				},
				quote: {
					estimate_low: 1000,
					estimate_high: 5000,
					currency: "USD",
				},
				property_type: "single_family",
				intake_status: "complete",
			},
		};

		return industryExamples[industry] ?? industryExamples.default;
	}
}
