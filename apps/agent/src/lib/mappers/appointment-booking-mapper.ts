import { BaseMapper } from "./base-mapper.js";
import { CRMMapping } from "./types.js";

export class AppointmentBookingMapper extends BaseMapper {
	readonly callType = "appointment_booking";
	readonly intakeSchema = "appointment-request";
	readonly industryOverrides = {};

	extractCRMMapping(): CRMMapping {
		return {
			...this.commonCRMMapping,
			action: "Need/requested outcome",
			requested_slot: "Promised timeframe",
			service: "Industry-specific details.service",
			"attendee.name": "Industry-specific details.attendee_name",
			"attendee.email": "Industry-specific details.attendee_email",
			alternate_slots: "Industry-specific details.alternate_slots",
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
				attendee: {
					name: "Priya Desai",
					email: "priya.desai@example.com",
				},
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
				attendee: {
					name: "Marcus Lee",
				},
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
				attendee: {
					name: "Dr. Sarah Chen",
					email: "sarah.chen@hospital.org",
				},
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
				attendee: {
					name: "James Wilson",
					email: "j.wilson@grandresort.com",
				},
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
				attendee: {
					name: "Maria Rodriguez",
					email: "maria.r@email.com",
				},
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
		};

		return industryExamples[industry] ?? industryExamples.default;
	}
}
