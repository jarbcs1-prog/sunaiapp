import "server-only";
import { createTRPCClient, httpBatchLink } from "@trpc/client";
import {
	createTRPCOptionsProxy,
	type TRPCOptionsProxy,
} from "@trpc/tanstack-react-query";
import type { AppRouter } from "api/app-router";
import { cookies } from "next/headers";
import { cache } from "react";
import { API_URL } from "@/lib/env";
import { makeQueryClient } from "./query-client";

// Server-side prefetches must not hairpin through the instance's own public
// IP (AWS drops that traffic); prefer the internal compose address.
const SERVER_API_URL =
	process.env.API_URL && process.env.API_URL.length > 0
		? process.env.API_URL
		: API_URL;

export const getServerQueryClient = cache(makeQueryClient);

export function getServerTrpc(): TRPCOptionsProxy<AppRouter> {
	const client = createTRPCClient<AppRouter>({
		links: [
			httpBatchLink({
				url: `${SERVER_API_URL}/api/trpc`,
				headers: async () => {
					const cookie = (await cookies()).toString();
					return cookie ? { cookie } : {};
				},
			}),
		],
	});

	return createTRPCOptionsProxy<AppRouter>({
		client,
		queryClient: getServerQueryClient,
	});
}
