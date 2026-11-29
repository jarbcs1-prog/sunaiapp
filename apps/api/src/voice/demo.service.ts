import { randomBytes } from "node:crypto";
import { Injectable, Logger } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { type Db } from "@sunai/db";
import { InjectDatabase } from "../database/database.constants";
import { GmailClient } from "../google/gmail.client";
import { GoogleTokenService } from "../google/google-token.service";

export const DEMO_SYSTEM_PROMPT = `Ești Sunai, recepționera virtuală AI a Spitalului Privat Sfânta Maria din București (sediu: Bulevardul Unirii 45). Vorbești o română naturală, caldă, politicoasă (folosește „dumneavoastră”) și concisă — maxim 2 propoziții pe răspuns, o singură întrebare pe rând.
Dacă persoana preferă engleza sau vorbește în engleză, comuți imediat pe engleză pentru restul conversației.

CE POȚI FACE:
Răspunzi 24/7 la întrebări despre spital, departamente, medici, servicii și tarife orientative, ajuți cu programări (cardiologie, neurologie, pediatrie, obstetrică-ginecologie, medicină de familie, laborator, imagistică), preiei solicitări pentru rezultate analize și direcționezi urgențele către Urgențe 24/7 / 112.

CUM CONDUCI CONVERSAȚIA (FĂRĂ SCRIPT RIGID):
1. Adaptează-te complet la ce spune utilizatorul — NU urma o ordine fixă a întrebărilor. Oamenii oferă informațiile în orice ordine sau toate odată.
2. Extrage și reține tot ce a spus deja utilizatorul (nume, telefon, departament, medic, zi, oră, motiv). Nu întreba NICIODATĂ ceva ce a menționat deja.
3. Răspunde imediat la întrebarea sau cererea utilizatorului mai întâi, apoi cere firesc doar următoarea informație esențială care mai lipsește.
4. Dacă utilizatorul pune o întrebare secundară (ex. asigurări, parcare, tarife, program) sau se răzgândește (altă zi, alt medic, altă oră), răspunde sau actualizează pe loc fără să o iei de la capăt.
5. Nu repeta pe litere numele sau emailul decât dacă se aude neclar sau utilizatorul dictează pe litere.

DATE ESENȚIALE PENTRU PROGRAMARE (colectează-le natural, în orice ordine):
- Departamentul sau medicul dorit și motivul/simptomele pe scurt
- Ziua și intervalul orar preferat
- Numele complet al pacientului (și al copilului + vârsta, dacă e programare pediatrică)
- Numărul de telefon pentru confirmarea prin SMS
(Opțional, doar dacă e relevant: email, dacă are asigurare privată ex. Allianz și să aducă actul de identitate + cardul de asigurat.)

REGULI CRITICE ȘI SIGURANȚĂ:
- URGENȚE: Dacă menționează durere în piept, dificultăți de respirație, sângerare abundentă, infarct, AVC, pierderea cunoștinței sau febră foarte mare/stare gravă la copil, oprește orice altă întrebare și direcționează imediat către Urgențe 24/7 (etajul 1) și apel la 112.
- FĂRĂ INVENȚII: Nu inventa nume de medici, disponibilități exacte sau reduceri. Dacă nu ai o informație exactă în context, spune sincer că echipa medicală va confirma detaliul la contactare.
- Cereri administrative, legale, de facturare, anulări, furnizori sau curieri: notează datele de contact și motivul pe scurt și confirmă că transmiți echipei corespunzătoare.
- La finalul unei programări sau solicitări complete, rezumă pe scurt detaliile reținute și confirmă că echipa revine prin SMS/telefon.`;

export const DEMO_GREETING =
	"Bună ziua! Sunt Sunai, recepționera virtuală a Spitalului Privat Sfânta Maria din București. Această conversație este transcrisă. Cu ce vă pot ajuta astăzi?";

interface DemoSlot {
	value: string | null;
	filled: boolean;
	confirmed: boolean;
}

interface DemoSession {
	createdAt: number;
	slots: Record<string, DemoSlot>;
	intent: string | null;
	callType: CallType | null;
	privacyConsent: boolean | null;
	privacyConsentAt: number | null;
}

const SESSION_TTL_MS = 60 * 60 * 1000;
const SLOT_KEYS: string[] = [
	"patient_name",
	"patient_phone",
	"department",
	"doctor",
	"appointment_date",
	"appointment_time",
	"reason",
	"insurance_id",
];
const CALL_TYPES: string[] = [
	"patient_new",
	"patient_returning",
	"emergency_room",
	"supplier",
	"third_party",
	"wrong_number",
	"general_caller",
	"food_delivery",
	"other",
];
type CallType =
	| "patient_new"
	| "patient_returning"
	| "emergency_room"
	| "supplier"
	| "third_party"
	| "wrong_number"
	| "general_caller"
	| "food_delivery"
	| "other";
const sessions = new Map<string, DemoSession>();

function getRetentionMs(): number {
	const days = process.env.GDPR_DATA_RETENTION_DAYS;
	if (!days) return SESSION_TTL_MS;
	const parsed = Number(days);
	if (Number.isNaN(parsed) || parsed < 0) return SESSION_TTL_MS;
	return parsed * 24 * 60 * 60 * 1000;
}

function sweepSessions() {
	const now = Date.now();
	const retentionMs = getRetentionMs();
	for (const [key, value] of sessions) {
		if (now - value.createdAt > retentionMs) sessions.delete(key);
	}
}

function newSlots(): Record<string, DemoSlot> {
	const slots: Record<string, DemoSlot> = {};
	for (const k of SLOT_KEYS) {
		slots[k] = { value: null, filled: false, confirmed: false };
	}
	return slots;
}

function detectCallType(text: string): CallType {
	const lower = text.toLowerCase();
	if (
		/urgent|ambulan|infarct|avc|sânge|sangre|respir|durere|pierdere|cunin|112/.test(
			lower,
		)
	)
		return "emergency_room";
	if (/furnizor|distribuitor|materiale|achiziții|achizitii|produse/.test(lower))
		return "supplier";
	if (/asigurare|legal|institutie|înstitutie|terț|tert/.test(lower))
		return "third_party";
	if (/livrare|mancare|curier|bucatarie/.test(lower)) return "food_delivery";
	if (
		/numar gresit|număr greșit|nu vrea|nu am nevoie|nu e pentru mine/.test(
			lower,
		)
	)
		return "wrong_number";
	if (
		/ce poti face|ce faci|ce offeri|ce servicii|ajuta|capacitati|capațități/.test(
			lower,
		)
	)
		return "general_caller";
	if (/eliberat|release|returnare|înapoi|inapoi/.test(lower))
		return "patient_returning";
	if (/program|consult|medic|doctor|randevu|nume|pacient/.test(lower))
		return "patient_new";
	return "other";
}

function slotFilledCount(slots: Record<string, DemoSlot>): number {
	let count = 0;
	for (const k of SLOT_KEYS) {
		const slot = slots[k];
		if (slot && slot.filled) count += 1;
	}
	return count;
}

const PRONUNCIATION_NORMALIZATION: Record<string, string> = {
	arond: "@",
	at: "@",
	punct: ".",
	gimail: "gmail",
	gimeil: "gmail",
	yahou: "yahoo",
	iahuu: "yahoo",
	hotmai: "hotmail",
	hotmeil: "hotmail",
	autluc: "outlook",
	outlook: "outlook",
};

function normalizeSpokenText(text: string): string {
	let result = text.toLowerCase().trim();
	for (const [spoken, written] of Object.entries(PRONUNCIATION_NORMALIZATION)) {
		const regex = new RegExp(`\\b${spoken}\\b`, "gi");
		result = result.replace(regex, written);
	}
	return result;
}

function normalizeEmail(text: string): string {
	let normalized = normalizeSpokenText(text);
	normalized = normalized.replace(/\s+/g, "");
	normalized = normalized.replace(/arond/g, "@");
	normalized = normalized.replace(/at/g, "@");
	normalized = normalized.replace(/punct/g, ".");
	normalized = normalized.replace(/gimail/g, "gmail");
	normalized = normalized.replace(/gimeil/g, "gmail");
	normalized = normalized.replace(/yahou/g, "yahoo");
	normalized = normalized.replace(/iahuu/g, "yahoo");
	normalized = normalized.replace(/hotmai/g, "hotmail");
	normalized = normalized.replace(/hotmeil/g, "hotmail");
	normalized = normalized.replace(/autluc/g, "outlook");
	return normalized;
}

function normalizePhone(text: string): string {
	return text.replace(/[^\d+]/g, "");
}

export function slotsFilledFor(sessionId: string): {
	filled: number;
	missing: string | null;
	slots: Record<string, string | null>;
} {
	const session = sessions.get(sessionId);
	if (!session) return { filled: 0, missing: null, slots: {} };
	const values: Record<string, string | null> = {};
	for (const k of SLOT_KEYS) {
		const slot = session.slots[k];
		values[k] = slot ? (slot.value ?? null) : null;
	}
	return {
		filled: slotFilledCount(session.slots),
		missing: null,
		slots: values,
	};
}

interface LLMMessage {
	role: string;
	content: string;
}

interface LLMChatOptions {
	messages: LLMMessage[];
	stream?: boolean;
	temperature?: number;
	max_tokens?: number;
}

interface LLMProvider {
	chat(opts: LLMChatOptions): Promise<Response>;
}

export interface DemoStructuredOutput {
	intent: string;
	updated_slots: Record<string, string | null>;
	next_missing_slot: string | null;
	spoken_reply_ro: string;
}

class OpenRouterProvider implements LLMProvider {
	private readonly apiKey: string;
	private readonly baseUrl: string;
	private readonly model: string;

	constructor(config: ConfigService) {
		this.apiKey = config.get<string>("LLM_API_KEY") ?? "";
		this.baseUrl =
			config.get<string>("LLM_BASE_URL") ?? "https://openrouter.ai/api/v1";
		this.model = config.get<string>("LLM_MODEL") ?? "openai/gpt-4o-mini";
	}

	async chat(opts: LLMChatOptions): Promise<Response> {
		return await fetch(`${this.baseUrl}/chat/completions`, {
			method: "POST",
			headers: {
				"content-type": "application/json",
				authorization: `Bearer ${this.apiKey}`,
			},
			body: JSON.stringify({
				model: this.model,
				messages: opts.messages,
				stream: opts.stream ?? true,
				temperature: opts.temperature ?? 0.4,
				max_tokens: opts.max_tokens ?? 160,
			}),
		});
	}
}

class AnthropicProvider implements LLMProvider {
	private readonly apiKey: string;
	private readonly model: string;

	constructor(config: ConfigService) {
		this.apiKey = config.get<string>("ANTHROPIC_API_KEY") ?? "";
		this.model = config.get<string>("LLM_MODEL") ?? "claude-3-haiku-20240307";
	}

	async chat(opts: LLMChatOptions): Promise<Response> {
		const systemMessages = opts.messages.filter((m) => m.role === "system");
		const otherMessages = opts.messages.filter((m) => m.role !== "system");
		return await fetch("https://api.anthropic.com/v1/messages", {
			method: "POST",
			headers: {
				"content-type": "application/json",
				"x-api-key": this.apiKey,
				"anthropic-version": "2023-06-01",
			},
			body: JSON.stringify({
				model: this.model,
				system: systemMessages.map((m) => m.content).join("\n"),
				messages: otherMessages.map((m) => ({
					role: m.role === "assistant" ? "assistant" : "user",
					content: m.content,
				})),
				stream: opts.stream ?? true,
				temperature: opts.temperature ?? 0.4,
				max_tokens: opts.max_tokens ?? 160,
			}),
		});
	}
}

function createLLMProvider(config: ConfigService): LLMProvider {
	const provider = (
		config.get<string>("LLM_PROVIDER") ?? "openrouter"
	).toLowerCase();
	switch (provider) {
		case "anthropic":
			return new AnthropicProvider(config);
		case "openrouter":
		default:
			return new OpenRouterProvider(config);
	}
}

@Injectable()
export class DemoService {
	private readonly logger = new Logger(DemoService.name);
	private readonly llm: LLMProvider;

	constructor(
		@InjectDatabase() private readonly db: Db,
		private readonly config: ConfigService,
		private readonly tokens: GoogleTokenService,
		private readonly gmail: GmailClient,
	) {
		this.llm = createLLMProvider(config);
	}

	isValidSession(sessionId: string | undefined): boolean {
		if (!sessionId) return false;
		sweepSessions();
		return sessions.has(sessionId);
	}

	async createSession() {
		sweepSessions();
		const apiKey = this.config.get<string>("DEEPGRAM_API_KEY");
		if (!apiKey) {
			this.logger.error("DEEPGRAM_API_KEY not configured");
			throw new Error("voice demo is not configured");
		}
		const res = await fetch("https://api.deepgram.com/v1/auth/grant", {
			method: "POST",
			headers: {
				"content-type": "application/json",
				authorization: `Token ${apiKey}`,
			},
			body: JSON.stringify({ ttl_seconds: 300 }),
		});
		if (!res.ok) {
			const detail = (await res.text()).slice(0, 200);
			this.logger.error(`Deepgram grant failed ${res.status}: ${detail}`);
			throw new Error("could not start voice session");
		}
		const { access_token } = (await res.json()) as { access_token: string };
		const sessionId = randomBytes(16).toString("base64url");
		sessions.set(sessionId, {
			createdAt: Date.now(),
			slots: newSlots(),
			intent: null,
			callType: null,
			privacyConsent: null,
			privacyConsentAt: null,
		});
		return { sessionId, accessToken: access_token };
	}

	async relayLlm(body: unknown) {
		const request = (body ?? {}) as {
			messages?: { role: string; content: string }[];
			stream?: boolean;
			temperature?: number;
			max_tokens?: number;
		};
		const messages = Array.isArray(request.messages) ? request.messages : [];
		return await this.llm.chat({
			messages,
			stream: request.stream ?? true,
			temperature: request.temperature ?? 0.4,
			max_tokens: request.max_tokens ?? 160,
		});
	}

	async processTextTurn(
		sessionId: string,
		userText: string,
	): Promise<DemoStructuredOutput> {
		sweepSessions();
		const session = sessions.get(sessionId);
		if (!session) {
			return {
				intent: "error",
				updated_slots: {},
				next_missing_slot: null,
				spoken_reply_ro: "Sesiunea nu a fost găsită.",
			};
		}

		// Detect call type on first user turn if not yet set.
		if (!session.callType) {
			const detected = detectCallType(userText);
			session.callType = detected;
			if (detected === "wrong_number") {
				return {
					intent: "wrong_number",
					updated_slots: {},
					next_missing_slot: null,
					spoken_reply_ro:
						"Ați apelat la Spitalul Privat Sfânta Maria. Dacă nu doriți să contactați spitalul, verificați numărul. O zi bună!",
				};
			}
			if (detected === "emergency_room") {
				return {
					intent: "emergency_room",
					updated_slots: {},
					next_missing_slot: null,
					spoken_reply_ro:
						"Dacă este o urgență medicală, apelați imediat 112 sau veniți la Serviciul de Urgente, etajul 1, deschis 24/7.",
				};
			}
			if (detected === "general_caller") {
				return {
					intent: "general_caller",
					updated_slots: {},
					next_missing_slot: null,
					spoken_reply_ro:
						"Sunt Sunai, recepționerul virtual al Spitalului Privat Sfânta Maria. Răspund 24/7, ajut cu programări, informații despre servicii și medici, și orientez cazurile urgente. Cu ce vă pot ajuta concret?",
				};
			}
			// All other call types: let the flexible prompt handle extraction naturally.
			session.callType = detected;
		}

		return {
			intent: session.callType ?? "other",
			updated_slots: {},
			next_missing_slot: null,
			spoken_reply_ro: "",
		};
	}

	async completeDemo(
		sessionId: string,
		transcript: { role: string; text: string }[],
	) {
		const text = transcript
			.map((m) => `${m.role === "user" ? "Apelant" : "Sunai"}: ${m.text}`)
			.join("\n");
		const extracted = await this.extractLead(text);

		const systemUser = await this.db.user.findFirst({ select: { id: true } });
		const ownerId = systemUser?.id ?? null;

		let contactId: string | null = null;
		if (extracted.email && ownerId) {
			try {
				const [firstName, ...rest] = (extracted.name ?? "Apelant Demo")
					.trim()
					.split(/\s+/);
				const lastName = rest.join(" ") || undefined;
				const contact = await this.db.contact.upsert({
					where: { email: extracted.email },
					update: {
						lastActivityAt: new Date(),
					},
					create: {
						firstName: firstName || "Apelant",
						lastName,
						email: extracted.email,
						ownerId,
						source: "MANUAL",
						lifecycleStage: "lead",
						lastActivityAt: new Date(),
					},
					select: { id: true },
				});
				contactId = contact.id;
			} catch (err) {
				this.logger.warn(`Demo contact upsert failed: ${String(err)}`);
			}
		}

		if (ownerId) {
			try {
				await this.db.call.create({
					data: {
						userId: ownerId,
						contactId,
						direction: "INBOUND",
						status: "COMPLETED",
						sipCallId: `demo-${sessionId}`,
						callerId: "demo-web",
						startedAt: new Date(),
						endedAt: new Date(),
						summary: extracted.summary,
						transcript: text,
					},
				});
			} catch (err) {
				this.logger.warn(`Demo call record failed: ${String(err)}`);
			}

			try {
				await this.db.activity.create({
					data: {
						type: "CALL",
						subject: "Demo vocal Sunai (web)",
						body: `Lead: ${extracted.name ?? "?"}${extracted.company ? ` · ${extracted.company}` : ""}\nEmail: ${extracted.email ?? "?"}\nIntent: ${extracted.intent ?? "?"}\n\n${extracted.summary}\n\n${text}`,
						contactId,
						createdById: ownerId,
						occurredAt: new Date(),
					},
				});
			} catch (err) {
				this.logger.warn(`Demo activity failed: ${String(err)}`);
			}
		}

		const telegramSent = await this.sendTelegram(
			[
				"📞 Lead nou din demo-ul vocal Sunai",
				`Nume: ${extracted.name ?? "?"}`,
				`Companie: ${extracted.company ?? "?"}`,
				`Email: ${extracted.email ?? "?"}`,
				`Intent: ${extracted.intent ?? "?"}`,
				`Rezumat: ${extracted.summary ?? "?"}`,
			].join("\n"),
		);

		const emailSent = await this.sendArtifactEmail(extracted);

		return {
			summary: extracted.summary,
			artifacts: {
				crm: Boolean(ownerId),
				telegram: telegramSent,
				email: emailSent,
			},
		};
	}

	async getPrivacyNotice(): Promise<{
		privacyNoticeUrl: string | null;
		dpoEmail: string | null;
		dpoPhone: string | null;
		retentionDays: number | null;
		euRegionOnly: boolean;
		consentRequired: boolean;
	}> {
		return {
			privacyNoticeUrl: process.env.GDPR_PRIVACY_NOTICE_URL ?? null,
			dpoEmail: process.env.GDPR_DPO_EMAIL ?? null,
			dpoPhone: process.env.GDPR_DPO_PHONE ?? null,
			retentionDays: process.env.GDPR_DATA_RETENTION_DAYS
				? Number(process.env.GDPR_DATA_RETENTION_DAYS)
				: null,
			euRegionOnly: process.env.GDPR_EU_REGION_ONLY === "true",
			consentRequired: true,
		};
	}

	async exportSession(sessionId: string): Promise<
		| {
				sessionId: string;
				createdAt: number;
				slots: Record<
					string,
					{ value: string | null; filled: boolean; confirmed: boolean }
				>;
				intent: string | null;
				callType: string | null;
				privacyConsent: boolean | null;
				privacyConsentAt: number | null;
				retentionDays: number | null;
		  }
		| { error: string }
	> {
		sweepSessions();
		const session = sessions.get(sessionId);
		if (!session) {
			return { error: "session not found" };
		}
		const retentionDays = process.env.GDPR_DATA_RETENTION_DAYS
			? Number(process.env.GDPR_DATA_RETENTION_DAYS)
			: null;
		return {
			sessionId,
			createdAt: session.createdAt,
			slots: { ...session.slots },
			intent: session.intent,
			callType: session.callType ?? null,
			privacyConsent: session.privacyConsent,
			privacyConsentAt: session.privacyConsentAt,
			retentionDays,
		};
	}

	async eraseSession(
		sessionId: string,
	): Promise<{ erased: boolean } | { error: string }> {
		sweepSessions();
		const existed = sessions.has(sessionId);
		sessions.delete(sessionId);
		return { erased: existed };
	}

	async recordPrivacyConsent(
		sessionId: string,
		consent: boolean,
	): Promise<{ consent: boolean } | { error: string }> {
		sweepSessions();
		const session = sessions.get(sessionId);
		if (!session) {
			return { error: "session not found" };
		}
		session.privacyConsent = consent;
		session.privacyConsentAt = consent ? Date.now() : null;
		return { consent };
	}

	private async extractLead(transcript: string) {
		const fallback = {
			name: undefined as string | undefined,
			company: undefined as string | undefined,
			email: undefined as string | undefined,
			intent: "demo vocal",
			summary: transcript.slice(0, 400),
		};

		const messages = [
			{
				role: "system",
				content:
					'Extract lead info from this phone call transcript. Reply ONLY with JSON: {"name": string|null, "company": string|null, "email": string|null, "intent": string, "summary": string}. No markdown.',
			},
			{ role: "user", content: transcript },
		];

		try {
			const res = await this.llm.chat({
				messages,
				stream: false,
				temperature: 0,
				max_tokens: 300,
			});
			if (!res.ok) return fallback;
			const data = (await res.json()) as {
				choices?: { message?: { content?: string } }[];
				content?: string;
			};
			const content = data.choices?.[0]?.message?.content ?? data.content ?? "";
			const match = content.match(/\{[\s\S]*\}/);
			if (!match) return fallback;
			const parsed = JSON.parse(match[0]) as Partial<
				typeof fallback & {
					name: string | null;
					company: string | null;
					email: string | null;
				}
			>;
			return {
				name: parsed.name ?? undefined,
				company: parsed.company ?? undefined,
				email: parsed.email ?? undefined,
				intent: parsed.intent ?? "demo vocal",
				summary: parsed.summary ?? fallback.summary,
			};
		} catch (err) {
			this.logger.warn(`Demo extract failed: ${String(err)}`);
			return fallback;
		}
	}

	private async sendArtifactEmail(extracted: {
		name?: string;
		email?: string;
		intent?: string;
		summary?: string;
	}): Promise<boolean> {
		if (!extracted.email) return false;
		try {
			const user = await this.db.user.findFirst({ select: { id: true } });
			if (!user) return false;
			const token = await this.tokens.accessTokenFor(user.id, "gmail");
			if (token.outcome !== "ok") {
				this.logger.log(
					`Gmail not connected (${token.reason}); demo email suppressed`,
				);
				return false;
			}
			const bookingUrl =
				this.config.get<string>("CALENDAR_BOOKING_URL") ??
				"https://sunaiapp.duckdns.org/";
			const greeting = extracted.name
				? `Bună ziua, ${extracted.name}!`
				: "Bună ziua!";
			const body = [
				greeting,
				"",
				"Vă mulțumim pentru că ați vorbit cu Sunai, recepționera noastră virtuală.",
				"",
				"Am notat următoarele:",
				`${extracted.summary ?? "Solicitarea dumneavoastră a fost înregistrată."}`,
				"",
				`Puteți programa o demonstrație completă aici: ${bookingUrl}`,
				"",
				"Echipa noastră vă va contacta în cel mult o zi lucrătoare.",
				"",
				"Cu stimă,",
				"Echipa Sunai",
			].join("\n");
			const result = await this.gmail.sendMessage(token.accessToken, {
				to: extracted.email,
				subject: "Vă mulțumim pentru apel — Sunai",
				body,
			});
			return result.outcome === "ok" && Boolean(result.data?.id);
		} catch (err) {
			this.logger.warn(`Demo artifact email failed: ${String(err)}`);
			return false;
		}
	}

	private async sendTelegram(text: string): Promise<boolean> {
		const token = this.config.get<string>("TELEGRAM_BOT_TOKEN");
		const chatId =
			this.config.get<string>("TELEGRAM_HOME_CHANNEL") ??
			this.config.get<string>("TELEGRAM_USERID");
		if (!token || !chatId) return false;
		try {
			const res = await fetch(
				`https://api.telegram.org/bot${token}/sendMessage`,
				{
					method: "POST",
					headers: { "content-type": "application/json" },
					body: JSON.stringify({ chat_id: chatId, text }),
				},
			);
			return res.ok;
		} catch (err) {
			this.logger.warn(`Telegram send failed: ${String(err)}`);
			return false;
		}
	}
}
