# Voice Turn/Loop Close-Out Plan

Purpose: close the gap between an Eve session being one turn and an outbound call being
a loop, using the accepted caller-side model above.

## Invariants
- The AI Agent is The Caller.
- Caller persona and pitch remain caller-side.
- Recordings remain durable and analyzable, not temporary artifacts.
- No `NO_ANSWER` when transcript evidence exists.
- Every terminal run must write an outcome.

## Deliverables
1. **Voice continuation token capture**
   - Emit `continuationToken` as `voice:<callId>` from any dispatch path that starts
     a voice turn.
   - Consume `session.waiting` to store the token keyed by `sipCallId`.
   - Add an authenticated `POST /internal/voice/utterance` route that calls
     `send(transcript, { continuationToken })`, or a clearly safe no-op seam if
     transcript delivery is unavailable yet.
2. **Turn sequence**
   - Agent speaks -> listen -> interpret -> stage transitions.
   - Each turn boundary must be observable.
3. **Terminal transitions**
   - end of pitch, explicit refusals, callbacks, voicemail, disconnect, no-answer,
     wrong-number, or stage-defined stop.
   - Brush-offs may invoke one clarify-once determination, never an unbounded loop.
4. **Short confirmations**
   - Stage-aware: only counts as success/consent according to the current prompt
     question and prior explicit affirmative.
   - ambiguous short answers route through policy handling before downstream action.
5. **Recording and outcome ordering**
   - capture final transcript
   - set recording target
   - flush WAV
   - write outcome evidence
   - mark call terminal
   - no terminal completion before outcome exists
6. **Bounded loop**
   - hard max turns from pitch/objective until a human-configurable ceiling
   - caller hangup immediately wins
   - missing audio/data failure uses a defined outcome family, not silent stop

## Validation
- consented test contact on local STT
- transcript/order traces captured
- regression checks on recording flush and outcome
