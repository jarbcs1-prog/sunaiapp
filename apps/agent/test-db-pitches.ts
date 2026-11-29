import { db } from "@sunai/db";
import {
	activeDbPitchForCallType,
	dbPitchSegments,
	listDbPitches,
} from "./agent/lib/db-pitches";

const list = await listDbPitches();
console.log("DB pitches:", JSON.stringify(list, null, 1));

const active = list.find((pitch) => pitch.name.includes("(active)"));
if (!active) {
	console.log("no active pitch found");
	process.exit(0);
}

const segments = await dbPitchSegments(active.id);
console.log(
	"active pitch segments:",
	JSON.stringify(
		{
			id: segments?.id,
			name: segments?.name,
			schema: segments?.schema,
			count: segments?.segmentCount,
			firstSegment: segments?.segments[0]?.text.slice(0, 160),
		},
		null,
		1,
	),
);

const forBooking = await activeDbPitchForCallType("appointment_booking");
console.log(
	"active pitch for callType=appointment_booking:",
	forBooking ? `${forBooking.id} (${forBooking.name})` : "none",
);
process.exit(0);
