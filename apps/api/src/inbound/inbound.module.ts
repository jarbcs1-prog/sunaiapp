import { Module } from "@nestjs/common";
import { GoogleModule } from "../google/google.module";
import { TrpcModule } from "../trpc/trpc.module";
import { ApprovalsService } from "./approvals.service";
import { BookingService } from "./booking.service";
import { ContentAgentService } from "./content-agent.service";
import { DistributionService } from "./distribution.service";
import { InboundController } from "./inbound.controller";
import { InboundRouter } from "./inbound.router";
import { InboundService } from "./inbound.service";
import { InboundAgentService } from "./inbound-agent.service";
import { KnowledgeService } from "./kb.service";
import { MetricsService } from "./metrics.service";
import { PitchesService } from "./pitches.service";
import { SuccessAgentService } from "./success-agent.service";
import { ToolGateway } from "./tool-gateway";

@Module({
	imports: [TrpcModule, GoogleModule],
	controllers: [InboundController],
	providers: [
		InboundService,
		InboundAgentService,
		SuccessAgentService,
		ContentAgentService,
		KnowledgeService,
		ToolGateway,
		ApprovalsService,
		DistributionService,
		MetricsService,
		PitchesService,
		InboundRouter,
		BookingService,
	],
})
export class InboundModule {}
