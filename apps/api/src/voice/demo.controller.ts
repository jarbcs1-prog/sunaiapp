import {
	Body,
	Controller,
	Delete,
	Get,
	Headers,
	HttpCode,
	Post,
	Res,
} from "@nestjs/common";
import { AllowAnonymous } from "@thallesp/nestjs-better-auth";
import type { Response } from "express";
import { DemoService } from "./demo.service";

@Controller("inbound/voice/demo")
export class DemoController {
	constructor(private readonly demo: DemoService) {}

	@Post("session")
	@AllowAnonymous()
	@HttpCode(200)
	async session() {
		try {
			return await this.demo.createSession();
		} catch (error) {
			return { error: error instanceof Error ? error.message : "session failed" };
		}
	}

	@Get("privacy")
	@AllowAnonymous()
	@HttpCode(200)
	async privacy() {
		return await this.demo.getPrivacyNotice();
	}

	@Get("session")
	@AllowAnonymous()
	@HttpCode(200)
	async exportSession(
		@Headers("authorization") authorization: string | undefined,
	) {
		const token = authorization?.replace(/^Bearer\s+/i, "").trim();
		if (!this.demo.isValidSession(token)) {
			return { error: "invalid session" };
		}
		return await this.demo.exportSession(token ?? "");
	}

	@Delete("session")
	@AllowAnonymous()
	@HttpCode(200)
	async eraseSession(
		@Headers("authorization") authorization: string | undefined,
	) {
		const token = authorization?.replace(/^Bearer\s+/i, "").trim();
		if (!this.demo.isValidSession(token)) {
			return { error: "invalid session" };
		}
		return await this.demo.eraseSession(token ?? "");
	}

	@Post("llm")
	@AllowAnonymous()
	@HttpCode(200)
	async llm(
		@Headers("authorization") authorization: string | undefined,
		@Body() body: unknown,
		@Res() res: Response,
	) {
		const token = authorization?.replace(/^Bearer\s+/i, "").trim();
		if (!this.demo.isValidSession(token)) {
			res.status(401).json({ error: "invalid session" });
			return;
		}
		const upstream = await this.demo.relayLlm(body);
		res.status(upstream.status);
		res.setHeader(
			"content-type",
			upstream.headers.get("content-type") ?? "text/event-stream",
		);
		res.setHeader("cache-control", "no-cache");
		res.setHeader("connection", "keep-alive");
		res.flushHeaders();
		if (!upstream.body) {
			res.end();
			return;
		}
		const reader = upstream.body.getReader();
		const pump = async () => {
			for (;;) {
				const { done, value } = await reader.read();
				if (done) break;
				res.write(Buffer.from(value));
			}
			res.end();
		};
		pump().catch(() => res.end());
	}

	@Post("text")
	@AllowAnonymous()
	@HttpCode(200)
	async text(
		@Headers("authorization") authorization: string | undefined,
		@Body() body: { text?: string },
	) {
		const token = authorization?.replace(/^Bearer\s+/i, "").trim();
		if (!this.demo.isValidSession(token)) {
			return { error: "invalid session" };
		}
		return await this.demo.processTextTurn(token ?? "", body?.text ?? "");
	}

	@Post("complete")
	@AllowAnonymous()
	@HttpCode(200)
	async complete(
		@Headers("authorization") authorization: string | undefined,
		@Body() body: { transcript?: { role?: string; text?: string }[] },
	) {
		const token = authorization?.replace(/^Bearer\s+/i, "").trim();
		if (!this.demo.isValidSession(token)) {
			return { error: "invalid session" };
		}
		const transcript = (body?.transcript ?? [])
			.filter(
				(m): m is { role: string; text: string } =>
					Boolean(m?.role && m?.text),
			)
			.slice(-200);
		if (transcript.length === 0) {
			return { summary: null, artifacts: { crm: false, telegram: false, email: false } };
		}
		return this.demo.completeDemo(token ?? "", transcript);
	}
}
