import {
	BadRequestException,
	Injectable,
	Logger,
	NotFoundException,
} from "@nestjs/common";
import type { Db } from "@sunai/db";
import { InjectDatabase } from "../database/database.constants";
import { GmailClient } from "../google/gmail.client";
import { GoogleTokenService } from "../google/google-token.service";

@Injectable()
export class ApprovalsService {
	private readonly logger = new Logger(ApprovalsService.name);

	constructor(
		@InjectDatabase() private readonly db: Db,
		private readonly tokens: GoogleTokenService,
		private readonly gmail: GmailClient,
	) {}

	async list(status: string, limit: number) {
		return this.db.approvalRequest.findMany({
			where: { status },
			orderBy: { createdAt: "desc" },
			take: limit,
		});
	}

	async reviewQueue(limit: number) {
		const events = await this.db.inboundEvent.findMany({
			where: { status: { in: ["needs_human", "drafted"] } },
			orderBy: { createdAt: "desc" },
			take: limit,
			select: {
				id: true,
				traceId: true,
				channel: true,
				status: true,
				name: true,
				email: true,
				company: true,
				message: true,
				payload: true,
				createdAt: true,
			},
		});
		return events;
	}

	async reject(id: string, reviewerId: string) {
		const approval = await this.db.approvalRequest.findUnique({
			where: { id },
		});
		if (!approval) throw new NotFoundException("Approval not found");
		if (approval.status !== "pending") {
			throw new BadRequestException("Approval is no longer pending");
		}
		return this.db.approvalRequest.update({
			where: { id },
			data: { status: "rejected", reviewerId, decidedAt: new Date() },
		});
	}

	async approve(id: string, reviewerId: string) {
		const approval = await this.db.approvalRequest.findUnique({
			where: { id },
		});
		if (!approval) throw new NotFoundException("Approval not found");
		if (approval.status !== "pending") {
			throw new BadRequestException("Approval is no longer pending");
		}

		const outcome = await this.execute(approval.tool, approval.args);

		return this.db.approvalRequest.update({
			where: { id },
			data: {
				status: outcome.ok ? "executed" : "failed",
				result: outcome.detail,
				reviewerId,
				decidedAt: new Date(),
			},
		});
	}

	private async execute(
		tool: string,
		args: unknown,
	): Promise<{ ok: boolean; detail: string }> {
		switch (tool) {
			case "send_email":
			case "send_survey":
				return this.executeSendEmail(args);
			default:
				return { ok: false, detail: `No executor for tool ${tool}` };
		}
	}

	private async executeSendEmail(
		args: unknown,
	): Promise<{ ok: boolean; detail: string }> {
		const parsed = args as { to?: string; subject?: string; body?: string };
		if (!parsed?.to || !parsed?.subject || !parsed?.body) {
			return { ok: false, detail: "send_email args missing to/subject/body" };
		}

		const mailbox = await this.db.mailboxSync.findFirst({
			where: { source: "gmail" },
			orderBy: { createdAt: "asc" },
			select: { userId: true },
		});
		if (!mailbox) {
			return { ok: false, detail: "No Gmail mailbox is connected" };
		}

		const token = await this.tokens.accessTokenFor(mailbox.userId, "gmail");
		if (token.outcome !== "ok") {
			return { ok: false, detail: `Gmail token unavailable: ${token.reason}` };
		}

		const result = await this.gmail.sendMessage(token.accessToken, {
			to: parsed.to,
			subject: parsed.subject,
			body: parsed.body,
		});

		if (result.outcome !== "ok") {
			this.logger.warn({ message: "Gmail send failed", reason: result.reason });
			return { ok: false, detail: `Gmail send failed: ${result.reason}` };
		}
		return {
			ok: true,
			detail: `Gmail message sent (id ${result.data.id ?? "unknown"})`,
		};
	}
}
