import { z } from "zod";

export const approvalIdInput = z.object({
	id: z.string().min(1).max(64),
});

export const approvalsQueryInput = z.object({
	status: z
		.enum(["pending", "executed", "rejected", "failed", "approved"])
		.default("pending"),
	limit: z.number().int().min(1).max(100).default(25),
});

export const reviewQueueQueryInput = z.object({
	limit: z.number().int().min(1).max(100).default(25),
});

export const metricsQueryInput = z.object({
	windowDays: z.number().int().min(1).max(365).default(30),
});

export const pitchImportInput = z.object({
	name: z.string().min(1).max(200),
	rawJson: z.string().min(1).max(2_000_000),
});

export const pitchIdActiveInput = z.object({
	id: z.string().min(1).max(64),
	active: z.boolean(),
});

export const pitchDeleteInput = z.object({
	id: z.string().min(1).max(64),
});

export const distributionDraftInput = z.object({
	docId: z.string().min(1).max(64),
	channels: z
		.array(z.enum(["linkedin", "email", "newsletter"]))
		.min(1)
		.max(3)
		.default(["linkedin", "email", "newsletter"]),
});
