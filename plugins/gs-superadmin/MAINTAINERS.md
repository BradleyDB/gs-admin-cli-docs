# gs-superadmin — maintainer notes

Internals for people changing the plugin, not using it. If you're here to *use* the
plugin, you want [README.md](README.md). Contribution rules live in the repo root:
[AGENTS.md](../../AGENTS.md) (rules of record, loaded into AI assistants) and
[CONTRIBUTING.md](../../CONTRIBUTING.md) (the narrative version).

## Reference bundle

The `reference/` directory is **generated** from the installed `gs-admin` CLI catalog and ships with the plugin:

| File | Purpose |
|------|---------|
| `reference/cheatsheet.md` | Compact domain→command→MCP-tool map |
| `reference/catalog.json` | Full structured catalog (every command, flag, endpoint); also drives the mutation-guard hook |
| `reference/ask-rules.json` | Mutating MCP tool names for `permissions.ask` in `.claude/settings.json` |
| `reference/version.json` | Pinned CLI version for the drift guard |

Workspace-lane note: at setup, `.gs-superadmin/catalog.json` and `cheatsheet.md` are
**generated fresh from the user's installed CLI** (`scripts/extract-catalog.mjs` +
`scripts/render-cheatsheet.mjs`); the bundled `reference/` copies of those two are the
fallback when generation fails. `ask-rules.json` and `version.json` are always copied
from the bundle.

## Scripts

These zero-dependency scripts ship alongside it in `scripts/` (plus two shared lib
modules they import, `doc-lib.mjs` and `journal-lib.mjs`):

| Script | Purpose |
|--------|---------|
| `scripts/manifest.mjs` | Deterministic `_manifest.json` operations (init / upsert-batch / mark / next / stub / crawl / report / remove / absent / exclude / block / reconcile-docs) — `absent` (F-638) marks the entries a complete, reconciled list no longer shows (`absent_since`; entry and doc kept, `next` never selects them, upsert clears the mark stale when a list shows the asset again; refused for a scope-limited domain, an empty list, or more than half a domain without `--allow-mass`) and writes their keys for a confirmed `remove`; `mark --schedule-fingerprint` records a rule's schedules fingerprint beside its content fingerprint (F-623) — atomic writes, schema-checked; the skills never hand-edit manifest JSON. The ONE writer of `_manifest.json`, so it holds the KB-wide lock (F-546): a sibling `_manifest.json.lock` through doc-lib's `acquireFileLock` around each writing verb's load-change-save (`--lock-wait-seconds`, default 30, then a loud failure naming the holder; a holder whose process is gone, or older than ten minutes, is taken over); the read-only verbs (`next`, `report`, `crawl` without `--set`, `reconcile-docs --dry-run`) take none. `report` is the account of KB state and its output is the T-2 GsReport contract (Session C1): beside the status counts it carries `byDepth` (`full` / `metadata` = stubs awaiting `--deep` / `listOnly` = complete by definition / `unrecorded` = completeness unknown, over documented entries, per domain under `domains.<d>` and in total — F-455), `domainCounts` (`indexed` / `withAssets` / `empty` — F-454), per-domain `changeDetection` (`date` / `none` / `unrecorded`) with `datelessEntries` (F-451), `scope` (`{ key, path, limit }` or null — the list command's scope limit at the pin, derived from doc-lib's `CLI_PIN_FACTS` through the stamp's recorded `listCommand`, never recorded per tenant; plus a top-level `pinFacts` saying whether the table applied — F-450), and `docPathsUnknown` (documented entries with no `doc_path`, per domain and in total — F-459); `byDomain` rows stay numbers-only because describe-batch sums them. `mark --status documented` refuses an entry with no recorded `doc_path` when none is passed (F-459), `remove` reports `docPathsUnknown` beside `docPaths`, and `reconcile-docs --domain <d>` backfills `doc_path` from the docs on disk through the writers' own naming (doc-lib `docBaseName` + the claimer's `-dup` chain), naming recorded-missing, unmatched and orphan files — the reconcile-on-resume step issue #12's batched marks will reuse. `upsert-batch` records each domain's id field, describe recipe, list command (`--list-command`, matched by the candidate gate), and modified-date field (`--date-field` / `--no-date-field`) in `domains_indexed` and reuses the recordings on re-runs, guarded against contradiction (`--allow-rekey` / `--allow-redate` override deliberate scheme changes); its summary warns on probable under-pagination (incoming list smaller than the domain's non-failed inventory) and on mass-stale flips — it never removes entries itself; `--partial` declares a deliberate-subset registration (gap-fill flows, F-313), which skips the under-pagination warning and leaves the domain's coverage stamp untouched. `exclude` / `block` persist the candidate gate's per-command decisions ("looked and said no" vs "could not look" — F-108/F-218), keyed by canonical catalog path; an exclusion records its evidence (F-449): exactly one of `--check <file>` (the candidate's own `check --out` file, whose `command` must match) or `--no-check "<why>"`, with `--covered-by <domain>` as the coverage claim the check's numbers must support (and must be made when they do), and `--recheck-after` on both record kinds |
| `scripts/domain-candidates.mjs` | The setup Phase 4 candidate gate (F-108), read-only: `diff` derives every list-shaped tenant-wide command from the catalog and maps each to indexed / excluded / blocked / undecided against the manifest's recordings — after setting aside `notEnumerableBare`, the commands doc-lib's version-stamped `CLI_PIN_FACTS` says the pinned CLI refuses to run bare (F-450; a tenant record against one is reported inert, never counted) — (`--require-decided` exits 1 while any candidate is undecided or a domain lacks a `listCommand` recording); `check` answers the GLOBAL "are these rows already indexed anywhere" overlap question over a captured list payload (fails loudly on unresolvable id fields, partial extractions, and — without `--allow-empty` — payloads with no items array), and with `--command "<path>" --out <file>` writes its JSON as the evidence file `manifest.mjs exclude --check` reads (F-449); the diff's `excluded` rows carry `kind` (coverage / judgment / no-check / legacy), the evidence, and `recheckDue` |
| `scripts/describe-batch.mjs` | Sanctioned describe→doc→mark loop for one domain: selects the batch via `manifest.mjs next`, runs the describes with several in flight (`GS_SUPERADMIN_DESCRIBE_OVERLAP`, 1 to 8, default 4; docs written and marked one at a time in batch order) — through ONE long-lived `gs-admin --mcp` process by default, one CLI start per describe when `GS_SUPERADMIN_CLI_ROUTE=spawn` is set or the run fell back at its first call (doc-lib's CLI transport, AGENTS.md tenet 8; the summary's additive `cliRoute` field names the route that ran and why; only a command the read-only gate admitted runs, on either route) — with `{id}`/`{name}` substituted as literal argv (no shell — pipe-bearing names are safe; resolves the CLI's JS entry, so no Windows `.cmd` traps), writes one structured doc per asset, and marks each as it lands, emitting a stderr progress line every few describes plus a `domainProgress` summary field (documented/total; on `--upgrade` runs `{ full, metadata, failed, total }`, since stubs already count as documented). `--command` defaults to the describe recipe the domain's index recorded (`manifest.mjs upsert-batch --describe-command`); an explicit `--command` wins. For the domain recorded from `jo email templates` it auto-selects its template doc-mode (`--doc-mode template`) and for the one recorded from `jo programs list` its program doc-mode (`--doc-mode program`) — the recording decides, the naming rule's `journey-email-templates` / `journey` only as the no-recording fallback (F-429; the lane table is doc-lib's `RECORDED_LANES`) — writing compact docs instead of raw-JSON docs — rendering shared with `template-doc.mjs`/`program-doc.mjs` via `scripts/doc-lib.mjs`. Records a content fingerprint of each documented payload (volatile modified/updated fields dropped, and the measured per-call fields ignored at their exact paths — doc-lib `canonicalFingerprint`; re-measured at each CLI upgrade, below), and `--if-changed` uses it as a re-document gate: an unchanged payload skips the doc write and is just re-marked documented (`skippedUnchanged` in the summary), so a platform event that bumps modified dates en masse doesn't rewrite every doc. Enforces read-only fail-closed against the catalog — mutating or unknown commands are refused, recorded or passed. For `data-designer` it auto-selects its designer doc-mode (`--doc-mode designer`, GP-B5 W9): three describe levels per template — the template, one `--task-id` drilldown per task, one `--field` detail per show-field label (labels derived from the drilldown's tables by doc-lib's `designerTaskFieldLabels`, aggregation suffix stripped per its enumerated vocabulary; both flag spellings verified against the catalog before any spawn) — composed into ONE doc by doc-lib's `renderDesignerDoc` (the template payload with the drilldowns under `_kb`, T-3 v5). Cost is bounded per invocation by `--spawn-budget` (default 30 calls) and the doc is rewritten after every call, so a run cut off mid-template leaves an INCOMPLETE doc that the next invocation resumes from (`designerDocProgress`); the entry is marked documented only when every item is ok, failed (doc kept, doc_path recorded) when any item failed after all were attempted, and `--if-changed` skips only a COMPLETE composite of unchanged content. Within-run abort (issue #13, F-458): five consecutive `failed` marks stop the domain with the marks standing, and a FAILED spawn carrying the CLI's re-login sentence (doc-lib `isAuthDeath`, version-stamped) stops it on the first sighting with nothing marked (a designer entry keeps its composite with the item pending); either is reported as one ADDITIVE summary field `aborted: { reason: "consecutive-failures" | "auth", after, lastError }` — absent on a run that did not stop early; `budgetExhausted`, `moreRemaining` and `failures` keep their shapes (the setup skill branches on them: contract) |
| `scripts/capture.mjs` | The shipped capture helper (GP-B5 DS-17): runs one read-only `gs-admin` command (argv array, no shell — the CLI's JS entry resolved the same way as `describe-batch.mjs`) and BYTE-copies its stdout to `--out` as UTF-8 **without a BOM** via temp+rename (no decode — the child's bytes are preserved exactly) — the redirect-encoding rule the capturing skills used to restate as prose, carried by construction; `--normalize <file>` re-encodes an existing capture in place, tolerant of what PS 5.1 redirects write (UTF-16LE/BE with BOM, BOM'd UTF-8) and REFUSING, file untouched, anything whose decode would be lossy (BOM-less non-UTF-8 console-codepage captures, lone-surrogate UTF-16). Spawns the CLI itself, so the mutation guard never sees the embedded command: it gates fail-closed through doc-lib's shared `assertPlainGsAdminCommand` + `assertReadOnlyCommand` (non-gs-admin / shell-operator / unknown / catalog-mutating / ask-override / read-shape / write-endpoint all refused) with a capture-shaped policy built on doc-lib's shared `isDescribeRead` (describe-shaped by catalog `actionKey` or by the path's trailing word, plus the `READ_VERB_EXACT` per-item reads — F-456) and list shapes by verb, actionKey, or summary (both of `domain-candidates.mjs`'s prongs), and `dm deps check`. A failed child propagates its exit code and writes nothing — an earlier capture at `--out` is left intact and named as earlier. `--wait` (GP-B5 DS-26) bounded-polls the async `dm deps check` scan: re-run every `--wait-interval` s (default 15, floor 1 — each attempt is a real tenant request) up to `--wait-timeout` s (default 120, honored in full), writing only a payload whose `data.progressStatus.overallStatus` is COMPLETED — the envelope requirement is exactly the readers' rule, differential-locked against `parseLiveDepsAreas` in the suite; on timeout NOTHING is written and the non-zero exit names the elapsed time and last status ("not ready after N s", never a confident zero). `--paginate` (GP-B5 DS-30) owns the list-sweep pagination doctrine: `--page-flag <name\|none>` (the command's paging flag, appended per round — never guessed; `none` = one reconciled fetch), a `{page}` placeholder in `--out` (one file per page), `--max-pages` safety stop; each page's envelope is scanned with doc-lib's `scanListEnvelope` (er-count's no-descend traversal + parse-don't-validate totals over the measured envelope variance) and the summary is the honesty report — pages fetched vs parsed, rows counted, every total with its path, and a verdict, with only `reconciled`/`unverified` exiting 0 (`mismatch`/`suspect`/`total-conflict`/`failed-page`/`safety-stop` exit non-zero; an unparseable page is a failed sweep page kept as evidence, never 0 entries). `build/check-doc-drift.mjs` check 14 enforces that skill captures route through this helper |
| `scripts/relationships-build.mjs` | Sanctioned Phase 6 map generator: derives `relationships/field-to-rule.md`, `field-to-scorecard.md`, `process-maps.md`, and `program-to-template.md` (program → email template via GSID co-occurrence; there is deliberately no journey→rule map — rules never feed program participants) from the KB's full-describe docs (`_flatMappings` semantics and their verification basis documented in the script header) — coverage headers per file, unknown actionTypes reported rather than dropped, dangling measure references flagged |
| `scripts/template-doc.mjs` | Converts captured `jo email template --id` describe payloads into compact KB docs (metadata + plain-text body; the ~50 KB HTML rendering is dropped) without passing payloads through model context — the standalone path for one-off payloads (e.g. UI-export id recovery); bulk runs use `describe-batch.mjs`'s template doc-mode, which imports the same renderer from `scripts/doc-lib.mjs` |
| `scripts/program-doc.mjs` | Converts captured `jo p describe --id` payloads (~287 KB/program, mostly flow-canvas geometry) into compact KB docs — the semantic flow skeleton (node types/names, branch conditions, participant source with PowerList config verbatim, template references, timers) with geometry dropped via a conservative 1.0.4-scoped drop-list; the standalone path mirroring `template-doc.mjs`; bulk runs use `describe-batch.mjs`'s program doc-mode (same renderer from `scripts/doc-lib.mjs`) |
| `scripts/jo-report.mjs` (+ `scripts/jo-report-search.mjs` / `scripts/jo-report-program.mjs` / `scripts/jo-report-audit-active.mjs` / `scripts/jo-report-deps.mjs`) | Engine behind `/gs-superadmin:email-report`: parses KB journey + email-template docs (both doc generations, both stepJson shapes; failures collected per doc, never fatal), builds the local index with optional live-status overlay (drift / live-only / KB-only detection) — including normalized token bindings + bound surveys per email step (both generations) and template token metadata — and dispatches to the four report modes by dynamic import; a shared token resolver renders `${...}` ids as display names on every surface, and shared markdown/CSV plumbing guarantees every report carries the "Caveats & data gaps" section and never overwrites an earlier one |
| `scripts/er-count.mjs` | Email-report page-entry counter (GP-B5 DS-29): prints the largest array length in a captured list-page payload — the step-2 sweep's stop signal — without the payload entering model context. Arrays are measured, never descended into (an entry's own nested arrays must not outvote the entry array). BOM-tolerant read; a missing/unreadable/malformed page refuses loudly with exit 1 naming the script, so it can never read as "0 entries" and end the sweep early. Formerly an inline transcription the email-report skill wrote to `.gs-superadmin/tmp/` on every run |
| `scripts/er-gaps.mjs` | Email-report gap work-list builder (GP-B5 DS-29): reads the step-3 index (`.gs-superadmin/tmp/er-index.json`) plus the workspace manifest and writes the step-4c work lists (`er-gap-stale/liveonly/templates/templates-stale/tokenless[-orphans].json`; `templates-stale` holds the missing templates the manifest still records as documented, a doc deleted or moved by hand, bus F-592) in the exact shapes `manifest.mjs mark --keys-file` / `upsert-batch --file` consume — keyed by each domain's RECORDED idField, TTL-stale keys oldest-first so `--limit` cuts the budget in file order on disk, never through model context; the ER-15 tokenless list is joined against the manifest (orphan docs counted separately, never batched — mark's all-or-nothing contract must not refuse the whole backfill). Prints a one-line summary JSON (idFields + per-category counts, `missingTemplatesHeld` among them + total); unreadable index/manifest or a bad TTL refuses loudly instead of emitting a confidently empty work list. Formerly an inline transcription in the same skill |
| `scripts/power-list-gaps.mjs` | Power List rule work-list builder (F-487): a journey program on a QUERY_BUILDER source draws from a hidden rule (ruleType ADVANCED_OUTREACH_QUERY_BUILDER — absent from every `re r list` page, described by the `ruleId` the source carries; the collection id is only a legacy fallback and differs from it on a share of program versions), so no list crawl captures it. Reads the journey docs on disk (parseJourneyDoc), collects every Power List rule id, classifies each by whether its doc is READABLE on disk as a Power List rule and by the manifest's state (documented / queued / redoc / missing — the manifest's "documented" is never trusted alone) and writes `.gs-superadmin/tmp/pl-gap-rules.json` (the missing ones in the `upsert-batch --file` shape, keyed by the rules domain's RECORDED idField, named from the source), `pl-gap-keys.json` (every unreadable one as full manifest keys, for `describe-batch.mjs --keys-file`), `pl-gap-redoc.json` (the documented-but-unreadable subset, for `manifest.mjs mark --keys-file … --status stale`) and `pl-referenced-keys.json` (F-638: every Power List rule a live program references plus every rules entry whose doc reads as a Power List — the keys no list ever shows, for the rules domain's `manifest.mjs absent --exclude-keys-file`, which never marks them and clears a mark they carry), all sorted by id. A program marked absent is skipped as a referrer. Prints one summary JSON line (lane folders + basis + warnings, idField, programs scanned / stubs, sources, distinct rules, documented / queued / redoc / missing / unreadable / written, `absentProgramsSkipped`, `referencedFile`). An unreadable manifest refuses loudly (exit 1 naming the script); a missing journey folder is said (`journeyDirMissing`), never silent. Makes no `gs-admin` call. Called by `/gs-superadmin:setup` Phase 5 and `/gs-superadmin:refresh` step 3b |
| `scripts/schedule-check.mjs` | A rule whose schedule changed is a changed rule (F-623, owner ruling R14): on every refresh (step 3c) it reads `re r schedules --id` for every DOCUMENTED rule of the rules domain (never one marked absent, never a Power List by its doc, never one whose doc is unreadable — each skip counted), compares each answer's `canonicalFingerprint` with the recorded `schedule_fingerprint`, and marks stale (one `manifest.mjs mark --keys-file`) every rule whose schedule changed or was never recorded. Gated by the shared read-only gate on doc-lib's `RULE_SCHEDULE_READS` row, sent through the shared CLI transport (route switch, calls in flight); a dead token stops it (`aborted`) keeping the marks it made. Records no fingerprint itself: describe-batch is the one writer. Measured on production: about 0.1 s a rule's schedule on the long-lived process |
| `scripts/schedule-due.mjs` | When a rule was DUE from the schedule on file (F-623, owner ruling R34): reads the schedules from a rule doc's run snapshot (doc-lib `snapshotSchedules`, the reader beside its writer) or from `--cron`/`--timezone`/`--start`/`--end`, and evaluates the Quartz cron locally — last due at or before now, next due, and how many times due since the doc's read — with no CLI call. L, W, # and a cron constraining both day fields are refused with a note, never guessed; a zone's skipped hour is not due, a repeated one is due once. Its judge is Gainsight's own evaluator (`re r test-schedule`), captured into `test/fixtures/test-schedule-answers.mjs` ("Rule schedules" below) |
| `scripts/engagement.mjs` | The `jo-engagement` source adapter (ENG-1, ENG-2): reads a tenant's Journey Orchestrator send log through read-only `gs-admin` calls and writes ONE file, the engagement snapshot (the T-10 contract, frozen in this script's header and pinned in `test/contract-conformance.mjs`). `plan` makes the cheap tenant-wide calls and estimates the rest against the token's remaining life (this run, a full run, and what step detail and the account grain each add, whether on or off); `fetch` makes every call through the transport seam — doc-lib's shared CLI transport: one long-lived `gs-admin --mcp` process with a few report runs in flight (`GS_SUPERADMIN_CLI_OVERLAP`, 1 to 4), or one CLI start per call behind `GS_SUPERADMIN_CLI_ROUTE=spawn`; the calls that decide what comes next (the token, the program list, the schemas, the describes) always run one after another — one payload file per call under `.gs-superadmin/tmp/engagement/<run>/`, resumable, stopping cleanly when the token would expire; `reduce` is a pure function of the run directory; `run` does all three. The default source is `email_log_v2` (Source = Advanced Outreach, AddressType = To) at template grain; `--step-detail` adds the `ao_emails` step, variant and participant-record pull; `--accounts` adds the account grain, which is off by default because it is most of a pull's calls (without it the account table is empty and `meta.accounts` says why; turning it on over a snapshot that holds none is a full refresh); `--health` adds the health facts (HLT-1), off by default for the same reason: bounced attempts by the reason given, participants a program could not process with their reasons (plain rows grouped here: the server cannot group that JSON-typed field), participants by state, each program's last send day (from day buckets: there is no latest-date aggregate), and each schedule's last-run result (from the KB's program docs, never a live call). A health call that fails never fails the pull — its part is recorded as not read in `meta.health` — and every error message is masked when it is fetched and again when the snapshot is built, with the rules `engagement-query.mjs` holds as data. Every send row also carries `failed` (bounced or rejected, once per attempt), whatever the switch. A previous snapshot that cannot be continued from (another tenant's, or one built under earlier metric definitions) is read for nothing at all. A snapshot holds dimension tables, one additive fact table per grain (template, account, step, responses), per-program unique counts, row provenance (a selective refresh re-pulls the last months and carries the rest from `--previous`), the three-state availability of click and response metrics, reconciliation results and honesty stats — account is its finest grain, and no address, person id, send id, IP or URL reaches it or the payload files. Every command is checked against the catalog before it is spawned and a mutating one is refused; every `rp run` passes `--page-size`, windows on two-sided dates, and is validated against `rp schema` first. Where each number is read from (objects, standing filters, date fields, flag fields) is stated once, in `engagement-query.mjs`'s `SOURCES` and `METRICS`, and this script builds its queries and counts its rows from those tables. Called by `/gs-superadmin:email-engagement` |
| `scripts/engagement-query.mjs` | The ONE aggregation path over an engagement snapshot (ENG-4), and the home of everything a reader of one needs: `SOURCES` (where every number is read from) and `METRICS` (the metric registry: what each counts, how a rate is calculated, what is done after the read, its caveats, how it compares with the Gainsight UI), which the adapter counts from, `runQuery` computes from, and the glossary and caveats block render from; the T-10 read floor (`openSnapshot`, `clickAvailability`, `readClicked`, `programClickAvailability`, `readResponses`, `accountAvailability`, `healthAvailability`); `MASK_RULES` and `maskMessage` (what is taken out of an error message before it is stored) and `silentPrograms` (the silent-program rule, applied by the reader so its threshold is the reader's); and `runQuery(snapshot, filters, query)`, which filters on any dimension, picks the fact table by grain, re-adds the additive measures, derives rates (null, never 0, on a zero denominator), applies the uniques rules (exact per program; per month where pre-computed; no value otherwise) and marks rows that add up carried-forward months. **Import-free by rule** (`build/check-imports.mjs`, RESTRICTED): every dashboard page will inline this file's exact bytes, so it may use nothing a browser lacks — its suite runs the bytes in a context with no Node globals. Never write a second aggregation path beside it |
| `scripts/engagement-report.mjs` | Engine behind `/gs-superadmin:email-engagement report` (ENG-3): one snapshot → a markdown report (headline by status; per program; survey responses; per template and per step; the account watch list, or the snapshot's own reason in its place; the formula glossary; caveats) and optional CSVs. Every figure is a `runQuery` cell — this script chooses queries and lays out rows, and its suite refuses a fact-table read or a sum in its source. The report document, tables and CSV writer are `jo-report.mjs`'s. Makes no `gs-admin` call |
| `scripts/dashboard-spec.mjs` | The dashboard spec (the T-11 contract, frozen in this script's header and pinned in `test/contract-conformance.mjs`) and its ONE writer (DSH-1): `draft` / `set` / `validate` / `save` / `show` / `list` / `export` / `import` over `<kb>/dashboards/<slug>/spec.json` and its `spec.draft.json`. Every write of either file goes through this script — no other script names them (its suite checks). `set` validates the whole draft and refuses a change that would leave it invalid, naming the field and writing nothing. A spec holds no path of any machine (validate refuses one), so an export is the spec in an envelope and an import reproduces it byte for byte; a spec carries its tenant, and an import onto another tenant is refused before anything is written. Every field is described: `SPEC_DESCRIPTIONS` renders each setting as a sentence (a page's About tab is built from `describeSpec`), and validate refuses a field no description covers. Makes no `gs-admin` call. No skill calls it yet |
| `scripts/dashboard-groups.mjs` | Program grouping for a dashboard (DSH-5): the ONE resolver of a spec's `groups` and the one validator of their shape (the spec writer calls `validateGroups`; rule kinds are data, `RULE_KINDS`). `resolveGroups` puts every program in a supergroup and a group — overrides first, then the rules in their listed order, each level on its own, "Ungrouped" otherwise — deterministically; `applyGroups` returns a snapshot with the two filled in (it writes nothing); `suggestionInput` is the compact program table a person proposes groupings from. A program's characteristics (sends surveys, recurring schedule) are read from the snapshot, and one that could not be determined matches no rule. `resolve` prints counts and "N new programs ungrouped"; `suggest-input` writes the table to a file. Makes no `gs-admin` call. No skill calls it yet |
| `scripts/dashboard-page.mjs` | The dashboard page builder (DSH-2): one spec (T-11) and one snapshot (T-10) → one self-contained `latest-<page>.html` per page of the spec; `--spec <file> --snapshot <file> --out-dir <dir> [--page <id>]`. It reads both contracts through their loud readers and changes neither, applies the spec's groups as they are now, and refuses a snapshot pulled from another tenant than the spec's. A page embeds its data compactly (`packTable`: one table per grain, columns not rows, text through dictionaries), inlines `engagement-query.mjs` and `dashboard-runtime.mjs` BYTE FOR BYTE (its suite holds both to the files on disk), and carries the default view pre-rendered by that same runtime, with its controls off until the script runs. What a page carries is per page (`pageSnapshot`): a page that may not name accounts holds no account row, a page whose Health tab is off holds no health table, each with a reason in the page's copy of the snapshot. A tab the spec turns off is offered on an admin page and absent on a leaders' page. Prints the size report for every page; warns above 5 MB and refuses to write a leaders' page above 15 MB (`PAGE_BUDGET`, not frozen). Makes no `gs-admin` call |
| `scripts/dashboard-runtime.mjs` | What every dashboard page inlines (DSH-2), and what the builder runs in Node for the pre-render: import-free by gate (`build/check-imports.mjs` RESTRICTED, mode `none`), and it never aggregates — the engine arrives as an argument and every figure is a `runQuery` cell (its suite refuses a sum or a fact-table walk in its source). Home of `LACKS`, the table of what a page can lack (reason id, pull or rebuild, the spec setting, the line to copy), with `NOT_LACKS` and `LACKS_LATER` classifying every other id of the engine's `REASONS` (the suite reds an id in none of the three); `lackFacts` and `renderNotice`, the one pair every panel, tab and filter goes through (a leaders' page gets the statement without the how-to); the table panel, which takes only the engine's result and can draw only the notice when it says `unavailable`; the filter state and its URL-hash form (ids only); `csvText`, the one CSV builder, which neutralises formula cells; `unpackSnapshot`; and `mount`, the only code that touches a document (listeners, column choices in `localStorage` inside try/catch, the file download; no network request). Reason WORDING stays in the engine's `REASONS`; `COPY_LINES` is the one place the line an admin copies is spelled |
| `scripts/dashboard.mjs` | The ONE deterministic entry command of an engagement dashboard (PUB-1, DSH-3, UX-2): `new`, `next`, `answer` (the questions table as data: order, options, validation through the spec writer, skipping, ask-once; three judgment nodes handed to the skill's prose), `change <slug> <path>=<value>` (JSON when it parses, else a bare value by the setting's kind — a comma-separated list, yes/no, text — or `@<file>`, so the pair survives Git Bash, PowerShell 5.1 and cmd, F-536; the per-setting cost table as data — pull DERIVED from the adapter mapping, rebuild, in-page, re-selection, identity — then saves and does the consequence; `--dry-run` stops), `save`, `list`, `status`, `refresh <slug> [--full] [--health-only]` (the tenant check before any call with exit 5, the login's life against the pull plus the re-documentation, the workspace lock stale after two hours, re-documentation of stale and never-documented programs and of the missing templates through `manifest.mjs` and `describe-batch.mjs` under `kb.redocument.cap`, the adapter, the groups, thirteen snapshots kept, the pages all or nothing, the delta against the previous pull; a stopped run is resumable and never touches the last good pages), `rebuild`, `report` (delegates to `engagement-report.mjs`'s `writeReport`), `export [--with-snapshot]` / `import`, `health <slug> --program <id>` (terminal only), `costs`, `questions`. IMPORTS the five scripts it composes and never spawns them; owns the snapshots, the account store beside the latest one (F-548: every account's send figures by program and month, so every refresh and every list change ranks the customer lists over the whole window), the pages, the lock (taken by `refresh`, `rebuild` and a change's rebuild alike, F-552), the resumable state and the preview under the dashboard's folder, never the spec. Exit codes 0/1/3/4/5. Suite: `test/dashboard.mjs`. |
| `scripts/dashboard-native.mjs` | Native Gainsight reports from a dashboard (NAT-1, NAT-2), PURE: `nativePlan(spec, {prefix, schema})` gives every panel of every page its verdict (native, partial with each figure left out and its reason, or not native with the panel's reason, as data in `NOT_NATIVE`) and, for each report, the payload a GRID count report on the delivery log carries, the calculated columns and formulas an admin adds in the Gainsight UI (read from the engine's `SOURCES` and `METRICS`), a fingerprint (`planHash`) and what a re-run does (create, update, unchanged, shared, cleanup); `commandLine` writes the exact `gs-admin rp create` / `rp update` line as TEXT — no script ever runs it: the skill issues each one as its own command so the guard asks; `describedReportId` and `readBack` read `rp describe` and `rp run-saved` answers. `dashboard.mjs`'s `native-plan`, `native-record` and `native-verify` verbs own its files and make its reads, through a gate limited to whoami, rp schema, rp describe and rp run-saved. Suite: `test/dashboard-native.mjs` (and `test/dashboard.mjs` for the verbs). |
| `scripts/dashboard-theme.mjs` | A dashboard page's look, as data (UX-1): the DEFAULT theme every page renders in when its spec names none (neutral text and surfaces at WCAG AA in both schemes, the validated reference palette's eight chart colours, a system font stack), the fixed status tokens (outside any theme), the ONE theme validator a brand theme (T-11 `theme`, UX-2) passes through — text contrast at AA on every surface in both schemes, a control border at 3:1, chart colours distinguishable from each other and the surface under normal and simulated colour-blind vision, a dark set derived when none is given, a failing token replaced by the default's with a note the About tab shows, fonts held to system stacks, the logo to a PNG or JPEG data URI under 200 KB — and the one emitter of the page's token block (`tokensCss`). Import-free and browser-safe by construction (nothing here needs Node). The spec writer runs its shape check (`themeShapeProblems`) at validate; the page builder runs `validateTheme` at build. Owns: `DEFAULT_THEME`, `STATUS_TOKENS`, `THRESHOLDS`, the colour math (`contrast`, `deltaE`, `oklab`). Suite: `test/dashboard-theme.mjs`. |
| `scripts/tenant-deps.mjs` | Engine behind `/gs-superadmin:deps-report`: scans the KB docs of all dependent domains directly (no index artifact) for object/field/connection usage — rules (task source objects + connection types, criteria filter conditions, `_flatMappings` write targets, action-mapping connection ids), journeys (via the jo-report parsers), reports (sourceDetails, show/group/order fields incl. calculated nesting, where/having filters), connector jobs, data designers, journey datasets — resolves connection terms through the connector docs' registry (name/id/type, exact vs `type-level` matches), links scorecard measures set by matching rules, and reconciles captured all-areas `dm deps check` payloads (`--live-deps`) against the KB view. Terms arrive as repeatable `--object`/`--field`/`--connection` flags or as `--terms-file <terms.json>` (GP-B5 DS-28) — the skill's shell-neutral on-disk work list (`{ "objects"?, "fields"?, "connections"? }`, BOM-tolerant, merged with inline flags; unknown keys and non-string entries refuse the whole file loudly). The field-aliasing convention is read by the script itself — from the tenant's own `<slug>/CONVENTIONS.md` when that file exists (it overrides), else the workspace CONVENTIONS.md; the header names which (GP-B5 DS-27, F-450 a; `--alias-prefix` overrides, `''` disables). Data-designer docs written by the designer doc-mode (GP-B5 W9) yield per-field rows from their `_kb` composite — system field name, label, alias, the field's own source object and connection from the `--field` detail; criteria / join-condition rows resolved through the same details — with per-row honesty when a detail is missing (`fieldNamesUnavailable` + a reason from `DESIGNER_BLIND_REASONS`: summary shape, drilldown missing/failed, duplicate label, unparsed join field list, label-only carrier), and the report's caveat breaks the blind count down by reason |
| `scripts/journal.mjs` | Change attribution + completion journaling for the change-request skill (`change-start` / `change-end` / `journal-append`, kind literal `change-plan execution`) — validates ticket/plan/slug, stamps timestamps and operator itself, and writes `JOURNAL.md` through the shared emitters in `scripts/journal-lib.mjs`: the file header (a guard-fixtures check locks both writers' runtime headers equal) and the T-4 entry frame (contract-conformance's T-4 section pins every entry line through both writers) |
| `scripts/extract-catalog.mjs` | Generates the workspace catalog from the installed CLI's `dist/artifacts/*.json` — setup's primary catalog source on every run; the bundled `reference/catalog.json` is the fallback when generation fails (verbatim copy of the docs-repo extractor) |
| `scripts/plugin-link.mjs` | The workspace plugin-link writer (GP-B5 DS-43): maintains ONE directory link, `.gs-superadmin/plugin` → the loaded plugin's root (an NTFS junction on Windows, a directory symlink elsewhere — the one platform branch), through which every skill fence addresses bundled scripts as `node .gs-superadmin/plugin/scripts/<x>.mjs …`. Run by the `SessionStart` hook (`--hook`, exit 0 always, reports through `hookSpecificOutput.additionalContext`) at every plugin session start, and by setup's first-run fence (CLI mode: one stdout line naming the target, non-zero on failure). The target is derived from the script's OWN real path — never from `CLAUDE_PLUGIN_ROOT` in the environment or anything in the workspace; a stale or dangling link is repointed with `unlinkSync` (the only removal call), a real directory at the link path is refused, never deleted; inert without a `.gs-superadmin/` directory in cwd. Belt: reports (never fails) when the link is not git-ignored inside a git work tree; names a OneDrive-rooted workspace on Windows. Courtesy notes (hook mode only, read-only): scaffolded files behind the plugin's templates (a spawn of `scaffold.mjs check --json`), and the workspace catalog's vintage (bus F-595) — one sentence when `.gs-superadmin/catalog.json`'s `meta.cliVersion` is older than the bundled `reference/version.json`, naming both versions, the CLI update when `gs-admin --version` is older, then setup; two file reads, nothing run |
| `scripts/scaffold.mjs` | The workspace scaffold writer (bus F-396): every file under the plugin's `templates/` maps to `.gs-superadmin/<same path>` (the §2 pack only once adopted), and the pristine bytes of each template as the user last saw or decided it live under `.gs-superadmin/scaffold/<same path>` — the record that tells an edited copy from an unedited one without a manifest field or a version marker. `apply` copies what the workspace lacks (`fresh`), refreshes an unedited copy whose template moved (`refreshed`), records an unmodified legacy copy (`adopted`), and for an edited copy whose template moved writes the new template beside it as `<file>.new` and lists it under `offers` — never overwriting an edited file; a file the user removed stays removed. `accept` / `keep` / `defer <rel>` record the user's answer to an offer (all three advance the pristine copy, so an ask never repeats for a template version; `defer` leaves the `.new`). `check --json` is read-only and is what the SessionStart hook spawns for its one-sentence courtesy (`plugin-link.mjs` is builtins-only, so it spawns rather than imports). Hashes are BOM- and CRLF-insensitive (an editor's line-ending flip is not an edit); bytes written are the template's verbatim |
| `scripts/render-cheatsheet.mjs` | Renders `.gs-superadmin/cheatsheet.md` from the workspace catalog at setup — the same emitter `build/build-plugin-gs-superadmin.mjs` imports to write the bundled `reference/cheatsheet.md`, so the two outputs can never drift (verbatim copy of `build/render-cheatsheet.mjs`; only the banner/footer lines differ per lane) |

## Regenerating after a CLI upgrade

```bash
npm i -g @gainsight/gs-admin-cli@latest
npm run build:plugin:gs-superadmin   # in the gs-admin-cli-docs repo
```

Expect the entire reference bundle to change — that's a deliberate upgrade of what the
plugin documents, not a rebuild. (To rebuild *without* upgrading, install the pinned
version from `data/catalog.json` `meta.cliVersion` instead of `@latest`.) Then update the
counts/version cited in hand-written docs (`node build/check-stale-facts.mjs` lists them —
but it scans tracked `.md` ONLY, so also
`grep -rn "v[0-9]\+\.[0-9]\+\.[0-9]\+" plugins/gs-superadmin/scripts plugins/gs-superadmin/hooks`
— that `\+` is GNU BRE, so run it through the Bash tool (PowerShell ships no grep, and
BSD grep on macOS reads `\+` differently; the portable spelling is
`grep -rnE "v[0-9]+\.[0-9]+\.[0-9]+" …` with the same paths) —
and move any `v`-prefixed current-pin claim there by hand; `describe-batch.mjs` carries the
same write-surface figures as the skills and was missed once this way)
and bump `version` in `plugins/gs-superadmin/.claude-plugin/plugin.json` — marketplace
users update via `claude plugin update`.

Then re-run the `--if-changed` fingerprint judge against a sandbox workspace (F-611; read
`gs-admin whoami` first — it describes for real, read-only):

```bash
node build/fingerprint-judge.mjs --manifest <workspace>/<sandbox slug>/_manifest.json --per-domain 5 --runs 3
```

It describes a sample of every describable domain back to back, lists every JSON path
that differed (paths only, never values), and runs the shipped `describe-batch.mjs
--if-changed` twice on a scratch copy. Exit 0 means every domain skipped every unchanged
asset on the second run. A domain that did not is a new per-call field in the new CLI:
it becomes a path in doc-lib's `PER_CALL_IGNORED` (a value that changes per call) or
`PER_CALL_UNORDERED` (a list whose order changes) beside `canonicalFingerprint`, written
as its full path from the payload root, as the judge printed it. That table is a frozen contract — a change re-documents every asset of every
workspace once — so it ships with a CHANGELOG line saying so, and the golden digests in
`test/doc-lib-fixtures.mjs` move with it.

The judge cannot see one kind of field: a value that moves when the asset RUNS, not on
every call (F-614). Two describes back to back agree on it, so the judge passes while a
refresh days later re-documents every asset that ran. Those live in doc-lib's
`RUN_STATE_FIELDS`, the one table that both leaves them out of the fingerprint (rows marked
`ignored`) and fills a doc's run snapshot. Its ignored rows are a rule's `lastRunDate` and
`nextScheduledRun` at their full path under `data.ruleDetails` (F-614), and a rule
chain's same two at the top of `data` (F-623: most of one production tenant's chains moved
over five days, none back to back). A different measurement finds them: describe a sample of a
domain twice, far enough apart for some of its assets to have run, and list the paths that
differ for an asset nobody edited. A path joins as `ignored` only when it was measured that
way, under the same contract as the rest. Not measured, and so not in it: whatever a
connector job or a journey program carries about its own runs.

## Rule schedules (F-623)

A rule's schedule comes from `re r schedules --id`, read by `describe-batch.mjs` beside
each rule describe (doc-lib `RULE_SCHEDULE_READS`) and by `schedule-check.mjs` on refresh.
Three things to re-check at a CLI adoption, all on a sandbox:

- **The answer's shape.** `ruleSchedulesFromPayload` reads the 1.0.14 shape (`data[]` of
  `{kind, category, schedule, fields[{label, value}]}`, root `_partOfChain`, `_chainName`,
  `_count`). A new shape fails every rule's documentation loudly, naming the reader. Re-read
  one scheduled rule's answer and the fixture `ruleSchedules` in
  `test/fixtures/describe-envelopes.mjs`.
- **Per-call fields in it.** At 1.0.14 there were none: two whole-tenant reads 40 minutes
  apart were byte-equal on every rule. If a new CLI adds one, the schedule fingerprint
  moves on every read and refresh marks every rule stale each run. Read every rule's
  schedules twice through `describe-batch.mjs --command "gs-admin --json re r schedules --id
  {id}"` on a scratch copy of a manifest and diff the two folders path by path.
- **The due-time judge.** `scripts/schedule-due.mjs` evaluates Quartz crons locally. Its
  judge is Gainsight's own preview: for each cron shape in
  `test/fixtures/test-schedule-answers.mjs`, run `gs-admin --json re r test-schedule --cron
  '<6 fields>' --timezone <zone> --start-time <ISO> --count <n>` (read-only: the schedule
  validate endpoint; nothing is saved), and refresh the fixture's run instants from the
  answers. `test/schedule-due.mjs` fails if the script disagrees with any of them.

A rule chain has no schedule read at 1.0.14 (`re c` has only schedule-setting and
deleting commands). If a release adds one, chains can get the same treatment as rules.

Then the describe routes' judge, against the same sandbox workspace (tenet 8; read-only,
every call is `describe-batch.mjs`'s own, behind its gate):

```bash
node build/route-judge.mjs --manifest <workspace>/<sandbox slug>/_manifest.json --sample 20
```

For every describable domain it documents the same first entries twice from scratch
copies of the manifest, once per route, and compares what the two runs marked. Exit 0
means the long-lived process ran every domain with no fallback and every entry got the
same status, depth, doc path and fingerprint on both routes. The doc text is compared
and reported beside that, never judged: two describes of one unchanged asset already
differ there (a report's `duration` and key order, a program's `nextRowId`), and the row
names the keys of the differing lines so a reader can see that is all they are. A FAIL
row with one or two fingerprints apart is most often the tenant changing between the two
runs (a scheduled rule that ran): re-run that domain. A row that reads FELL BACK, or
fails again on a re-run, is the new CLI
changing its stdio server, a tool's arguments or a result's shape: do not adopt with the
process route on until it is understood — `GS_SUPERADMIN_CLI_ROUTE=spawn` is the
rollback, and the suites' fake CLI (`test/fixtures/fake-gs-admin.mjs`) must then be
brought back in line with the real one. Two more modes, for a release that touched the
route: `--full` runs a whole deep ingest in a scratch copy and prints the pace per
domain (the figures the setup skill's chunk sizes and the `describe-batch.mjs` header
quote), and `--kill-check` kills a run hard and looks for a leftover CLI process.

And the engagement pull's routes, on the same occasion (read-only, every call is
`engagement.mjs`'s own, behind its gate; no knowledge base is read or written):

```bash
node build/pull-route-judge.mjs --from <YYYY-MM> --to <YYYY-MM> --progress -- --health
```

It makes the same pull once per pass (one CLI start per call, then the long-lived process
with 1, 2, 3 and 4 calls in flight), over a window of whole months that has ENDED and
holds sends on that tenant, compares every fact of each pass's snapshot with the first
pass's except the health samples and what is derived from them (pages of the tenant's
newest failures, which differ between any two pulls; the judge says how many sample rows
moved), and prints each pass's seconds. A pass that reads DIFFERS names the snapshot keys under which
it differs; run it again before reading anything into it (a closed window should not
move), and a difference that stays is the new CLI answering the long-lived process
differently, with the same rollback as above. The seconds are also where the default of
`CLI_OVERLAP_DEFAULT` (`scripts/doc-lib.mjs`) comes from: a default is the best pass as
measured, on a quiet machine with nothing else running `gs-admin`, never a figure copied
from an earlier run's notes. Size the window from a `plan` first: five passes of a pull
that takes ten minutes one call at a time do not fit one login. A call a pass sent once
more (a transient timeout, a login read again) is the run's own conduct, not a fact: the
judge prints it on its own "retries" line with the kind, and it never makes a pass read
DIFFERS (bus F-626).

Then, offline (the installed package only, no tenant), what the CLI's own flag layer does
with a default-true boolean, which a command line spells `--no-<name>`:

```bash
node build/flag-layer-judge.mjs
```

It runs every manifest action's input through the installed CLI's `oclif-flags.js` and
prints each such flag CARRIED or DROPPED. At 1.0.14 every `--no-` flag is DROPPED: the
layer names the flag after its spelling (`no-cache`) and maps it back under the bare
property name (`cache`), so on a command line it never reaches the handler. For a read
that matters here: `jo p describe --no-cache` reads the local working copy on a spawn and
the backend on the process route, where the planner sends the flag's meaning
(`scripts/doc-lib.mjs`, makeCliCallPlanner's boolean branch; the answers differ only for a
program with a local cache, and if such a program is a run's first call, the run falls
back). For a write it means the CLI cannot set the flag false from a command line at all
(`jo p nodes email set-flags --no-transactional` and its siblings, `sc measure-group create
--no-active`). Exit 0 while the dropped list is the one the script records; exit 1 when a
CLI release moved it: re-read the planner's comment and this paragraph, then set the list
to what it prints (bus F-632).

No workspace needs re-running setup after a plugin upgrade for its scripts: every fence
runs through `.gs-superadmin/plugin`, the directory link `scripts/plugin-link.mjs`
repoints to the loaded plugin at each session start (the plugin cache keeps one
directory per version, so a link written once would otherwise keep running the old
one — GP-B5 DS-43). The reference bundle copies (`§3` of setup's scaffold mechanics)
still refresh only when setup re-runs.

## Designer drilldown grammar (re-derive at every CLI adoption)

The designer composite doc (`describe-batch.mjs` designer doc-mode; `doc-lib.mjs`
`renderDesignerDoc` / `designerDocProgress` / `designerTaskFieldLabels`;
`tenant-deps.mjs` `extractDesignerUsages`) rests on the shape of three read-only
calls, authored from the CLI's ROUTED handler at the pinned version and confirmed on
a live tenant (GP-B5 W9, keys only). Follow the manifest's handler pointer for
`data-designer templates describe` → the `handlers/data-designer.js` re-export →
`handlers/data-preparation/templates/describe/index.js` and `common/task-detail.js`
(`emptyTaskFields` / `projectTaskDetail` / `taskFieldLabel` / `buildJoinRows` /
`buildFieldDetail`), and re-check each item when the pin moves. Last re-derived at
the 1.0.14 adoption (2026-11-27) from the installed package and the sandbox reads of
that day (six tasks of two templates, the same call on a 1.0.12 and a 1.0.14 binary;
before that, nine task calls on three templates on 1.0.14 alone).
At 1.0.14 the route gains two shared files, which the Data Designs describe
(`dd d describe`) uses too: `common/describe-data-prep.js` (`loadDataPrepTasks`,
`attachTaskDrilldown`) and, for the task body, `common/shared.js` (`requireTaskBody` →
`fetchFullTask`); the drilldown itself is `applyTaskDrilldown` in `task-detail.js`.
The bodies of the five functions named above are unchanged from 1.0.12; what
`buildFieldDetail` resolves did change, through `findField` (item 3).

**Data Designs (CLI 1.0.14 and later).** `dd d describe --config-id <id>` is the same
three levels through the same functions (`designs/describe/index.js` calls
`loadDataPrepTasks`, `buildTaskOverviewRows`, `attachTaskDrilldown`), so items 1 to 3
below hold for it with `configId` where a template has `templateId`. Which describe
commands the mode serves is one table, `DESIGNER_DESCRIBES` in doc-lib; re-read both
handlers at each adoption and keep the table to the commands that still share the
functions. Measured on a sandbox (2026-11-28, four designs through the batch script):
the header's `modifiedByName` / `modifiedDateStr` arrive empty; every task row carries
`_fieldCount` and `_filterCount` as the string `"?"` (tenant-deps reads the two keys
by type only — a number or `"?"` marks a row whose field names are unknown) and
`_index`; the fingerprint hashes all three as it does a template's, on purpose (a
count that later becomes a number re-documents each design once — the safe direction).
The mode also makes ONE call of a different command per design, the row's `inbound`:
`dd d dependencies --config-id <id>` (`common/design-dependencies.js`: a GET of the
dependency-area list, then a POST of the design id with five areas at a time; no
static area list, so the command fails when the first request does). The script
resolves that command in the catalog and passes it through the read-only gate before
any spawn; `designInboundFromPayload` in doc-lib is the one reader of its payload
(`data.eligible`, `data.references[]`), and anything it does not recognise is a failed,
retryable capture. Re-derive at each adoption: the payload keys, the meaning of
`eligible: false` ("not materialized": unknown, never none — 13 of 20 designs on that
sandbox), and that the POST is still a query. The package's comments say the command
copies a Check Dependencies dialog on the Data Designer list; no such item was found
on that sandbox, so no shipped text sends a user to it.

1. **Template** `--template-id <id>`: `{result, data}`; `data` = the header scalars +
   `_taskCount` + `_tasks[]` (summary rows: `taskId taskName taskType _object _connType
   _parents _fieldCount _filterCount _groupByCount`; on 1.0.14 and later each row also
   carries `_index`, its 1-based position — `buildTaskOverviewRows` — which no reader
   consumes, but which is part of the payload the script fingerprints: a template
   documented on 1.0.12 reads as changed on its first describe on 1.0.14, so
   `--if-changed` re-documents it once and a half-finished composite starts over)
   + the 14 `_task*` tables EMPTY
   (`DESIGNER_TASK_TABLES` in doc-lib is that list as data; a closure fixture pins it).
   The script refuses the mode when `_taskCount` disagrees with the readable task ids.
2. **Task** `+ --task-id <t>`: on 1.0.12 and earlier the drilldown reads the task entry
   the template header already returned. On 1.0.14 and later it makes ONE MORE request,
   a GET of that task alone (the catalog's `task` endpoint on the command), and the
   command fails when that request fails or returns a body with no `id`, `taskId` or
   `queryInfo` — a failure the script reads as retryable, like any transport failure.
   Measured on the sandbox: the request answered on every task tried and the tables it
   feeds were equal, key for key and label for label, to the 1.0.12 binary's; a task
   call took 1.37 to 3.36 s on 1.0.14 against 1.3 to 1.8 s on 1.0.12 in that
   comparison (up to 3.5 s in the nine earlier calls). Either
   way the payload is `_tasks: []` and the tables populated per kind — extract
   (DetailRows incl. `Source` = `"<objectName> (<conn>)"`, ShowFields), join (DetailRows
   incl. `Fields (<srcTaskId>)` = `"<label>: f1, f2 (N)"`, JoinConditions,
   CriteriaConditions), freeForm (DetailRows incl. `Source Task`, ShowFields); pivot /
   union from source only until a tenant with one is seen. `_taskShowFields[]._field` is
   the DISPLAY label (`label || fieldAlias || fieldName`) plus one trailing `(KEY)`
   group for an aggregation or formula expression — `DESIGNER_FIELD_SUFFIX_KEYS` in
   doc-lib is that vocabulary (`aggregations.js` KNOWN_AGGS + `FormulaShowFieldUtil.js`
   DEFAULT_FUNCTIONS + `formula-structured-summary.js` STRUCTURED_KEYS + the
   `formula-renderer.js` `anonymous` / `CASE` wrappers); it only orders the two label
   spellings the script tries, so a missed key costs one extra spawn, never a failed
   template.
3. **Field** `+ --field <label>`: `_taskFieldDetail` `{_key, _value}` rows — `Field Name`
   (the system name) · `Display Name` · `Field Alias (output header)` · `Source Object`
   (`"Label (name)"` or bare) · `Connection` (type or id) · type / flags rows
   (`DESIGNER_FIELD_DETAIL_KEYS` in tenant-deps names the five the reader consumes).
   Resolves by label on extract, freeForm and join tasks. On 1.0.14 and later `--field`
   without `--task-id` (or `--task-name`) is refused where 1.0.12 ignored it; the script
   always sends the task id. Two facts here depend on the
   INSTALLED CLI, which can be older or newer than the pin, so each is stated per version
   (F-593; re-derived at the 1.0.14 adoption: the 1.0.14 halves are `findField` and
   `applyTaskDrilldown` in that package's `task-detail.js`, and were read live on one
   sandbox, 2026-11-27 — the sentence on stderr with exit 1, both spellings of an
   aggregated field resolving; the 1.0.12 halves are that package's
   `templates/describe/index.js`):
   - **Which spelling resolves.** On 1.0.12 and earlier the SUFFIX-STRIPPED spelling
     resolves and the full `"Label (MAX)"` spelling does not. On 1.0.14 and later the
     full `"Label (AGG)"` spelling resolves as well (the CLI's lookup also matches the
     label with its aggregation suffix). The script's two-spelling order is the same on
     every version; what changes on 1.0.14 is which attempt answers when the full
     label is the one sent (a suffix the vocabulary does not know is sent whole first).
   - **The refusal sentence.** On 1.0.12 and earlier:
     `No field found on task "<t>" matching: "<label>"`. On 1.0.14 and later:
     `No field found on this task matching: "<label>"` (the words the rules describe
     already printed on 1.0.12 — the doc-mode spawns only the template describe).
     `FIELD_NOT_FOUND` in
     `describe-batch.mjs` holds one row per wording and matches the WORDS, never the
     installed version.

   The script treats a refusal in either wording under every spelling as a PERMANENT
   gap (recorded on the item, never retried until the template changes, never
   blocking), anything else as retryable — so a wording the table does not hold reads
   as retryable and the entry stays failed, loudly: re-read the sentence in the
   package at every adoption and add its row. Duplicate labels on one task reach only
   the first field's detail.

The script gates the flag spellings against the catalog and the task count against the
payload before any spawn, so a changed grammar refuses loudly at the first designer
run of a new pin; the measured procedure and its tester arm live on the dev branch's
validation bank, not in the shipped plugin.
