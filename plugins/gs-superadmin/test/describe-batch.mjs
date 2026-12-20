#!/usr/bin/env node
// ─────────────────────────────────────────────────────────────────────────────
// describe-batch.mjs (test) — fixtures for scripts/describe-batch.mjs
//
// Covers: the fail-closed command gate (mutating / unknown / non-gs-admin /
// path-prefixed binary / missing placeholder / shell operators / bad
// --doc-mode), the happy describe→doc→mark path (docs written with doc_path
// recorded, entries marked documented at depth full, failures marked with an
// error and the batch continuing), resumability (re-run selects only what's
// left), the --upgrade stub→full overwrite plus failed-stub retry (with the
// depth-aware { full, metadata, failed, total } domainProgress and full/total
// progress line), recorded describe recipes (--command defaulting to the
// index-time recording, explicit --command winning, missing recordings still
// requiring --command, recorded mutating/unknown commands refused by the same
// gate), {name} substitution carrying pipe-bearing names as literal argv (no
// shell), the template doc-mode (auto-selected for journey-email-templates,
// compact docs identical to standalone template-doc.mjs, raw override
// honored), the program doc-mode (auto-selected for journey, geometry dropped
// / PowerList + template refs kept, parity with standalone program-doc.mjs),
// content fingerprints (recorded on every documented mark; the --if-changed
// gate skipping doc writes on timestamp-only or key-order-only changes while
// real content changes rewrite, legacy entries document normally, the skip
// path never promotes a metadata-depth entry, and a deleted doc regenerates
// despite an unchanged fingerprint),
// the doc-filename collision rule across passes and WRITERS (F-156/F-188: a
// later pass that sees only one member of a case-colliding pair must not
// overwrite the other member's doc, and the deep pass must land on the stub
// filenames rather than mint its own),
// and the docs-agreement lock on the {id}-vs-{name} disambiguation sentences.
// The CLI is faked with a local node script via --bin; fixtures live under
// the OS temp dir — no real state.
//
// The CLI route (one-process describe): every batch run here inherits
// GS_SUPERADMIN_CLI_ROUTE, so the whole suite runs on the process route by
// default and on the spawn route when the switch says so. `--route spawn` sets
// the switch for this run (the form CI and the battery use: a `VAR=value`
// prefix is not a command to either). The last block names the route of every
// run it makes and holds the two routes equal; it passes either way.
//
// Run:  node plugins/gs-superadmin/test/describe-batch.mjs [--route spawn]
// Zero dependencies — Node built-ins only.
// ─────────────────────────────────────────────────────────────────────────────
import { mkdirSync, rmSync, readFileSync, writeFileSync, existsSync, readdirSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { tmpdir } from "node:os";
import { spawnSync, spawn } from "node:child_process";
import { setTimeout as sleep } from "node:timers/promises";
import { isDeepStrictEqual } from "node:util";
import { rulesEnvelope } from "./fixtures/describe-envelopes.mjs";

const SCRIPTS = join(dirname(fileURLToPath(import.meta.url)), "..", "scripts");
const BATCH = join(SCRIPTS, "describe-batch.mjs");
const MANIFEST = join(SCRIPTS, "manifest.mjs");
{
  const at = process.argv.indexOf("--route");
  if (at > -1) process.env.GS_SUPERADMIN_CLI_ROUTE = process.argv[at + 1] ?? "";
}
const SUITE_ROUTE = process.env.GS_SUPERADMIN_CLI_ROUTE || "process (the default)";
// Every arm above "D-4" is the ONE-AT-A-TIME specification: its call counts,
// orders and stops are exact, so the suite runs it with one call in flight
// unless the invocation says otherwise. The D-4 arms name their own number.
process.env.GS_SUPERADMIN_DESCRIBE_OVERLAP ??= "1";
const ROOT = join(tmpdir(), `gs-superadmin-describe-batch-${process.pid}`);
rmSync(ROOT, { recursive: true, force: true });
mkdirSync(ROOT, { recursive: true });

let failures = 0;
function check(label, cond, detail) {
  console.log(`${cond ? "PASS" : "FAIL"}  ${label}`);
  if (!cond) {
    failures++;
    console.log(`      ${JSON.stringify(detail)}`);
  }
}

function manifest(verb, args) {
  const res = spawnSync(process.execPath, [MANIFEST, verb, "--manifest", M, ...args], { encoding: "utf8" });
  let json = null;
  try { json = JSON.parse(res.stdout); } catch { /* failure path */ }
  return { code: res.status, json, stderr: res.stderr.trim() };
}

// Every batch run is handed FAKE_CATALOG: the fake's long-lived server needs
// the catalog to turn a tool call back into argv. The route itself is NOT set
// here: the suite runs on whatever GS_SUPERADMIN_CLI_ROUTE says (unset: the
// process route), so the same checks hold on both — CI runs it once each way.
function batch(args, env) {
  const res = spawnSync(process.execPath, [BATCH, "--manifest", M, ...args], {
    encoding: "utf8",
    env: { ...process.env, FAKE_CATALOG: join(ROOT, ".gs-superadmin", "catalog.json"), ...env },
  });
  let json = null;
  try { json = JSON.parse(res.stdout); } catch { /* failure path */ }
  return { code: res.status, json, stderr: res.stderr.trim() };
}

// The corpus and CP-7 designer arms are the FIELD-BY-FIELD specification (the committed DESIGN_COMPOSITE fixture
// asks every merge-task field), so they run with `--merge-fields full`; the default has its own arms ("Merge tasks").
function batchFull(args, env) { return batch([...args, "--merge-fields", "full"], env); }

// ── Fixtures: workspace catalog, manifest, fake CLI ──────────────────────────
mkdirSync(join(ROOT, ".gs-superadmin"), { recursive: true });
// The process route's fields (D-1), spelled as the real catalog spells them at
// the pin: each command's `mcpTool`, and each flag's `name` (the tool
// argument) and `type`. With them the default-route run of this suite sends
// its describes to the fake's long-lived server; without them every command
// would plan a spawn and the suite would never leave the spawn route. Entries
// left hand-trimmed (no tool) spawn per command, by the transport's own rule.
const sf = (flag, name) => ({ flag, name, type: "string" });
const CATALOG_PATH = join(ROOT, ".gs-superadmin", "catalog.json");
writeFileSync(
  CATALOG_PATH,
  JSON.stringify({
    globalFlags: [{ flag: "--json" }, { flag: "--base-url <url>" }],
    domains: [
      { namespace: "rules-engine", aliases: ["re"] },
      { namespace: "scorecard", aliases: ["sc"] },
      { namespace: "journey", aliases: ["jo"] },
    ],
    commands: [
      { path: "rules-engine rules describe", shortPath: "re r describe", mutating: false, mcpTool: "rules_engine_describe_rule", flags: [sf("--id", "ruleId"), sf("--name", "ruleName")] },
      { path: "rules-engine chains describe", shortPath: "re chains describe", mutating: false, mcpTool: "rules_engine_describe_chain", flags: [sf("--id", "workflowId"), sf("--name", "chainName")] },
      { path: "scorecard measures", shortPath: "sc measures", mutating: false, mcpTool: "scorecard_get_scorecard_measures", flags: [sf("--id", "scorecardId"), sf("--name", "scorecardName")] },
      { path: "journey email template", shortPath: "jo e template", mutating: false, mcpTool: "journey_get_email_template", flags: [sf("--id", "templateId")] },
      { path: "journey programs describe", shortPath: "jo p describe", mutating: false, mcpTool: "journey_describe_program", flags: [sf("--id", "programId"), sf("--name", "programName"), { flag: "--no-cache", name: "cache", type: "boolean" }] },
      // F-429: the LIST command a journey domain is recorded from — the
      // doc-mode resolves through it, whatever the domain is named.
      { path: "journey programs list", shortPath: "jo p list", mutating: false },
      { path: "rules-engine rules delete", shortPath: "re r delete", mutating: true },
      // Catalog-non-mutating commands that nonetheless write — the F-020 class.
      { path: "rules-engine rules run-now", shortPath: "re r run-now", mutating: false },
      { path: "rules-engine rules edit", shortPath: "re r edit", mutating: false,
        endpoints: [{ method: "PUT", path: "/v1/rulesengine/ruledetails" }] },
      // Describe-shaped verb, write endpoint: proves the endpoint gate is independent
      // of the verb gate rather than a restatement of it.
      { path: "rules-engine rules describe-sneaky", shortPath: "re r describe-sneaky", mutating: false,
        endpoints: [{ method: "PUT", path: "/v1/rulesengine/sneaky" }] },
      // `get`-verb pure-GET read (release review 2026-07-25, F-046): the
      // per-item describe for two setup-indexed domains — must pass the gate.
      { path: "journey data-designer get", shortPath: "jo dd get", mutating: false, mcpTool: "journey_get_data_designer_object", flags: [sf("--name", "objectName")],
        endpoints: [{ method: "GET", path: "/v1/dd/get" }] },
      // CP-4 (CLI 1.0.6 adoption rider): scheduling/Events-Framework reads
      // admitted by READ_VERB_EXACT, and a schedule-subscribe POST that must
      // stay refused (it is on the real ask-overrides list).
      // F-623: the rule describe's sibling read — flags and tool as the 1.0.14
      // catalog declares them (list-rule-schedules), so the process route maps it.
      { path: "rules-engine rules schedules", shortPath: "re r schedules", mutating: false, actionKey: "list-rule-schedules", mcpTool: "rules_engine_list_rule_schedules",
        flags: [sf("--id", "ruleId"), sf("--name", "ruleName")],
        endpoints: [{ method: "GET", path: "/v1/api/eventrule/{{ruleId}}/{{jobType}}/schedules" }, { method: "GET", path: "/v1/rulesengine/workflow/getexternalids" }] },
      { path: "rules-engine rules s3-tasks", shortPath: "re r s3-tasks", mutating: false,
        endpoints: [{ method: "GET", path: "/v1/api/describe/s3/tasks" }] },
      { path: "rules-engine rules event-curl", shortPath: "re r event-curl", mutating: false,
        endpoints: [{ method: "GET", path: "/v1/api/events/curl" }] },
      { path: "rules-engine rules schedule-basic", shortPath: "re r schedule-basic", mutating: false,
        endpoints: [{ method: "POST", path: "/v1/api/scheduler/schedule" }] },
      // W9 (GP-B5 B13): the designer doc-mode's command — its flags are what
      // the mode verifies before appending `--task-id` / `--field` (catalog
      // shape at pin 1.0.8: flag spellings bare, no value placeholder).
      { path: "data-designer templates describe", shortPath: "dd t describe", mutating: false, mcpTool: "data_designer_describe_template",
        flags: [sf("--template-id", "templateId"), sf("--template-name", "templateName"), sf("--task-id", "taskId"), sf("--pivot-column", "pivotColumn"), sf("--field", "field")],
        endpoints: [{ method: "GET", path: "/v1/bionicreporting/designTemplates/{{templateId}}" }, { method: "GET", path: "/v1/bionicreporting/designTemplates/{{templateId}}/tasks" }] },
      // CP-7: the Data Design describe (CLI 1.0.14 and later) — flags and
      // endpoints as the 1.0.14 manifest declares them (describe-design).
      { path: "data-designer designs describe", shortPath: "dd d describe", mutating: false, actionKey: "describe-design", mcpTool: "data_designer_describe_design",
        flags: [sf("--config-id", "configId"), sf("--config-name", "configName"), sf("--task-id", "taskId"), sf("--task-name", "taskName"), sf("--pivot-column", "pivotColumn"), sf("--field", "field")],
        endpoints: [{ method: "GET", path: "/v1/bionicreporting/config-ui/{{configId}}" }, { method: "GET", path: "/v1/bionicreporting/config-ui/{{configId}}/tasks" }, { method: "GET", path: "/v1/bionicreporting/config-ui/{{configId}}/task/{{taskId}}" }] },
      // CP-7 e: the design's dependency check, as the 1.0.14 manifest declares
      // it (check-design-dependencies: a GET and a read-shaped POST).
      { path: "data-designer designs dependencies", shortPath: "dd d dependencies", mutating: false, actionKey: "check-design-dependencies", mcpTool: "data_designer_check_design_dependencies",
        flags: [sf("--config-id", "configId"), sf("--config-name", "configName"), { flag: "--areas", name: "areas", type: "array" }],
        endpoints: [{ method: "GET", path: "/v1/bionicreporting/config-ui/bootstrap" }, { method: "POST", path: "/v1/bionicreporting/config-ui/check-dependency-for-config" }] },
      // F-456 (DB-2): a per-item read whose PATH ends in a noun — admitted on
      // its actionKey (the catalog's own statement of what the action is),
      // never on the trailing word. Shape from the 1.0.9 catalog.
      { path: "connectors chain", shortPath: "cn chain", mutating: false, actionKey: "describe-job-chain", mcpTool: "connectors_describe_job_chain", flags: [sf("--id", "chainId"), sf("--name", "name")],
        summary: "Describe a job execution chain set", endpoints: [{ method: "GET", path: "/v1/connectors/chains/{{id}}" }] },
      // …the hand-trimmed shape (path/shortPath/mutating only): no actionKey
      // to read, so the trailing-word fallback decides — and refuses "chain".
      { path: "connectors chain-trimmed", shortPath: "cn chain-trimmed", mutating: false },
      // …and a describe-shaped actionKey over a write endpoint: the endpoint
      // gate stays independent of the actionKey admit.
      { path: "connectors chain-sneaky", shortPath: "cn chain-sneaky", mutating: false, actionKey: "describe-chain-sneaky",
        endpoints: [{ method: "PUT", path: "/v1/connectors/chains/{{id}}" }] },
    ],
  })
);

// The stand-in CLI is a fixture file: one payload function answers a
// spawned command and `--mcp` tool calls alike, so this suite's checks can run
// on either route. Its run controls (FAKE_SPAWN_LOG, FAKE_FAIL_PATTERN,
// FAKE_AUTH_AFTER, FAKE_WARN_AUTH, FAKE_DD*, FAKE_RULE_VERSION, FAKE_KEY_ORDER,
// FAKE_RULE_RUNS with FAKE_RULE_RESULT and FAKE_RULE_ACTIVE) are documented in
// its header.
const FAKE = join(dirname(fileURLToPath(import.meta.url)), "fixtures", "fake-gs-admin.mjs");

const M = join(ROOT, "acme-sbx", "_manifest.json");
manifest("init", ["--slug", "acme-sbx", "--base-url", "https://acme--sbx.gainsightcloud.com", "--environment", "sandbox"]);
const rulesList = join(ROOT, "rules.json");
writeFileSync(rulesList, JSON.stringify({
  data: [
    { ruleId: "r-1", name: "Risk Rule" },
    { ruleId: "r-2", name: "Renewal Rule" },
    { ruleId: "r 3", name: "Spaces In Id" },
    { ruleId: "r-fail", name: "Doomed Rule" },
  ],
}));
manifest("upsert-batch", ["--file", rulesList, "--domain", "rules-engine-rules", "--id-field", "ruleId", "--name-field", "name"]);

const OUT = join(ROOT, "acme-sbx", "rules-engine-rules");
const DESCRIBE = "gs-admin --json re r describe --id {id}";

// ── Fail-closed command gate ─────────────────────────────────────────────────
let r = batch(["--domain", "rules-engine-rules", "--out-dir", OUT, "--bin", FAKE, "--command", "gs-admin --json re r delete --id {id}"]);
check("gate: mutating command refused", r.code === 1 && /MUTATING/.test(r.stderr), r);
r = batch(["--domain", "rules-engine-rules", "--out-dir", OUT, "--bin", FAKE, "--command", "gs-admin --json re r frobnicate {id}"]);
check("gate: unknown command refused (fail-closed)", r.code === 1 && /not in the catalog/.test(r.stderr), r);
r = batch(["--domain", "rules-engine-rules", "--out-dir", OUT, "--bin", FAKE, "--command", "node evil.mjs {id}"]);
check("gate: non-gs-admin command refused", r.code === 1 && /single gs-admin invocation/.test(r.stderr), r);
r = batch(["--domain", "rules-engine-rules", "--out-dir", OUT, "--bin", FAKE, "--command", "gs-admin --json re r describe --id r-1"]);
check("gate: missing {id}/{name} placeholder refused", r.code === 1 && /placeholder/.test(r.stderr), r);
r = batch(["--domain", "rules-engine-rules", "--out-dir", OUT, "--bin", FAKE, "--command", "gs-admin --json re r describe --id {id} | jq ."]);
check("gate: pipe/chain in the template refused", r.code === 1 && /one plain gs-admin command/.test(r.stderr), r);
r = batch(["--domain", "rules-engine-rules", "--out-dir", OUT, "--bin", FAKE, "--command", "/opt/pinned/gs-admin --json re r describe --id {id}"]);
check("gate: path-prefixed binary refused with --bin pointer", r.code === 1 && /--bin/.test(r.stderr), r);

// ── F-020: catalog `mutating: false` is NOT read-only ────────────────────────
// The three gates that close the catalog-non-mutating write surface, each
// exercised on a command the old `if (matched.mutating)` check let through.
// Since CLI 1.0.8 the SHIPPED ask-overrides.json is empty (upstream closed
// the mislabel class), so the override gate keeps its coverage on a COPY of
// the script tree carrying a synthetic override file — same mechanism,
// synthetic entries — while shipped-tree checks pin the post-1.0.8 behavior.
const OV_TREE = join(ROOT, "override-tree");
mkdirSync(join(OV_TREE, "scripts"), { recursive: true });
mkdirSync(join(OV_TREE, "hooks"), { recursive: true });
for (const f of ["describe-batch.mjs", "doc-lib.mjs", "engagement-query.mjs"]) {
  writeFileSync(join(OV_TREE, "scripts", f), readFileSync(join(SCRIPTS, f)));
}
const SYN_OVERRIDES = JSON.stringify({
  overrides: [
    { path: "rules-engine rules run-now", whileCatalogMutatingIs: false, unlessArgPresent: "--test-run",
      reason: "verified live rule execution", verifiedOnCli: "1.0.6" },
    { path: "rules-engine rules schedule-basic", whileCatalogMutatingIs: false,
      reason: "schedule POST verified as a tenant write", verifiedOnCli: "1.0.6" },
  ],
});
writeFileSync(join(OV_TREE, "hooks", "ask-overrides.json"), SYN_OVERRIDES);
function batchOv(args, env) {
  const res = spawnSync(process.execPath, [join(OV_TREE, "scripts", "describe-batch.mjs"), "--manifest", M, ...args], {
    encoding: "utf8",
    env: env ? { ...process.env, ...env } : process.env,
  });
  let json = null;
  try { json = JSON.parse(res.stdout); } catch { /* failure path */ }
  return { code: res.status, json, stderr: res.stderr.trim() };
}
r = batchOv(["--domain", "rules-engine-rules", "--out-dir", OUT, "--bin", FAKE, "--command", "gs-admin --json re r run-now --id {id}"]);
check("gate: ask-override command refused outright (synthetic list)", r.code === 1 && /ask-override list/.test(r.stderr), r);
r = batchOv(["--domain", "rules-engine-rules", "--out-dir", OUT, "--bin", FAKE, "--command", "gs-admin --json re r run-now --id {id} --test-run"]);
check("gate: ask-override refusal ignores unlessArgPresent (--test-run)", r.code === 1 && /ask-override list/.test(r.stderr), r);
// Shipped tree, empty override list (1.0.8): the same command falls through
// to the verb gate — still refused, just later and with the verb wording.
r = batch(["--domain", "rules-engine-rules", "--out-dir", OUT, "--bin", FAKE, "--command", "gs-admin --json re r run-now --id {id}"]);
check("gate: run-now still refused with the shipped empty override list (verb gate)", r.code === 1 && /not a describe-shaped read/.test(r.stderr), r);
r = batch(["--domain", "rules-engine-rules", "--out-dir", OUT, "--bin", FAKE, "--command", "gs-admin --json re r edit --id {id} --new-name x"]);
check("gate: non-describe verb refused though catalog-non-mutating", r.code === 1 && /not a describe-shaped read/.test(r.stderr), r);
r = batch(["--domain", "rules-engine-rules", "--out-dir", OUT, "--bin", FAKE, "--command", "gs-admin --json re r describe-sneaky --id {id}"]);
check("gate: describe-shaped command with a PUT endpoint refused", r.code === 1 && /declares a PUT endpoint/.test(r.stderr), r);

// ── Happy path: describe → doc → mark, failures marked and skipped past ─────
r = batch(["--domain", "rules-engine-rules", "--out-dir", OUT, "--bin", FAKE, "--command", DESCRIBE]);
check("run: 3 documented, 1 failed, batch completed", r.code === 0 && r.json?.documented === 3 && r.json?.failed === 1, r);
check("run: doc-mode defaults to raw outside journey-email-templates", r.json?.docMode === "raw", r.json);
check("run: commandSource is explicit when --command is passed", r.json?.commandSource === "explicit", r.json);
check("run: docs written for clean ids", existsSync(join(OUT, "r-1.md")) && existsSync(join(OUT, "r-2.md")), r.json);
check("run: sanitized id gets the hash-suffixed filename", r.json?.docs.some((d) => /r_3-[0-9a-f]{8}\.md$/.test(d)), r.json);
const doc1 = readFileSync(join(OUT, "r-1.md"), "utf8");
check("run: doc carries name, scalar fields, and raw JSON block", /# Risk Rule/.test(doc1) && /- ruleId: r-1/.test(doc1) && /```json/.test(doc1), doc1.slice(0, 300));
let inv = JSON.parse(readFileSync(M, "utf8")).inventory;
check("run: documented entries marked at depth full", inv["rules-engine-rules/r-1"].status === "documented" && inv["rules-engine-rules/r-1"].depth === "full", inv["rules-engine-rules/r-1"]);
check("run: failed entry marked with the CLI error", inv["rules-engine-rules/r-fail"].status === "failed" && /simulated describe failure/.test(inv["rules-engine-rules/r-fail"].error), inv["rules-engine-rules/r-fail"]);
check("run: doc_path recorded on documented entries", /r-1\.md$/.test(inv["rules-engine-rules/r-1"].doc_path), inv["rules-engine-rules/r-1"]);
check("run: moreRemaining reflects the failed leftover", r.json?.moreRemaining === true, r.json);
check(
  "run: summary carries domainProgress (documented/total for the domain)",
  r.json?.domainProgress?.documented === 3 && r.json?.domainProgress?.total === 4,
  r.json?.domainProgress
);
check(
  "run: stderr progress line emitted with batch and domain counts",
  /\[describe-batch\] 4\/4 in batch — domain 3\/4 documented/.test(r.stderr),
  r.stderr
);

// ── Resumability: a re-run selects only what's left ──────────────────────────
r = batch(["--domain", "rules-engine-rules", "--out-dir", OUT, "--bin", FAKE, "--command", DESCRIBE]);
check("resume: re-run selects only the failed entry", r.code === 0 && r.json?.selected === 1 && r.json?.documented === 0 && r.json?.failed === 1, r);

// ── --keys-file (F-487): the batch is the selectable entries among the named
//    keys and nothing else the domain holds ──────────────────────────────────
{
  manifest("mark", ["--key", "rules-engine-rules/r-1", "--status", "stale"]);
  manifest("mark", ["--key", "rules-engine-rules/r-2", "--status", "stale"]);
  const KEYS = join(ROOT, "keys.json");
  // r-2 is deliberately NOT named: stale, selectable, and must stay untouched
  writeFileSync(KEYS, JSON.stringify(["rules-engine-rules/r-1", "rules-engine-rules/r-fail", "rules-engine-rules/r-not-in-manifest"]));
  r = batch(["--domain", "rules-engine-rules", "--out-dir", OUT, "--bin", FAKE, "--command", DESCRIBE, "--keys-file", KEYS, "--limit", "1"]);
  check("keys-file: the first --limit of the NAMED selectable keys in next's order (r-1 before the failed r-fail); the unnamed stale r-2 is not selected", r.code === 0 && r.json?.selected === 1 && r.json?.documented === 1 && r.json?.docs?.some((d) => /r-1\.md$/.test(d)), r.json);
  check("keys-file: moreRemaining means named keys still untried (r-fail), never the rest of the domain", r.json?.moreRemaining === true, r.json);
  inv = JSON.parse(readFileSync(M, "utf8")).inventory;
  check("keys-file: the unnamed stale entry is untouched by the run", inv["rules-engine-rules/r-2"].status === "stale", inv["rules-engine-rules/r-2"]);
  r = batch(["--domain", "rules-engine-rules", "--out-dir", OUT, "--bin", FAKE, "--command", DESCRIBE, "--keys-file", KEYS, "--limit", "5"]);
  check("keys-file: the next chunk takes the remaining named key (the failed one, retried), an unknown key is ignored, and moreRemaining is false", r.code === 0 && r.json?.selected === 1 && r.json?.failed === 1 && r.json?.moreRemaining === false, r.json);
  writeFileSync(KEYS, JSON.stringify({ not: "an array" }));
  r = batch(["--domain", "rules-engine-rules", "--out-dir", OUT, "--bin", FAKE, "--command", DESCRIBE, "--keys-file", KEYS]);
  check("keys-file: a file that is not a JSON array of keys is refused, naming the flag", r.code === 1 && /--keys-file/.test(r.stderr), r.stderr);
  r = batch(["--domain", "rules-engine-rules", "--out-dir", OUT, "--bin", FAKE, "--command", DESCRIBE, "--keys-file", join(ROOT, "absent-keys.json")]);
  check("keys-file: an unreadable file is refused, naming the flag", r.code === 1 && /--keys-file/.test(r.stderr), r.stderr);
  // leave the domain as the resume case left it: r-2 documented again
  manifest("mark", ["--key", "rules-engine-rules/r-2", "--status", "documented"]);
}

// ── --upgrade: stub → full overwrite ─────────────────────────────────────────
const chainsList = join(ROOT, "chains.json");
writeFileSync(chainsList, JSON.stringify({ data: [{ workflowId: "wf-1", name: "Nightly Chain" }] }));
manifest("upsert-batch", ["--file", chainsList, "--domain", "rules-engine-chains", "--id-field", "workflowId", "--name-field", "name"]);
const CHAINS_OUT = join(ROOT, "acme-sbx", "rules-engine-chains");
manifest("stub", ["--file", chainsList, "--domain", "rules-engine-chains", "--id-field", "workflowId", "--name-field", "name", "--out-dir", CHAINS_OUT]);
check("upgrade setup: entry stubbed at depth metadata", JSON.parse(readFileSync(M, "utf8")).inventory["rules-engine-chains/wf-1"].depth === "metadata", null);
r = batch(["--domain", "rules-engine-chains", "--out-dir", CHAINS_OUT, "--bin", FAKE, "--upgrade", "--command", "gs-admin --json re chains describe --id {id}"]);
const chainDoc = readFileSync(join(CHAINS_OUT, "wf-1.md"), "utf8");
check("upgrade: stub file overwritten with the full describe doc", r.json?.documented === 1 && /Full describe doc/.test(chainDoc) && !/Metadata-only stub/.test(chainDoc), r);
check("upgrade: entry promoted to depth full", JSON.parse(readFileSync(M, "utf8")).inventory["rules-engine-chains/wf-1"].depth === "full", null);
check("upgrade: nothing left in the upgrade queue", r.json?.moreRemaining === false, r.json);
check(
  "upgrade: domainProgress is depth-aware ({ full, metadata, failed, total })",
  r.json?.domainProgress?.full === 1 && r.json?.domainProgress?.metadata === 0 &&
    r.json?.domainProgress?.failed === 0 && r.json?.domainProgress?.total === 1 &&
    r.json?.domainProgress?.documented === undefined,
  r.json?.domainProgress
);
check(
  "upgrade: stderr progress line shows full/total, not documented",
  /\[describe-batch\] 1\/1 in batch — domain 1\/1 full/.test(r.stderr) && !/documented/.test(r.stderr),
  r.stderr
);

// ── --upgrade: a failed ingest attempt stays in the queue and is retried ─────
const chainsBList = join(ROOT, "chains-b.json");
writeFileSync(chainsBList, JSON.stringify({ data: [{ workflowId: "wf-2", name: "Good Chain" }, { workflowId: "r-fail", name: "Doomed Chain" }] }));
manifest("upsert-batch", ["--file", chainsBList, "--domain", "rules-engine-chains-b", "--id-field", "workflowId", "--name-field", "name"]);
const CHAINS_B_OUT = join(ROOT, "acme-sbx", "rules-engine-chains-b");
manifest("stub", ["--file", chainsBList, "--domain", "rules-engine-chains-b", "--id-field", "workflowId", "--name-field", "name", "--out-dir", CHAINS_B_OUT]);
r = batch(["--domain", "rules-engine-chains-b", "--out-dir", CHAINS_B_OUT, "--bin", FAKE, "--upgrade", "--command", "gs-admin --json re chains describe --id {id}"]);
check("upgrade-fail: failure reported and queue not drained", r.json?.documented === 1 && r.json?.failed === 1 && r.json?.moreRemaining === true, r.json);
check(
  "upgrade-fail: domainProgress separates full from failed stubs",
  r.json?.domainProgress?.full === 1 && r.json?.domainProgress?.metadata === 0 &&
    r.json?.domainProgress?.failed === 1 && r.json?.domainProgress?.total === 2,
  r.json?.domainProgress
);
const failedStub = JSON.parse(readFileSync(M, "utf8")).inventory["rules-engine-chains-b/r-fail"];
check("upgrade-fail: entry keeps depth metadata for retry", failedStub.status === "failed" && failedStub.depth === "metadata", failedStub);
r = batch(["--domain", "rules-engine-chains-b", "--out-dir", CHAINS_B_OUT, "--bin", FAKE, "--upgrade", "--command", "gs-admin --json re chains describe --id {id}"]);
check("upgrade-fail: re-run retries the failed stub", r.json?.selected === 1 && r.json?.failed === 1, r.json);

// ── {name} substitution: pipe-bearing name passed as literal argv ────────────
const scList = join(ROOT, "scorecards.json");
writeFileSync(scList, JSON.stringify({ data: [{ scorecardId: "sc-1", name: "CS|Health|Overall" }, { scorecardId: "sc-2", name: null }] }));
manifest("upsert-batch", ["--file", scList, "--domain", "scorecard", "--id-field", "scorecardId", "--name-field", "name"]);
const SC_OUT = join(ROOT, "acme-sbx", "scorecard");
r = batch(["--domain", "scorecard", "--out-dir", SC_OUT, "--bin", FAKE, "--command", "gs-admin --json sc measures --name {name}"]);
check("name: entry without a recorded name marked failed", r.json?.failed === 1 && r.json?.failures[0]?.error.includes("{name}"), r.json);
const scDoc = readFileSync(join(SC_OUT, "sc-1.md"), "utf8");
check("name: pipe-bearing name reached the CLI as one literal arg", r.json?.documented === 1 && scDoc.includes("--name CS|Health|Overall"), scDoc.slice(0, 400));

// ── Template doc-mode: journey-email-templates auto-selects the compact doc ─
const tplList = join(ROOT, "templates.json");
writeFileSync(tplList, JSON.stringify({ data: [
  { templateId: "tpl-1", title: "Template tpl-1" },
  { templateId: "tpl-2", title: "Template tpl-2" },
  { templateId: "tpl-bad", title: "Bad Payload" },
] }));
manifest("upsert-batch", ["--file", tplList, "--domain", "journey-email-templates", "--id-field", "templateId", "--name-field", "title"]);
const TPL_OUT = join(ROOT, "acme-sbx", "journey-email-templates");
const TPL_DESCRIBE = "gs-admin --json jo email template --id {id}";
r = batch(["--domain", "journey-email-templates", "--out-dir", TPL_OUT, "--bin", FAKE, "--command", TPL_DESCRIBE]);
check("template: doc-mode auto-selected for journey-email-templates", r.json?.docMode === "template", r.json);
check("template: 2 documented, renderer failure marked and batch continued", r.code === 0 && r.json?.documented === 2 && r.json?.failed === 1, r);
check("template: bad payload failure names the missing field", /emailTemplate/.test(r.json?.failures?.[0]?.error ?? ""), r.json?.failures);
const tplDoc = readFileSync(join(TPL_OUT, "tpl-1.md"), "utf8");
check(
  "template: compact doc (key, decoded subject, plain body, re-fetch note)",
  tplDoc.includes("- key: journey-email-templates/tpl-1") && tplDoc.includes("- subject: Hi & welcome") &&
    tplDoc.includes("Plain body for tpl-1") && tplDoc.includes("jo email template --id tpl-1"),
  tplDoc.slice(0, 400)
);
check("template: no raw JSON or HTML embedded", !tplDoc.includes("```json") && !tplDoc.includes("HTML ONLY MARKER") && !tplDoc.includes("&lt;"), tplDoc);
inv = JSON.parse(readFileSync(M, "utf8")).inventory;
check(
  "template: entries marked documented at depth full with doc_path",
  inv["journey-email-templates/tpl-1"].status === "documented" && inv["journey-email-templates/tpl-1"].depth === "full" &&
    /tpl-1\.md$/.test(inv["journey-email-templates/tpl-1"].doc_path),
  inv["journey-email-templates/tpl-1"]
);

// Parity lock: standalone template-doc.mjs writes the identical doc for the same payload.
const payloadFile = join(ROOT, "tpl-1-describe.json");
writeFileSync(payloadFile, spawnSync(process.execPath, [FAKE, "--json", "jo", "email", "template", "--id", "tpl-1"], { encoding: "utf8" }).stdout);
const SOLO_OUT = join(ROOT, "solo-docs");
spawnSync(process.execPath, [join(SCRIPTS, "template-doc.mjs"), "--out-dir", SOLO_OUT, payloadFile], { encoding: "utf8" });
check("template: batch doc identical to standalone template-doc.mjs output", readFileSync(join(SOLO_OUT, "tpl-1.md"), "utf8") === tplDoc, tplDoc.slice(0, 200));

// Explicit --doc-mode raw override still writes the raw-JSON doc for this domain.
const tplList2 = join(ROOT, "templates-2.json");
writeFileSync(tplList2, JSON.stringify({ data: [{ templateId: "tpl-4", title: "Template tpl-4" }] }));
manifest("upsert-batch", ["--file", tplList2, "--domain", "journey-email-templates", "--id-field", "templateId", "--name-field", "title"]);
r = batch(["--domain", "journey-email-templates", "--out-dir", TPL_OUT, "--bin", FAKE, "--doc-mode", "raw", "--command", TPL_DESCRIBE]);
const rawDoc = readFileSync(join(TPL_OUT, "tpl-4.md"), "utf8");
check("template: --doc-mode raw override honored", r.json?.docMode === "raw" && rawDoc.includes("```json"), r.json);
r = batch(["--domain", "journey-email-templates", "--out-dir", TPL_OUT, "--bin", FAKE, "--doc-mode", "compact", "--command", TPL_DESCRIBE]);
check("template: unknown --doc-mode refused", r.code === 1 && /--doc-mode/.test(r.stderr), r);

// ── Recorded describe recipes: --command defaults to the index-time recording ─
const recFile = join(ROOT, "recorded.json");
writeFileSync(recFile, JSON.stringify({ data: [{ ruleId: "rec-1", name: "Recorded Rule" }] }));
manifest("upsert-batch", ["--file", recFile, "--domain", "re-recorded", "--id-field", "ruleId", "--name-field", "name", "--describe-command", "gs-admin --json re r describe --id {id}"]);
const REC_OUT = join(ROOT, "acme-sbx", "re-recorded");
r = batch(["--domain", "re-recorded", "--out-dir", REC_OUT, "--bin", FAKE]);
check("recipe: recorded command used when --command omitted", r.code === 0 && r.json?.commandSource === "recorded" && r.json?.documented === 1, r);
check("recipe: doc proves the recorded template ran", readFileSync(join(REC_OUT, "rec-1.md"), "utf8").includes("re r describe --id rec-1"), null);
// Bus F-641 (R26): a RECORDED command is untrusted input like a given one — one that points the CLI at another
// tenant is refused by the same gate, nothing called or marked.
manifest("upsert-batch", ["--file", recFile, "--domain", "re-hosted", "--id-field", "ruleId", "--name-field", "name", "--describe-command", "gs-admin --json --base-url https://acme--other.gainsightcloud.com re r describe --id {id}"]);
r = batch(["--domain", "re-hosted", "--out-dir", join(ROOT, "acme-sbx", "re-hosted"), "--bin", FAKE]);
check("recipe F-641: a recorded command carrying --base-url is refused by the gate (the tenant it would describe is not the one logged in)",
  r.code === 1 && /carries --base-url, which changes the tenant the CLI talks to — refusing/.test(r.stderr) && JSON.parse(readFileSync(M, "utf8")).inventory["re-hosted/rec-1"]?.status === "pending", r);
// gate-3 F-346: `--describe-command none` is the recorded LIST-ONLY decision —
// never a template to spawn. With no --command the script refuses and names
// the recording; an explicit --command still wins (the operator's override).
manifest("upsert-batch", ["--file", recFile, "--domain", "re-listonly", "--id-field", "ruleId", "--name-field", "name", "--describe-command", "none"]);
r = batch(["--domain", "re-listonly", "--out-dir", join(ROOT, "acme-sbx", "re-listonly"), "--bin", FAKE]);
check("recipe F-346: a recorded `none` is refused as a template, naming the list-only decision",
  r.code === 1 && /recorded as list-only/.test(r.stderr) && /--describe-command none/.test(r.stderr) && !/no describe-command recorded/.test(r.stderr), r);
r = batch(["--domain", "re-listonly", "--out-dir", join(ROOT, "acme-sbx", "re-listonly"), "--bin", FAKE, "--command", "gs-admin --json re r describe --id {id}"]);
check("recipe F-346: an explicit --command overrides the recorded `none`", r.code === 0 && r.json?.commandSource === "explicit" && r.json?.documented === 1, r);
const recFile2 = join(ROOT, "recorded-2.json");
writeFileSync(recFile2, JSON.stringify({ data: [{ ruleId: "rec-2", name: "Recorded Rule Two" }] }));
manifest("upsert-batch", ["--file", recFile2, "--domain", "re-recorded", "--id-field", "ruleId", "--name-field", "name"]);
r = batch(["--domain", "re-recorded", "--out-dir", REC_OUT, "--bin", FAKE, "--command", "gs-admin --json re chains describe --id {id}"]);
check("recipe: explicit --command overrides the recording", r.code === 0 && r.json?.commandSource === "explicit" && readFileSync(join(REC_OUT, "rec-2.md"), "utf8").includes("chains describe --id rec-2"), r.json);
r = batch(["--domain", "rules-engine-rules", "--out-dir", OUT, "--bin", FAKE]);
check("recipe: no recording and no --command refused with a recording hint", r.code === 1 && /--command is required/.test(r.stderr) && /--describe-command/.test(r.stderr), r);
const doomedFile = join(ROOT, "doomed.json");
writeFileSync(doomedFile, JSON.stringify({ data: [{ ruleId: "dm-1", name: "Doomed" }] }));
manifest("upsert-batch", ["--file", doomedFile, "--domain", "re-doomed", "--id-field", "ruleId", "--name-field", "name", "--describe-command", "gs-admin --json re r delete --id {id}"]);
r = batch(["--domain", "re-doomed", "--out-dir", join(ROOT, "acme-sbx", "re-doomed"), "--bin", FAKE]);
check("recipe: recorded MUTATING command refused by the gate", r.code === 1 && /MUTATING/.test(r.stderr), r);
manifest("upsert-batch", ["--file", doomedFile, "--domain", "re-doomed", "--id-field", "ruleId", "--name-field", "name", "--describe-command", "gs-admin --json re r frobnicate {id}"]);
r = batch(["--domain", "re-doomed", "--out-dir", join(ROOT, "acme-sbx", "re-doomed"), "--bin", FAKE]);
check("recipe: recorded UNKNOWN command refused fail-closed", r.code === 1 && /not in the catalog/.test(r.stderr), r);

// ── Program doc-mode: journey auto-selects the compact program doc ──────────
const progList = join(ROOT, "programs.json");
writeFileSync(progList, JSON.stringify({ data: [
  { programId: "prog-1", name: "Onboarding Journey" },
  { programId: "prog-bad", name: "Bad Payload Program" },
] }));
manifest("upsert-batch", ["--file", progList, "--domain", "journey", "--id-field", "programId", "--name-field", "name"]);
const PROG_OUT = join(ROOT, "acme-sbx", "journey");
const PROG_DESCRIBE = "gs-admin --json jo p describe --id {id}";
r = batch(["--domain", "journey", "--out-dir", PROG_OUT, "--bin", FAKE, "--command", PROG_DESCRIBE]);
check("program: doc-mode auto-selected for journey", r.json?.docMode === "program", r.json);
// F-429: the doc-mode follows what the domain was RECORDED from, not its
// folder name — a journey domain under another name, recorded from `jo p
// list`, still gets the compact program renderer.
manifest("upsert-batch", ["--file", progList, "--domain", "programs-renamed", "--id-field", "programId", "--name-field", "name", "--list-command", "gs-admin --json jo p list"]);
{
  const rr = batch(["--domain", "programs-renamed", "--out-dir", join(ROOT, "acme-sbx", "programs-renamed"), "--bin", FAKE, "--command", PROG_DESCRIBE]);
  check("program (F-429): a journey domain under another NAME, recorded from jo p list, still auto-selects the program doc-mode", rr.json?.docMode === "program", rr.json);
}
check("program: 1 documented, renderer failure marked and batch continued", r.code === 0 && r.json?.documented === 1 && r.json?.failed === 1, r);
check("program: bad payload failure names the missing id field", /programId/.test(r.json?.failures?.[0]?.error ?? ""), r.json?.failures);
const progDoc = readFileSync(join(PROG_OUT, "prog-1.md"), "utf8");
check(
  "program: compact doc (key, scalar bullets, re-fetch note)",
  progDoc.includes("- key: journey/prog-1") && progDoc.includes("- status: ACTIVE") &&
    progDoc.includes("jo p describe --id prog-1"),
  progDoc.slice(0, 400)
);
check(
  "program: geometry and UI state dropped everywhere",
  !/"x":/.test(progDoc) && !progDoc.includes('"zoom"') && !progDoc.includes('"canvas"') && !progDoc.includes("#fff"),
  progDoc
);
check(
  "program: semantic skeleton kept — nodes, conditions/timers, template ref",
  progDoc.includes('"templateId": "tpl-1"') && progDoc.includes('"timerValue": 3') && progDoc.includes("Send welcome"),
  progDoc
);
check(
  "program: PowerList config preserved verbatim (even drop-list keys inside it)",
  progDoc.includes('"sourceType": "CSV"') && progDoc.includes('"width": 99'),
  progDoc
);
check("program: embedded stepJson parsed, not left as an escaped string", progDoc.includes("embedded JSON parsed: stepJson") && !progDoc.includes("\\\"nodes\\\""), progDoc.slice(0, 600));
inv = JSON.parse(readFileSync(M, "utf8")).inventory;
check(
  "program: entries marked documented at depth full with doc_path",
  inv["journey/prog-1"].status === "documented" && inv["journey/prog-1"].depth === "full" && /prog-1\.md$/.test(inv["journey/prog-1"].doc_path),
  inv["journey/prog-1"]
);

// Parity lock: standalone program-doc.mjs writes the identical doc for the same payload.
const progPayloadFile = join(ROOT, "prog-1-describe.json");
writeFileSync(progPayloadFile, spawnSync(process.execPath, [FAKE, "--json", "jo", "p", "describe", "--id", "prog-1"], { encoding: "utf8" }).stdout);
const PROG_SOLO_OUT = join(ROOT, "solo-program-docs");
spawnSync(process.execPath, [join(SCRIPTS, "program-doc.mjs"), "--out-dir", PROG_SOLO_OUT, progPayloadFile], { encoding: "utf8" });
check("program: batch doc identical to standalone program-doc.mjs output", readFileSync(join(PROG_SOLO_OUT, "prog-1.md"), "utf8") === progDoc, progDoc.slice(0, 200));

// Explicit --doc-mode raw override still writes the raw-JSON doc for this domain.
const progList2 = join(ROOT, "programs-2.json");
writeFileSync(progList2, JSON.stringify({ data: [{ programId: "prog-4", name: "Raw Program" }] }));
manifest("upsert-batch", ["--file", progList2, "--domain", "journey", "--id-field", "programId", "--name-field", "name"]);
r = batch(["--domain", "journey", "--out-dir", PROG_OUT, "--bin", FAKE, "--doc-mode", "raw", "--command", PROG_DESCRIBE]);
check("program: --doc-mode raw override honored", r.json?.docMode === "raw" && readFileSync(join(PROG_OUT, "prog-4.md"), "utf8").includes("```json"), r.json);

// ── Content fingerprints + --if-changed: docs rewritten only on real change ──
// Non-vacuity (F-611): the fake's describes of one unchanged rule really differ
// call to call — in the per-call requestId (the envelope key set the CLI
// returns) — so the skip arms below measure the fingerprint, not a stable fake.
{
  const one = () => JSON.parse(spawnSync(process.execPath, [FAKE, "--json", "re", "r", "describe", "--id", "fp-1"], { encoding: "utf8" }).stdout);
  const [d1, d2] = [one(), one()];
  check(
    "if-changed rig: two describes of one rule differ in the per-call requestId and carry the captured envelope keys",
    typeof d1.requestId === "string" && d1.requestId !== d2.requestId &&
      isDeepStrictEqual(Object.keys(d1), Object.keys(rulesEnvelope(null, 0))),
    { keys: Object.keys(d1) }
  );
}
const fpList = join(ROOT, "fp-rules.json");
writeFileSync(fpList, JSON.stringify({ data: [{ ruleId: "fp-1", name: "Fingerprint Rule" }] }));
manifest("upsert-batch", ["--file", fpList, "--domain", "fp-rules", "--id-field", "ruleId", "--name-field", "name"]);
const FP_OUT = join(ROOT, "acme-sbx", "fp-rules");
r = batch(["--domain", "fp-rules", "--out-dir", FP_OUT, "--bin", FAKE, "--command", DESCRIBE]);
inv = JSON.parse(readFileSync(M, "utf8")).inventory;
const fp1 = inv["fp-rules/fp-1"].fingerprint;
check("fingerprint: documented entry carries a 40-hex payload fingerprint", r.code === 0 && /^[0-9a-f]{40}$/.test(fp1 ?? ""), inv["fp-rules/fp-1"]);

// Timestamp-only change (the fake bumps modifiedDate every run): skip the write
manifest("mark", ["--key", "fp-rules/fp-1", "--status", "stale", "--depth", "metadata"]);
writeFileSync(join(FP_OUT, "fp-1.md"), "# doc sentinel — must survive an unchanged --if-changed pass\n");
r = batch(["--domain", "fp-rules", "--out-dir", FP_OUT, "--bin", FAKE, "--command", DESCRIBE, "--if-changed"]);
check("if-changed: timestamp-only change skips the doc write", r.code === 0 && r.json?.skippedUnchanged === 1 && r.json?.unchangedKeys?.[0] === "fp-rules/fp-1" && r.json?.documented === 0, r.json);
check("if-changed: doc file untouched on the skip path", readFileSync(join(FP_OUT, "fp-1.md"), "utf8").includes("doc sentinel"), null);
inv = JSON.parse(readFileSync(M, "utf8")).inventory;
check("if-changed: entry re-marked documented, fingerprint kept", inv["fp-rules/fp-1"].status === "documented" && inv["fp-rules/fp-1"].fingerprint === fp1, inv["fp-rules/fp-1"]);
check("if-changed: skip path omits --depth (metadata-era entry NOT promoted to full)", inv["fp-rules/fp-1"].depth === "metadata", inv["fp-rules/fp-1"]);

// Real content change: doc rewritten, fingerprint updated
manifest("mark", ["--key", "fp-rules/fp-1", "--status", "stale"]);
r = batch(["--domain", "fp-rules", "--out-dir", FP_OUT, "--bin", FAKE, "--command", DESCRIBE, "--if-changed"], { FAKE_RULE_VERSION: "2" });
inv = JSON.parse(readFileSync(M, "utf8")).inventory;
check("if-changed: real content change rewrites the doc", r.code === 0 && r.json?.documented === 1 && r.json?.skippedUnchanged === 0 && readFileSync(join(FP_OUT, "fp-1.md"), "utf8").includes("- version: 2"), r.json);
check("if-changed: fingerprint updated on real change", /^[0-9a-f]{40}$/.test(inv["fp-rules/fp-1"].fingerprint ?? "") && inv["fp-rules/fp-1"].fingerprint !== fp1, inv["fp-rules/fp-1"]);

// No recorded fingerprint (legacy/pending entry): documents normally
const fpList2 = join(ROOT, "fp-rules-2.json");
writeFileSync(fpList2, JSON.stringify({ data: [{ ruleId: "fp-2", name: "Legacy Rule" }] }));
manifest("upsert-batch", ["--file", fpList2, "--domain", "fp-rules", "--id-field", "ruleId", "--name-field", "name"]);
r = batch(["--domain", "fp-rules", "--out-dir", FP_OUT, "--bin", FAKE, "--command", DESCRIBE, "--if-changed"]);
inv = JSON.parse(readFileSync(M, "utf8")).inventory;
check("if-changed: no recorded fingerprint documents normally + records one", r.code === 0 && r.json?.documented === 1 && r.json?.skippedUnchanged === 0 && existsSync(join(FP_OUT, "fp-2.md")) && /^[0-9a-f]{40}$/.test(inv["fp-rules/fp-2"].fingerprint ?? ""), r.json);

// Key-order permutation with identical content: canonicalization reads unchanged
manifest("mark", ["--key", "fp-rules/fp-1", "--status", "stale"]);
writeFileSync(join(FP_OUT, "fp-1.md"), "# permutation sentinel\n");
r = batch(["--domain", "fp-rules", "--out-dir", FP_OUT, "--bin", FAKE, "--command", DESCRIBE, "--if-changed"], { FAKE_RULE_VERSION: "2", FAKE_KEY_ORDER: "rev" });
check("if-changed: key-order permutation alone reads as unchanged (canonicalization)", r.code === 0 && r.json?.skippedUnchanged === 1 && readFileSync(join(FP_OUT, "fp-1.md"), "utf8").includes("permutation sentinel"), r.json);

// Deleted doc file: the skip requires the recorded doc to still exist —
// deleting a doc is the operator's way of forcing regeneration, and a skip
// there would mark documented with doc_path pointing at nothing.
manifest("mark", ["--key", "fp-rules/fp-1", "--status", "stale"]);
rmSync(join(FP_OUT, "fp-1.md"));
r = batch(["--domain", "fp-rules", "--out-dir", FP_OUT, "--bin", FAKE, "--command", DESCRIBE, "--if-changed"], { FAKE_RULE_VERSION: "2" });
check("if-changed: deleted doc regenerates despite an unchanged fingerprint", r.code === 0 && r.json?.documented === 1 && r.json?.skippedUnchanged === 0 && existsSync(join(FP_OUT, "fp-1.md")), r.json);

// ── F-614: a rule that only RAN is not a changed rule ────────────────────────
// The fake answers in the shape `re r describe` really returns (the rule under
// data.ruleDetails, keys captured at the pin); FAKE_RULE_RUNS moves its two
// run dates and nothing else. The rule is not re-documented and is listed as
// unchanged; a result that flips, or an edit, still re-documents it.
{
  const one = (/** @type {Record<string, string>} */ env) => JSON.parse(spawnSync(process.execPath, [FAKE, "--json", "re", "r", "describe", "--id", "run-1"], { encoding: "utf8", env: { ...process.env, ...env } }).stdout);
  const [d0, d3] = [one({ FAKE_RULE_RUNS: "0" }), one({ FAKE_RULE_RUNS: "3" })];
  // Every key of either describe is compared (a key present after the runs only would count as moved).
  const moved = [...new Set([...Object.keys(d0.data.ruleDetails), ...Object.keys(d3.data.ruleDetails)])].filter((k) => !isDeepStrictEqual(d0.data.ruleDetails[k], d3.data.ruleDetails[k]));
  check(
    "F-614 rig: a rule that ran differs from its earlier describe in its two run dates and nothing else in the rule",
    isDeepStrictEqual(moved.sort(), ["lastRunDate", "nextScheduledRun"]) && isDeepStrictEqual({ ...d0.data, ruleDetails: null }, { ...d3.data, ruleDetails: null }) && d0.data.ruleDetails.ruleId === "run-1",
    { moved }
  );
  const bad = spawnSync(process.execPath, [FAKE, "--json", "re", "r", "describe", "--id", "run-1"], { encoding: "utf8", env: { ...process.env, FAKE_RULE_RUNS: "three" } });
  check("F-614 rig: a FAKE_RULE_RUNS that is not a whole number is a harness fault, never a rule that did not run", bad.status === 97, { status: bad.status });
  // TWO rules: on the process route a run's first describe is a spawn, so the
  // second is the one whose rule-shaped payload travels the long-lived process.
  const RUN_KEYS = ["run-rules/run-1", "run-rules/run-2"];
  const runList = join(ROOT, "run-rules.json");
  writeFileSync(runList, JSON.stringify({ data: [{ ruleId: "run-1", name: "Scheduled Rule" }, { ruleId: "run-2", name: "Second Scheduled Rule" }] }));
  manifest("upsert-batch", ["--file", runList, "--domain", "run-rules", "--id-field", "ruleId", "--name-field", "name"]);
  const RUN_OUT = join(ROOT, "acme-sbx", "run-rules");
  const runBatch = (/** @type {Record<string, string>} */ env) => batch(["--domain", "run-rules", "--out-dir", RUN_OUT, "--bin", FAKE, "--command", DESCRIBE, "--if-changed"], env);
  const runInv = () => JSON.parse(readFileSync(M, "utf8")).inventory;
  const restale = () => { for (const k of RUN_KEYS) manifest("mark", ["--key", k, "--status", "stale"]); };
  const docOf = (/** @type {string} */ id) => readFileSync(join(RUN_OUT, `${id}.md`), "utf8");
  r = runBatch({ FAKE_RULE_RUNS: "0" });
  const runFps = RUN_KEYS.map((k) => runInv()[k].fingerprint);
  check("F-614 setup: both rules are documented with a fingerprint and each doc shows its run dates",
    r.code === 0 && r.json?.documented === 2 && runFps.every((f) => /^[0-9a-f]{40}$/.test(f ?? "")) && runFps[0] !== runFps[1] &&
      ["run-1", "run-2"].every((id) => /"lastRunDate": "1700003600000"/.test(docOf(id))), r.json);
  restale();
  for (const id of ["run-1", "run-2"]) writeFileSync(join(RUN_OUT, `${id}.md`), "# run sentinel — must survive a pass over a rule that only ran\n");
  r = runBatch({ FAKE_RULE_RUNS: "3" });
  check(
    "F-614: a rule whose only difference is its run dates is not re-documented and is listed as unchanged (both rules: one answered by a spawn, one through the run's route)",
    r.code === 0 && r.json?.documented === 0 && r.json?.skippedUnchanged === 2 && isDeepStrictEqual([...(r.json?.unchangedKeys ?? [])].sort(), RUN_KEYS) &&
      ["run-1", "run-2"].every((id) => docOf(id).includes("run sentinel")) && isDeepStrictEqual(RUN_KEYS.map((k) => runInv()[k].fingerprint), runFps),
    r.json
  );
  restale();
  r = runBatch({ FAKE_RULE_RUNS: "4", FAKE_RULE_RESULT: "FAILURE" });
  check("F-614: a last run that ended differently still re-documents the rule (a result is not a date)", r.code === 0 && r.json?.documented === 2 && r.json?.skippedUnchanged === 0 && ["run-1", "run-2"].every((id) => /"lastRunResult": "FAILURE"/.test(docOf(id))), r.json);
  restale();
  r = runBatch({ FAKE_RULE_RUNS: "4", FAKE_RULE_RESULT: "FAILURE", FAKE_RULE_ACTIVE: "0" });
  check("F-614: an edit to the rule still re-documents it", r.code === 0 && r.json?.documented === 2 && r.json?.skippedUnchanged === 0, r.json);
}

// ── F-623: a rule's schedule, read beside its describe ───────────────────────
// One `re r schedules --id` per rule whose describe succeeded and is not a
// Power List; the answer's fingerprint is recorded BESIDE the content
// fingerprint (schedule_fingerprint), so a schedule change re-documents the rule
// and a run does not; the doc carries the run snapshot. Two rules again, so one
// rule's two calls travel the run's route.
{
  const SCH_KEYS = ["sch-rules/sch-1", "sch-rules/sch-2"];
  const schList = join(ROOT, "sch-rules.json");
  writeFileSync(schList, JSON.stringify({ data: [{ ruleId: "sch-1", name: "Weekday Rule" }, { ruleId: "sch-2", name: "Second Weekday Rule" }] }));
  manifest("upsert-batch", ["--file", schList, "--domain", "sch-rules", "--id-field", "ruleId", "--name-field", "name"]);
  // A chain domain recorded from `re chains describe`, holding the chain the
  // chain-member arm names, with a doc path: the snapshot points at that doc.
  const chainList = join(ROOT, "sch-chains.json");
  writeFileSync(chainList, JSON.stringify({ data: [{ workflowId: "chain-1", name: "Acme nightly chain" }] }));
  manifest("upsert-batch", ["--file", chainList, "--domain", "sch-chains", "--id-field", "workflowId", "--name-field", "name", "--describe-command", "gs-admin --json re chains describe --id {id}"]);
  manifest("mark", ["--key", "sch-chains/chain-1", "--status", "documented", "--doc-path", "acme-sbx/sch-chains/chain-1.md"]);
  const SCH_OUT = join(ROOT, "acme-sbx", "sch-rules");
  const SCH_LOG = join(ROOT, "sch-calls.log");
  const schBatch = (/** @type {Record<string, string>} */ env, extra = ["--if-changed"]) => {
    rmSync(SCH_LOG, { force: true });
    return batch(["--domain", "sch-rules", "--out-dir", SCH_OUT, "--bin", FAKE, "--command", DESCRIBE, ...extra], { FAKE_RULE_RUNS: "0", FAKE_SCHEDULE_LOG: SCH_LOG, ...env });
  };
  const schCalls = () => (existsSync(SCH_LOG) ? readFileSync(SCH_LOG, "utf8").split("\n").filter(Boolean).map((l) => JSON.parse(l)) : []);
  const schInv = () => JSON.parse(readFileSync(M, "utf8")).inventory;
  const schRestale = () => { for (const k of SCH_KEYS) manifest("mark", ["--key", k, "--status", "stale"]); };
  const schDoc = (/** @type {string} */ id) => readFileSync(join(SCH_OUT, `${id}.md`), "utf8");
  const sentinel = () => { for (const id of ["sch-1", "sch-2"]) writeFileSync(join(SCH_OUT, `${id}.md`), "# schedule sentinel — survives only a skip\n"); };

  r = schBatch({}, []);
  const fps = SCH_KEYS.map((k) => schInv()[k].schedule_fingerprint);
  check("F-623: each rule's schedules are read once, by id, after its describe, and the summary counts them",
    r.code === 0 && r.json?.documented === 2 && r.json?.schedulesRead === 2 && schCalls().length === 2 &&
      isDeepStrictEqual(schCalls().map((a) => a[a.indexOf("--id") + 1]).sort(), ["sch-1", "sch-2"]), { json: r.json, calls: schCalls() });
  check("F-623: the schedules answer's fingerprint is recorded beside the content fingerprint, never in its place",
    fps.every((f) => /^[0-9a-f]{40}$/.test(f ?? "")) && SCH_KEYS.every((k) => /^[0-9a-f]{40}$/.test(schInv()[k].fingerprint ?? "") && schInv()[k].fingerprint !== schInv()[k].schedule_fingerprint), schInv()[SCH_KEYS[0]]);
  const d1 = schDoc("sch-1");
  check("F-623: the doc carries the run snapshot between its bullets and its JSON: read date, last and next run in the schedule's zone, the schedule with its cron, no chain",
    /\n## Runs and schedule — as read \d{4}-\d{2}-\d{2}\n/.test(d1) && d1.indexOf("## Runs and schedule") < d1.indexOf("```json") &&
      d1.includes("- Last run: 2023-11-14 15:13 America/Los_Angeles — SUCCESS") && d1.includes("- Schedule: Basic (CRON), time-based — cron `0 0 5 ? * MON-FRI *`, time zone America/Los_Angeles") &&
      d1.includes("- Rule chain: none"), d1.slice(0, 900));

  schRestale(); sentinel();
  r = schBatch({ FAKE_RULE_RUNS: "3" });
  check("F-623: a rule that ran with its schedule unchanged is skipped, both fingerprints kept (the schedule read again)",
    r.code === 0 && r.json?.documented === 0 && r.json?.skippedUnchanged === 2 && schCalls().length === 2 &&
      ["sch-1", "sch-2"].every((id) => schDoc(id).includes("schedule sentinel")) && isDeepStrictEqual(SCH_KEYS.map((k) => schInv()[k].schedule_fingerprint), fps), r.json);

  schRestale(); sentinel();
  r = schBatch({ FAKE_RULE_SCHEDULE_CRON: "0 30 6 ? * MON-FRI *" });
  check("F-623 (owner ruling R14): a schedule change alone re-documents the rule — the content fingerprint unchanged, the schedule fingerprint moved, the new cron in the doc",
    r.code === 0 && r.json?.documented === 2 && r.json?.skippedUnchanged === 0 &&
      SCH_KEYS.every((k, i) => schInv()[k].schedule_fingerprint !== fps[i]) && schDoc("sch-1").includes("cron `0 30 6 ? * MON-FRI *`"), r.json);

  // An entry documented before the read existed: same content fingerprint, no
  // schedule fingerprint. It is documented once, to put its schedule on file.
  const legacy = JSON.parse(readFileSync(M, "utf8"));
  for (const k of SCH_KEYS) delete legacy.inventory[k].schedule_fingerprint;
  writeFileSync(M, JSON.stringify(legacy, null, 2));
  schRestale(); sentinel();
  r = schBatch({ FAKE_RULE_SCHEDULE_CRON: "0 30 6 ? * MON-FRI *" });
  check("F-623: an entry with no schedule fingerprint on file (documented before the read) is documented once, then skipped",
    r.code === 0 && r.json?.documented === 2 && SCH_KEYS.every((k) => /^[0-9a-f]{40}$/.test(schInv()[k].schedule_fingerprint ?? "")), r.json);
  schRestale();
  r = schBatch({ FAKE_RULE_SCHEDULE_CRON: "0 30 6 ? * MON-FRI *" });
  check("F-623: …and the next pass skips it", r.code === 0 && r.json?.skippedUnchanged === 2, r.json);

  schRestale();
  r = schBatch({ FAKE_RULE_SCHEDULE: "chain" }, []);
  check("F-623: a rule in a chain says it has no schedule of its own and names the chain with the chain's doc path from the manifest",
    r.code === 0 && r.json?.documented === 2 && schDoc("sch-1").includes("- Schedule: none of its own") &&
      schDoc("sch-1").includes('- Rule chain: "Acme nightly chain" (its doc: acme-sbx/sch-chains/chain-1.md)'), schDoc("sch-1").slice(0, 900));

  schRestale(); sentinel();
  r = schBatch({ FAKE_RULE_SCHEDULE: "fail" }, []);
  check("F-623: a failed schedules read fails the entry naming it and writes no doc (never a doc saying no schedule on no evidence)",
    r.code === 0 && r.json?.failed === 2 && r.json?.documented === 0 && r.json?.failures.every((f) => /^schedules read failed:/.test(f.error)) &&
      ["sch-1", "sch-2"].every((id) => schDoc(id).includes("schedule sentinel")), r.json);
  schRestale();
  r = schBatch({ FAKE_RULE_SCHEDULE: "junk" }, []);
  check("F-623: a schedules answer outside the captured shape fails the entry naming the reader to re-derive",
    r.code === 0 && r.json?.failed === 2 && r.json?.failures.every((f) => /ruleSchedulesFromPayload/.test(f.error)), r.json);

  schRestale();
  r = schBatch({ FAKE_RULE_TYPE: "ADVANCED_OUTREACH_QUERY_BUILDER" }, []);
  check("F-623: a Power List rule is documented with no schedules read, and its snapshot says why",
    r.code === 0 && r.json?.documented === 2 && r.json?.schedulesRead === 0 && schCalls().length === 0 &&
      schDoc("sch-1").includes("- Schedule: not read — a Power List rule") && SCH_KEYS.every((k) => schInv()[k].schedule_fingerprint !== undefined), r.json);

  // A describe that fails asks no schedules read (a deleted rule answers one
  // with an empty list); an auth death on the schedules read stops the run.
  schRestale();
  r = schBatch({ FAKE_SPAWN_LOG: join(ROOT, "sch-auth.log"), FAKE_AUTH_AFTER: "1" }, []);
  check("F-623: a dead token on the schedules read stops the run as a describe's does — nothing marked for that rule",
    r.code === 0 && r.json?.aborted?.reason === "auth" && r.json?.documented === 0 && r.json?.failed === 0, r.json);
  rmSync(join(ROOT, "sch-auth.log"), { force: true }); rmSync(join(ROOT, "sch-auth.log.n"), { force: true });

  // Not a rule describe: no schedules read, whatever the payload.
  r = batch(["--domain", "sch-chains", "--out-dir", join(ROOT, "acme-sbx", "sch-chains"), "--bin", FAKE, "--statuses", "documented", "--limit", "1"], { FAKE_SCHEDULE_LOG: SCH_LOG });
  check("F-623: a command outside RULE_SCHEDULE_READS (a chain describe) reads no schedules and its summary carries no schedulesRead",
    r.code === 0 && !("schedulesRead" in (r.json ?? {})) && schCalls().length === 0, r.json);
}

// F-143 (mechanism as rewritten by F-156, comment corrected by F-209): a
// SKIPPED-unchanged entry's doc stays on disk, and docNameClaimer's snapshot
// of the files already in the output dir — taken before this pass's first
// write — forces the -dup suffix onto a case-colliding entry in ANY queue
// order. The skip path itself registers nothing (it `continue`s before
// claimBaseName); protection comes entirely from that pre-first-write disk
// snapshot, which also covers collisions across SEPARATE runs. Rig: document
// the lower-case id first (fingerprint + doc recorded), add the upper-case
// collider as a new entry, then one --if-changed batch — the skipped entry's
// doc must survive and the collider must land as -dup.
const fpCollide = join(ROOT, "fp-collide.json");
writeFileSync(fpCollide, JSON.stringify({ data: [{ ruleId: "col-a", name: "Lower" }] }));
manifest("upsert-batch", ["--file", fpCollide, "--domain", "fp-collide", "--id-field", "ruleId", "--name-field", "name"]);
const FP_COLLIDE_OUT = join(ROOT, "acme-sbx", "fp-collide");
r = batch(["--domain", "fp-collide", "--out-dir", FP_COLLIDE_OUT, "--bin", FAKE, "--command", DESCRIBE]);
check("if-changed collide rig: lower-case id documented with a fingerprint", r.code === 0 && r.json?.documented === 1, r.json);
const fpCollide2 = join(ROOT, "fp-collide-2.json");
writeFileSync(fpCollide2, JSON.stringify({ data: [{ ruleId: "COL-A", name: "Upper" }] }));
manifest("upsert-batch", ["--file", fpCollide2, "--domain", "fp-collide", "--id-field", "ruleId", "--name-field", "name"]);
manifest("mark", ["--key", "fp-collide/col-a", "--status", "stale"]);
r = batch(["--domain", "fp-collide", "--out-dir", FP_COLLIDE_OUT, "--bin", FAKE, "--command", DESCRIBE, "--if-changed"]);
const filesCollide = readdirSync(FP_COLLIDE_OUT).filter((f) => f.endsWith(".md"));
check(
  "if-changed: skipped-unchanged entry still blocks a case-colliding write (two files, one -dup) (F-143)",
  r.code === 0 && r.json?.skippedUnchanged === 1 && r.json?.documented === 1 && filesCollide.length === 2 && filesCollide.some((f) => f.includes("-dup")),
  { json: r.json, filesCollide }
);

// ── Docs agreement: the {id}-vs-{name} disambiguation is stated everywhere ──
// The same three sentences appear in the setup skill's index-scope-notes
// reference (GP-B5 DS-32 moved them there from the skill body), the operating
// model, and describe-batch.mjs's header — this lock keeps them in agreement
// (AGENTS.md: statements about the same topic must agree). The canon is only
// reachable through the skeleton's pointers (Phase 4's recording bullets and
// Phase 5's batch paragraph both name the reference), so the pointer itself is
// locked below too — a trimmed pointer would leave the canon green but
// unloaded (review round, B9).
const PLUGIN = join(SCRIPTS, "..");
const CANON = [
  "the describe identifier is always {id} — the manifest is keyed by it.",
  "{name} substitutes the display label and is only for commands that address by label (e.g. sc measures --name).",
  "dm objects therefore take --name {id}, not --name {name}.",
];
const normalize = (s) => s.replace(/`/g, "").replace(/^\s*\/\/ ?/gm, "").replace(/\s+/g, " ").toLowerCase();
for (const rel of ["skills/setup/references/index-scope-notes.md", "templates/operating-model.md", "scripts/describe-batch.mjs"]) {
  const text = normalize(readFileSync(join(PLUGIN, ...rel.split("/")), "utf8"));
  for (const s of CANON) {
    check(`canon: ${rel} states "${s.slice(0, 42)}…"`, text.includes(s), rel);
  }
}
{
  const skeleton = readFileSync(join(PLUGIN, "skills", "setup", "SKILL.md"), "utf8");
  const pointerCount = skeleton.split("references/index-scope-notes.md").length - 1;
  check("canon: the setup skeleton still points at index-scope-notes (>=2 sites — the canon is unloaded without them)",
    pointerCount >= 2, { pointerCount });
}

// ── F-046 (release review 2026-07-25): `get`-verb reads pass the verb gate ───
// `jo dd get` / `jo s get` are the natural --describe-command for two domains
// the setup skill indexes; the first allowlist refused them at batch runtime.
const ddList = join(ROOT, "dd.json");
writeFileSync(ddList, JSON.stringify({ data: [{ id: "dd-1", name: "Design One" }] }));
manifest("upsert-batch", ["--file", ddList, "--domain", "journey-data-designer", "--id-field", "id", "--name-field", "name"]);
// `jo dd get` addresses by --name (its `jo s get` sibling takes --id); the manifest key
// still substitutes as {id} per the describe-identifier rule.
r = batch(["--domain", "journey-data-designer", "--out-dir", join(ROOT, "acme-sbx", "journey-data-designer"), "--bin", FAKE, "--command", "gs-admin --json jo dd get --name {id}"]);
check("gate: get-verb pure-GET read admitted (jo dd get)", r.code === 0 && r.json?.documented === 1, r);

// ── CP-4 (CLI 1.0.6 adoption rider): the five scheduling/Events-Framework read
// verbs (`schedules`, `topics`, `events`, `s3-tasks`, `event-curl`) join
// READ_VERB_EXACT; the schedule-subscribe writers around them stay refused.
const schedList = join(ROOT, "sched.json");
writeFileSync(schedList, JSON.stringify({ data: [{ id: "sr-1", name: "Scheduled Rule" }] }));
manifest("upsert-batch", ["--file", schedList, "--domain", "re-sched", "--id-field", "id", "--name-field", "name"]);
const SCHED_OUT = join(ROOT, "acme-sbx", "re-sched");
r = batch(["--domain", "re-sched", "--out-dir", SCHED_OUT, "--bin", FAKE, "--command", "gs-admin --json re r schedules --rule-id {id}"]);
check("gate: schedules read verb admitted (1.0.6)", r.code === 0 && r.json?.documented === 1, r);
manifest("mark", ["--key", "re-sched/sr-1", "--status", "stale"]);
r = batch(["--domain", "re-sched", "--out-dir", SCHED_OUT, "--bin", FAKE, "--command", "gs-admin --json re r s3-tasks --rule-id {id}"]);
check("gate: hyphenated s3-tasks read verb admitted (1.0.6)", r.code === 0 && r.json?.documented === 1, r);
manifest("mark", ["--key", "re-sched/sr-1", "--status", "stale"]);
r = batch(["--domain", "re-sched", "--out-dir", SCHED_OUT, "--bin", FAKE, "--command", "gs-admin --json re r event-curl --rule-id {id}"]);
check("gate: event-curl read verb admitted (1.0.6)", r.code === 0 && r.json?.documented === 1, r);
// schedule-basic is catalog-non-mutating and on the SYNTHETIC ask-overrides
// list (the real list is empty since 1.0.8) — the override gate refuses it
// before the verb gate is ever consulted, pinning the gate ORDER.
r = batchOv(["--domain", "re-sched", "--out-dir", SCHED_OUT, "--bin", FAKE, "--command", "gs-admin --json re r schedule-basic --rule-id {id}"]);
check("gate: schedule-basic write refused via ask-overrides (synthetic list)", r.code === 1 && /ask-override list/.test(r.stderr), r);
// Shipped tree (empty list): the verb gate catches it instead.
r = batch(["--domain", "re-sched", "--out-dir", SCHED_OUT, "--bin", FAKE, "--command", "gs-admin --json re r schedule-basic --rule-id {id}"]);
check("gate: schedule-basic still refused with the shipped empty override list (verb gate)", r.code === 1 && /not a describe-shaped read/.test(r.stderr), r);

// ── wave-2 portability: launcher-shim --bin + case/suffix template gate ──────
// F-119: a .cmd/.bat/.ps1 --bin is refused up front with the JS-entry hint,
// BEFORE any spawn or manifest write — previously each asset was marked
// failed with an opaque `spawn EINVAL` and the batch exited 0.
const SHIM = join(ROOT, "fake-cli.cmd");
writeFileSync(SHIM, "@echo off\r\necho tripwire\r\n");
manifest("mark", ["--key", "re-sched/sr-1", "--status", "stale"]);
r = batch(["--domain", "re-sched", "--out-dir", SCHED_OUT, "--bin", SHIM, "--command", "gs-admin --json re r schedules --rule-id {id}"]);
check("resolveCli: launcher-shim --bin refused with the JS-entry hint (F-119)", r.code === 1 && /launcher shim/.test(r.stderr) && /JS entry/.test(r.stderr), r);
check("resolveCli: shim refusal precedes any manifest write", JSON.parse(readFileSync(M, "utf8")).inventory["re-sched/sr-1"].status === "stale", null);

// F-120: case/suffix spellings of gs-admin in a recorded template match like
// the guard's word matcher (stripLauncherSuffix) — the spelling is only ever
// MATCHED; execution still resolves the CLI via --bin/resolveCli.
r = batch(["--domain", "re-sched", "--out-dir", SCHED_OUT, "--bin", FAKE, "--command", "GS-Admin.CMD --json re r schedules --rule-id {id}"]);
check("gate: GS-Admin.CMD template spelling accepted (F-120)", r.code === 0 && r.json?.documented === 1, r);
r = batch(["--domain", "re-sched", "--out-dir", SCHED_OUT, "--bin", FAKE, "--command", "C:\\shims\\GS-ADMIN.CMD --json re r schedules --rule-id {id}"]);
check("gate: path-prefixed shim spelling reaches the --bin redirect (F-120)", r.code === 1 && /pass the binary via --bin/.test(r.stderr), r);
r = batch(["--domain", "re-sched", "--out-dir", SCHED_OUT, "--bin", FAKE, "--command", "gsadmin --json re r schedules --rule-id {id}"]);
check("gate: a genuinely different binary is still refused", r.code === 1 && /single gs-admin invocation/.test(r.stderr), r);

// F-125's in-run usedBaseNames guard, pinned here per F-139: unique ids can
// still collide as FILENAMES under case folding, so two assets differing only
// by case must produce two docs in one batch. Without the guard the second doc
// overwrites the first while the summary still counts both documented.
const collideList = join(ROOT, "collide.json");
writeFileSync(collideList, JSON.stringify({ data: [{ ruleId: "Rule-X", name: "Upper" }, { ruleId: "rule-x", name: "Lower" }] }));
manifest("upsert-batch", ["--file", collideList, "--domain", "re-collide", "--id-field", "ruleId", "--name-field", "name"]);
const COLLIDE_OUT = join(ROOT, "acme-sbx", "re-collide");
r = batch(["--domain", "re-collide", "--out-dir", COLLIDE_OUT, "--bin", FAKE, "--command", "gs-admin --json re r describe --id {id}"]);
{
  const filesC = readdirSync(COLLIDE_OUT);
  check(
    "collision: case-colliding ids in one batch get distinct docs (F-125/F-139)",
    r.code === 0 && r.json?.documented === 2 && filesC.length === 2 && filesC.some((f) => f.includes("-dup")),
    { code: r.code, documented: r.json?.documented, filesC }
  );
}

// ── F-188: the collision case where a pass sees only ONE member of the pair ──
// The block above pins one writer's IN-RUN collisions and F-143 pins one writer
// across passes, but neither can regress the disk key: both passes there see the
// same two ids in the same order, so an in-run-only Set mints the same names and
// every assertion still holds. The orphan F-156 exists for needs a pass that sees
// only ONE member — the realistic shape, since a collider is usually discovered
// by a LATER crawl. Then an in-run-only writer starts with an empty Set, claims
// the plain name, and on Windows/macOS that IS the other id's file: the first
// doc is silently overwritten and its entry's doc_path now points at another
// id's content. Sequence: stub one member, discover the collider and stub it
// alone, then deep-pass the whole domain across both.
// Fixture-authoring caveat: never name a helper file after both ids of the pair —
// on Windows/macOS those two filenames are ONE file, so the rig would silently
// test one id twice while looking like it tests two (F-188).
const xwFirst = join(ROOT, "cross-writer-1.json");
const xwSecond = join(ROOT, "cross-writer-2.json");
writeFileSync(xwFirst, JSON.stringify({ data: [{ ruleId: "rule-xw", name: "Lower" }] }));
writeFileSync(xwSecond, JSON.stringify({ data: [{ ruleId: "Rule-XW", name: "Upper" }] }));
const XW_OUT = join(ROOT, "acme-sbx", "re-xwriter");
const xwDocOf = (id) => JSON.parse(readFileSync(M, "utf8")).inventory[`re-xwriter/${id}`]?.doc_path;
const xwBody = (id) => readFileSync(join(ROOT, "acme-sbx", "re-xwriter", xwDocOf(id).split("/").pop()), "utf8");

// Pass 1 — the first crawl knows about one id only.
manifest("upsert-batch", ["--file", xwFirst, "--domain", "re-xwriter", "--id-field", "ruleId", "--name-field", "name"]);
manifest("stub", ["--file", xwFirst, "--domain", "re-xwriter", "--id-field", "ruleId", "--name-field", "name", "--out-dir", XW_OUT]);
check("one-member: first crawl writes a single stub doc (F-188 setup)", readdirSync(XW_OUT).length === 1, readdirSync(XW_OUT));

// Pass 2 — a LATER crawl discovers the case-collider and stubs it ALONE. Only the
// on-disk key can protect the first doc here; this run's own Set is empty.
manifest("upsert-batch", ["--file", xwSecond, "--domain", "re-xwriter", "--id-field", "ruleId", "--name-field", "name"]);
manifest("stub", ["--file", xwSecond, "--domain", "re-xwriter", "--id-field", "ruleId", "--name-field", "name", "--out-dir", XW_OUT]);
const xwTwo = readdirSync(XW_OUT).sort();
check(
  "one-member: a later pass over the collider ALONE does not overwrite the first doc (F-156/F-188)",
  xwTwo.length === 2 && xwTwo.some((f) => f.includes("-dup")) && !xwTwo.some((f) => f.includes("~")),
  xwTwo
);
check(
  "one-member: each entry's doc_path is distinct and holds its OWN id (F-156/F-188)",
  xwDocOf("rule-xw").toLowerCase() !== xwDocOf("Rule-XW").toLowerCase() &&
    xwBody("rule-xw").includes("re-xwriter/rule-xw") &&
    xwBody("Rule-XW").includes("re-xwriter/Rule-XW"),
  { lower: xwDocOf("rule-xw"), upper: xwDocOf("Rule-XW") }
);

// Pass 3 — the deep pass, a DIFFERENT writer, over both members in the same dir.
r = batch(["--domain", "re-xwriter", "--out-dir", XW_OUT, "--bin", FAKE, "--upgrade", "--command", DESCRIBE]);
const xwAfter = readdirSync(XW_OUT).sort();
check(
  "cross-writer: deep pass reuses both stub filenames — no orphan, no third file (F-156/F-188)",
  r.json?.documented === 2 && JSON.stringify(xwAfter) === JSON.stringify(xwTwo),
  { documented: r.json?.documented, xwTwo, xwAfter }
);
check(
  "cross-writer: both docs upgraded in place, each still holding its own id (F-156/F-188)",
  ["rule-xw", "Rule-XW"].every((id) => {
    const t = xwBody(id);
    return /Full describe doc/.test(t) && !/Metadata-only stub/.test(t) && t.includes(`re-xwriter/${id}`);
  }),
  { lower: xwDocOf("rule-xw"), upper: xwDocOf("Rule-XW") }
);

// ── F-165: a value-taking flag left as the LAST token has lost its value ─────
// The email-report gap-fill fences pass `--limit <budget>` last to this script
// as well as to manifest.mjs, so an empty placeholder substitution must not be
// read as "flag absent" — here that would silently swap the caller's budget for
// this script's default of 25 rather than failing.
{
  let r = batch(["--domain", "journey-email-templates", "--command", "noop", "--out-dir", ROOT, "--limit"]);
  check("trailing bare --limit rejected, not read as absent (F-165)", r.code === 1 && /--limit requires a value/.test(r.stderr), r);
  r = batch(["--domain", "journey-email-templates", "--command", "noop", "--out-dir"]);
  check("trailing bare --out-dir rejected too (opt-level guard, F-165)", r.code === 1 && /--out-dir requires a value/.test(r.stderr), r);

  // ── review-gate F-170: --limit 0 is a bounded no-op, matching mark's contract ─
  // The email-report fences feed one computed budget placeholder to BOTH scripts;
  // mark accepts 0, so a zero budget must not be a usage error here.
  // --bin kept for the eager-validation lane (F-119/F-150 stay up-front); the
  // environment-dependence F-191 saw here is gone since F-192 made no-bin
  // resolution lazy — the no-bin no-op is pinned separately below.
  r = batch(["--domain", "journey-email-templates", "--command", "gs-admin --json jo email template --id {id}", "--out-dir", ROOT, "--bin", FAKE, "--limit", "0"]);
  check("--limit 0 selects nothing at exit 0 (F-170)", r.code === 0 && r.json?.selected === 0 && r.json?.documented === 0, r);
  r = batch(["--domain", "journey-email-templates", "--command", "gs-admin --json jo email template --id {id}", "--out-dir", ROOT, "--limit", "-1"]);
  check("negative --limit still rejected (F-170)", r.code === 1 && /non-negative/.test(r.stderr), r);

  // ── review-gate F-171: duplicated flag with a bare trailing repeat fails ────
  r = batch(["--domain", "journey-email-templates", "--command", "noop", "--out-dir", ROOT, "--limit", "1", "--limit"]);
  check("valued --limit with a bare trailing repeat rejected (F-171)", r.code === 1 && /--limit requires a value/.test(r.stderr), r);

  // ── F-620: the bag's repeat rule reaches this script through its real process ─
  // The finding's own repro: --limit 1 --limit 5 used the first value and said nothing. Refused before the batch
  // selects or describes anything: the manifest is byte-equal afterwards and no summary is printed.
  const before = readFileSync(M, "utf8");
  r = batch(["--domain", "journey-email-templates", "--command", "gs-admin --json jo email template --id {id}", "--out-dir", ROOT, "--bin", FAKE, "--limit", "1", "--limit", "5"]);
  check("F-620 a flag given twice is refused through describe-batch's own process (exit 1, the flag named), before any selection or describe",
    r.code === 1 && r.stderr.includes("describe-batch.mjs: --limit is given more than once") && r.json === null && readFileSync(M, "utf8") === before, r);
}

// ── F-192: CLI resolution is lazy — a bounded no-op exits 0 on EVERY OS ──────
// Without --bin, and with resolution forced to fail everywhere (PATH scrubbed,
// so `npm root -g` cannot run and no shim can be found), a --limit 0 no-op
// must still exit 0: resolution happens at the first real spawn, not at
// startup. Pre-F-192 this diverged — POSIX exited 0 via the unconditional
// bare-shim fallback while win32 fail-closed at module load — and the POSIX
// fallback now requires the shim to actually exist on PATH, so the eager
// mutant is red on every OS, not just Windows.
{
  const r = batch(
    ["--domain", "journey-email-templates", "--command", "gs-admin --json jo email template --id {id}", "--out-dir", ROOT, "--limit", "0"],
    { PATH: "", Path: "" }
  );
  check("no-bin --limit 0 no-op exits 0 with resolution unreachable (F-192)", r.code === 0 && r.json?.selected === 0 && r.json?.documented === 0, r);
}

// ── F-204: the ask-overrides read is BOM-tolerant ────────────────────────────
// A BOM'd ask-overrides.json (a Windows editor re-saving an INSTALLED plugin
// copy) must not silently no-op the override gate: the refusal must still be
// the override one, not the downstream verb-gate one. Runs a COPY of the
// script tree so the real hooks file is never touched; the override file is
// the SYNTHETIC list (the shipped one is empty since 1.0.8, and an empty list
// would make this pin vacuous); the BOM is built via fromCharCode so this
// file never carries invisible literals (the F-130 rule).
{
  const TREE = join(ROOT, "bom-tree");
  mkdirSync(join(TREE, "scripts"), { recursive: true });
  mkdirSync(join(TREE, "hooks"), { recursive: true });
  for (const f of ["describe-batch.mjs", "doc-lib.mjs", "engagement-query.mjs"]) {
    writeFileSync(join(TREE, "scripts", f), readFileSync(join(SCRIPTS, f)));
  }
  writeFileSync(
    join(TREE, "hooks", "ask-overrides.json"),
    String.fromCharCode(0xfeff) + SYN_OVERRIDES
  );
  const res = spawnSync(
    process.execPath,
    [join(TREE, "scripts", "describe-batch.mjs"), "--manifest", M, "--domain", "re-sched", "--out-dir", join(ROOT, "bom-out"), "--bin", FAKE, "--command", "gs-admin --json re r schedule-basic --rule-id {id}"],
    { encoding: "utf8" }
  );
  check("BOM'd ask-overrides still refuses via the override gate (F-204)", res.status === 1 && /ask-override list/.test(res.stderr), { code: res.status, err: res.stderr.trim() });
}

// ── F-208(b): stripBom's negative contract, pinned at the unit level ─────────
// ── W9 (GP-B5 B13): designer doc-mode — three levels, spawn budget + resume ─
// Fixture shapes authored from the routed handler at CLI 1.0.8 and the live
// probe of 2026-09-02 (summary rows; the 14 `_task*` tables; `_taskFieldDetail`
// key/value rows; the "(MAX)" suffix; a duplicate label). Fictional values.
{
  const ddList = join(ROOT, "dd.json");
  writeFileSync(ddList, JSON.stringify({ data: [
    { templateId: "dd-1", name: "Acme Rollup" }, { templateId: "dd-2", name: "Acme Broken" }, { templateId: "dd-3", name: "Acme Field Only" },
    { templateId: "dd-4", name: "Acme Miscounted" }, { templateId: "dd-5", name: "Acme Scalar" }, { templateId: "dd-6", name: "Acme Fallback" },
  ] }));
  manifest("upsert-batch", ["--file", ddList, "--domain", "data-designer", "--id-field", "templateId", "--name-field", "name", "--describe-command", "gs-admin --json dd t describe --template-id {id}"]);
  const DD_OUT = join(ROOT, "acme-sbx", "data-designer");
  const FX = join(ROOT, "dd-fixture.json");
  const LOG = join(ROOT, "dd-log.txt");
  const detailRows = (kv) => Object.entries(kv).map(([k, v]) => ({ _key: k, _value: v }));
  const fx = {
    templates: {
      "dd-1": {
        name: "Acme Rollup",
        tasks: [
          { taskId: "t1", taskName: "Companies", taskType: "mdaExtract", _parents: "", _object: "company", _connType: "MDA", _fieldCount: 3, _filterCount: 0, _groupByCount: 0 },
          { taskId: "t2", taskName: "Merge", taskType: "join", _parents: "t1", _object: "", _connType: "MDA", _fieldCount: 2, _filterCount: 0, _groupByCount: 0 },
        ],
        details: {
          t1: { _taskDetailRows: detailRows({ "Task ID": "t1", Name: "Companies", Type: "mdaExtract", Parents: "—", Children: "t2", Source: "company (MDA)", "Show Fields": "3" }),
                _taskShowFields: [{ _index: 1, _field: "ARR (MAX)", _type: "NUMBER", _calc: "—" }, { _index: 2, _field: "Name", _type: "STRING", _calc: "—" }, { _index: 3, _field: "Name", _type: "STRING", _calc: "—" }] },
          t2: { _taskDetailRows: detailRows({ "Task ID": "t2", Name: "Merge", Type: "join", Parents: "t1", Children: "—", "Join Type": "LEFT", "Fields (t1)": "Companies: ARR, Name (2)" }),
                _taskJoinConditions: [{ _index: 1, _left: "Companies.Gsid", _op: "EQ", _right: "Companies.Gsid" }] },
        },
        fields: {
          t1: { ARR: detailRows({ "Display Name": "ARR", "Field Name": "Arr__gc", "Source Object": "company", Connection: "MDA", Aggregation: "MAX" }), Name: detailRows({ "Display Name": "Name", "Field Name": "Name", "Source Object": "company", Connection: "MDA" }) },
          t2: { ARR: detailRows({ "Display Name": "ARR", "Field Name": "Arr__gc" }), Name: detailRows({ "Display Name": "Name", "Field Name": "Name" }) },
        },
      },
      "dd-2": {
        name: "Acme Broken",
        tasks: [
          { taskId: "t1", taskName: "A", taskType: "mdaExtract", _parents: "", _object: "company", _connType: "MDA", _fieldCount: 1, _filterCount: 0, _groupByCount: 0 },
          { taskId: "t-fail", taskName: "B", taskType: "mdaExtract", _parents: "", _object: "gsuser", _connType: "MDA", _fieldCount: 1, _filterCount: 0, _groupByCount: 0 },
        ],
        details: { t1: { _taskShowFields: [{ _index: 1, _field: "Broken", _type: "STRING", _calc: "—" }] } },
        fields: { t1: {} },
      },
      // Every TASK drills fine; exactly one FIELD is refused by the CLI's
      // not-found sentence — a PERMANENT gap (review round): recorded, not
      // retried, not blocking (the field axis of "complete" is the RETRYABLE
      // failure only — mutation M18 covers that arm in doc-lib-fixtures).
      "dd-3": {
        name: "Acme Field Only",
        tasks: [{ taskId: "t1", taskName: "A", taskType: "mdaExtract", _parents: "", _object: "company", _connType: "MDA", _fieldCount: 2, _filterCount: 0, _groupByCount: 0 }],
        details: { t1: { _taskShowFields: [{ _index: 1, _field: "Fine", _type: "STRING", _calc: "—" }, { _index: 2, _field: "Broken", _type: "STRING", _calc: "—" }] } },
        fields: { t1: { Fine: detailRows({ "Display Name": "Fine", "Field Name": "Fine__gc" }) } },
      },
      // The template's own count disagrees with the readable task rows — the
      // task-row shape gate (review round).
      "dd-4": { name: "Acme Miscounted", taskCount: 3, tasks: [{ taskId: "t1", taskName: "A", taskType: "mdaExtract", _parents: "", _object: "company", _connType: "MDA", _fieldCount: 0, _filterCount: 0, _groupByCount: 0 }], details: { t1: {} }, fields: { t1: {} } },
      // A JSON scalar on stdout (the designer arm's own failure contract).
      "dd-5": { name: "Acme Scalar", scalar: "unauthorized", tasks: [], details: {}, fields: {} },
      // The spelling fallback: an UNKNOWN trailing group is a label until the
      // CLI refuses it, then the shape-stripped base is tried; a known suffix
      // is tried stripped first and whole on refusal.
      "dd-6": {
        name: "Acme Fallback",
        tasks: [{ taskId: "t1", taskName: "A", taskType: "mdaExtract", _parents: "", _object: "company", _connType: "MDA", _fieldCount: 3, _filterCount: 0, _groupByCount: 0 }],
        details: { t1: { _taskShowFields: [{ _index: 1, _field: "Growth (new_fn)", _type: "NUMBER", _calc: "ƒ" }, { _index: 2, _field: "Rollup (v2)", _type: "STRING", _calc: "—" }, { _index: 3, _field: "Total (SUM)", _type: "NUMBER", _calc: "—" }] } },
        fields: { t1: { Growth: detailRows({ "Display Name": "Growth", "Field Name": "Growth__gc" }), "Rollup (v2)": detailRows({ "Display Name": "Rollup (v2)", "Field Name": "Rollup_v2__gc" }), "Total (SUM)": detailRows({ "Display Name": "Total (SUM)", "Field Name": "Total__gc" }) } },
      },
    },
  };
  writeFileSync(FX, JSON.stringify(fx));
  const ENV = { FAKE_DD: FX, FAKE_DD_LOG: LOG };
  // These arms are the FIELD-BY-FIELD specification (every merge-task field asked), so they name `--merge-fields full`;
  // the default (a merge's fields taken from its source tasks, R17/R24) has its own arms, "Merge tasks", below.
  const dd = (args, env = {}) => batch(["--domain", "data-designer", "--out-dir", DD_OUT, "--bin", FAKE, ...(args.includes("--doc-mode") ? [] : ["--merge-fields", "full"]), ...args], { ...ENV, ...env });
  const argLines = () => (existsSync(LOG) ? readFileSync(LOG, "utf8").trim().split("\n").filter(Boolean).map((l) => JSON.parse(l)) : []);
  const resetLog = () => rmSync(LOG, { force: true });
  const fenceOf = (file) => { const t = readFileSync(join(DD_OUT, file), "utf8"); const m = /```json\n([\s\S]*?)\n```/.exec(t); return { text: t, payload: JSON.parse(m[1]) }; };
  const invOf = (key) => JSON.parse(readFileSync(M, "utf8")).inventory[key];
  const normKb = (kb) => JSON.stringify({ ...kb, capturedAt: null });

  // ── One-shot: dd-1 completes in one invocation ─────────────────────────
  resetLog();
  let r = dd(["--limit", "1"]);
  check("W9 one-shot: doc-mode auto-selected for data-designer; recorded describe-command used", r.code === 0 && r.json?.docMode === "designer" && r.json?.commandSource === "recorded", r);
  check("W9 one-shot: 1 documented; spawns = 1 template + 2 tasks + 4 fields (the duplicate label is ONE key); thisRun counts this run's item outcomes", r.json?.documented === 1 && r.json?.drilldowns?.spawnsUsed === 7 && r.json?.drilldowns?.spawns?.task === 2 && r.json?.drilldowns?.spawns?.field === 4 && r.json?.drilldowns?.thisRun?.tasksOk === 2 && r.json?.drilldowns?.thisRun?.fieldsOk === 4 && r.json?.drilldowns?.entries?.documented === 1 && r.json?.drilldowns?.budgetExhausted === false, r.json?.drilldowns);
  const oneShot = fenceOf("dd-1.md");
  const kb1 = oneShot.payload.data._kb;
  // F-603: the header prints `- name:` and the body's own `name` (the same text) is not printed again; the fence keeps it.
  check("F-603 one-shot: the designer doc's key list prints name ONCE, the fence still carries the body's name, and the summary counts the parent describe as spawns.describe",
    (oneShot.text.match(/^- name: /gm) ?? []).length === 1 && typeof oneShot.payload.data.name === "string" && r.json?.drilldowns?.spawns?.describe === 1 && !("template" in (r.json?.drilldowns?.spawns ?? {})),
    [oneShot.text.split("\n").filter((l) => /^- name: /.test(l)), r.json?.drilldowns?.spawns]);
  check("W9 one-shot: composite under data._kb — every task ok, every field ok, the aggregated label keyed STRIPPED with its suffix recorded, the duplicate counted on its key", kb1?.version === 1 && kb1.tasks.t1.status === "ok" && kb1.tasks.t2.status === "ok" && kb1.fields.t1.ARR?.status === "ok" && kb1.fields.t1.ARR.suffix === "MAX" && kb1.fields.t1.Name?.duplicates === 1 && !("ARR (MAX)" in kb1.fields.t1) && kb1.fields.t2.ARR?.source === "join", kb1);
  check("W9 one-shot: task tables and field detail rows stored verbatim; the template body keeps its summary rows and empty tables", kb1?.taskDetails?.t1?._taskShowFields?.length === 3 && kb1.fieldDetails.t1.ARR.some((x) => x._key === "Field Name" && x._value === "Arr__gc") && oneShot.payload.data._tasks.length === 2 && oneShot.payload.data._taskShowFields.length === 0, null);
  check("W9 one-shot: provenance line states the outcome, no INCOMPLETE", /^> Full describe doc \(designer doc-mode: template describe \+ task\/field drilldowns — 2\/2 task\(s\), 4\/4 field\(s\) drilled, 1 duplicate label\(s\)\) — generated by describe-batch\.mjs, captured /m.test(oneShot.text) && !/INCOMPLETE/.test(oneShot.text), oneShot.text.split("\n")[2]);
  const e1 = invOf("data-designer/dd-1");
  check("W9 one-shot: entry documented at depth full with doc_path + fingerprint", e1.status === "documented" && e1.depth === "full" && /dd-1\.md$/.test(e1.doc_path) && /^[0-9a-f]{40}$/.test(e1.fingerprint), e1);
  const calls = argLines();
  check("W9 one-shot: the drilldown argv = the recorded template's argv + literal `--task-id <t>` (+ `--field <label>`), the suffix STRIPPED for the field call and never sent whole", calls.some((a) => a.join(" ") === "--json dd t describe --template-id dd-1 --task-id t1") && calls.some((a) => a.join(" ") === "--json dd t describe --template-id dd-1 --task-id t1 --field ARR") && !calls.some((a) => a.includes("ARR (MAX)")), calls);
  check("W9 one-shot: the duplicate label is drilled ONCE", calls.filter((a) => a.join(" ").endsWith("--task-id t1 --field Name")).length === 1, calls);

  // ── --if-changed: a COMPLETE composite of the same content skips ───────
  r = dd(["--statuses", "documented", "--if-changed", "--limit", "1"]);
  check("W9 if-changed: complete composite + same fingerprint → skipped, no drilldown spawned", r.json?.skippedUnchanged === 1 && r.json?.drilldowns?.spawns?.task === 0, r.json);
  // …but a summary-only doc (earlier plugin version) documents normally.
  {
    const stripped = JSON.parse(JSON.stringify(oneShot.payload));
    delete stripped.data._kb;
    const fence = /```json\n([\s\S]*?)\n```/.exec(oneShot.text)[1];
    writeFileSync(join(DD_OUT, "dd-1.md"), oneShot.text.replace(fence, JSON.stringify(stripped, null, 2)));
  }
  check("W9 if-changed setup: summary-only doc written (no _kb)", !fenceOf("dd-1.md").payload.data._kb, null);
  r = dd(["--statuses", "documented", "--if-changed", "--limit", "1"]);
  check("W9 if-changed: a summary-only doc is NOT skipped — it upgrades to the composite", r.json?.skippedUnchanged === 0 && r.json?.documented === 1 && !!fenceOf("dd-1.md").payload.data._kb, r.json);

  // ── Budget + resume: cut after 3 spawns, finish on the next run ────────
  manifest("mark", ["--key", "data-designer/dd-1", "--status", "stale"]);
  rmSync(join(DD_OUT, "dd-1.md"), { force: true });
  resetLog();
  r = dd(["--limit", "1", "--spawn-budget", "3"]);
  const cut = fenceOf("dd-1.md");
  check("W9 budget: the run stops at the budget — nothing marked, entry still stale, budgetExhausted + moreRemaining true, 3 spawns — and NO `aborted` (distinguishable by field from a DB-3/DB-4 abort)", r.code === 0 && r.json?.documented === 0 && r.json?.drilldowns?.budgetExhausted === true && r.json?.moreRemaining === true && r.json?.drilldowns?.spawnsUsed === 3 && invOf("data-designer/dd-1").status === "stale" && r.json?.aborted === undefined, r.json);
  check("W9 budget: the partial doc is on disk and SAYS so — t1 ok, t2 pending, one field ok, provenance INCOMPLETE", cut.payload.data._kb.tasks.t1.status === "ok" && cut.payload.data._kb.tasks.t2.status === "pending" && Object.values(cut.payload.data._kb.fields.t1).filter((f) => f.status === "ok").length === 1 && /INCOMPLETE — resumes on the next describe-batch run/.test(cut.text), cut.text.split("\n")[2]);
  check("W9 budget: stderr progress line reports spawns used against the budget", /\(spawns 3\/3\)/.test(r.stderr), r.stderr);
  resetLog();
  r = dd(["--limit", "1"]);
  const resumed = fenceOf("dd-1.md");
  check("W9 resume: the next run resumes from the doc (resumedEntries 1), re-runs the template once, drills only what was missing (1 field + 1 task + 2 fields = 5 spawns), completes — and thisRun counts ONLY this run's items (1 task, 3 fields), not the composite's totals", r.json?.documented === 1 && r.json?.drilldowns?.resumedEntries === 1 && r.json?.drilldowns?.spawnsUsed === 5 && r.json?.drilldowns?.spawns?.describe === 1 && r.json?.drilldowns?.thisRun?.tasksOk === 1 && r.json?.drilldowns?.thisRun?.fieldsOk === 3, r.json?.drilldowns);
  check("W9 resume: the resumed composite EQUALS the one-shot composite (modulo capturedAt) — the A-6 identity lock on resume", normKb(resumed.payload.data._kb) === normKb(kb1), { resumed: resumed.payload.data._kb, oneShot: kb1 });
  check("W9 resume: an already-ok field is never re-spawned", !argLines().some((a) => a.join(" ").endsWith("--task-id t1 --field ARR")), argLines());

  // ── F-602: a budget cut on an entry selected AT status documented (a re-describe through
  // --statuses documented) marks it stale, so the ordinary loop resumes it as the banner says;
  // before the fix the entry stayed documented and no ordinary run selected it (selected 0).
  rmSync(join(DD_OUT, "dd-1.md"), { force: true });
  const before602 = invOf("data-designer/dd-1").status;
  r = dd(["--limit", "1", "--statuses", "documented", "--spawn-budget", "3"]);
  check("F-602 cut: a documented entry re-described under --statuses documented and cut by the budget is marked stale, its doc INCOMPLETE on disk",
    before602 === "documented" && r.json?.drilldowns?.budgetExhausted === true && invOf("data-designer/dd-1").status === "stale" && /INCOMPLETE/.test(fenceOf("dd-1.md").text), [before602, r.json?.drilldowns, invOf("data-designer/dd-1").status]);
  r = dd(["--limit", "1"]);
  check("F-602 resume: the ordinary loop (no --statuses) selects it and completes it", r.json?.documented === 1 && r.json?.drilldowns?.resumedEntries === 1 && invOf("data-designer/dd-1").status === "documented", r.json);

  // ── Resume restarts when the template CONTENT changed under a partial doc ──
  manifest("mark", ["--key", "data-designer/dd-1", "--status", "stale"]);
  rmSync(join(DD_OUT, "dd-1.md"), { force: true });
  r = dd(["--limit", "1", "--spawn-budget", "3"]);
  check("W9 restart setup: partial doc on disk again", r.json?.drilldowns?.budgetExhausted === true && !!fenceOf("dd-1.md").payload.data._kb, r.json?.drilldowns);
  const fxChanged = JSON.parse(JSON.stringify(fx));
  fxChanged.templates["dd-1"].name = "Acme Rollup v2"; // content change, same task ids
  writeFileSync(FX, JSON.stringify(fxChanged));
  resetLog();
  r = dd(["--limit", "1"]);
  writeFileSync(FX, JSON.stringify(fx));
  check("W9 restart: a changed template fingerprint discards the partial composite — resumedEntries 0 and the full 7 spawns run again", r.json?.documented === 1 && r.json?.drilldowns?.resumedEntries === 0 && r.json?.drilldowns?.spawnsUsed === 7, r.json?.drilldowns);
  check("W9 restart: the rebuilt composite records the NEW fingerprint", fenceOf("dd-1.md").payload.data._kb.templateFingerprint === invOf("data-designer/dd-1").fingerprint && fenceOf("dd-1.md").payload.data._kb.templateFingerprint !== kb1.templateFingerprint, null);

  // ── Failures: retryable vs permanent, the task-count gate, a scalar payload, the spelling fallback ──
  resetLog();
  r = dd(["--limit", "9"]);
  const e2 = invOf("data-designer/dd-2");
  const broken = fenceOf("dd-2.md");
  check("W9 failure (retryable): dd-2's TASK drilldown failed on transport → entry marked failed naming the RETRYABLE count (the permanently refused field is not counted), doc_path recorded, doc on disk with both outcomes recorded", /1 of 3 drilldown\(s\) failed \(retryable\); doc kept/.test(e2.error) && e2.status === "failed" && /dd-2\.md$/.test(e2.doc_path) && broken.payload.data._kb.tasks["t-fail"].status === "failed" && /simulated drilldown failure/.test(broken.payload.data._kb.tasks["t-fail"].error) && broken.payload.data._kb.fields.t1.Broken.status === "failed" && broken.payload.data._kb.fields.t1.Broken.permanent === true, { e2, kb: broken.payload.data._kb });
  const e3 = invOf("data-designer/dd-3");
  const fieldOnly = fenceOf("dd-3.md");
  check("W9 failure (permanent): every task ok, ONE field refused by the CLI's not-found sentence → a recorded gap, entry DOCUMENTED, provenance names the unresolvable field and no INCOMPLETE", e3.status === "documented" && e3.depth === "full" && fieldOnly.payload.data._kb.fields.t1.Fine.status === "ok" && fieldOnly.payload.data._kb.fields.t1.Broken.status === "failed" && fieldOnly.payload.data._kb.fields.t1.Broken.permanent === true && /1 field\(s\) unresolvable by the CLI \(recorded gap\)/.test(fieldOnly.text) && !/INCOMPLETE/.test(fieldOnly.text), { e3, kb: fieldOnly.payload.data._kb });
  check("W9 failure (permanent): the refused label was tried ONCE (no alternate spelling exists for a bare label) and thisRun counts it as unresolvable", argLines().filter((a) => a.join(" ").endsWith("--field Broken")).length === 2 && r.json?.drilldowns?.thisRun?.fieldsUnresolvable === 2, { calls: argLines().filter((a) => a.includes("Broken")), thisRun: r.json?.drilldowns?.thisRun });
  const e4 = invOf("data-designer/dd-4");
  check("W9 gate: a template whose _taskCount disagrees with the readable task ids is marked failed BEFORE any drilldown, naming both numbers and the re-derivation home", e4.status === "failed" && /_taskCount 3 but 1 task id\(s\)/.test(e4.error) && /MAINTAINERS\.md/.test(e4.error) && !argLines().some((a) => a.includes("--template-id") && a.includes("dd-4") && a.includes("--task-id")), e4);
  const e5 = invOf("data-designer/dd-5");
  check("W9 gate: a JSON scalar on stdout marks THAT entry failed and the batch continues (no crash, summary emitted)", r.code === 0 && e5.status === "failed" && /not a JSON object/.test(e5.error) && !existsSync(join(DD_OUT, "dd-5.md")), e5);
  const e6 = invOf("data-designer/dd-6");
  const fb = fenceOf("dd-6.md");
  const dd6calls = argLines().filter((a) => a.includes("dd-6") && a.includes("--field")).map((a) => a[a.indexOf("--field") + 1]);
  check("W9 fallback: an UNKNOWN trailing group is tried whole first, then shape-stripped on the not-found refusal; the resolved spelling is recorded", e6.status === "documented" && isDeepStrictEqual(dd6calls.slice(0, 2), ["Growth (new_fn)", "Growth"]) && fb.payload.data._kb.fields.t1["Growth (new_fn)"].status === "ok" && fb.payload.data._kb.fields.t1["Growth (new_fn)"].spelling === "Growth", { dd6calls, f: fb.payload.data._kb.fields.t1 });
  check("W9 fallback: a label whose own parenthesis resolves whole is never stripped; a known suffix is tried stripped first and whole on refusal", isDeepStrictEqual(dd6calls.slice(2), ["Rollup (v2)", "Total", "Total (SUM)"]) && fb.payload.data._kb.fields.t1["Rollup (v2)"].spelling === undefined && fb.payload.data._kb.fields.t1.Total.status === "ok" && fb.payload.data._kb.fields.t1.Total.spelling === "Total (SUM)", { dd6calls, f: fb.payload.data._kb.fields.t1 });
  check("W9 failure: the batch continued past the failures and the queue re-offers the retryable ones — three failures, none consecutive past two, no abort", r.json?.moreRemaining === true && r.json?.failed === 3 && r.json?.aborted === undefined, r.json);
  resetLog();
  r = dd(["--limit", "9"]);
  check("W9 failure: the retry resumes dd-2 (fingerprint unchanged), re-spawns ONLY its retryable item (template + 1 task) and SKIPS the permanent field; dd-4/dd-5 fail again at their gates without drilldowns", r.json?.drilldowns?.resumedEntries === 1 && r.json?.drilldowns?.thisRun?.fieldsSkippedUnresolvable === 1 && argLines().filter((a) => a.includes("--task-id")).length === 1 && r.json?.failed === 3, { drilldowns: r.json?.drilldowns, calls: argLines() });

  // ── Refusals ───────────────────────────────────────────────────────────
  r = batch(["--domain", "rules-engine-rules", "--out-dir", OUT, "--bin", FAKE, "--command", DESCRIBE, "--spawn-budget", "5"]);
  check("W9 refusal: --spawn-budget outside designer mode", r.code === 1 && /applies only to the designer doc-mode/.test(r.stderr), r.stderr);
  r = dd(["--spawn-budget", "1"]);
  check("W9 refusal: --spawn-budget floor is 2 (a budget of 1 could never advance an entry)", r.code === 1 && /at least 2/.test(r.stderr), r.stderr);
  const catPath = join(ROOT, ".gs-superadmin", "catalog.json");
  const catBackup = readFileSync(catPath, "utf8");
  const cat = JSON.parse(catBackup);
  cat.commands.find((c) => c.path === "data-designer templates describe").flags = [{ flag: "--template-id" }, { flag: "--task-id" }];
  writeFileSync(catPath, JSON.stringify(cat));
  resetLog();
  r = dd(["--limit", "1"]);
  writeFileSync(catPath, catBackup);
  check("W9 refusal: the resolved command must declare the drilldown flags — a catalog without --field refuses BEFORE any spawn, pointing at the SHIPPED re-derivation home", r.code === 1 && /declare --field/.test(r.stderr) && /MAINTAINERS\.md "Designer drilldown grammar"/.test(r.stderr) && !/dev\/VALIDATION/.test(r.stderr) && argLines().length === 0, r.stderr);
  check("W9 refusal: --doc-mode raw still writes the summary-only doc for data-designer (the pre-W9 shape, no _kb)", (() => { manifest("mark", ["--key", "data-designer/dd-1", "--status", "stale"]); const rr = dd(["--limit", "1", "--doc-mode", "raw"]); return rr.json?.docMode === "raw" && rr.json?.documented === 1 && !fenceOf("dd-1.md").payload.data._kb && rr.json?.drilldowns === undefined; })(), null);
  // The mode is keyed on the RESOLVED command, not the domain slug (review
  // round): any domain whose describe resolves to `dd t describe` is designer.
  const otherList = join(ROOT, "designs-x.json");
  writeFileSync(otherList, JSON.stringify({ data: [{ templateId: "dd-1", name: "Acme Rollup" }] }));
  manifest("upsert-batch", ["--file", otherList, "--domain", "designs-x", "--id-field", "templateId", "--name-field", "name"]);
  r = batch(["--domain", "designs-x", "--out-dir", join(ROOT, "acme-sbx", "designs-x"), "--bin", FAKE, "--command", "gs-admin --json dd t describe --template-id {id}"], ENV);
  check("W9 mode: a domain NOT named data-designer whose command resolves to `dd t describe` still gets the designer doc-mode", r.json?.docMode === "designer" && r.json?.documented === 1 && !!fenceOf(join("..", "designs-x", "dd-1.md")).payload.data._kb, r.json);

  // ── DB-3 / DB-4 in designer mode: the abort counter is per ENTRY outcome,
  // and an auth death inside a drilldown aborts with the entry unmarked ────
  {
    const SPAWN_LOG = join(ROOT, "dd-spawn-log.txt");
    // dd-7: five tasks, every drilldown fails on transport — ONE failed entry
    // outcome, whatever the spawn count (issue #13: the counter is per
    // top-level entry, never per drilldown spawn).
    const fx7 = JSON.parse(JSON.stringify(fx));
    fx7.templates["dd-7"] = {
      name: "Acme Five Broken",
      tasks: ["a", "b", "c", "d", "e"].map((t) => ({ taskId: `t-${t}`, taskName: t, taskType: "mdaExtract", _parents: "", _object: "company", _connType: "MDA", _fieldCount: 0, _filterCount: 0, _groupByCount: 0 })),
      failTasks: ["t-a", "t-b", "t-c", "t-d", "t-e"], details: {}, fields: {},
    };
    writeFileSync(FX, JSON.stringify(fx7));
    const dd7List = join(ROOT, "dd-7.json");
    writeFileSync(dd7List, JSON.stringify({ data: [{ templateId: "dd-7", name: "Acme Five Broken" }] }));
    manifest("upsert-batch", ["--file", dd7List, "--domain", "data-designer", "--id-field", "templateId", "--name-field", "name"]);
    const resetSpawns = () => { rmSync(SPAWN_LOG, { force: true }); rmSync(SPAWN_LOG + ".n", { force: true }); };
    resetLog(); resetSpawns();
    r = dd(["--limit", "1", "--statuses", "pending"]);
    check("#13 designer: five failed DRILLDOWNS are one failed entry outcome — marked failed, no abort (the counter is per entry, never per spawn)",
      r.json?.failed === 1 && r.json?.aborted === undefined && r.json?.drilldowns?.thisRun?.tasksFailed === 5 && invOf("data-designer/dd-7").status === "failed", r.json);
    // dd-1 again, the token dying on the THIRD spawn (template ok, t1 ok, the
    // first field detail dies): nothing marked, the composite records no
    // false task/field outcome, the summary names the auth abort.
    writeFileSync(FX, JSON.stringify(fx));
    manifest("mark", ["--key", "data-designer/dd-1", "--status", "stale"]);
    rmSync(join(DD_OUT, "dd-1.md"), { force: true });
    resetLog(); resetSpawns();
    r = dd(["--limit", "1", "--statuses", "stale"], { FAKE_SPAWN_LOG: SPAWN_LOG, FAKE_AUTH_AFTER: "2" });
    const partial = fenceOf("dd-1.md");
    check("F-458 designer: an auth death inside a drilldown aborts the run — reason auth, after 1, entry UNMARKED (still stale), 3 spawns, budget not the signal",
      r.code === 0 && r.json?.aborted?.reason === "auth" && r.json?.aborted?.after === 1 && r.json?.documented === 0 && r.json?.failed === 0 &&
        invOf("data-designer/dd-1").status === "stale" && r.json?.drilldowns?.spawnsUsed === 3 && r.json?.drilldowns?.budgetExhausted === false &&
        r.json?.moreRemaining === true,
      { json: r.json, entry: invOf("data-designer/dd-1") });
    // …and the same death one level UP, on the template spawn itself (the
    // review round's sibling): the same top-level record, one spawn, nothing
    // on disk for the entry, nothing marked.
    {
      const before = existsSync(join(DD_OUT, "dd-1.md")) ? readFileSync(join(DD_OUT, "dd-1.md"), "utf8") : null;
      resetLog(); resetSpawns();
      const rr = dd(["--limit", "1", "--statuses", "stale"], { FAKE_SPAWN_LOG: SPAWN_LOG, FAKE_AUTH_AFTER: "0" });
      const after = existsSync(join(DD_OUT, "dd-1.md")) ? readFileSync(join(DD_OUT, "dd-1.md"), "utf8") : null;
      check("F-458 designer: an auth death on the TEMPLATE spawn aborts the same way — reason auth, after 1, 1 spawn, entry still stale, the partial composite untouched",
        rr.json?.aborted?.reason === "auth" && rr.json?.aborted?.after === 1 && rr.json?.drilldowns?.spawnsUsed === 1 && rr.json?.failed === 0 &&
          invOf("data-designer/dd-1").status === "stale" && after === before, { json: rr.json });
    }
    check("F-458 designer: the composite on disk carries NO outcome from the token death — t1 ok, its first field still pending (never `failed`), t2 pending, provenance INCOMPLETE",
      partial.payload.data._kb.tasks.t1.status === "ok" && partial.payload.data._kb.fields.t1.ARR.status === "pending" &&
        partial.payload.data._kb.tasks.t2.status === "pending" && /INCOMPLETE/.test(partial.text),
      partial.payload.data._kb);
    // …and the resume is unchanged: the next run picks the composite up.
    resetLog(); resetSpawns();
    r = dd(["--limit", "1", "--statuses", "stale"]);
    check("F-458 designer: the next invocation resumes from the partial composite and completes (resumedEntries 1, documented)",
      r.json?.documented === 1 && r.json?.drilldowns?.resumedEntries === 1 && r.json?.aborted === undefined && invOf("data-designer/dd-1").status === "documented", r.json);
    // F-602's siblings (the review of its round): the token dying inside a drilldown of an entry taken at status
    // documented strands it the same way a budget cut did, so it is re-queued too; and under --upgrade, whose queue
    // SELECTS documented stubs, a budget cut leaves the stub documented so the next --upgrade run resumes it.
    rmSync(join(DD_OUT, "dd-1.md"), { force: true });
    resetLog(); resetSpawns();
    r = dd(["--limit", "1", "--statuses", "documented"], { FAKE_SPAWN_LOG: SPAWN_LOG, FAKE_AUTH_AFTER: "2" });
    check("F-602 sibling (auth): a documented entry re-described under --statuses documented whose token dies mid-drilldown is marked stale (the ordinary loop resumes it)",
      r.json?.aborted?.reason === "auth" && invOf("data-designer/dd-1").status === "stale" && /INCOMPLETE/.test(fenceOf("dd-1.md").text), [r.json?.aborted, invOf("data-designer/dd-1")]);
    resetLog(); resetSpawns();
    r = dd(["--limit", "1"]);
    check("F-602 sibling (auth): the ordinary loop then completes it", r.json?.documented === 1 && invOf("data-designer/dd-1").status === "documented", r.json);
    manifest("mark", ["--key", "data-designer/dd-1", "--status", "documented", "--depth", "metadata"]);
    rmSync(join(DD_OUT, "dd-1.md"), { force: true });
    resetLog(); resetSpawns();
    r = dd(["--limit", "1", "--upgrade", "--spawn-budget", "3"]);
    const up602 = invOf("data-designer/dd-1");
    check("F-602 sibling (--upgrade): a budget cut on a documented metadata stub leaves it documented at depth metadata, still in the --upgrade queue",
      r.json?.drilldowns?.budgetExhausted === true && up602.status === "documented" && up602.depth === "metadata", [r.json?.drilldowns, up602]);
    resetLog(); resetSpawns();
    r = dd(["--limit", "1", "--upgrade"]);
    check("F-602 sibling (--upgrade): the next --upgrade run resumes and completes it (depth full)",
      r.json?.documented === 1 && r.json?.drilldowns?.resumedEntries === 1 && invOf("data-designer/dd-1").depth === "full", [r.json, invOf("data-designer/dd-1")]);
  }

  // ── Merge tasks (owner rulings R17, R24; bus F-624 part 2) ─────────────
  // The DEFAULT: a merge (join) task's fields are not asked one by one — a
  // merge keeps fields of its source tasks and adds none — so each is recorded
  // `derived`, naming the source task its `Fields (<id>)` row names; extract,
  // union, transform and pivot tasks keep asking field by field. `--merge-fields
  // full` asks every one, as before. dd-1: extract t1 (two fields, one with a
  // duplicate), merge t2 keeping two of t1's.
  {
    const plain = (args, env = {}) => batch(["--domain", "data-designer", "--out-dir", DD_OUT, "--bin", FAKE, ...args], { ...ENV, ...env });
    manifest("mark", ["--key", "data-designer/dd-1", "--status", "stale"]);
    rmSync(join(DD_OUT, "dd-1.md"), { force: true });
    resetLog();
    r = plain(["--limit", "1"]);
    const d = fenceOf("dd-1.md");
    const kbD = d.payload.data._kb;
    const fieldCalls = argLines().filter((a) => a.includes("--field"));
    check("Merge tasks (default): the merge task's fields are recorded DERIVED from the source task its Fields row names, with NO per-field call — the extract task's fields are still asked one by one",
      r.json?.documented === 1 && r.json?.drilldowns?.mergeFields === "derived" && kbD?.fields?.t2?.ARR?.status === "derived" && kbD.fields.t2.ARR.from === "t1" && kbD.fields.t2.Name?.status === "derived" &&
        kbD.fields.t1.ARR?.status === "ok" && kbD.fields.t1.Name?.status === "ok" && fieldCalls.length === 2 && !fieldCalls.some((a) => a.join(" ").includes("--task-id t2")) &&
        r.json?.drilldowns?.thisRun?.fieldsDerived === 2 && r.json?.drilldowns?.spawnsUsed === 5,
      { drilldowns: r.json?.drilldowns, fields: kbD?.fields, fieldCalls });
    check("Merge tasks (default): the entry is COMPLETE and documented, and the provenance line SAYS the merge fields were taken from their source tasks, what that loses, and how to get them asked",
      invOf("data-designer/dd-1").status === "documented" && !/INCOMPLETE/.test(d.text) &&
        /2 merge-task field\(s\) taken from their source tasks \(not asked one by one; a merge's own new output names are not captured — re-document with --merge-fields full for them\)/.test(d.text),
      d.text.split("\n")[2]);
    r = plain(["--statuses", "documented", "--if-changed", "--limit", "1"]);
    check("Merge tasks (default): --if-changed skips the derived composite of the same content (it is complete in this mode)", r.json?.skippedUnchanged === 1, r.json);
    resetLog();
    r = plain(["--statuses", "documented", "--if-changed", "--limit", "1", "--merge-fields", "full"]);
    const full = fenceOf("dd-1.md");
    check("Merge tasks (--merge-fields full): --if-changed does NOT skip a composite that took fields from their source tasks; the run asks ONLY the merge's fields (the extract's stay as they are) and the composite is then the one a field-by-field run writes in one go",
      r.json?.skippedUnchanged === 0 && r.json?.documented === 1 && r.json?.drilldowns?.mergeFields === "full" && r.json?.drilldowns?.spawns?.field === 2 && r.json?.drilldowns?.spawns?.task === 0 &&
        argLines().filter((a) => a.includes("--field")).every((a) => a.join(" ").includes("--task-id t2")) &&
        normKb(full.payload.data._kb) === normKb(kb1),
      { drilldowns: r.json?.drilldowns, kb: full.payload.data._kb });
    r = plain(["--statuses", "documented", "--if-changed", "--limit", "1"]);
    check("Merge tasks (default after full): a composite whose merge fields were asked is kept as it is and skipped — the default never throws detail away",
      r.json?.skippedUnchanged === 1 && fenceOf("dd-1.md").payload.data._kb.fields.t2.ARR.status === "ok", r.json);
    const bad = plain(["--limit", "1", "--merge-fields", "some"]);
    check('Merge tasks: --merge-fields takes "derived" or "full", anything else refused by name', bad.code === 1 && /--merge-fields must be "derived"/.test(bad.stderr), bad);
    const notDd = batch(["--domain", "rules-engine-rules", "--out-dir", join(ROOT, "acme-sbx", "rules-engine-rules"), "--bin", FAKE, "--command", DESCRIBE, "--limit", "0", "--merge-fields", "full"]);
    check("Merge tasks: --merge-fields outside the designer doc-mode is refused", notDd.code === 1 && /--merge-fields applies only to the designer doc-mode/.test(notDd.stderr), notDd);
  }
}

// ── DB-2 (F-456): the read-shape gate reads the catalog's actionKey ──────────
// `cn chain` is a per-item describe whose PATH ends in a noun; the trailing-
// word predicate refused it — and, since capture.mjs composes the same gate,
// both sanctioned capture paths refused it, leaving no legal route to
// document the domain (the finding's third note). The shared predicate now
// admits a describe-shaped actionKey on its own merits, keeps the trailing-
// word rule for hand-trimmed catalogs (no actionKey to read), and the
// endpoint gate stays independent of either admit.
{
  const chainList = join(ROOT, "chains-cn.json");
  writeFileSync(chainList, JSON.stringify({ data: [{ chainId: "ch-1", name: "Nightly Load Chain" }] }));
  manifest("upsert-batch", ["--file", chainList, "--domain", "connectors-chains", "--id-field", "chainId", "--name-field", "name"]);
  const CN_OUT = join(ROOT, "acme-sbx", "connectors-chains");
  let r = batch(["--domain", "connectors-chains", "--out-dir", CN_OUT, "--bin", FAKE, "--command", "gs-admin --json cn chain --id {id}"]);
  check("F-456: `cn chain --id {id}` admitted on its actionKey (describe-job-chain) though the path's trailing word is a noun",
    r.code === 0 && r.json?.documented === 1 && existsSync(join(CN_OUT, "ch-1.md")), r);
  manifest("mark", ["--key", "connectors-chains/ch-1", "--status", "stale"]);
  r = batch(["--domain", "connectors-chains", "--out-dir", CN_OUT, "--bin", FAKE, "--command", "gs-admin --json cn chain-trimmed --id {id}"]);
  check("F-456: a hand-trimmed entry (no actionKey) still decides on the trailing word — `chain-trimmed` refused",
    r.code === 1 && /not a describe-shaped read/.test(r.stderr) && /action "chain-trimmed"/.test(r.stderr), r);
  r = batch(["--domain", "connectors-chains", "--out-dir", CN_OUT, "--bin", FAKE, "--command", "gs-admin --json cn chain-sneaky --id {id}"]);
  check("F-456: a describe-shaped actionKey over a PUT endpoint is still refused by the endpoint gate", r.code === 1 && /declares a PUT endpoint/.test(r.stderr), r);
  check("F-456: nothing was marked by the two refusals (the gate precedes every spawn and every write)",
    JSON.parse(readFileSync(M, "utf8")).inventory["connectors-chains/ch-1"].status === "stale", null);

  // The catalog sweep the finding's Expected asks for: every command the
  // SHIPPED catalog declares as a describe-* action goes through the shared
  // predicate, so a refused per-item read is named HERE, at adoption time,
  // never discovered mid-run. Source: the bundled reference/catalog.json (a
  // verbatim copy of data/catalog.json — build-plugin-gs-superadmin.mjs; CI
  // diffs the copy).
  const { isDescribeRead, READ_VERB_EXACT, DESCRIBE_SHAPE_RE } = await import(pathToFileURL(join(SCRIPTS, "doc-lib.mjs")).href);
  const catalog = JSON.parse(readFileSync(join(SCRIPTS, "..", "reference", "catalog.json"), "utf8"));
  const tail = (c) => String(c.path).trim().split(/\s+/).pop(); // the gate's own derivation (assertReadOnlyCommand)
  const admitted = catalog.commands.filter((c) => isDescribeRead(tail(c), c));
  const refusedDescribes = catalog.commands.filter((c) => DESCRIBE_SHAPE_RE.test(c.actionKey ?? "") && !isDescribeRead(tail(c), c));
  check(`F-456 sweep (source: the ${catalog.meta.cliVersion} catalog's actionKeys): every describe-* action is admitted by the gate predicate`,
    refusedDescribes.length === 0, refusedDescribes.map((c) => `${c.shortPath} (${c.actionKey})`));
  const admittedByKeyOnly = admitted.filter((c) => !DESCRIBE_SHAPE_RE.test(tail(c)) && !READ_VERB_EXACT.has(tail(c)));
  check("F-456 sweep: the actionKey admit reaches exactly the commands the trailing word refused — cn chain (the finding) and re r execution (the sibling the finding did not list)",
    isDeepStrictEqual(admittedByKeyOnly.map((c) => c.shortPath).sort(), ["cn chain", "re r execution"]), admittedByKeyOnly.map((c) => c.shortPath));
  const unsafe = admitted.filter((c) => c.mutating || (c.endpoints ?? []).some((e) => /^(PUT|DELETE|PATCH)$/.test(e.method)));
  check("F-456 sweep: nothing the predicate admits is catalog-mutating or declares a write endpoint (the safety direction)", unsafe.length === 0, unsafe.map((c) => c.shortPath));
  // Adoption-time tripwire: the admitted set at this pin, as data. A pin
  // that adds, renames or drops a per-item read changes this list and is
  // named here — the delta question the upstream watcher asks cannot see a
  // baseline miss (F-456's provenance note); this list is the baseline.
  // 1.0.14 adoption: the set gains `dd d describe` (actionKey describe-design,
  // GET endpoints only) — the one per-item read that release adds; `dd d
  // preview` is refused, as the READ_VERB_EXACT re-audit in doc-lib rules.
  // CP-7 e (the owner's ruling 2026-11-28, ingest per design): `dd d
  // dependencies` joins, by its verb in READ_VERB_EXACT, with its reader —
  // the designer doc-mode's per-design dependency check. The list moved by a
  // decision recorded there, not by a pin; the assertion is unchanged.
  const ADMITTED_AT_PIN = [
    "cn chain", "dd d dependencies", "dd d describe", "dd t describe", "dm dd describe", "dm o describe", "dm o list-and-describe", "jo dd get", "jo e template",
    "jo p describe", "jo p src describe", "jo s get", "re c describe", "re c event-curl", "re r describe",
    "re r describe-external-action", "re r event-curl", "re r events", "re r execution", "re r list-and-describe",
    "re r s3-tasks", "re r schedules", "re r topics", "rp describe", "runtime describe-asset-schema",
    "runtime describe-asset-type", "sc measures",
  ];
  check(`F-456 sweep: the admitted set at ${catalog.meta.cliVersion} is exactly the pinned ${ADMITTED_AT_PIN.length} (a changed set at a new pin is named here)`,
    isDeepStrictEqual(admitted.map((c) => c.shortPath).sort(), ADMITTED_AT_PIN), admitted.map((c) => c.shortPath).sort());
}

// ── DB-3 (issue #13) + DB-4 (F-458): the within-run abort ────────────────────
// One ADDITIVE summary field, `aborted: { reason, after, lastError }`, absent
// on a run that did not abort; budgetExhausted / moreRemaining / failures
// keep their shapes and meanings (the setup skill branches on them). Spawns
// are counted from the fake CLI's own log, never inferred from the summary.
{
  const LOG = join(ROOT, "spawn-log.txt");
  const spawns = () => (existsSync(LOG) ? readFileSync(LOG, "utf8").split("\n").filter(Boolean).length : 0);
  const fresh = (domain, n) => {
    rmSync(LOG, { force: true }); rmSync(LOG + ".n", { force: true });
    const f = join(ROOT, `${domain}.json`);
    writeFileSync(f, JSON.stringify({ data: Array.from({ length: n }, (_, i) => ({ ruleId: `${domain}-${i + 1}`, name: `Rule ${i + 1}` })) }));
    manifest("upsert-batch", ["--file", f, "--domain", domain, "--id-field", "ruleId", "--name-field", "name"]);
    return (env, extra = []) =>
      batch(["--domain", domain, "--out-dir", join(ROOT, "acme-sbx", domain), "--bin", FAKE, "--command", DESCRIBE, ...extra], { FAKE_SPAWN_LOG: LOG, ...env });
  };
  const statusCounts = (domain) => {
    const inv = JSON.parse(readFileSync(M, "utf8")).inventory;
    const c = {};
    for (const k of Object.keys(inv)) if (k.startsWith(`${domain}/`)) c[inv[k].status] = (c[inv[k].status] ?? 0) + 1;
    return c;
  };

  // Every describe fails: exactly 5 spawns, then the loop stops.
  let run = fresh("re-abort-all", 8);
  let r = run({ FAKE_FAIL_PATTERN: "F" });
  check("#13: every describe failing stops the domain after exactly 5 spawns (8 entries selected)", r.code === 0 && spawns() === 5 && r.json?.selected === 8, { code: r.code, spawns: spawns(), json: r.json });
  check("#13: the summary names the abort — aborted { reason: consecutive-failures, after: 5, lastError }",
    r.json?.aborted?.reason === "consecutive-failures" && r.json?.aborted?.after === 5 && /simulated transport failure/.test(r.json?.aborted?.lastError ?? ""), r.json?.aborted);
  check("#13: the five marks stand exactly as written; the three untried entries are still pending",
    isDeepStrictEqual(statusCounts("re-abort-all"), { failed: 5, pending: 3 }) && r.json?.failed === 5 && r.json?.failures?.length === 5 && r.json?.documented === 0, statusCounts("re-abort-all"));
  check("#13: moreRemaining stays true; budgetExhausted is not the signal (no drilldowns block outside designer mode)",
    r.json?.moreRemaining === true && r.json?.budgetExhausted === undefined && r.json?.drilldowns === undefined, r.json);
  check("#13: stderr says so — never silent", /\[describe-batch\] ABORTED after 5 entries \(consecutive-failures\)/.test(r.stderr), r.stderr);
  // The boundary: 4 failures then a success runs to completion, and the count RESETS.
  run = fresh("re-boundary", 8);
  r = run({ FAKE_FAIL_PATTERN: "FFFFS" });
  check("#13 boundary: F F F F S F F F — no abort, all 8 spawned (four in a row never trips it; the success resets the count)",
    r.code === 0 && spawns() === 8 && r.json?.aborted === undefined && r.json?.documented === 1 && r.json?.failed === 7, { spawns: spawns(), json: r.json });
  // …and the off-by-one the other way: the 5th consecutive failure aborts
  // even when the batch would have ended one entry later.
  run = fresh("re-fifth", 6);
  r = run({ FAKE_FAIL_PATTERN: "FFFFFS" });
  check("#13 boundary: the 5th consecutive failure aborts — the 6th entry (a success) is never spawned",
    spawns() === 5 && r.json?.aborted?.after === 5 && r.json?.failed === 5 && r.json?.documented === 0, { spawns: spawns(), json: r.json });
  // The summary's domainProgress is re-read at the abort (review round): on
  // an --upgrade run the loop can stop between progress ticks, and a stale
  // snapshot would disagree with the summary's own `failed`. S F F F F F on a
  // 10-stub domain: entry 1 full, 2–6 fail, abort at the 6th — the tick fired
  // at the 5th, before the fifth failed mark.
  {
    rmSync(LOG, { force: true }); rmSync(LOG + ".n", { force: true });
    const f = join(ROOT, "re-abort-upgrade.json");
    writeFileSync(f, JSON.stringify({ data: Array.from({ length: 10 }, (_, i) => ({ ruleId: `up-${i + 1}`, name: `Up ${i + 1}` })) }));
    manifest("upsert-batch", ["--file", f, "--domain", "re-abort-upgrade", "--id-field", "ruleId", "--name-field", "name"]);
    const UP_OUT = join(ROOT, "acme-sbx", "re-abort-upgrade");
    manifest("stub", ["--file", f, "--domain", "re-abort-upgrade", "--id-field", "ruleId", "--name-field", "name", "--out-dir", UP_OUT]);
    const rr = batch(["--domain", "re-abort-upgrade", "--out-dir", UP_OUT, "--bin", FAKE, "--upgrade", "--command", DESCRIBE], { FAKE_SPAWN_LOG: LOG, FAKE_FAIL_PATTERN: "SFFFFF" });
    check("#13 --upgrade: the abort's domainProgress is fresh — failed 5 (not the pre-abort tick's 4), full 1, total 10, after 6",
      rr.json?.aborted?.after === 6 && rr.json?.failed === 5 && rr.json?.domainProgress?.failed === 5 && rr.json?.domainProgress?.full === 1 && rr.json?.domainProgress?.total === 10,
      { json: rr.json });
  }
  // Resumption is unchanged: the next invocation documents the untried and
  // retries the failed (issue #13: "nothing about resumption changes").
  rmSync(LOG, { force: true }); rmSync(LOG + ".n", { force: true });
  r = batch(["--domain", "re-abort-all", "--out-dir", join(ROOT, "acme-sbx", "re-abort-all"), "--bin", FAKE, "--command", DESCRIBE], { FAKE_SPAWN_LOG: LOG });
  check("#13 resume: the next invocation documents the three untried and retries the five failed — 8 spawns, no abort, all documented",
    r.code === 0 && spawns() === 8 && r.json?.aborted === undefined && r.json?.documented === 8 && isDeepStrictEqual(statusCounts("re-abort-all"), { documented: 8 }), { spawns: spawns(), json: r.json });

  // An auth death: the FIRST sighting aborts and NOTHING is marked.
  run = fresh("re-auth", 5);
  r = run({ FAKE_AUTH_AFTER: "2" });
  check("F-458: the CLI's re-login literal after 2 successes — 3 spawns, aborted { reason: auth, after: 3, lastError names the literal }",
    r.code === 0 && spawns() === 3 && r.json?.aborted?.reason === "auth" && r.json?.aborted?.after === 3 && /Token expired and silent refresh failed/.test(r.json?.aborted?.lastError ?? ""), { spawns: spawns(), json: r.json });
  check("F-458: the in-flight entry keeps its status (pending), failures is EMPTY, failed 0 — an auth death is never a describe failure",
    r.json?.failed === 0 && isDeepStrictEqual(r.json?.failures, []) && isDeepStrictEqual(statusCounts("re-auth"), { documented: 2, pending: 3 }), statusCounts("re-auth"));
  check("F-458: domainProgress reads two documented of five; moreRemaining true", r.json?.domainProgress?.documented === 2 && r.json?.domainProgress?.total === 5 && r.json?.moreRemaining === true, r.json);
  check("F-458: stderr names the auth abort", /ABORTED after 3 entries \(auth\)/.test(r.stderr), r.stderr);
  // The three sibling literals the finding did not list: every auth-path
  // throw in dist/core/auth/index.js ends with the same re-login sentence.
  for (const [lit, label] of [["1", "no stored token"], ["2", "expired, no refresh token"], ["4", "refresh POST refused"]]) {
    run = fresh(`re-auth-lit${lit}`, 2);
    r = run({ FAKE_AUTH_AFTER: "0", FAKE_AUTH_LITERAL: lit });
    check(`F-458 sibling: literal ${lit} (${label}) aborts as auth on the first spawn with nothing marked`,
      spawns() === 1 && r.json?.aborted?.reason === "auth" && r.json?.aborted?.after === 1 && r.json?.failed === 0 && isDeepStrictEqual(statusCounts(`re-auth-lit${lit}`), { pending: 2 }), { spawns: spawns(), json: r.json });
  }
  // At four in flight, a run whose route is not yet settled asks for nothing ahead (review, 2026-12-19): the first
  // call meets the dead token and is the only call made — never three more CLI starts on the same dead token.
  run = fresh("re-auth-ahead", 6);
  r = run({ FAKE_AUTH_AFTER: "0", GS_SUPERADMIN_DESCRIBE_OVERLAP: "4" });
  check("calls in flight: at 4, a token dead on the run's FIRST call aborts as auth after that one call — nothing was asked ahead while the route was undecided",
    spawns() === 1 && r.json?.aborted?.reason === "auth" && r.json?.aborted?.after === 1 && isDeepStrictEqual(statusCounts("re-auth-ahead"), { pending: 6 }), { spawns: spawns(), json: r.json });
  // The auth check precedes the consecutive count: 4 real failures, then the token dies.
  run = fresh("re-auth-after-fails", 8);
  r = run({ FAKE_FAIL_PATTERN: "FFFFS", FAKE_AUTH_AFTER: "4" });
  check("F-458: 4 real failures then an auth death — reason auth (not consecutive-failures), after 5, the 4 marks stand, the 5th entry unmarked",
    spawns() === 5 && r.json?.aborted?.reason === "auth" && r.json?.aborted?.after === 5 && r.json?.failed === 4 && isDeepStrictEqual(statusCounts("re-auth-after-fails"), { failed: 4, pending: 4 }), { spawns: spawns(), json: r.json });
  // The ruling's negative arm (2026-09-14): the phrase on stderr under exit 0
  // is a success — only a FAILED spawn is classified.
  run = fresh("re-auth-warn", 2);
  r = run({ FAKE_WARN_AUTH: "1" });
  check("F-458 (ruled): the re-login phrase on stderr under exit 0 is NOT an auth death — both documented, no abort", r.code === 0 && r.json?.documented === 2 && r.json?.aborted === undefined, r.json);
}

// "Exactly one leading U+FEFF, never a global strip" — the global-regex mutant
// used to leave every suite green. Direct unit on the shared doc-lib copy; the
// guard hook's self-contained copies are pinned by guard-fixtures.
{
  const { stripBom } = await import(pathToFileURL(join(SCRIPTS, "doc-lib.mjs")).href);
  const BOM = String.fromCharCode(0xfeff);
  check("doc-lib stripBom: strips one leading BOM (F-208)", stripBom(BOM + "a") === "a", JSON.stringify(stripBom(BOM + "a")));
  check("doc-lib stripBom: keeps interior BOMs — never a global strip (F-208)", stripBom(BOM + "a" + BOM + "b") === "a" + BOM + "b", null);
  check("doc-lib stripBom: strips only ONE leading BOM (F-208)", stripBom(BOM + BOM + "a") === BOM + "a", null);
}

// ── F-593: the `--field` not-found refusal, per wording the CLI has shipped ──
// The CLI reworded the sentence at 1.0.14, and the designer doc-mode reads it
// two ways: a recognised refusal sends the alternate spelling, and a refusal
// under EVERY spelling is a permanent gap. Each wording is driven through one
// template whose labels cover the spelling orders (a known suffix, an unknown
// trailing group, an alternate that resolves, a bare label). The wordings are
// the CLI's own source text — 1.0.12's read from the installed package's
// templates/describe handler, 1.0.14's as the CLI-watch audit of 1.0.14
// quotes the shared task drilldown — never derived from the matcher under
// test. A refusal in neither wording is the control: retryable, one spelling,
// the alternate never spent (the split the doc-mode's contract freezes).
const DD_FIELD_REFUSALS = [
  { cli: "1.0.12 and earlier", template: 'No field found on task "{task}" matching: "{field}"' },
  { cli: "1.0.14 and later", template: 'No field found on this task matching: "{field}"' },
];
const ddRefusalSaid = (template, task, field) => template.replace("{task}", () => task).replace("{field}", () => field);
{
  const detailRows = (kv) => Object.entries(kv).map(([k, v]) => ({ _key: k, _value: v }));
  const FXR = join(ROOT, "dd-refusal-fixture.json");
  writeFileSync(FXR, JSON.stringify({ templates: { "ddr-1": {
    name: "Acme Refused",
    tasks: [{ taskId: "t1", taskName: "A", taskType: "mdaExtract", _parents: "", _object: "company", _connType: "MDA", _fieldCount: 4, _filterCount: 0, _groupByCount: 0 }],
    details: { t1: { _taskShowFields: [
      { _index: 1, _field: "Gone (SUM)", _type: "NUMBER", _calc: "—" },
      { _index: 2, _field: "Lost (new_fn)", _type: "NUMBER", _calc: "ƒ" },
      { _index: 3, _field: "Total (SUM)", _type: "NUMBER", _calc: "—" },
      { _index: 4, _field: "Plain", _type: "STRING", _calc: "—" },
    ] } },
    // Only the FULL spelling of Total resolves: its stripped first attempt is refused.
    fields: { t1: { "Total (SUM)": detailRows({ "Display Name": "Total (SUM)", "Field Name": "Total__gc" }) } },
  } } }));
  const run = (n, template) => {
    const domain = `dd-refusal-${n}`;
    const list = join(ROOT, `${domain}.json`);
    const log = join(ROOT, `${domain}-log.txt`);
    const out = join(ROOT, "acme-sbx", domain);
    writeFileSync(list, JSON.stringify({ data: [{ templateId: "ddr-1", name: "Acme Refused" }] }));
    manifest("upsert-batch", ["--file", list, "--domain", domain, "--id-field", "templateId", "--name-field", "name"]);
    const r = batch(["--domain", domain, "--out-dir", out, "--bin", FAKE, "--command", "gs-admin --json dd t describe --template-id {id}"], { FAKE_DD: FXR, FAKE_DD_LOG: log, FAKE_DD_REFUSAL: template });
    const calls = (existsSync(log) ? readFileSync(log, "utf8").trim().split("\n").filter(Boolean).map((l) => JSON.parse(l)) : []).filter((a) => a.includes("--field")).map((a) => a[a.indexOf("--field") + 1]);
    let kb = null;
    try { kb = JSON.parse(/```json\n([\s\S]*?)\n```/.exec(readFileSync(join(out, "ddr-1.md"), "utf8"))[1]).data._kb; } catch { /* asserted by the checks */ }
    return { r, calls, f: kb?.fields?.t1 ?? {}, entry: JSON.parse(readFileSync(M, "utf8")).inventory[`${domain}/ddr-1`] };
  };
  DD_FIELD_REFUSALS.forEach(({ cli, template }, n) => {
    const { r, calls, f, entry } = run(n, template);
    check(`F-593 refusal (${cli}): the fake printed THIS wording — the stored error of each refused field ends with the sentence for its last spelling`,
      ["Gone", "Lost (new_fn)", "Plain"].every((k) => typeof f[k]?.error === "string") && f.Gone.error.endsWith(ddRefusalSaid(template, "t1", "Gone (SUM)")) && f["Lost (new_fn)"].error.endsWith(ddRefusalSaid(template, "t1", "Lost")) && f.Plain.error.endsWith(ddRefusalSaid(template, "t1", "Plain")), f);
    check(`F-593 refusal (${cli}): a recognised refusal SPAWNS the alternate spelling, in the frozen order — stripped then whole for a known suffix, whole then stripped for an unknown group, once for a bare label`,
      isDeepStrictEqual(calls, ["Gone", "Gone (SUM)", "Lost (new_fn)", "Lost", "Total", "Total (SUM)", "Plain"]), calls);
    check(`F-593 refusal (${cli}): refused under EVERY spelling → recorded PERMANENT (3 unresolvable, 0 retryable); the alternate that resolves is ok with its spelling recorded; the entry is DOCUMENTED`,
      f.Gone?.status === "failed" && f.Gone.permanent === true && f["Lost (new_fn)"]?.status === "failed" && f["Lost (new_fn)"].permanent === true && f.Plain?.status === "failed" && f.Plain.permanent === true && f.Total?.status === "ok" && f.Total.spelling === "Total (SUM)"
        && r.json?.drilldowns?.thisRun?.fieldsUnresolvable === 3 && r.json?.drilldowns?.thisRun?.fieldsFailed === 0 && r.json?.drilldowns?.thisRun?.fieldsOk === 1 && entry?.status === "documented" && entry.depth === "full",
      { f, thisRun: r.json?.drilldowns?.thisRun, entry });
  });
  // Controls: an unrelated sentence, and a NEAR MISS — the CLI's own neighbouring
  // refusal for an unknown task (`No task found with id: "<t>"`, the template
  // describe handler at 1.0.12), which a matcher loosened to "No … found" would
  // swallow.
  [["control", 'Field lookup failed for "{field}"'], ["near-miss", 'No task found with id: "{task}"']].forEach(([name, template]) => {
    const { r, calls, f, entry } = run(name, template);
    check(`F-593 ${name}: a refusal in NEITHER wording is retryable — one spelling per field, the alternate never spent (Total's full spelling would have resolved and is not tried)`,
      isDeepStrictEqual(calls, ["Gone", "Lost (new_fn)", "Total", "Plain"]), calls);
    check(`F-593 ${name}: nothing is marked permanent, all four fields count as retryable failures and the entry is FAILED naming them (doc kept)`,
      ["Gone", "Lost (new_fn)", "Total", "Plain"].every((k) => f[k]?.status === "failed" && f[k].permanent === undefined) && r.json?.drilldowns?.thisRun?.fieldsFailed === 4 && r.json?.drilldowns?.thisRun?.fieldsUnresolvable === 0 && entry?.status === "failed" && /4 of 5 drilldown\(s\) failed \(retryable\); doc kept/.test(entry.error ?? ""),
      { f, thisRun: r.json?.drilldowns?.thisRun, entry });
  });
}

// ── The corpus tenet, held for the drilldown reader (F-390 round 2 observation):
// "the fixture a suite passes on IS the fixture the tracer measures". The W9
// block above drives its own inline fake and payloads (they model failure arms
// the corpus fake does not); this block drives the SAME fake the reader-shape
// tracer spawns — test/fixtures/fake-dd-cli.mjs over DESIGNER_DRILLDOWN — through
// the real script, so the corpus entry is exercised by a shipped-behaviour suite
// and the two fakes cannot drift apart unnoticed on the shape that matters.
{
  const { DESIGNER_DRILLDOWN: DD } = await import(pathToFileURL(join(dirname(fileURLToPath(import.meta.url)), "fixtures", "reader-payloads.mjs")).href);
  const FAKE_DD_CLI = join(dirname(fileURLToPath(import.meta.url)), "fixtures", "fake-dd-cli.mjs");
  const corpusList = join(ROOT, "dd-corpus.json");
  writeFileSync(corpusList, JSON.stringify({ data: [{ templateId: DD.templateId, name: DD.template.data.name }] }));
  manifest("upsert-batch", ["--file", corpusList, "--domain", "data-designer-corpus", "--id-field", "templateId", "--name-field", "name"]);
  const CORPUS_OUT = join(ROOT, "acme-sbx", "data-designer-corpus");
  const r = batchFull(["--domain", "data-designer-corpus", "--out-dir", CORPUS_OUT, "--bin", FAKE_DD_CLI, "--command", "gs-admin --json dd t describe --template-id {id}"]);
  check("corpus tenet: the tracer's fake CLI + DESIGNER_DRILLDOWN drive the real designer doc-mode to a complete composite", r.code === 0 && r.json?.docMode === "designer" && r.json?.documented === 1 && r.json?.drilldowns?.budgetExhausted === false, r);
  const docText = readFileSync(join(CORPUS_OUT, `${DD.templateId}.md`), "utf8");
  const fence = docText.split("```json")[1]?.split("```")[0] ?? "";
  let kb = null;
  try { kb = JSON.parse(fence).data._kb; } catch { /* asserted below */ }
  const taskIds = Object.keys(DD.tasks);
  const fieldCount = Object.values(DD.fields).reduce((a, m) => a + Object.keys(m).length, 0);
  check("corpus tenet: every corpus task and field landed in the composite (_kb.taskDetails / fieldDetails keyed as the corpus is)",
    !!kb && taskIds.every((t) => kb.tasks?.[t]?.status === "ok" && kb.taskDetails?.[t]?._taskShowFields) && Object.entries(DD.fields).every(([t, m]) => Object.keys(m).every((f) => Array.isArray(kb.fieldDetails?.[t]?.[f]))), { tasks: kb?.tasks, fields: kb?.fields });
  check("corpus tenet: the provenance line counts the corpus's tasks and fields",
    new RegExp(`${taskIds.length}/${taskIds.length} task\\(s\\), ${fieldCount}/${fieldCount} field\\(s\\) drilled`).test(docText), docText.split("\n")[2]);
  // F-593: the tracer's fake prints either refusal wording too. One corpus
  // field is removed from the fake's answers (FAKE_DD_OVERRIDE), so the real
  // script meets the refusal for a label the task still lists.
  const [goneTask, goneFields] = Object.entries(DD.fields)[0];
  const goneLabel = Object.keys(goneFields)[0];
  const sparse = JSON.parse(JSON.stringify(DD));
  delete sparse.fields[goneTask][goneLabel];
  const sparsePath = join(ROOT, "dd-corpus-sparse.json");
  writeFileSync(sparsePath, JSON.stringify(sparse));
  DD_FIELD_REFUSALS.forEach(({ cli, template }, n) => {
    const domain = `data-designer-corpus-r${n}`;
    manifest("upsert-batch", ["--file", corpusList, "--domain", domain, "--id-field", "templateId", "--name-field", "name"]);
    const out = join(ROOT, "acme-sbx", domain);
    const rr = batchFull(["--domain", domain, "--out-dir", out, "--bin", FAKE_DD_CLI, "--command", "gs-admin --json dd t describe --template-id {id}"], { FAKE_DD_OVERRIDE: sparsePath, FAKE_DD_REFUSAL: template });
    let f = null;
    try { f = JSON.parse(readFileSync(join(out, `${DD.templateId}.md`), "utf8").split("```json")[1].split("```")[0]).data._kb.fields[goneTask][goneLabel]; } catch { /* asserted below */ }
    check(`F-593 corpus fake (${cli}): the tracer's fake CLI prints this wording for a field it lacks, and the real doc-mode records the gap PERMANENT with the entry documented`,
      rr.json?.documented === 1 && f?.status === "failed" && f.permanent === true && typeof f.error === "string" && f.error.includes(ddRefusalSaid(template.split("{field}")[0], goneTask, "")), { summary: rr.json, f });
  });
}

// ── CP-7: the designer doc-mode keyed on BOTH describe commands ─────────────
// A Data Design (`dd d describe --config-id`, CLI 1.0.14 and later) is the
// same three-level describe with `configId` for `templateId`. Driven through
// the real script with the tracer's fake over DESIGN_DRILLDOWN — the shape
// captured live on a sandbox (reader-payloads.mjs says what is kept from it:
// the "?" counts, `_index`, the empty modified fields, a warehouse extract).
{
  const FX = await import(pathToFileURL(join(dirname(fileURLToPath(import.meta.url)), "fixtures", "reader-payloads.mjs")).href);
  const DSN = FX.DESIGN_DRILLDOWN;
  const FAKE_DD_CLI = join(dirname(fileURLToPath(import.meta.url)), "fixtures", "fake-dd-cli.mjs");
  const CMD = "gs-admin --json dd d describe --config-id {id}";
  const list = join(ROOT, "dsn-list.json");
  writeFileSync(list, JSON.stringify({ data: [{ configId: DSN.configId, name: DSN.template.data.name }] }));
  // The domain is deliberately NOT named data-designer-designs: the mode is
  // decided by the resolved command, never by the folder's name.
  const register = (domain) => manifest("upsert-batch", ["--file", list, "--domain", domain, "--id-field", "configId", "--name-field", "name"]);
  const kbOf = (out) => { try { return JSON.parse(readFileSync(join(out, `${DSN.configId}.md`), "utf8").split("```json")[1].split("```")[0]).data; } catch { return null; } };
  register("zz-designs");
  const OUT_D = join(ROOT, "acme-sbx", "zz-designs");
  const r = batchFull(["--domain", "zz-designs", "--out-dir", OUT_D, "--bin", FAKE_DD_CLI, "--command", CMD]);
  const taskN = Object.keys(DSN.tasks).length;
  const fieldN = Object.values(DSN.fields).reduce((a, m) => a + Object.keys(m).length, 0);
  check("CP-7 mode: a describe that resolves to `data-designer designs describe` gets the designer doc-mode by default (no --doc-mode, a domain of another name) and documents the design in one pass",
    r.code === 0 && r.json?.docMode === "designer" && r.json?.documented === 1 && r.json?.drilldowns?.budgetExhausted === false &&
      r.json?.drilldowns?.spawns?.describe === 1 && r.json?.drilldowns?.spawns?.task === taskN && r.json?.drilldowns?.spawns?.field === fieldN &&
      r.json?.drilldowns?.spawns?.inbound === 1 && r.json?.drilldowns?.thisRun?.inboundOk === 1, r.json ?? r.stderr);
  const docText = existsSync(join(OUT_D, `${DSN.configId}.md`)) ? readFileSync(join(OUT_D, `${DSN.configId}.md`), "utf8") : "";
  check("CP-7 doc: the composite says DESIGN describe in its provenance line, counts every task and field, and carries configId as a metadata bullet",
    new RegExp(`^> Full describe doc \\(designer doc-mode: design describe \\+ task/field drilldowns — ${taskN}/${taskN} task\\(s\\), ${fieldN}/${fieldN} field\\(s\\) drilled, 2 dependent\\(s\\) as of \\d{4}-\\d\\d-\\d\\dT[^)]*\\)`, "m").test(docText) &&
      docText.includes(`- configId: ${DSN.configId}\n`) && !/INCOMPLETE/.test(docText), docText.split("\n").slice(0, 8));
  const body = kbOf(OUT_D);
  const want = FX.DESIGN_COMPOSITE.data._kb;
  check("CP-7 doc: the composite the real script writes over the corpus levels IS the committed DESIGN_COMPOSITE's (tasks, field work list, task tables, field details) — the fixture tenant-deps and the tracer read is what describe-batch produces",
    !!body?._kb && isDeepStrictEqual(body._kb.tasks, want.tasks) && isDeepStrictEqual(body._kb.fields, want.fields) && isDeepStrictEqual(body._kb.taskDetails, want.taskDetails) && isDeepStrictEqual(body._kb.fieldDetails, want.fieldDetails),
    { tasks: body?._kb?.tasks, fields: body?._kb?.fields });
  // ── CP-7 e: the dependency check, one call per design ────────────────────
  {
    const { capturedAt, ...got } = body?._kb?.inbound ?? {};
    const { capturedAt: _fixtureClock, ...wantInbound } = want.inbound;
    check("CP-7 e inbound: the design's dependency check is stored under _kb.inbound exactly as the committed fixture has it (status ok, eligible, each dependent's area, id, name, the fields it reads by displayName then dbName, the output collectionId), stamped with when it answered",
      isDeepStrictEqual(got, wantInbound) && /^\d{4}-\d\d-\d\dT/.test(capturedAt ?? ""), body?._kb?.inbound);
  }
  const inboundRun = (name, env, extra = []) => {
    const domain = `zz-designs-ib-${name}`;
    register(domain);
    const out = join(ROOT, "acme-sbx", domain);
    const rr = batchFull(["--domain", domain, "--out-dir", out, "--bin", FAKE_DD_CLI, "--command", CMD, ...extra], env);
    return { rr, out, domain, kb: kbOf(out)?._kb ?? null, text: existsSync(join(out, `${DSN.configId}.md`)) ? readFileSync(join(out, `${DSN.configId}.md`), "utf8") : "" };
  };
  {
    const ne = inboundRun("noteligible", { FAKE_DD_DEPS: "notEligible" });
    check("CP-7 e inbound: a design the check calls NOT ELIGIBLE is documented with eligible false and no dependents, and its doc says dependents are UNKNOWN — never \"0 dependent(s)\"",
      ne.rr.json?.documented === 1 && ne.kb?.inbound?.status === "ok" && ne.kb.inbound.eligible === false && ne.kb.inbound.dependents.length === 0 &&
        /dependents unknown \(the dependency check is not eligible for this design\)/.test(ne.text) && !/0 dependent\(s\)/.test(ne.text), { inbound: ne.kb?.inbound, line: ne.text.split("\n")[2] });
    const none = inboundRun("none", { FAKE_DD_DEPS: "none" });
    check("CP-7 e inbound: a design that was checked and has none says 0 dependent(s) with its date (eligible true) — distinct from the not-eligible wording",
      none.rr.json?.documented === 1 && none.kb?.inbound?.eligible === true && /, 0 dependent\(s\) as of \d{4}/.test(none.text) && !/dependents unknown/.test(none.text), { inbound: none.kb?.inbound, line: none.text.split("\n")[2] });
    for (const { name, why } of [{ name: "fail", why: /boom: simulated dependency-check failure/ }, { name: "garbage", why: /dependency check output is not the expected JSON shape/ }]) {
      const f = inboundRun(name, { FAKE_DD_DEPS: name });
      const entry = JSON.parse(readFileSync(M, "utf8")).inventory[`${f.domain}/${DSN.configId}`];
      check(`CP-7 e inbound (${name}): a dependency check that ${name === "fail" ? "exits non-zero" : "answers with another shape"} is a RETRYABLE failure — recorded failed with its reason and no answer, the drilldowns still captured, the entry FAILED (doc kept) and counted, never a design documented without its check`,
        f.rr.json?.documented === 0 && f.rr.json?.failed === 1 && f.kb?.inbound?.status === "failed" && why.test(f.kb.inbound.error ?? "") && f.kb.inbound.eligible === undefined &&
          Object.values(f.kb.tasks).every((t) => t.status === "ok") && f.rr.json?.drilldowns?.thisRun?.inboundFailed === 1 && entry?.status === "failed" &&
          new RegExp(`^1 of ${taskN + fieldN + 1} drilldown\\(s\\) failed \\(retryable\\); doc kept`).test(entry.error ?? "") && /dependency check failed \(retried next run\)/.test(f.text) && /INCOMPLETE/.test(f.text),
        { summary: f.rr.json, inbound: f.kb?.inbound, entry });
      // …and the next run asks again and completes, re-spending nothing else.
      const again2 = batchFull(["--domain", f.domain, "--out-dir", f.out, "--bin", FAKE_DD_CLI, "--command", CMD]);
      check(`CP-7 e inbound (${name}): the next run retries ONLY the dependency check (one design describe, one check, no task or field call) and the entry documents`,
        again2.json?.documented === 1 && again2.json?.drilldowns?.spawns?.describe === 1 && again2.json?.drilldowns?.spawns?.inbound === 1 && again2.json?.drilldowns?.spawns?.task === 0 && again2.json?.drilldowns?.spawns?.field === 0 && kbOf(f.out)?._kb?.inbound?.status === "ok", again2.json ?? again2.stderr);
    }
    // The token dying ON the dependency check is not the design's failure
    // (F-458's rule, one spawn further): the run stops, nothing is marked,
    // the record stays pending and no task call is made.
    {
      const dead = inboundRun("auth", { FAKE_DD_DEPS: "auth" });
      const entry = JSON.parse(readFileSync(M, "utf8")).inventory[`${dead.domain}/${DSN.configId}`];
      check("CP-7 e inbound (token): the CLI's re-login sentence on the dependency check ABORTS the run as auth — the entry keeps its status (not failed), the record stays pending (not failed), no task is spawned, and the summary carries aborted.reason auth",
        dead.rr.json?.aborted?.reason === "auth" && dead.rr.json?.failed === 0 && dead.rr.json?.documented === 0 && entry?.status === "pending" && dead.kb?.inbound?.status === "pending" &&
          dead.rr.json?.drilldowns?.spawns?.task === 0 && dead.rr.json?.drilldowns?.thisRun?.inboundFailed === 0, { summary: dead.rr.json, inbound: dead.kb?.inbound, status: entry?.status });
    }
    // The budget: the check is charged like any spawn and comes first.
    const cut = inboundRun("budget", {}, ["--spawn-budget", "2"]);
    check("CP-7 e inbound: the check is charged to the spawn budget and runs FIRST — a budget of 2 spends the design describe and the check, leaves every task pending, marks nothing, and the cut-off doc already carries the dependents",
      cut.rr.json?.drilldowns?.budgetExhausted === true && cut.rr.json?.drilldowns?.spawns?.inbound === 1 && cut.rr.json?.drilldowns?.spawns?.task === 0 && cut.rr.json?.documented === 0 &&
        cut.kb?.inbound?.status === "ok" && Object.values(cut.kb.tasks).every((t) => t.status === "pending"), { summary: cut.rr.json, tasks: cut.kb?.tasks });
    // …and resuming that UNFINISHED design keeps the answer it already has:
    // no second check, even though the tenant would now answer differently.
    const resumed = batchFull(["--domain", cut.domain, "--out-dir", cut.out, "--bin", FAKE_DD_CLI, "--command", CMD], { FAKE_DD_DEPS: "none" });
    check("CP-7 e re-ask (control): a run RESUMING a budget-cut design does not ask the check again — 0 dependency calls, the stored 2 dependents kept, the tasks and fields finished, the entry documented",
      resumed.json?.documented === 1 && resumed.json?.drilldowns?.resumedEntries === 1 && resumed.json?.drilldowns?.spawns?.inbound === 0 && resumed.json?.drilldowns?.spawns?.task === taskN && kbOf(cut.out)?._kb?.inbound?.dependents?.length === 2,
      { summary: resumed.json, inbound: kbOf(cut.out)?._kb?.inbound });
    // The catalog decides: without the dependencies command, nothing spawns.
    const catPath2 = join(ROOT, ".gs-superadmin", "catalog.json");
    const backup2 = readFileSync(catPath2, "utf8");
    const cat2 = JSON.parse(backup2);
    cat2.commands = cat2.commands.filter((c) => c.path !== "data-designer designs dependencies");
    writeFileSync(catPath2, JSON.stringify(cat2));
    const nocmd = inboundRun("nocmd", {});
    cat2.commands.push({ path: "data-designer designs dependencies", shortPath: "dd d dependencies", mutating: true, flags: [{ flag: "--config-id" }], endpoints: [{ method: "POST", path: "/x" }] });
    writeFileSync(catPath2, JSON.stringify(cat2));
    const mutating = inboundRun("mutating", {});
    cat2.commands[cat2.commands.length - 1] = { path: "data-designer designs dependencies", shortPath: "dd d dependencies", mutating: false, actionKey: "check-design-dependencies", flags: [{ flag: "--config-name" }], endpoints: [{ method: "GET", path: "/x" }] };
    writeFileSync(catPath2, JSON.stringify(cat2));
    const noflag = inboundRun("noflag", {});
    writeFileSync(catPath2, backup2);
    check("CP-7 e gate: the check's id flag is verified against the catalog too — a dependencies command that no longer declares --config-id refuses before any spawn, naming what the catalog declares",
      noflag.rr.code === 1 && /reads a design's dependents through "data-designer designs dependencies --config-id <id>", and the catalog declares \[--config-name\] for it/.test(noflag.rr.stderr) && noflag.text === "", noflag.rr.stderr);
    check("CP-7 e gate: the dependency check passes the read-only gate on its OWN catalog row before any spawn — a catalog that does not carry the command, or marks it mutating, refuses the run and documents nothing",
      nocmd.rr.code === 1 && /data-designer designs dependencies.*not in the catalog/.test(nocmd.rr.stderr) && nocmd.text === "" &&
        mutating.rr.code === 1 && /mutating/i.test(mutating.rr.stderr) && mutating.text === "", { nocmd: nocmd.rr.stderr, mutating: mutating.rr.stderr });
    // A template owes no check: its composite carries no inbound record.
    const tplDoc = JSON.parse(readFileSync(join(ROOT, "acme-sbx", "data-designer-corpus", `${FX.DESIGNER_DRILLDOWN.templateId}.md`), "utf8").split("```json")[1].split("```")[0]).data._kb;
    check("CP-7 e inbound: a design TEMPLATE's composite carries no inbound record and made no dependency call (the check belongs to the designs describe's row alone)", tplDoc.inbound === undefined, Object.keys(tplDoc));
  }
  check("CP-7 doc: the design's own payload is fenced verbatim — the \"?\" counts stay strings and `_index` stays on every task row (never coerced, never dropped)",
    Array.isArray(body?._tasks) && body._tasks.length === taskN && body._tasks.every((t, i) => t._fieldCount === "?" && t._filterCount === "?" && t._index === i + 1), body?._tasks);
  // The fingerprint is the template describe's, unchanged (bus F-598's ruling
  // holds for designs): the modified keys are dropped, "?" and `_index` are
  // hashed. An unchanged design is skipped on the next --if-changed run.
  manifest("mark", ["--key", `zz-designs/${DSN.configId}`, "--status", "stale"]);
  const again = batchFull(["--domain", "zz-designs", "--out-dir", OUT_D, "--bin", FAKE_DD_CLI, "--command", CMD, "--if-changed"]);
  check("CP-7 fingerprint: an unchanged design with a complete composite is skipped by --if-changed (one design-level spawn, no drilldown re-spent)",
    again.json?.skippedUnchanged === 1 && again.json?.documented === 0 && again.json?.drilldowns?.spawns?.task === 0 && again.json?.drilldowns?.spawns?.field === 0, again.json ?? again.stderr);
  // …but a complete composite with NO dependency check on file (a design doc
  // written before the check existed) is not "unchanged and done": the check
  // is owed, so --if-changed re-enters the entry and spends exactly that call.
  {
    const p = join(OUT_D, `${DSN.configId}.md`);
    const text = readFileSync(p, "utf8");
    const [head, rest] = [text.split("```json")[0], text.split("```json")[1]];
    const fenced = JSON.parse(rest.split("```")[0]);
    delete fenced.data._kb.inbound;
    writeFileSync(p, `${head}\`\`\`json\n${JSON.stringify(fenced, null, 2)}\n\`\`\`${rest.split("```").slice(1).join("```")}`);
    manifest("mark", ["--key", `zz-designs/${DSN.configId}`, "--status", "stale"]);
    const owed = batchFull(["--domain", "zz-designs", "--out-dir", OUT_D, "--bin", FAKE_DD_CLI, "--command", CMD, "--if-changed"]);
    check("CP-7 e fingerprint: an unchanged design whose doc carries no dependency check is NOT skipped by --if-changed — the run makes the one owed call (no task or field re-spent) and the doc then carries the answer",
      owed.json?.skippedUnchanged === 0 && owed.json?.documented === 1 && owed.json?.drilldowns?.spawns?.inbound === 1 && owed.json?.drilldowns?.spawns?.task === 0 && owed.json?.drilldowns?.spawns?.field === 0 && kbOf(OUT_D)?._kb?.inbound?.status === "ok",
      owed.json ?? owed.stderr);
  }
  // A deliberate re-document (no --if-changed) of a complete, unchanged design
  // asks the check AGAIN — the answer is live state — and reuses every
  // drilldown. Here the tenant's answer has changed to "none".
  {
    manifest("mark", ["--key", `zz-designs/${DSN.configId}`, "--status", "stale"]);
    const before = kbOf(OUT_D)?._kb?.inbound;
    const re = batchFull(["--domain", "zz-designs", "--out-dir", OUT_D, "--bin", FAKE_DD_CLI, "--command", CMD], { FAKE_DD_DEPS: "none" });
    const after = kbOf(OUT_D)?._kb?.inbound;
    check("CP-7 e re-ask: re-documenting a complete, unchanged design without --if-changed makes one design describe and ONE dependency check, no task or field call, and the doc carries the NEW answer (2 dependents before, none now)",
      re.json?.documented === 1 && re.json?.drilldowns?.resumedEntries === 1 && re.json?.drilldowns?.spawns?.inbound === 1 && re.json?.drilldowns?.spawns?.task === 0 && re.json?.drilldowns?.spawns?.field === 0 &&
        before?.dependents?.length === 2 && after?.status === "ok" && after.eligible === true && after.dependents.length === 0, { summary: re.json, before, after });
  }
  // A RE-CHECK that does not answer never costs the answer on file (review
  // round: the first cut reset the record to pending before the call).
  {
    const stale = () => manifest("mark", ["--key", `zz-designs/${DSN.configId}`, "--status", "stale"]);
    const statusOf = () => JSON.parse(readFileSync(M, "utf8")).inventory[`zz-designs/${DSN.configId}`]?.status;
    const held = kbOf(OUT_D)?._kb?.inbound; // the `none` answer of the re-ask above
    stale();
    const failed = batchFull(["--domain", "zz-designs", "--out-dir", OUT_D, "--bin", FAKE_DD_CLI, "--command", CMD], { FAKE_DD_DEPS: "fail" });
    const afterFail = kbOf(OUT_D)?._kb?.inbound;
    const lineFail = readFileSync(join(OUT_D, `${DSN.configId}.md`), "utf8").split("\n")[2];
    check("CP-7 e re-check (fails): the answer on file is KEPT with its own date, the failed attempt is noted beside it (record, provenance line, a run counter of its own), and the entry stays documented — never a stored answer replaced by `failed`",
      failed.json?.documented === 1 && failed.json?.failed === 0 && failed.json?.drilldowns?.thisRun?.inboundRecheckFailed === 1 && failed.json?.drilldowns?.thisRun?.inboundFailed === 0 &&
        afterFail?.status === "ok" && afterFail.capturedAt === held?.capturedAt && isDeepStrictEqual(afterFail.dependents, held?.dependents) && /boom: simulated dependency-check failure/.test(afterFail.recheckFailed?.error ?? "") &&
        /0 dependent\(s\) as of .* \(a re-check on \d{4}-\d\d-\d\dT[^ ]* failed; this earlier answer is kept\)/.test(lineFail) && !/INCOMPLETE/.test(lineFail) && statusOf() === "documented",
      { summary: failed.json, afterFail, lineFail });
    stale();
    const dead = batchFull(["--domain", "zz-designs", "--out-dir", OUT_D, "--bin", FAKE_DD_CLI, "--command", CMD], { FAKE_DD_DEPS: "auth" });
    const afterDead = kbOf(OUT_D)?._kb?.inbound;
    check("CP-7 e re-check (token): the token dying on a re-check aborts the run as auth with the answer on file untouched (same date, same rows, still ok) and the entry left as it was",
      dead.json?.aborted?.reason === "auth" && dead.json?.documented === 0 && afterDead?.status === "ok" && afterDead.capturedAt === held?.capturedAt && statusOf() === "stale", { summary: dead.json, afterDead });
    const healed = batchFull(["--domain", "zz-designs", "--out-dir", OUT_D, "--bin", FAKE_DD_CLI, "--command", CMD]);
    const afterHeal = kbOf(OUT_D)?._kb?.inbound;
    check("CP-7 e re-check (answers again): the next answer replaces the record whole — new date, 2 dependents, the failed-attempt note gone",
      healed.json?.documented === 1 && afterHeal?.status === "ok" && afterHeal.dependents.length === 2 && afterHeal.capturedAt !== held?.capturedAt && afterHeal.recheckFailed === undefined, { afterHeal });
  }
  // The check goes to the same tenant under the same global flags as the
  // describe: the EXACT argv of the dependency call, read from the fake's log.
  {
    const log = join(ROOT, "dsn-argv.log");
    register("zz-designs-argv");
    const out = join(ROOT, "acme-sbx", "zz-designs-argv");
    const rr = batchFull(["--domain", "zz-designs-argv", "--out-dir", out, "--bin", FAKE_DD_CLI, "--command", "gs-admin --json --skip-version-check dd d describe --config-id {id}"], { FAKE_DD_LOG: log });
    const calls = existsSync(log) ? readFileSync(log, "utf8").trim().split("\n").map((l) => JSON.parse(l)) : [];
    const deps = calls.filter((c) => c.includes("dependencies"));
    check("CP-7 e argv: the dependency call is exactly the command's leading global flags (--json and another global the gate admits), the catalog path, --config-id and the design's id — one call, and every describe call carries the same globals",
      rr.json?.documented === 1 && deps.length === 1 &&
        isDeepStrictEqual(deps[0], ["--json", "--skip-version-check", "data-designer", "designs", "dependencies", "--config-id", DSN.configId]) &&
        calls.filter((c) => !c.includes("dependencies")).every((c) => c[0] === "--json" && c[1] === "--skip-version-check"),
      { deps, summary: rr.json ?? rr.stderr });
    // Bus F-641 (owner ruling R26): a describe command carrying a flag that changes the tenant is refused by the gate,
    // given or recorded, in either spelling, before anything is selected, called or marked.
    for (const [label, command] of [
      ["given, separate value", "gs-admin --json --base-url https://acme--other.gainsightcloud.com dd d describe --config-id {id}"],
      ["given, glued value", "gs-admin --json --base-url=https://acme--other.gainsightcloud.com dd d describe --config-id {id}"],
      ["given, after the path", "gs-admin --json dd d describe --config-id {id} --base-url https://acme--other.gainsightcloud.com"],
    ]) {
      const log2 = join(ROOT, `dsn-host-${label.replace(/\W+/g, "-")}.log`);
      const refused = batchFull(["--domain", "zz-designs-argv", "--out-dir", out, "--bin", FAKE_DD_CLI, "--command", command, "--statuses", "documented"], { FAKE_DD_LOG: log2 });
      check(`F-641 a describe command that changes the tenant (--base-url, ${label}) is refused by the gate before any call`,
        refused.code === 1 && /carries --base-url, which changes the tenant the CLI talks to — refusing/.test(refused.stderr) && !existsSync(log2), refused.stderr);
    }
  }
  // The budget boundaries around the check need a SECOND design in the batch
  // (one design always has a call left after its describe).
  {
    const two = join(ROOT, "dsn-two.json");
    writeFileSync(two, JSON.stringify({ data: [{ configId: "dsn-a", name: "Acme A" }, { configId: "dsn-b", name: "Acme B" }] }));
    const reg2 = (domain) => manifest("upsert-batch", ["--file", two, "--domain", domain, "--id-field", "configId", "--name-field", "name"]);
    const kb2 = (out, id) => { try { return JSON.parse(readFileSync(join(out, `${id}.md`), "utf8").split("```json")[1].split("```")[0]).data._kb; } catch { return null; } };
    const ANY = { FAKE_DD_ANY_ID: "1" };
    const perDesign = 2 + taskN + fieldN; // describe + check + tasks + fields
    // fresh: the budget ends exactly on the second design's describe
    reg2("zz-two-fresh");
    const outF = join(ROOT, "acme-sbx", "zz-two-fresh");
    const log2 = join(ROOT, "dsn-two-argv.log");
    const fresh = batchFull(["--domain", "zz-two-fresh", "--out-dir", outF, "--bin", FAKE_DD_CLI, "--command", CMD, "--spawn-budget", String(perDesign + 1)], { ...ANY, FAKE_DD_LOG: log2 });
    // The manifest ids here (dsn-a, dsn-b) differ from the id the describe
    // payload states (the corpus's dsn-1): the check must ask about the design
    // the payload names.
    const depCalls = readFileSync(log2, "utf8").trim().split("\n").map((l) => JSON.parse(l)).filter((c) => c.includes("dependencies"));
    check("CP-7 e argv (id): the dependency check asks about the id the described payload states (its root configId), not the manifest key's id",
      depCalls.length === 1 && depCalls[0][depCalls[0].length - 1] === DSN.configId && depCalls[0][depCalls[0].length - 2] === "--config-id", depCalls);
    check("CP-7 e budget (fresh): a budget that ends on the second design's describe does NOT spend the check — one check in the run, the second doc says the check is not yet run, the entry is cut off (not marked), and the budget never goes negative",
      fresh.json?.documented === 1 && fresh.json?.drilldowns?.budgetExhausted === true && fresh.json?.drilldowns?.spawnsUsed === perDesign + 1 && fresh.json?.drilldowns?.spawns?.inbound === 1 &&
        fresh.json?.drilldowns?.entries?.cutOff === 1 && kb2(outF, "dsn-b")?.inbound?.status === "pending", { summary: fresh.json, b: kb2(outF, "dsn-b")?.inbound });
    const fresh2 = batchFull(["--domain", "zz-two-fresh", "--out-dir", outF, "--bin", FAKE_DD_CLI, "--command", CMD, "--spawn-budget", "40"], ANY);
    // re-check: both complete, re-entered with a budget of 3
    for (const id of ["dsn-a", "dsn-b"]) manifest("mark", ["--key", `zz-two-fresh/${id}`, "--status", "stale"]);
    const heldB = kb2(outF, "dsn-b")?.inbound;
    const re3 = batchFull(["--domain", "zz-two-fresh", "--out-dir", outF, "--bin", FAKE_DD_CLI, "--command", CMD, "--spawn-budget", "3"], { ...ANY, FAKE_DD_DEPS: "none" });
    const invNow = JSON.parse(readFileSync(M, "utf8")).inventory;
    check("CP-7 e budget (re-check): a re-check owed with no call left is a budget cut, not a skipped re-check — the first design is re-asked and documented, the second is left stale with its stored answer intact, and the run says the budget ran out",
      fresh2.json?.documented === 1 && heldB?.status === "ok" && re3.json?.documented === 1 && re3.json?.drilldowns?.budgetExhausted === true && re3.json?.drilldowns?.spawns?.inbound === 1 && re3.json?.drilldowns?.spawnsUsed === 3 &&
        invNow["zz-two-fresh/dsn-a"]?.status === "documented" && invNow["zz-two-fresh/dsn-b"]?.status === "stale" &&
        kb2(outF, "dsn-a")?.inbound?.dependents?.length === 0 && isDeepStrictEqual(kb2(outF, "dsn-b")?.inbound, heldB), { summary: re3.json, a: kb2(outF, "dsn-a")?.inbound, b: kb2(outF, "dsn-b")?.inbound });
    const re4 = batchFull(["--domain", "zz-two-fresh", "--out-dir", outF, "--bin", FAKE_DD_CLI, "--command", CMD, "--spawn-budget", "3"], { ...ANY, FAKE_DD_DEPS: "none" });
    check("CP-7 e budget (re-check): the next run re-enters the second design and asks", re4.json?.documented === 1 && re4.json?.drilldowns?.spawns?.inbound === 1 && kb2(outF, "dsn-b")?.inbound?.dependents?.length === 0, re4.json);
  }
  // The flag gate reads THIS command's catalog row, not the template's.
  const catPath = join(ROOT, ".gs-superadmin", "catalog.json");
  const catBackup = readFileSync(catPath, "utf8");
  const cat = JSON.parse(catBackup);
  cat.commands.find((c) => c.path === "data-designer designs describe").flags = [{ flag: "--config-id" }, { flag: "--task-id" }];
  writeFileSync(catPath, JSON.stringify(cat));
  register("zz-designs-gate");
  const gated = batchFull(["--domain", "zz-designs-gate", "--out-dir", join(ROOT, "acme-sbx", "zz-designs-gate"), "--bin", FAKE_DD_CLI, "--command", CMD]);
  writeFileSync(catPath, catBackup);
  check("CP-7 gate: the drilldown flags are verified against the DESIGNS describe's own catalog row — without --field it refuses before any spawn, naming the command",
    gated.code === 1 && /designer doc-mode needs the resolved command \(data-designer designs describe\) to declare --field/.test(gated.stderr) && !existsSync(join(ROOT, "acme-sbx", "zz-designs-gate", `${DSN.configId}.md`)), gated.stderr);
  // The frozen split, on a design: a recognised refusal under every spelling
  // is PERMANENT and the entry documents; anything else is retryable.
  const [goneTask, goneFields] = Object.entries(DSN.fields).find(([, m]) => Object.keys(m).length > 1);
  const goneLabel = Object.keys(goneFields)[0];
  const sparse = JSON.parse(JSON.stringify(DSN));
  delete sparse.fields[goneTask][goneLabel];
  const sparsePath = join(ROOT, "dsn-sparse.json");
  writeFileSync(sparsePath, JSON.stringify(sparse));
  const refusal1014 = DD_FIELD_REFUSALS.find((x) => /1\.0\.14/.test(x.cli));
  [["refused", refusal1014.template, true], ["control", 'Field lookup failed for "{field}"', false]].forEach(([name, template, permanent]) => {
    const domain = `zz-designs-${name}`;
    register(domain);
    const out = join(ROOT, "acme-sbx", domain);
    const rr = batchFull(["--domain", domain, "--out-dir", out, "--bin", FAKE_DD_CLI, "--command", CMD], { FAKE_DD_OVERRIDE: sparsePath, FAKE_DD_REFUSAL: template });
    const f = kbOf(out)?._kb?.fields?.[goneTask]?.[goneLabel] ?? null;
    check(permanent
      ? "CP-7 split: on a design, the CLI's not-found sentence (1.0.14 and later) for a listed field is a PERMANENT gap and the entry is documented"
      : "CP-7 split: on a design, a failure that is not the not-found sentence stays retryable — the field is not marked permanent and the entry is failed, doc kept",
      permanent
        ? rr.json?.documented === 1 && f?.status === "failed" && f.permanent === true
        : rr.json?.documented === 0 && rr.json?.failed === 1 && f?.status === "failed" && f.permanent === undefined && existsSync(join(out, `${DSN.configId}.md`)),
      { summary: rr.json, f });
  });
}

// ── The two routes (one-process describe: D-1, D-2, D-3) ─────────────────────
// Everything above runs on whichever route GS_SUPERADMIN_CLI_ROUTE names. The
// checks below NAME the route of every run, so they hold in both invocations
// of this suite, and they read what happened from the fake's own route log
// (one line per spawn, per server start, per tool call), never from the
// summary alone. Each run gets its own workspace under ROOT, beside the same
// catalog, so the two routes' docs, manifest entries and summaries can be
// compared whole.
{
  const ROUTE_ENV = "GS_SUPERADMIN_CLI_ROUTE";
  const ROUTES = ["process", "spawn"];
  let runN = 0;
  const node = (script, args, env) => {
    const res = spawnSync(process.execPath, [script, ...args], { encoding: "utf8", env: { ...process.env, FAKE_CATALOG: CATALOG_PATH, ...env } });
    let json = null;
    try { json = JSON.parse(res.stdout); } catch { /* failure path */ }
    return { code: res.status, json, stderr: (res.stderr ?? "").trim() };
  };
  /** One describe-batch run on a NAMED route over manifest `m`, with its own route log. */
  const routed = (route, m, args, env = {}) => {
    const log = join(ROOT, `routes-${++runN}.log`);
    const r = node(BATCH, ["--manifest", m, "--bin", FAKE, ...args], { [ROUTE_ENV]: route, FAKE_ROUTE_LOG: log, ...env });
    const lines = existsSync(log) ? readFileSync(log, "utf8").split("\n").filter(Boolean) : [];
    return { ...r, lines, count: (p) => lines.filter((l) => l === p || l.startsWith(p + "\t")).length };
  };
  const workspace = (name) => {
    const m = join(ROOT, name, "_manifest.json");
    node(MANIFEST, ["init", "--manifest", m, "--slug", name, "--base-url", "https://acme--sbx.gainsightcloud.com", "--environment", "sandbox"], {});
    return m;
  };
  const register = (m, domain, idField, rows, nameField = "name") => {
    const f = join(dirname(m), `${domain}.list.json`);
    writeFileSync(f, JSON.stringify({ data: rows }));
    node(MANIFEST, ["upsert-batch", "--manifest", m, "--file", f, "--domain", domain, "--id-field", idField, "--name-field", nameField], {});
  };
  const entriesOf = (m, domain) => Object.fromEntries(Object.entries(JSON.parse(readFileSync(m, "utf8")).inventory).filter(([k]) => k.startsWith(`${domain}/`)));
  const statusCounts = (m, domain) => {
    const c = {};
    for (const e of Object.values(entriesOf(m, domain))) c[e.status] = (c[e.status] ?? 0) + 1;
    return c;
  };
  const rules = (n, prefix = "rule") => Array.from({ length: n }, (_, i) => ({ ruleId: `${prefix}-${i + 1}`, name: `Rule ${i + 1}` }));
  const spawnLog = () => ({ FAKE_SPAWN_LOG: join(ROOT, `routes-calls-${++runN}.log`) });
  const outOf = (m, domain) => join(dirname(m), domain);
  const describeArgs = (m, domain, command, extra = []) => ["--domain", domain, "--out-dir", outOf(m, domain), "--command", command, ...extra];

  // A designer asset for the fake's dd branch: one task, two show-fields, both
  // resolving (a suffixed label and a bare one).
  const detailRows = (kv) => Object.entries(kv).map(([k, v]) => ({ _key: k, _value: v }));
  const ddAsset = (name, fields) => ({
    name,
    tasks: [{ taskId: "t1", taskName: "Companies", taskType: "mdaExtract", _parents: "", _object: "company", _connType: "MDA", _fieldCount: 2, _filterCount: 0, _groupByCount: 0 }],
    details: { t1: { _taskShowFields: [{ _index: 1, _field: "ARR (MAX)", _type: "NUMBER", _calc: "-" }, { _index: 2, _field: "Name", _type: "STRING", _calc: "-" }] } },
    fields: { t1: fields },
  });
  const BOTH = { ARR: detailRows({ "Display Name": "ARR", "Field Name": "Arr__gc" }), Name: detailRows({ "Display Name": "Name", "Field Name": "Name" }) };
  const DD_FX = join(ROOT, "routes-dd-fixture.json");
  writeFileSync(DD_FX, JSON.stringify({ templates: {
    "ddx-1": ddAsset("Acme Rollup", BOTH), "dsx-1": ddAsset("Acme Design", BOTH),
    // `Name` is on the task's list and the CLI refuses it: D-2's refusal.
    "ddx-gap": ddAsset("Acme Gap", { ARR: BOTH.ARR }),
  } }));
  const DD_T = "gs-admin --json dd t describe --template-id {id}";

  // ── D-1 · the differential: one batch per doc-mode on each route ───────────
  // `calls` is what describe-batch asks for (the designer rows: the describe,
  // one task, two fields, and for a design its dependency check).
  const MODES = [
    { label: "raw", mode: "raw", domain: "rules-engine-rules", idField: "ruleId", rows: [{ ruleId: "r-1", name: "Risk Rule" }, { ruleId: "r-2", name: "Renewal Rule" }, { ruleId: "r 3", name: "Spaces In Id" }], command: DESCRIBE, calls: 3 },
    { label: "template", mode: "template", domain: "journey-email-templates", idField: "templateId", nameField: "title", rows: [{ templateId: "tpl-1", title: "Template tpl-1" }, { templateId: "tpl-2", title: "Template tpl-2" }], command: TPL_DESCRIBE, calls: 2 },
    { label: "program", mode: "program", domain: "journey", idField: "programId", rows: [{ programId: "prog-1", name: "Onboarding Journey" }, { programId: "prog-2", name: "Renewal Journey" }], command: PROG_DESCRIBE, calls: 2 },
    { label: "designer (a template)", mode: "designer", domain: "data-designer", idField: "templateId", rows: [{ templateId: "ddx-1", name: "Acme Rollup" }], command: DD_T, calls: 4 },
    { label: "designer (a design, with its dependency check)", mode: "designer", domain: "data-designs", idField: "configId", rows: [{ configId: "dsx-1", name: "Acme Design" }], command: "gs-admin --json dd d describe --config-id {id}", calls: 5 },
  ];
  // What may differ between two runs of the same content: the workspace's
  // name, clocks, and the per-call request id.
  const settle = (text, ws) =>
    text.split(ws).join("WS")
      .replace(/\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(?:\.\d+)?Z/g, "<when>")
      .replace(/\d{4}-\d\d-\d\d/g, "<day>")
      .replace(/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/g, "<request>");
  for (const md of MODES) {
    const shot = {};
    for (const route of ROUTES) {
      const ws = `routes-diff-${route}`;
      const m = workspace(ws);
      register(m, md.domain, md.idField, md.rows, md.nameField);
      const r = routed(route, m, describeArgs(m, md.domain, md.command), { FAKE_DD: DD_FX });
      const { cliRoute, ...summary } = r.json ?? {};
      const out = outOf(m, md.domain);
      const docs = Object.fromEntries((existsSync(out) ? readdirSync(out).filter((f) => f.endsWith(".md")).sort() : []).map((f) => [f, readFileSync(join(out, f), "utf8")]));
      shot[route] = { r, cliRoute, summary: settle(JSON.stringify(summary), ws), docs: settle(JSON.stringify(docs), ws), entries: settle(JSON.stringify(entriesOf(m, md.domain)), ws), docCount: Object.keys(docs).length };
    }
    const p = shot.process, s = shot.spawn;
    check(`D-1 differential (${md.label}): both routes document the whole batch in the ${md.mode} doc-mode`,
      p.r.code === 0 && s.r.code === 0 && p.r.json?.docMode === md.mode && s.r.json?.docMode === md.mode && p.r.json?.documented === md.rows.length && s.r.json?.documented === md.rows.length && p.docCount === md.rows.length,
      { process: p.r.json ?? p.r.stderr, spawn: s.r.json ?? s.r.stderr });
    check(`D-1 differential (${md.label}): the process-route run really used the long-lived process — one spawn (the run's first call), one server start, a tool call for every call, the server ended at the close — and the spawn-route run started none`,
      p.r.count("spawn") === 1 && p.r.count("mcp-start") === 1 && p.r.count("mcp-call") === md.calls && p.r.count("mcp-end") === 1 &&
        s.r.count("spawn") === md.calls && s.r.count("mcp-start") === 0 && s.r.count("mcp-call") === 0,
      { process: p.r.lines, spawn: s.r.lines });
    check(`D-1 differential (${md.label}): the docs are equal across routes (clocks and the per-call request id aside)`, p.docs === s.docs && p.docCount > 0, { process: p.docs.slice(0, 600), spawn: s.docs.slice(0, 600) });
    check(`D-1 differential (${md.label}): the manifest entries are equal across routes — status, depth, doc_path, fingerprint`, p.entries === s.entries && /"fingerprint":"[0-9a-f]{40}"/.test(p.entries), { process: p.entries, spawn: s.entries });
    check(`D-1 differential (${md.label}): the summaries are equal across routes apart from cliRoute`, p.summary === s.summary, { process: p.summary, spawn: s.summary });
    check(`D-1 summary (${md.label}): cliRoute names what was asked for and what ran, with the calls per route and the server starts (the first call counts once on each route)`,
      isDeepStrictEqual(p.cliRoute, { requested: "process", ran: "process", fellBack: false, fallbackWhy: null, calls: { spawn: 1, process: md.calls }, processStarts: 1, overlap: 1, resent: 0 }) &&
        isDeepStrictEqual(s.cliRoute, { requested: "spawn", ran: "spawn", fellBack: false, fallbackWhy: null, calls: { spawn: md.calls, process: 0 }, processStarts: 0, overlap: 1, resent: 0 }),
      { process: p.cliRoute, spawn: s.cliRoute });
  }
  // The one thing that differs by route in what a run WRITES: the lead of a
  // failed describe's reason (C-1, frozen). The sentence after it is the same.
  {
    const errs = {};
    for (const route of ROUTES) {
      const m = workspace(`routes-fail-${route}`);
      register(m, "re-fail", "ruleId", [{ ruleId: "r-1", name: "Fine" }, { ruleId: "r-2", name: "Fine Too" }, { ruleId: "r-500", name: "Doomed" }]);
      const r = routed(route, m, describeArgs(m, "re-fail", DESCRIBE));
      errs[route] = { summary: r.json, error: entriesOf(m, "re-fail")["re-fail/r-500"]?.error, starts: r.count("mcp-start") };
    }
    // The sentence is the CLI's (captured live on both routes, 2026-12-10; the
    // fake's header says where): `HTTP 500`, then the request id on a second
    // line, which the mark's one-line clamp joins with a space.
    const REQ = "[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}";
    check("D-3 a server error on one asset (the CLI's own HTTP 500 text): one entry failed, the rest documented, the server not restarted — and the recorded reason differs by route only in its lead (`CLI error: ` for a tool error, `exit 1: Error: ` for a spawn)",
      errs.process.summary?.documented === 2 && errs.process.summary?.failed === 1 && errs.process.summary?.aborted === undefined && errs.process.starts === 1 && errs.process.summary?.cliRoute?.processStarts === 1 &&
        new RegExp(`^CLI error: HTTP 500 Request ID: ${REQ}$`).test(errs.process.error ?? "") && new RegExp(`^exit 1: Error: HTTP 500 Request ID: ${REQ}$`).test(errs.spawn.error ?? "") && errs.spawn.summary?.failed === 1,
      errs);
  }

  // ── D-2 · every reader of CLI error text, on each route ────────────────────
  // The sentences are the captured ones the fake already prints (its header
  // names each source); on the process route they arrive as a tool error's
  // message, which the transport puts in `stderr` (C-1), where the same
  // matchers read them. Each check also proves WHICH route carried the
  // sentence.
  /** @type {Array<[string, RegExp]>} */
  const AUTH_SAID = [
    ["1", /No stored token found\. Run `gs-admin login` to authenticate\./],
    ["2", /Access token has expired and no refresh token is available\. Run `gs-admin login` to re-authenticate\./],
    ["3", /Token expired and silent refresh failed .* Run `gs-admin login` to re-authenticate\./],
    ["4", /Token refresh failed \(400\)\. Run `gs-admin login` to re-authenticate\./],
  ];
  for (const route of ROUTES) {
    const m = workspace(`routes-readers-${route}`);
    for (const [lit, said] of AUTH_SAID) {
      const domain = `auth-${lit}`;
      register(m, domain, "ruleId", rules(3));
      // The second call dies: on the process route that is a tool call.
      const r = routed(route, m, describeArgs(m, domain, DESCRIBE), { ...spawnLog(), FAKE_AUTH_AFTER: "1", FAKE_AUTH_LITERAL: lit });
      const carried = route === "process" ? r.count("spawn") === 1 && r.count("mcp-call") === 2 : r.count("spawn") === 2 && r.count("mcp-start") === 0;
      check(`D-2 auth (${route} route, re-login sentence ${lit}): the sentence aborts the run as auth with NOTHING marked for the entry in flight, and it travelled on this route`,
        r.code === 0 && r.json?.aborted?.reason === "auth" && r.json?.aborted?.after === 2 && said.test(r.json?.aborted?.lastError ?? "") && r.json?.failed === 0 &&
          isDeepStrictEqual(statusCounts(m, domain), { documented: 1, pending: 2 }) && carried,
        { summary: r.json ?? r.stderr, lines: r.lines });
    }
    // Five failures in a row after one success: the within-run limit.
    register(m, "five", "ruleId", rules(8));
    const five = routed(route, m, describeArgs(m, "five", DESCRIBE), { ...spawnLog(), FAKE_FAIL_PATTERN: "SFFFFF" });
    check(`D-2 consecutive failures (${route} route): five failed describes in a row stop the run after the sixth entry, the five marks standing${route === "process" ? " — each of the five a failed tool call on the SAME server (a tool error never costs the process)" : ""}`,
      five.json?.aborted?.reason === "consecutive-failures" && five.json?.aborted?.after === 6 && five.json?.failed === 5 && five.json?.documented === 1 &&
        isDeepStrictEqual(statusCounts(m, "five"), { documented: 1, failed: 5, pending: 2 }) &&
        (route === "process" ? five.count("spawn") === 1 && five.count("mcp-call") === 6 && five.count("mcp-start") === 1 : five.count("spawn") === 6 && five.count("mcp-start") === 0),
      { summary: five.json ?? five.stderr, lines: five.lines });
    // The `--field` not-found refusal, each wording the CLI has shipped, and
    // the neighbouring refusal that must NOT read as one. The 1.0.14 wording
    // was captured on the PROCESS route on a sandbox (2026-12-10, an unknown
    // label on a real template task): the tool error's message is that
    // sentence and nothing else, which is what the fake sends.
    const refusals = [...DD_FIELD_REFUSALS.map((x) => ({ name: x.cli, template: x.template, permanent: true })), { name: "near miss: the unknown-task refusal", template: 'No task found with id: "{task}"', permanent: false }];
    refusals.forEach(({ name, template, permanent }, i) => {
      const domain = `gap-${i}`;
      register(m, domain, "templateId", [{ templateId: "ddx-gap", name: "Acme Gap" }]);
      const r = routed(route, m, describeArgs(m, domain, DD_T), { FAKE_DD: DD_FX, FAKE_DD_REFUSAL: template });
      let f = null;
      try { f = JSON.parse(/```json\n([\s\S]*?)\n```/.exec(readFileSync(join(outOf(m, domain), "ddx-gap.md"), "utf8"))[1]).data._kb.fields.t1.Name; } catch { /* asserted below */ }
      const entry = entriesOf(m, domain)[`${domain}/ddx-gap`];
      const said = ddRefusalSaid(template, "t1", "Name");
      const carried = route === "process"
        ? r.count("spawn") === 1 && r.lines.some((l) => l.startsWith("mcp-call\tdata_designer_describe_template\t") && l.includes('"field":"Name"'))
        : r.count("mcp-start") === 0 && r.lines.some((l) => l.startsWith("spawn\t") && l.includes('"--field","Name"'));
      check(permanent
        ? `D-2 field not found (${route} route, ${name}): the CLI's refusal for a listed field is a PERMANENT gap — recorded with the sentence, the entry documented — and it travelled on this route`
        : `D-2 field not found (${route} route, ${name}): a refusal in another wording stays retryable — not permanent, the entry failed — on this route too`,
        f?.status === "failed" && f.error === `${route === "process" ? "CLI error: " : "exit 1: "}${said}` && carried &&
          (permanent ? f.permanent === true && entry?.status === "documented" && r.json?.drilldowns?.thisRun?.fieldsUnresolvable === 1
            : f.permanent === undefined && entry?.status === "failed" && r.json?.drilldowns?.thisRun?.fieldsFailed === 1),
        { f, entry, summary: r.json ?? r.stderr, lines: r.lines });
    });
  }

  // ── D-3 · what exists only on the process route ────────────────────────────
  // (Matching output is the differential above; a missing token and a failed
  // describe on one asset are D-2's auth checks and the failed-describe check.)
  const M3 = workspace("routes-process");
  const d3 = (domain, n, env, extra = []) => {
    register(M3, domain, "ruleId", rules(n));
    return routed("process", M3, describeArgs(M3, domain, DESCRIBE, extra), env);
  };
  // Tool call 1 is the first call's comparison, so tool call k is entry k.
  {
    const r = d3("hang-all", 7, { FAKE_MCP_HANG: "2,3,4,5,6" }, ["--timeout-ms", "1000"]);
    check("D-3 every call hangs: each times out and is marked failed, the fifth in a row aborts the run (consecutive-failures, after 6), and every hung call cost its server — five starts, never a spawn after the first call",
      r.code === 0 && r.json?.aborted?.reason === "consecutive-failures" && r.json?.aborted?.after === 6 && /timed out after 1000ms/.test(r.json?.aborted?.lastError ?? "") && r.json?.failed === 5 && r.json?.documented === 1 &&
        isDeepStrictEqual(statusCounts(M3, "hang-all"), { documented: 1, failed: 5, pending: 1 }) && r.count("spawn") === 1 && r.count("mcp-start") === 5 && r.json?.cliRoute?.processStarts === 5 &&
        r.json?.cliRoute?.ran === "process" && r.json?.cliRoute?.fellBack === false,
      { summary: r.json ?? r.stderr, lines: r.lines });
  }
  {
    const r = d3("hang-third", 7, { FAKE_MCP_HANG: "3,6" }, ["--timeout-ms", "1000"]);
    check("D-3 every third call hangs: the run completes — two entries failed as timeouts, five documented, no abort — on a fresh server after each (three starts), and the run stays on the process route",
      r.code === 0 && r.json?.aborted === undefined && r.json?.failed === 2 && r.json?.documented === 5 && r.json?.failures?.every((f) => /timed out after 1000ms/.test(f.error)) && r.json?.moreRemaining === true &&
        r.count("spawn") === 1 && r.count("mcp-start") === 3 && r.json?.cliRoute?.processStarts === 3 && r.json?.cliRoute?.ran === "process",
      { summary: r.json ?? r.stderr, lines: r.lines });
  }
  {
    const r = d3("crash", 5, { FAKE_MCP_EXIT_ON: "3" });
    check("D-3 the CLI process dies mid-run: the call in flight is one failed entry naming the exit, the next call starts a new server, and the rest of the batch documents",
      r.code === 0 && r.json?.aborted === undefined && r.json?.failed === 1 && r.json?.documented === 4 && /the CLI process exited \(3\): boom: simulated CLI crash/.test(r.json?.failures?.[0]?.error ?? "") &&
        r.count("spawn") === 1 && r.count("mcp-start") === 2 && r.json?.cliRoute?.processStarts === 2,
      { summary: r.json ?? r.stderr, lines: r.lines });
  }
  for (const [label, env, why, toolCalls] of /** @type {Array<[string, Record<string, string>, RegExp, number]>} */ ([
    ["the handshake is refused", { FAKE_MCP_START: "refuse" }, /the long-lived CLI process failed the run's first call \(the CLI process did not start: the handshake was refused/, 0],
    ["the first call's two answers differ", { FAKE_MCP_DRIFT: "1" }, /the long-lived CLI process answered the run's first call differently from a spawned CLI/, 1],
  ])) {
    const domain = `fallback-${toolCalls}`;
    const r = d3(domain, 3, env);
    const docs = readdirSync(outOf(M3, domain)).map((f) => readFileSync(join(outOf(M3, domain), f), "utf8")).join("\n");
    check(`D-3 fallback (${label}): the whole run is spawned, every entry documents from a spawn's answer, and the run SAYS so — cliRoute { requested process, ran spawn, fellBack, fallbackWhy } and a line on stderr`,
      r.code === 0 && r.json?.documented === 3 && r.json?.failed === 0 && r.count("spawn") === 3 && r.count("mcp-start") === 1 && r.count("mcp-call") === toolCalls && !docs.includes("routeDrift") &&
        r.json?.cliRoute?.requested === "process" && r.json?.cliRoute?.ran === "spawn" && r.json?.cliRoute?.fellBack === true && why.test(r.json?.cliRoute?.fallbackWhy ?? "") &&
        isDeepStrictEqual(r.json?.cliRoute?.calls, { spawn: 3, process: 1 }) && /\[describe-batch\] every describe in this run was a separate CLI start: the long-lived CLI process/.test(r.stderr),
      { summary: r.json ?? r.stderr, stderr: r.stderr, lines: r.lines });
  }
  {
    // The switch: a value that is neither route refuses before anything runs.
    register(M3, "switch", "ruleId", rules(2));
    const bad = routed("mcp", M3, describeArgs(M3, "switch", DESCRIBE));
    check("D-1 switch: a GS_SUPERADMIN_CLI_ROUTE that is neither route is refused by name before anything is selected, called or marked",
      bad.code === 1 && /GS_SUPERADMIN_CLI_ROUTE must be "process" or "spawn"/.test(bad.stderr) && bad.lines.length === 0 && isDeepStrictEqual(statusCounts(M3, "switch"), { pending: 2 }), bad);
    const noneP = routed("process", M3, describeArgs(M3, "switch", DESCRIBE, ["--limit", "0"]));
    const noneS = routed("spawn", M3, describeArgs(M3, "switch", DESCRIBE, ["--limit", "0"]));
    check("D-1 summary: a run that makes no call starts nothing and names no route that ran on the process route (ran null); the spawn switch is its own answer",
      noneP.code === 0 && noneP.lines.length === 0 && isDeepStrictEqual(noneP.json?.cliRoute, { requested: "process", ran: null, fellBack: false, fallbackWhy: null, calls: { spawn: 0, process: 0 }, processStarts: 0, overlap: 1, resent: 0 }) &&
        noneS.json?.cliRoute?.requested === "spawn" && noneS.json?.cliRoute?.ran === "spawn",
      { process: noneP.json ?? noneP.stderr, spawn: noneS.json ?? noneS.stderr });
  }
  {
    // The script itself is killed mid-run: its fourth describe hangs in the
    // server, and the kill lands while that call is in flight.
    register(M3, "killed", "ruleId", rules(6));
    const log = join(ROOT, "routes-killed.log");
    const out = outOf(M3, "killed");
    const child = spawn(process.execPath, [BATCH, "--manifest", M3, "--bin", FAKE, ...describeArgs(M3, "killed", DESCRIBE, ["--timeout-ms", "60000"])],
      { stdio: "ignore", env: { ...process.env, FAKE_CATALOG: CATALOG_PATH, [ROUTE_ENV]: "process", FAKE_ROUTE_LOG: log, FAKE_MCP_HANG: "4" } });
    const exited = new Promise((done) => child.once("exit", (code, signal) => done({ code, signal })));
    const logged = () => (existsSync(log) ? readFileSync(log, "utf8").split("\n").filter(Boolean) : []);
    const toolCalls = () => logged().filter((l) => l.startsWith("mcp-call\t")).length;
    for (let i = 0; i < 300 && toolCalls() < 4; i++) await sleep(100);
    const reached = toolCalls();
    child.kill("SIGKILL");
    const end = await exited;
    const pid = Number(/^mcp-start\t(\d+)$/m.exec(logged().join("\n"))?.[1]);
    let alive = null;
    for (let i = 0; i < 50 && alive !== false; i++) {
      try { process.kill(pid, 0); alive = true; await sleep(100); } catch { alive = false; }
    }
    const entries = Object.values(entriesOf(M3, "killed"));
    const documented = entries.filter((e) => e.status === "documented");
    const onDisk = existsSync(out) ? readdirSync(out).filter((f) => f.endsWith(".md")) : [];
    check("D-3 mid-run kill: the script died with its fourth describe in flight (three entries done, the kill a signal or a non-zero exit)", reached === 4 && (end.signal !== null || end.code !== 0), { reached, end });
    check("D-3 mid-run kill: the docs on disk are exactly the documented marks — three of each, every recorded doc_path a file — and the entry in flight is still pending",
      documented.length === 3 && onDisk.length === 3 && documented.every((e) => typeof e.doc_path === "string" && existsSync(e.doc_path)) && isDeepStrictEqual(statusCounts(M3, "killed"), { documented: 3, pending: 3 }),
      { statuses: statusCounts(M3, "killed"), onDisk });
    check("D-3 mid-run kill: no manifest lock is left behind", !existsSync(`${M3}.lock`), null);
    // A killed script runs no exit hook: what ends the server is its stdin
    // closing with the script. (How the fake notices differs by OS — an end
    // of input, or a broken pipe — so the check is the pid, not its last line.)
    check("D-3 mid-run kill: no orphan — the long-lived CLI process (its pid read from the fake's own start line) is gone once the script's death closed its stdin",
      Number.isInteger(pid) && pid > 0 && alive === false, { pid, alive, lines: logged() });
    const resumed = routed("process", M3, describeArgs(M3, "killed", DESCRIBE));
    check("D-3 mid-run kill: the next run resumes — the three untried entries document and the domain is whole",
      resumed.code === 0 && resumed.json?.documented === 3 && resumed.json?.failed === 0 && isDeepStrictEqual(statusCounts(M3, "killed"), { documented: 6 }), resumed.json ?? resumed.stderr);
  }

  // ── D-4 · calls in flight (owner rulings R16, R25; bus F-624 part 1) ───────
  // Several describes, or several drilldowns of one design, in flight on the
  // ONE process. What must not move: the docs, the manifest entries and the
  // summary (apart from cliRoute) equal a one-at-a-time run's; docs and marks
  // agree at every moment (written in batch order, one entry at a time); a stop
  // marks exactly what a one-at-a-time run marks. What may: how many calls a
  // stop leaves unanswered (they were asked ahead; nothing is marked for them).
  const OV_ENV = "GS_SUPERADMIN_DESCRIBE_OVERLAP";
  /** The most tool calls the fake's server held at once, read from its own log (needs FAKE_MCP_DELAY_MS). */
  const mostInFlight = (lines) => {
    let now = 0, most = 0;
    for (const l of lines) {
      if (l.startsWith("mcp-call\t")) most = Math.max(most, ++now);
      else if (l.startsWith("mcp-done\t")) now--;
    }
    return most;
  };
  // A design wide enough to overlap: three tasks of three fields each (one with a known suffix).
  const wideTask = (t) => ({ _taskShowFields: [{ _index: 1, _field: `Amount ${t} (SUM)`, _type: "NUMBER", _calc: "-" }, { _index: 2, _field: `Name ${t}`, _type: "STRING", _calc: "-" }, { _index: 3, _field: `Owner ${t}`, _type: "STRING", _calc: "-" }] });
  const wideFields = (t) => ({ [`Amount ${t}`]: detailRows({ "Display Name": `Amount ${t}`, "Field Name": `Amount_${t}__gc` }), [`Name ${t}`]: detailRows({ "Display Name": `Name ${t}`, "Field Name": `Name_${t}` }), [`Owner ${t}`]: detailRows({ "Display Name": `Owner ${t}`, "Field Name": `Owner_${t}` }) });
  const DD_WIDE = join(ROOT, "routes-dd-wide.json");
  writeFileSync(DD_WIDE, JSON.stringify({ templates: {
    "dsw-1": {
      name: "Acme Wide",
      tasks: ["t1", "t2", "t3"].map((t, i) => ({ taskId: t, taskName: `Task ${i + 1}`, taskType: "mdaExtract", _parents: "", _object: "company", _connType: "MDA", _fieldCount: 3, _filterCount: 0, _groupByCount: 0 })),
      details: { t1: wideTask("A"), t2: wideTask("B"), t3: wideTask("C") },
      fields: { t1: wideFields("A"), t2: wideFields("B"), t3: wideFields("C") },
    },
  } }));
  const DD_D = "gs-admin --json dd d describe --config-id {id}";
  const OV_MODES = [
    { label: "raw, twelve rules", domain: "rules-engine-rules", idField: "ruleId", rows: rules(12, "ovr"), command: DESCRIBE, fx: DD_FX },
    { label: "template", domain: "journey-email-templates", idField: "templateId", nameField: "title", rows: Array.from({ length: 6 }, (_, i) => ({ templateId: `tpl-${i + 1}`, title: `Template tpl-${i + 1}` })), command: TPL_DESCRIBE, fx: DD_FX },
    { label: "program", domain: "journey", idField: "programId", rows: [{ programId: "prog-1", name: "Onboarding Journey" }, { programId: "prog-2", name: "Renewal Journey" }], command: PROG_DESCRIBE, fx: DD_FX },
    { label: "designer, a design of three tasks and nine fields", domain: "data-designs", idField: "configId", rows: [{ configId: "dsw-1", name: "Acme Wide" }], command: DD_D, fx: DD_WIDE },
  ];
  for (const md of OV_MODES) {
    const shot = {};
    for (const n of ["1", "4", "8"]) {
      const ws = `routes-ov-${n}`;
      const m = workspace(ws);
      register(m, md.domain, md.idField, md.rows, md.nameField);
      // Each answer outlasts a manifest mark (about 0.1 s), so the window refills before the calls in it land.
      // With calls in flight the answers land OUT of order (FAKE_MCP_SKEW), as a real server's do: what is written
      // must not depend on it (first light, 2026-12-19: design composites differed in key order before the fix).
      const r = routed("process", m, describeArgs(m, md.domain, md.command), { FAKE_DD: md.fx, [OV_ENV]: n, FAKE_MCP_DELAY_MS: "300", FAKE_MCP_SKEW: n === "1" ? "0" : "1" });
      const { cliRoute, ...summary } = r.json ?? {};
      const out = outOf(m, md.domain);
      const docs = Object.fromEntries((existsSync(out) ? readdirSync(out).filter((f) => f.endsWith(".md")).sort() : []).map((f) => [f, readFileSync(join(out, f), "utf8")]));
      shot[n] = { r, cliRoute, most: mostInFlight(r.lines), summary: settle(JSON.stringify(summary), ws), docs: settle(JSON.stringify(docs), ws), entries: settle(JSON.stringify(entriesOf(m, md.domain)), ws), docCount: Object.keys(docs).length };
    }
    const [one, four, eight] = [shot["1"], shot["4"], shot["8"]];
    check(`D-4 overlap (${md.label}): the run documents the whole batch at 1, 4 and 8 in flight, on the process route, one server start each`,
      [one, four, eight].every((s) => s.r.code === 0 && s.r.json?.documented === md.rows.length && s.docCount === md.rows.length && s.cliRoute?.ran === "process" && s.cliRoute?.processStarts === 1),
      { one: one.r.json ?? one.r.stderr, four: four.r.json ?? four.r.stderr });
    check(`D-4 overlap (${md.label}): the docs, the manifest entries and the summary (cliRoute aside) are EQUAL to the one-at-a-time run's at 4 and at 8`,
      four.docs === one.docs && eight.docs === one.docs && four.entries === one.entries && eight.entries === one.entries && four.summary === one.summary && eight.summary === one.summary,
      { one: one.summary, four: four.summary, eight: eight.summary });
    const calls = one.r.count("mcp-call");
    const cap = (n) => Math.min(n, calls - 1); // the first tool call is the lone comparison
    // The upper bound is exact; the lower one is "the calls did overlap" (how many land together is the clock's).
    const overlapped = (most, n) => most <= cap(n) && (cap(n) === 1 ? most === 1 : most >= 2);
    check(`D-4 overlap (${md.label}): the server held at most the number asked for (1, then ${cap(4)} and ${cap(8)} of this batch's calls) and more than one when it could — and cliRoute names it`,
      one.most === 1 && overlapped(four.most, 4) && overlapped(eight.most, 8) && one.cliRoute?.overlap === 1 && four.cliRoute?.overlap === 4 && eight.cliRoute?.overlap === 8 &&
        four.r.count("mcp-call") === calls && eight.r.count("mcp-call") === calls,
      { most: [one.most, four.most, eight.most], calls });
  }
  {
    // A stop at 4 in flight marks exactly what a one-at-a-time run marks.
    const m = workspace("routes-ov-stops");
    register(m, "ov-five", "ruleId", rules(8));
    const five = routed("process", m, describeArgs(m, "ov-five", DESCRIBE), { ...spawnLog(), FAKE_FAIL_PATTERN: "SFFFFF", [OV_ENV]: "4" });
    check("D-4 consecutive failures at 4 in flight: the run stops after the sixth entry with the same marks a one-at-a-time run writes — the calls asked ahead are left unread and mark nothing",
      five.json?.aborted?.reason === "consecutive-failures" && five.json?.aborted?.after === 6 && five.json?.failed === 5 && five.json?.documented === 1 &&
        isDeepStrictEqual(statusCounts(m, "ov-five"), { documented: 1, failed: 5, pending: 2 }),
      { summary: five.json ?? five.stderr, lines: five.lines });
    register(m, "ov-auth", "ruleId", rules(6));
    const auth = routed("process", m, describeArgs(m, "ov-auth", DESCRIBE), { ...spawnLog(), FAKE_AUTH_AFTER: "1", FAKE_AUTH_LITERAL: "1", [OV_ENV]: "4" });
    check("D-4 auth at 4 in flight: the re-login sentence aborts the run as auth with nothing marked for the entry in flight or any after it",
      auth.json?.aborted?.reason === "auth" && auth.json?.aborted?.after === 2 && auth.json?.failed === 0 && isDeepStrictEqual(statusCounts(m, "ov-auth"), { documented: 1, pending: 5 }),
      { summary: auth.json ?? auth.stderr, lines: auth.lines });
    register(m, "ov-bad", "ruleId", rules(2));
    const bad = routed("process", m, describeArgs(m, "ov-bad", DESCRIBE), { [OV_ENV]: "9" });
    check("D-4 setting: a GS_SUPERADMIN_DESCRIBE_OVERLAP outside 1 to 8 is refused by name before anything is selected, called or marked",
      bad.code === 1 && /GS_SUPERADMIN_DESCRIBE_OVERLAP must be a whole number from 1 to 8/.test(bad.stderr) && bad.lines.length === 0 && isDeepStrictEqual(statusCounts(m, "ov-bad"), { pending: 2 }), bad);
    register(m, "ov-spawn", "ruleId", rules(4));
    const sp = routed("spawn", m, describeArgs(m, "ov-spawn", DESCRIBE), { [OV_ENV]: "8" });
    check("D-4 the spawn route asks for nothing ahead whatever the setting says: one CLI start at a time, cliRoute.overlap 1",
      sp.json?.documented === 4 && sp.count("spawn") === 4 && sp.json?.cliRoute?.overlap === 1, { summary: sp.json ?? sp.stderr, lines: sp.lines });
    // …and a stop there costs exactly the CLI starts a one-at-a-time run makes (nothing was started ahead of the stop).
    register(m, "ov-spawn-five", "ruleId", rules(8));
    const spFive = routed("spawn", m, describeArgs(m, "ov-spawn-five", DESCRIBE), { ...spawnLog(), FAKE_FAIL_PATTERN: "SFFFFF", [OV_ENV]: "8" });
    check("D-4 the spawn route at a setting of 8: five failures in a row stop the run after the sixth entry with exactly six CLI starts — none made ahead of the stop",
      spFive.json?.aborted?.reason === "consecutive-failures" && spFive.json?.aborted?.after === 6 && spFive.count("spawn") === 6 && isDeepStrictEqual(statusCounts(m, "ov-spawn-five"), { documented: 1, failed: 5, pending: 2 }),
      { summary: spFive.json ?? spFive.stderr, lines: spFive.lines });
  }
  {
    // A designer budget cut at 4 in flight: the budget is never overspent, the
    // doc on disk says INCOMPLETE, and resuming completes the SAME composite a
    // one-at-a-time run writes.
    const one = workspace("routes-ov-budget-1");
    register(one, "data-designs", "configId", [{ configId: "dsw-1", name: "Acme Wide" }]);
    routed("process", one, describeArgs(one, "data-designs", DD_D), { FAKE_DD: DD_WIDE, [OV_ENV]: "1" });
    const m = workspace("routes-ov-budget-4");
    register(m, "data-designs", "configId", [{ configId: "dsw-1", name: "Acme Wide" }]);
    const cut = routed("process", m, describeArgs(m, "data-designs", DD_D, ["--spawn-budget", "6"]), { FAKE_DD: DD_WIDE, [OV_ENV]: "4", FAKE_MCP_DELAY_MS: "40" });
    const docAt = (w) => readFileSync(join(outOf(w, "data-designs"), "dsw-1.md"), "utf8");
    const partial = docAt(m);
    let rounds = 0;
    let more = cut;
    while (more.json?.moreRemaining && rounds++ < 6) more = routed("process", m, describeArgs(m, "data-designs", DD_D, ["--spawn-budget", "6"]), { FAKE_DD: DD_WIDE, [OV_ENV]: "4", FAKE_MCP_DELAY_MS: "40" });
    const settleDoc = (t, ws) => settle(t, ws).replace(/captured \S+/g, "captured <when>").replace(/"capturedAt": "[^"]*"/g, '"capturedAt": "<when>"');
    check("D-4 designer budget at 4 in flight: the run never spends past its budget, and the doc on disk says INCOMPLETE",
      cut.json?.drilldowns?.spawnsUsed <= 6 && cut.json?.drilldowns?.budgetExhausted === true && /INCOMPLETE/.test(partial), { drilldowns: cut.json?.drilldowns });
    check("D-4 designer budget at 4 in flight: resuming completes the entry, and the composite is the one a one-at-a-time run writes in one go",
      isDeepStrictEqual(statusCounts(m, "data-designs"), { documented: 1 }) && settleDoc(docAt(m), "routes-ov-budget-4") === settleDoc(docAt(one), "routes-ov-budget-1"),
      { rounds, last: more.json ?? more.stderr });
  }
  {
    // Killed with several describes in flight: the docs on disk are exactly the
    // documented marks, and they are a PREFIX of the batch (written in order).
    // Ids that sort as they count: the batch is selected in key order.
    const killRows = Array.from({ length: 10 }, (_, i) => ({ ruleId: `ovk-${String(i + 1).padStart(2, "0")}`, name: `Rule ${i + 1}` }));
    register(M3, "ov-killed", "ruleId", killRows);
    const log = join(ROOT, "routes-ov-killed.log");
    const out = outOf(M3, "ov-killed");
    const child = spawn(process.execPath, [BATCH, "--manifest", M3, "--bin", FAKE, ...describeArgs(M3, "ov-killed", DESCRIBE, ["--timeout-ms", "60000"])],
      { stdio: "ignore", env: { ...process.env, FAKE_CATALOG: CATALOG_PATH, [ROUTE_ENV]: "process", FAKE_ROUTE_LOG: log, FAKE_MCP_HANG: "5", [OV_ENV]: "4" } });
    const exited = new Promise((done) => child.once("exit", (code, signal) => done({ code, signal })));
    const toolCalls = () => (existsSync(log) ? readFileSync(log, "utf8").split("\n").filter((l) => l.startsWith("mcp-call\t")).length : 0);
    for (let i = 0; i < 300 && toolCalls() < 8; i++) await sleep(100);
    await sleep(300);
    const reached = toolCalls();
    child.kill("SIGKILL");
    await exited;
    const order = killRows.map((x) => `ov-killed/${x.ruleId}`);
    const entries = entriesOf(M3, "ov-killed");
    const documented = order.filter((k) => entries[k]?.status === "documented");
    const onDisk = existsSync(out) ? readdirSync(out).filter((f) => f.endsWith(".md")) : [];
    // Tool call 1 is the first call's comparison, so tool call 5 (the one that hangs) is the fifth entry: four
    // entries are written before it, and the calls asked for after it (several, answered) write nothing.
    check("D-4 mid-run kill at 4 in flight: the docs on disk are exactly the documented marks, every one a file, and they are the FIRST entries of the batch in order — nothing written past the call that hung, though later calls were answered",
      reached >= 8 && documented.length === 4 && onDisk.length === 4 && isDeepStrictEqual(documented, order.slice(0, 4)) && documented.every((k) => existsSync(entries[k].doc_path)),
      { reached, documented, onDisk });
  }
}

rmSync(ROOT, { recursive: true, force: true });
console.log(failures ? `\n${failures} check(s) failed (suite route: ${SUITE_ROUTE})` : `\nAll describe-batch checks passed (suite route: ${SUITE_ROUTE})`);
process.exit(failures ? 1 : 0);
