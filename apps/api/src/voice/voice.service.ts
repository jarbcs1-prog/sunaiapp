import { createHash, timingSafeEqual } from "node:crypto";
import { Injectable, Logger } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { type Db } from "@sunai/db";
import { InjectDatabase } from "../database/database.constants";

interface JambonzInboundBody {
	call_sid?: string;
	from?: string;
	to?: string;
	direction?: string;
}

interface JambonzCallStatusBody {
	call_sid?: string;
	call_id?: string;
	from?: string;
	to?: string;
	duration?: number;
	call_status?: string;
	transcript?: string;
	summary?: string;
}

interface JambonzRecordingBody {
	call_sid?: string;
	call_id?: string;
	duration?: number;
	status?: string;
	s3_bucket?: string;
	s3_key?: string;
	recording_sid?: string;
}

@Injectable()
export class VoiceService {
	private readonly logger = new Logger(VoiceService.name);

	constructor(
		@InjectDatabase() private readonly db: Db,
		private readonly config: ConfigService,
	) {}

	async handleTelnyxWebhook(body: unknown) {
		const event = (body as { data?: { event_type?: string; payload?: { call_control_id?: string; from?: string; to?: string } } })?.data;
		const eventType = event?.event_type ?? null;
		const callControlId = event?.payload?.call_control_id ?? null;

		if (eventType === "call.initiated" && callControlId) {
			try {
				await this.db.call.create({
					data: {
						userId: "system",
						direction: "INBOUND",
						status: "QUEUED",
						sipCallId: callControlId,
						callerId: event?.payload?.from ?? null,
						calleeNumber: event?.payload?.to ?? null,
					},
				});
			} catch (err) {
				this.logger.warn(`Failed to persist Call for ${callControlId}: ${String(err)}`);
			}
		}

		return { ok: true, event_type: eventType, call_control_id: callControlId };
	}

	async handleJambonzInbound(body: unknown) {
		const b = (body ?? {}) as JambonzInboundBody;
		const callSid = b.call_sid ?? null;
		this.logger.log(`Jambonz inbound call ${callSid ?? "unknown"} from ${b.from ?? "unknown"}`);

		if (callSid) {
			try {
				const systemUser = await this.db.user.findFirst({ select: { id: true } });
				if (systemUser) {
					await this.db.call.create({
						data: {
							userId: systemUser.id,
							direction: "INBOUND",
							status: "RINGING",
							sipCallId: callSid,
							callerId: b.from ?? null,
							calleeNumber: b.to ?? null,
							startedAt: new Date(),
						},
					});
				}
			} catch (err) {
				this.logger.warn(`Failed to persist Call for ${callSid}: ${String(err)}`);
			}
		}

		const base = (this.config.get<string>("JAMBONZ_WEBHOOK_BASE") ?? "http://host.docker.internal:3001").replace(/\/$/, "");
		const mode = this.config.get<string>("VOICE_MODE") ?? "agent";

		const disclosure =
			"Bună ziua! Acesta este asistentul vocal Sunai. Apelul poate fi înregistrat pentru calitatea serviciului.";

		const gatherVerb = {
			verb: "gather",
			input: ["speech"],
			language: "ro-RO",
			speechTimeout: "auto",
			timeout: 10,
			bargein: true,
			actionHook: `${base}/inbound/voice/jambonz/gather`,
		};

		if (mode === "echo") {
			return [
				{ verb: "answer" },
				{ verb: "say", text: disclosure, language: "ro-RO" },
				{ verb: "say", text: "Test de ecou reușit. La revedere!", language: "ro-RO" },
				{ verb: "hangup" },
			];
		}

		return [
			{ verb: "answer" },
			{ verb: "say", text: disclosure, language: "ro-RO" },
			{ verb: "say", text: "Cu ce vă pot ajuta?", language: "ro-RO" },
			gatherVerb,
		];
	}

	async handleJambonzGather(body: unknown) {
		const b = (body ?? {}) as {
			call_sid?: string;
			call_id?: string;
			from?: string;
			speech?: { alternatives?: { transcript?: string; confidence?: number }[]; transcript?: string };
			digits?: string;
			reason?: string;
		};
		const transcript = (
			b.speech?.alternatives?.[0]?.transcript ??
			b.speech?.transcript ??
			""
		).trim();
		this.logger.log(`Gather ${b.call_sid ?? b.call_id ?? "?"}: "${transcript}" (reason=${b.reason ?? "?"})`);

		const base = (this.config.get<string>("JAMBONZ_WEBHOOK_BASE") ?? "http://host.docker.internal:3001").replace(/\/$/, "");
		const gatherVerb = {
			verb: "gather",
			input: ["speech"],
			language: "ro-RO",
			speechTimeout: "auto",
			timeout: 10,
			bargein: true,
			actionHook: `${base}/inbound/voice/jambonz/gather`,
		};

		if (!transcript) {
			return [
				{ verb: "say", text: "Nu am auzit nimic. Puteți repeta, vă rog?", language: "ro-RO" },
				gatherVerb,
			];
		}

		const escalation = /(avocat|securitate|factur|anulare|reclama|ramburs)/i.test(transcript);
		if (escalation) {
			await this.sendTelegram(`🚨 Apel vocal: cerere de escalare\nNumăr: ${b.from ?? "?"}\nText: ${transcript}`);
			return [
				{
					verb: "say",
					text: "Înțeleg. Vă transfer către un coleg din echipa noastră care vă poate ajuta. Vă mulțumim pentru răbdare.",
					language: "ro-RO",
				},
				{ verb: "hangup" },
			];
		}

		let kbContext = "";
		try {
			const kb = await this.searchKnowledgeBase({ query: transcript });
			kbContext = kb.results.map((r) => `- ${r.title}: ${r.content}`).join("\n");
		} catch {
			kbContext = "";
		}

		const reply = await this.askLlm(transcript, kbContext);
		return [
			{ verb: "say", text: reply, language: "ro-RO" },
			gatherVerb,
		];
	}

	private async askLlm(userText: string, kbContext: string): Promise<string> {
		const apiKey = this.config.get<string>("OPENROUTER_API_KEY");
		if (!apiKey) {
			this.logger.warn("OPENROUTER_API_KEY not set");
			return "Momentan serviciul de asistență nu este disponibil. Vă rugăm încercați mai târziu.";
		}
		const model = this.config.get<string>("OPENROUTER_MODEL") ?? "openai/gpt-4o-mini";
		const system =
			"Ești asistentul vocal Sunai. Vorbești română (formă de dumneavoastră), răspunzi scurt (maxim 2 propoziții, este convorbire telefonică), pui o singură întrebare pe rând. Nu promiți reduceri, rambursări sau anulări. Nu confirmi întâlniri. Răspunzi doar din baza de cunoștințe de mai jos; dacă nu știi, spui că nu știi și oferi să lași un mesaj.\n\nBaza de cunoștințe:\n" +
			(kbContext || "(fără rezultate relevante)");
		try {
			const res = await fetch("https://openrouter.ai/api/v1/chat/completions", {
				method: "POST",
				headers: {
					"content-type": "application/json",
					authorization: `Bearer ${apiKey}`,
				},
				body: JSON.stringify({
					model,
					messages: [
						{ role: "system", content: system },
						{ role: "user", content: userText },
					],
					max_tokens: 512,
					temperature: 0.3,
				}),
				signal: AbortSignal.timeout(20000),
			});
			if (!res.ok) {
				this.logger.warn(`OpenRouter ${res.status}: ${(await res.text()).slice(0, 300)}`);
				return "Îmi pare rău, am întâmpinat o problemă. Puteți repeta, vă rog?";
			}
			const data = (await res.json()) as { choices?: { message?: { content?: string } }[] };
			return data.choices?.[0]?.message?.content?.trim() || "Nu am înțeles. Puteți repeta?";
		} catch (err) {
			this.logger.warn(`OpenRouter call failed: ${String(err)}`);
			return "Îmi pare rău, am întâmpinat o problemă tehnică. Puteți repeta, vă rog?";
		}
	}

	async handleJambonzCallStatus(body: unknown) {
		const b = (body ?? {}) as JambonzCallStatusBody;
		const callSid = b.call_sid ?? b.call_id ?? null;
		this.logger.log(`Jambonz call status ${callSid ?? "unknown"}: ${b.call_status ?? "unknown"}`);

		if (callSid) {
			try {
				await this.db.call.updateMany({
					where: { sipCallId: callSid },
					data: {
						status: "COMPLETED",
						endedAt: new Date(),
						durationSecs: typeof b.duration === "number" ? b.duration : undefined,
						transcript: b.transcript ?? undefined,
						summary: b.summary ?? undefined,
					},
				});
			} catch (err) {
				this.logger.warn(`Failed to update Call ${callSid}: ${String(err)}`);
			}
		}

		await this.sendTelegram(
			[
				"📞 Apel vocal încheiat",
				`Număr: ${b.from ?? "necunoscut"}`,
				`Durată: ${b.duration ?? "?"}s`,
				`Status: ${b.call_status ?? "unknown"}`,
			].join("\n"),
		);

		return { ok: true };
	}

	async handleJambonzRecording(body: unknown) {
		const b = (body ?? {}) as JambonzRecordingBody;
		const callSid = b.call_sid ?? b.call_id ?? null;
		this.logger.log(`Jambonz recording ${b.recording_sid ?? ""} for ${callSid ?? "unknown"}`);

		const key = b.s3_key ?? null;
		if (callSid && key) {
			try {
				await this.db.call.updateMany({
					where: { sipCallId: callSid },
					data: { recordingPath: key },
				});
			} catch (err) {
				this.logger.warn(`Failed to set recording for ${callSid}: ${String(err)}`);
			}
		}

		return { ok: true };
	}

	async searchKnowledgeBase(body: unknown) {
		const query = String((body as { query?: string; question?: string })?.query ?? (body as { question?: string })?.question ?? "").trim();
		if (!query) return { results: [] };
		try {
			const docs = await this.db.knowledgeDoc.findMany({
				where: { approved: true },
				take: 50,
			});
			const q = query.toLowerCase();
			const scored = docs
				.map((d) => {
					const hay = `${d.title}\n${d.content}`.toLowerCase();
					const terms = q.split(/\s+/).filter((t) => t.length > 2);
					const hits = terms.filter((t) => hay.includes(t)).length;
					return { d, hits };
				})
				.filter((x) => x.hits > 0)
				.sort((a, b) => b.hits - a.hits)
				.slice(0, 3);
			return {
				results: scored.map(({ d }) => ({
					title: d.title,
					content: d.content.slice(0, 1200),
					sourceUri: d.sourceUri,
				})),
			};
		} catch (err) {
			this.logger.warn(`KB search failed: ${String(err)}`);
			return { results: [] };
		}
	}

	async escalateToHuman(body: unknown) {
		const reason = String((body as { reason?: string })?.reason ?? "unspecified");
		this.logger.warn(`Voice escalation requested: ${reason}`);
		await this.sendTelegram(`🚨 Escalare apel vocal\nMotiv: ${reason}`);
		return { ok: true, escalated: true };
	}

	async handleJambonzRegister(body: unknown) {
		const b = (body ?? {}) as {
			method?: string;
			username?: string;
			realm?: string;
			nonce?: string;
			uri?: string;
			response?: string;
			qop?: string;
			nc?: string;
			cnonce?: string;
			algorithm?: string;
			expires?: number;
		};
		const user = this.config.get<string>("JAMBONZ_SIP_USER") ?? "test";
		const password = this.config.get<string>("JAMBONZ_SIP_PASSWORD") ?? "test";
		if (b.username !== user) {
			return { status: "fail", msg: "unknown user" };
		}
		const md5 = (s: string) => createHash("md5").update(s).digest("hex");
		const ha1 = md5(`${b.username}:${b.realm}:${password}`);
		const ha2 = md5(`${b.method ?? "REGISTER"}:${b.uri ?? ""}`);
		const expected = b.qop
			? md5(`${ha1}:${b.nonce}:${b.nc}:${b.cnonce}:${b.qop}:${ha2}`)
			: md5(`${ha1}:${b.nonce}:${ha2}`);
		const a = Buffer.from(expected);
		const r = Buffer.from(String(b.response ?? ""));
		const ok = a.length === r.length && timingSafeEqual(a, r);
		if (!ok) {
			return { status: "fail", msg: "invalid credentials" };
		}
		const base = (this.config.get<string>("JAMBONZ_WEBHOOK_BASE") ?? "http://host.docker.internal:3001").replace(/\/$/, "");
		return {
			status: "ok",
			expires: 300,
			call_hook: `${base}/inbound/voice/jambonz`,
			call_status_hook: `${base}/inbound/voice/jambonz/call-status`,
		};
	}

	private async sendTelegram(text: string) {
		const token = this.config.get<string>("TELEGRAM_BOT_TOKEN");
		const chatId =
			this.config.get<string>("TELEGRAM_HOME_CHANNEL") ??
			this.config.get<string>("TELEGRAM_USERID");
		if (!token || !chatId) {
			this.logger.log(`Telegram not configured; message suppressed: ${text}`);
			return;
		}
		try {
			await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
				method: "POST",
				headers: { "content-type": "application/json" },
				body: JSON.stringify({ chat_id: chatId, text }),
			});
		} catch (err) {
			this.logger.warn(`Telegram send failed: ${String(err)}`);
		}
	}
}
