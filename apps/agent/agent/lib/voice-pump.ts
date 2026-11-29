import { allSessions, type CallSession } from "./telephony/session";

export interface VoicePumpDeps {
  sessions: () => CallSession[];
  transcribe: (session: CallSession, wav: Buffer) => Promise<string | null>;
  post: (
    url: string,
    body: unknown,
    secret: string | undefined,
  ) => Promise<Response>;
  baseUrl: string;
  bridgeSecret: string | undefined;
}

export interface VoicePumpConfig {
  pollMs: number;
  minMs: number;
  maxUtterancesPerCall: number;
}

function readInt(name: string, fallback: number): number {
  const raw = process.env[name]?.trim() ?? "";
  const parsed = Number.parseInt(raw, 10);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : fallback;
}

export function pumpConfig(): VoicePumpConfig {
  return {
    pollMs: readInt("VOICE_PUMP_POLL_MS", 500),
    minMs: readInt("VOICE_PUMP_MIN_MS", 1500),
    maxUtterancesPerCall: readInt("VOICE_PUMP_MAX_UTTERANCES", 50),
  };
}

export function pumpBaseUrl(): string {
  const configured = process.env.VOICE_PUMP_URL?.trim();
  if (configured) return configured.replace(/\/+$/, "");
  const agentUrl = process.env.AGENT_URL?.trim() ?? "";
  if (/^https?:\/\//.test(agentUrl)) return agentUrl.replace(/\/+$/, "");
  return "http://127.0.0.1:2000";
}

async function defaultPost(
  url: string,
  body: unknown,
  secret: string | undefined,
): Promise<Response> {
  return fetch(url, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      ...(secret ? { Authorization: `Bearer ${secret}` } : {}),
    },
    body: JSON.stringify(body),
  });
}

export function createVoicePump(deps: VoicePumpDeps, config: VoicePumpConfig) {
  const counts = new Map<string, number>();
  let timer: ReturnType<typeof setInterval> | null = null;

  async function tick(): Promise<void> {
    for (const session of deps.sessions()) {
      try {
        if (session.hasEnded || session.isListening) continue;
        const crmCallId = session.crmCallId;
        if (!crmCallId) continue;
        if (session.unheardMs() < config.minMs) continue;
        const used = counts.get(crmCallId) ?? 0;
        if (used >= config.maxUtterancesPerCall) continue;
        const wav = session.takeUnheard();
        if (!wav) continue;
        const transcript = await deps.transcribe(session, wav);
        if (!transcript || transcript.trim().length === 0) continue;
        counts.set(crmCallId, used + 1);
        await deps.post(
          `${deps.baseUrl}/internal/voice/utterance`,
          { callId: crmCallId, transcript: transcript.trim() },
          deps.bridgeSecret,
        );
      } catch {
        continue;
      }
    }
    for (const key of [...counts.keys()]) {
      const live = deps
        .sessions()
        .some((s) => s.crmCallId === key && !s.hasEnded);
      if (!live) counts.delete(key);
    }
  }

  return {
    tick,
    start(): void {
      if (timer !== null) return;
      timer = setInterval(() => void tick(), config.pollMs);
      timer.unref?.();
    },
    stop(): void {
      if (timer !== null) clearInterval(timer);
      timer = null;
    },
  };
}

let shared: ReturnType<typeof createVoicePump> | null = null;

export function startVoicePump(): void {
  if (process.env.VOICE_PUMP_ENABLED?.trim() === "0") return;
  if (shared) return;
  shared = createVoicePump(
    {
      sessions: () => allSessions(),
      transcribe: (session, wav) => session.transcribeHeard(wav),
      post: defaultPost,
      baseUrl: pumpBaseUrl(),
      bridgeSecret: process.env.AGENT_BRIDGE_SECRET?.trim() || undefined,
    },
    pumpConfig(),
  );
  shared.start();
}

export function stopVoicePump(): void {
  shared?.stop();
  shared = null;
}
