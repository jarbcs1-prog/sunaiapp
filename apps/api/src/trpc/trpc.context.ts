import { Injectable } from "@nestjs/common";
import { auth } from "@sunai/auth";
import { fromNodeHeaders } from "better-auth/node";
import type { ContextOptions, TRPCContext } from "nestjs-trpc";
import type { BaseTrpcContext } from "./context.types";

const SESSION_CACHE_TTL_MS = 5_000;

interface SessionCacheEntry {
	expiresAt: number;
	value: Awaited<ReturnType<typeof auth.api.getSession>>;
}

const sessionCache = new Map<string, SessionCacheEntry>();

@Injectable()
export class TrpcContext implements TRPCContext {
	async create(opts: ContextOptions): Promise<BaseTrpcContext> {
		const req = "req" in opts ? opts.req : undefined;
		const session = req ? await this.getSession(req) : null;
		return { req, session };
	}

	async getSession(
		req: NonNullable<ContextOptions["req"]>,
	): Promise<BaseTrpcContext["session"]> {
		const token = this.extractToken(req);
		if (!token) return null;

		const cached = sessionCache.get(token);
		if (cached && cached.expiresAt > Date.now()) {
			return cached.value;
		}

		const value = await auth.api
			.getSession({ headers: fromNodeHeaders(req.headers) })
			.catch((error: unknown) => {
				console.warn("[trpc.context] session lookup failed", error);
				return null;
			});

		sessionCache.set(token, {
			value,
			expiresAt: Date.now() + SESSION_CACHE_TTL_MS,
		});
		return value;
	}

	private extractToken(req: NonNullable<ContextOptions["req"]>): string | null {
		const cookie = req.headers["cookie"];
		if (!cookie) return null;
		// better-auth prefixes the session cookie with __Secure- in production
		// (HTTPS), so match both names.
		const match = cookie.match(
			/(?:^|;\s*)(?:__Secure-)?better-auth\.session_token=([^;]+)/,
		);
		return match ? match[1] : null;
	}
}
