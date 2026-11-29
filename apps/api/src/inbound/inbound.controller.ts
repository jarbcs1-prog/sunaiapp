import {
	Body,
	Controller,
	DefaultValuePipe,
	Get,
	ParseIntPipe,
	Post,
	Query,
} from "@nestjs/common";
import { AllowAnonymous } from "@thallesp/nestjs-better-auth";
import { BookingService } from "./booking.service";
import { BookingDto, CsatDto, FormIngressDto } from "./inbound.dto";
import { InboundService } from "./inbound.service";

@Controller("inbound")
export class InboundController {
	constructor(
		private readonly inbound: InboundService,
		private readonly booking: BookingService,
	) {}

	@Post("form")
	@AllowAnonymous()
	async submitForm(@Body() dto: FormIngressDto) {
		return this.inbound.ingestForm(dto);
	}

	@Get("slots")
	@AllowAnonymous()
	async slots(
		@Query("from") from?: string,
		@Query("days", new DefaultValuePipe(7), ParseIntPipe) days?: number,
	) {
		return this.booking.slots(from, days ?? 7);
	}

	@Post("csat")
	@AllowAnonymous()
	async csat(@Body() dto: CsatDto) {
		return this.inbound.ingestCsat(dto);
	}

	@Post("book")
	@AllowAnonymous()
	async book(@Body() dto: BookingDto) {
		return this.booking.book(dto);
	}

	@Get("events")
	async listEvents(
		@Query("limit", new DefaultValuePipe(50), ParseIntPipe) limit: number,
	) {
		return this.inbound.listRecent(limit);
	}
}
