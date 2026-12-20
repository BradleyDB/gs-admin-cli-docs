# Setup Phase 5 — per-domain documentation notes

Read the matching section here BEFORE documenting the `scorecard`,
`journey-email-templates`, `journey`, or `data-designer` domain (Phase 5 and `--deep`
runs alike).
Each section carries that domain's payload semantics, doc mode, batch sizing, and
the first-run notice to relay to the user. Domains not named here take the generic
describe→doc→mark path in the skill.

Every `.gs-superadmin/plugin/…` path below is the workspace's link to the installed
plugin (created in the skill's Phase 2), relative to the working dir.

## Scorecards (`scorecard`)

- **Scorecard exception (CLI 1.0.10 and earlier: an auth race)**: describe scorecards by
  *name*, not id — `gs-admin --json sc measures --name '<name>'` (single-quoted; the name
  is in the manifest entry). `sc measures --id` makes its first authenticated call a
  concurrent fan-out, and on CLI 1.0.10 and earlier it fails with a false "No stored token
  found": on 1.0.9 and earlier once the token passes half-life (a token-refresh race), and
  on 1.0.10 every time, a fresh token included (measured live 2026-09-26; a keychain-load
  race between the two concurrent first requests — see "Known CLI issues" in the
  operating model). Fixed upstream at 1.0.11, so on 1.0.11 and later `--id` works (measured
  live at 1.0.12); `--name` works on every version and stays the default. If two
  scorecards share a name, try `--id` once: on 1.0.11 and later it is expected to
  succeed; on 1.0.9 and earlier a fresh token usually survives; on 1.0.10 expect the
  failure. If it fails that way on 1.0.10 or earlier, mark the entry failed with error
  "known CLI auth race (sc measures --id)"; on 1.0.11 or later a failure is not this
  race — record the actual error and report it.
- **Scorecard output semantics (verified live on CLI 1.0.4; statically re-checked at
  v1.0.14 — the scorecard handler is byte-identical from 1.0.8 through 1.0.14, and the 1.0.8 handler change only adds a `_total` count on the four
  list responses and touches nothing in the measures-tree shape, so the note stands
  as written; re-verify after the next CLI upgrade)**:
  the CLI flattens exactly one level of the measures tree, so the shape of
  `data` depends on the scorecard. Inspect `levelType` on the returned nodes and
  classify by it — never by array position:
  - Top-level `GROUP` nodes carrying `children` (scorecards with an overall rollup):
    the measures are the `MEASURE` nodes found by recursing `children`; the measure
    groups are the `GROUP` nodes; `_groupName` on a top-level node is the *overall
    rollup's* display name, and each measure's group is its parent node's name.
  - Top-level all `MEASURE` nodes (no overall rollup — or a future CLI that flattens
    correctly): these are the measures; the flatten drops the group nodes, so recover
    measure groups as the distinct `_groupName` values (plus any explicit `GROUP`
    nodes, e.g. empty groups).
  `sc scheme list` carries NO modification date: its `modifiedAt` is generated per
  call — epoch-millisecond numbers stamped row by row as the response serialises, so
  every row lands within a couple of seconds of the others and of now, whether as one
  shared value or a millisecond apart (measured live at CLI 1.0.9; F-418, whose first fix
  looked for one identical value and missed the live case). That cluster is the
  signature the manifest script's generated-date guard refuses on a full list, so the
  `scorecard-schemes` domain is recorded `--no-date-field` (an already-recorded workspace
  re-dates once with `--no-date-field --allow-redate`).
  The other three scorecard lists (`sc list`, measures, measure groups) carry real,
  stable modification dates.
  In the `sc list` config payload, `overallRollup`/`groupRollup` are enable
  **booleans**, not names. The KB doc states counts tallied this way (N measure groups
  / M measures) and combines the scorecard's config row from the Phase 4 list file
  (entityType, scheme, rollup flags, modified date) with the measure tree — the
  describe output alone carries no scorecard config. If a newer CLI returns a shape
  this note doesn't describe, trust `levelType` and the observed payload over the
  note, document accordingly, and flag the note for update.

## Email templates (`journey-email-templates`) — compact docs, never raw JSON

Describe payloads carry ~50 KB of entity-escaped HTML per template
(`htmlContent`/`editorContent`) that must never be embedded in a KB doc or read into
context. The batch script handles this itself: with
the domain recorded from `jo email templates` (the naming rule's
`journey-email-templates`) it auto-selects its template doc-mode (same as
passing `--doc-mode template`) and writes one compact doc per template (metadata +
the plain-text body, ~30× smaller; HTML dropped) instead of a raw-JSON doc — the
selection, sequential-describe, mark, and retry loop is unchanged, so run this
domain through `describe-batch.mjs` like any other, at the generic chunk size (setup
Phase 5's batch-execution paragraph: ~100 per invocation; measured on one sandbox at
CLI 1.0.14, 2026-12-10: 0.28 s per template over more than a thousand templates). For
one-off payloads captured outside the batch (e.g. recovering list-invisible
templates from UI-exported ids), the standalone path remains: save the describe
output to a file, run
`node ".gs-superadmin/plugin/scripts/template-doc.mjs" --out-dir <slug>/<templates-domain> <file …>`
(same rendering, shared with the batch script), then `mark` each asset documented
as usual — `<templates-domain>` is the folder the workspace RECORDED for `jo email
templates` (`report`'s `byDomain`; `journey-email-templates` on a workspace this
setup built), never a literal: the readers resolve it from the recording, so a doc
written under any other name is one no reader consults (F-429). **The first time a run documents email templates, tell the user**:
"Template docs store metadata + the plain-text body; the HTML rendering
(~50 KB/template) is dropped and re-fetchable with `jo email template --id`."
Applies to `--deep` runs too.

## Journey programs (`journey`) — compact docs, never raw JSON

`jo p describe --id` payloads run ~287 KB per program, dominated by flow-canvas
geometry in the step JSON (node coordinates, transforms, UI state) with no admin
meaning — a large tenant would write hundreds of MB of mostly non-semantic layout.
The batch script auto-selects its program doc-mode for the domain recorded from
`jo programs list` (the naming rule's `journey`) (same as
passing `--doc-mode program`) and writes one compact doc per program: the semantic
skeleton — node types/names, branch conditions, participant source with the
PowerList config verbatim, email-template references, timers/waits — with the
geometry dropped (conservative 1.0.4-scoped drop-list; unknown keys are kept).
The full payload stays re-fetchable by id (stated in the doc header, like
template docs), and template GSIDs + PowerList config survive compaction, so
Phase 6's program→template map derives from compacted docs identically. For
one-off payloads captured outside the batch, the standalone path is
`node ".gs-superadmin/plugin/scripts/program-doc.mjs" --out-dir <slug>/<journey-domain> <file …>`
(same rendering, shared with the batch script), then `mark` each asset as usual —
`<journey-domain>` is the folder the workspace RECORDED for `jo programs list`
(`report`'s `byDomain`; `journey` on a workspace this setup built), as above.
**The first time a run documents journey programs, tell the user**: "Program docs
store the semantic flow skeleton; canvas geometry (most of the ~287 KB payload)
is dropped and the full payload is re-fetchable with `jo p describe --id`."
Existing raw program docs from earlier plugin versions stay as they are — the
operator MAY regenerate them compact by re-queueing the domain's documented entries
(`manifest.mjs mark --domain <domain> --from-status documented --status stale`) and
re-running the ordinary loop — never by looping `describe-batch.mjs` on `--statuses
documented`, which re-selects the same first entries on every invocation (a
workspace-side choice; the
plugin never deletes or rewrites existing docs unasked). Omit `--if-changed` on
such a conversion run: the content fingerprint sees unchanged tenant content and
would skip the re-render, leaving the old-format doc in place. Applies to
`--deep` runs too.

Chunk sizing for this domain: the generic size applies (setup Phase 5's
batch-execution paragraph). Each describe still FETCHES ~287 KB, and through the
batch script's long-lived process that took 0.25–0.32 s per program (measured on one
sandbox at CLI 1.0.14, 2026-12-10, over about a thousand programs in chunks of 50 and
of 100).

**Power List rules ride this domain (F-487).** A program's `QUERY_BUILDER`
source carries a `ruleId`: the hidden rule (ruleType
`ADVANCED_OUTREACH_QUERY_BUILDER`) the list is built on, which `re r list`
never returns and `re r describe --id` does. After the journey domain's last
batch of a run, the Power List step (refresh step 3b is the canon; Phase 5
names it) reads the program docs, registers the rules the workspace lacks into
the rules domain as a declared subset, and documents them with the rules
domain's own describe recipe into the rules folder — raw doc-mode, one doc per
rule, ~70–130 KB fetched each, so the rules chunk size applies. The deps
reports attribute each list's objects, connection and output fields to the
programs that use it; the list's filter criteria are not in the payload
(upstream KI-027) and every report says so.

## Data designers (`data-designer`) — three describe levels per template, resumable

`dd t describe --template-id` alone returns each task as a SUMMARY row (source
object, connection type, field/filter COUNTS) — no field names. The names live one
level down (`--task-id`, one call per task: the task's show-field / criteria / join
tables, spelled as display LABELS) and the system names one level further
(`--field`, one call per show field: Field Name, Display Name, Source Object,
Connection). The batch script's **designer doc-mode** (auto-selected whenever the
recorded or explicit describe command resolves to `dd t describe`, whatever the
domain is named; same as passing `--doc-mode designer`) runs all three levels per
template and writes ONE composite doc: the template payload with every drilldown
kept verbatim under its `_kb` key, so `/gs-superadmin:deps-report` can match
designer fields by system name and attribute each field to its own source object.
A template costs 1 + tasks + the fields of its non-merge tasks (every show field with
`--merge-fields full`; "Merge tasks" below). Observed on CLI 1.0.8, every field asked: ~1.5–3 s per
call (two tenants), so a 3-task, 8-field template ≈ 12 calls ≈ 30 s. On CLI 1.0.14 and
later every `--task-id` and `--field` call makes one more request (the task is fetched
on its own), and the calls run slower: measured on one sandbox, a task call took
1.4–3.4 s on 1.0.14 against 1.3–1.8 s on 1.0.12 the same day, and whole templates on
1.0.14 ran at about 2.5 s per call (18 calls in 46 s; 59 calls in 138 s) — so price the
same template at ≈ 30 s there. All of those figures are for one CLI start per call,
which is what a run that fell back does (`cliRoute.fellBack: true` in the summary).
Through the batch script's long-lived process, the default, the same three templates of
that sandbox took 0.8 s per call on 1.0.14 (2026-12-10: 59 calls in 47 s), so the
12-call template is ≈ 10 s. A drilldown costs the server most of a second on either
route, so designer domains gain less than the single-call ones.

**Merge tasks — their fields are taken from the tasks they join, by default.** A merge
(join) task only keeps fields of its source tasks (some or all, possibly renamed); it
adds none. So by default the doc-mode does NOT ask a merge task's fields one by one: it
records each as taken from the source task its `Fields (<task>)` row names, and the deps
report rebuilds that field's row from the source task's own detail (the same object,
output name and label the per-field answer gives) and says so on the row. Fetch, union,
transform and pivot tasks are still asked field by field (unions and transforms can add
fields). What such a row can lack: a NEW output name the merge itself gives a field (a
later merge that keeps it then shows the earlier name), and a display name the merge
changed (that row carries the label only, and says why). The report's caveats say how many
rows were taken this way. **To capture every field in full** — the user asks for it, or a
decision rests on a merge's own output names — re-queue the domain as under "Data Designs"
below and run the ordinary loop with `--merge-fields full` added to the describe-batch
line: a design already documented the short way then costs ONLY its merge fields (one
call each; its tasks and other fields are reused), plus its describe and, for a design,
its dependency check. Measured on one sandbox at CLI 1.0.14 (2026-12-19, four designs):
the short way made 137 calls in 67 s at the default 4 in flight, in full 334 calls in 87 s;
one at a time a design call costs about a second, so the 197 merge-field calls would add
about three minutes there. For only the designs where a deps report showed such rows, use the two
commands its caveat prints instead: they mark the work list it writes beside the report
(`-merge-<domain>.json`) stale and run the loop over that list alone (`--keys-file`), so
no other design is re-asked and pending ones are not taken first (measured on production
at CLI 1.0.14, 2026-12-19: one design, 22 merge fields, 24 calls in 9 s at the default 4
in flight). Without the flag the default (`--merge-fields derived`) applies, and
it never discards a merge field that was already asked.

**Budget and resume — the setup loop one level down.** The cost is bounded per
INVOCATION, not per template: `--spawn-budget N` (default 30 calls: about 27 s at
the measured pace, 46 s in the slowest of 57 measured invocations, and about 75 s after
a fallback to one CLI start per call) counts
every call the run makes on either route (the flag keeps its older name), and the composite doc is rewritten after each one. When
the budget runs out mid-template the doc on disk says INCOMPLETE, the entry keeps
its status (except an entry the run re-described at status documented, which is
marked stale so the ordinary loop resumes it), and the summary reports `budgetExhausted: true` with `moreRemaining:
true` — re-invoke exactly as for any other domain and the next run resumes from
the doc (skips what is captured, retries what failed). Size `--limit` at **1–2**
templates per invocation and keep re-invoking until `moreRemaining: false`; the
stderr progress line shows `(spawns used/budget)`. A budget-cut run reports
`documented: 0` with an EMPTY `failures` list — that is progress, not the stop
rule's "same failures twice" signal; the stop rule keys on named failures only.
A run carrying `aborted` has the same shape and is NOT progress: the token died
(`aborted.reason: "auth"` — log in, then re-invoke) or five entries in a row failed
(`"consecutive-failures"`) — the rule is setup Phase 5's stop-rule paragraph. A
template with a RETRYABLE failure (timeout, transport, unexpected output) after
every item was attempted is marked `failed` with the count (its doc stays on disk
and still yields its summary rows) and the stop rule applies as usual; a field the
CLI refuses with its own not-found sentence under every spelling of its label is a
PERMANENT gap — recorded on the item, never retried until the template changes,
never blocking (the template is marked documented and the deps report says which
rows it left blind). `--if-changed` is safe on this domain: it skips a template
only when its doc is already a COMPLETE composite of unchanged content, so
summary-only docs written by earlier plugin versions upgrade on the next re-run (and
a workspace that moves from CLI 1.0.12 or earlier to 1.0.14 re-documents every
template once: the template payload gained a key per task row there, so each reads
as changed the first time, and a composite left incomplete starts over) —
to upgrade an existing KB deliberately, re-queue the domain's documented entries
(`manifest.mjs mark --domain <domain> --from-status documented --status stale`, spelled
out under "Data Designs" below) and run the ordinary loop: a loop on `--statuses
documented` re-selects the same first entries forever. The mode verifies the drilldown flags and the template's task count
against the catalog and payload before spawning anything and refuses if either no
longer matches (a CLI adoption re-derives the drilldown grammar — the plugin's
`MAINTAINERS.md`, "Designer drilldown grammar"). **The first time a run documents
data designers, tell the user**: "Designer docs store the template describe plus
one `--task-id` drilldown per task and one `--field` detail per show field (1 +
tasks + fields calls per template, resumable across runs); a duplicate field label
on one task reaches only the first field's detail, and the deps report says so per
row. A merge task's fields are not asked one by one: each is taken from the task the
merge keeps it from, which gives the same detail except a new output name or display
name the merge gives a field; ask me to document the designs in full if you need those,
at one more call per merge field."

## Data Designs (`data-designer-designs`, CLI 1.0.14 and later) — the same three levels, plus the dependency check

A Data Design (`dd d describe --config-id`) is documented exactly as the section above
describes a template: the same designer doc-mode, selected by the recorded describe
command whatever the domain is named, the same budget (one call more per design, priced
below), resume, permanent-gap and `--if-changed` rules, the same composite doc — with `configId` where a template has
`templateId`. Two things differ, both measured on a sandbox at 1.0.14 (2026-11-28):

- **The task rows carry no counts.** Every task row of a design shows its field and
  filter counts as `"?"`. That is the CLI's "not computed", never zero: a design doc
  without its drilldowns is reported by deps-report as carrying no field names.
- **One more call per design: Gainsight's dependency check** (`dd d dependencies
  --config-id`), made first and stored in the doc with the time it answered. It has
  three outcomes and they are three different statements — never merge them:
  dependents **listed** (the assets that read the design's output, each with its
  product area and the fields it reads — rules and reports on the sandbox measured;
  the check covers other areas too); checked, **none found**; and **not eligible** — the check does
  not run for a design that is not materialized, so its dependents are UNKNOWN. On
  that sandbox 13 of 20 designs were not eligible. A check that fails is retried on the
  next run and keeps the entry failed meanwhile, like a failed task.

A design costs 2 + tasks + the fields of its non-merge tasks (every show field with
`--merge-fields full`). Measured with one CLI start per call, every field asked
(2026-11-28): 2.4–2.9 s per call overall (80 calls in 194 s; 40 calls in 114 s), the
dependency check itself 3–5 s when not eligible and 9–13 s when it runs. Through the
long-lived process, one call at a time (2026-12-10, the same sandbox): 0.9 s per call
overall, a design averaging about 54 calls. At the shipped defaults (4 calls in flight,
merge fields derived; 2026-12-19, production, CLI 1.0.14): 98 designs in about 23.5
minutes (2861 calls, 0.49 s a call), and 69 of them re-run with `--merge-fields full`
in 821 s. A domain of a hundred designs fits in one token's hour; still run it after the
other domains, so that a re-login, if one comes, falls at the end and the loop resumes. The stored answer is not refreshed by `--if-changed` while the
design itself is unchanged — a report built on a design last week is not in its doc
until the design is re-documented. A run that re-enters a design whose doc is already
complete asks the check again and reuses the drilldowns (one design describe and one
check per design); a run resuming an unfinished design keeps the answer it already has.
If a re-check fails, the earlier answer stays in the doc with its own date and a note
that the re-check failed — it is never replaced by a failure.

**Re-asking (or upgrading) a whole domain — re-queue it, never loop on `--statuses
documented`.** `--statuses documented` selects the same first entries on every
invocation (an entry is `documented` again the moment it is re-documented), so a loop on
it never ends and never reaches the rest. Mark the domain's documented entries stale
once, then run the ordinary Phase 5 loop, which drains as it goes:

`node .gs-superadmin/plugin/scripts/manifest.mjs mark --manifest <slug>/_manifest.json --domain <designs-domain> --from-status documented --status stale`

`<designs-domain>` is the domain `report`'s `domains_indexed` shows recorded from the
designs list. Then document as usual WITHOUT `--if-changed` (with it, an unchanged
design that already holds an answer is skipped, which is the point of that flag). Use
this same command for a workspace that adopted the list before plugin 0.60.0: its
entries are `documented` summary docs, the ordinary loop never selects a documented
entry, and nothing upgrades them until they are re-queued. A re-ask pass is all
describe-and-check pairs, and a check that runs takes 9–13 s: pass `--spawn-budget 10`
on such a pass so one invocation stays inside the shell's two-minute limit (the default
of 30 is priced for drilldowns, which take about a second each). deps-report prints the date beside every answer. **The first time a run
documents Data Designs, tell the user**: "Design docs store the design describe, its
task and field drilldowns, and Gainsight's dependency check for the design as of the
run; the check does not run for a design that is not materialized, and for those the
doc says dependents are unknown."
