import { readFileSync, writeFileSync, mkdirSync, readdirSync } from "fs";
import { join, resolve } from "path";
import { fileURLToPath } from "url";

const __dirname = resolve(fileURLToPath(import.meta.url), "..");

const SCRIPTS_DIR = resolve(__dirname, "../data/pitches/inbound_scripts");
const OUTPUT_DIR = resolve(__dirname, "../data/pitches/inbound_scripts_json");

function parseScriptFilename(filename) {
	// Known industries (with underscores)
	const industries = [
		"financial_services",
		"home_services",
		"real_estate",
		"saas",
		"manufacturing",
		"legal",
		"hospitality",
		"healthcare",
		"education",
		"ecommerce",
		"agency",
	];

	// Find which industry suffix matches
	for (const industry of industries) {
		const suffix = `_${industry}.md`;
		if (filename.endsWith(suffix)) {
			const callType = filename.slice(0, -suffix.length);
			return { callType, industry };
		}
	}

	return null;
}

function extractMetadata(content, industry, callType) {
	const lines = content.split("\n");
	let agent = "Alex";
	let agency = "Raw Ideas";

	for (const line of lines.slice(0, 10)) {
		if (line.includes("**Agent AI:**")) {
			agent = line.split("**Agent AI:**")[1].trim();
		}
		if (line.includes("**Agenție:**")) {
			agency = line.split("**Agenție:**")[1].trim();
		}
	}

	return {
		industry,
		call_type: callType,
		agent,
		agency,
		language: "ro",
		generated: new Date().toISOString().split("T")[0],
		schema_version: "intake/v1",
	};
}

function extractPhases(content) {
	const phases = [];
	const phaseRegex =
		/###\s+(\d+)\.\s+([^\n]+)\n\*Obiectiv:\s*([^\n]+)\n([\s\S]*?)(?=\n###\s+\d+\.|$)/g;

	let match;
	while ((match = phaseRegex.exec(content)) !== null) {
		const [, num, title, objective, dialogueBlock] = match;

		const dialogueLines = [];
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

const commonCRMMapping = {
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

const callTypeConfigs = {
	service_consultation: {
		intakeSchema: "home-service-quote",
		crmMapping: {
			...commonCRMMapping,
			service_type: "Need/requested outcome",
			service_address: "Industry-specific details.location",
			urgency: "Urgency",
			problem_description: "Industry-specific details",
			preferred_window: "Promised timeframe",
			"quote.estimate_low": "Industry-specific details.estimate_low",
			"quote.estimate_high": "Industry-specific details.estimate_high",
			"quote.currency": "Industry-specific details.currency",
			property_type: "Industry-specific details.property_type",
		},
		examplePayloads: {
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
				quote: { estimate_low: 5000, estimate_high: 12000, currency: "USD" },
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
				quote: { estimate_low: 15000, estimate_high: 45000, currency: "USD" },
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
				quote: { estimate_low: 2000, estimate_high: 5000, currency: "USD" },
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
				quote: { estimate_low: 25000, estimate_high: 75000, currency: "USD" },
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
				quote: { estimate_low: 1000, estimate_high: 5000, currency: "USD" },
				property_type: "single_family",
				intake_status: "complete",
			},
		},
	},
	complaint_recovery: {
		intakeSchema: "emergency-escalation",
		crmMapping: {
			...commonCRMMapping,
			emergency_type: "Need/requested outcome",
			severity: "Urgency",
			recommended_action: "Agreed next action",
			occurred_at: "Industry-specific details.occurred_at",
			location: "Industry-specific details.location",
			details: "Industry-specific details",
			attempted_resolution: "Outstanding questions",
			intake_status: "Qualification status",
		},
		examplePayloads: {
			home_services: {
				contact: {
					name: "Marcus Lee",
					phone: "+15555550199",
					intent: "Complaint about furnace repair - no heat after service",
				},
				emergency_type: "no_heat_after_service",
				severity: "high",
				recommended_action:
					"Dispatch senior technician to re-inspect furnace; provide written explanation of findings.",
				occurred_at: "2026-07-08T14:30:00Z",
				location: "412 Birchwood Ave, Madison, WI 53703",
				details:
					"Technician visited yesterday for furnace repair. Heat worked for 4 hours then stopped again. Infant in home.",
				attempted_resolution:
					"Caller restarted thermostat, checked breaker - no change.",
				intake_status: "could_not_complete",
			},
			saas: {
				contact: {
					name: "Priya Desai",
					phone: "+15555550143",
					email: "priya.desai@example.com",
					intent: "Critical production outage - API returning 500 errors",
				},
				emergency_type: "production_outage",
				severity: "critical",
				recommended_action:
					"Page on-call engineering team immediately; initiate incident response protocol.",
				occurred_at: "2026-07-08T16:45:00Z",
				location: "Production environment - us-east-1",
				details:
					"All API endpoints returning 500 errors since 16:40 UTC. Affecting 5000+ users. Revenue impact estimated at $10k/hour.",
				attempted_resolution:
					"Team rolled back last deployment at 16:50 - no improvement. Checking database connectivity.",
				intake_status: "could_not_complete",
			},
			healthcare: {
				contact: {
					name: "Dr. Sarah Chen",
					phone: "+15555550200",
					intent: "Patient safety issue - equipment calibration error",
				},
				emergency_type: "patient_safety",
				severity: "critical",
				recommended_action:
					"Immediately remove affected equipment from service; notify risk management and regulatory affairs.",
				occurred_at: "2026-07-08T10:15:00Z",
				location: "Radiology Dept, Room 3 - MRI Suite",
				details:
					"MRI calibration drift detected during QA. Last 12 scans may have inaccurate measurements. Two patients already scanned today.",
				attempted_resolution:
					"Equipment taken offline. Physics team reviewing scan data.",
				intake_status: "could_not_complete",
			},
			hospitality: {
				contact: {
					name: "James Wilson",
					phone: "+15555550201",
					intent: "Guest safety complaint - carbon monoxide alarm",
				},
				emergency_type: "carbon_monoxide",
				severity: "critical",
				recommended_action:
					"Evacuate affected floors immediately; call fire department; contact HVAC emergency contractor.",
				occurred_at: "2026-07-08T03:20:00Z",
				location: "Floors 4-6, Grand Resort Hotel",
				details:
					"Multiple CO alarms triggered on floors 4-6. Guests reporting headaches and nausea. Source unknown - possibly boiler room.",
				attempted_resolution:
					"Front desk called 911. Maintenance checking boiler room. Guests being relocated.",
				intake_status: "could_not_complete",
			},
			default: {
				contact: {
					name: "John Doe",
					phone: "+15555550000",
					intent: "Complaint requiring immediate escalation",
				},
				emergency_type: "service_failure",
				severity: "high",
				recommended_action:
					"Escalate to senior management for immediate review and resolution.",
				occurred_at: "2026-07-08T12:00:00Z",
				location: "Service location",
				details: "Service failure requiring urgent attention.",
				attempted_resolution:
					"Initial troubleshooting attempted without resolution.",
				intake_status: "could_not_complete",
			},
		},
	},
	appointment_booking: {
		intakeSchema: "appointment-request",
		crmMapping: {
			...commonCRMMapping,
			action: "Need/requested outcome",
			requested_slot: "Promised timeframe",
			service: "Industry-specific details.service",
			"attendee.name": "Industry-specific details.attendee_name",
			"attendee.email": "Industry-specific details.attendee_email",
			alternate_slots: "Industry-specific details.alternate_slots",
			notes: "Outstanding questions",
		},
		examplePayloads: {
			saas: {
				contact: {
					name: "Priya Desai",
					phone: "+15555550143",
					email: "priya.desai@example.com",
					intent: "Book a 30-minute SaaS demo consultation",
				},
				action: "book",
				requested_slot: {
					date: "2026-07-15",
					time: "10:00",
					duration_minutes: 30,
					timezone: "America/Chicago",
				},
				service: "SaaS platform demo and consultation",
				attendee: { name: "Priya Desai", email: "priya.desai@example.com" },
				alternate_slots: [
					{
						date: "2026-07-15",
						time: "14:00",
						duration_minutes: 30,
						timezone: "America/Chicago",
					},
					{
						date: "2026-07-16",
						time: "10:00",
						duration_minutes: 30,
						timezone: "America/Chicago",
					},
				],
				intake_status: "complete",
			},
			home_services: {
				contact: {
					name: "Marcus Lee",
					phone: "+15555550199",
					intent: "Schedule HVAC maintenance visit",
				},
				action: "book",
				requested_slot: {
					date: "2026-07-10",
					time: "09:00",
					duration_minutes: 60,
					timezone: "America/Chicago",
				},
				service: "HVAC seasonal maintenance",
				attendee: { name: "Marcus Lee" },
				alternate_slots: [
					{
						date: "2026-07-10",
						time: "13:00",
						duration_minutes: 60,
						timezone: "America/Chicago",
					},
				],
				intake_status: "complete",
			},
			healthcare: {
				contact: {
					name: "Dr. Sarah Chen",
					phone: "+15555550200",
					intent: "Book equipment calibration appointment",
				},
				action: "book",
				requested_slot: {
					date: "2026-07-12",
					time: "14:00",
					duration_minutes: 120,
					timezone: "America/New_York",
				},
				service: "MRI calibration and QA session",
				attendee: { name: "Dr. Sarah Chen", email: "sarah.chen@hospital.org" },
				alternate_slots: [
					{
						date: "2026-07-13",
						time: "10:00",
						duration_minutes: 120,
						timezone: "America/New_York",
					},
				],
				intake_status: "complete",
			},
			hospitality: {
				contact: {
					name: "James Wilson",
					phone: "+15555550201",
					intent: "Book chiller system assessment",
				},
				action: "book",
				requested_slot: {
					date: "2026-07-14",
					time: "08:00",
					duration_minutes: 180,
					timezone: "America/New_York",
				},
				service: "Commercial chiller assessment",
				attendee: { name: "James Wilson", email: "j.wilson@grandresort.com" },
				alternate_slots: [],
				intake_status: "complete",
			},
			real_estate: {
				contact: {
					name: "Maria Rodriguez",
					phone: "+15555550202",
					intent: "Schedule property showing",
				},
				action: "book",
				requested_slot: {
					date: "2026-07-11",
					time: "15:00",
					duration_minutes: 45,
					timezone: "America/Los_Angeles",
				},
				service: "Property showing - 3BR downtown condo",
				attendee: { name: "Maria Rodriguez", email: "maria.r@email.com" },
				alternate_slots: [
					{
						date: "2026-07-12",
						time: "10:00",
						duration_minutes: 45,
						timezone: "America/Los_Angeles",
					},
				],
				intake_status: "complete",
			},
			default: {
				contact: {
					name: "John Doe",
					phone: "+15555550000",
					intent: "Book an appointment",
				},
				action: "book",
				requested_slot: {
					date: "2026-07-15",
					time: "10:00",
					duration_minutes: 30,
					timezone: "America/Chicago",
				},
				service: "General consultation",
				intake_status: "complete",
			},
		},
	},
	new_inquiry: {
		intakeSchema: "crm-handoff",
		crmMapping: {
			...commonCRMMapping,
			intake: "Primary and secondary intent",
			lead_status: "Qualification status",
			source: "Industry-specific details.source",
			notes: "Outstanding questions",
		},
		examplePayloads: {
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
				notes: [
					{
						title: "Call summary",
						body: "Interested in Enterprise plan. Needs SSO and API access. Decision in 2 weeks.",
						created_at: "2026-07-08T15:02:00Z",
					},
				],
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
					action: "book",
					requested_slot: {
						date: "2026-07-09",
						time: "10:00",
						duration_minutes: 60,
						timezone: "America/Chicago",
					},
					service: "HVAC inspection",
					intake_status: "complete",
				},
				lead_status: "new",
				source: "inbound_call",
				notes: [
					{
						title: "Call summary",
						body: "First-time homeowner. Flexible on timing. No immediate issues.",
						created_at: "2026-07-08T15:02:00Z",
					},
				],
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
				notes: [
					{
						title: "Call summary",
						body: "Pre-approved for $600k. Wants walkable neighborhood. Timeline: 60 days.",
						created_at: "2026-07-08T15:02:00Z",
					},
				],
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
					action: "book",
					requested_slot: {
						date: "2026-07-15",
						time: "10:00",
						duration_minutes: 30,
						timezone: "America/Chicago",
					},
					service: "General consultation",
					intake_status: "needs_followup",
				},
				lead_status: "new",
				source: "inbound_call",
				notes: [
					{
						title: "Call summary",
						body: "Needs follow-up to determine specific requirements.",
						created_at: "2026-07-08T15:02:00Z",
					},
				],
				intake_status: "needs_followup",
			},
		},
	},
	pricing_request: {
		intakeSchema: "home-service-quote",
		crmMapping: {
			...commonCRMMapping,
			service_type: "Need/requested outcome",
			service_address: "Industry-specific details.location",
			urgency: "Urgency",
			problem_description: "Industry-specific details",
			preferred_window: "Promised timeframe",
			"quote.estimate_low": "Industry-specific details.estimate_low",
			"quote.estimate_high": "Industry-specific details.estimate_high",
			"quote.currency": "Industry-specific details.currency",
			property_type: "Industry-specific details.property_type",
		},
		examplePayloads: {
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
				quote: { estimate_low: 1200, estimate_high: 1800, currency: "USD" },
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
				quote: { estimate_low: 15000, estimate_high: 25000, currency: "USD" },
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
				quote: { estimate_low: 45000, estimate_high: 65000, currency: "USD" },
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
				quote: { estimate_low: 1000, estimate_high: 5000, currency: "USD" },
				property_type: "single_family",
				intake_status: "complete",
			},
		},
	},
	lead_qualification: {
		intakeSchema: "crm-handoff",
		crmMapping: {
			...commonCRMMapping,
			intake: "Primary and secondary intent",
			lead_status: "Qualification status",
			source: "Industry-specific details.source",
			notes: "Outstanding questions",
		},
		examplePayloads: {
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
				notes: [
					{
						title: "Qualification notes",
						body: "Budget confirmed: $25k/year. Authority: CTO. Need: SSO, API, 50 users. Timeline: 30 days. Competition: evaluating 2 others.",
						created_at: "2026-07-08T15:02:00Z",
					},
				],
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
					action: "book",
					requested_slot: {
						date: "2026-07-09",
						time: "10:00",
						duration_minutes: 60,
						timezone: "America/Chicago",
					},
					service: "HVAC replacement consultation",
					intake_status: "complete",
				},
				lead_status: "qualified",
				source: "inbound_call",
				notes: [
					{
						title: "Qualification notes",
						body: "Homeowner. Budget: $10-15k. Decision maker. Wants high-efficiency. Timeline: before winter.",
						created_at: "2026-07-08T15:02:00Z",
					},
				],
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
				notes: [
					{
						title: "Qualification notes",
						body: "Pre-approved $600k. Cash buyer. No contingency. Timeline: 60 days. Viewed 3 properties already.",
						created_at: "2026-07-08T15:02:00Z",
					},
				],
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
					action: "book",
					requested_slot: {
						date: "2026-07-15",
						time: "10:00",
						duration_minutes: 30,
						timezone: "America/Chicago",
					},
					service: "General consultation",
					intake_status: "needs_followup",
				},
				lead_status: "needs_followup",
				source: "inbound_call",
				notes: [
					{
						title: "Qualification notes",
						body: "Requires further qualification.",
						created_at: "2026-07-08T15:02:00Z",
					},
				],
				intake_status: "needs_followup",
			},
		},
	},
	existing_customer: {
		intakeSchema: "missed-call-followup",
		crmMapping: {
			...commonCRMMapping,
			call_meta: "Industry-specific details.call_meta",
			reason_for_call: "Need/requested outcome",
			voicemail_transcript: "Industry-specific details.voicemail_transcript",
			callback_window: "Promised timeframe",
			urgency: "Urgency",
		},
		examplePayloads: {
			saas: {
				contact: {
					name: "Priya Desai",
					phone: "+15555550143",
					email: "priya.desai@example.com",
					intent: "Existing customer - billing question",
					preferred_contact_method: "email",
				},
				call_meta: {
					received_at: "2026-07-08T16:30:00Z",
					direction: "inbound",
					answered: false,
				},
				reason_for_call:
					"Invoice discrepancy - charged for 55 users instead of 50",
				voicemail_transcript:
					"Hi, this is Priya from Acme Corp. I noticed an invoice discrepancy...",
				callback_window: {
					start: "2026-07-09T13:00:00Z",
					end: "2026-07-09T17:00:00Z",
				},
				urgency: "low",
				intake_status: "needs_followup",
			},
			home_services: {
				contact: {
					name: "Marcus Lee",
					phone: "+15555550199",
					intent: "Existing customer - follow up on HVAC repair",
					preferred_contact_method: "phone",
				},
				call_meta: {
					received_at: "2026-07-08T14:00:00Z",
					direction: "inbound",
					answered: false,
				},
				reason_for_call:
					"Follow-up on furnace repair completed yesterday - confirm everything working",
				voicemail_transcript:
					"Hi Marcus, this is Alex from Raw Ideas following up on your furnace repair...",
				callback_window: {
					start: "2026-07-09T08:00:00Z",
					end: "2026-07-09T12:00:00Z",
				},
				urgency: "low",
				intake_status: "complete",
			},
			healthcare: {
				contact: {
					name: "Dr. Sarah Chen",
					phone: "+15555550200",
					intent: "Existing customer - MRI service contract question",
					preferred_contact_method: "email",
				},
				call_meta: {
					received_at: "2026-07-08T10:00:00Z",
					direction: "inbound",
					answered: false,
				},
				reason_for_call:
					"Question about coverage for emergency calibration service",
				voicemail_transcript:
					"Hi, this is Dr. Chen calling about our MRI service contract...",
				callback_window: {
					start: "2026-07-09T09:00:00Z",
					end: "2026-07-09T17:00:00Z",
				},
				urgency: "low",
				intake_status: "needs_followup",
			},
			default: {
				contact: {
					name: "John Doe",
					phone: "+15555550000",
					intent: "Existing customer follow-up",
					preferred_contact_method: "phone",
				},
				call_meta: {
					received_at: "2026-07-08T12:00:00Z",
					direction: "inbound",
					answered: false,
				},
				reason_for_call: "General follow-up",
				voicemail_transcript: "Hi, this is a follow-up call...",
				callback_window: {
					start: "2026-07-09T08:00:00Z",
					end: "2026-07-09T17:00:00Z",
				},
				urgency: "low",
				intake_status: "needs_followup",
			},
		},
	},
	after_hours_callback: {
		intakeSchema: "missed-call-followup",
		crmMapping: {
			...commonCRMMapping,
			call_meta: "Industry-specific details.call_meta",
			reason_for_call: "Need/requested outcome",
			voicemail_transcript: "Industry-specific details.voicemail_transcript",
			callback_window: "Promised timeframe",
			urgency: "Urgency",
		},
		examplePayloads: {
			home_services: {
				contact: {
					name: "Marcus Lee",
					phone: "+15555550199",
					intent: "After-hours emergency - no heat",
					preferred_contact_method: "phone",
				},
				call_meta: {
					received_at: "2026-07-08T02:30:00Z",
					direction: "inbound",
					answered: false,
				},
				reason_for_call:
					"Furnace stopped working overnight, temperature dropping, infant in home",
				voicemail_transcript:
					"Emergency! Furnace stopped working, temperature dropping fast, we have an infant. Please call back immediately.",
				callback_window: {
					start: "2026-07-08T06:00:00Z",
					end: "2026-07-08T10:00:00Z",
				},
				urgency: "emergency",
				intake_status: "could_not_complete",
			},
			saas: {
				contact: {
					name: "Priya Desai",
					phone: "+15555550143",
					email: "priya.desai@example.com",
					intent: "After-hours - production alert",
					preferred_contact_method: "phone",
				},
				call_meta: {
					received_at: "2026-07-08T03:15:00Z",
					direction: "inbound",
					answered: false,
				},
				reason_for_call:
					"PagerDuty alert - API latency spike, auto-scaling not triggering",
				voicemail_transcript:
					"Alert: API latency spike detected. Auto-scaling not triggering. Need immediate investigation.",
				callback_window: {
					start: "2026-07-08T06:00:00Z",
					end: "2026-07-08T09:00:00Z",
				},
				urgency: "high",
				intake_status: "needs_followup",
			},
			healthcare: {
				contact: {
					name: "Dr. Sarah Chen",
					phone: "+15555550200",
					intent: "After-hours - equipment failure",
					preferred_contact_method: "phone",
				},
				call_meta: {
					received_at: "2026-07-08T01:45:00Z",
					direction: "inbound",
					answered: false,
				},
				reason_for_call:
					"MRI system emergency stop during overnight scan, patient safety review needed",
				voicemail_transcript:
					"MRI emergency stop during scan. Patient safety review required. Contact radiology director immediately.",
				callback_window: {
					start: "2026-07-08T06:00:00Z",
					end: "2026-07-08T12:00:00Z",
				},
				urgency: "emergency",
				intake_status: "could_not_complete",
			},
			default: {
				contact: {
					name: "John Doe",
					phone: "+15555550000",
					intent: "After-hours callback request",
					preferred_contact_method: "phone",
				},
				call_meta: {
					received_at: "2026-07-08T02:00:00Z",
					direction: "inbound",
					answered: false,
				},
				reason_for_call: "After-hours message",
				voicemail_transcript: "Please call me back during business hours.",
				callback_window: {
					start: "2026-07-08T08:00:00Z",
					end: "2026-07-08T12:00:00Z",
				},
				urgency: "medium",
				intake_status: "needs_followup",
			},
		},
	},
};

function convertScript(industry, callType, content) {
	const config = callTypeConfigs[callType];
	if (!config) {
		console.warn(`No config for call type: ${callType}`);
		return null;
	}

	const metadata = extractMetadata(content, industry, callType);
	const phases = extractPhases(content);
	const examplePayload =
		config.examplePayloads[industry] ?? config.examplePayloads.default;

	return {
		metadata: {
			...metadata,
			intake_schema: config.intakeSchema,
			crm_mapping: config.crmMapping,
			example_payload: examplePayload,
		},
		script_structure: { phases },
		intake_schema: config.intakeSchema,
		crm_mapping: config.crmMapping,
		example_payload: examplePayload,
	};
}

function main() {
	console.log("Converting inbound scripts to JSON...");

	mkdirSync(OUTPUT_DIR, { recursive: true });

	const files = readdirSync(SCRIPTS_DIR).filter((f) => f.endsWith(".md"));
	console.log(`Found ${files.length} script files`);

	let converted = 0;
	let skipped = 0;

	for (const file of files) {
		const parsed = parseScriptFilename(file);
		if (!parsed) {
			console.warn(`Skipping unrecognized filename: ${file}`);
			skipped++;
			continue;
		}

		const { industry, callType } = parsed;
		const content = readFileSync(join(SCRIPTS_DIR, file), "utf8");

		const scriptJson = convertScript(industry, callType, content);
		if (!scriptJson) {
			skipped++;
			continue;
		}

		const outputFile = join(OUTPUT_DIR, industry, `${callType}.json`);
		mkdirSync(join(OUTPUT_DIR, industry), { recursive: true });
		writeFileSync(outputFile, JSON.stringify(scriptJson, null, 2));
		converted++;

		if (converted % 10 === 0) {
			console.log(`  Converted ${converted}...`);
		}
	}

	console.log(`\nDone! Converted: ${converted}, Skipped: ${skipped}`);
	console.log(`Output directory: ${OUTPUT_DIR}`);
}

main();
