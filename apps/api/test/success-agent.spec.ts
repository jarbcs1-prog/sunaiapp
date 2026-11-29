import { describe, expect, test } from "bun:test";
import { SuccessReplySchema } from "../src/inbound/success-agent.service";

describe("SuccessReplySchema", () => {
	test("parses a full reply", () => {
		const parsed = SuccessReplySchema.parse({
			answer: "You can reconnect Gmail in Settings > Connections.",
			citations: ["Onboarding Checklist"],
			ticket_priority: 3,
			actions: ["create_ticket"],
		});
		expect(parsed.ticket_priority).toBe(3);
	});

	test("defaults actions to empty and priority to 5", () => {
		const parsed = SuccessReplySchema.parse({
			answer: "Here is how Gmail sync works.",
			citations: [],
		});
		expect(parsed.actions).toEqual([]);
		expect(parsed.ticket_priority).toBe(5);
	});

	test("rejects non-integer or out-of-range priority", () => {
		expect(() =>
			SuccessReplySchema.parse({
				answer: "x",
				citations: [],
				ticket_priority: 42,
			}),
		).toThrow();
		expect(() =>
			SuccessReplySchema.parse({
				answer: "x",
				citations: [],
				ticket_priority: "high",
			}),
		).toThrow();
	});

	test("rejects unknown action values", () => {
		expect(() =>
			SuccessReplySchema.parse({
				answer: "x",
				citations: [],
				actions: ["send_email"],
			}),
		).toThrow();
	});
});
