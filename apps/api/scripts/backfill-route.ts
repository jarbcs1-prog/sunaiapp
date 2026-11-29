import { db } from "@sunai/db";
const events = await db.inboundEvent.findMany({
  where: { route: null, NOT: { payload: { equals: undefined } } },
  select: { id: true, payload: true },
});
let updated = 0;
for (const event of events) {
  const route = (event.payload as Record<string, unknown> | null)?.route as
    | Record<string, unknown>
    | undefined;
  const value = typeof route?.route === "string" ? route.route : null;
  if (value) {
    await db.inboundEvent.update({ where: { id: event.id }, data: { route: value } });
    updated += 1;
  }
}
console.log(`backfilled ${updated} of ${events.length} events`);
process.exit(0);

