import { BaseMapper } from "./base-mapper.js";
import { CRMMapping } from "./types.js";

export class ServiceConsultationMapper extends BaseMapper {
	readonly callType = "service_consultation";
	readonly intakeSchema = "home-service-quote";
	readonly industryOverrides = {
		saas: "home-service-quote",
		technology: "home-service-quote",
	};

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
					intent: "Consultation for HVAC system replacement",
				},
				service_type: "HVAC system consultation",
				service_address: {
					line1: "412 Birchwood Ave",
					city: "Madison",
					state: "WI",
					postal_code: "53703",
				},
				urgency: "medium",
				problem_description:
					"Current system is 15 years old, inefficient, and needs frequent repairs.",
				preferred_window: {
					start: "2026-07-09T08:00:00Z",
					end: "2026-07-09T17:00:00Z",
				},
				quote: {
					estimate_low: 5000,
					estimate_high: 12000,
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
					intent: "Consultation on SaaS platform migration",
				},
				service_type: "SaaS platform migration consultation",
				service_address: {
					line1: "100 Tech Parkway",
					city: "San Francisco",
					state: "CA",
					postal_code: "94105",
				},
				urgency: "medium",
				problem_description:
					"Need to migrate from legacy system to modern SaaS platform. 50 users, 3 integrations.",
				preferred_window: {
					start: "2026-07-15T13:00:00Z",
					end: "2026-07-15T17:00:00Z",
				},
				quote: {
					estimate_low: 15000,
					estimate_high: 45000,
					currency: "USD",
				},
				property_type: "commercial",
				intake_status: "complete",
			},
			healthcare: {
				contact: {
					name: "Dr. Sarah Chen",
					phone: "+15555550200",
					intent: "Medical equipment maintenance consultation",
				},
				service_type: "Medical equipment maintenance",
				service_address: {
					line1: "500 Hospital Drive",
					city: "Boston",
					state: "MA",
					postal_code: "02115",
				},
				urgency: "high",
				problem_description:
					"MRI machine needs preventive maintenance and calibration check.",
				preferred_window: {
					start: "2026-07-10T12:00:00Z",
					end: "2026-07-10T16:00:00Z",
				},
				quote: {
					estimate_low: 2000,
					estimate_high: 5000,
					currency: "USD",
				},
				property_type: "commercial",
				intake_status: "complete",
			},
			hospitality: {
				contact: {
					name: "James Wilson",
					phone: "+15555550201",
					intent: "Hotel HVAC system consultation",
				},
				service_type: "Commercial HVAC consultation",
				service_address: {
					line1: "200 Resort Blvd",
					city: "Orlando",
					state: "FL",
					postal_code: "32819",
				},
				urgency: "medium",
				problem_description:
					"Hotel needs assessment of central chiller system for 200-room property.",
				preferred_window: {
					start: "2026-07-12T13:00:00Z",
					end: "2026-07-12T17:00:00Z",
				},
				quote: {
					estimate_low: 25000,
					estimate_high: 75000,
					currency: "USD",
				},
				property_type: "commercial",
				intake_status: "complete",
			},
			default: {
				contact: {
					name: "John Doe",
					phone: "+15555550000",
					intent: "Service consultation request",
				},
				service_type: "General service consultation",
				service_address: {
					line1: "123 Main St",
					city: "Anytown",
					state: "ST",
					postal_code: "12345",
				},
				urgency: "medium",
				problem_description:
					"Need professional consultation for service needs.",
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
