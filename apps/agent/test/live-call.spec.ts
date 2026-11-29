import { afterEach, describe, expect, it } from "bun:test";
import type { ProviderDialResult, VoiceDialer } from "../agent/lib/dialer";
import {
	dialCall,
	findLiveCall,
	liveCalls,
	sameNumber,
	useCallBackend,
	waitForLiveCall,
	type CallBackend,
} from "../agent/lib/live-call";
import type { CallSession } from "../agent/lib/telephony/session";

interface Placed {
	toE164: string;
	crmCallId?: string;
	contactFirstName?: string;
	assistant?: unknown;
}

function fakeSession(parts: {
	sipCallId: string;
	dialledNumber?: string;
	crmCallId?: string;
	hasEnded?: boolean;
}) {
	return {
		sipCallId: parts.sipCallId,
		dialledNumber: parts.dialledNumber,
		crmCallId: parts.crmCallId,
		hasEnded: parts.hasEnded ?? false,
		stats: { rxPackets: 3, txPackets: 4, rxSource: "1.2.3.4", peak: 1200 },
		spoken: [] as string[],
		recorded: [] as string[],
		greeted: [] as string[],
		hangups: 0,
		speak: async (text: string) => {
			(fakeSession as never as { spoken: string[] }).spoken.push(text);
			return { ok: true };
		},
		transcribeHeard: async () => "yes",
		hangup: async () => {
			(fakeSession as never as { hangups: number }).hangups += 1;
		},
		recordingFile: () => "recording.wav",
		setRecordingTarget: (id: string) => {
			(fakeSession as never as { recorded: string[] }).recorded.push(id);
		},
		setContactFirstName: (name: string) => {
			(fakeSession as never as { greeted: string[] }).greeted.push(name);
		},
	} as unknown as CallSession;
}

function backendWith(
	sessions: Map<string, CallSession>,
	overrides: Partial<CallBackend> = {},
): CallBackend {
	return {
		select: () => null,
		dialerFor: () => {
			throw new Error("no dialer");
		},
		all: () => [...sessions.values()],
		get: (id) => sessions.get(id),
		wait: async (id) => sessions.get(id),
		...overrides,
	};
}

afterEach(() => {
	useCallBackend(null);
});

describe("dialCall", () => {
	it("routes a local provider through the adapter carrying the CRM call id and the contact first name", async () => {
		const placed: Placed[] = [];
		const dialer: VoiceDialer = {
			name: "nonoh",
			isConfigured: () => true,
			placeCall: async (toE164, opts) => {
				placed.push({
					toE164,
					crmCallId: opts?.crmCallId,
					contactFirstName: opts?.contactFirstName,
				});
				return { ok: true, providerCallId: "sip-1", live: true };
			},
			hangup: async () => ({ ok: true }),
		};
		useCallBackend(backendWith(new Map(), { dialerFor: () => dialer }));

		const result = await dialCall({
			provider: "nonoh",
			number: "+15551234567",
			crmCallId: "call-1",
			contactFirstName: "Ada",
		});

		expect(placed).toEqual([
			{
				toE164: "+15551234567",
				crmCallId: "call-1",
				contactFirstName: "Ada",
			},
		]);
		expect(result.providerCallId).toBe("sip-1");
		expect(result.live).toBe(true);
	});

	it("leaves a hosted provider queued rather than live", async () => {
		const dialer: VoiceDialer = {
			name: "twilio",
			isConfigured: () => true,
			placeCall: async (): Promise<ProviderDialResult> => ({
				ok: true,
				providerCallId: "CA1",
			}),
			hangup: async () => ({ ok: true }),
		};
		useCallBackend(backendWith(new Map(), { dialerFor: () => dialer }));

		const result = await dialCall({
			provider: "twilio",
			number: "+15551234567",
			crmCallId: "call-2",
		});

		expect(result.live).toBeUndefined();
	});
});

describe("findLiveCall", () => {
	it("resolves the live call from the CRM call id", () => {
		const session = fakeSession({ sipCallId: "sip-9", crmCallId: "call-9" });
		useCallBackend(backendWith(new Map([["call-9", session]])));

		const found = findLiveCall("call-9");

		expect(found?.providerCallId).toBe("sip-9");
		expect(found?.crmCallId).toBe("call-9");
		expect(found?.live).toBe(true);
	});

	it("falls back to the provider call id when the CRM id is not registered", () => {
		const session = fakeSession({ sipCallId: "sip-9" });
		useCallBackend(backendWith(new Map([["sip-9", session]])));

		expect(findLiveCall("call-9", "sip-9")?.providerCallId).toBe("sip-9");
	});

	it("returns nothing when neither identifier is registered", () => {
		useCallBackend(backendWith(new Map()));

		expect(findLiveCall("call-9", "sip-9")).toBeUndefined();
	});

	it("reports an ended session as not live", () => {
		const session = fakeSession({
			sipCallId: "sip-9",
			hasEnded: true,
		});
		useCallBackend(backendWith(new Map([["call-9", session]])));

		expect(findLiveCall("call-9")?.live).toBe(false);
	});
});

describe("waitForLiveCall", () => {
	it("delegates to the backend wait and presents the result", async () => {
		const session = fakeSession({ sipCallId: "sip-4" });
		const seen: (string | undefined)[] = [];
		useCallBackend(
			backendWith(new Map(), {
				wait: async (id, timeoutMs) => {
					seen.push(timeoutMs);
					return id === "call-4" ? session : undefined;
				},
			}),
		);

		const found = await waitForLiveCall("call-4", 1500);

		expect(found?.providerCallId).toBe("sip-4");
		expect(seen).toEqual([1500]);
	});
});

describe("liveCalls", () => {
	it("presents every registered session", () => {
		useCallBackend(
			backendWith(
				new Map([
					["call-a", fakeSession({ sipCallId: "sip-a" })],
					["call-b", fakeSession({ sipCallId: "sip-b" })],
				]),
			),
		);

		expect(liveCalls().map((call) => call.providerCallId).sort()).toEqual([
			"sip-a",
			"sip-b",
		]);
	});
});

describe("sameNumber", () => {
	it("compares dialled numbers by their E.164 form", () => {
		const session = fakeSession({
			sipCallId: "sip-1",
			dialledNumber: "+1 555 123 4567",
		});
		useCallBackend(backendWith(new Map([["call-1", session]])));
		const call = liveCalls()[0];

		expect(sameNumber(call, "+15551234567")).toBe(true);
		expect(sameNumber(call, "+15559999999")).toBe(false);
	});

	it("does not match when the session dialled nothing", () => {
		const session = fakeSession({ sipCallId: "sip-1" });
		useCallBackend(backendWith(new Map([["call-1", session]])));
		const call = liveCalls()[0];

		expect(sameNumber(call, "+15551234567")).toBe(false);
	});
});
