import { getSessionCookie } from "better-auth/cookies";
import { type NextRequest, NextResponse } from "next/server";
import {
	ONBOARDING_COOKIE,
	ONBOARDING_PATH,
	type OnboardingGate,
	readOnboardingGate,
	settleOnboarding,
} from "@/lib/onboarding";

const GATE_TTL_MS = 10_000;
const gateCache = new Map<string, { value: OnboardingGate; at: number }>();
let lastFetch: typeof globalThis.fetch = globalThis.fetch;

async function getCachedGate(request: NextRequest): Promise<OnboardingGate> {
	if (lastFetch !== globalThis.fetch) {
		gateCache.clear();
		lastFetch = globalThis.fetch;
	}
	const session = getSessionCookie(request);
	const key = session ?? "__no_cookie__";
	const hit = gateCache.get(key);
	if (hit && Date.now() - hit.at < GATE_TTL_MS) return hit.value;
	const value = await readOnboardingGate(request);
	if (value === "unknown") {
		gateCache.delete(key);
		return value;
	}
	gateCache.set(key, { value, at: Date.now() });
	if (gateCache.size > 500) {
		const oldest = gateCache.keys().next().value as string | undefined;
		if (oldest) gateCache.delete(oldest);
	}
	return value;
}

const SIGN_IN_PATH = "/sign-in";
const ONBOARDING_PATH = "/onboarding";
const UNGATED = [SIGN_IN_PATH, "/grant-access", "/eve", "/demo"];

export async function proxy(request: NextRequest) {
	const { pathname } = request.nextUrl;

	if (pathname.startsWith("/inbound/")) return NextResponse.next();

	if (isUngated(pathname) && !isOnboardingSignin(pathname, request)) {
		return NextResponse.next();
	}

	if (getSessionCookie(request) === null) {
		return pathname === SIGN_IN_PATH
			? NextResponse.next()
			: NextResponse.redirect(new URL(SIGN_IN_PATH, request.nextUrl));
	}

	if (request.cookies.has(ONBOARDING_COOKIE)) return beyondOnboarding(request);

	const gate = await getCachedGate(request);

	if (gate === "unknown") return NextResponse.next();

	if (gate === "required") {
		return pathname === ONBOARDING_PATH
			? NextResponse.next()
			: NextResponse.redirect(new URL(ONBOARDING_PATH, request.nextUrl));
	}

	const response = beyondOnboarding(request);
	settleOnboarding(request, response);

	return response;
}

function isUngated(pathname: string): boolean {
	return UNGATED.some(
		(prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`),
	);
}

function isOnboardingSignin(pathname: string, request: NextRequest): boolean {
	if (pathname === SIGN_IN_PATH) {
		const cookie = request.cookies.get(ONBOARDING_COOKIE);
		return cookie ? cookie.value === "1" : false;
	}
	return false;
}

function beyondOnboarding(request: NextRequest): NextResponse {
	return request.nextUrl.pathname === ONBOARDING_PATH
		? NextResponse.redirect(new URL("/", request.nextUrl))
		: NextResponse.next();
}

export const config = {
	matcher: [
		"/((?!api|_next|.*\\.(?:ico|png|svg|jpg|jpeg|gif|webp|webmanifest|wav|mp3|mp4|webm|ogg|flac)$).*)",
	],
};
