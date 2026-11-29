import { randomUUID } from "node:crypto";
import { Injectable, Logger } from "@nestjs/common";
import type { Db } from "@sunai/db";
import { InjectDatabase } from "../database/database.constants";

export type ToolRiskTier = "low" | "medium" | "high";

const TOOL_POLICY: Record<string, Record<string, ToolRiskTier>> = {
	inbound_agent: {
		search_knowledge_base: "low",
		score_lead: "low",
		create_crm_task: "low",
		handoff_to_human: "low",
		send_email_draft: "medium",
		send_email: "high",
		update_pricing: "high",
		refund_account: "high",
		cancel_account: "high",
	},
	content_agent: {
		search_knowledge_base: "low",
		handoff_to_human: "low",
	},
	success_agent: {
		search_knowledge_base: "low",
		create_crm_task: "low",
		handoff_to_human: "low",
		refund_account: "high",
		cancel_account: "high",
		send_survey: "high",
	},
};

const RATE_LIMITS: Record<ToolRiskTier, { windowMs: number; max: number }> = {
	low: { windowMs: 60_000, max: 60 },
	medium: { windowMs: 60_000, max: 10 },
	high: { windowMs: 60_000, max: 2 },
};

export interface ToolContext {
	sessionId: string;
	traceId: string;
	contactId: string | null;
}

export interface ToolApprovalPending {
	status: "pending_approval";
	approvalId: string;
	tool: string;
}

@Injectable()
export class ToolGateway {
	private readonly logger = new Logger(ToolGateway.name);
	private readonly buckets = new Map<string, number[]>();

	constructor(@InjectDatabase() private readonly db: Db) {}

	riskOf(agent: string, tool: string): ToolRiskTier | undefined {
		return TOOL_POLICY[agent]?.[tool];
	}

	isAllowed(agent: string, tool: string): boolean {
		return TOOL_POLICY[agent]?.[tool] !== undefined;
	}

	private rateLimitOk(
		agent: string,
		tool: string,
		tier: ToolRiskTier,
	): boolean {
		const { windowMs, max } = RATE_LIMITS[tier];
		const key = `${agent}:${tool}`;
		const now = Date.now();
		const hits = (this.buckets.get(key) ?? []).filter(
			(timestamp) => now - timestamp < windowMs,
		);
		if (hits.length >= max) {
			this.buckets.set(key, hits);
			return false;
		}
		hits.push(now);
		this.buckets.set(key, hits);
		return true;
	}

	async execute<T>(
		agent: string,
		tool: string,
		context: ToolContext,
		args: Record<string, unknown>,
		run: () => Promise<T>,
	): Promise<T | ToolApprovalPending> {
		const tier = this.riskOf(agent, tool);
		if (!tier) {
			await this.log(agent, tool, context, false, "tool_not_allowlisted");
			throw new Error(`Tool ${tool} is not allowlisted for agent ${agent}`);
		}

		if (!this.rateLimitOk(agent, tool, tier)) {
			await this.log(agent, tool, context, false, "rate_limited");
			throw new Error(`Tool ${tool} rate limited for agent ${agent}`);
		}

		if (tier === "high") {
			const approval = await this.db.approvalRequest.create({
				data: {
					traceId: context.traceId,
					agent,
					tool,
					args: args as never,
					status: "pending",
					summary: `${agent} requested ${tool}`,
					contactId: context.contactId,
				},
			});
			await this.log(agent, tool, context, false, "awaiting_human_approval");
			return { status: "pending_approval", approvalId: approval.id, tool };
		}

		try {
			const result = await run();
			await this.log(agent, tool, context, true);
			return result;
		} catch (error) {
			await this.log(
				agent,
				tool,
				context,
				false,
				error instanceof Error ? error.message : String(error),
			);
			throw error;
		}
	}

	private async log(
		agent: string,
		tool: string,
		context: ToolContext,
		success: boolean,
		error?: string,
	) {
		try {
			await this.db.agentEvent.create({
				data: {
					id: randomUUID(),
					sessionId: context.sessionId,
					contactId: context.contactId,
					type: "tool_call",
					data: {
						agent,
						tool,
						success,
						tier: this.riskOf(agent, tool) ?? null,
						error: error ?? null,
					},
					emittedAt: new Date(),
				},
			});
		} catch (logError) {
			this.logger.error(
				{ message: "Failed to log tool call", agent, tool },
				logError instanceof Error ? logError.stack : String(logError),
			);
		}
	}
}
