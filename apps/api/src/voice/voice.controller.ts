import {
	Body,
	Controller,
	HttpCode,
	Post,
} from "@nestjs/common";
import { AllowAnonymous } from "@thallesp/nestjs-better-auth";
import { VoiceService } from "./voice.service";

@Controller("inbound/voice")
export class VoiceController {
	constructor(private readonly voice: VoiceService) {}

	@Post("telnyx")
	@AllowAnonymous()
	async telnyx(@Body() body: unknown) {
		return this.voice.handleTelnyxWebhook(body);
	}

	@Post("jambonz")
	@AllowAnonymous()
	@HttpCode(200)
	async jambonz(@Body() body: unknown) {
		return this.voice.handleJambonzInbound(body);
	}

	@Post("jambonz/gather")
	@AllowAnonymous()
	@HttpCode(200)
	async jambonzGather(@Body() body: unknown) {
		return this.voice.handleJambonzGather(body);
	}

	@Post("jambonz/register")
	@AllowAnonymous()
	@HttpCode(200)
	async jambonzRegister(@Body() body: unknown) {
		return this.voice.handleJambonzRegister(body);
	}

	@Post("jambonz/call-status")
	@AllowAnonymous()
	@HttpCode(200)
	async jambonzCallStatus(@Body() body: unknown) {
		return this.voice.handleJambonzCallStatus(body);
	}

	@Post("jambonz/recording")
	@AllowAnonymous()
	@HttpCode(200)
	async jambonzRecording(@Body() body: unknown) {
		return this.voice.handleJambonzRecording(body);
	}

	@Post("jambonz/tools/search-knowledge-base")
	@AllowAnonymous()
	@HttpCode(200)
	async searchKnowledgeBase(@Body() body: unknown) {
		return this.voice.searchKnowledgeBase(body);
	}

	@Post("jambonz/tools/escalate-to-human")
	@AllowAnonymous()
	@HttpCode(200)
	async escalateToHuman(@Body() body: unknown) {
		return this.voice.escalateToHuman(body);
	}
}
