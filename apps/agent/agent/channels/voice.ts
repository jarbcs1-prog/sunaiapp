import { createHmac, timingSafeEqual } from "node:crypto";
import { mkdir, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { CallEventType, CallStatus, db, type Prisma } from "@sunai/db";
import { defineChannel, POST } from "eve/channels";
import { callCode, isTerminalStatus } from "../lib/voice";
import { pitchesDir } from "../lib/data-dir";
import { feedUtterance, speakToCall, endLoop, callIdForToken, markTurnComplete } from "../lib/voice-loop";

const VOICE_MARKER = "voice:";

export function voiceToken(callId: string): string {
  return `${VOICE_MARKER}${callId}`;
}

export function voiceFromToken(token: string | undefined): string | null {
  if (!token) return null;
  const marker = token.lastIndexOf(VOICE_MARKER);
  if (marker === -1) return null;
  const id = token.slice(marker + VOICE_MARKER.length);
  return id.length > 0 ? id : null;
}

type VoiceEvent =
  | "RING"
  | "ANSWER"
  | "VOICEMAIL"
  | "TRANSFER"
  | "RECORDING_START"
  | "HANGUP"
  | "SIP_ERROR"
  | "NO_ANSWER"
  | "BUSY"
  | "CANCELLED";

const EVENT_TOKEN: Record<string, VoiceEvent> = {
  ring: "RING",
  ringing: "RING",
  live: "ANSWER",
  inprogress: "ANSWER",
  started: "ANSWER",
  callstarted: "ANSWER",
  answer: "ANSWER",
  answered: "ANSWER",
  connected: "ANSWER",
  voicemail: "VOICEMAIL",
  transfer: "TRANSFER",
  transferred: "TRANSFER",
  record: "RECORDING_START",
  recording: "RECORDING_START",
  recordingstart: "RECORDING_START",
  fail: "SIP_ERROR",
  failed: "SIP_ERROR",
  error: "SIP_ERROR",
  siperror: "SIP_ERROR",
  noanswer: "NO_ANSWER",
  busy: "BUSY",
  cancel: "CANCELLED",
  cancelled: "CANCELLED",
  canceled: "CANCELLED",
  end: "HANGUP",
  ended: "HANGUP",
  hangup: "HANGUP",
  callended: "HANGUP",
  call_ended: "HANGUP",
  completed: "HANGUP",
  complete: "HANGUP",
};

const STATUS_FOR_EVENT: Record<VoiceEvent, CallStatus> = {
  RING: CallStatus.RINGING,
  ANSWER: CallStatus.IN_PROGRESS,
  VOICEMAIL: CallStatus.IN_PROGRESS,
  TRANSFER: CallStatus.IN_PROGRESS,
  RECORDING_START: CallStatus.IN_PROGRESS,
  HANGUP: CallStatus.COMPLETED,
  SIP_ERROR: CallStatus.FAILED,
  NO_ANSWER: CallStatus.NO_ANSWER,
  BUSY: CallStatus.BUSY,
  CANCELLED: CallStatus.CANCELLED,
};

const EVENT_TYPE: Record<VoiceEvent, CallEventType> = {
  RING: CallEventType.RING,
  ANSWER: CallEventType.ANSWER,
  VOICEMAIL: CallEventType.VOICEMAIL,
  TRANSFER: CallEventType.TRANSFER,
  RECORDING_START: CallEventType.RECORDING_START,
  HANGUP: CallEventType.HANGUP,
  SIP_ERROR: CallEventType.SIP_ERROR,
  NO_ANSWER: CallEventType.HANGUP,
  BUSY: CallEventType.HANGUP,
  CANCELLED: CallEventType.HANGUP,
};

const EVENT_FOR_STATUS: Record<CallStatus, VoiceEvent> = {
  [CallStatus.QUEUED]: "RING",
  [CallStatus.RINGING]: "RING",
  [CallStatus.IN_PROGRESS]: "ANSWER",
  [CallStatus.COMPLETED]: "HANGUP",
  [CallStatus.FAILED]: "SIP_ERROR",
  [CallStatus.NO_ANSWER]: "NO_ANSWER",
  [CallStatus.BUSY]: "BUSY",
  [CallStatus.CANCELLED]: "CANCELLED",
};

function authorised(request: Request): boolean {
  const secret = process.env.AGENT_BRIDGE_SECRET?.trim();
  if (!secret) return false;

  const header = request.headers.get("authorization") ?? "";
  const expected = `Bearer ${secret}`;
  if (header.length !== expected.length) return false;
  try {
    return timingSafeEqual(Buffer.from(header), Buffer.from(expected));
  } catch {
    return false;
  }
}

export function twilioSignatureValid(
  url: string,
  params: Record<string, string>,
  signature: string,
  authToken: string,
): boolean {
  const keys = Object.keys(params).sort();
  const payload =
    url + keys.map((key) => `${key}${params[key] ?? ""}`).join("");
  const expected = createHmac("sha1", authToken)
    .update(payload, "utf8")
    .digest("base64");
  if (signature.length !== expected.length) return false;
  try {
    return timingSafeEqual(Buffer.from(signature), Buffer.from(expected));
  } catch {
    return false;
  }
}

function normalize(value: string): string {
  return value
    .trim()
    .toLowerCase()
    .replace(/[\s_-]+/g, "");
}

function decimal(value: unknown): number | null {
  if (typeof value === "number") return value;
  if (typeof value === "string" && /^\d+$/.test(value)) return Number(value);
  return null;
}

function inferEventType(body: Record<string, unknown>): VoiceEvent {
  const rawEvent =
    typeof body.event === "string" ? normalize(body.event) : null;
  if (rawEvent && rawEvent in EVENT_TOKEN)
    return (EVENT_TOKEN[rawEvent] ?? "HANGUP") as VoiceEvent;

  const numeric = decimal(body.code) ?? decimal(body.status);
  if (numeric !== null) {
    return EVENT_FOR_STATUS[callCode(numeric, numeric).status];
  }

  const rawStatus =
    typeof body.status === "string" ? normalize(body.status) : null;
  if (rawStatus && rawStatus in EVENT_TOKEN)
    return (EVENT_TOKEN[rawStatus] ?? "HANGUP") as VoiceEvent;

  return "HANGUP";
}

export default defineChannel({
  routes: [
    POST("/internal/voice/events", async (request) => {
      const contentType = request.headers.get("content-type") ?? "";
      const isForm = contentType.includes("application/x-www-form-urlencoded");
      const raw = await request.clone().text();
      if (isForm) {
        const sig = request.headers.get("x-twilio-signature") ?? "";
        const token = process.env.TWILIO_AUTH_TOKEN?.trim() ?? "";
        let sigOk = false;
        if (sig && token) {
          const params: Record<string, string> = {};
          for (const [k, v] of new URLSearchParams(raw)) params[k] = v;
          sigOk = twilioSignatureValid(request.url, params, sig, token);
        }
        if (!sigOk && !authorised(request)) {
          return new Response("Unauthorized", { status: 401 });
        }
      } else if (!authorised(request)) {
        return new Response("Unauthorized", { status: 401 });
      }

      let record: Record<string, unknown>;
      if (isForm) {
        const form = new URLSearchParams(raw);
        const callSid =
          form.get("CallSid") ?? form.get("CallSid".toLowerCase()) ?? "";
        const callStatus = form.get("CallStatus") ?? "";
        record = {
          sipCallId: callSid || undefined,
          callId: callSid || undefined,
          status: callStatus || undefined,
          event: callStatus || undefined,
          direction: form.get("Direction") ?? undefined,
          from: form.get("From") ?? undefined,
          to: form.get("To") ?? undefined,
        };
        for (const [k, v] of form) {
          if (!(k in record)) record[k] = v;
        }
      } else {
        let body: unknown;
        try {
          body = JSON.parse(raw);
        } catch {
          return new Response("Invalid JSON body", { status: 400 });
        }
        if (typeof body !== "object" || body === null || Array.isArray(body)) {
          return new Response("Expected a JSON object", { status: 400 });
        }
        record = body as Record<string, unknown>;
      }
      const sipCallId =
        typeof record.sipCallId === "string"
          ? record.sipCallId
          : typeof record.callId === "string"
            ? record.callId
            : typeof record.call_id === "string"
              ? record.call_id
              : typeof record.id === "string"
                ? record.id
                : null;
      if (!sipCallId) {
        return new Response("Missing call identifier", { status: 400 });
      }

      const call = await db.call.findFirst({ where: { sipCallId } });
      if (!call) {
        return new Response("Unknown call", { status: 404 });
      }

      const event = inferEventType(record);
      const eventType = EVENT_TYPE[event];
      const nextStatus = STATUS_FOR_EVENT[event];
      const terminal = isTerminalStatus(nextStatus);

      const update: Prisma.CallUpdateInput = {};
      if (!isTerminalStatus(call.status)) {
        update.status = nextStatus;

        if (event === "ANSWER" && !call.answeredAt) {
          update.answeredAt = new Date();
        }

        if (terminal && !call.endedAt) {
          const endedAt = new Date();
          update.endedAt = endedAt;
          const anchor = call.answeredAt ?? call.startedAt;
          if (anchor) {
            update.durationSecs = Math.max(
              0,
              Math.round((endedAt.getTime() - anchor.getTime()) / 1000),
            );
          }
        }
      }

      await db.$transaction([
        db.call.update({ where: { id: call.id }, data: update }),
        db.callEvent.create({
          data: {
            callId: call.id,
            type: eventType,
            payload: record as Prisma.InputJsonValue,
          },
        }),
      ]);

      return new Response(null, { status: 204 });
    }),
    POST("/internal/voice/utterance", async (request, { send }) => {
      if (!authorised(request)) {
        return new Response("Unauthorized", { status: 401 });
      }
      let body: unknown;
      try {
        body = await request.json();
      } catch {
        return new Response("Invalid JSON body", { status: 400 });
      }
      if (typeof body !== "object" || body === null || Array.isArray(body)) {
        return new Response("Expected a JSON object", { status: 400 });
      }
      const record = body as Record<string, unknown>;
      const callId =
        typeof record.callId === "string"
          ? record.callId
          : typeof record.call_id === "string"
            ? record.call_id
            : null;
      const transcript =
        typeof record.transcript === "string" ? record.transcript.trim() : "";
      if (!callId) {
        return new Response("Missing callId", { status: 400 });
      }
      if (transcript.length === 0) {
        return new Response("Missing transcript", { status: 400 });
      }
      const call = await db.call.findUnique({ where: { id: callId } });
      if (!call) {
        return new Response("Unknown call", { status: 404 });
      }
      if (isTerminalStatus(call.status)) {
        return new Response("Call already ended", { status: 409 });
      }
      const voiceLanguage = process.env.VOICE_LANGUAGE?.trim();
      await feedUtterance(
        callId,
        voiceLanguage ? `[language=${voiceLanguage}] ${transcript}` : transcript,
        send,
      );
      return new Response(null, { status: 202 });
    }),
    POST("/internal/pitches/import", async (request) => {
      if (!authorised(request)) {
        return new Response("Unauthorized", { status: 401 });
      }
      let body: unknown;
      try {
        body = await request.json();
      } catch {
        return new Response("Invalid JSON body", { status: 400 });
      }
      if (typeof body !== "object" || body === null || Array.isArray(body)) {
        return new Response("Expected a JSON object", { status: 400 });
      }
      const record = body as Record<string, unknown>;
      const pitch = (record.pitch ?? body) as Record<string, unknown>;
      if (typeof pitch !== "object" || pitch === null || Array.isArray(pitch)) {
        return new Response("Expected a pitch object", { status: 400 });
      }
      const id = typeof pitch.id === "string" ? pitch.id.trim() : "";
      const name = typeof pitch.name === "string" ? pitch.name.trim() : "";
      if (id.length === 0) {
        return new Response("Pitch id is required", { status: 400 });
      }
      const segments = pitch.segments;
      const conversation = pitch.conversation;
      const hasSegments = Array.isArray(segments) && segments.length > 0;
      const hasConversation =
        Array.isArray(conversation) && conversation.length > 0;
      if (!hasSegments && !hasConversation) {
        return new Response(
          'Pitch needs a non-empty "segments" or "conversation" array',
          { status: 400 },
        );
      }
      const safeId = id.replace(/[^a-zA-Z0-9._-]/g, "-").slice(0, 120);
      if (safeId.length === 0 || safeId === "." || safeId === "..") {
        return new Response("Pitch id is not safe for a filename", {
          status: 400,
        });
      }
      const dir = pitchesDir();
      await mkdir(dir, { recursive: true });
      const file = join(dir, `${safeId}.json`);
      await writeFile(file, `${JSON.stringify(pitch, null, 2)}\n`, "utf8");
      return Response.json(
        { pitchId: id, name: name || id, file },
        { status: 201 },
      );
    }),
  ],

  events: {
    async "session.waiting"(_data, channel) {
      const callId = voiceFromToken(channel.continuationToken);
      if (!callId) return;
      const call = await db.call.findUnique({
        where: { id: callId },
        select: { id: true, status: true },
      });
      if (!call) return;
      if (isTerminalStatus(call.status)) return;
      await db.callEvent.create({
        data: {
          callId: call.id,
          type: CallEventType.RING,
          payload: { resumed: "session.waiting" },
        },
      });
    },
    async "message.completed"(data, channel) {
      const callId = callIdForToken(channel.continuationToken);
      if (!callId) return;
      const call = await db.call.findUnique({
        where: { id: callId },
        select: { id: true, status: true },
      });
      if (!call) return;
      if (isTerminalStatus(call.status)) return;
      const message = data.message;
      if (typeof message === "string" && message.trim().length > 0) {
        try {
          await speakToCall(callId, message.trim());
        } catch {
          // Speak failed, but still complete the turn to unblock the listen loop.
        }
      }
      markTurnComplete(callId);
    },
  },
});
