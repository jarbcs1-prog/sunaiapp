import { spawn } from "node:child_process";
import { existsSync } from "node:fs";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import {
  recordingPath,
  synthesizeSpeech,
  transcribe,
  voiceRecordingsDir,
} from "../voice";
import { nextFiller } from "../fillers";
import { encodeWav, pcmToUlaw, readWav, rms } from "./audio";
import { RtpSession, type BargeInInfo, type RtpStats } from "./rtp";
import { SipClient, type SipDialog } from "./sip-client";

const SAMPLE_RATE = 8000;
const SAMPLES_PER_MS = SAMPLE_RATE / 1000;
const SILENCE_RMS = 250;
const DEFAULT_MAX_MS = 8000;
const DEFAULT_SILENCE_MS = 2000;
const DEFAULT_MIN_SPEECH_MS = 600;
const MIN_SETTLED_SPEECH_MS = 2000;
const SETTLED_WINDOW_FRACTION = 0.5;
const RECORDING_SAMPLES = SAMPLE_RATE * 30;
const MAX_RECORDING_SAMPLES = SAMPLE_RATE * 60 * 30;

const sessions = new Map<string, CallSession>();

export type CallSessionStats = RtpStats;

export interface DialResult {
  ok: boolean;
  status?: number;
  session?: CallSession;
  reason?: string;
}

export interface SpeakResult {
  ok: boolean;
  reason?: string;
  interrupted?: boolean;
}

export interface ListenOptions {
  maxMs?: number;
  silenceMs?: number;
  minSpeechMs?: number;
}

export interface DialOptions {
  key?: string;
}

interface CallParts {
  sipCallId: string;
  client: SipClient;
  rtp: RtpSession;
  dialog?: SipDialog;
  dialledNumber?: string;
  crmCallId?: string;
}

export class CallSession {
  readonly sipCallId: string;
  readonly dialledNumber: string | undefined;
  readonly crmCallId: string | undefined;
  private fillerPending = false;
  private contactFirstName: string | undefined;

  private readonly client: SipClient;
  private readonly rtp: RtpSession;
  private readonly dialog: SipDialog | undefined;

  private readonly aliases = new Set<string>();
  private frames: Int16Array[] = [];
  private frameSamples = 0;
  private inboundOffset = 0;
  private inboundTotal = 0;
  private heardUpTo = 0;
  private collector: ((pcm: Int16Array) => void) | undefined;
  private ended = false;
  private ending = false;
  private media: Promise<unknown> = Promise.resolve();
  private readonly recordFrames: Int16Array[] = [];
  private recordFrameSamples = 0;
  private recordTarget: string | undefined;
  private recordFile: string | undefined;

  private constructor(parts: CallParts) {
    this.sipCallId = parts.sipCallId;
    this.client = parts.client;
    this.rtp = parts.rtp;
    this.dialog = parts.dialog;
    this.dialledNumber = parts.dialledNumber;
    this.crmCallId = parts.crmCallId;
    this.rtp.onInbound((pcm) => this.retain(pcm));
  }

  static async dial(
    toNumber: string,
    options: DialOptions = {},
  ): Promise<DialResult> {
    let client: SipClient | undefined;
    let rtp: RtpSession | undefined;

    try {
      client = await SipClient.create();

      if (!client.isRegistered) {
        const registered = await client.register();
        if (!registered.ok) {
          client.close();
          return {
            ok: false,
            reason: registered.reason ?? "SIP registration failed.",
          };
        }
      }

      try {
        rtp = await RtpSession.open();
      } catch (error) {
        client.close();
        return {
          ok: false,
          reason: `Could not open an RTP socket: ${describe(error)}`,
        };
      }

      const invite = await client.invite(toNumber, rtp.publicAddress);

      if (invite.status !== 200 || !invite.ok) {
        const reason =
          invite.reason ??
          (invite.status === undefined
            ? "The call was not answered (no final response)."
            : `The call was not answered (SIP ${invite.status}).`);

        rtp.close();
        if (invite.dialog) await client.bye(invite.dialog);
        client.close();
        return { ok: false, status: invite.status, reason };
      }

      if (!invite.remoteMedia) {
        rtp.close();
        if (invite.dialog) await client.bye(invite.dialog);
        client.close();
        return {
          ok: false,
          reason:
            "The call was answered (200 OK) but the answer carried no RTP media address, so no audio can flow.",
        };
      }

      if (invite.dialog) await client.ack(invite.dialog);
      rtp.start(invite.remoteMedia);

      const sipCallId = invite.sipCallId ?? `local-${Date.now().toString(16)}`;
      const session = new CallSession({
        sipCallId,
        client,
        rtp,
        dialog: invite.dialog,
        dialledNumber: toNumber,
        crmCallId: options.key,
      });

      sessions.set(sipCallId, session);
      if (options.key && options.key !== sipCallId) {
        sessions.set(options.key, session);
        session.aliases.add(options.key);
      }

      return { ok: true, session };
    } catch (error) {
      rtp?.close();
      client?.close();
      return {
        ok: false,
        reason: `Could not place the call: ${describe(error)}`,
      };
    }
  }

  get stats(): CallSessionStats {
    return this.rtp.stats;
  }

  get hasEnded(): boolean {
    return this.ended;
  }

  get isListening(): boolean {
    return this.collector !== undefined;
  }

  unheardMs(): number {
    return (
      (this.inboundTotal - Math.max(this.heardUpTo, this.inboundOffset)) /
      SAMPLES_PER_MS
    );
  }

  takeUnheard(): Buffer | null {
    const from = Math.max(this.heardUpTo, this.inboundOffset);
    const end = this.inboundTotal;
    if (end <= from) return null;
    this.heardUpTo = end;
    return encodeWav(this.sliceInbound(from, end), SAMPLE_RATE);
  }

  private acknowledgeTurn(): void {
    if (process.env.VOICE_FILLERS?.trim() === "0") return;
    if (this.ending || this.ended || this.fillerPending) return;
    this.fillerPending = true;
    void this.speakFiller();
  }

  private async speakFiller(): Promise<void> {
    const text = nextFiller(this.contactFirstName);
    try {
      if (this.ending || this.ended) return;
      const speech = await synthesizeSpeech(text, SAMPLE_RATE);
      if (this.ending || this.ended) return;
      if (!speech.ok || !speech.path) return;
      let wavBuffer = await readFile(speech.path);
      if (!isWav(wavBuffer)) {
        const converted = await convertMp3ToWav(speech.path);
        if (!converted) return;
        wavBuffer = Buffer.from(converted);
      }
      if (this.ending || this.ended) return;
      const pcm = readWav(wavBuffer).pcm;
      this.record(pcm);
      this.rtp.enqueue(pcmToUlaw(pcm));
      await this.rtp.drain();
    } catch {
      return;
    } finally {
      this.fillerPending = false;
    }
  }

  setContactFirstName(firstName: string | undefined): void {
    const trimmed = firstName?.trim();
    this.contactFirstName = trimmed && trimmed.length > 0 ? trimmed : undefined;
  }

  async speak(text: string): Promise<SpeakResult> {
    if (this.ending || this.ended) {
      return { ok: false, reason: "The call has ended." };
    }

    return await this.withMedia(async () => {
      if (this.ended) return { ok: false, reason: "The call has ended." };

      const speech = await synthesizeSpeech(text, SAMPLE_RATE);
      if (this.ended) return { ok: false, reason: "The call has ended." };
      if (!speech.ok || !speech.path) {
        return {
          ok: false,
          reason: speech.reason ?? "Speech synthesis produced no audio.",
        };
      }

      // ElevenLabs may return MP3 despite requesting WAV - convert if needed
      let wavBuffer = await readFile(speech.path);
      if (!isWav(wavBuffer)) {
        const converted = await convertMp3ToWav(speech.path);
        if (this.ended) return { ok: false, reason: "The call has ended." };
        if (!converted) {
          return { ok: false, reason: "Failed to convert TTS audio to WAV" };
        }
        wavBuffer = Buffer.from(converted);
      }

      if (this.ended) return { ok: false, reason: "The call has ended." };

      try {
        const pcm = readWav(wavBuffer).pcm;
        this.record(pcm);
        let interrupted: BargeInInfo | undefined;
        this.rtp.onBargeIn((info) => {
          interrupted = info;
        });
        this.rtp.enqueue(pcmToUlaw(pcm));
        await this.rtp.drain();
        this.rtp.onBargeIn(undefined);
        if (interrupted) {
          return {
            ok: false,
            interrupted: true,
            reason: `The caller started speaking over you, so you stopped after ${Math.round(interrupted.playedMs / 100) / 10}s. Nothing else you said was heard. Do not repeat the sentence and do not apologise at length: call listen_on_call to hear what they actually said, then reply briefly.`,
          };
        }
        return { ok: true };
      } catch (error) {
        return {
          ok: false,
          reason: `Could not play the synthesized audio: ${describe(error)}`,
        };
      }
    });
  }

  async listen(options: ListenOptions = {}): Promise<Buffer> {
    const maxMs = options.maxMs ?? DEFAULT_MAX_MS;
    const silenceMs = options.silenceMs ?? DEFAULT_SILENCE_MS;
    const minSpeechMs = options.minSpeechMs ?? DEFAULT_MIN_SPEECH_MS;

    if (this.ending || this.ended) {
      return encodeWav(new Int16Array(0), SAMPLE_RATE);
    }

    return await this.withMedia(async () => {
      if (this.ended) return encodeWav(new Int16Array(0), SAMPLE_RATE);

      const from = Math.max(this.heardUpTo, this.inboundOffset);
      const bufferedMs = (this.inboundTotal - from) / SAMPLES_PER_MS;
      if (bufferedMs >= minSpeechMs) {
        this.heardUpTo = this.inboundTotal;
        return encodeWav(
          this.sliceInbound(from, this.inboundTotal),
          SAMPLE_RATE,
        );
      }

      return await new Promise<Buffer>((resolve) => {
        let heardSamples = 0;
        let quietMs = 0;
        let done = false;
        let timer: ReturnType<typeof setTimeout> | undefined;

        const finish = (endedTurn = false) => {
          if (done) return;
          done = true;
          if (timer !== undefined) clearTimeout(timer);
          this.collector = undefined;
          const end = this.inboundTotal;
          this.heardUpTo = end;
          if (endedTurn) this.acknowledgeTurn();
          resolve(encodeWav(this.sliceInbound(from, end), SAMPLE_RATE));
        };

        this.collector = (pcm) => {
          heardSamples += pcm.length;

          const frameMs = pcm.length / SAMPLES_PER_MS;
          quietMs = rms(pcm) >= SILENCE_RMS ? 0 : quietMs + frameMs;

          const heardMs = heardSamples / SAMPLES_PER_MS;
          const settled =
            heardMs >= MIN_SETTLED_SPEECH_MS ||
            heardMs >= maxMs * SETTLED_WINDOW_FRACTION;
          if (heardMs >= minSpeechMs && quietMs >= silenceMs && settled)
            finish(true);
          else if (heardMs >= maxMs) finish();
        };

        timer = setTimeout(finish, maxMs);
        timer.unref?.();
      });
    });
  }

  async transcribeHeard(wav: Buffer): Promise<string | null> {
    // Use Faster-Whisper locally (DeepGram has permission issues)
    return await transcribe(wav);
  }

  recording(): Buffer {
    return encodeWav(flatten(this.frames, this.frameSamples), SAMPLE_RATE);
  }

  recordedWav(): Buffer {
    return encodeWav(
      flatten(this.recordFrames, this.recordFrameSamples),
      SAMPLE_RATE,
    );
  }

  setRecordingTarget(callId: string): void {
    this.recordTarget = callId;
  }

  recordingFile(): string | undefined {
    return this.recordFile;
  }

  async hangup(): Promise<void> {
    if (this.ended) return;
    this.ending = true;
    await this.media;
    if (this.ended) return;
    this.ended = true;
    sessions.delete(this.sipCallId);
    for (const alias of this.aliases) sessions.delete(alias);
    this.aliases.clear();

    await this.flushRecording();

    try {
      if (this.dialog) await this.client.bye(this.dialog);
    } catch {
      return;
    } finally {
      this.rtp.close();
      this.client.close();
    }
  }

  /**
   * Continuously listen for caller speech, transcribe it, and feed each
   * utterance to the supplied callback. Runs until the call ends.
   * The callback is expected to POST the transcript to the voice-gate
   * utterance endpoint (or equivalent), which feeds it into the agent
   * session and speaks the response back via speak().
   */
  async startAutoListen(
    onUtterance: (transcript: string) => Promise<void>,
    options: ListenOptions = {}
  ) {
    while (!this.ending && !this.ended) {
      const wav = await this.listen(options);
      const text = await this.transcribeHeard(wav);
      if (text && text.trim().length > 0) {
        try {
          await onUtterance(text.trim());
        } catch {
          // Swallow callback errors so the listen loop keeps running.
        }
      }
    }
  }

  private async withMedia<T>(fn: () => Promise<T>): Promise<T> {
    const run = this.media.then(fn, fn);
    this.media = run.then(
      () => undefined,
      () => undefined,
    );
    return await run;
  }

  private sliceInbound(from: number, to: number): Int16Array {
    const start = Math.max(from, this.inboundOffset);
    const end = Math.min(to, this.inboundTotal);
    if (end <= start) return new Int16Array(0);

    const out = new Int16Array(end - start);
    let position = this.inboundOffset;
    for (const frame of this.frames) {
      const frameStart = position;
      const frameEnd = position + frame.length;
      position = frameEnd;
      if (frameEnd <= start || frameStart >= end) continue;
      const fromIn = Math.max(start, frameStart) - frameStart;
      const toIn = Math.min(end, frameEnd) - frameStart;
      out.set(
        frame.subarray(fromIn, toIn),
        Math.max(start, frameStart) - start,
      );
    }
    return out;
  }

  private retain(pcm: Int16Array): void {
    if (pcm.length === 0) return;

    this.frames.push(pcm);
    this.frameSamples += pcm.length;
    this.inboundTotal += pcm.length;

    while (this.frameSamples > RECORDING_SAMPLES && this.frames.length > 1) {
      const dropped = this.frames.shift();
      this.inboundOffset += dropped?.length ?? 0;
      this.frameSamples -= dropped?.length ?? 0;
    }

    this.collector?.(pcm);
    this.record(pcm);
  }

  private record(pcm: Int16Array): void {
    if (pcm.length === 0) return;

    this.recordFrames.push(pcm);
    this.recordFrameSamples += pcm.length;

    while (
      this.recordFrameSamples > MAX_RECORDING_SAMPLES &&
      this.recordFrames.length > 1
    ) {
      const dropped = this.recordFrames.shift();
      this.recordFrameSamples -= dropped?.length ?? 0;
    }
  }

  private async flushRecording(): Promise<void> {
    if (process.env.VOICE_RECORD_CALLS?.trim() === "0") return;
    if (!this.recordTarget || this.recordFrameSamples === 0) return;

    try {
      const target = recordingPath(this.recordTarget);
      await mkdir(voiceRecordingsDir(), { recursive: true });
      await writeFile(target, this.recordedWav());
      this.recordFile = target;
    } catch (error) {
      console.error(
        `[telephony] could not write the call recording: ${
          error instanceof Error ? error.message : String(error)
        }`,
      );
    }
  }
}

export function getSession(id: string): CallSession | undefined {
  return sessions.get(id);
}

const SESSION_WAIT_MS = 20_000;
const SESSION_POLL_MS = 200;

export async function resolveSession(
  id: string,
  timeoutMs: number = SESSION_WAIT_MS,
): Promise<CallSession | undefined> {
  const deadline = Date.now() + timeoutMs;
  for (;;) {
    const exact = sessions.get(id);
    if (exact && !exact.hasEnded) return exact;
    if (exact) return exact;
    if (Date.now() >= deadline) return undefined;
    await new Promise((resolve) => setTimeout(resolve, SESSION_POLL_MS));
  }
}

export function allSessions(): CallSession[] {
  return [...sessions.values()];
}

function flatten(chunks: Int16Array[], total: number): Int16Array {
  const out = new Int16Array(total);
  let at = 0;

  for (const chunk of chunks) {
    out.set(chunk, at);
    at += chunk.length;
  }

  return out;
}

function describe(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

function isWav(buf: Buffer): boolean {
  return (
    buf.length >= 12 &&
    buf.toString("ascii", 0, 4) === "RIFF" &&
    buf.toString("ascii", 8, 12) === "WAVE"
  );
}

function ffmpegExecutable(): string {
  const configured = process.env.FFMPEG_PATH?.trim();
  if (configured) return configured;
  if (existsSync("F:/Faster-Whisper-XXL/ffmpeg.exe")) {
    return "F:/Faster-Whisper-XXL/ffmpeg.exe";
  }
  return "ffmpeg";
}

async function convertMp3ToWav(inputPath: string): Promise<Buffer | null> {
  try {
    const outputPath = `${inputPath}.converted.wav`;
    const ffmpegPath = ffmpegExecutable();
    const proc = spawn(
      ffmpegPath,
      [
        "-i",
        inputPath,
        "-acodec",
        "pcm_s16le",
        "-ar",
        "8000",
        "-ac",
        "1",
        "-y",
        outputPath,
      ],
      { stdio: ["pipe", "pipe", "pipe"] },
    );

    const [code, stderr] = await new Promise<[number | null, string]>(
      (resolve) => {
        let err = "";
        let settled = false;
        proc.stderr?.on("data", (d) => (err += d.toString()));
        proc.on("error", (error) => {
          if (settled) return;
          settled = true;
          resolve([
            null,
            `ffmpeg could not be started at ${ffmpegPath}: ${describe(error)}`,
          ]);
        });
        proc.on("close", (closeCode) => {
          if (settled) return;
          settled = true;
          resolve([closeCode, err]);
        });
      },
    );

    if (code !== 0) {
      console.error("ffmpeg conversion failed:", stderr.slice(0, 300));
      return null;
    }

    return await readFile(outputPath);
  } catch (e) {
    console.error("ffmpeg conversion error:", e);
    return null;
  }
}
