import loadPitchTool from "./agent/tools/load_pitch";

const result = await loadPitchTool.execute({
	callType: "appointment_booking",
	firstName: "Andrei",
});
const record = result as Record<string, unknown>;
console.log(
	JSON.stringify(
		{
			hasPitchesList: Array.isArray(record.pitches),
			pitchId: record.pitchId,
			name: record.name,
			schema: record.schema,
			segmentCount: record.segmentCount,
			firstSegment: (record.segments as Array<{ text: string }> | undefined)?.[0]
				?.text?.slice(0, 140),
			nameSubstituted: !(record.segments as Array<{ text: string }> | undefined)?.[0]?.text?.includes(
				"{firstName}",
			),
		},
		null,
		1,
	),
);
process.exit(0);
