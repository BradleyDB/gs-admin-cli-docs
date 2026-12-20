#!/usr/bin/env node
// ─────────────────────────────────────────────────────────────────────────────
// describe-batch.mjs — deterministic describe→doc→mark loop for one domain
//
// Two live E2E runs in a row saw the model improvise its own orchestration for
// this exact loop (with quoting, encoding, and .cmd-spawn bugs along the way).
// This is the sanctioned version: it selects the batch through manifest.mjs
// (same `next` semantics), runs the describes (several in flight on the
// long-lived CLI process: "Calls in flight" below), writes one structured doc
// per asset, and marks each entry as its doc lands, one entry at a time in
// batch order — so the docs on disk always equal the documented marks, an
// interruption leaves only the calls in flight to ask again, and bulk payloads
// never enter model context.
//
//   node describe-batch.mjs --manifest <slug>/_manifest.json --domain <d> \
//     [--command "gs-admin --json <ns> <describe-cmd> --id {id}"] \
//     --out-dir <slug>/<domain> [--limit N] [--statuses a,b] [--upgrade] \
//     [--keys-file <json-array-of-manifest-keys>] \
//     [--doc-mode raw|template|program|designer] [--if-changed] \
//     [--spawn-budget 30] [--merge-fields derived|full] [--timeout-ms 120000]
//     [--bin <path-to-gs-admin-js>]
//
// --keys-file (F-487) restricts the batch to the named manifest keys
// ("<domain>/<id>") — the selectable ones among them (same `next` predicate:
// pending/stale/failed, or --upgrade's stubs), in `next`'s order, the first
// --limit of them. A gap-fill that just registered a subset (power-list-gaps
// → upsert-batch --partial) documents ITS entries and nothing else the domain
// holds: a refresh without --document is detect-only for everything it did
// not register itself. `moreRemaining` then means "named keys still untried
// after this chunk" (plus the budget/auth early-stop cases), never the rest
// of the domain.
//
// Designer doc-mode (GP-B5 W9 — the default whenever the describe command
// resolves to the catalog's `data-designer templates describe` or, on CLI
// 1.0.14 and later, `data-designer designs describe` — a Data Design, the
// same payload with `configId` where a template has `templateId`; "template"
// below reads "template or design" — whatever the
// domain is called): the template describe alone carries summary task rows
// and no field names, so this mode describes in THREE levels per entry — the
// template, then one `--task-id` drilldown per task, then one `--field`
// detail per show-field label (labels derived from the drilldown's tables by
// doc-lib's designerTaskFieldLabels; a vocabulary-known aggregation suffix
// stripped at keying time, and on the CLI's not-found refusal the other
// spelling tried once) — and writes ONE composite doc (doc-lib
// renderDesignerDoc: the template payload with the drilldowns under `_kb`,
// T-3 v5). Both extra flags are appended to the recorded template's argv as
// literal tokens (no new placeholder; no shell) and their spellings are
// VERIFIED against the catalog's flag list for the resolved command before
// any spawn — a future CLI rename fails here, loudly; the template's own
// `_taskCount` is checked against the readable task ids the same way (a
// renamed task row would otherwise read as an empty, "complete" composite).
// Cost is bounded per INVOCATION, not per template: `--spawn-budget N`
// (default 30 — 40–75 s at the measured 1.35–2.5 s per spawn on two tenants
// (the higher figure went through the capture helper's own node startup);
// re-priced at the 1.0.14 adoption, where every drilldown makes one more
// request: 2.3–2.6 s per spawn over two whole runs on one sandbox (59 spawns
// in 138 s, 18 in 46 s), so 70–77 s for a full budget — still
// under the harness's ~2-minute shell timeout; those are the SPAWN route's
// figures; through the long-lived process a full budget of 30 calls took 27 s
// on average and 46 s at most (several dozen invocations over Data Designs
// at 0.9 s a call, one sandbox, 2026-12-10); floor 2) counts every
// CLI CALL on either route (the flag keeps its spawn-era name), template
// describes included; the composite doc is REWRITTEN as every call lands, so
// an interruption loses only the calls in flight — the per-asset guarantee
// above, one level down. When the budget runs out mid-entry the doc on disk says
// INCOMPLETE, the entry keeps its status (nothing is marked; the one
// exception, bus F-602: an entry this run took at status documented outside
// --upgrade is marked stale, since no ordinary run selects documented), the summary
// reports budgetExhausted + moreRemaining, and the next invocation resumes:
// it re-runs the template describe, reads the doc's `_kb`, skips items
// already ok, retries RETRYABLE failures, and restarts the template when its
// fingerprint or task-id set changed. A field the CLI refuses with its own
// not-found sentence under EVERY spelling is a PERMANENT gap: recorded on the
// item, never retried until the template changes, and never blocking — the
// entry is marked documented with the gap stated in the doc's provenance
// line and per row in the deps report. A retryable failure (timeout,
// transport, unexpected output) marks the entry failed (doc kept on disk,
// doc_path recorded) so `next` retries it under the skill's stop rule.
// Merge tasks (owner rulings R17 and R24 of the one-process-describe program;
// bus F-624 part 2): a merge (join) task only keeps fields of the tasks it
// joins, so with `--merge-fields derived`, the default, its fields are NOT
// asked one by one: each is recorded `derived`, naming the source task its
// `Fields (<task>)` row names, at no call, and tenant-deps rebuilds the row from
// that source task's own detail (what is lost: a new output name or display
// name the merge itself gives a field; the report's caveat says so).
// `--merge-fields full` asks every one, as earlier versions did: on a composite
// that took some from their source tasks it asks only those (resume), and
// --if-changed does not skip such a composite in that mode. A field asked once
// is never turned back into a derived one. Fetch, union, transform and pivot
// tasks are asked field by field in both modes.
// --if-changed in this mode skips only when the on-disk doc is a COMPLETE
// composite — summary-only docs from earlier plugin versions upgrade on any
// re-run. The summary's `drilldowns` block counts THIS RUN's spawns and item
// outcomes only; whole-composite totals are in each doc's provenance line.
//
// Content fingerprints: every successful describe with parseable JSON records
// a canonicalFingerprint of the payload (doc-lib.mjs — volatile modified/
// updated keys and the per-call fields build/fingerprint-judge.mjs measured
// dropped, F-611; a rule's two run dates dropped too, F-614: a rule that only
// ran is skipped as unchanged) on the documented mark, via manifest.mjs mark
// --fingerprint. --if-changed uses it as a re-document gate: when an entry
// has a recorded fingerprint, its recorded doc file still exists on disk,
// and the fresh payload fingerprints equal, the doc write is SKIPPED and the
// entry is marked documented with no --depth and no --doc-path (mark keeps
// existing values when omitted — passing --depth full would silently promote
// metadata-era entries out of the --upgrade queue); the summary counts
// skippedUnchanged and lists unchangedKeys. A different or missing recorded
// fingerprint (legacy/pending entries) — or a missing doc file (an operator
// deleted it to force regeneration) — documents normally, so the flag is
// safe on any re-document invocation. Do NOT pass it on a deliberate
// re-render in a different doc format (a --doc-mode conversion, e.g.
// regenerating raw program docs compact): the fingerprint sees unchanged
// tenant content and would skip the conversion. The gate detects content
// change from ONE describe per entry — it saves the doc write and the
// doc-churn, not the describe call itself.
//
// Rule schedules (bus F-623; owner rulings R14, R33 and R34 of the
// one-process-describe program). When the describe command resolves to a
// row of doc-lib's RULE_SCHEDULE_READS (`re r describe`), every rule whose
// describe in this run SUCCEEDED and is not a Power List gets one more call,
// `re r schedules --id <id>` — gated on its own resolution like the
// designer's dependency check, asked as its describe settles so both calls of
// an entry overlap with the rest. A deleted rule answers that read with an
// empty list, so it is never asked without a describe that succeeded. The
// answer's canonicalFingerprint is recorded BESIDE the content fingerprint
// (mark --schedule-fingerprint), never inside it (frozen contract C-4), and
// --if-changed skips a rule only when both match: a schedule change is an
// edit, a run is not, and an entry with no schedule recorded (documented
// before this) is documented once. A failed or unreadable schedules answer
// fails the ENTRY (no doc written on no evidence); a dead token stops the run.
// Every raw doc whose payload carries a row of doc-lib's RUN_STATE_FIELDS (a
// rule, a rule chain) gets the run snapshot section between its bullets and
// its JSON (renderRunSnapshot; the read date is the provenance line's). The
// summary's ADDITIVE `schedulesRead` (present only when the read applies)
// counts the rules whose schedules were read and accepted. A rule whose
// schedule changed while nothing listed it stale is found by
// scripts/schedule-check.mjs (refresh step 3c), which marks it stale.
//
// {id} / {name} tokens in --command are substituted per entry as real argv —
// no shell is ever involved, so pipes and spaces in asset names are safe, and
// the Windows .cmd-shim ENOENT trap never applies (the CLI's JS entry is
// resolved and run with this same node).
//
// --command may be omitted when the domain's index recorded a describe-command
// template (manifest.mjs upsert-batch --describe-command, stored in
// domains_indexed[domain].describeCommand): the recorded template is used as
// the default. An explicit --command always wins, and the read-only
// fail-closed catalog gate below validates the recorded command exactly as it
// would an explicit one — a recorded mutating or unknown command is refused
// the same way. Domains with no recording require --command, as before.
//
// The describe identifier is always {id} — the manifest is keyed by it. {name}
// substitutes the display label and is only for commands that address by label
// (e.g. sc measures --name). dm objects therefore take --name {id}, not
// --name {name}.
//
// Doc modes: "raw" (default) writes the step-2 structured doc with the full
// describe JSON embedded. "template" — the default when --domain is
// journey-email-templates — renders the compact email-template doc instead
// (metadata + plain-text body via doc-lib.mjs, shared with template-doc.mjs;
// the ~50 KB HTML rendering never lands in a doc). "program" — the default
// when --domain is journey — renders the compact program doc (semantic
// skeleton with flow-canvas geometry dropped via doc-lib.mjs, shared with
// program-doc.mjs; a raw ~287 KB payload never lands in a doc). Selection,
// sequential describes, marking, and retry behave identically in all modes.
//
// Safety: the embedded command is inside a quoted argument, so the mutation
// guard hook cannot see it. This script therefore gates the command itself,
// fail-closed. The command must resolve in the catalog and clear four checks:
// catalog-mutating commands are refused; commands on hooks/ask-overrides.json
// (verified upstream mislabels) are refused outright, without honoring the
// override's safe-mode exemption; the resolved action must be a describe-shaped
// read verb; and no PUT/DELETE/PATCH endpoint may be declared. The catalog's
// `mutating` flag on its own is still NOT read-only enforcement: upstream
// closed the mislabeled-writer class at CLI 1.0.8 (0 non-mutating commands
// declare PUT/DELETE/PATCH; the 22 non-mutating POSTs are read-shaped), but
// the verb and endpoint checks are kept as the forward guard — they refuse a
// FUTURE mislabel independent of the catalog's word, and the override check
// keeps working the moment the (currently empty) list gains an entry. Anything
// else: run it directly, where the guard can arbitrate. Exactly one plain
// command is allowed (no pipes/chains/redirects).
//
// How the CLI is called (AGENTS.md tenet 8). Every describe this script makes
// — the top-level describe, the designer mode's task and field drilldowns, a
// design's dependency check — goes through doc-lib's CLI transport
// (makeCliTransport), which has two routes:
//   process (the default)  ONE long-lived `gs-admin --mcp` child for the whole
//     run, spoken to over stdio: a describe is a tool call, with no CLI start;
//   spawn    one CLI process per describe, as this script always ran them.
// The environment variable GS_SUPERADMIN_CLI_ROUTE picks: `process` (also
// when unset) or `spawn`; any other value is refused before anything is
// selected. It is the rollback, and needs no plugin release: set it in the
// shell, or in the workspace's .claude/settings.json `env` block.
// What the route does NOT change: the gate (Safety, above — the transport
// runs only a command that gate admitted, on either route), selection,
// doc-then-mark per asset, the designer call budget, both within-run aborts,
// the exit codes. manifest.mjs is still one child process per verb. There is
// one CLI START at a time on both routes: parallel CLI processes lose the
// stored token (measured on CLI 1.0.14, 2026-12-09: 1 to 4 of every 24
// parallel spawns failed with "No stored token found" under a valid token).
//
// Calls in flight (owner rulings R16 and R25 of the one-process-describe
// program; bus F-624). On the long-lived process several calls overlap, as
// many as GS_SUPERADMIN_DESCRIBE_OVERLAP says: 1 to 8, the default 4 when
// unset, anything else refused before anything is selected. It is this
// script's own setting, separate from the engagement pull's
// GS_SUPERADMIN_CLI_OVERLAP, and set the same way as the route switch. 1 is
// one call at a time, exactly as before. How:
//   - the top-level describes are asked for AHEAD of the entry being written
//     (up to that many in flight), but each answer is taken, written and
//     marked in batch order, one entry at a time, so the docs on disk always
//     equal the documented marks and they are always the first entries of
//     the batch; a stop (an abort, the budget, a kill) leaves the calls asked
//     ahead unanswered or unread, and marks nothing for them — the next run
//     asks again;
//   - in designer mode the entries go one at a time and the calls INSIDE an
//     entry overlap: its task drilldowns and field details, in the order a
//     one-at-a-time run makes them, a field's call starting once its task's
//     drilldown has landed; the composite is rewritten as each call lands,
//     and no call starts past the budget;
//   - a run that spawns (the switch on spawn, or a fallback) asks for nothing
//     ahead: one CLI start at a time.
// A call that times out with others in flight ends the process: the call
// that timed out fails as a timeout, every other call in flight is sent again
// once on a fresh process (doc-lib's transport, "With several calls in
// flight"); the summary's cliRoute counts those in `resent`. Measured on this
// code at CLI 1.0.14 (2026-12-19, whole runs with the manifest marks, the same
// marks and fingerprints at every setting): 500 production rules took 134 s one
// at a time, 56 s at 4 and 55 s at 8 (writing and marking each asset in order,
// about 0.1 s each, is then the limit); 4 sandbox Data Designs took 178 s, 67 s
// and 50 s. The default of 4 is the owner's ruling on those figures (R27).
// On the process route the run's FIRST describe is still an ordinary spawn —
// which keeps the CLI's outdated-version block in force; in `--mcp` mode that
// check only warns — and is then asked again through the process. Once one CLI
// start has run past that check, every later start skips it (about 0.35 s each:
// the long-lived process, a restart, every spawn after a fallback; owner ruling
// R18, doc-lib's transport says how). Equal
// answers (per-call fields dropped, the --if-changed fingerprint's own
// definition) put the rest of the run on the process. If they differ, or the
// process will not start or fails that call, the WHOLE run spawns, and the
// summary and one stderr line say why. The route never changes mid-run after
// that: a call that times out costs the process and the next call starts a
// fresh one; a process that dies fails the call in flight the same way. Each
// is one failed entry (or one failed drilldown), exactly as a failed spawn
// is. A command the process cannot carry — a global flag other than --json
// (`--fields`, `--format`), a flag value that starts with a dash — is spawned
// for that call alone.
// A failed describe's recorded reason starts `exit <n>: ` (then the CLI's own
// `Error: `) when a spawn failed and `CLI error: ` when the long-lived process
// answered with an error; the CLI's sentence follows either lead, and the two
// classifiers below (the re-login sentence, the field-not-found refusal) read
// the sentence. Both sentences were read on both routes on a sandbox at CLI
// 1.0.14 (2026-12-10).
// Pace, measured on one sandbox at CLI 1.0.14 (2026-12-10, a deep ingest of
// several thousand assets through the process in chunks of 100, whole-run
// wall time, the manifest marks included): 0.25–0.31 s per asset in every
// single-call domain (rules, email templates, reports, objects, dropdowns,
// journey programs), 0.71 s per asset in the slowest chunk, about 29 minutes
// in all. By spawn the same day, the first 100 assets of five of those
// domains: 1.47–1.59 s per asset. A designer drilldown call costs the server most of
// a second either way, so it gains less: 0.8 s per call for templates and
// 0.9 s for Data Designs through the process, against about 2.5 s by spawn.
// A run of one or two calls gains nothing (its first describe is made twice).
// The summary's ADDITIVE `cliRoute` field:
//   { requested, ran, fellBack, fallbackWhy, calls: { spawn, process }, processStarts, overlap, resent }
// `requested` is the switch's value; `ran` the route the run settled on (null
// when no call settled it: nothing was selected, or every call failed its
// spawn or could only be spawned; "spawn" from the start when the switch asks
// for the spawn route — requested "spawn" is never a fallback, bus F-633;
// the skills read all of this by setup Phase 5's one rule); `fellBack` true with `fallbackWhy` when a
// run asked for the process and spawned instead; `calls` the CLI calls per
// route, the run's first call counted once on each; `processStarts` the
// long-lived processes started, restarts included; `overlap` the calls the
// run let overlap (1 on a run that spawned); `resent` the calls sent once
// more after the process was ended under them.
//
// Output: one JSON summary on stdout (including `domainProgress`, the domain's
// documented/total counts after the batch). Non-zero exit + stderr message on
// error.
//
// Within-run abort (issue #13, F-458): two ways a run stops before its batch
// is exhausted, both reported as ONE additive summary field —
//   `aborted: { reason: "consecutive-failures" | "auth", after: <n>, lastError }`
// — ABSENT on a run that did not abort (the setup skill branches on the one
// field; `budgetExhausted`, `moreRemaining` and `failures` keep their shapes
// and meanings, and this is a contract: never remove or re-type them).
// `after` is the number of entries this run ATTEMPTED, the aborting one
// included — per top-level entry, never per drilldown spawn. Exit stays 0:
// the run completed and its summary is honest; `moreRemaining` reads true.
//   "consecutive-failures" — CONSECUTIVE_FAILURE_LIMIT entries in a row ended
//     in a `failed` mark (every markFailed class: a failed or timed-out
//     spawn, unexpected output, a renderer refusal, a missing {name}; a
//     designer entry counts ONCE whatever its drilldown count). A documented
//     or skipped-unchanged entry resets the count; a PERMANENT designer field
//     gap never marks failed and so never counts; budget exhaustion is not a
//     failure. The marks already written stand exactly as written (they were
//     real describe failures) — the loop stops so a dead describeCommand or a
//     wrong id field costs five spawns, not the whole asset list. The limit
//     is a constant, not a flag (ruled 2026-09-14: the issue's number, high
//     enough that a handful of broken assets in a healthy domain never trips
//     it). The skill's BETWEEN-invocation stop rule is unchanged.
//   "auth" — the CLI could not obtain a bearer token. Every describe after
//     that fails identically until the user logs in, so the FIRST sighting
//     aborts and NOTHING is marked: the in-flight entry keeps its status,
//     like the budget-exhaustion path. `failed` means "the CLI could not
//     describe this asset", never "the run ended while this asset was in
//     flight" (F-458: 17 healthy assets carried that wrong durable state).
//     Classified only inside the failure branch — non-zero exit or spawn
//     error; the CLI's shared handler (dist/commands/base.js,
//     BaseCommand.catch) writes `Error: <message>` to stderr and exits 1 for
//     every thrown error, so a successful describe is never reclassified by
//     its stderr (ruled 2026-09-14) — by the CLI's own re-login instruction
//     on stderr or stdout: doc-lib's isAuthDeath (shared with capture.mjs,
//     the other script that spawns this CLI). `domainProgress` is re-read
//     at an abort so the summary's counts include the aborting entry's mark.
//
// While the batch runs, a stderr progress line is emitted every few
// describes (`[describe-batch] 45/120 in batch — domain 380/473 documented`)
// so long chunks are never silent. On --upgrade runs the depth is the metric,
// not the status — metadata stubs already count as documented, so
// documented/total would read N/N from the first chunk and never move:
// `domainProgress` reports { full, metadata, failed, total } instead and the
// progress line shows full/total (`… — domain 380/473 full`). Progress reads
// are best-effort: a failed read drops the domain part of the line, never the
// batch.
// Zero dependencies — Node built-ins only.
// ─────────────────────────────────────────────────────────────────────────────
import { writeFileSync, mkdirSync, existsSync, readFileSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import {
  canonicalFingerprint, docNameClaimer, renderTemplateDoc, renderProgramDoc, renderRawDescribeDoc,
  renderDesignerDoc, designerDocProgress, designerDrilldownStats, designerTaskFieldLabels, splitTrailingGroup,
  parseDocJson, normalizeText, writeFileAtomicSync,
  RULE_SCHEDULE_READS, POWER_LIST_RULE_TYPE, ruleSchedulesFromPayload, renderRunSnapshot,
  readJsonFile, makeCliHelpers, findWorkspaceCatalog, makeCommandResolver,
  assertReadOnlyCommand, assertPlainGsAdminCommand, resolveCliArgv, resolveCliRoute, resolveDescribeOverlap, makeCliTransport, isDescribeRead, isAuthDeath, docPathFor, DESCRIBE_NONE, RECORDED_LANES, DESIGNER_DESCRIBES, designInboundFromPayload } from "./doc-lib.mjs";
// R18's link classification, the one home: the template doc's link-tracking
// reading (R19, TPL-1) leaves system links out with it; doc-lib takes it as an
// argument because it imports nothing local.
import { NON_CONTENT_LINK_RULES } from "./engagement-query.mjs";

const here = dirname(fileURLToPath(import.meta.url));
const MANIFEST_SCRIPT = join(here, "manifest.mjs");

const argv = process.argv.slice(2);
// Shared argv helpers (F-238) — the F-165/F-171 last-token rule lives in
// doc-lib now (the email-report gap-fill fences pass `--limit <budget>` last
// to BOTH this script and manifest.mjs, so both need it). Booleans here are
// read with argv.includes, never opt().
const { opt, fail } = makeCliHelpers("describe-batch.mjs", argv);
const printable = (v, cap) =>
  String(v).replace(/[^\x20-\x7E]/g, " ").replace(/\s+/g, " ").trim().slice(0, cap);

// Minimal shell word-split — keep in sync with the copy in gs-admin-guard.mjs.
function shellWords(s) {
  const out = [];
  let cur = "", q = null;
  for (const c of s) {
    if (q) { if (c === q) q = null; else cur += c; }
    else if (c === '"' || c === "'") q = c;
    else if (/\s/.test(c)) { if (cur) { out.push(cur); cur = ""; } }
    else cur += c;
  }
  if (cur) out.push(cur);
  return out;
}

const manifestPath = opt("--manifest");
const domain = opt("--domain");
const outDir = opt("--out-dir");
if (!manifestPath || !domain || !outDir) {
  fail("required: --manifest <path> --domain <ns> --out-dir <dir> [--command \"gs-admin … {id}\"]");
}
// Command template: explicit --command wins; otherwise fall back to the
// describe-command the domain's index recorded (manifest.mjs upsert-batch
// --describe-command). The manifest is read directly but read-only — mutating
// verbs stay in manifest.mjs — and the recorded string goes through the exact
// same parsing and fail-closed catalog gate below as an explicit --command.
let template = opt("--command");
let commandSource = "explicit";
if (!template) {
  let recorded = null;
  try {
    const m = readJsonFile(resolve(manifestPath)); // BOM-tolerant (doc-lib, F-118)
    recorded = m.domains_indexed?.[domain];
  } catch (e) {
    // A bad --manifest path must not masquerade as a missing recording — the
    // real problem is upstream of any --command choice.
    fail(`cannot read manifest ${manifestPath} (${e?.message ?? String(e)}) — fix --manifest before --command`);
  }
  const recordedCmd =
    recorded && typeof recorded === "object" && typeof recorded.describeCommand === "string"
      ? recorded.describeCommand
      : null;
  if (recordedCmd === DESCRIBE_NONE) {
    // The recording is the operator's DECISION that this domain has no usable
    // per-item describe (gate-3 review round, F-346) — a list-only domain.
    // Running it as a template would spawn the literal word; refuse instead.
    fail(
      `domain ${domain} is recorded as list-only (--describe-command ${DESCRIBE_NONE}): its stubs are complete docs ` +
        `and there is nothing to describe. To describe it anyway, pass --command explicitly, or re-record a ` +
        `real template with manifest.mjs upsert-batch --describe-command "gs-admin --json <ns> <describe-cmd> --id {id}"`
    );
  } else if (recordedCmd) {
    template = recordedCmd;
    commandSource = "recorded";
  } else {
    fail(
      `--command is required — domain ${domain} has no describe-command recorded in the manifest. ` +
        `Pass --command, or record one at index time: manifest.mjs upsert-batch --describe-command ` +
        `"gs-admin --json <ns> <describe-cmd> --id {id}" (or --describe-command ${DESCRIBE_NONE} if the ` +
        `domain has no usable per-item describe)`
    );
  }
}
// 0 is valid and selects nothing: the email-report gap-fill fences feed the SAME
// computed budget placeholder to manifest.mjs mark --limit and to this script, and
// mark accepts 0 — so a zero budget must be a bounded no-op here too, not a usage
// error the skill would need conditional logic around (F-170).
const limit = Number.parseInt(opt("--limit", "25"), 10);
if (!Number.isFinite(limit) || limit < 0) fail("--limit must be a non-negative integer");
const timeoutMs = Number.parseInt(opt("--timeout-ms", "120000"), 10);
if (!Number.isFinite(timeoutMs) || timeoutMs < 1000) fail("--timeout-ms must be ≥ 1000");
const upgrade = argv.includes("--upgrade");
const ifChanged = argv.includes("--if-changed");
const statuses = opt("--statuses"); // passed through to `next` when given
// --keys-file (F-487): the batch is the selectable entries among these keys
const keysFileOpt = opt("--keys-file");
let keySet = null;
if (keysFileOpt !== undefined) {
  let keys;
  try {
    keys = readJsonFile(resolve(keysFileOpt)); // BOM-tolerant (doc-lib, F-118)
  } catch (e) {
    fail(`--keys-file ${keysFileOpt}: ${e?.message ?? e}`);
  }
  if (!Array.isArray(keys) || keys.some((k) => typeof k !== "string" || !k.includes("/")))
    fail(`--keys-file must be a JSON array of manifest keys ("<domain>/<id>"), got ${Array.isArray(keys) ? "an array with a non-key entry" : typeof keys}`);
  keySet = new Set(keys);
}
// Email-template payloads must never land in a doc as raw JSON (~50 KB of
// entity-escaped HTML apiece) — that domain defaults to the compact renderer.
// Journey-program payloads are worse (~287 KB of mostly flow-canvas geometry)
// — the journey domain defaults to the compact program renderer the same way.
const TEMPLATE_DOMAIN = RECORDED_LANES.templates.folder; // the no-recording fallback names come from doc-lib's one lane table
const PROGRAM_DOMAIN = RECORDED_LANES.journey.folder;
// The designer composite (header comment) is keyed on the RESOLVED CATALOG
// COMMAND, not on a workspace folder slug: whatever the domain is called, a
// describe that resolves to one of doc-lib's DESIGNER_DESCRIBES paths —
// `data-designer templates describe`, and from CLI 1.0.14 `data-designer
// designs describe`, the same three-level describe with `configId` for
// `templateId` (CP-7) — is the three-level describe (tenet 6 — the catalog
// decides; W9 review round). The default doc-mode is therefore settled after
// the gate below; the table's one home is doc-lib, so tenant-deps reads the
// asset id through the same rows.
const docModeOpt = opt("--doc-mode");
if (docModeOpt !== undefined && !["raw", "template", "program", "designer"].includes(docModeOpt)) {
  fail('--doc-mode must be "raw", "template", "program", or "designer"');
}
// The drilldown flag spellings (CLI 1.0.8 and 1.0.9: `dd t describe --task-id <t>` and
// `--field <label>`). Data, not grammar: verified against the catalog below.
const DESIGNER_FLAGS = { task: "--task-id", field: "--field" };

// ── Parse and validate the command template ──────────────────────────────────
// First-token gs-admin match (launcher-suffix-tolerant, F-120) + shell-operator
// refusals are the shared assertPlainGsAdminCommand in doc-lib (review round,
// B5 W4 — capture.mjs is the sibling caller; the copied blocks had already
// drifted from the guard's superset operator list, which the shared helper
// now carries).
const tokens = shellWords(template);
if (!tokens.length) fail("--command is empty");
assertPlainGsAdminCommand({
  tokens, fail, printable,
  commandNoun: "--command",
  captureHint: "The script captures stdout itself.",
});
if (!tokens.includes("{id}") && !tokens.includes("{name}")) {
  fail("--command must contain an {id} or {name} placeholder token");
}

// ── Read-only enforcement against the catalog (fail-closed) ─────────────────
// Catalog search + command resolution are the shared doc-lib helpers (F-232):
// walk up to the FIRST directory containing .gs-superadmin (here from the
// manifest dir; the hook walks from cwd), try that one workspace catalog,
// then the bundle; token/alias/longest-prefix matching in makeCommandResolver.
// domain-candidates.mjs imports the same pair; the guard hook keeps its own
// deliberately self-contained copy (no-import tenet) with a comment naming
// doc-lib.
const catalog = findWorkspaceCatalog(dirname(resolve(manifestPath)), join(here, "..", "reference", "catalog.json"));
if (!catalog) fail("no catalog found (workspace or bundled) — cannot verify the command is read-only; refusing");

const { cmd: matched, rest } = makeCommandResolver(catalog).resolveTokens(tokens.slice(1));

// The gate itself (five fail-closed checks: unresolved, catalog-mutating,
// ask-override match refused outright, positive read-shape constraint,
// PUT/DELETE/PATCH endpoint) is the shared assertReadOnlyCommand in doc-lib
// (B5 W4/DS-17 hoist — capture.mjs is the second spawn-capable script; a
// copied gate would re-open the F-284 sibling class on a safety surface).
// This suite's fixtures pinned every refusal message BEFORE the hoist and
// still pin them through it (A-6). What stays HERE is this script's POLICY —
// the describe-shaped read predicate:
//
// The predicate is doc-lib's isDescribeRead (F-456): a describe-shaped
// actionKey admits on its own merits (`cn chain` is describe-job-chain — its
// path ends in a noun and the old trailing-word test refused it, and capture
// with it), the trailing word admits on the describe shape or the shared
// exact-name allowlist (READ_VERB_EXACT — its rationale, the audited
// catalog-version stamp, and the adoption-time re-audit tripwire live in
// doc-lib; review round, B5 W4: two copies meant the tripwire pinned only
// one), and a hand-trimmed catalog with no actionKey decides on the word
// alone. Everything else is refused; the shared gate's endpoint check still
// backstops any future write that happens to be named `get`.
assertReadOnlyCommand({
  matched, rest, argv: tokens.slice(1), hooksDir: join(here, "..", "hooks"), fail, printable,
  isRead: isDescribeRead,
  shapeNoun: "a describe-shaped read",
  runsNoun: "read-only describes",
});
// Doc-mode: explicit flag wins; else the compact modes by what the domain was
// RECORDED from (F-429: the folder name is per-workspace data — a journey
// domain named otherwise still holds program payloads), with the literal
// names as the no-recording fallback; the designer composite by the RESOLVED
// command; raw otherwise.
let recordedListPath = null;
try {
  const lc = readJsonFile(resolve(manifestPath)).domains_indexed?.[domain]?.listCommand;
  if (typeof lc === "string") recordedListPath = makeCommandResolver(catalog).resolveLine(lc)?.path ?? null;
} catch { /* an unreadable manifest already failed above, or has no recording to read */ }
// The resolved command's row of the designer table, or null. Object.hasOwn:
// the path is catalog data, never a prototype key.
const designerDescribe = typeof matched?.path === "string" && Object.hasOwn(DESIGNER_DESCRIBES, matched.path) ? DESIGNER_DESCRIBES[matched.path] : null;
// What the provenance line and this mode's messages call the described asset.
// An explicit --doc-mode designer on a command outside the table keeps the
// original wording.
const DESIGNER_NOUN = designerDescribe?.noun ?? "template";
const docMode =
  docModeOpt ??
  (recordedListPath === RECORDED_LANES.templates.path || domain === TEMPLATE_DOMAIN
    ? "template"
    : recordedListPath === RECORDED_LANES.journey.path || domain === PROGRAM_DOMAIN
      ? "program"
      : designerDescribe
        ? "designer"
        : "raw");
// The per-invocation spawn budget is a designer-mode control only — in every
// other mode one entry is one spawn and --limit already bounds the run. Floor
// 2: a fresh entry needs its template describe plus at least one drilldown to
// make progress, so a budget of 1 would spend one spawn per invocation forever
// (W9 review round).
const spawnBudgetOpt = opt("--spawn-budget");
if (spawnBudgetOpt !== undefined && docMode !== "designer") fail("--spawn-budget applies only to the designer doc-mode");
const spawnBudget = Number.parseInt(spawnBudgetOpt ?? "30", 10);
if (!Number.isFinite(spawnBudget) || spawnBudget < 2) fail("--spawn-budget must be an integer of at least 2 (one template describe plus one drilldown)");
// How a MERGE (join) task's fields are documented (owner rulings R17 and R24 of
// the one-process-describe program; header "Merge tasks"): `derived`, the
// default, asks no per-field call for them; `full` asks each one, as every
// earlier version did. Designer mode only, like the budget.
const mergeFieldsOpt = opt("--merge-fields");
if (mergeFieldsOpt !== undefined && docMode !== "designer") fail("--merge-fields applies only to the designer doc-mode");
const mergeFields = mergeFieldsOpt ?? "derived";
if (mergeFields !== "derived" && mergeFields !== "full") fail('--merge-fields must be "derived" (the default: a merge task\'s fields are taken from its source tasks) or "full" (each field asked, as before)');
// Designer mode appends the drilldown flags to THIS command's argv, so the
// resolved catalog command must declare both spellings (tenet 6: the catalog
// decides whether the drilldown is runnable at this pin). The appended pair
// resolves to the same command — `--task-id <t>` / `--field <l>` are rest
// tokens — so the gate verdict above covers every spawn this mode makes.
if (docMode === "designer") {
  const declared = new Set((Array.isArray(matched?.flags) ? matched.flags : []).map((f) => String(f?.flag ?? "").split(/\s+/)[0]));
  const missing = Object.values(DESIGNER_FLAGS).filter((f) => !declared.has(f));
  if (missing.length)
    fail(
      `designer doc-mode needs the resolved command (${matched?.path ?? "?"}) to declare ${missing.join(" and ")} — ` +
        `the catalog declares [${[...declared].join(", ")}]. The per-task / per-field drilldown grammar changed at this CLI ` +
        `pin: re-derive it from the routed handler (MAINTAINERS.md "Designer drilldown grammar") before documenting data designers.`
    );
}
// A Data Design's dependency check (CP-7 e, the owner's ruling 2026-11-28:
// ingest per design): the designer table names the sibling read for this
// command, and it is a DIFFERENT catalog command — so it passes the same
// read-only gate on its own resolution before any spawn (admitted by doc-lib's
// READ_VERB_EXACT, where its rationale lives), and its id flag is verified
// against the catalog like the drilldown flags. A catalog that cannot resolve
// it refuses here, loudly — never a design documented with the check silently
// left out.
/** @type {((id: string) => string[]) | null} */
let inboundArgv = null;
if (docMode === "designer" && designerDescribe && "inbound" in designerDescribe) {
  const ib = designerDescribe.inbound;
  const pathTokens = ib.path.split(" ");
  const res = makeCommandResolver(catalog).resolveTokens(["--json", ...pathTokens, ib.idFlag, "{id}"]);
  assertReadOnlyCommand({
    matched: res.cmd, rest: res.rest, argv: ["--json", ...pathTokens, ib.idFlag, "{id}"], hooksDir: join(here, "..", "hooks"), fail, printable,
    isRead: isDescribeRead,
    shapeNoun: "a describe-shaped read",
    runsNoun: "read-only describes",
  });
  const declaredIb = new Set((Array.isArray(res.cmd?.flags) ? res.cmd.flags : []).map((f) => String(f?.flag ?? "").split(/\s+/)[0]));
  if (res.cmd?.path !== ib.path || !declaredIb.has(ib.idFlag))
    fail(
      `designer doc-mode reads a design's dependents through "${ib.path} ${ib.idFlag} <id>", and the catalog ` +
        `${res.cmd?.path !== ib.path ? `resolves that to ${res.cmd?.path ?? "nothing"}` : `declares [${[...declaredIb].join(", ")}] for it`} — ` +
        `the command changed at this CLI pin: re-derive it (MAINTAINERS.md "Designer drilldown grammar") before documenting Data Designs.`
    );
  // The call goes under the same global flags as the describe it accompanies:
  // everything the recorded command carries before its command path leads this
  // argv too (a flag that changes the tenant, `--base-url`, is refused by the
  // gate above since bus F-641, so the check always reaches the tenant the
  // describe did). The path starts at the first non-flag word the resolver
  // read (`rest[0]`).
  const all = tokens.slice(1);
  const pathStart = rest.length ? all.indexOf(rest[0]) : -1;
  const globals = pathStart > 0 ? all.slice(0, pathStart) : [];
  const lead = globals.includes("--json") ? globals : ["--json", ...globals];
  inboundArgv = (id) => [...lead, ...pathTokens, ib.idFlag, id];
}

// A rule's schedules (bus F-623; owner ruling R14 of the one-process-describe
// program: capture each rule's schedule into the knowledge base). The resolved
// command's row of doc-lib's RULE_SCHEDULE_READS names the sibling read — a
// DIFFERENT catalog command, so it passes the same read-only gate on its own
// resolution before any call, and its id flag is verified against the catalog,
// exactly as the designer's dependency check above. One more call per rule,
// asked only after the rule's describe in the same run succeeded (a deleted
// rule answers the schedules read with an empty list, which would read as "no
// schedule") and never for a Power List (doc-lib POWER_LIST_RULE_TYPE says
// why). Its answer is fingerprinted BESIDE the content fingerprint (mark
// --schedule-fingerprint), never inside it (frozen contract C-4): a schedule
// change re-documents the rule under --if-changed, and adding the read does not
// move any content fingerprint. Raw doc-mode only (a rule doc is a raw doc).
/** @type {((id: string) => string[]) | null} */
let scheduleArgv = null;
const scheduleRead = docMode === "raw" && typeof matched?.path === "string" && Object.hasOwn(RULE_SCHEDULE_READS, matched.path) ? RULE_SCHEDULE_READS[matched.path] : null;
if (scheduleRead) {
  const pathTokens = scheduleRead.path.split(" ");
  const probe = ["--json", ...pathTokens, scheduleRead.idFlag, "{id}"];
  const res = makeCommandResolver(catalog).resolveTokens(probe);
  assertReadOnlyCommand({
    matched: res.cmd, rest: res.rest, argv: probe, hooksDir: join(here, "..", "hooks"), fail, printable,
    isRead: isDescribeRead,
    shapeNoun: "a describe-shaped read",
    runsNoun: "read-only describes",
  });
  const declared = new Set((Array.isArray(res.cmd?.flags) ? res.cmd.flags : []).map((f) => String(f?.flag ?? "").split(/\s+/)[0]));
  if (res.cmd?.path !== scheduleRead.path || !declared.has(scheduleRead.idFlag))
    fail(
      `a rule describe reads the rule's schedules through "${scheduleRead.path} ${scheduleRead.idFlag} <id>", and the catalog ` +
        `${res.cmd?.path !== scheduleRead.path ? `resolves that to ${res.cmd?.path ?? "nothing"}` : `declares [${[...declared].join(", ")}] for it`} — ` +
        `the command changed at this CLI pin: re-derive doc-lib's RULE_SCHEDULE_READS before documenting rules.`
    );
  // Under the same global flags as the describe it accompanies (the designer
  // dependency check's rule above, for the same reason).
  const all = tokens.slice(1);
  const pathStart = rest.length ? all.indexOf(rest[0]) : -1;
  const globals = pathStart > 0 ? all.slice(0, pathStart) : [];
  const lead = globals.includes("--json") ? globals : ["--json", ...globals];
  scheduleArgv = (id) => [...lead, ...pathTokens, scheduleRead.idFlag, id];
}
// A rule in a chain names its chain; the snapshot points at that chain's doc
// when this knowledge base holds one. Read once, lazily, read-only, from the
// manifest: the entries of every domain recorded from `re chains describe`.
/** @type {Map<string, string> | null} */
let chainDocs = null;
/** @param {string} name @returns {?string} */
const chainDocFor = (name) => {
  if (chainDocs === null) {
    chainDocs = new Map();
    try {
      const m = readJsonFile(resolve(manifestPath));
      const resolver = makeCommandResolver(catalog);
      const chainDomains = new Set(
        Object.entries(m.domains_indexed ?? {})
          .filter(([, st]) => st && typeof st === "object" && typeof st.describeCommand === "string" && resolver.resolveLine(st.describeCommand)?.path === "rules-engine chains describe")
          .map(([d]) => d)
      );
      for (const e of Object.values(m.inventory ?? {}))
        if (e && chainDomains.has(e.domain) && typeof e.name === "string" && typeof e.doc_path === "string" && !chainDocs.has(e.name)) chainDocs.set(e.name, e.doc_path);
    } catch { /* no map: the snapshot says the chain has no doc here */ }
  }
  return chainDocs.get(name) ?? null;
};
// Whether a describe answer is a rule the schedules read is asked for: parsed,
// a rule describe (data.ruleDetails), and not a Power List.
/** @param {import("./doc-lib.mjs").CliTransportResult} r */
const scheduleWanted = (r) => {
  if (!scheduleArgv || !r.ok) return false;
  try {
    const rd = JSON.parse(r.stdout)?.data?.ruleDetails;
    return !!rd && typeof rd === "object" && rd.ruleType !== POWER_LIST_RULE_TYPE;
  } catch {
    return false;
  }
};

// ── Resolve how to run the CLI (no shell — argv is passed verbatim) ─────────
// The resolution rule (JS-entry via npm root -g; shim refusals F-119/F-150;
// PATH-checked POSIX fallback F-192) is the shared resolveCliArgv in doc-lib
// (B5 W4/DS-17 hoist, alongside the read-only gate — capture.mjs resolves the
// same way). The "no shell" discipline is load-bearing: the {name}
// placeholder carries tenant asset names (untrusted, tenet 4) and cmd.exe
// quoting is not reliably escapable.
const resolveCli = () => resolveCliArgv({ binOpt: opt("--bin"), fail });
// F-192: resolution is EAGER only when --bin was passed (its F-119/F-150 shim
// refusals stay up-front, before any spawn or manifest write) and LAZY
// otherwise — deferred to the first real spawn — so a bounded no-op
// (`--limit 0`, or a selection that spawns nothing) exits identically on every
// OS whether or not the CLI is installed. Windows' documented fail-closed
// direction is preserved for batches that DO spawn.
let cliArgv = opt("--bin") ? resolveCli() : null;
const cli = () => (cliArgv ??= resolveCli());
// HOW a describe runs (header: "How the CLI is called"). The switch is read
// here, before the batch is selected or anything is written, so a misspelt
// value refuses the run up front. The transport is handed the SAME catalog
// object the gate above resolved against: it runs only what that gate admitted.
const cliRoute = resolveCliRoute({ fail });
// How many calls overlap on the long-lived process (header: "Calls in flight"): read beside the switch, refused
// up front the same way. On the spawn route the transport runs one CLI start at a time whatever this says.
const overlap = resolveDescribeOverlap({ fail });
const transport = makeCliTransport({ cliArgv: cli, catalog, route: cliRoute, concurrency: overlap });

function runManifest(args) {
  const res = spawnSync(process.execPath, [MANIFEST_SCRIPT, ...args, "--manifest", manifestPath], {
    encoding: "utf8",
  });
  if (res.status !== 0) fail(`manifest.mjs ${args[0]} failed: ${res.stderr.trim() || `exit ${res.status}`}`);
  return JSON.parse(res.stdout);
}

// ── Select the batch ─────────────────────────────────────────────────────────
// One builder for both the batch selection and the moreRemaining probe, so the
// two can never drift onto different selection criteria.
const selectionArgs = (lim) => {
  const a = ["next", "--domain", domain, "--limit", String(lim)];
  if (upgrade) a.push("--upgrade");
  if (statuses) a.push("--statuses", statuses);
  return a;
};
// --limit 0 never reaches `next` (which requires a positive limit): it is a
// bounded no-op by contract — same summary shape, nothing selected (F-170).
// With --keys-file the whole selectable domain is read (`next` sorts and
// caps; the named keys can sit anywhere in that order) and the batch is the
// named ones, first --limit of them; `keysUntried` is what moreRemaining
// reports (F-487).
const NEXT_ALL = 100000;
let keysUntried = 0;
const selectBatch = () => {
  if (limit === 0) return { count: 0, entries: [] };
  if (keySet === null) return runManifest(selectionArgs(limit));
  const all = runManifest(selectionArgs(NEXT_ALL));
  const wanted = (Array.isArray(all.entries) ? all.entries : []).filter((e) => keySet.has(e.key));
  keysUntried = Math.max(0, wanted.length - limit);
  return { count: Math.min(wanted.length, limit), entries: wanted.slice(0, limit) };
};
const batch = selectBatch();

// Progress for the whole domain — read fresh from the manifest so the numbers
// are true whatever mix of statuses the batch carries. Best-effort by design:
// progress is cosmetic, so a failed read returns null and the batch keeps
// running (runManifest's fail() is reserved for the real describe→doc→mark
// work). Two shapes: normal runs report { documented, total }; --upgrade runs
// report { full, metadata, failed, total } — metadata stubs already count as
// documented, so documented/total would read N/N from the first chunk and
// never move, and the true upgrade metric is depth "full".
const domainProgress = () => {
  if (upgrade) {
    try {
      const m = readJsonFile(resolve(manifestPath)); // BOM-tolerant (doc-lib, F-118)
      const c = { full: 0, metadata: 0, failed: 0, total: 0 };
      for (const e of Object.values(m.inventory ?? {})) {
        if (e.domain !== domain) continue;
        c.total++;
        if (e.status === "failed") c.failed++;
        // Same full-doc rule as manifest.mjs stub: depth full, or a
        // pre-depth-era entry that was verified (legacy full doc).
        else if (e.depth === "full" || (e.depth == null && e.last_verified != null)) c.full++;
        else c.metadata++;
      }
      return c.total > 0 ? c : null;
    } catch {
      return null;
    }
  }
  const res = spawnSync(process.execPath, [MANIFEST_SCRIPT, "report", "--manifest", manifestPath], {
    encoding: "utf8",
  });
  if (res.status !== 0) return null;
  let by;
  try {
    // hasOwn, not a bare lookup (F-225): JSON.parse output inherits
    // Object.prototype, so a domain named like a prototype member
    // ("constructor") would read the inherited function as its own counts.
    const all = JSON.parse(res.stdout).byDomain;
    by = all && typeof all === "object" && Object.hasOwn(all, domain) ? all[domain] : undefined;
  } catch {
    return null;
  }
  if (!by) return null;
  // Entries marked absent (report's "absent" bucket, F-638) are never selected: not part of the work.
  const total = Object.entries(by).filter(([k]) => k !== "absent").reduce((a, [, b]) => a + b, 0);
  return total > 0 ? { documented: by.documented ?? 0, total } : null;
};
const PROGRESS_EVERY = 5;

mkdirSync(resolve(outDir), { recursive: true });

const docs = [];
const failures = [];
const unchangedKeys = [];
const claimBaseName = docNameClaimer(resolve(outDir)); // shared disk-keyed collision rule (F-125/F-156)
let skippedUnchanged = 0;
// Rules whose schedules this run read and accepted (F-623).
let schedulesRead = 0;
let processed = 0;
let lastProgress = null; // final tick's snapshot doubles as the summary value — no duplicate report spawn
// Designer mode's per-invocation accounting (header comment): every CLI spawn
// this run makes, template describes included, draws on one budget. Every
// counter below is THIS RUN's work — the composite's whole-doc totals live in
// the doc's provenance line, never mixed in here (W9 review round).
let budgetLeft = spawnBudget;
let budgetExhausted = false;
const drill = {
  // describe: the parent describe, one per entry — a template's or a design's (DESIGNER_DESCRIBES), so the key names
  // the call for what it is on both rows (bus F-603; it read `template` for a design too). inbound: a Data Design's
  // dependency check, one per design.
  spawns: { describe: 0, task: 0, field: 0, inbound: 0 },
  // fieldsDerived (R17, R24): merge-task fields this run recorded as taken from their source tasks, with no call.
  thisRun: { tasksOk: 0, tasksFailed: 0, fieldsOk: 0, fieldsFailed: 0, fieldsUnresolvable: 0, fieldsSkippedUnresolvable: 0, fieldsDerived: 0, inboundOk: 0, inboundFailed: 0, inboundRecheckFailed: 0 },
  resumedEntries: 0,
  entries: { documented: 0, failed: 0, cutOff: 0 },
};
const progress = () => {
  processed++;
  if (processed % PROGRESS_EVERY === 0 || processed === batch.entries.length || budgetExhausted) {
    const dp = domainProgress();
    if (dp) lastProgress = dp;
    const domainPart = dp
      ? upgrade
        ? ` — domain ${dp.full}/${dp.total} full`
        : ` — domain ${dp.documented}/${dp.total} documented`
      : "";
    const budgetPart = docMode === "designer" ? ` (spawns ${spawnBudget - budgetLeft}/${spawnBudget})` : "";
    console.error(`[describe-batch] ${processed}/${batch.entries.length} in batch${domainPart}${budgetPart}`);
  }
};
// One-level envelope unwrap (T-3 rule; this file is a sanctioned read-side
// home — the single spelling here serves the doc writer AND the designer
// resume reader).
const unwrapOnce = (p) =>
  p && typeof p === "object" && !Array.isArray(p) && p.data && typeof p.data === "object" && !Array.isArray(p.data) ? p.data : p;
const isRecord = (v) => !!v && typeof v === "object" && !Array.isArray(v);
// The CLI call every level shares: the template's argv with per-level tokens
// appended as literal argv (no shell — tenet 4), handed to the transport. The
// answer has the four fields a spawn has always returned here (ok, why,
// stdout, stderr), whichever route ran it, so every reader below is unchanged.
// The first call resolves the CLI (and may fail-closed) — F-192.
/** @param {string[]} args  @returns {Promise<import("./doc-lib.mjs").CliTransportResult>} */
const callCli = (args) => transport.run({ argv: args, timeoutMs });
// The CLI's own not-found sentence for a `--field` that resolves to nothing —
// one row per wording the CLI has shipped, matched by its WORDS and never by
// the installed version (a workspace's CLI is whatever the user installed):
//   1.0.12 and earlier — `No field found on task "<t>" matching: "<label>"`
//     (handlers/data-preparation/templates/describe/index.js, read at 1.0.8,
//     1.0.9 and 1.0.12);
//   1.0.14 and later — `No field found on this task matching: "<label>"`
//     (the shared task drilldown; F-593, from the CLI-watch audit of 1.0.14 —
//     the rules describe printed these words on 1.0.12 already, but this mode
//     spawns only the template describe).
// A refusal in either wording is PERMANENT for this template content (the
// label came from the task's own projection; no re-run changes what the
// resolver sees); anything else — timeout, transport, exit without one of
// these sentences — is retryable. A reworded refusal therefore reads as
// retryable until its row is added here: loud (the entry stays failed), never
// a silent gap. Re-read at every CLI adoption (MAINTAINERS.md "Designer
// drilldown grammar", step 3).
const FIELD_NOT_FOUND = [
  { cli: "1.0.12 and earlier", re: /No field found on task/ },
  { cli: "1.0.14 and later", re: /No field found on this task matching:/ },
];
/** @param {{stdout: string, stderr: string}} r  a failed spawn's output */
const isFieldNotFound = (r) => FIELD_NOT_FOUND.some((s) => s.re.test(r.stderr) || s.re.test(r.stdout));

// ── Within-run abort (issue #13, F-458 — the header's contract) ─────────────
// The auth classifier (the CLI's re-login sentence, version-stamped) is
// doc-lib's isAuthDeath — one home for both spawn-capable scripts.
const CONSECUTIVE_FAILURE_LIMIT = 5;
let attempted = 0; // top-level entries this run attempted, the aborting one included
let consecutiveFailures = 0;
/** @type {{reason: "consecutive-failures" | "auth", after: number, lastError: string} | null} */
let aborted = null;
/** @param {"consecutive-failures" | "auth"} reason  @param {string} lastError */
const abort = (reason, lastError) => {
  aborted = { reason, after: attempted, lastError: printable(lastError, 200) };
  // Never silent: the summary carries the field, stderr says it as it happens.
  console.error(`[describe-batch] ABORTED after ${attempted} ${attempted === 1 ? "entry" : "entries"} (${reason}): ${aborted.lastError}`);
  // The loop stops between progress ticks, so the last snapshot may predate
  // the aborting entry's own mark (review round): re-read once, best-effort.
  const dp = domainProgress();
  if (dp) lastProgress = dp;
};

// ── Designer mode: the per-entry three-level drilldown with resume ──────────
// Returns "documented" | "failed" | "budget". Writes the composite doc after
// EVERY spawn (doc-lib renderDesignerDoc; atomic temp+rename) so the doc on
// disk is always the truth of what was captured.
async function runDesignerEntry({ entry, payload, core, fp, base, args, prior }) {
  const taskRows = Array.isArray(core._tasks) ? core._tasks : [];
  /** @type {string[]} */
  const taskIds = [];
  for (const t of taskRows) {
    const id = isRecord(t) ? (t.taskId ?? t.id) : null;
    if (id != null && id !== "" && !taskIds.includes(String(id))) taskIds.push(String(id));
  }
  // The task list is the drilldown's whole work list, so its shape is gated
  // as loudly as the flag spellings above: the template's own `_taskCount`
  // must equal the readable task ids, or the payload's task rows are not the
  // rows this mode understands (a renamed key, an id-less row — an EMPTY
  // composite would otherwise read as complete and be pinned by --if-changed;
  // W9 review round).
  const declared = typeof core._taskCount === "number" ? core._taskCount : null;
  if (declared !== null && declared !== taskIds.length)
    return { outcome: "failed", error: `${DESIGNER_NOUN} declares _taskCount ${declared} but ${taskIds.length} task id(s) were readable from _tasks[] — the task-row shape changed at this CLI pin; re-derive it (MAINTAINERS.md "Designer drilldown grammar")` };
  const sameSet = (a, b) => a.length === b.length && a.every((x) => b.includes(x));
  // Resume only when the prior composite belongs to THIS template content
  // (fingerprint) and names the same tasks — anything else starts over.
  const resumable = prior && prior.kb.templateFingerprint === fp && sameSet(Object.keys(prior.kb.tasks), taskIds);
  if (resumable) drill.resumedEntries++;
  /** @type {import("./doc-lib.mjs").KbDesignerComposite} */
  const kb = resumable
    ? prior.kb
    : { version: 1, templateFingerprint: fp, capturedAt: new Date().toISOString(), flags: { ...DESIGNER_FLAGS }, tasks: {}, fields: {}, taskDetails: {}, fieldDetails: {} };
  for (const tid of taskIds) if (!kb.tasks[tid]) kb.tasks[tid] = { status: "pending" };
  // A design owes its dependency check: pending until it answered, so a doc
  // cut off before the call says so and the entry is not complete without it.
  if (inboundArgv && !kb.inbound) kb.inbound = { status: "pending" };
  // The answer is live state, the drilldowns are not: a run that re-enters a
  // design whose composite was already COMPLETE is a deliberate re-document
  // (--if-changed would have skipped it), so the check is asked again while
  // every task and field is reused. A run resuming an UNFINISHED composite
  // keeps the answer it has — a budget-cut design is not re-asked on every
  // re-invocation. The stored answer is NEVER given up to ask (review round,
  // 2026-11-28: the first cut reset the record to pending before the call, so
  // a token death or a timeout on the re-check erased an answer that had been
  // on file): the record stays as it is until a new answer replaces it.
  const recheck = !!inboundArgv && !!resumable && prior.complete && kb.inbound?.status === "ok";
  const target = resolve(outDir, `${base}.md`);
  // The composite is written in the ORDER a one-at-a-time run writes it — tasks as the design lists them, each task's
  // fields as its drilldown lists them — whatever order overlapping calls landed in, so the same design documents to
  // the same bytes at every setting (measured on a sandbox at first light: with calls in flight the records were equal
  // as data and differed in key order, 4 of 4 designs).
  /** @template T @param {Record<string, T>} map @param {string[]} order @returns {Record<string, T>} */
  const inOrder = (map, order) => Object.fromEntries([...order.filter((k) => Object.hasOwn(map, k)), ...Object.keys(map).filter((k) => !order.includes(k))].map((k) => [k, map[k]]));
  const ordered = () => {
    const fields = inOrder(kb.fields, taskIds);
    /** @type {Record<string, *>} */
    const fieldDetails = {};
    for (const [tid, m] of Object.entries(inOrder(kb.fieldDetails, taskIds))) fieldDetails[tid] = inOrder(m, Object.keys(fields[tid] ?? {}));
    return { ...kb, tasks: inOrder(kb.tasks, taskIds), fields, taskDetails: inOrder(kb.taskDetails, taskIds), fieldDetails };
  };
  const write = () =>
    writeFileAtomicSync(
      target,
      renderDesignerDoc({ name: entry.name ?? null, key: entry.key, id: String(entry.id), payload, envelope: core !== payload, kb: ordered(), capturedAt: new Date().toISOString(), noun: DESIGNER_NOUN })
    );
  write(); // the template level is captured even if the budget ends here
  // The token died mid-entry (F-458): set by drillSpawn, read by the loops
  // below, which then stop like the budget and record NO item outcome.
  /** @type {string | null} */
  let authDead = null;
  // One spawn of either lower level: budget-charged, parsed, unwrapped, and
  // validated by the caller's `pick`. Returns { value } | { why, notFound }.
  const drillSpawn = async (level, extra, pick) => {
    budgetLeft--; drill.spawns[level]++;
    const r = await callCli([...args, ...extra]);
    if (!r.ok) {
      const authDeath = isAuthDeath(r);
      if (authDeath) authDead = printable(r.why, 200);
      return { value: null, why: printable(r.why, 200), notFound: isFieldNotFound(r), authDeath };
    }
    let value = null;
    try { value = pick(unwrapOnce(JSON.parse(r.stdout))); } catch { /* non-JSON: reported below */ }
    return value === null ? { value: null, why: `${level} output is not the expected JSON shape`, notFound: false, authDeath: false } : { value, why: null, notFound: false, authDeath: false };
  };
  let stopped = false;
  // The dependency check first: one call, and every budget-cut doc then
  // already carries it. Any failure but the token's death is RETRYABLE (the
  // frozen split: only the CLI's not-found sentence for a field is permanent)
  // — the record says failed, the entry stays failed, the next run asks again.
  // The answer is stamped with WHEN it was given: it is live state.
  // A RE-CHECK (the record already holds an answer) that fails keeps that
  // answer with its own date, notes the failed attempt beside it, and leaves
  // the entry complete: an older answer said as older is still an answer. A
  // re-check owed with no budget left stops the entry like any budget cut —
  // nothing is marked, so the next run re-enters it and asks — rather than
  // documenting it with the re-check silently skipped.
  if (inboundArgv && kb.inbound && (kb.inbound.status !== "ok" || recheck)) {
    if (budgetLeft <= 0) stopped = true;
    else {
      budgetLeft--; drill.spawns.inbound++;
      // The design's id as the payload just described states it (the table's
      // root id key); the manifest's entry id only when the body carries none.
      const designId = designerDescribe && core[designerDescribe.idKey] != null ? String(core[designerDescribe.idKey]) : String(entry.id);
      const r = await callCli(inboundArgv(designId));
      if (!r.ok && isAuthDeath(r)) { authDead = printable(r.why, 200); stopped = true; }
      else {
        let rec = null;
        if (r.ok) { try { rec = designInboundFromPayload(JSON.parse(r.stdout)); } catch { /* non-JSON: a failed capture, below */ } }
        const why = r.ok ? "dependency check output is not the expected JSON shape" : printable(r.why, 200);
        if (rec) { kb.inbound = { status: "ok", capturedAt: new Date().toISOString(), ...rec }; drill.thisRun.inboundOk++; }
        else if (recheck) { kb.inbound = { ...kb.inbound, recheckFailed: { at: new Date().toISOString(), error: why } }; drill.thisRun.inboundRecheckFailed++; }
        else { kb.inbound = { status: "failed", error: why }; drill.thisRun.inboundFailed++; }
        write();
      }
    }
  }
  // ── The task and field drilldowns, several in flight (owner rulings R16, R25) ──
  // The work is a list of items in the ORDER a one-at-a-time run makes them —
  // for each task: its drilldown (when not already ok), then its fields — and
  // up to inFlight() of them run at once, always the first startable item
  // next. A field item becomes startable when its task's drilldown has landed
  // (its labels come from that answer), so at one call in flight the calls are
  // made in exactly the old order. The composite is rewritten as EACH call
  // lands (an interruption loses only the calls in flight, which the next run
  // asks again); no new item starts once the budget is spent or the token has
  // died; the calls already in flight land and are recorded, except one that
  // met the dead token (it records no outcome, as before).
  /** @typedef {{key: [number, number], kind: "task", tid: string} | {key: [number, number], kind: "field" | "skip", tid: string, label: string}} DrillItem */
  /** @type {DrillItem[]} */
  const queue = [];
  const before = (/** @type {[number, number]} */ a, /** @type {[number, number]} */ b) => a[0] - b[0] || a[1] - b[1];
  const enqueue = (/** @type {DrillItem} */ item) => {
    let i = queue.length;
    while (i > 0 && before(item.key, queue[i - 1].key) < 0) i--;
    queue.splice(i, 0, item);
  };
  const enqueueFields = (/** @type {string} */ tid, /** @type {number} */ ti) => {
    let fi = 0;
    for (const [label, f] of Object.entries(kb.fields[tid] ?? {})) {
      fi++;
      if (f.status === "ok") continue;
      // A merge task's field taken from its source task costs no call; `--merge-fields full` asks it after all.
      if (f.status === "derived" && mergeFields !== "full") continue;
      // A permanent gap costs no call; it is counted when the run reaches it, as a one-at-a-time run always did.
      enqueue({ key: [ti, fi], kind: f.status === "failed" && f.permanent === true ? "skip" : "field", tid, label });
    }
  };
  for (const [ti, tid] of taskIds.entries()) {
    if (kb.tasks[tid].status !== "ok") enqueue({ key: [ti, 0], kind: "task", tid });
    else enqueueFields(tid, ti);
  }
  const taskIndex = new Map(taskIds.map((t, i) => [t, i]));
  // Each task's type as the design's own task rows give it (the same row the reader reads: `type` first, then `taskType`).
  /** @type {Map<string, string>} */
  const taskTypes = new Map();
  for (const t of taskRows) if (isRecord(t)) { const id = t.taskId ?? t.id; if (id != null) taskTypes.set(String(id), String(t.type || t.taskType || "")); }
  // One task drilldown landed: record it and queue its fields.
  const landTask = (/** @type {string} */ tid, /** @type {*} */ r) => {
    if (!r.value) {
      kb.tasks[tid] = { status: "failed", error: r.why };
      drill.thisRun.tasksFailed++;
      write();
      return;
    }
    // The drilldown's tables only — `_tasks` is emptied by the CLI and
    // `_taskCount` is the template's; both stay on the template body.
    /** @type {Record<string, *>} */
    const tables = {};
    for (const [k, v] of Object.entries(r.value)) if (k.startsWith("_task") && k !== "_tasks" && k !== "_taskCount") tables[k] = v;
    kb.taskDetails[tid] = tables;
    const { labels, unparsed } = designerTaskFieldLabels(tables);
    kb.tasks[tid] = { status: "ok", ...(unparsed.length ? { fieldListUnparsed: unparsed.map((u) => u.reason).join("; ") } : {}) };
    drill.thisRun.tasksOk++;
    // Field work list, keyed by the suffix-stripped label. A repeated label
    // (case-insensitive — the CLI's own resolver folds exactly that way) is
    // one key: `--field` resolves the first match, so one detail can only
    // ever serve the first row — the count is recorded and the reader keeps
    // the further rows label-only (never attributes the first field's
    // system name to a possibly different field).
    const map = kb.fields[tid] ?? (kb.fields[tid] = {});
    const byLower = new Map(Object.keys(map).map((k) => [k.toLowerCase(), k]));
    // A merge (join) task keeps fields of its source tasks and adds none (header "Merge tasks"): by default its
    // fields are recorded as taken from the source task its `Fields (<id>)` row names, with no call.
    const merge = taskTypes.get(tid) === "join" && mergeFields === "derived";
    for (const l of labels) {
      const existing = byLower.get(l.label.toLowerCase());
      if (existing) { map[existing].duplicates = (map[existing].duplicates ?? 0) + 1; continue; }
      map[l.label] = merge && l.source === "join" && l.from
        ? { status: "derived", source: l.source, from: l.from, ...(l.suffix ? { suffix: l.suffix } : {}) }
        : { status: "pending", source: l.source, ...(l.suffix ? { suffix: l.suffix } : {}) };
      if (map[l.label].status === "derived") drill.thisRun.fieldsDerived++;
      byLower.set(l.label.toLowerCase(), l.label);
    }
    write();
    enqueueFields(tid, /** @type {number} */ (taskIndex.get(tid)));
  };
  // One field item: its spellings in order, each a call. Returns false when it stopped without an outcome.
  const runField = async (/** @type {string} */ tid, /** @type {string} */ label) => {
    const f = kb.fields[tid][label];
    // Spellings to try, in order: a vocabulary-known suffix was stripped at
    // keying time, so the stripped label first and the full one on a
    // not-found refusal; an unknown trailing group is a label until the
    // CLI says otherwise, so the full label first and the shape-stripped
    // base second. Each attempt is a call.
    const full = f.suffix ? `${label} (${f.suffix})` : label;
    const shape = splitTrailingGroup(label);
    const spellings = f.suffix ? [label, full] : shape ? [label, shape.base] : [label];
    let outcome = null;
    for (const spelling of spellings) {
      if (budgetLeft <= 0 || authDead !== null) { stopped = true; return; }
      const r = await drillSpawn("field", [DESIGNER_FLAGS.task, tid, DESIGNER_FLAGS.field, spelling], (d) => (isRecord(d) && Array.isArray(d._taskFieldDetail) ? d._taskFieldDetail : null));
      if (r.authDeath) { stopped = true; return; }
      if (r.value) { outcome = { rows: r.value, spelling }; break; }
      outcome = { why: r.why, notFound: r.notFound };
      if (!r.notFound) break; // retryable (timeout/transport): do not spend the alternate spelling
    }
    if (outcome && outcome.rows) {
      (kb.fieldDetails[tid] ?? (kb.fieldDetails[tid] = {}))[label] = outcome.rows;
      // A merge field asked after all (`--merge-fields full`) is an ordinary asked field: its `from` note goes.
      f.status = "ok"; delete f.error; delete f.permanent; delete f.from;
      if (outcome.spelling !== label) f.spelling = outcome.spelling;
      drill.thisRun.fieldsOk++;
    } else if (outcome) {
      f.status = "failed"; f.error = outcome.why;
      if (outcome.notFound) { f.permanent = true; drill.thisRun.fieldsUnresolvable++; } else { delete f.permanent; drill.thisRun.fieldsFailed++; }
    }
    write();
  };
  // The scheduler: workers take the first item in the list; one that finds the
  // list empty waits for an item in flight to land (it may queue fields) and
  // ends when nothing is queued or in flight.
  let running = 0;
  /** @type {Array<() => void>} */
  let wake = [];
  const landed = () => { const w = wake; wake = []; for (const f of w) f(); };
  // A worker that throws (a doc write refused, say) stops the others before the entry fails: every worker has
  // settled when this function returns or throws, so none outlives its entry (review, 2026-12-19).
  const worker = async () => {
    try { await work(); } catch (e) { stopped = true; landed(); throw e; }
  };
  const work = async () => {
    for (;;) {
      if (stopped) return;
      const item = queue.shift();
      if (!item) {
        if (running === 0) return;
        await new Promise((r) => { wake.push(() => r(undefined)); });
        continue;
      }
      if (item.kind === "skip") { drill.thisRun.fieldsSkippedUnresolvable++; continue; }
      if (budgetLeft <= 0 || authDead !== null) { stopped = true; return; }
      running++;
      try {
        if (item.kind === "task") {
          const r = await drillSpawn("task", [DESIGNER_FLAGS.task, item.tid], (d) => (isRecord(d) ? d : null));
          if (r.authDeath) stopped = true;
          else landTask(item.tid, r);
        } else await runField(item.tid, item.label);
      } finally {
        running--;
        landed();
      }
    }
  };
  if (!stopped) {
    const settled = await Promise.allSettled(Array.from({ length: Math.max(1, inFlight()) }, worker));
    const thrown = settled.find((s) => s.status === "rejected");
    if (thrown) throw /** @type {PromiseRejectedResult} */ (thrown).reason;
  }
  const s = designerDrilldownStats(kb);
  if (authDead !== null) return { outcome: "auth", error: authDead, stats: s };
  if (stopped) return { outcome: "budget", stats: s };
  if (s.complete) return { outcome: "documented", stats: s };
  // The dependency check counts as one more drilldown where a design owes one.
  const n = s.tasksFailed + s.fieldsFailed + (s.inbound === "failed" ? 1 : 0);
  // ASCII only: the mark's error text is clamped to printable characters.
  return { outcome: "failed", stats: s, error: `${n} of ${s.tasksTotal + s.fieldsTotal + (s.inbound === "none" ? 0 : 1)} drilldown(s) failed (retryable); doc kept, re-run to retry` };
}

// ── Calls in flight (header "Calls in flight"; owner rulings R16, R25) ──────
// How many CLI calls this run asks for at once: the setting's number once the
// run is ON the long-lived process; ONE while its route is undecided and
// whenever it spawns (asked for, or after a fallback): spawns run one CLI start
// at a time in the transport anyway, and one admitted when the call before it
// finishes would run before that call's answer is read, so a stop (a dead
// token) would follow calls already made on it (review, 2026-12-19).
const inFlight = () => (cliRoute !== "spawn" && transport.report().route === "process" ? transport.concurrency : 1);
// The entries' describe argv, or null when {name} has nothing to substitute
// (that entry is marked failed in its turn, below, and asks the CLI nothing).
/** @param {*} entry @returns {string[] | null} */
const argsFor = (entry) =>
  tokens.includes("{name}") && (entry.name == null || entry.name === "")
    ? null
    : tokens.slice(1).map((t) => (t === "{id}" ? String(entry.id) : t === "{name}" ? String(entry.name) : t));
// The top-level describes are asked for AHEAD of the entry being written —
// several in flight — but every answer is taken, written and marked in BATCH
// ORDER, one entry at a time, exactly as before: docs on disk and manifest marks
// always agree, and an interruption leaves at most the calls in flight
// unanswered (nothing marked for them; the next run asks again). Not in
// designer mode, whose calls overlap INSIDE an entry instead (runDesignerEntry)
// under one per-invocation budget. A stop (an abort) asks for nothing more; the
// answers already asked for are left unread.
// The window: while entry i is awaited, entries i to i+N-1 are asked for; while
// it is written, i+1 to i+N-1 — so at N = 1 nothing is ever asked ahead and the
// run makes exactly the calls a one-at-a-time run makes, stops included.
/** @type {Map<number, Promise<import("./doc-lib.mjs").CliTransportResult>>} */
const asked = new Map();
let askedUpTo = 0;
/** @param {number} end  ask for every entry before this index not yet asked for */
// A rule's schedules read (F-623) rides its describe: asked as that describe
// settles, when scheduleWanted says so, inside the same window, so the two
// calls of one entry stay in flight together and the entry is still written in
// batch order. A stop asks for nothing more here either.
/** @type {Map<number, Promise<import("./doc-lib.mjs").CliTransportResult | null>>} */
const schedAsked = new Map();
/** @param {number} index @param {Promise<import("./doc-lib.mjs").CliTransportResult>} describing */
const askSchedule = (index, describing) => {
  if (!scheduleArgv) return;
  const id = String(batch.entries[index].id);
  const sched = scheduleArgv;
  schedAsked.set(index, describing.then((r) => (!aborted && scheduleWanted(r) ? callCli(sched(id)) : null)));
};
const askUpTo = (end) => {
  if (docMode === "designer" || aborted) return;
  for (const stop = Math.min(end, batch.entries.length); askedUpTo < stop; askedUpTo++) {
    const a = argsFor(batch.entries[askedUpTo]);
    if (a !== null) {
      const p = callCli(a);
      asked.set(askedUpTo, p);
      askSchedule(askedUpTo, p);
    }
  }
};
/** @param {number} index @param {string[]} args */
const describeEntry = async (index, args) => {
  askedUpTo = Math.max(askedUpTo, index);
  askUpTo(index + inFlight());
  const pending = asked.get(index);
  asked.delete(index);
  if (pending) return await pending;
  const p = callCli(args);
  askSchedule(index, p);
  return await p;
};
/** @param {number} index @returns {Promise<import("./doc-lib.mjs").CliTransportResult | null>} */
const scheduleOf = async (index) => {
  const p = schedAsked.get(index);
  schedAsked.delete(index);
  return p ? await p : null;
};

for (const [index, entry] of batch.entries.entries()) {
  // The previous entry's failed mark may have tripped the limit (markFailed
  // below records the abort after writing that mark); stop before spawning.
  if (aborted) break;
  // Designer mode: a fresh entry needs its template describe AND at least
  // one drilldown to make progress (the floor on --spawn-budget says why).
  if (docMode === "designer" && budgetLeft <= 0) { budgetExhausted = true; break; }
  attempted++;
  // A designer entry cut short (budget or token) resumes from its INCOMPLETE doc on the next run that SELECTS it
  // (bus F-602): only an entry this run took at status documented outside --upgrade would not be selected again.
  const requeueIfStranded = () => {
    if (!upgrade && entry.status === "documented") runManifest(["mark", "--key", entry.key, "--status", "stale"]);
  };
  const markFailed = (msg, extra = []) => {
    runManifest(["mark", "--key", entry.key, "--status", "failed", "--error", printable(msg, 200), ...extra]);
    failures.push({ key: entry.key, error: printable(msg, 200) });
    progress();
    // Issue #13: every failed mark counts toward the within-run limit; the
    // documented and skipped-unchanged marks reset it. Checked HERE so the
    // aborting entry's own mark is already written when the loop stops.
    if (++consecutiveFailures >= CONSECUTIVE_FAILURE_LIMIT) abort("consecutive-failures", msg);
  };
  const args = argsFor(entry);
  if (args === null) {
    markFailed("no name recorded in manifest — cannot substitute {name}");
    continue;
  }
  if (docMode === "designer") { budgetLeft--; drill.spawns.describe++; }
  const res = await describeEntry(index, args);
  if (!res.ok) {
    // F-458: the token died, not the asset — nothing marked, the run stops.
    if (isAuthDeath(res)) { abort("auth", res.why); break; }
    markFailed(res.why);
    continue;
  }
  let payload = null;
  try {
    payload = JSON.parse(res.stdout);
  } catch { /* non-JSON stdout — kept raw below (raw mode only) */ }
  // Content fingerprint of the PARSED payload (never the rendered doc — see
  // doc-lib.mjs). Raw-mode non-JSON stdout has nothing to fingerprint.
  const fp = payload !== null ? canonicalFingerprint(payload) : null;
  // The rule's schedules (F-623; header "Rule schedules"): asked beside the
  // describe when scheduleWanted said so. A failed read fails the ENTRY (its
  // doc would say "no schedule" on no evidence), a dead token stops the run as
  // a describe's does, and an answer not in the shape read at the pin fails the
  // entry naming the reader to re-derive.
  /** @type {?string} */
  let schedFp = null;
  /** @type {ReturnType<typeof ruleSchedulesFromPayload>} */
  let schedules = null;
  const sres = await scheduleOf(index);
  if (sres) {
    if (!sres.ok) {
      if (isAuthDeath(sres)) { abort("auth", sres.why); break; }
      markFailed(`schedules read failed: ${sres.why}`);
      continue;
    }
    let sp = null;
    try { sp = JSON.parse(sres.stdout); } catch { /* not JSON: refused just below */ }
    schedules = sp === null ? null : ruleSchedulesFromPayload(sp, String(entry.id));
    if (!schedules) {
      markFailed("schedules answer is not the shape read at the 1.0.14 adoption (re r schedules --id): re-derive doc-lib ruleSchedulesFromPayload");
      continue;
    }
    schedFp = canonicalFingerprint(sp);
    schedulesRead++;
  }
  // Ids are unique within the single-domain batch (inventory is keyed
  // <domain>/<id>), but distinct ids can still collide as FILENAMES on the
  // case-folding filesystems (Windows/macOS): "Company" and "company" are two
  // inventory entries and one file (F-125). The shared claimer suffixes on
  // every OS, keyed on in-run claims AND the files already on disk — so
  // collisions across SEPARATE runs (two batches each writing one half of the
  // pair) are caught too (F-156). Claimed BEFORE the --if-changed gate: a
  // designer entry cut off by the budget has a doc under this name and NO
  // recorded doc_path yet, and the claimer's exact-case reuse is how the next
  // run finds it.
  const base = claimBaseName(entry.id);
  const relPath = docPathFor(outDir, base); // the ONE doc_path spelling (doc-lib; stub and reconcile-docs record the same)
  // The full-depth documented mark, one spelling for the raw/template/program
  // path and the designer composite (A-1); a success resets the within-run
  // failure count (issue #13).
  const markDocumented = () => {
    const markArgs = ["mark", "--key", entry.key, "--status", "documented", "--depth", "full", "--doc-path", relPath];
    if (fp) markArgs.push("--fingerprint", fp);
    if (schedFp) markArgs.push("--schedule-fingerprint", schedFp);
    runManifest(markArgs);
    consecutiveFailures = 0;
    docs.push(relPath);
    progress();
  };
  // Designer resume state: the composite already on disk for this entry, if
  // any — under the recorded doc_path, else under the claimed name (an
  // unmarked budget-cut doc; the two usually coincide, so the list is
  // deduped). Null for summary-only / legacy / no doc.
  let prior = null;
  if (docMode === "designer") {
    const candidates = [...new Set([typeof entry.doc_path === "string" ? resolve(entry.doc_path) : null, resolve(outDir, `${base}.md`)].filter((p) => p && existsSync(p)))];
    for (const p of candidates) {
      try {
        prior = designerDocProgress(unwrapOnce(parseDocJson(normalizeText(readFileSync(p, "utf8")))));
      } catch { prior = null; }
      if (prior) break;
    }
  }
  if (
    ifChanged && fp && typeof entry.fingerprint === "string" && entry.fingerprint.toLowerCase() === fp &&
    typeof entry.doc_path === "string" && existsSync(resolve(entry.doc_path)) &&
    // A rule whose schedules this run read skips only when the schedules answer
    // fingerprints as recorded too: a schedule change is an edit (owner ruling
    // R14), and an entry with none recorded (documented before the read
    // existed) is documented once to put its schedule on file.
    (schedFp === null || (typeof entry.schedule_fingerprint === "string" && entry.schedule_fingerprint.toLowerCase() === schedFp)) &&
    (docMode !== "designer" || (prior !== null && prior.complete && prior.kb.templateFingerprint === fp && (!inboundArgv || prior.inbound === "ok") &&
      // `--merge-fields full` asks for every merge-task field: a composite that took some from their source tasks is not that
      (mergeFields !== "full" || prior.fieldsDerived === 0)))
  ) {
    // Unchanged content (only volatile or per-call fields moved): skip
    // the doc write; mark documented with NO --depth and NO --doc-path (mark
    // keeps existing values when omitted — --depth full here would silently
    // promote metadata-era entries out of the --upgrade queue). The recorded
    // doc must still exist for the skip — a deleted doc file is the
    // operator's way of forcing regeneration, and a documented mark whose
    // doc_path points at nothing would strand the entry out of every queue.
    // The skipped entry's doc stays on disk, and the claimer's disk snapshot
    // (taken before this pass's first write) already blocks a later
    // case-colliding entry from taking its name — regardless of queue order,
    // which closed both the F-143 in-run lane and the F-125 cross-run
    // residual the old in-run Set could not see (F-156). Designer mode adds
    // one condition: the on-disk doc must be a COMPLETE composite of this
    // same template content — a summary-only doc from an earlier plugin
    // version, or a budget-cut partial, documents normally instead.
    runManifest(["mark", "--key", entry.key, "--status", "documented"]);
    consecutiveFailures = 0;
    skippedUnchanged++;
    unchangedKeys.push(entry.key);
    progress();
    continue;
  }
  let doc;
  if (docMode === "template") {
    // Compact email-template doc (shared renderer) — the raw payload carries
    // ~50 KB of entity-escaped HTML and must never be embedded.
    if (payload === null) {
      markFailed("describe output is not JSON — cannot render a template doc");
      continue;
    }
    try {
      doc = renderTemplateDoc(payload, { key: entry.key, linkRules: NON_CONTENT_LINK_RULES }).doc;
    } catch (e) {
      markFailed(e?.message ?? String(e));
      continue;
    }
  } else if (docMode === "program") {
    // Compact program doc (shared renderer) — the raw payload runs ~287 KB of
    // mostly flow-canvas geometry and must never be embedded.
    if (payload === null) {
      markFailed("describe output is not JSON — cannot render a program doc");
      continue;
    }
    try {
      doc = renderProgramDoc(payload, { key: entry.key }).doc;
    } catch (e) {
      markFailed(e?.message ?? String(e));
      continue;
    }
  } else if (docMode === "designer") {
    // Same failure contract as the two compact modes: a payload the mode
    // cannot build on marks THIS entry failed and the batch continues.
    const core = unwrapOnce(payload);
    if (!isRecord(core)) {
      markFailed("describe output is not a JSON object — cannot build a designer doc");
      continue;
    }
    let result;
    try {
      result = await runDesignerEntry({ entry, payload, core, fp, base, args, prior });
    } catch (e) {
      markFailed(e?.message ?? String(e));
      continue;
    }
    if (result.outcome === "budget") {
      // The doc says INCOMPLETE, the entry stays selectable, and the next
      // invocation resumes from the doc's `_kb`. An entry this run selected
      // AT status documented (`--statuses documented`, a re-describe) is the
      // one case that would not stay selectable — no ordinary run selects
      // documented — so it is marked stale here, keeping the banner's promise
      // (bus F-602); every other selected status (pending, stale, failed) is
      // already selectable and is left as it is. Not under --upgrade: `next
      // --upgrade` SELECTS documented (and failed) stubs at depth metadata, so
      // there the entry is already in the queue that resumes it, and a stale
      // mark would take it out (review of this round).
      requeueIfStranded();
      budgetExhausted = true;
      drill.entries.cutOff++;
      progress();
      break;
    }
    if (result.outcome === "auth") {
      // The token died inside a drilldown (F-458, one level down): the
      // composite on disk records no outcome for it — the item stays
      // pending — nothing is marked, and the run stops; the next invocation
      // resumes from the doc exactly as after a budget cut. The top-level
      // `aborted` is the one record of it (no per-entry counter: a template-
      // spawn death takes the same route one level up). The status rule is the
      // budget cut's (bus F-602, the review's sibling): a documented entry
      // outside --upgrade is marked stale so an ordinary run resumes it.
      requeueIfStranded();
      abort("auth", result.error);
      break;
    }
    if (result.outcome === "failed") {
      drill.entries.failed++;
      markFailed(result.error, existsSync(resolve(outDir, `${base}.md`)) ? ["--doc-path", relPath] : []);
      continue;
    }
    drill.entries.documented++;
    markDocumented();
    continue;
  } else {
    // Describe payloads commonly wrap the asset in a `data` envelope. A rule or
    // rule chain gets its run snapshot (F-623; doc-lib renderRunSnapshot), read
    // at the instant the provenance line names.
    const capturedAt = new Date().toISOString();
    doc = renderRawDescribeDoc({
      name: entry.name ?? null,
      key: entry.key,
      id: String(entry.id),
      core: unwrapOnce(payload),
      fenceText: payload !== null ? JSON.stringify(payload, null, 2) : res.stdout.trim(),
      provenance: `> Full describe doc — generated by describe-batch.mjs, captured ${capturedAt}.`,
      snapshot: payload !== null ? renderRunSnapshot({ payload, schedules, schedulesRead: schedFp !== null, readAt: capturedAt, chainDocFor }) : null,
    });
  }
  writeFileSync(resolve(outDir, `${base}.md`), doc, "utf8");
  markDocumented();
}

// The normal end: end the transport's long-lived process (close() refuses the
// calls still waiting, lets those in flight land, ends the child's stdin and
// waits for it to leave), then read what it did, so a call that landed after a
// stop is counted (review, 2026-12-19). An early exit through fail() or a thrown
// error does not come this way; the transport's own exit hook, and the child's
// stdin closing with this process, end it there.
await transport.close();
const routeReport = transport.report();
// Never silent: a run that asked for the long-lived process and did not get it
// says so as it ends, beside the summary field.
if (routeReport.fellBack)
  console.error(`[describe-batch] every describe in this run was a separate CLI start: ${printable(routeReport.fallbackWhy ?? "no reason recorded", 400)}`);

// The moreRemaining probe is one more manifest.mjs spawn; a run that stopped
// early already knows the answer, so it is not spawned (review round). Under
// --keys-file the answer is the named keys this chunk did not reach (F-487).
const more = budgetExhausted || aborted !== null ? { count: 1 } : keySet !== null ? { count: keysUntried } : runManifest(selectionArgs(1));
console.log(
  JSON.stringify(
    {
      ok: true,
      domain,
      docMode,
      commandSource,
      // ADDITIVE (the one-process route; header "How the CLI is called"):
      // which route was asked for, which one ran, and why when they differ.
      cliRoute: {
        requested: routeReport.requested,
        ran: routeReport.route,
        fellBack: routeReport.fellBack,
        fallbackWhy: routeReport.fallbackWhy === null ? null : printable(routeReport.fallbackWhy, 400),
        calls: routeReport.calls,
        processStarts: routeReport.processStarts,
        // ADDITIVE (owner rulings R16, R25; C-2 allows keys added inside cliRoute): the calls this run let
        // overlap on the long-lived process (the setting's number), and the calls sent once more after
        // the process was ended under them (the transport's retry rule).
        overlap: routeReport.requested === "spawn" || routeReport.route === "spawn" ? 1 : routeReport.overlap,
        resent: routeReport.resent,
      },
      // ADDITIVE (issue #13, F-458): present only on a run that stopped early
      // — { reason, after, lastError }; see the header's contract.
      ...(aborted ? { aborted } : {}),
      selected: batch.count,
      documented: docs.length,
      skippedUnchanged,
      unchangedKeys,
      // ADDITIVE (bus F-623): present only on a run whose describe carries the
      // schedules read (doc-lib RULE_SCHEDULE_READS) — how many rules' schedules
      // it read and accepted.
      ...(scheduleArgv ? { schedulesRead } : {}),
      failed: failures.length,
      failures,
      docs,
      ...(docMode === "designer" ? { drilldowns: { budget: spawnBudget, spawnsUsed: spawnBudget - budgetLeft, budgetExhausted, mergeFields, ...drill } } : {}),
      domainProgress: lastProgress ?? domainProgress(),
      moreRemaining: more.count > 0 || budgetExhausted || aborted !== null,
    },
    null,
    2
  )
);
