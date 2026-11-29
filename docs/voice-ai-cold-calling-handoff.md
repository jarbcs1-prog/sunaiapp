# Voice Calling Integration Handoff

**Status date:** 2026-09-30  
**Status:** Nine live calls placed against one consented test contact. The call
path is proven end to end — SIP answer, speech in and out, transcription,
recording, staged pitch control. **Not approved for unattended calling**, for a
reason that no longer has anything to do with the pitch or the transport: an
eve session is a turn, and a live call is a loop. See
[the agent stops listening](#the-agent-stops-listening) below.

This is the resume point for the research-first live-call work. Start here before changing voice code or skills.

## Current state

The CRM now has a product-neutral research-first procedure and a separate transport/CRM procedure:

- `apps/agent/agent/skills/voice-ai-cold-calling-research-first/SKILL.md` — model-loadable conversation procedure.
- `apps/agent/agent/skills/voice-ai-cold-calling-research-first/references/` — the three active technique references.
- `apps/agent/agent/skills/voice-calling.md` — provider, tool, and CRM mechanics.
- `apps/agent/data/pitches/research-first-cold-call-v1.json` — pinned policy pitch used by sales call tasks.
- `docs/voice-ai-cold-calling-skill/SKILL.md` — source/docs copy of the active procedure.
- `docs/voice-ai-cold-calling-skill/evals/evals.json` — no-live-call evaluation prompts.

The runtime and source `SKILL.md` copies are synchronized. The old brand-specific prompts and references under `docs/voice-ai-cold-calling-skill/` remain historical research artifacts; do not paste them into the agent or add them to the active skill.

## What is integrated

1. `apps/agent/agent/lib/dispatch.ts` makes `call` and `voice-batch` tasks load `voice-ai-cold-calling-research-first` with `load_skill`.
2. Those tasks pin `load_pitch` to `research-first-cold-call-v1` and pass verified `company_name` and `call_purpose` values.
3. `apps/agent/agent/tools/schedule_calls.ts` uses the same pinned skill/tool workflow for scheduled work.
4. `apps/agent/agent/tools/make_call.ts` returns a truthful identity and half-duplex `pitchHint` for answered Nonoh calls.
5. The procedure uses `load_pitch` for approved offer, pricing, verification, consent, and refusal wording; it does not invent claims.
6. Local calls use `speak_on_call` followed by one `listen_on_call` window. Hosted calls use provider status and never local speech tools.
7. Refusal, DNC, wrong-number, busy/deferral, AI-concern, consent, null transcript, and ambiguous STT paths are covered.

## Verification already completed

Run these before making further changes:

```powershell
bun run --filter=agent check-types
bun test apps/agent/test/voice-skill.spec.ts apps/agent/test/dialer.spec.ts apps/agent/test/lanes.integration.spec.ts apps/agent/test/tasks.integration.spec.ts
```

Latest result: **347 passed, 1 skipped, 2 failed** across 39 files. The two
failures are in `test/find-swedish-contacts.spec.ts` and are data-dependent —
they compare the spec's fixtures against the real 47,834-contact database and
were failing before any of this work. Run the whole suite rather than only the
voice specs, because the pitch and handler corpora are asserted there.

Static tests are not what proved the call path. Nine live calls against one
consented contact did that, and the ninth was fully two-way: the pitch loaded,
every turn used the stage it was supposed to, speech went out and came back,
transcripts were correct, the call was recorded, and the agent used the caller's
name from the pitch rather than inventing one. What that call also showed is
[above](#the-agent-stops-listening).

The targeted Biome check for the new skill, pitch, test, and eval files exits successfully. `git diff --check` has only existing line-ending warnings.

The documentation check completed after the handoff and cross-link edits:

```powershell
bash -lc "bash <(tr -d '\r' < /mnt/f/.agents/skills/docs-check/scripts/check-docs.sh)"
```

It reported repository-wide review suggestions because the worktree already contains many unrelated changes and generated Eve snapshots; no voice documentation gap was found in the synchronized handoff, `docs/agent.md`, `docs/VOIP_SETUP.md`, or the skill README.

## Known limitations and blockers

### The agent stops listening

A live call is a loop. An eve session is a turn. The model runs its tool calls,
emits a final message, and the turn completes — and nothing re-prompts it when
the caller speaks again. So the agent keeps talking only as long as it has
something queued to say.

On the ninth call the model asked its discovery question at 91.2 s and the turn
ended. The call stayed `IN_PROGRESS` and the SIP session stayed up for another
404 seconds while the caller spoke to nobody. The call ended only because a human
hung up.

The transcript of that turn is in the session log, so the mechanism is not a
guess: the last event is `session.waiting`, and no `listen_on_call` was ever
issued after it. eve hands back a continuation token with that event, and posting
it resumes the session — which is how the call was eventually closed. Nothing
fires it on a real utterance, because nothing is watching for one.

This is not a prompt or pitch defect and no amount of instruction fixes it. Until
there is a path from "the caller is speaking" to "the model gets another turn",
every call runs to whatever the model happened to have queued, and the safety
gates below describe controls around conversations that will not happen.

### Two smaller faults from the same call

- **An outcome was invented.** Told to end the call, the model recorded
  `NO_ANSWER` on a call that was answered and in which the caller spoke several
  times. The transcript was in the session. A non-null transcript should
  structurally forbid `NO_ANSWER` rather than relying on the model to notice.
- **That call has no recording.** Recording is normally written on every
  termination path, but the `record_call_outcome` route closed the row before
  the recording target was set on that flow, so the WAV was never flushed.

### Build is not clean

`bun run --filter=agent build` exits `0` through the repository wrapper, but the wrapper logs an `EBADDEVENGINES` error because the script invokes npm while the repository requires Bun `1.4.2`, then skips the known Eve markdown-bundling failure. Do not report a clean Eve build until it is run with the required Bun toolchain and the underlying failure is resolved.

### `load_pitch.ts` formatting

`bunx biome check apps/agent/agent/tools/load_pitch.ts` reports the existing CRLF/mixed-line-ending formatting problem. Do not broadly reformat that user-dirty file without an explicit formatting task; the logic change is covered by the passing tests.

## Safety review — not approved for unattended calls

A read-only safety review found that the current skill is safer than the original, but several guarantees still live only in prompts or model-controlled tool inputs. Treat the system as **not approved for unattended live calling** until the following are addressed and covered by fake-provider/consented Eve evaluations:

1. **DNC and scheduling suppression:** make contact/phone suppression durable and enforce it across `make_call`, `schedule_calls`, alternate phone paths, and follow-up creation. Do not conflate `not_viable` with `DO_NOT_CALL`.
2. **Pitch and policy binding:** separate active, test, and quarantined pitches; bind the approved pitch to the server-side call/policy record; do not accept arbitrary model-supplied assistants or untrusted refusal/consent data.
3. **Consent and terminal state:** derive document consent from an earlier explicit affirmative, persist refusal/clarification/terminal state, resolve branch precedence deterministically, and bound spoken turns.
4. **Provider and outcome evidence:** make hangup confirmation failure-safe, keep queued/failed calls from becoming completed outcomes, require observed evidence, and make outcome writes idempotent.
5. **Identity and scheduling controls:** constrain phone overrides, apply OSINT checks to the actual dialed number, add quiet-hours/frequency/active-call suppression, and validate transfer destinations.
6. **Content quarantine:** `apps/agent/data/objection-handlers.json` was reviewed and re-cast onto the current offer in `0dcb6a9`, so it is no longer quarantined material — it is part of the active corpus that `loadPitchCorpus` indexes and `listen_on_call` cites. What remains quarantined is the un-reviewed historical material under `docs/voice-ai-cold-calling-skill/references/`, which is research only and is not loaded at runtime.

Do not treat the current passing tests as proof of these guarantees; they are structural and tool-contract tests. Make the fixes in the tools/persistence layer, then run the documented smoke test only with explicit consent and a test contact.

## Exact next session resume point

1. Read `AGENTS.md`, this file, `docs/agent.md`, `docs/VOIP_SETUP.md`, and the installed Eve skills/tools guides.
2. Run `git status --short` and preserve all unrelated dirty work. Do not reset, checkout, delete, or commit unrelated files.
3. Run the typecheck and targeted test commands above.
4. **Close the turn-versus-loop gap first.** Read `apps/agent/agent/channels/voice.ts` — it has not been read yet and is the likely home of the fix. The question to answer: what in this process can observe that the caller is speaking while the session is idle, and how does it hand the model another turn? If eve offers a schedule, hook or continuation primitive for this, use it; if not, the loop has to be built. Do not spend further calls until this is resolved, because every other measurement is taken on a call that ends when the model runs out of things to say.
5. Then make the outcome honest: a call with a non-null transcript must not be able to record `NO_ANSWER`, and the `record_call_outcome` route must flush the recording before it closes the row.
6. Fix the same class of bug for the speech toolchain: `lib/voice.ts` still locates the Kokoro script relative to its own module, which is the exact failure that kept `load_pitch` broken for the whole project. Route it through the same resolver `lib/data-dir.ts` uses.
7. Enforce the safety gates above, or record an explicit, documented decision to accept each remaining risk. They are unchanged and still unmet.
8. Only then place further calls, and treat each as a measurement of the loop rather than of the pitch. The nine calls so far already established the parts that work: SIP answer, speech in and out, transcription, recording, staged branch control, sequential tool use, and no invented names.
9. Hosted providers (VoIP Studio, Twilio, Plivo, Vapi) have still never been exercised. They take a different path and do not use the local speech tools.
10. The clean Bun/Eve build and the `load_pitch.ts` line-ending warning are still outstanding and are lower risk than the items above.

## Do not regress these decisions

- Keep the split between `voice-ai-cold-calling-research-first` and `voice-calling`.
- Keep the research-first skill product-neutral.
- Keep `load_pitch` and workspace data as the source of approved offer and policy wording.
- Do not restore the old embedded `LEGAL_APPROACH_SCRIPT` to call dispatch.
- Do not add another skill, task kind, scheduler, or API route for this work.
- Do not edit generated `.eve/agent-summary.json`; rebuild/reload the Eve agent and verify `/eve/v1/info` instead.
- Do not make a live provider call without an explicit consented test setup.

## Related documentation

- [`VOIP_SETUP.md`](./VOIP_SETUP.md) — provider configuration and call behavior.
- [`agent.md`](./agent.md) — Eve agent architecture and voice section.
- [`voice-ai-cold-calling-skill/README.md`](./voice-ai-cold-calling-skill/README.md) — skill package and evaluation index.
- [`api.md`](./api.md) — API boundary and logging rules.
- [`environment.md`](./environment.md) — root environment and optional capability rules.
