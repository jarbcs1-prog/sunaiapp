# Handoff — 2026-10-08: database recovery, identity overhaul, verification pipeline

Companion to `AGENT_PROGRESS.md`. That file records the voice-calling state as of
2026-09-30; this one records what changed on 2026-10-08 and why. Nothing here
overwrites it — read both.

---

## TL;DR

1. **The database did not exist.** That was the root of everything. After creating
   and restoring it, four facts emerged that changed what this project actually is
   allowed to do:

1. **`crm_final.sql` is the authoritative legacy source. `companies_dump.csv` is
   corrupt** and had silently corrupted 106 company rows.
2. **`client_audit` contains no email or phone data** — it is not the
   reconciliation source it appears to be.
3. **The verification pipeline was missing its dispatcher handler.** Every other
   piece existed; `dispatch.ts` had no `case "verify"`, so a verify task's entire
   instruction was `Handle this: imported from legacy WAMP CRM`.
4. **The documented test baseline was wrong for any freshly provisioned machine.**
5. **`import:wamp` ran clean**, and the data it landed is messy in instructive ways
   — see "What the agents now have".

---

## Environment

Established once; assume unchanged unless the environment moves.

- Windows, PowerShell 7.6.6. Postgres 18 at `F:\PostgreSQL\18\data`, service
  `postgresql-x64-18`.
- **Postgres needs a working commit limit.** It wedged once with
  `could not reserve shared memory region ... error code 487` and `pg_isready`
  returned *no response*. `pg_ctl stop` failed under both `-m fast` and
  `-m immediate`. It was not force-killed — an unclean kill on a real database
  risks crash recovery, and that is a human's call. If it wedges again, the fix
  is a larger pagefile or fewer `max_connections`, not repeated restarts.
- **`Start-Service` fails — no elevation.** Use
  `& "F:\PostgreSQL\18\bin\pg_ctl.exe" -D "F:\PostgreSQL\18\data" ...`.
- **Git has a dubious-ownership guard.** Use `-c safe.directory=F:/crm` per
  command rather than mutating global config.

### The `NODE_OPTIONS` landmine

Any `bun`/`turbo`/`node` command run from inside an OpenCode session dies with:

```
Error: Headroom OpenCode transport shim loaded without HEADROOM_OPENCODE_TRANSPORT_PROXY_URL
```

That is the memory plugin injecting `--import=.../headroom-opencode/hook-shim/handler.js`,
which child processes inherit. It is **not** a project fault and it looks exactly
like one. Set `$env:NODE_OPTIONS = $null` in your shell profile.

---

## The database did not exist

On arrival the `crm` database was absent from the cluster — only `postgres` was
present. `DATABASE_URL` pointed at a database that had never been provisioned, so
nothing in this app had ever run on this machine.

Recovery, in order:

1. `CREATE DATABASE crm;`
2. `bun run db:deploy` → `prisma migrate deploy`, all 27 migrations applied.
3. Data restored from `F:\sql_dump\backup_pre_recreate_20260911_141409.sql`
   into a scratch database, verified, then promoted.

**Rollback points that exist now:**

| Database | State |
|---|---|
| `crm` | live |
| `crm_repair_snapshot` | copy of `crm` at end of the company repair |
| `crm_restore_test` | pre-identity-migration, pre-repair |

### Restoring that dump — the three things that bite

- **It is plain-text SQL, not pg_restore format.** `pg_restore` refuses it
  (`input file appears to be a text format dump`). Extract the `COPY` blocks and
  load with `psql -f`.
- **Its `COPY` order is alphabetical, not dependency-safe** (`account` references
  `user`, which loads later). Wrap the load in
  `SET session_replication_role = replica;` or FK violations are certain.
- **This `pg_restore` build has no `--exclude-table-data` flag** — it errors as an
  illegal option. Exclude `_prisma_migrations` by extracting the `COPY` blocks
  yourself.

Verified afterwards: row counts matched the source exactly and **0 FK violations
across all constraints** (checked by drop/re-add/validate inside a rolled-back
transaction, since the load ran with triggers disabled).

---

## `companies_dump.csv` is corrupt — this is why company names were garbage

106 company rows in `companies_dump.csv` had their **first four columns dropped**
(`id`, `name`, `short_name`, `email`), leaving the raw row mashed into the `name`
field. That is the single defect behind every "address standing in for the company
name".

Each affected company also appears **twice** — once clean, once broken:

```
legacy_company_23                       | Cathay Asset Management | (no domain)
legacy_company_Durham, NC 27713-...;;; | Company Durham, NC 27713-...  ← the twin
```

`crm_final.sql` still has the complete row, so **nothing had to be guessed**:

```sql
(12, 'Premiere Asset Management', 'PAM', 'enquiries', 'Faneuil Hall Marketplace,...', ...)
```

Repair outcome: 105 of 106 matched (62 by domain, 43 by text fragment after
switching from address *equality* to *substring* containment). 105 empty duplicate
rows deleted after confirming zero contacts/activities/deals. Company rows
435 → 330; rows with a domain 246 → 304; with a street address 0 → 62.
Provenance recorded in `legacyImportMapping` (`legacyTable = "companies"`).

**`apps/agent/scripts/fix-legacy-company-names.ts` is the wrong tool for this.**
It calls `humanizeDomain()`, which produces "Premiereassetmanagement" — guessing at
data we actually had. It is also self-defeating: it skips a name whenever the
domain is already taken.

---

## `client_audit` is not what it looks like

81,099 rows, 6,389 clients. Fields tracked:

```
client note 41,402   id_employee 19,531   id_status 14,461   notes 2,658
id_company    463    title        327     name       229    address 109
```

**There is no `email` or `phone` field in it at all.** And the values are largely
keyboard-mashing, one character at a time:

```
"Kildare Pettridge Lane Mere Mere" -> "...Meref" -> "...Mere Meres" -> "...Mere Meresd"
```

Its only real value is **463 `id_company` reassignments** (candidate corrections to
client→company links) and **229 `name` changes** (name variants).

**The actual contact-details source is `client_contacts`:** 20,455 rows —
**phone 15,715, email 4,740**. `apps/api/src/import/import-wamp.ts` already walks
it, applies `toE164`, and upserts `ContactMethod`. This is the phone/email path and
it is already written.

---

## The verification pipeline was missing one link

Everything needed for the agents to verify a contact already existed:

| Component | Location |
|---|---|
| `"verify"` in `TASK_KINDS` | `packages/db/src/agent-tasks.ts:13` |
| `PRIORITY.verify = 60` | `agent-tasks.ts:36` |
| `verifyFlow()` — full 4-phase procedure | `apps/agent/agent/lib/preamble.ts:309-324` |
| `FIELDS` with `email`/`phone`/`address` at `column: null` | `apps/agent/agent/lib/facts.ts:12-15` |
| `humanOwns` guard | `facts.ts:267-288` |
| `set_verification_status.ts`, `set_contact_methods.ts` | both present |

**Missing:** `dispatch.ts` `work()` had no `case "verify"`, so every verify task
fell through to `default: return \`Handle this: ${reason}\``. The preamble said
"work the four phases"; the brief said "Handle this: imported from legacy WAMP CRM".
With 47,838 such tasks queued, that gap was the difference between a research
agent and 47,838 wasted sessions.

Fixed with two lines pointing at the preamble rather than restating the phases —
duplicating that procedure in two places is how the two drift apart. Verified by
queuing a real task, leasing it through the real `claimDue`, and printing the brief.

---

## Decisions made, and the reasoning

**The agents own all intelligence.** `docs/agent.md:3` — the agent *"owns every
piece of intelligence in this repo."* Writes go through `record_fact` /
`set_contact_methods` at the `VERIFIED` band, with `ContactFact` evidence rows.
My first instinct was to reverse the 200 enrichment fields I had written during
the company repair, on the grounds that they pre-empt the agents' OSInt work.

**That instinct was wrong, and the counter-argument is the thing worth keeping:** a
record with a domain but no phone, or a 2009 phone beside a possibly-stale email,
is a *reconciliation problem*. The agent must decide whether to keep, supersede or
flag it, and evidence-band that decision. A blank field teaches it nothing. Those
fields are the agents' finest available reasoning samples. They were kept.

**The line that does hold:** deduplicating empty rows and restoring a name that
the export destroyed are import hygiene, not research. Nothing is guessed; the
answer was in the source dump. But populating contact details *is* research, and
belongs to the agent — which is why `import-wamp` writes them as prefilled
`ContactMethod` rows (so `humanOwns` protects them) rather than overwriting
anything.

---

## What the agents now have, and what they have to untangle

After the import:

| | before | after |
|---|---|---|
| `contactMethod` | 0 | **19,939** (15,316 PHONE / 4,623 EMAIL) |
| contacts with a phone | 20 | **10,399** |
| contacts with an email | 46 | **4,406** |
| `activity` | 49,506 | **78,880** |
| `agentTask` | 992 | **48,830** (47,838 `verify`, all open) |
| `legacyImportMapping` | 62 | **97,450** |
| contacts `UNVERIFIED` | — | **47,884 / 47,884** |

Three observations worth handing over, because they are exactly the judgement
calls the agents exist to make:

**1. The inherited phone-type labels are not evidence — they are contradicted by
the data itself.**

```
Bus. 10,954   Others 1,733   Mob. 1,025   Fax 807   Res. 700   Phone-Fax 94
```

`Bus.` outnumbers `Mob.` more than ten to one, which invites the reading "most of
these leads are switchboards". That reading is wrong. **51 distinct numbers carry
contradictory labels** — the same value is stored as `Bus.`+`Res.`, `Bus.`+`Mob.`,
`Bus.`+`Others`, and `+11111111111111` appears as `Bus.`, `Fax` *and* `Mob.` across
14 contacts. A number cannot be both residential and business; the label describes
who typed it, not what the number is.

The skew is regional rather than random, which points at per-office entry habits:

| prefix | n | % Bus. | % Mob. | % Others |
|---|---|---|---|---|
| +44 UK | 9,814 | 85.5 | 4.6 | 2.0 |
| +35 FI | 1,006 | 62.5 | 14.7 | 3.6 |
| +65 SG | 896 | 10.0 | 1.6 | **86.7** |
| +60 MY | 425 | 15.5 | 5.2 | **75.1** |
| +61 AU | 356 | 39.6 | 21.1 | 4.8 |

So: not noise, but not signal either — an artefact of who entered what. Anything
weighting UK records as "switchboards" and therefore deprioritising them is acting
on data-entry habit.

**No application code reads `contactMethod.label`** — only `import-wamp.ts:756`
writes it and `set_contact_methods.ts:113` can. So it is inert in logic, but it is
*visible* to the agent reading the record, and the agent could reasonably preserve
or act on it. `verifyFlow()` in `preamble.ts` now says explicitly that these labels
are unverified entry noise. Treat that line as load-bearing.

**2. There is a free, deterministic signal to replace the label: the national
numbering plan.** Mobile/landline is encoded in the number's own prefix, so it can
be derived without any API key or web call. Doing so shows how bad the manual tag
is:

| country | prefix says mobile | n | labelled `Mob.` | labelled `Bus.` |
|---|---|---|---|---|
| UK (+44) | `7xxx` | 2,127 | **20.9%** | **76.7%** |
| UK (+44) | other | 7,687 | 0.1% | 87.9% |
| Singapore (+65) | `8`/`9` | 705 | **2.0%** | — (92.9% `Others`) |
| Australia (+61) | `4xxx` | 74 | 55.4% | — |
| **all countries** | mobile | **2,906** | **17.2%** | — |

Across every country whose plan is derivable, **only 17.2% of the numbers the
numbering plan identifies as mobile were tagged `Mob.`** — and 1,627 demonstrably
mobile UK numbers are tagged `Bus.`.

**But do not read that as "the label is inverted".** An earlier draft of this note
said exactly that and it was wrong. The UK split shows the label is biased toward
`Bus.` rather than actively misleading:

| UK prefix | n | Mob. | Bus. | Res. | Others |
|---|---|---|---|---|---|
| `07xxx` (mobile) | 2,127 | **20.9%** | 76.7% | 0.4% | 1.1% |
| other (landline) | 7,687 | **0.1%** | 87.9% | 5.0% | 2.2% |

`Bus.` on a London landline like `+442087777007` is defensible — most landlines are
business switchboards. So the accurate reading is that the tag is a **default, not a
classification**, and as a mobile detector it is:

- **high precision, low recall** — if a number *is* tagged `Mob.`, it is ~98%
  genuinely mobile (445 of 453 UK `Mob.` tags are on `07xxx`)
- **near-useless as a negative** — 79% of real mobiles are not tagged

So the tag can corroborate a mobile but cannot rule one out. It should never be the
basis for *deprioritising* a number, and a missing `Mob.` means nothing.

**Which is exactly why the numbering plan is the better primary.** It needs no
tag, catches all 2,127 UK mobiles, and the tag's positive 98% becomes corroboration
rather than the signal. That is the substitute for the label, not more OSInt.

**Caveat on this analysis:** the prefix ranges above are well-known national
numbering-plan conventions, applied here as literal string offsets on the stored
E.164 value. They are a good heuristic, not an authoritative registry lookup. Ported
numbers, corporate switchboards and number ranges reassigned over time will produce
exceptions. Verify against a real numbering-plan source before treating a derived
type as `VERIFIED` evidence.

**2. Placeholder numbers survive E.164 normalisation.** `toE164` accepted
`+1111111111111` and `+11111111111113`-style values because they are *syntactically*
valid. Roughly 21 rows carry an all-ones number. E.164 success is not evidence
quality — do not read 99.6% as "99.6% usable".

**3. Most contacts have nothing to work from.**

```
both phone+email 4,258   phone only 6,141   email only 148   neither 37,337
```

So the honest majority of the 47,838 tasks should close as `NEEDS_HUMAN`. If the
queue produces a high VERIFIED rate, that is a signal the bar was lowered, not that
the data was good.

---

## Mistakes worth remembering

- **Read the handoff docs before planning.** I proposed loading `crm_extracted`
  CSVs into a staging schema. `docs/handoff-wamp-crm-import.md` says the source is
  `crm_final.sql` and that "CSV handling" is explicitly out of scope. Following the
  documented path saved building the wrong thing.
- **A truncated grep is not a result.** My first de-identification sweep returned
  40 matches and I acted on it. A later sweep found a fifth dev identity and four
  more files. Always re-run to exhaustion before claiming a sweep is clean.
- **Never classify data by matching one source against another and concluding
  "not there".** I matched on address *equality*, declared 46 companies
  unrecoverable, and was wrong — they were single lines cut from multi-line
  addresses. Substring containment found all but one.
- **`prisma migrate deploy` will not create the database.** And a dump whose
  tables exist without their migration being recorded is the signature of
  `prisma db push` — which is why five of the six pending migrations were
  retrofitted to be idempotent. `_prisma_migrations` is not a reliable description
  of the schema here.

---

## Corrections to `AGENT_PROGRESS.md`

- **Test baseline.** Documented as *347 passed, 1 skipped, 2 failed*. On a
  correctly provisioned database the suite is **349 passed, 1 skipped, 0 failed**
  (350 tests, 39 files). Same 350 tests — the two documented failures are an
  artifact of a populated 47k-contact database, not code defects. On a fresh
  machine, **0 failures is the correct baseline**; the existing instruction would
  send the next agent chasing phantoms.
- **Contact volume.** The doc says 10,375 contacts hold phone numbers. The
  restored snapshot has **19**. That work postdates the backup.
- **Call data is unrecoverable.** `call` and `callEvent` are 0 rows in every
  backup found, and the test contact id from the doc returns zero hits across
  `F:\sql_dump`. One artefact survives: `voice-recordings/e58916bb-….wav`. The
  91.2 s / 404 s figures remain unverified documentation.

---

## Open items, ranked

1. **Turn-versus-loop, still the blocker for voice.** Unchanged and untouched.
   A live call is a loop; an eve session is a turn. Nothing converts "the caller is
   speaking" into "the model gets another turn". The sole inbound-audio consumer is
   `session.ts:95` → `collector`, assigned only inside `listen()` (`:326`);
   `channels/voice.ts:213` is `events: {}`; `schedules/dispatch.ts` drains DB tasks
   rather than resuming calls. Agents can research and qualify all day; they cannot
   hold a conversation. No prompt or pitch change fixes this.
2. **Run `import:wamp` for real** — **DONE 2026-10-08.** `LEGACY_CRM_SQL_PATH`
   pointing at `crm_final.sql`, `--userId liK6GGsJCi13YSFkaeKwWECujMSkFQ7r`.
   Landed exactly as the dry run predicted: 20,174 methods written / 19,939 rows
   surviving de-duplication, 29,374 activities, 72 E.164 failures, 47,838 `verify`
   tasks queued and all open. 0 new companies, 0 new contacts — everything deduped
   onto the existing rows, so the CRM was not duplicated. All 47,884 contacts sit
   at `UNVERIFIED`, which is the correct starting state.
3. **Do not let test suites touch `crm`.** `bun test` in `apps/agent` runs
   `deleteMany` cleanup and would destroy real data. Point `DATABASE_URL` at a
   scratch database first.
4. **Four WAMP docs were restored** from `F:\sql_dump\package\docs` — they were
   absent from `docs/`. Do this again if that directory is ever re-extracted.
5. **Two mojibake addresses** (`Equity Transfer Management`, `Philip Equity
   Management`) — Czech text double-encoded in the source dump. 2 of 62, contacts
   are clean. A latin1→utf8 re-decode would likely fix it, but that is an inference.
6. **One company row survives** the repair: `Company ;+81 4 5670-9064;…` — no
   resolvable identity in the dump. Left untouched rather than invented.
7. **`import-legacy.ts` `DUMP_DIR` is wrong** (`:40-48`) — all three candidates
   resolve inside `F:\crm`; the files are at `F:\sql_dump`. `readClients()` throws,
   `readCompanies()` silently returns `[]`.
8. **`apps/app` typecheck fails** — 3 TS errors in `contact-sheet.tsx` (stale
   generated tRPC types vs current Prisma enums). Pre-existing, not from the 2026-10-08
   work. Likely needs `bun run --filter=api trpc:generate`.

---

## Commands that work

```powershell
$env:NODE_OPTIONS = $null          # required, see the landmine above

cd F:\crm
bun run db:deploy                  # apply migrations
cd F:\crm\apps\agent
bun run check-types
bun test                           # DESTRUCTIVE against real data, see item 3

cd F:\crm\apps\api
$env:LEGACY_CRM_SQL_PATH = "F:\sql_dump\crm_final.sql"
bun src/import/import-wamp.ts --dry-run --limit 200
bun src/import/import-wamp.ts --userId liK6GGsJCi13YSFkaeKwWECujMSkFQ7r
```

`LEGACY_CRM_SQL_PATH` is commented out in `.env.example` on purpose — the WAMP
plan forbids touching `.env`. Set it inline, per command.

Database timestamps are **UTC**; local time is UTC+8. Query with a SQL file and
`psql -f` — inline `-c` gets mangled by PowerShell's quoting.