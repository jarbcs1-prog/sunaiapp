import {
  CallEventType,
  CallOutcome,
  CallStatus,
  db,
  OsintStatus,
  VerificationResult,
} from "@sunai/db";
import { z } from "zod";
import { writeTimelineNote } from "../lib/crm";
import { defineTool } from "../lib/tool-factory";
import { findLiveCall } from "../lib/live-call";
import { isTerminalStatus } from "../lib/voice";

const OUTCOME_PORT: Record<string, CallOutcome> = {
  ...(Object.fromEntries(
    Object.values(CallOutcome).map((value) => [value, value]),
  ) as Record<string, CallOutcome>),
  appointment_scheduled: CallOutcome.MEETING_BOOKED,
  callback_requested: CallOutcome.FOLLOW_UP,
  not_interested: CallOutcome.NOT_INTERESTED,
  qualified: CallOutcome.INTERESTED,
  qualified_with_concerns: CallOutcome.FOLLOW_UP,
  not_viable: CallOutcome.DO_NOT_CALL,
  no_answer: CallOutcome.NO_ANSWER,
};

export default defineTool({
  description:
    "Records what happened on a call: the outcome, optional qualification scores between 0 and 1 and a short summary. Wrong numbers and do-not-call results also pause OSINT work for that contact.",
  inputSchema: z.object({
    callId: z.string().min(1).describe("The CRM id of the call."),
    outcome: z
      .string()
      .min(1)
      .describe(
        "The call outcome. Valid values: CONNECTED, VOICEMAIL, NO_ANSWER, WRONG_NUMBER, DO_NOT_CALL, INTERESTED, FOLLOW_UP, NOT_INTERESTED, MEETING_BOOKED. Legacy slugs such as appointment_scheduled are also mapped.",
      ),
    control: z
      .number()
      .min(0)
      .max(1)
      .optional()
      .describe("CLID control score, 0-1."),
    liquidity: z
      .number()
      .min(0)
      .max(1)
      .optional()
      .describe("CLID liquidity score, 0-1."),
    interest: z
      .number()
      .min(0)
      .max(1)
      .optional()
      .describe("CLID interest score, 0-1."),
    decisionMaker: z
      .number()
      .min(0)
      .max(1)
      .optional()
      .describe("CLID decision-maker score, 0-1."),
    motivation: z
      .number()
      .min(0)
      .max(1)
      .optional()
      .describe("Lead motivation signal, 0-1."),
    urgency: z
      .number()
      .min(0)
      .max(1)
      .optional()
      .describe("Lead urgency signal, 0-1."),
    experience: z
      .number()
      .min(0)
      .max(1)
      .optional()
      .describe("Lead prior experience signal, 0-1."),
    budget: z
      .number()
      .min(0)
      .max(1)
      .optional()
      .describe("Lead budget-fit signal, 0-1."),
    summary: z
      .string()
      .optional()
      .describe("A short honest note about what happened on the call."),
    challenge: z
      .object({
        kind: z
          .enum([
            "email-spelling",
            "phone-prefix",
            "detail-qa",
            "address-detail",
          ])
          .describe(
            "email-spelling: asked them to spell their own address. phone-prefix: read a deliberately shortened number back and let them correct it. detail-qa: asked something only they could answer. address-detail: a detail of the address the record gets wrong.",
          ),
        question: z
          .string()
          .describe("The question you actually asked, in the words you used."),
        answer: z.string().optional().describe("What came back."),
        usable: z
          .boolean()
          .optional()
          .describe(
            "Whether the answer resolved anything. A wrong party will often still answer something; it just settles nothing.",
          ),
      })
      .optional()
      .describe(
        "The challenge you put to them, if you put one. This is what makes the outcome auditable later.",
      ),
    verifyResult: z
      .enum(VerificationResult)
      .optional()
      .describe(
        [
          "What the attempt established about WHO this is — separate from the sales outcome above.",
          "MATCH - the challenge was met and the number is theirs.",
          "STALE - they existed at this number and no longer do. Ask whether they left a forwarding number, or who would know their new one.",
          "MISATTRIBUTED - the number was never theirs; it belongs to a stranger, and there is nothing to ask them about the contact.",
          "UNKNOWN - you reached and spoke, and learned nothing usable.",
          "PENDING - contact established, nothing settled, a call was consumed.",
          "NEVER_ATTEMPTED - nothing was established: voicemail, no answer, bad line, dropped call.",
        ].join(" "),
      ),
  }),
  async execute({
    callId,
    outcome,
    control,
    liquidity,
    interest,
    decisionMaker,
    motivation,
    urgency,
    experience,
    budget,
    summary,
    challenge,
    verifyResult,
  }) {
    const call = await db.call.findUnique({
      where: { id: callId },
      select: {
        id: true,
        contactId: true,
        status: true,
        startedAt: true,
        answeredAt: true,
        endedAt: true,
        transcript: true,
        sipCallId: true,
        recordingPath: true,
      },
    });
    if (!call) return { ok: false as const, reason: "No such call." };

    const mappedOutcome = OUTCOME_PORT[outcome];
    if (!mappedOutcome)
      return { ok: false as const, reason: `Unknown outcome "${outcome}".` };

    if (mappedOutcome === CallOutcome.NO_ANSWER) {
      const hasTranscript =
        typeof call.transcript === "string" &&
        call.transcript.trim().length > 0;
      if (hasTranscript || call.answeredAt !== null) {
        return {
          ok: false as const,
          reason:
            "NO_ANSWER is not allowed for an answered call with transcript evidence. Record the observed outcome instead.",
        };
      }
    }

    const clidScores = [
      control,
      liquidity,
      interest,
      decisionMaker,
      motivation,
      urgency,
      experience,
      budget,
    ].filter((value): value is number => typeof value === "number");
    const clidReadiness =
      clidScores.length > 0
        ? Math.round(
            (clidScores.reduce((sum, value) => sum + value, 0) /
              clidScores.length) *
              100,
          ) / 100
        : null;

    const wasTerminal = call.endedAt !== null || isTerminalStatus(call.status);
    const live = findLiveCall(call.id);
    if (!wasTerminal && live && live.live) {
      live.recordTo(call.id);
      await live.hangup();
    }
    const recording = live?.recordingFile() ?? call.recordingPath ?? undefined;
    const anchor = call.answeredAt ?? call.startedAt;
    const now = new Date();
    const durationSecs = anchor
      ? Math.max(0, Math.round((now.getTime() - anchor.getTime()) / 1000))
      : null;

    await db.call.update({
      where: { id: call.id },
      data: {
        status: CallStatus.COMPLETED,
        outcome: mappedOutcome,
        endedAt: call.endedAt ?? now,
        durationSecs: call.endedAt ? undefined : durationSecs,
        ...(control === undefined ? {} : { clidControlScore: control }),
        ...(liquidity === undefined ? {} : { clidLiquidityScore: liquidity }),
        ...(interest === undefined ? {} : { clidInterestScore: interest }),
        ...(decisionMaker === undefined
          ? {}
          : { clidDecisionMakerScore: decisionMaker }),
        ...(motivation === undefined
          ? {}
          : { clidMotivationScore: motivation }),
        ...(urgency === undefined ? {} : { clidUrgencyScore: urgency }),
        ...(experience === undefined
          ? {}
          : { clidExperienceScore: experience }),
        ...(budget === undefined ? {} : { clidBudgetScore: budget }),
        ...((summary ?? undefined) === undefined ? {} : { summary }),
        ...(recording ? { recordingPath: recording } : {}),
      },
    });

    await db.callEvent.create({
      data: {
        callId: call.id,
        type: CallEventType.AGENT_LEAVE,
        payload: { outcome: mappedOutcome },
      },
    });
    if (!wasTerminal) {
      await db.callEvent.create({
        data: { callId: call.id, type: CallEventType.HANGUP },
      });
    }

    if (call.contactId) {
      await writeTimelineNote(
        call.contactId,
        "Call outcome recorded",
        `Outcome recorded for the call: ${mappedOutcome}${clidReadiness !== null ? ` (CLID readiness ${clidReadiness})` : ""}.`,
        { callId: call.id, outcome: mappedOutcome, clidReadiness },
      );
    }

    // The challenge that settles who this is is recorded separately from the sales
    // outcome, which says how the conversation went rather than whether it was the
    // right person. Written after the call is closed so a failure here cannot lose
    // the outcome itself.
    let challengeRecorded = false;
    if (challenge || verifyResult) {
      if (!call.contactId) {
        return {
          recorded: true as const,
          outcome: mappedOutcome,
          clidReadiness,
          challengeRecorded: false as const,
          reason:
            "This call has no contact attached, so the challenge could not be recorded against anyone.",
        };
      }

      await db.contactChallenge.create({
        data: {
          contactId: call.contactId,
          callId: call.id,
          kind: challenge?.kind ?? "detail-qa",
          question: challenge?.question ?? "No challenge was put on this call.",
          answer: challenge?.answer ?? null,
          usable: challenge?.usable ?? false,
          verifyResult: verifyResult ?? null,
        },
      });
      challengeRecorded = true;
    }

    if (
      call.contactId &&
      (mappedOutcome === CallOutcome.WRONG_NUMBER ||
        mappedOutcome === CallOutcome.DO_NOT_CALL)
    ) {
      const existing = await db.osintTarget.findFirst({
        where: {
          contactId: call.contactId,
          status: { in: [OsintStatus.PENDING, OsintStatus.IN_PROGRESS] },
        },
        select: { id: true },
      });
      const reason = `Call outcome ${mappedOutcome}`;
      if (existing) {
        await db.osintTarget.update({
          where: { id: existing.id },
          data: { status: OsintStatus.SKIPPED, reason, error: null },
        });
      } else {
        await db.osintTarget.create({
          data: {
            contactId: call.contactId,
            status: OsintStatus.SKIPPED,
            priority: 0,
            reason,
          },
        });
      }
    }

    return {
      recorded: true as const,
      outcome: mappedOutcome,
      clidReadiness,
      ...(challenge || verifyResult ? { challengeRecorded } : {}),
    };
  },
});
