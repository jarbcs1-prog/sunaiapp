import { db } from "@sunai/db";

const id = process.argv[2];
if (!id) {
	console.log("usage: bun run show-event.ts <eventId>");
	process.exit(1);
}
const event = await db.inboundEvent.findUnique({ where: { id } });
if (!event) {
	console.log("event not found");
	process.exit(0);
}
console.log(
	JSON.stringify(
		{
			status: event.status,
			route: (event.payload as Record<string, unknown>)?.route
				? (event.payload as Record<string, unknown>).route
				: null,
			agent: (event.payload as Record<string, unknown>)?.agent ?? null,
		},
		null,
		1,
	),
);
process.exit(0);
