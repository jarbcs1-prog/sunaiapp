import { APP_AUTH } from "./app-auth";
import { getSession } from "./telephony/session";

type SendFn = (input: string, options: { auth: typeof APP_AUTH; continuationToken: string }) => Promise<{ continuationToken?: string }>;

interface LoopState {
	token: string | null;
	processing: boolean;
	queue: { transcript: string; turnPromise: Promise<void> }[];
}

const loops = new Map<string, LoopState>();
const tokenToCallId = new Map<string, string>();
const turnCompleteResolvers = new Map<string, () => void>();

function getLoop(callId: string): LoopState {
	let loop = loops.get(callId);
	if (!loop) {
		loop = { token: null, queue: [], processing: false };
		loops.set(callId, loop);
	}
	return loop;
}

export function endLoop(callId: string) {
	const loop = loops.get(callId);
	if (loop?.token) tokenToCallId.delete(loop.token);
	const resolver = turnCompleteResolvers.get(callId);
	if (resolver) resolver();
	turnCompleteResolvers.delete(callId);
	loops.delete(callId);
}

export function callIdForToken(token: string): string | undefined {
	return tokenToCallId.get(token);
}

export function markTurnComplete(callId: string) {
	const resolver = turnCompleteResolvers.get(callId);
	if (resolver) resolver();
}

export async function feedUtterance(
	callId: string,
	transcript: string,
	send: SendFn,
) {
	const loop = getLoop(callId);
	const turnPromise = new Promise<void>((resolve) => {
		turnCompleteResolvers.set(callId, resolve);
	});
	loop.queue.push({ transcript, turnPromise });
	if (loop.processing) return;

	loop.processing = true;
	try {
		while (loop.queue.length > 0) {
			const { transcript: utterance, turnPromise: tp } = loop.queue.shift()!;
			try {
				const session = await send(utterance, {
					auth: APP_AUTH,
					continuationToken: loop.token ?? `voice:${callId}`,
				});
				if (session.continuationToken) {
					loop.token = session.continuationToken;
					tokenToCallId.set(session.continuationToken, callId);
				}
				await tp;
			} catch {
				const resolver = turnCompleteResolvers.get(callId);
				if (resolver) resolver();
			}
		}
	} finally {
		loop.processing = false;
	}
}

export async function speakToCall(callId: string, text: string) {
	const session = getSession(callId);
	if (!session) return;
	await session.speak(text);
}
