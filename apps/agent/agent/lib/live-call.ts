import {
	dialerFor,
	hangupCall,
	providerFromMeta,
	providerStatus,
	selectDialer,
	type DialContext,
	type ProviderDialResult,
	type ProviderStatusResult,
	type VoiceDialer,
	type VoiceProvider,
} from "./dialer";
import { normalizeToE164 } from "./phone";
import {
	allSessions,
	getSession,
	resolveSession,
	type CallSession,
	type CallSessionStats,
	type ListenOptions,
	type SpeakResult,
} from "./telephony/session";

export type { DialContext, ProviderStatusResult, VoiceProvider };
export { hangupCall, providerFromMeta, providerStatus };

export interface LiveCall {
	readonly providerCallId: string;
	readonly crmCallId: string | undefined;
	readonly dialledNumber: string | undefined;
	readonly live: boolean;
	readonly stats: CallSessionStats;
	speak(text: string): Promise<SpeakResult>;
	listen(options?: ListenOptions): Promise<Buffer>;
	transcribeHeard(wav: Buffer): Promise<string | null>;
	hangup(): Promise<void>;
	recordingFile(): string | undefined;
	recordTo(crmCallId: string): void;
	setContactFirstName(firstName: string): void;
}

export interface CallBackend {
	select(preferred?: VoiceProvider | null): VoiceDialer | null;
	dialerFor(name: VoiceProvider): VoiceDialer;
	all(): CallSession[];
	get(id: string): CallSession | undefined;
	wait(id: string, timeoutMs?: number): Promise<CallSession | undefined>;
}

const localBackend: CallBackend = {
	select: (preferred) => selectDialer(preferred),
	dialerFor: (name) => dialerFor(name),
	all: () => allSessions(),
	get: (id) => getSession(id),
	wait: (id, timeoutMs) =>
		timeoutMs === undefined ? resolveSession(id) : resolveSession(id, timeoutMs),
};

let backend: CallBackend = localBackend;

export function useCallBackend(next: CallBackend | null): void {
	backend = next ?? localBackend;
}

export function selectCallDialer(
	preferred?: VoiceProvider | null,
): VoiceDialer | null {
	return backend.select(preferred);
}

function present(session: CallSession): LiveCall {
	return {
		providerCallId: session.sipCallId,
		crmCallId: session.crmCallId,
		dialledNumber: session.dialledNumber,
		get live() {
			return !session.hasEnded;
		},
		get stats() {
			return session.stats;
		},
		speak: (text) => session.speak(text),
		listen: (options) => session.listen(options),
		transcribeHeard: (wav) => session.transcribeHeard(wav),
		hangup: () => session.hangup(),
		recordingFile: () => session.recordingFile(),
		recordTo: (crmCallId) => session.setRecordingTarget(crmCallId),
		setContactFirstName: (firstName) => session.setContactFirstName(firstName),
	};
}

export function liveCalls(): LiveCall[] {
	return backend.all().map(present);
}

export function findLiveCall(
	crmCallId: string,
	sipCallId?: string | null,
): LiveCall | undefined {
	const session =
		backend.get(crmCallId) ?? (sipCallId ? backend.get(sipCallId) : undefined);
	return session ? present(session) : undefined;
}

export async function waitForLiveCall(
	crmCallId: string,
	timeoutMs?: number,
): Promise<LiveCall | undefined> {
	const session = await backend.wait(crmCallId, timeoutMs);
	return session ? present(session) : undefined;
}

export async function dialCall(input: {
	provider: VoiceProvider;
	number: string;
	crmCallId: string;
	assistant?: unknown;
	contactFirstName?: string;
}): Promise<ProviderDialResult> {
	return backend
		.dialerFor(input.provider)
		.placeCall(input.number, {
			assistant: input.assistant,
			crmCallId: input.crmCallId,
			contactFirstName: input.contactFirstName,
		});
}

export function sameNumber(call: LiveCall, number: string): boolean {
	return normalizeToE164(call.dialledNumber ?? "") === number;
}
