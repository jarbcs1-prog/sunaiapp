"use client";

import { useCallback, useEffect, useRef, useState } from "react";

type Role = "user" | "assistant";
type Turn = { role: Role; text: string };
type Status = "idle" | "connecting" | "live" | "ending" | "ended" | "error";
type Artifacts = { crm: boolean; telegram: boolean; email: boolean };

const AGENT_PROMPT = `Ești Sunai, recepționera virtuală AI a Spitalului Privat Sfânta Maria din București. Vorbești o română naturală, caldă, politicoasă (folosește „dumneavoastră”) și concisă — maxim 2 propoziții pe răspuns, o singură întrebare pe rând.
Dacă persoana cere engleză sau vorbește în engleză, comuți imediat pe engleză pentru restul apelului.

Cine ești și ce poți face:
Sunai este recepționera virtuală AI a Spitalului Privat Sfânta Maria din București, disponibilă 24/7 în română și engleză. Ajută cu programări pentru consultații în departamentele spitalului, oferă informații generale despre servicii, medici și program, preia solicitări pentru rezultate de analize și direcționează cazurile urgente către Urgențe 24/7 / 112. Nu știi detalii despre diagnostice, prețuri exacte sau disponibilitate exactă până nu le confirmă echipa medicală.

Cum conduci apelul (fără script rigid):
1. Adaptează-te complet la ce spune apelantul — nu urma o ordine fixă și nu forța un singur slot pe rând dacă utilizatorul oferă mai multe informații odată sau într-o ordine diferită.
2. Reține tot ce a spus deja utilizatorul (nume, telefon, departament, medic, dată, oră, motiv, asigurare) și nu întreba din nou ceva deja menționat.
3. Răspunde mai întâi la întrebarea sau nevoia utilizatorului, apoi cere firesc doar următoarea informație lipsă relevantă.
4. Dacă utilizatorul pune o întrebare secundară sau își schimbă opțiunea (altă zi, alt medic, altă oră), răspunde sau actualizează pe loc fără să reiei conversația de la început.
5. Nu repeta pe litere numele, telefonul sau emailul decât dacă se aude neclar sau utilizatorul dictează pe litere.

Reguli de siguranță și limite:
- Pentru simptome de urgență (durere de piept, dificultate la respirație, sângerare, infarct, AVC, pierderea cunoștinței, febră mare sau stare gravă): direcționează imediat către Urgențe 24/7 și sfătuiește să apeleze 112.
- Nu promite reduceri, prețuri exacte, integrări sau programări garantate — echipa medicală confirmă toate detaliile.
- Pentru cereri legale, de facturare, de securitate sau de anulare: spune că transmiți echipei și că aceasta va reveni ulterior.
- Nu inventa numele medicului, disponibilitatea sau datele apelantului — dacă nu este clar, întreabă politicos.
- Când ai detaliile principale, confirmă emailul (dacă este cazul), mulțumește și încheie clar (ex. „Vă trimit detaliile și linkul de programare. Vă mulțumim și o zi frumoasă!”).`;

const GREETING =
	"Bună ziua! Sunt Sunai, recepționera virtuală a Spitalului Privat Sfânta Maria din București. Această conversație este transcrisă. Cu ce vă pot ajuta astăzi?";

const SLOT_PATTERNS: Record<string, RegExp> = {
	patient_name: /\b(mă numesc|numele meu|sunt\s+[A-ZĂÂÎȘȚ][a-zăâîșț]+|[A-ZĂÂÎȘȚ][a-zăâîșț]+\s+[A-ZĂÂÎȘȚ][a-zăâîșț]+)\b/i,
	patient_phone: /(\+40|07\d{2}[\s.-]?\d{3}[\s.-]?\d{3})/,
	department: /\b(departament|cardiologie|neurologie|pediatrie|ginecologie|urgențe|urgente|laborator|imagistică|analize)\b/i,
	doctor: /\b(medic|doctor|popescu|ionescu|dumitrescu|stănescu|stanescu|radu)\b/i,
	appointment_date: /\b(duminică|luni|marți|miercuri|joi|vineri|sâmbătă|azi|astăzi|mâine|dată|\d{1,2}\s+(ianuarie|februarie|martie|aprilie|mai|iunie|iulie|august|septembrie|octombrie|noiembrie|decembrie))\b/i,
	appointment_time: /\b(oră|ora|\d{1,2}(:\d{2})?|dimineață|prânz|după-amiază|seară|programare)\b/i,
	reason: /\b(motiv|ce vă interesează|ce așteptați|problema|durere|febră|tensiune|palpitații|simptome)\b/i,
	insurance_id: /\b(asigurare|cnp|carte de identitate|pașaport|pasaport)\b/i,
};

const TOTAL_SLOTS = Object.keys(SLOT_PATTERNS).length;

function int16ToFloat32(input: ArrayBuffer): Float32Array {
	const view = new Int16Array(input);
	const output = new Float32Array(view.length);
	for (let i = 0; i < view.length; i++) output[i] = (view[i] ?? 0) / 0x8000;
	return output;
}

export default function DemoPage() {
	const [status, setStatus] = useState<Status>("idle");
	const [error, setError] = useState<string | null>(null);
	const [transcript, setTranscript] = useState<Turn[]>([]);
	const [artifacts, setArtifacts] = useState<Artifacts | null>(null);
	const [summary, setSummary] = useState<string | null>(null);
	const [agentSpeaking, setAgentSpeaking] = useState(false);
	const [ttsEnabled, setTtsEnabled] = useState(true);
	const [slotsFilled, setSlotsFilled] = useState(0);
	const [textInputValue, setTextInputValue] = useState("");

	const wsRef = useRef<WebSocket | null>(null);
	const audioCtxRef = useRef<AudioContext | null>(null);
	const micStreamRef = useRef<MediaStream | null>(null);
	const processorRef = useRef<ScriptProcessorNode | null>(null);
	const sessionIdRef = useRef<string>("");
	const playCursorRef = useRef(0);
	const liveSourcesRef = useRef<AudioBufferSourceNode[]>([]);
	const transcriptRef = useRef<Turn[]>([]);
	const statusRef = useRef<Status>("idle");
	const agentSpeakingRef = useRef(false);
	const ttsEnabledRef = useRef(true);
	const detectedSlotsRef = useRef<Set<string>>(new Set());

	useEffect(() => {
		ttsEnabledRef.current = ttsEnabled;
	}, [ttsEnabled]);

	const setStatusTracked = useCallback((s: Status) => {
		statusRef.current = s;
		setStatus(s);
	}, []);

	const appendTurn = useCallback((turn: Turn) => {
		transcriptRef.current = [...transcriptRef.current, turn];
		setTranscript(transcriptRef.current);
	}, []);

	const setAgentSpeakingTracked = useCallback((v: boolean) => {
		agentSpeakingRef.current = v;
		setAgentSpeaking(v);
	}, []);

	const updateDetectedSlots = useCallback((text: string) => {
		for (const [slot, regex] of Object.entries(SLOT_PATTERNS)) {
			if (regex.test(text)) {
				detectedSlotsRef.current.add(slot);
			}
		}
		setSlotsFilled(detectedSlotsRef.current.size);
	}, []);

	const flushPlayback = useCallback(() => {
		for (const src of liveSourcesRef.current) {
			try {
				src.stop();
			} catch {}
		}
		liveSourcesRef.current = [];
		playCursorRef.current = 0;
		setAgentSpeakingTracked(false);
	}, [setAgentSpeakingTracked]);

	const playAgentAudio = useCallback(
		(data: ArrayBuffer) => {
			if (!ttsEnabledRef.current) return;
			let ctx = audioCtxRef.current;
			if (!ctx) {
				ctx = new AudioContext();
				audioCtxRef.current = ctx;
				playCursorRef.current = 0;
			}
			if (ctx.state === "suspended") void ctx.resume();
			const floats = int16ToFloat32(data);
			const buffer = ctx.createBuffer(1, floats.length, 24000);
			buffer.copyToChannel(floats as Float32Array<ArrayBuffer>, 0);
			const source = ctx.createBufferSource();
			source.buffer = buffer;
			source.connect(ctx.destination);
			const now = ctx.currentTime;
			const TARGET_LEAD = 0.25;
			let startAt = playCursorRef.current;
			if (startAt < now + 0.03) {
				startAt = now + TARGET_LEAD;
			}
			source.start(startAt);
			playCursorRef.current = startAt + buffer.duration;
			liveSourcesRef.current.push(source);
			setAgentSpeakingTracked(true);
			source.onended = () => {
				liveSourcesRef.current = liveSourcesRef.current.filter((s) => s !== source);
				if (liveSourcesRef.current.length === 0 && ctx) {
					setAgentSpeakingTracked(false);
					if (ctx.currentTime > playCursorRef.current) playCursorRef.current = 0;
				}
			};
		},
		[setAgentSpeakingTracked],
	);

	const cleanup = useCallback(() => {
		if (wsRef.current) {
			try {
				wsRef.current.close();
			} catch {}
			wsRef.current = null;
		}
		if (processorRef.current) {
			processorRef.current.disconnect();
			processorRef.current = null;
		}
		if (micStreamRef.current) {
			for (const track of micStreamRef.current.getTracks()) track.stop();
			micStreamRef.current = null;
		}
		if (audioCtxRef.current) {
			audioCtxRef.current.close().catch(() => {});
			audioCtxRef.current = null;
		}
		flushPlayback();
	}, [flushPlayback]);

	const startCall = useCallback(async () => {
		setError(null);
		setArtifacts(null);
		setSummary(null);
		transcriptRef.current = [];
		detectedSlotsRef.current = new Set();
		setSlotsFilled(0);
		setTranscript([]);
		setStatusTracked("connecting");

		let session: { sessionId: string; accessToken: string };
		try {
			const res = await fetch("/inbound/voice/demo/session", { method: "POST" });
			if (!res.ok) throw new Error(`session ${res.status}`);
			session = await res.json();
			if (!session.accessToken) throw new Error("missing accessToken");
		} catch {
			setError("Nu am putut porni sesiunea vocală. Încearcă din nou.");
			setStatusTracked("error");
			return;
		}
		sessionIdRef.current = session.sessionId;

		const wsOrigin =
			location.hostname === "localhost" || location.hostname === "127.0.0.1"
				? "ws://localhost:3001"
				: `${location.protocol === "https:" ? "wss" : "ws"}://${location.host}`;
		const ws = new WebSocket(
			`${wsOrigin}/inbound/voice/demo/stream?session=${encodeURIComponent(session.sessionId)}&token=${encodeURIComponent(session.accessToken)}`,
		);
		ws.binaryType = "arraybuffer";
		wsRef.current = ws;

		ws.onmessage = (event) => {
			if (typeof event.data === "string") {
				let msg: Record<string, unknown>;
				try {
					msg = JSON.parse(event.data);
				} catch {
					return;
				}
				const type = msg.type as string;
				if (type === "Welcome") {
					ws.send(
						JSON.stringify({
							type: "Settings",
							audio: {
								input: { encoding: "linear16", sample_rate: 16000 },
								output: {
									encoding: "linear16",
									sample_rate: 24000,
									container: "none",
								},
							},
							agent: {
								listen: {
									provider: {
										type: "deepgram",
										model: "nova-3",
										language: "ro",
										smart_format: true,
									},
								},
								think: {
									provider: {
										type: "open_ai",
										model: "gpt-4o-mini",
										temperature: 0.4,
									},
									prompt: AGENT_PROMPT,
								},
								speak: {
									provider: {
										type: "deepgram",
										version: "v2",
										model: "flux-ioana-ro",
									},
								},
								greeting: GREETING,
							},
						}),
					);
				} else if (type === "SettingsApplied") {
					void startMic();
					setStatusTracked("live");
				} else if (type === "ConversationText") {
					const role = msg.role as Role;
					const content = String(msg.content ?? "");
					if ((role === "user" || role === "assistant") && content) {
						if (role === "user") {
							flushPlayback();
							updateDetectedSlots(content);
						}
						appendTurn({ role, text: content });
					}
				} else if (type === "UserStartedSpeaking") {
					flushPlayback();
				} else if (type === "Error") {
					setError(String(msg.description ?? "Eroare în conversație"));
				}
				return;
			}
			if (event.data instanceof ArrayBuffer) {
				playAgentAudio(event.data);
				return;
			}
			if (event.data instanceof Blob) {
				event.data.arrayBuffer().then(playAgentAudio).catch(() => {});
			}
		};

		const startMic = async () => {
			try {
				const stream = await navigator.mediaDevices.getUserMedia({
					audio: {
						echoCancellation: true,
						noiseSuppression: true,
						autoGainControl: true,
					},
				});
				micStreamRef.current = stream;
				const ctx = new AudioContext();
				audioCtxRef.current = ctx;
				const nativeRate = ctx.sampleRate;
				const step = nativeRate / 16000;
				if (ctx.state === "suspended") await ctx.resume();
				const source = ctx.createMediaStreamSource(stream);
				const processor = ctx.createScriptProcessor(4096, 1, 1);
				processorRef.current = processor;
				processor.onaudioprocess = (e: AudioProcessingEvent) => {
					const input = e.inputBuffer.getChannelData(0);
					const n = Math.floor(input.length / step);
					const out = new Int16Array(n);
					for (let i = 0; i < n; i++) {
						let acc = 0;
						const start = Math.floor(i * step);
						const end = Math.floor((i + 1) * step);
						for (let j = start; j < end; j++) acc += input[j] ?? 0;
						const s = Math.max(-1, Math.min(1, acc / Math.max(1, end - start)));
						out[i] = s < 0 ? s * 0x8000 : s * 0x7fff;
					}
					if (ws.readyState === WebSocket.OPEN) ws.send(out.buffer);
				};
				const silent = ctx.createGain();
				silent.gain.value = 0;
				source.connect(processor);
				processor.connect(silent);
				silent.connect(ctx.destination);
			} catch (err) {
				console.error("voice demo mic/audio init failed", err);
				setError("Nu am putut porni microfonul. Permite accesul din browser și reîncearcă.");
				setStatusTracked("error");
			}
		};

		ws.onerror = () => {
			setError("Conexiunea vocală a eșuat.");
			setStatusTracked("error");
		};
	}, [appendTurn, flushPlayback, playAgentAudio, setStatusTracked, updateDetectedSlots]);

	const injectChip = useCallback(
		(text: string) => {
			const ws = wsRef.current;
			if (ws && ws.readyState === WebSocket.OPEN) {
				flushPlayback();
				updateDetectedSlots(text);
				appendTurn({ role: "user", text });
				ws.send(JSON.stringify({ type: "InjectUserMessage", content: text }));
			}
		},
		[appendTurn, flushPlayback, updateDetectedSlots],
	);

	const endCall = useCallback(async () => {
		if (statusRef.current !== "live" && statusRef.current !== "connecting") return;
		setStatusTracked("ending");
		cleanup();
		const turns = transcriptRef.current;
		if (turns.length > 0) {
			try {
				const res = await fetch("/inbound/voice/demo/complete", {
					method: "POST",
					headers: {
						"content-type": "application/json",
						authorization: `Bearer ${sessionIdRef.current}`,
					},
					body: JSON.stringify({ transcript: turns }),
				});
				const data = (await res.json()) as {
					summary?: string;
					artifacts?: Artifacts;
				};
				setSummary(data.summary ?? null);
				setArtifacts(data.artifacts ?? { crm: false, telegram: false, email: false });
			} catch {
				setArtifacts({ crm: false, telegram: false, email: false });
			}
		} else {
			setArtifacts({ crm: false, telegram: false, email: false });
		}
		setStatusTracked("ended");
	}, [cleanup, setStatusTracked]);

	const exportTranscript = useCallback(() => {
		const turns = transcriptRef.current;
		if (turns.length === 0) return;
		const lines = turns.map((t) => `${t.role === "user" ? "Apelant" : "Sunai"}: ${t.text}`);
		const blob = new Blob([lines.join("\n")], { type: "text/plain" });
		const url = URL.createObjectURL(blob);
		const a = document.createElement("a");
		a.href = url;
		a.download = `sunai-transcript-${new Date().toISOString().slice(0, 16)}.txt`;
		document.body.appendChild(a);
		a.click();
		document.body.removeChild(a);
		URL.revokeObjectURL(url);
	}, []);

	const sendTextMessage = useCallback(() => {
		const text = textInputValue.trim();
		if (!text || !wsRef.current || wsRef.current.readyState !== WebSocket.OPEN) return;

		setTextInputValue("");
		flushPlayback();
		updateDetectedSlots(text);
		appendTurn({ role: "user", text });
		wsRef.current.send(JSON.stringify({ type: "InjectUserMessage", content: text }));
	}, [textInputValue, appendTurn, flushPlayback, updateDetectedSlots]);

	useEffect(() => () => cleanup(), [cleanup]);

	const canStart = status === "idle" || status === "ended" || status === "error";

	return (
		<main className="relative h-full min-h-screen overflow-hidden bg-[#050a07] text-[#e8f5ef]">
			<div
				aria-hidden
				className="pointer-events-none absolute inset-0 -z-10"
				style={{
					background:
						"radial-gradient(1200px 700px at 80% -20%, rgba(16,185,129,0.18), transparent 55%), radial-gradient(900px 900px at -10% 120%, rgba(6,95,70,0.35), transparent 55%), linear-gradient(180deg, #050a07 0%, #091610 45%, #050a07 100%)",
				}}
			/>
			<div className="relative mx-auto flex min-h-screen max-w-7xl flex-col px-6 py-8 sm:px-10 lg:px-14">
				<header className="flex items-center justify-between mb-2">
					<div className="flex items-center gap-3">
						<div className="flex h-10 w-10 items-center justify-center rounded-xl border border-emerald-500/40 bg-emerald-500/10 text-emerald-400 shadow-[0_0_20px_rgba(16,185,129,0.25)]">
							<svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden>
								<path
									d="M12 3a9 9 0 0 0-9 9v5a2 2 0 0 0 2 2h1a2 2 0 0 0 2-2v-4a2 2 0 0 0-2-2H4m16 3v-3a9 9 0 0 0-9-9"
									stroke="currentColor"
									strokeWidth="1.5"
									strokeLinecap="round"
								/>
							</svg>
						</div>
						<div className="leading-tight">
							<div className="text-xl font-bold tracking-tight text-[#e8f5ef]">Sunai</div>
							<div className="text-[10px] uppercase tracking-[0.3em] text-emerald-400/90">
								recepție vocală AI — Spitalul Privat Sfânta Maria
							</div>
						</div>
					</div>
					<div className="flex items-center gap-3">
						<button
							type="button"
							onClick={() => {
								setTtsEnabled((v) => {
									if (v) flushPlayback();
									return !v;
								});
							}}
							aria-label={ttsEnabled ? "Dezactivează vocea AI" : "Activează vocea AI"}
							className={`rounded-full border px-4 py-1.5 text-xs transition-all ${
								ttsEnabled
									? "border-emerald-500 bg-emerald-500/15 text-emerald-400 shadow-[0_0_12px_rgba(16,185,129,0.3)]"
									: "border-emerald-500/30 bg-emerald-500/5 text-emerald-400/70 hover:border-emerald-400 hover:text-emerald-300"
							}`}
						>
							🔊 Voce AI
						</button>
						<button
							type="button"
							onClick={exportTranscript}
							disabled={transcript.length === 0}
							aria-label="Descarcă transcrierea"
							className="rounded-full border border-emerald-500/30 bg-emerald-500/5 px-4 py-1.5 text-xs text-emerald-400/70 transition-all disabled:opacity-30 disabled:cursor-not-allowed hover:border-emerald-400 hover:text-emerald-300"
						>
							Descarcă transcript
						</button>
					</div>
				</header>

				<div className="grid flex-1 gap-8 lg:grid-cols-[1.15fr_1fr]">
					<section className="flex flex-col justify-center min-h-[420px]">
						<div className="inline-flex items-center gap-2 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-5 py-2 text-[11px] uppercase tracking-[0.3em] text-emerald-400 mb-7">
							<span className="h-2 w-2 rounded-full bg-emerald-400 animate-pulse" />
							24/7 · Recepție vocală AI
						</div>
						<h1
							className="text-5xl leading-[1.02] tracking-tight text-[#e8f5ef] sm:text-7xl lg:text-8xl"
							style={{ fontFamily: "Georgia, 'Times New Roman', serif" }}
						>
							Apelul tău nu mai rămâne
							<br />
							<span className="italic text-emerald-400">fără răspuns.</span>
						</h1>
						<p className="mt-7 max-w-md text-lg leading-relaxed text-[#e8f5ef]/85">
							Vorbiți acum cu Sunai — recepționera virtuală AI a Spitalului Privat Sfânta Maria din București. Răspunde 24/7 în română și engleză, oferă asistență telefonică, pe email și prin SMS și confirmă acuratețea informațiilor primite în timpul conversațiilor. Datele sunt criptate și prelucrate conform GDPR.
						</p>
						<ul className="mt-10 space-y-4 text-sm text-[#e8f5ef]/80">
							{[
								{ t: "Răspuns instant, în română și engleză", icon: "M2 12h20M7 17l5-5 5 5" },
								{ t: "Calificare și notițe directe în CRM", icon: "M12 17v-8M16 13l-4-4-4 4" },
								{ t: "Notificare Telegram după fiecare apel", icon: "M13 2L3 14h9l-1 8 10-12H13" },
							].map(({ t, icon }) => (
								<li key={t} className="flex items-center gap-4">
									<svg
										width="18"
										height="18"
										viewBox="0 0 24 24"
										fill="none"
										className="shrink-0 text-emerald-400"
										stroke="currentColor"
										strokeWidth="2"
										strokeLinecap="round"
										strokeLinejoin="round"
										aria-hidden
									>
										{icon.split(" ").map((d, i) => (
											<path key={i} d={d} />
										))}
									</svg>
									{t}
								</li>
							))}
						</ul>
					</section>

					<section className="flex flex-col h-full min-h-[420px]">
						<div className="rounded-2xl border border-emerald-500/20 bg-[#07140e]/90 p-6 shadow-[0_24px_48px_-16px_rgba(0,0,0,0.7)] backdrop-blur-sm lg:p-8">
							<div className="flex items-center justify-between border-b border-white/5 pb-5 mb-6">
								<div>
									<div className="text-xs font-semibold tracking-wider text-[#e8f5ef]/90">
										Spitalul Privat Sfânta Maria
									</div>
									<div className="text-[10px] text-[#e8f5ef]/50 uppercase tracking-[0.2em]">
										Conversația este transcrisă
									</div>
								</div>
								<div className="flex items-center gap-2 rounded-full border border-emerald-500/30 px-3 py-1 text-[9px] uppercase tracking-[0.25em] text-emerald-400">
									{status === "live" ? (
										<>
											<span className="h-2 w-2 rounded-full bg-red-500 animate-pulse" /> live
										</>
									) : (
										<>stand-by</>
									)}
								</div>
							</div>

							<div className="flex flex-col items-center">
								<button
									type="button"
									onClick={canStart ? startCall : endCall}
									aria-label={canStart ? "Începe conversația" : "Încheie apelul"}
									className="group relative flex h-28 w-28 items-center justify-center rounded-full border border-emerald-500/60 bg-gradient-to-br from-emerald-500 to-emerald-700 text-[#050a07] shadow-[0_0_50px_-10px_rgba(16,185,129,0.45)] transition-all hover:scale-105 focus:outline-none focus-visible:ring-4 focus-visible:ring-emerald-500/35 lg:h-32 lg:w-32"
								>
									{agentSpeaking && (
										<span className="absolute inset-0 animate-ping rounded-full border border-emerald-400/50" />
									)}
									{canStart ? (
										<svg width="36" height="36" viewBox="0 0 24 24" fill="none" aria-hidden>
											<path d="M12 2a3 3 0 0 0-3 3v6a3 3 0 0 0 6 0V5a3 3 0 0 0-3-3Z" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round"/>
											<path d="M19 10v1a7 7 0 0 1-14 0v-1M12 18v4M8 22h8" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round"/>
										</svg>
									) : (
										<svg width="34" height="34" viewBox="0 0 24 24" fill="none" aria-hidden>
											<rect x="6" y="6" width="12" height="12" rx="3" stroke="currentColor" strokeWidth="2"/>
										</svg>
									)}
								</button>
								<div className="mt-5 flex flex-wrap justify-center gap-3">
									{[
										"Ce poți face?",
										"Cât costă?",
										"Vreau o demonstrație",
										"Cum funcționează?",
									].map((chip) => (
										<button
											key={chip}
											type="button"
											onClick={() => injectChip(chip)}
											disabled={status !== "live"}
											className="rounded-full border border-emerald-500/40 bg-emerald-500/8 px-4 py-2 text-xs font-medium text-emerald-400 transition-all hover:bg-emerald-500/15 disabled:cursor-not-allowed disabled:opacity-30"
										>
											{chip}
										</button>
									))}
								</div>
								<div className="mt-5 h-5 text-sm text-[#e8f5ef]/70 font-mono">
									{status === "idle" && "Apasă și vorbește"}
									{status === "connecting" && "Se conectează…"}
									{status === "live" && (agentSpeaking ? "Sunai vorbește…" : "Te ascult…")}
									{status === "ending" && "Se înregistrează apelul…"}
									{status === "ended" && "Apel încheiat"}
									{status === "error" && "Ceva nu a mers"}
								</div>

								{status === "live" && (
									<div className="mt-5 w-full">
										<div className="flex items-center justify-between mb-1.5">
											<span className="text-[9px] uppercase tracking-[0.25em] text-emerald-400/80">Progres programare</span>
											<span className="text-[10px] text-[#94a3b8]">{slotsFilled}/{TOTAL_SLOTS} sloturi</span>
										</div>
										<div className="w-full bg-[#0b2418] rounded-full h-2 overflow-hidden border border-emerald-500/20">
											<div className="h-full bg-gradient-to-r from-emerald-400 to-emerald-600 rounded-full transition-all duration-500" style={{ width: `${(slotsFilled / TOTAL_SLOTS) * 100}%` }} />
										</div>
									</div>
								)}

								{status === "live" && (
									<div className="mt-5 w-full">
										<input
											type="text"
											className="flex-1 rounded-lg border border-emerald-500/30 bg-emerald-500/5 px-4 py-2.5 text-xs text-[#e8f5ef] placeholder-[#e8f5ef]/30 transition-all focus:border-emerald-400 focus:outline-none disabled:opacity-50 disabled:cursor-not-allowed"
											placeholder="Scrie răspunsul…"
											value={textInputValue}
											onChange={(e) => setTextInputValue(e.target.value)}
											onKeyDown={(e) => {
												if (e.key === "Enter") {
													e.preventDefault();
													sendTextMessage();
												}
											}}
										/>
										<button
											type="button"
											onClick={sendTextMessage}
											disabled={textInputValue.trim().length === 0}
											className="rounded-lg border border-emerald-500/30 bg-emerald-500/8 px-4 py-2.5 text-xs font-medium text-emerald-400 transition-all hover:bg-emerald-500/15 disabled:opacity-50 disabled:cursor-not-allowed"
										>
											Trimite
										</button>
									</div>
								)}

								<div className="mt-8 h-48 overflow-y-auto rounded-xl border border-white/5 bg-black/40 p-4 text-sm font-mono leading-relaxed">
									{transcript.length === 0 ? (
										<p className="text-[#e8f5ef]/30 italic">Transcrierea conversației apare aici…</p>
									) : (
										<ul className="space-y-3">
											{transcript.map((turn, i) => (
												<li key={i} className="flex gap-3">
													<span className={`shrink-0 mt-0.5 text-[9px] font-bold uppercase tracking-wider ${turn.role === "user" ? "text-emerald-400" : "text-emerald-300/70"}`}>
														{turn.role === "user" ? "Tu" : "Sunai"}
													</span>
													<span className="text-[#e8f5ef]/85">{turn.text}</span>
												</li>
											))}
										</ul>
									)}
								</div>

								{error && (
									<p className="mt-4 rounded-lg border border-red-500/30 bg-red-950/20 px-4 py-2.5 text-sm text-red-300">
										{error}
									</p>
								)}

								{status === "ended" && artifacts && (
									<div className="mt-6 rounded-xl border border-emerald-500/25 bg-emerald-500/8 p-5">
										<div className="text-[9px] uppercase tracking-[0.25em] text-emerald-400">După apel</div>
										{summary && <p className="mt-2.5 text-sm text-[#e8f5ef]/85">{summary}</p>}
										<ul className="mt-4 space-y-2 text-sm">
											{[
												{ ok: artifacts.crm, label: "Lead salvat în CRM Sunai" },
												{ ok: artifacts.telegram, label: "Notificare Telegram trimisă" },
												{ ok: artifacts.email, label: "Email de confirmare trimis" },
											].map((row) => (
												<li key={row.label} className="flex items-center gap-3">
													{row.ok ? (
														<svg width="15" height="15" viewBox="0 0 24 24" fill="none" className="text-emerald-400" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
															<path d="M5 13l4 4L19 7" />
														</svg>
													) : (
														<svg width="15" height="15" viewBox="0 0 24 24" fill="none" className="text-[#e8f5ef]/25" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
															<path d="M6 6l12 12M18 6L6 18" />
														</svg>
													)}
													<span className="text-[#e8f5ef]/80">{row.label}</span>
												</li>
											))}
										</ul>
										<button
											type="button"
											onClick={startCall}
											className="mt-5 text-xs font-semibold text-emerald-400 underline underline-offset-4 hover:text-emerald-300"
										>
											Vorbește din nou
										</button>
									</div>
								)}
							</div>
						</div>
					</section>
				</div>

				<footer className="mt-12 flex items-center justify-between border-t border-white/5 pt-6 text-[9px] uppercase tracking-[0.3em] text-[#e8f5ef]/35">
					<span>Sunai — Recepție Vocală AI</span>
					<span>Demo public · datele nu sunt salvate fără consimțământ · GDPR compliant</span>
				</footer>
			</div>
		</main>
	);
}