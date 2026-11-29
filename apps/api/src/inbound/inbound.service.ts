import { randomUUID } from "node:crypto";
import { Injectable, Logger } from "@nestjs/common";
import { type Db, type Prisma } from "@sunai/db";
import { InjectDatabase } from "../database/database.constants";
import { ContentAgentService } from "./content-agent.service";
import type { CsatDto, FormIngressDto } from "./inbound.dto";
import { InboundAgentService } from "./inbound-agent.service";
import { getWorkspaceLanguage } from "./language";
import { routeMessage } from "./router";
import { SuccessAgentService } from "./success-agent.service";

const MAX_NAME_PART = 100;

@Injectable()
export class InboundService {
	private readonly logger = new Logger(InboundService.name);

	constructor(
		@InjectDatabase() private readonly db: Db,
		private readonly agent: InboundAgentService,
		private readonly successAgent: SuccessAgentService,
		private readonly contentAgent: ContentAgentService,
	) {}

	async ingestForm(dto: FormIngressDto) {
		const traceId = randomUUID();

		const trimmedName = dto.name.trim();
		const spaceIndex = trimmedName.indexOf(" ");
		const firstName = (
			spaceIndex === -1 ? trimmedName : trimmedName.slice(0, spaceIndex)
		).slice(0, MAX_NAME_PART);
		const lastName =
			spaceIndex === -1
				? undefined
				: trimmedName
						.slice(spaceIndex + 1)
						.trim()
						.slice(0, MAX_NAME_PART) || undefined;

		const email = dto.email.trim().toLowerCase();

		const contact = await this.db.contact.upsert({
			where: { email },
			create: {
				firstName,
				lastName,
				email,
				source: "FORM",
				lastActivityAt: new Date(),
			},
			update: {
				lastActivityAt: new Date(),
			},
		});

		const event = await this.db.inboundEvent.create({
			data: {
				traceId,
				channel: "form",
				status: "received",
				name: trimmedName,
				email,
				company: dto.company?.trim() || undefined,
				message: dto.message,
				consentMarketing: dto.consentMarketing,
				consentChat: dto.consentChat ?? false,
				contactId: contact.id,
				payload: {
					pageUrl: dto.pageUrl ?? null,
					submittedAt: new Date().toISOString(),
				},
			},
		});

		let status: "routed" | "needs_human" | "received" | "drafted" = "received";
		let routeInfo: Prisma.InputJsonObject | undefined;
		try {
			const decision = await routeMessage({
				eventId: event.id,
				traceId,
				channel: "form",
				message: dto.message,
				language: await getWorkspaceLanguage(this.db),
				customer: {
					isAuthenticated: false,
					lifecycleStage: "visitor",
					consentMarketing: dto.consentMarketing,
					consentChat: dto.consentChat ?? false,
					hasOpenSupportTicket: false,
				},
			});
			status = decision.route === "human_escalation" ? "needs_human" : "routed";
			routeInfo = {
				route: decision.route,
				workflow: decision.workflow,
				decisionSource: decision.decisionSource,
				reason: decision.reason,
				confidence: decision.confidence,
				riskTier: decision.riskTier,
				requiresHumanReview: decision.requiresHumanReview,
				plan: (decision.plan ?? null) as unknown as Prisma.InputJsonValue,
			};
			await this.db.inboundEvent.update({
				where: { id: event.id },
				data: {
					status,
					route: decision.route,
					payload: {
						pageUrl: dto.pageUrl ?? null,
						submittedAt: new Date().toISOString(),
						route: routeInfo,
					},
				},
			});
		} catch (error) {
			this.logger.error(
				{ message: "Inbound routing failed", traceId },
				error instanceof Error ? error.stack : String(error),
			);
		}

		if (routeInfo?.route === "success_agent") {
			try {
				const result = await this.successAgent.handle(event.id);
				if (result) {
					const needsHuman = result.reply.actions.some(
						(action) =>
							action === "handoff_to_human" || action === "flag_churn_risk",
					);
					status = needsHuman ? "needs_human" : "drafted";
				}
			} catch (error) {
				this.logger.error(
					{ message: "Success agent handling failed", traceId },
					error instanceof Error ? error.stack : String(error),
				);
			}
		} else if (routeInfo?.route === "content_agent") {
			try {
				const result = await this.contentAgent.handle(event.id);
				if (result) {
					status = result.reply.handoff_recommended ? "needs_human" : "drafted";
				}
			} catch (error) {
				this.logger.error(
					{ message: "Content agent handling failed", traceId },
					error instanceof Error ? error.stack : String(error),
				);
			}
		} else if (routeInfo?.route === "inbound_agent") {
			try {
				const result = await this.agent.handle(event.id);
				if (result) {
					status = result.reply.handoff_recommended ? "needs_human" : "drafted";
				}
			} catch (error) {
				this.logger.error(
					{ message: "Inbound agent handling failed", traceId },
					error instanceof Error ? error.stack : String(error),
				);
			}
		}

		this.logger.log({
			message: "Inbound form event received",
			traceId,
			contactId: contact.id,
			eventId: event.id,
			status,
		});

		return {
			traceId,
			eventId: event.id,
			contactId: contact.id,
			status,
			route: routeInfo?.route,
		};
	}

	async ingestCsat(dto: CsatDto) {
		const traceId = randomUUID();
		const email = dto.email.trim().toLowerCase();
		const contact = await this.db.contact.findUnique({ where: { email } });
		const event = await this.db.inboundEvent.create({
			data: {
				traceId,
				channel: "csat",
				status: "received",
				email,
				contactId: contact?.id,
				consentMarketing: false,
				payload: {
					score: dto.score,
					comment: dto.comment ?? null,
					relatedTraceId: dto.traceId ?? null,
					submittedAt: new Date().toISOString(),
				},
			},
		});
		this.logger.log({
			message: "CSAT response received",
			traceId,
			score: dto.score,
		});
		return { traceId, eventId: event.id, status: "received" as const };
	}

	async listRecent(limit = 50) {
		const take = Math.min(Math.max(limit, 1), 200);
		return this.db.inboundEvent.findMany({
			orderBy: { createdAt: "desc" },
			take,
			select: {
				id: true,
				traceId: true,
				channel: true,
				status: true,
				name: true,
				email: true,
				company: true,
				message: true,
				consentMarketing: true,
				consentChat: true,
				contactId: true,
				createdAt: true,
			},
		});
	}
}
