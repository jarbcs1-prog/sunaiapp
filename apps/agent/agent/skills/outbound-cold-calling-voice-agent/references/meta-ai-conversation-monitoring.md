# Lead Response Monitoring

Platform operations. The rule: **nothing sits unanswered in a queue for longer than it takes a human to care.**

## What this covers

Every channel where a lead can arrive or ask for something:

- An inbound call that was not picked up (Way 8, speed to lead)
- A reply to an outbound message, from Way 3 or Way 10
- A form submission on a survey or assessment (Way 6)
- A chat widget conversation, connected to the voice agent (Way 7)
- A review, positive or negative (Way 15)

The channels changed. The failure mode has not: a lead arrives, nobody responds and it is never recovered.

## Escalation architecture

The AI answers first on every channel. An escalation trigger routes the conversation to a human and updates the CRM pipeline in the same step. The AI is not hiding — it identifies itself and the handover is explicit.

**Escalation keywords:**

- "speak to a human", "can I talk to someone", "real person"
- "that's not right", "not what I asked", "this is wrong"
- "I need help with"
- Three or more back-and-forth exchanges with no resolution
- Anything that mentions a complaint, a charge or a legal matter

On any of these, stop trying to help and hand over. A person who asked for a person and then spoke to an AI has been told no twice.

## Tags and pipeline

**Tags** — applied by the trigger, so the queue is filterable:
- `Lead - Pricing` — asked about cost
- `Lead - Callback` — asked to be called at a time
- `Support - Issue` — something is broken or wrong
- `Needs Human` — escalated, waiting for a person
- `Do Not Contact` — permanent suppression

**Pipeline stages**, in order:
1. **New Lead** — arrived, not yet triaged
2. **Engaged** — replied, asked a question, filled something in
3. **Qualified** — the AI or a human determined there is a real need and a budget
4. **Hot Lead** — asked for the audit or asked for someone now
5. **Callback Scheduled** — a specific time, in the future
6. **Needs Human** — escalated, with a task against it
7. **Do Not Contact** — terminal, no exceptions

**Every escalation creates a task, not just a tag.** A tag nobody is watching is a tag nobody is watching. Two hours is the ceiling: if a person has not picked it up in two hours, the lead is dead and the honest thing is to know that rather than to leave it in a queue looking handled.

## The weekly report

Sent to the client, from Ways 17-18, on a cadence they agreed to. Three sections, in this order:

1. **What came in** — leads, replies, form submissions, reviews, by channel.
2. **What we did** — calls placed, answered, qualified, messages sent, reviews answered.
3. **What it produced** — qualified conversations, audits booked, callbacks kept.

Section 3 is the one they read. Section 2 is evidence. Never lead with section 2; activity is not the result they are paying for and reporting it as though it is teaches them to count the wrong thing.

## Compliance

- **Official APIs only.** Never an unauthorised third-party auto-responder on someone else's platform. The account gets restricted and the number is gone.
- **A human fallback is mandatory**, not optional. If nobody is watching the queue, do not automate the answering.
- **Disclose the AI.** On every channel. The same rule as the call.
- **Do not collect payment details or sensitive personal data** through an automated channel. Route to a human and a secure form.
- **Do-not-contact is permanent**, across every channel and is honoured the moment it arrives.

## What this is not

This is not a place to automate a difficult conversation. An angry customer, a chargeback threat or anything mentioning a legal matter goes straight to a person, immediately and the automation's only job is to get it there fast and log it properly.
