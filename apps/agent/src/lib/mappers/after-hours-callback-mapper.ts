import { BaseMapper } from "./base-mapper.js";
import { CRMMapping } from "./types.js";

export class AfterHoursCallbackMapper extends BaseMapper {
	readonly callType = "after_hours_callback";
	readonly intakeSchema = "missed-call-followup";
	readonly industryOverrides = {};

	extractCRMMapping(): CRMMapping {
		return {
			...this.commonCRMMapping,
			original_call_time: "Industry-specific details.original_call_time",
			reason: "Need/requested outcome",
			callback_window: "Promised timeframe",
			attempted_contact: "Outstanding questions",
			urgency: "Urgency",
		};
	}

	buildExamplePayload(industry: string): Record<string, unknown> {
		const industryExamples: Record<string, Record<string, unknown>> = {
			home_services: {
				contact: {
					name: "Marcus Lee",
					phone: "+15555550199",
					intent: "After-hours emergency - no heat",
					preferred_contact_method: "phone",
				},
				original_call_time: "2026-07-08T02:30:00Z",
				reason:
					"Furnace stopped working overnight, temperature dropping, infant in home",
				callback_window: {
					start: "2026-07-08T06:00:00Z",
					end: "2026-07-08T10:00:00Z",
				},
				attempted_contact: "Emergency voicemail left, on-call tech dispatched",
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
				original_call_time: "2026-07-08T03:15:00Z",
				reason:
					"PagerDuty alert - API latency spike, auto-scaling not triggering",
				callback_window: {
					start: "2026-07-08T06:00:00Z",
					end: "2026-07-08T09:00:00Z",
				},
				attempted_contact: "Slack alert sent to on-call, pager escalated",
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
				original_call_time: "2026-07-08T01:45:00Z",
				reason:
					"MRI system emergency stop during overnight scan, patient safety review needed",
				callback_window: {
					start: "2026-07-08T06:00:00Z",
					end: "2026-07-08T12:00:00Z",
				},
				attempted_contact:
					"Radiology director notified, physics team on standby",
				urgency: "critical",
				intake_status: "could_not_complete",
			},
			default: {
				contact: {
					name: "John Doe",
					phone: "+15555550000",
					intent: "After-hours callback request",
					preferred_contact_method: "phone",
				},
				original_call_time: "2026-07-08T02:00:00Z",
				reason: "After-hours message",
				callback_window: {
					start: "2026-07-08T08:00:00Z",
					end: "2026-07-08T12:00:00Z",
				},
				attempted_contact: "Message taken",
				urgency: "medium",
				intake_status: "needs_followup",
			},
		};

		return industryExamples[industry] ?? industryExamples.default;
	}
}
