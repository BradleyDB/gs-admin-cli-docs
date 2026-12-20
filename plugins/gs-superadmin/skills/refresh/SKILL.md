---
description: Detect changed, new and deleted Gainsight assets, and rule schedule changes; mark them for re-documentation (or as gone from the tenant).
disable-model-invocation: true
argument-hint: "[--document] [--budget N] [--slug name]"
---

# /gs-superadmin:refresh

Check for changes since the last refresh and update the KB for any modified assets.
It lists every domain whole (list pages only, no describes) and documents only what
changed. Assets a complete list no longer shows are marked as gone.

## Arguments

- `--document` — also re-document all newly stale assets (respects `--budget`)
- `--budget N` — max assets to document when `--document` is passed (default: 25)
- `--slug <name>` — override the derived slug (required if setup was run with `--slug`)

---

## Steps

### 1 — Identify instance

Run `gs-admin whoami`.

**Token pre-flight (F-221):** a refresh crawl is tens of minutes of back-to-back
calls — check `whoami`'s remaining token life first and have the user re-run
`gs-admin login` if the USABLE life (on CLI 1.0.7 through 1.0.9 far less than the number
printed, per the known half-life defect; on 1.0.10 and later nearly all of it) won't
cover the batch (rule canon: setup Phase 1).

Derive the slug:
- If `--slug` is provided, use that value directly.
- Otherwise, scan the working dir for any `*/_manifest.json` whose `baseUrl` matches
  the `whoami` output — that folder's name is the slug.
- Fallback: derive from hostname (same logic as `/gs-superadmin:setup` Phase 2).

Check the workspace state (all manifest access goes through the script — never hand-edit):
```
node .gs-superadmin/plugin/scripts/manifest.mjs report --manifest <slug>/_manifest.json
```
If the manifest does not exist, or `total` is 0 with `last_refresh` null (setup was
interrupted before Phase 4 completed), tell the user to run `/gs-superadmin:setup` first and stop.
Keep this report's `domains` block: step 4 compares its `changeDetection` (`date` /
`none` / `unrecorded`) against a fresh report taken after step 3, and reads
`datelessEntries`, to name every domain whose changes this run could not check
(F-451) — the glossary and the per-line rules are at step 4.

**Environment backfill** (once per legacy manifest): if `report` above shows
`environment: null` (a manifest that predates the field, or one initialised without it),
ask the user once ("Is <slug> production or sandbox?") and backfill it, so the mutation
guard flags production from fact instead of name-guessing:
```
node .gs-superadmin/plugin/scripts/manifest.mjs init --manifest <slug>/_manifest.json --environment <production|sandbox>
```
(`init` on an existing manifest only backfills a missing `environment`; it never
overwrites anything. If the field is already present, skip — never re-ask.)

### 2 — No lookback window

Every domain's list is fetched whole (step 3), so there is no window to work out. Earlier
plugin versions filtered the rules list to a lookback window; that filter is gone (owner
ruling 2026-12-19, bus F-638), and `--days` is no longer read. `report`'s
`lookback` block still says how long ago each domain's own list stamp was written: use it
to say how stale the knowledge base was, not to filter anything. There is no
workspace-wide "last refresh": each domain's stamp is the one its own upsert wrote
(`last_refresh` in the manifest is a legacy field nothing derives from).

### 3 — Fetch every domain's list

**Every domain, rules included, is fetched whole** (owner ruling 2026-12-19, bus F-638). `re
rules list` takes `--filter-modified-date`, but a recency-filtered list cannot show that a
rule was deleted, and refresh marks an asset a complete list no longer shows (below). The
whole rules list is cheap: one page of up to 200 rules comes back in under 2 seconds
on one production tenant (CLI 1.0.14). The modified-date comparison works the same on a whole list.
Date flags on other list commands are not a recency filter either. `cn list`'s `--from` and
`--to` never filtered anything at CLI 1.0.8 and do not exist from 1.0.9. `cn chains` and `cn
jobs` filter by **created** and **last run** date, not modification. Fetch those
exhaustively like everything else.

**Fetch each domain exhaustively**, captured to files through
the shipped capture helper (clean UTF-8, no BOM, any shell; never a bare shell
redirect — rule canon: setup Phase 4; prefer a scratch `.mjs` file over a `node -e`
one-liner when processing the files):
```
node .gs-superadmin/plugin/scripts/capture.mjs --paginate --page-flag page --out '.gs-superadmin/tmp/<ns>-<list-cmd>-{page}.json' -- gs-admin --json <ns> <list-cmd> --limit 200
```
Add `--items-path <dotted>` for a command whose envelope carries a second array beside
the rows (`rp list`: `--items-path data.data` — its root `alerts` block fills on a
tenant with something to report); a sweep that stops with `unrecognized-shape` names
the candidates — re-run with the rows path stated (rule canon: setup Phase 4).
The paginate mode owns the page loop, the short-page/total reconciliation, and the
suspect-round-count honesty — CLI list defaults return only a small first page (20–50
items) with **no truncation warning**, and a single default call fed to the comparison
reads every truncated-away asset as missing (rule canon: setup Phase 4's "List
exhaustively", including the per-command `--page-flag` matching). `{page}` is literal —
the script substitutes it (one file per page; keep them all). Adjust the trailing
command per domain: `page` for commands declaring `--page`; `none` for limit-only
commands with a large explicit `--limit` (e.g. `--limit 10000`); for commands with no
paging flags at all, `none` with the bare command — drop `--limit` too, there is no
larger fetch to issue. Exit 0 = `reconciled`, or `unverified` with the count disclaimed
as the CLI-reachable set; a sweep exiting non-zero is acted on per its summary flags —
never fed to the comparison as a domain's inventory.

Skip `query` (no list command) and `runtime` (CLI-hidden). Include **list-only domains**
(asset types with no describe command — connections, jobs): re-run their `stub` step
(setup Phase 5) for any new/stale entries, since the list payload is their whole doc.
Run `upsert-batch` even when a list comes back empty (`--allow-empty` if the payload has
no items array) so the domain's coverage stamp stays current.

Then read each domain's recorded `idField`, `nameField` and `dateField` back from `report`'s
`domains_indexed` — **never re-derive them by eyeballing list items**: the index-time
recording is authoritative, and a re-derived mismatch flips the whole domain falsely
stale. The upsert invocation **omits `--date-field`** (the script applies the recording;
`"dateFieldSource": "recorded"` — or `"recorded-none"` — in its output confirms) and
**passes `--name-field` with the recorded `nameField`** (the script records that field
but does not apply it: an upsert without the flag writes no names), one
call per page file, and the script does the comparison deterministically (new →
`pending`, newer `modified_date` → `stale`, unchanged → untouched):
```
node .gs-superadmin/plugin/scripts/manifest.mjs upsert-batch --manifest <slug>/_manifest.json --file <tmp-file> --domain <ns> --id-field <idField> --name-field <nameField> --list-command "gs-admin --json <ns> <list-cmd>"
```
**Pass `--list-command` with the command you actually ran** (substitute the same
`<ns> <list-cmd>` this step fetched with): on a domain indexed before the recording
existed this backfills it — setup's candidate gate cannot compute its diff without it —
and on an already-recorded domain it is harmless (omitting the flag would equally keep
the recording, which carries forward like `describeCommand`).

**A stamp with no `nameField` key** was written before the name field was recorded (or
its domain was indexed without one). Derive the field once from one list row, as setup
Phase 4 does, and pass it: this upsert records it, its summary's `nameField` confirms,
and later refreshes read it back. A field no row carries is refused with the first row's
keys (nothing is written), so a wrong guess costs one re-run. For a domain whose rows
carry no name at all, omit `--name-field`. The same refusal on a RECORDED `nameField`
means the list's rows changed shape since it was recorded (a CLI upgrade renamed the
key): this is the one case where the name field is derived again from a row; pass the
new field and the upsert records it. A domain whose list was empty when it was indexed
has no recording until a list with rows passes one.

**Legacy manifests** (indexed before the date field was recorded): a `domains_indexed`
stamp with no `dateField` key — or a bare-timestamp stamp — predates the recording.
Derive the field once, per setup Phase 4's rule (check 2–3 more items when the candidate
is null on item 1), and pass exactly one of `--date-field <f>` / `--no-date-field`: the
first pass adopts and stamps the choice without tripping the guard, and entries stored
`modified_date: null` are `baselined` (dates backfilled, nothing marked stale — change
detection starts on the next refresh). Never pass a field that differs from an existing
recording: `--allow-redate` is a deliberate date-scheme change, not a refresh action.

**First refresh after a CLI upgrade — the connectors domain at CLI 1.0.9.** `cn list` rows
flattened at 1.0.9: every field that sat under `pnpConnectionsInfo` is top-level, and the
`Modified` column is gone with no top-level replacement. A KB whose connectors domain was
indexed by an earlier CLI records `idField` `pnpConnectionsInfo.connectionId` and a
`dateField` under the same key, so this step's `upsert-batch` — run exactly as written
above, reusing the recording — stops with exit 1 and writes nothing (the same words
`domain-candidates.mjs check` uses for a wrong id path; the re-index guard is a different
check and stays silent here, because the field you passed IS the recording):

    manifest.mjs: --id-field pnpConnectionsInfo.connectionId resolves to no value on any of the N row(s) — nothing was written. … This field is the recorded idField of domain connectors, so the list's row shape has moved under it …

The list is not broken and no connection changed identity: `connectionId` is the same value
at a different dot-path, so re-keying is a path change, not an identity change, and existing
entries do not duplicate. Re-run that one upsert on the FULL connector list with the flat
paths, `--allow-rekey` and an orphans file — and decide the date field in the same command,
because the recorded `dateField`'s KEY is absent from every flat row (the `Modified` column
was dropped, not nulled — a null value would count as present) and the script refuses to
compare against a dead path rather than reading every connection as unchanged forever:

    manifest.mjs: --date-field pnpConnectionsInfo.modifiedDateStr (the recording for domain connectors) resolves to no value on any of the N row(s) — the key is absent on every row (a null value would count as present) — change detection would be dead: every row would read unchanged forever and nothing could ever go stale, so nothing was written. …

Inspect one flat row first: if it carries a modified-date field, pass `--date-field <that
field> --allow-redate`; if it carries none, pass `--no-date-field --allow-redate`. One run:
```
node .gs-superadmin/plugin/scripts/manifest.mjs upsert-batch --manifest <slug>/_manifest.json --file <tmp-file> --domain <connections-domain> --id-field connectionId --name-field connectionName --allow-rekey --orphans-file <slug>/tmp/connectors-rekey-orphans.json --no-date-field --allow-redate --list-command "gs-admin --json cn list"
```
Substitute `--date-field <field> --allow-redate` for `--no-date-field --allow-redate` when the
row carries a modified date; that run compares the new field's values against the dates
stored from the old one — equal timestamps read unchanged, a later value flips that row
stale, and on this first run such a flip is the redate, not tenant change. Expect
`unchanged` to equal the domain's entry count (minus any such flips), `added` 0,
and the orphans file to be an empty list (unchanged id values); a non-empty one means the v2
route issued different ids — stop and treat it as the id-identity live check the maintainers
bank (audit-1.0.9 CP-6), not as a refresh. Whether a v2 row carries any modified date is
unknowable from the package and is a banked maintainer live check (audit-1.0.9 CP-6). A KB
whose connectors domain was first indexed by a 1.0.9 CLI already records the flat paths and
needs none of this; a KB still refreshed by a 1.0.8 CLI keeps its nested recording untouched.
The `deps-report` reader accepts both row shapes, so already-captured nested docs and newly
captured flat docs resolve side by side — and its Caveats name any connector doc that parsed
to no connection, with this re-capture as the remedy.

The script's per-domain output gives you the changed/new/unchanged counts for the report.
`--domain` must reuse the exact domain names already recorded in the manifest (setup
Phase 4's naming rule — e.g. `journey-email-templates`, not `journey`; `<connections-domain>`
above is whatever name the workspace recorded for `cn list` — `connectors` under the
naming rule, `connections` on older workspaces; read it from `report`'s `byDomain` or
`domains_indexed`, never from the namespace), and `--id-field` must reproduce the
existing keys — the re-index guard in `upsert-batch` hard-fails on any id field that
differs from the one the domain was indexed with (recorded in `domains_indexed`). A
renamed or misspelled domain is caught by the run's own recording flags (F-429): an
unrecorded `--domain` whose `--list-command` (or `--describe-command`) is the command
another domain was indexed from is refused, alias spellings included — that is why
step 3 passes `--list-command` on every upsert. A name passed with no recording flag
declares nothing and is taken as new, so never omit the flag on a refresh.

**Count guard — shortfall means under-fetch, never deletion.** After upserting a domain,
compare the total you fetched against `report`'s `byDomain` count, and read the script's
`incomingCount` / `existingEntries` / `warnings`: it warns when the incoming list is
smaller than the domain's non-failed inventory (expected and ignorable only for a single
page of a multi-page fetch, or a **scope-limited domain** — a
list command that cannot see the whole tenant: step 1's report names every such domain
on its `domains.<domain>.scope` row (`limit` says what the CLI hides; the canon is
setup's `references/index-scope-notes.md`, one subsection per command), and its
shortfall is permanent: re-paging cannot close it, and the same warning returns on every
refresh — read it as the known scope limit, not as under-fetch; a domain whose `scope`
is null gets no such reading). Two more expected shortfalls: entries already marked
absent are not counted as existing (their assets are gone), and the rules domain is short
by its Power List rules, which no list ever shows (step 3b-1's `distinctRules`; a
shortfall up to that count is expected). **The default reading of any
other shortfall is "probable under-pagination → re-page and re-upsert"** — `upsert-batch`
never removes entries. Never pass `--partial` on a refresh re-list: that flag declares
a deliberate-subset registration (gap-fill flows), and here it would silence exactly
this warning. Also heed the script's mass-stale advisory before documenting: a
large fraction of a domain flipping stale at once usually means a wrong date field or a
platform event, not that many real edits.

**Nameless entries are repaired by the upsert, not by a re-describe.** A domain indexed with
a `--name-field` no row carried is refused outright now (F-421), but a workspace indexed
before that guard can hold entries whose `name` is null (the sign: stub docs titled with a
bare id). The repair is two script runs, no tenant describe: re-run that domain's
`upsert-batch` with the field the rows actually carry (`re r list` rows carry `ruleName`) —
unchanged rows take the incoming name and the summary reports `namesBackfilled` — then run
`stub` over the same list file with the same `--name-field`, which re-writes the domain's
stub docs under their names (full docs are never touched). Report both counts.

**Assets the tenant no longer lists are marked, not removed** (owner rulings 2026-12-19,
bus F-638). Only a complete list shows that an asset is gone: run this once per domain,
after its last page is upserted, **only when that domain's sweep ended `reconciled`**. An
`unverified` sweep, or one that exited non-zero, proves nothing, so skip the domain and say
so in the report. The rules domain is the exception: its run is step 3b-1's, with the keys
of the Power List rules excluded, because those never appear on any list.
`<sweep-pattern>` is the `--out` value that domain's sweep passed to capture.mjs, with its
literal `{page}` kept (the verb reads page 1, 2, … until one is missing):
```
node .gs-superadmin/plugin/scripts/manifest.mjs absent --manifest <slug>/_manifest.json --domain <ns> --pages '<sweep-pattern>'
```
Each entry no page shows gets `absent_since` (today; an earlier date is kept). The entry and
its doc stay. Describe batches no longer select it. The deps and email reports leave it out
and say how many they left out. An asset a later list shows again is cleared and marked
stale by that upsert (`reappeared` in its summary). The verb refuses, writing nothing: a
domain with no recording, a scope-limited domain (`domains.<domain>.scope` in step 1's
report; its list cannot see the whole tenant), an empty list over a domain with entries,
and more than half of a domain at once (which reads as a wrong list, not deletions; check
the sweep, and pass `--allow-mass` only once you have). Report each domain's `marked` and
`absentTotal`.
**Removing** marked entries is a separate step, never automatic. On the operator's request,
list them with `manifest.mjs absent --manifest <slug>/_manifest.json --domain <ns> --keys-out
.gs-superadmin/tmp/absent-<ns>.json`. Show the count and a sample of names, and on an
explicit yes run `manifest.mjs remove --manifest <slug>/_manifest.json --keys-file
.gs-superadmin/tmp/absent-<ns>.json`. It reports the doc paths it leaves on disk.

**New-candidate surfacing (cheap, read-only).** After the upserts, run:
```
node .gs-superadmin/plugin/scripts/domain-candidates.mjs diff --manifest <slug>/_manifest.json
```
Report any `undecided` candidates **by name** in the refresh report — a CLI upgrade's
new or renamed list command lands here as a new candidate rather than as silence.
Report `blocked` candidates by name too, with their recorded reasons: a block means
"could not be evaluated" (the list command fails server-side), not "decided", and a
refresh is exactly the later run that should retry — if the command now succeeds, say
so and direct the user to setup to decide it and lift the block. Report by name any
`excluded` or `blocked` entry whose `recheckDue` is true (its `recheckAfter` date has
passed — the diff's `warnings` say so too): the decision is due for a re-look, which is
setup work, never a refresh-run edit.
Deciding index-or-exclude is setup work (describe recipes, stubs, documentation):
direct the user to run `/gs-superadmin:setup`, whose Phase 4 gates its report on zero
undecided — never silently skip them, and never adopt a new domain from a refresh run.
`legacyDomains` in the output names domains still lacking a `listCommand` recording;
passing `--list-command` on this refresh's upserts (above) is the backfill.

### 3b — Power List rules referenced by programs (every run, F-487)

A journey program on a Power List (`QUERY_BUILDER`) source draws its participants from a
hidden rule: ruleType `ADVANCED_OUTREACH_QUERY_BUILDER`, absent from every `re r list`
page, described only by the `ruleId` the program's source carries. Step 3's list crawl
can never see these rules, so this step derives them from the program docs on disk and
documents the ones the workspace lacks — on EVERY refresh, `--document` or not, because
the deps reports are blind to a Power List program until its rule doc exists. The first
run after plugin 0.43.4 documents every Power List the documented programs reference,
one `re r describe` per list; later runs pick up only lists that newly documented
or re-documented programs reference. Nothing here touches the tenant until step 3b-3.

**What this step costs, and its budget (F-612).** The cost is step 3b-1's `unreadable`
count, never assumed small: a tenant that leans on Power Lists can owe many hundreds on
its first run (one sandbox queued more than eight hundred). Price it from that count
before 3b-3: about 0.3 s per rule through the batch script's long-lived process
(measured on that sandbox, CLI 1.0.14, 2026-12-10, over more than a thousand rules in
chunks of 100), and about 1.6 s per rule (100 rules in 159 s) when the script starts the
CLI once per describe. Setup Phase 5's one `cliRoute` rule ("Read `cliRoute` in every
summary") says when a summary means that, and when to tell the user.
**This step documents at most 1,000 rules per refresh** (ten invocations of 100, about
5 minutes at the measured pace) — 200 when the first invocation's summary sizes down by
that rule — and never more than the token's usable life
allows with time left for step 4 (check it the way step 1 does). What the budget leaves
is **carried over**: those rules stay queued in the manifest, the next refresh's 3b-1
counts them under `queued` and this step continues from there. Step 4 is always
reached.

1. Build the work list (reads the journey docs AND the rules docs on disk, writes four
   files beside the other tmp work lists, prints one summary line — read only the summary):
```
node .gs-superadmin/plugin/scripts/power-list-gaps.mjs <slug>/_manifest.json
```
   `journeyDirMissing: true` means no program is documented yet — say so in the report
   and continue to step 4. The script judges a rule DOCUMENTED only when its doc is
   readable on disk as a Power List rule — never from the manifest's status alone — and
   sorts the rest into `missing` (no manifest entry), `queued` (an entry not yet
   documented) and `redoc` (an entry the manifest calls documented whose doc is gone or
   unparseable); `unreadable` is their sum, the rules this run must still describe.
   `idField` is the rules domain's recorded id field (`ruleId` under the naming rule);
   `domains.rules` is the folder the workspace recorded for `re r list` — use both below
   exactly as printed, never re-derived.
   **Now, whatever `unreadable` reads, the rules domain's gone-from-the-tenant run** (step
   3's paragraph "Assets the tenant no longer lists": only when step 3's rules sweep ended
   `reconciled`). The summary's `referencedFile` holds the keys no list ever shows: every
   Power List rule a live program references, and every rules entry whose doc reads as a
   Power List. Pass it as `--exclude-keys-file`: those are never marked, and a mark one
   carries from an earlier run is cleared (`cleared`). `<rules-sweep-pattern>` is the
   `--out` value step 3's rules sweep passed to capture.mjs, `{page}` and all:
```
node .gs-superadmin/plugin/scripts/manifest.mjs absent --manifest <slug>/_manifest.json --domain <rules-domain> --pages '<rules-sweep-pattern>' --exclude-keys-file .gs-superadmin/tmp/pl-referenced-keys.json
```
   Then: `unreadable: 0` → the report line is "Power Lists: all `<distinctRules>` referenced
   rules documented" and the rest of this step is skipped.
2. Register the missing rules into the rules domain as a declared subset — `--partial`
   is mandatory: a gap-fill is smaller than the domain by construction and must leave the
   domain's list stamp alone (never pass a recording flag here). Skip this command when
   `missing` is 0:
```
node .gs-superadmin/plugin/scripts/manifest.mjs upsert-batch --manifest <slug>/_manifest.json --domain <rules-domain> --file .gs-superadmin/tmp/pl-gap-rules.json --id-field <idField> --name-field ruleName --partial
```
   When `redoc` is above 0, the manifest calls those entries documented while their doc is
   unreadable; mark them stale so the batch below can select them (the batch selects
   pending / stale / failed — a documented entry is invisible to it):
```
node .gs-superadmin/plugin/scripts/manifest.mjs mark --manifest <slug>/_manifest.json --keys-file .gs-superadmin/tmp/pl-gap-redoc.json --status stale
```
3. Document exactly those entries through the batch script — `--keys-file` restricts the
   batch to the rules this step owns (missing, queued and redoc together), so a refresh
   without `--document` stays detect-only for every other pending or stale rule; the
   domain's recorded `re r describe --id {id}` is the default command; `--limit` 100
   per invocation (25 when setup Phase 5's one `cliRoute` rule sizes down); re-invoke until
   `moreRemaining` is false (under `--keys-file` that means "named keys still untried")
   or this step's budget above is spent, whichever comes first; the stop rule and the `aborted` handling are setup
   Phase 5's. When the rules domain carries NO recorded describe command (a legacy
   manifest, or one indexed for the journey domain alone), describe-batch refuses naming
   `--command`: re-run the same invocation with `--command "gs-admin --json re r describe
   --id {id}"` (F-489):
```
node .gs-superadmin/plugin/scripts/describe-batch.mjs --manifest <slug>/_manifest.json --domain <rules-domain> --out-dir <slug>/<rules-domain> --keys-file .gs-superadmin/tmp/pl-gap-keys.json --limit <chunk>
```
   This invocation takes **no `--if-changed`, on purpose** (bus F-645), even under
   `--document`. Every key here has no readable doc (missing, queued or redoc), or was
   marked stale by an operator to re-capture a Power List. In both cases the point is to
   write the doc, so there is nothing for the content gate to protect.
   The docs land beside the Rules Engine rules (one folder, the raw describe doc shape);
   the deps reports tell them apart by rule type and attribute each list's objects,
   connection and output fields to the programs that use it. Two limits, stated in every
   deps report: the list's FILTER criteria are not in the payload (upstream KI-027), and a
   Power List edited in place with no program change is not detected here (the rule is
   never listed) — it is re-captured when its program is re-documented and names a new
   rule id, or by a deliberate `stale` mark on its manifest entry.

   The deps reports read Gainsight object identities (GSID, system name, label) from the
   `data-management` domain's docs, so a Power List's objects match on every spelling;
   a workspace that never indexed that domain gets a caveat saying so — setup indexes it.

Report line for step 4: "Power Lists: `<distinctRules>` referenced by `<programsScanned>`
programs — `<documented this run>` documented this run, `<unreadable after>` still
unreadable" (a non-zero "still unreadable" after the loop ended is the budget, the stop
rule firing or an auth abort — name which, per the batch summary, and for the budget say
"`<n>` carried over to the next refresh"; the deps reports name any such
rule in their caveats with the programs that reference it).

### 3c — Rule schedules (every run, F-623)

A rule's schedule is on no list row, so a list cannot show that it changed, and a
schedule change counts as an edit (owner ruling 2026-12-12). This pass reads the
schedule of every documented rule (one `re r schedules --id` each, never an absent rule
or a Power List). It compares each with the fingerprint recorded when the rule was last
documented, and marks stale the rules whose schedule changed or was never recorded.
Nothing else is written. It runs after step 3b-1's gone-from-the-tenant run, which takes
the deleted rules out of it (a deleted rule answers the schedules read with an empty list
and would read as a schedule change). `<n>` is how many rules the token's usable life
leaves time for at the pace below (check it the way step 1 does); leave `--limit <n>` out
when the whole pass fits:
```
node .gs-superadmin/plugin/scripts/schedule-check.mjs --manifest <slug>/_manifest.json --domain <rules-domain> --limit <n>
```
Price it before running, from the documented rule count. One production tenant (CLI
1.0.14, 2026-12-19) read its rules' schedules at about 0.1 s a rule through the batch
script's long-lived process, about 2 minutes per thousand rules. When the CLI starts once per call (the pass's own
`cliRoute` reads as setup Phase 5's rule describes), it is about 1.6 s a rule. The
summary's `leftUnchecked` counts the rules a `--limit` left out: say how many, and that
the next refresh checks them.
The first refresh after updating finds no schedule on file for any rule (`notOnFile`
equal to `checked`) and marks them all stale. That is the one-time capture: say so, and
that `--document` (or setup) documents them, putting each rule's schedule and run snapshot
in its doc. Later runs mark only rules whose schedule changed (`changed`). A dead token
stops the pass (`aborted.reason` `auth`), keeping the marks it made. Re-login and run it
again.
Report line for step 4: "Schedules: `<checked>` read — `<changed>` changed, `<notOnFile>`
not on file yet (marked stale), `<failed>` failed".

### 4 — Report

The `Not checked for change this run:` block states each domain's change-detection
state AS THE NEXT RUN WILL READ IT (F-451 reopen: a line that said "detection starts
next refresh" for a domain this run had just recorded as having no date field was a
proxy claim). So it is read from a FRESH report taken after step 3's last upsert —
run the step 1 invocation once more, at a quiescent point — and compared against step
1's report for the same domain. One line per qualifying domain, sorted by name within
each kind:
- fresh `changeDetection: none` and step 1 read `none` too (recorded-none from before
  this run: the whole domain sits outside change detection) — the first line.
- step 1 read `unrecorded` (a legacy stamp: nothing could be compared this run) and
  the fresh report reads `date` (step 3 recorded a field) — the second line, `<field>`
  = the fresh `domains_indexed.<domain>.dateField`.
- step 1 read `unrecorded` and the fresh report reads `none` (step 3 recorded
  `--no-date-field`) — the third line: outside change detection from now on, never
  "starts next refresh".
- the fresh report still reads `unrecorded` (no upsert this run, or one that passed
  neither flag) — the fourth line; it returns next run.
- fresh `changeDetection: date` with `datelessEntries > 0` (rows the comparison
  could not see — the list-invisible recovery path registers such entries) — the
  fifth line.
`<n>` is that domain's `datelessEntries`; `<t>` is the sum of that domain's `byDomain`
row values (`byDomain.<domain>` is a status→count map and carries no total key). A
domain in `emptyDomains` has no `byDomain` row — it holds zero entries — and gets no
line at all. When no domain qualifies the block is the single word `none` — never
omitted, never silence: "Unchanged" above counts only what the date comparison could
see (F-451). Check before relaying: every line's state word ("outside change
detection" / "detection starts next refresh" / "still unrecorded") must equal that
domain's fresh `changeDetection` (`none` / `date` / `unrecorded`); a line that does
not is wrong, whatever step 3 printed.
```
✓ gs-superadmin refresh complete
  Changed:   X assets marked stale; R listed again after being marked gone (re-queued stale too)
  New:       Y assets added as pending
  Unchanged: Z assets
  Gone from the tenant: A marked this run (<domain> <n>, …); T marked in all — kept, left out of the reports
  Gone not checked: <domain> (sweep not reconciled), <domain> (scope-limited list)
  Schedules: <C> read — <H> changed, <N> not on file yet (marked stale), <F> failed
  Power Lists: <R> referenced by <P> programs — <D> documented this run, <M> still unreadable
  Not checked for change this run:
    <domain> — no date field recorded; <t> entries outside change detection
    <domain> — no date field when this run started (legacy stamp); recorded this run as <field>; detection starts next refresh
    <domain> — no date field when this run started (legacy stamp); recorded this run as none; <t> entries outside change detection from now on
    <domain> — no date field recorded (legacy stamp); still unrecorded — this run's upsert passed neither --date-field nor --no-date-field
    <domain> — <n> of <t> entries carry no date under the recorded field
```

**Detect-only is the default posture — staleness detection is cheap; re-documenting is
not.** A newer modified date proves *something* touched the asset, not that its content
changed: platform events bump modified dates en masse, and a mass re-document burns the
documentation budget overwriting docs whose content didn't change (and destroys the
docs' value as a "what actually changed?" record). When a large share of a domain flips
stale at once — or the upsert output's mass-stale advisory fired — eyeball the stale
set for a tight timestamp cluster (many assets sharing nearly the same modified date =
a platform event, not that many real edits), report that reading to the user, and only
then decide to document.

If `--document` was passed, continue with `/gs-superadmin:setup` Phase 5 logic (budgeted
documentation of stale/pending assets only), adding **`--if-changed`** to every
`describe-batch.mjs` invocation of that pass (step 3b's Power List invocation is not one of
them; it says why). Its content-fingerprint gate makes a bulk re-document
safe: one describe per stale asset, and the doc is rewritten (fingerprint re-recorded)
only when the payload's content actually changed — a timestamp-only bump re-marks the
entry documented without touching the doc file (`skippedUnchanged` / `unchangedKeys` in
the summary); the fields the CLI changes on every call (a request id, a report's
duration) are ignored the same way, and so are a rule's last-run and next-scheduled-run
dates: a rule that only ran is not a changed rule, so it is listed as unchanged and its
doc is not rewritten. The run dates in a rule doc are therefore as old as the doc, never
current, and the manifest's `last_verified` does not date them: a skipped rule is
re-marked, so `last_verified` moves to today while the doc keeps the dates it was written
with; the doc's `Runs and schedule — as read <date>` section says so with its own date.
Asked when a rule last ran or runs next, follow the operating model's "When a rule last
ran, or runs next": what is on file with its read date, when it was due from its schedule,
then the offer of a tenant read.
**A rule's schedule is read with its describe** (bus F-623): one more call, `re r
schedules --id`, for every rule but a Power List, and only when its describe succeeded. A
**schedule change counts as an edit**: a rule whose schedule changed is re-documented
under `--if-changed` even when nothing else in it did. A rule that only ran is still
skipped. The summary's `schedulesRead` counts the reads. Every rule documented before the
plugin read schedules has no schedule on file, so it is documented once, on its first
pass, to put the schedule and the run snapshot in its doc. Expect a rules batch's
`skippedUnchanged` to read 0 that one time. A rule chain is re-documented once too, on
its first `--if-changed` pass after this update: a chain's run dates are no longer counted
as content (measured moving each time a chain runs). Entries documented before fingerprints existed have
none recorded, so they document normally once and get one. The same happens once after
updating to plugin 0.62.1, which made the fingerprint ignore those per-call fields: an
asset whose fingerprint was recorded by an earlier version is re-documented on its first
`--if-changed` run, and from the next run on it is skipped while unchanged. This touches
every domain except the Data Designer ones (`dd t describe`, `dd d describe`), rule and
connector chains (`re chains describe`, `cn chain`) and rule external actions
(`re r describe-external-action`), whose describes carry none of those fields. Plugin
0.63.2 then left the run dates out, which re-documents every rule once more (rules
only) for a workspace whose rules were documented on a version in between (0.62.1 to
0.63.1), with or without `--if-changed`: a fingerprint is recorded on every describe. So when a
batch summary shows `skippedUnchanged` 0 with nearly every selected asset documented, tell
the user that this is most likely that one-time re-document after the update, not a change
on the tenant, and that the next refresh will skip the unchanged ones. One domain-specific exception: a `data-designer`
doc is skipped only when it is already a COMPLETE three-level composite — a
summary-only doc from an earlier plugin version, or a budget-cut partial, is
re-described (1 + tasks + fields calls under the batch script's spawn budget) and
upgraded; the setup skill's domain reference is the canon. The same holds for a Data
Design's doc (CLI 1.0.14 and later, the domain recorded from `dd d list`; 2 + tasks +
fields calls — one more for the design's dependency check), with one thing to say to
the user when it matters: each design's doc also stores Gainsight's dependency check for
the design as of the day it was documented, and a refresh re-asks it only for designs
it re-documents. A design nobody edited keeps its stored answer, so an asset built on it
since is not in "Read by" until that design is re-documented. To re-ask for every
design, re-queue the domain and document without `--if-changed` — the one command and
the budget to pass are in the setup skill's `references/document-domain-notes.md` under
"Data Designs"; never loop on `--statuses documented`.

Otherwise: "Run `/gs-superadmin:setup` (or pass `--document`) to re-document changed assets."
