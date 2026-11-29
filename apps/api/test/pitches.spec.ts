import { describe, expect, test } from "bun:test";
import { parsePitchJson } from "../src/inbound/pitches.service";

const VALID = JSON.stringify({
	metadata: {
		industry: "saas",
		call_type: "appointment_booking",
		agent: "Alex",
		language: "ro",
	},
	script_structure: {
		phases: [
			{
				id: "phase-1",
				title: "Greeting",
				objective: "Open",
				dialogue: ["Alex: Bună!"],
			},
		],
	},
});

describe("parsePitchJson", () => {
	test("accepts a valid inbound pitch payload", () => {
		const parsed = parsePitchJson(VALID);
		expect(parsed.metadata?.industry).toBe("saas");
		expect(parsed.script_structure?.phases).toHaveLength(1);
	});

	test("rejects invalid JSON", () => {
		expect(() => parsePitchJson("{not json")).toThrow("not valid JSON");
	});

	test("rejects wrong shapes", () => {
		expect(() =>
			parsePitchJson(JSON.stringify({ hello: "world" })),
		).not.toThrow();
		expect(() =>
			parsePitchJson(JSON.stringify({ script_structure: { phases: "nope" } })),
		).toThrow();
	});

	test("accepts minimal object (open format)", () => {
		expect(() => parsePitchJson("{}")).not.toThrow();
	});
});
