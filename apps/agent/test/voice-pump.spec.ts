import { describe, expect, it } from "bun:test";
import { createVoicePump } from "../agent/lib/voice-pump";
import type { CallSession } from "../agent/lib/telephony/session";

function fakeSession(parts: {
  crmCallId?: string;
  hasEnded?: boolean;
  isListening?: boolean;
  unheardMs?: number;
  wav?: Buffer | null;
}) {
  let taken = 0;
  return {
    hasEnded: parts.hasEnded ?? false,
    isListening: parts.isListening ?? false,
    crmCallId: parts.crmCallId,
    unheardMs: () => parts.unheardMs ?? 0,
    takeUnheard: () => {
      taken += 1;
      return parts.wav ?? Buffer.from("wav");
    },
    get taken() {
      return taken;
    },
  } as unknown as CallSession;
}

describe("createVoicePump", () => {
  it("posts the transcript when unheard audio is ready", async () => {
    const session = fakeSession({ crmCallId: "call-1", unheardMs: 2000 });
    const posted: Array<{ url: string; body: unknown }> = [];
    const pump = createVoicePump(
      {
        sessions: () => [session],
        transcribe: async () => " hello from caller ",
        post: async (url, body) => {
          posted.push({ url, body });
          return new Response(null, { status: 202 });
        },
        baseUrl: "http://127.0.0.1:2000",
        bridgeSecret: "secret",
      },
      { pollMs: 500, minMs: 1500, maxUtterancesPerCall: 50 },
    );
    await pump.tick();
    expect(posted).toHaveLength(1);
    expect(posted[0]!.url).toBe(
      "http://127.0.0.1:2000/internal/voice/utterance",
    );
    expect(posted[0]!.body).toEqual({
      callId: "call-1",
      transcript: "hello from caller",
    });
  });

  it("skips while a listen window is active", async () => {
    const session = fakeSession({
      crmCallId: "call-1",
      isListening: true,
      unheardMs: 5000,
    });
    let posts = 0;
    const pump = createVoicePump(
      {
        sessions: () => [session],
        transcribe: async () => "hello",
        post: async () => {
          posts += 1;
          return new Response(null, { status: 202 });
        },
        baseUrl: "http://127.0.0.1:2000",
        bridgeSecret: undefined,
      },
      { pollMs: 500, minMs: 1500, maxUtterancesPerCall: 50 },
    );
    await pump.tick();
    expect(posts).toBe(0);
  });

  it("skips empty or null transcripts", async () => {
    const session = fakeSession({ crmCallId: "call-1", unheardMs: 3000 });
    let posts = 0;
    const pump = createVoicePump(
      {
        sessions: () => [session],
        transcribe: async () => null,
        post: async () => {
          posts += 1;
          return new Response(null, { status: 202 });
        },
        baseUrl: "http://127.0.0.1:2000",
        bridgeSecret: undefined,
      },
      { pollMs: 500, minMs: 1500, maxUtterancesPerCall: 50 },
    );
    await pump.tick();
    expect(posts).toBe(0);
  });

  it("bounds utterances per call", async () => {
    const session = fakeSession({ crmCallId: "call-1", unheardMs: 3000 });
    let posts = 0;
    const pump = createVoicePump(
      {
        sessions: () => [session],
        transcribe: async () => "hello",
        post: async () => {
          posts += 1;
          return new Response(null, { status: 202 });
        },
        baseUrl: "http://127.0.0.1:2000",
        bridgeSecret: undefined,
      },
      { pollMs: 500, minMs: 1500, maxUtterancesPerCall: 1 },
    );
    await pump.tick();
    await pump.tick();
    expect(posts).toBe(1);
  });
});
