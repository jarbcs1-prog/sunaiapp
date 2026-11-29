# Outbound Workflow Setup

Platform operations. Read before the first campaign goes live and whenever a client is in a region you have not dialled before.

## The problem this solves

**An outbound calling window is set per workflow, not per contact.** A workflow restricted to 9am-6pm Eastern will call someone in Auckland at 4am their time. There is no per-contact override in the platform and pretending otherwise produces a client who hears from us while they are asleep — and then a complaint, a chargeback and a do-not-contact.

The fix is a region field on the contact record and one calling window per region.

## Target Region custom field

A dropdown on the contact record. Populate it **before** import — retrofitting it means re-running every campaign.

| Value | Calling window |
|-------|----------------|
| US/Canada East | 09:00-18:00 ET |
| US/Canada West | 09:00-18:00 PT |
| UK/Europe | 09:00-18:00 local |
| Australia East | 09:00-18:00 AET |
| New Zealand | 09:00-18:00 NZST |
| UAE/Dubai | 09:00-18:00 GST |
| India | 10:00-19:00 IST |
| Nepal | 10:00-19:00 NPT |

Then one IF/ELSE branch per region, each waiting for its window before dialling. Eight regions, eight branches, one campaign.

**If a contact's region is unknown, the contact does not get called.** Ask for it at Step 3 of the call flow or find it in the enrichment pass (Way 2). Guessing wrong here is a compliance problem, not an efficiency one.

## The workflow prompt

Point the workflow at the deployable prompt, not at a bespoke one:

> `sales-agent-prompt.md` is the system prompt. The opener is Step 1 of the Call Flow: "Hey, thanks for taking the time to speak with me. We assist many businesses with their sales leads, online presence and getting found by customers. What kind of business are you running?"

**Never open a campaign with a research pretext.** No "I'm running a survey", no "a friend of mine runs something similar", no "I saw you online". They are false, they are obvious on a recorded line and they are the reason a region gets flagged.

If the platform has a separate welcome message field, it fires **before** the system prompt — set it to the same opener or set it empty. See `deployment-gotchas.md`.

## Branch outcomes

Each branch records the outcome and routes the contact. Four paths:

| Outcome | Action | Next |
|---------|--------|------|
| **No answer** | Wait 2 hours, then one message | Still no answer → wait 24 hours |
| **No answer after 24h** | One final message, then stop | Mark dormant, re-engage via Way 3 in 90 days |
| **Interested** | Tag Hot Lead, book the free audit | Hand to a human within the hour |
| **Callback requested** | Tag Callback Scheduled with the specific time | Route to the callback queue for that window |
| **Already has a solution** | Tag, suppress for 90 days | Re-engage when the solution is up for renewal |
| **Do not contact** | Opt out, permanently, immediately | Never contacted again on any campaign |

Two things not to do:

- **Do not leave a number in a voicemail that is not configured to receive it.** If the callback channel is not set up, offer do-not-contact rather than inventing a way to be reached. See `ai-agent-compliant-outreach` in the pitch set.
- **Do not send a second campaign during a callback window.** If they asked for Thursday, Thursday is sacred.

## The inbound/outbound distinction

Outbound is not a worse version of inbound. They are different jobs and they need different setups.

|   | Inbound (lead response) | Outbound (prospecting) |
|---|-------------------------|------------------------|
| Who initiates | The customer | We do |
| Timing | Their timing, always | Our calling window, their region |
| Volume | Whatever arrives | As many as the list supports |
| Win rate | High, they raised their hand | Low by nature |
| Cost per outcome | Low | High |
| What it needs | Speed (Way 8) | Qualification and a reason (Ways 1-4) |

Both run at once. The inbound conversation is the easy one — the work is the outbound list and the outbound window and the region field nobody wanted to set up until a client in Auckland complained.

## Before the first campaign

- [ ] Target Region populated on every contact, no blanks
- [ ] One branch per region, each with its window
- [ ] The deployable prompt, not a bespoke variant
- [ ] A2P registered and campaign status checked, if messaging is in scope
- [ ] All four outcome paths tested with a real record
- [ ] Do-not-contact suppression verified — dial a known opt-out and confirm it does not ring
