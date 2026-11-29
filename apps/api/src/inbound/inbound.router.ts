import { Inject } from "@nestjs/common";
import { Ctx, Input, Mutation, Query, Router } from "nestjs-trpc";
import type { z } from "zod";
import type { AuthedTrpcContext } from "../trpc/context.types";
import { ApprovalsService } from "./approvals.service";
import { DistributionService } from "./distribution.service";
import {
	approvalIdInput,
	approvalsQueryInput,
	distributionDraftInput,
	metricsQueryInput,
	pitchDeleteInput,
	pitchIdActiveInput,
	pitchImportInput,
	reviewQueueQueryInput,
} from "./inbound.contracts";
import { MetricsService } from "./metrics.service";
import { PitchesService } from "./pitches.service";

@Router({ alias: "inbound" })
export class InboundRouter {
	constructor(
		@Inject(ApprovalsService) private readonly service: ApprovalsService,
		@Inject(DistributionService)
		private readonly distribution: DistributionService,
		@Inject(MetricsService) private readonly metricsService: MetricsService,
		@Inject(PitchesService)
		private readonly pitchesService: PitchesService,
	) {}

	@Query({ input: metricsQueryInput })
	async metrics(
		@Input() input: z.infer<typeof metricsQueryInput>,
	): Promise<unknown> {
		return this.metricsService.compute(input.windowDays);
	}

	@Query({ input: approvalsQueryInput })
	async approvals(
		@Input() input: z.infer<typeof approvalsQueryInput>,
	): Promise<unknown> {
		return this.service.list(input.status, input.limit);
	}

	@Query({ input: reviewQueueQueryInput })
	async reviewQueue(
		@Input() input: z.infer<typeof reviewQueueQueryInput>,
	): Promise<unknown> {
		return this.service.reviewQueue(input.limit);
	}

	@Query()
	async pitches(): Promise<unknown> {
		return this.pitchesService.list();
	}

	@Mutation({ input: pitchImportInput })
	async importPitch(
		@Input() input: z.infer<typeof pitchImportInput>,
	): Promise<unknown> {
		return this.pitchesService.importPitch(input.name, input.rawJson);
	}

	@Mutation({ input: pitchIdActiveInput })
	async setPitchActive(
		@Input() input: z.infer<typeof pitchIdActiveInput>,
	): Promise<unknown> {
		return this.pitchesService.setActive(input.id, input.active);
	}

	@Mutation({ input: pitchDeleteInput })
	async deletePitch(
		@Input() input: z.infer<typeof pitchDeleteInput>,
	): Promise<unknown> {
		return this.pitchesService.remove(input.id);
	}

	@Mutation({ input: distributionDraftInput })
	async draftDistribution(
		@Input() input: z.infer<typeof distributionDraftInput>,
	): Promise<unknown> {
		return this.distribution.draft(input.docId, input.channels);
	}

	@Mutation({ input: approvalIdInput })
	async approve(
		@Ctx() ctx: AuthedTrpcContext,
		@Input() input: z.infer<typeof approvalIdInput>,
	): Promise<unknown> {
		return this.service.approve(input.id, ctx.user.id);
	}

	@Mutation({ input: approvalIdInput })
	async reject(
		@Ctx() ctx: AuthedTrpcContext,
		@Input() input: z.infer<typeof approvalIdInput>,
	): Promise<unknown> {
		return this.service.reject(input.id, ctx.user.id);
	}
}
