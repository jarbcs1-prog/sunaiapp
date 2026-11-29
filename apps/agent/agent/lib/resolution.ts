import { db, Prisma, type PrismaClient } from "@sunai/db";
import { PRIORITY } from "@sunai/db/agent-tasks";

/**
 * How many times one fact may be challenged before the system stops proposing it.
 * Without this a STALE result re-enqueues "did they leave a forwarding number?",
 * the follow-up answers something unusable, and the pair repeats forever.
 */
export const MAX_CHALLENGE_ATTEMPTS = 3;

export type ResolutionTask = {
	id: string;
	created: boolean;
	skipped: string | null;
};

type Client = Pick<PrismaClient, "agentTask" | "contactChallenge">;

/**
 * Queue the action that would settle an unresolved claim.
 *
 * `scheduleTask` already collapses repeats: while an unfinished task of the same
 * kind and contact exists it refreshes `dueAt` instead of adding another, so the
 * queue cannot pile up behind one contact. This adds the missing half — the cap,
 * so a chain of attempts converges rather than cycling.
 *
 * Called inside the caller's transaction so the task can never outlive a rolled
 * back claim.
 */
export async function enqueueResolution(
	tx: Client,
	input: {
		contactId: string;
		companyId?: string | null;
		factId: string;
		resolveBy: string;
	},
): Promise<ResolutionTask> {
	const attempts = await tx.contactChallenge.count({
		where: { factId: input.factId },
	});

	if (attempts >= MAX_CHALLENGE_ATTEMPTS) {
		return {
			id: "",
			created: false,
			skipped: `Already challenged ${attempts} times on this claim and it has not settled. A person should look at it rather than another attempt.`,
		};
	}

	const now = new Date();

	const existing = await tx.agentTask.findFirst({
		where: {
			kind: "resolve",
			finishedAt: null,
			contactId: input.contactId,
		},
		select: { id: true },
	});

	if (existing) {
		await tx.agentTask.update({
			where: { id: existing.id },
			data: {
				dueAt: now,
				reason: input.resolveBy,
				priority: PRIORITY.resolve,
			},
		});
		return { id: existing.id, created: false, skipped: null };
	}

	const created = await tx.agentTask.create({
		data: {
			contactId: input.contactId,
			companyId: input.companyId ?? null,
			kind: "resolve",
			reason: input.resolveBy,
			dueAt: now,
			priority: PRIORITY.resolve,
			budget: 4,
		},
		select: { id: true },
	});

	return { id: created.id, created: true, skipped: null };
}

export { Prisma };
