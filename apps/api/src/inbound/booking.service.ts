import { randomUUID } from "node:crypto";
import {
	ConflictException,
	Injectable,
	Logger,
	ServiceUnavailableException,
} from "@nestjs/common";
import type { Db } from "@sunai/db";
import { InjectDatabase } from "../database/database.constants";
import { CalendarClient } from "../google/calendar.client";
import { GoogleTokenService } from "../google/google-token.service";
import type { BookingDto } from "./inbound.dto";
import { ToolGateway } from "./tool-gateway";

const SLOT_MINUTES = 30;
const DAY_START_HOUR = 9;
const DAY_END_HOUR = 17;
const MAX_SLOTS = 30;

@Injectable()
export class BookingService {
	private readonly logger = new Logger(BookingService.name);

	constructor(
		@InjectDatabase() private readonly db: Db,
		private readonly tokens: GoogleTokenService,
		private readonly calendar: CalendarClient,
		private readonly gateway: ToolGateway,
	) {}

	private async calendarUserId(): Promise<string> {
		const mailbox = await this.db.mailboxSync.findFirst({
			where: { source: "calendar" },
			orderBy: { createdAt: "asc" },
			select: { userId: true },
		});
		if (!mailbox) {
			throw new ServiceUnavailableException(
				"No calendar account is connected for booking.",
			);
		}
		return mailbox.userId;
	}

	async slots(fromIso: string | undefined, days: number) {
		const userId = await this.calendarUserId();
		const token = await this.tokens.accessTokenFor(userId, "calendar");
		if (token.outcome !== "ok") {
			throw new ServiceUnavailableException(
				`Calendar token unavailable: ${token.reason}`,
			);
		}

		const from = fromIso ? new Date(fromIso) : new Date();
		if (Number.isNaN(from.getTime())) {
			throw new ConflictException("Invalid from timestamp");
		}
		const horizon = new Date(from.getTime() + Math.min(days, 14) * 86_400_000);

		const busyResult = await this.calendar.freeBusy(
			token.accessToken,
			from.toISOString(),
			horizon.toISOString(),
		);
		if (busyResult.outcome !== "ok") {
			throw new ServiceUnavailableException(
				`Calendar free/busy check failed: ${busyResult.reason}`,
			);
		}
		const busy = busyResult.data.calendars?.primary?.busy ?? [];

		const slots: Array<{ start: string; end: string }> = [];
		const cursor = new Date(from);
		while (slots.length < MAX_SLOTS && cursor < horizon) {
			const day = cursor.getUTCDay();
			const hour = cursor.getUTCHours();
			const inBusinessDay = day >= 1 && day <= 5;
			if (
				inBusinessDay &&
				hour >= DAY_START_HOUR &&
				hour < DAY_END_HOUR &&
				cursor.getTime() > Date.now() + 60 * 60 * 1000
			) {
				const slotEnd = new Date(cursor.getTime() + SLOT_MINUTES * 60_000);
				const overlaps = busy.some(
					(b) =>
						new Date(b.start).getTime() < slotEnd.getTime() &&
						new Date(b.end).getTime() > cursor.getTime(),
				);
				if (!overlaps) {
					slots.push({
						start: cursor.toISOString(),
						end: slotEnd.toISOString(),
					});
				}
			}
			cursor.setTime(cursor.getTime() + SLOT_MINUTES * 60_000);
		}

		return { slots };
	}

	async book(dto: BookingDto) {
		const userId = await this.calendarUserId();
		const token = await this.tokens.accessTokenFor(userId, "calendar");
		if (token.outcome !== "ok") {
			throw new ServiceUnavailableException(
				`Calendar token unavailable: ${token.reason}`,
			);
		}

		const start = new Date(dto.start);
		if (Number.isNaN(start.getTime())) {
			throw new ConflictException("Invalid start timestamp");
		}
		const end = new Date(start.getTime() + SLOT_MINUTES * 60_000);

		const busyResult = await this.calendar.freeBusy(
			token.accessToken,
			start.toISOString(),
			end.toISOString(),
		);
		if (busyResult.outcome !== "ok") {
			throw new ServiceUnavailableException(
				`Calendar free/busy check failed: ${busyResult.reason}`,
			);
		}
		const busy = busyResult.data.calendars?.primary?.busy ?? [];
		if (busy.length > 0) {
			throw new ConflictException("That slot is no longer available");
		}

		const name = dto.name.trim();
		const email = dto.email.trim().toLowerCase();

		const eventResult = await this.calendar.insertEvent(token.accessToken, {
			summary: `Sunai demo — ${name}`,
			description: `Inbound demo booked via Sunai.\nProspect: ${name} <${email}>`,
			start: start.toISOString(),
			end: end.toISOString(),
			attendees: [email],
		});
		if (eventResult.outcome !== "ok") {
			throw new ServiceUnavailableException(
				`Calendar booking failed: ${eventResult.reason}`,
			);
		}

		const firstName = name.split(" ")[0] ?? name;
		const contact = await this.db.contact.upsert({
			where: { email },
			create: {
				firstName,
				lastName: name.split(" ").slice(1).join(" ") || undefined,
				email,
				source: "FORM",
				lifecycleStage: "marketing_qualified_lead",
				lastActivityAt: new Date(),
			},
			update: { lastActivityAt: new Date() },
		});

		const traceId = randomUUID();
		await this.db.inboundEvent.create({
			data: {
				traceId,
				channel: "booking",
				status: "routed",
				route: "booking",
				name,
				email,
				contactId: contact.id,
				consentMarketing: true,
				payload: {
					calendarEventId: eventResult.data.id ?? null,
					calendarEventLink: eventResult.data.htmlLink ?? null,
					start: start.toISOString(),
					end: end.toISOString(),
				},
			},
		});

		this.logger.log({
			message: "Demo booked",
			traceId,
			contactId: contact.id,
			email,
			start: start.toISOString(),
		});

		if (dto.consentMarketing) {
			const surveyUrl =
				process.env.CSAT_SURVEY_URL?.trim() || "https://example.com/csat";
			const firstName = name.split(" ")[0] ?? name;
			await this.gateway.execute(
				"success_agent",
				"send_survey",
				{ sessionId: traceId, traceId, contactId: contact.id },
				{
					to: email,
					subject: "How did we do? (2 minutes)",
					body: `Hi ${firstName},\n\nThanks for choosing Sunai. Your feedback shapes what we build and how we support you.\n\nHow did our booking/demo process feel to you? Rate it here: ${surveyUrl}?trace=${traceId}\n\n— The Sunai team`,
				},
				async () => ({ status: "queued_for_sending" }),
			);
		}

		return {
			status: "booked" as const,
			traceId,
			calendarEventId: eventResult.data.id ?? null,
			calendarEventLink: eventResult.data.htmlLink ?? null,
		};
	}
}
