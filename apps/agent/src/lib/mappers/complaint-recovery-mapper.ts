import { BaseMapper } from "./base-mapper.js";
import { CRMMapping } from "./types.js";

export class ComplaintRecoveryMapper extends BaseMapper {
	readonly callType = "complaint_recovery";
	readonly intakeSchema = "emergency-escalation";
	readonly industryOverrides = {
		saas: "emergency-escalation",
		technology: "emergency-escalation",
	};

	extractCRMMapping(): CRMMapping {
		return {
			...this.commonCRMMapping,
			emergency_type: "Need/requested outcome",
			severity: "Urgency",
			recommended_action: "Agreed next action",
			occurred_at: "Industry-specific details.occurred_at",
			location: "Industry-specific details.location",
			details: "Industry-specific details",
			attempted_resolution: "Outstanding questions",
			intake_status: "Qualification status",
		};
	}

	buildExamplePayload(industry: string): Record<string, unknown> {
		const industryExamples: Record<string, Record<string, unknown>> = {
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
		};

		return industryExamples[industry] ?? industryExamples.default;
	}
}
