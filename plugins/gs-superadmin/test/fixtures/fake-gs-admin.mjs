#!/usr/bin/env node
// ─────────────────────────────────────────────────────────────────────────────
// fake-gs-admin.mjs — the suites' stand-in `gs-admin`, speaking BOTH ways
//
// One fixture answers a spawned command (`node fake-gs-admin.mjs --json re r
// describe --id r-1`) and, started with `--mcp`, tool calls over stdio
// (newline-delimited JSON-RPC, as the CLI's own server speaks at 1.0.14). Both
// ways go through ONE function, answer(tokens): a tool call is turned back
// into the argv the same catalog action takes on the command line, answered
// there, and wrapped the way the CLI wraps a tool result. There is no second
// payload table to drift (the suite's mutation proof changes the wrapper and a
// differential check goes red).
//
// Moved here from test/describe-batch.mjs, which used to write it into the
// temp dir as a list of source lines; the spawn behaviour is unchanged.
//
// Spawn-side run controls (all env-driven, off by default):
//   FAKE_SPAWN_LOG   one argv line per CALL on either route — the suites count
//                    calls from it, never from a summary. A one-byte-per-call
//                    sibling `<log>.n` is the call counter (O(1): its size IS
//                    the count), shared by both routes and across processes.
//                    ONE call is not counted: the transport's first-call
//                    comparison, which repeats through the server the command
//                    a spawn has just answered. It is the caller's SAME call
//                    asked a second way, so it takes that call's number (and
//                    so its FAKE_FAIL_PATTERN / FAKE_AUTH_AFTER outcome) and
//                    adds no line here or in FAKE_DD_LOG; the route log below
//                    still shows it as an `mcp-call`. Recognised as: a
//                    server's FIRST tool call whose flags equal the last
//                    logged call's. That keeps every call-numbered check the
//                    same on both routes.
//   FAKE_FAIL_PATTERN  an F/S string indexed by call number modulo its length;
//                    F fails that call with a transport-shaped error (exit 1,
//                    no re-login sentence).
//   FAKE_AUTH_AFTER=N  every call past the Nth dies the way the CLI's shared
//                    handler prints a thrown auth error (`Error: <message>` on
//                    stderr, exit 1 — dist/commands/base.js BaseCommand.catch
//                    at 1.0.9); FAKE_AUTH_LITERAL picks which sentence
//                    (default 3, the half-life literal of F-458).
//   FAKE_WARN_AUTH=1   the phrase on stderr under a NORMAL exit 0 (only a
//                    failed call is classified, ruled 2026-09-14).
//   FAKE_DD, FAKE_DD_LOG, FAKE_DD_REFUSAL   the designer branch's fixture
//                    file, its per-call argv log, and the `--field` not-found
//                    wording (F-593). The branch answers `dd t describe
//                    --template-id` and, from the same fixture file, `dd d
//                    describe --config-id` (a Data Design: `configId` where a
//                    template has `templateId`); a design's dependency check
//                    (`dd d dependencies`, either spelling of its path) is
//                    answered with the corpus's DESIGN_DEPS.withDependents.
//   FAKE_RULE_VERSION, FAKE_KEY_ORDER=rev   the rules branch's content change
//                    and key-order permutation.
//   FAKE_RULE_RUNS=<n>, FAKE_RULE_RESULT, FAKE_RULE_ACTIVE=0   the rules branch
//                    in the real rule shape (data.ruleDetails) after n runs:
//                    its two run dates move with n and nothing else does; the
//                    last run's result; an edited rule (bus F-614).
//                    FAKE_RULE_TYPE sets ruleType (a Power List's, F-623).
//   FAKE_RULE_SCHEDULE=basic|two|none|chain|junk|fail   how `re r schedules
//                    --id` answers (bus F-623; default basic): the captured
//                    shapes of describe-envelopes.mjs ruleSchedules, an answer
//                    outside that shape (junk), or a failed call (fail).
//                    FAKE_RULE_SCHEDULE_CRON changes the basic schedule's cron
//                    (a schedule edit). FAKE_SCHEDULE_LOG: one line per
//                    schedules call (its argv), so a suite can count them.
//
// `--mcp` mode (the process route):
//   FAKE_CATALOG     REQUIRED: the catalog JSON whose `mcpTool`, `shortPath`
//                    and flag `name`/`flag`/`type` turn a tool call back into
//                    argv: `--json <shortPath words> <flag> <value> …`, flags
//                    in the order the arguments arrived. A suite whose spawn
//                    template is spelled the same way gets byte-equal
//                    `argsSeen` on both routes.
//   FAKE_ROUTE_LOG   one line per event on either route: `spawn\t<argv json>`,
//                    `mcp-start\t<pid>`, `mcp-call\t<tool>\t<arguments json>`, and
//                    `mcp-end` when the server leaves because its stdin closed. The
//                    transport's tests count starts and calls per route here.
//                    The number of mcp-call lines is the tool-call ordinal the
//                    two lists below index — so it survives a restart.
//   FAKE_MCP_START=exit     die at startup the way bin/gs-admin.js does with
//                    no base URL (its sentence, read at 1.0.14).
//   FAKE_MCP_START=refuse   answer `initialize` with a JSON-RPC error.
//   FAKE_MCP_START=silent   never answer `initialize`.
//   FAKE_MCP_HANG=2,5       swallow those tool calls forever (needs the route log).
//   FAKE_MCP_EXIT_ON=3      exit without answering on those calls (same).
//   FAKE_MCP_WARN_ON=2      on those calls, write the re-login sentence to
//                    stderr AND answer the call (bus F-615: text a living
//                    server wrote beside an answer is about no later call).
//                    Not a captured CLI behaviour: the server was never seen
//                    printing that sentence while it answered. Named together
//                    with FAKE_MCP_EXIT_ON for one call, the sentence is
//                    written and the server exits without answering.
//   FAKE_MCP_DELAY_MS=150   answer every tool call that long after it arrived
//                    (the server stays free to take the next), logging
//                    `mcp-done\t<n>` when it does: calls in flight overlap,
//                    and the route log shows how many at once.
//   FAKE_CRASH_ID=r-2       a call naming that value (a spawn's argv word, a
//                    tool call's argument value) crashes the CLI, on either
//                    route: an asset whose describe kills every server it
//                    reaches. Not a captured CLI behaviour (review, 2026-12-19).
//   FAKE_MCP_SKEW=1         with FAKE_MCP_DELAY_MS, a later call can land
//                    before an earlier one (the delay shrinks with n % 4).
//   FAKE_MCP_FORMAT=compact the result text unindented. The CLI pretty-prints
//                    (JSON.stringify(data, null, 2), mcp-generator.js at
//                    1.0.14), which is this fake's default: a FORMAT-only
//                    difference the two routes must still compare equal over.
//   FAKE_MCP_DRIFT=1        one more key in the payload on THIS route only: a
//                    CONTENT difference the first-call comparison must catch.
//   FAKE_VERSION_LOG one line per CLI START (a spawn or a server): `ran` when
//                    the start makes the CLI's version check, `skipped` when
//                    GS_SKIP_VERSION_CHECK=1 skips it (commands/base.js and
//                    commands/index.js read that at 1.0.14).
//   FAKE_VERSION_BLOCK=1    a start that makes the check finds the CLI outdated:
//                    a spawn prints the CLI's sentence (core/version-check.js at
//                    1.0.14, fictional versions) and exits 1 (block: true); a
//                    server only warns with it and serves (block: false).
//
// Tool errors are the spawn side's own failure, re-wrapped as the CLI wraps a
// thrown error (`{ "error": true, "message": … }`, isError: true): the message
// is the stderr text with BaseCommand.catch's `Error: ` prefix removed, so the
// sentences are the captured ones above, never written for this route.
// NOT captured from the CLI (worded here, and no classifier may be pinned on
// them): the unknown-tool answer and FAKE_MCP_START=refuse's error text.
//
// Zero dependencies — Node built-ins only.
// ─────────────────────────────────────────────────────────────────────────────
import { appendFileSync, readFileSync, statSync, existsSync } from "node:fs";
import { randomUUID } from "node:crypto";
import { rulesEnvelope, ruleDescribe, ruleSchedules } from "./describe-envelopes.mjs";
import { DESIGN_DEPS } from "./reader-payloads.mjs";
import { serveStdio, toolCallToArgv } from "./fake-stdio-server.mjs";

const E = process.env;
const AUTH_LITERALS = [
  "No stored token found. Run `gs-admin login` to authenticate.",
  "Access token has expired and no refresh token is available. Run `gs-admin login` to re-authenticate.",
  "Token expired and silent refresh failed (GET https://acme.gainsightcloud.com/v1/oauth/apps returned 401). Run `gs-admin login` to re-authenticate.",
  "Token refresh failed (400). Run `gs-admin login` to re-authenticate.",
];
// bin/gs-admin.js, MCP mode with no base URL (read at 1.0.14).
const MCP_NO_BASE_URL = "Error: GS_BASE_URL is required for MCP mode.";

/** A harness fault, never a CLI behaviour: loud, with its own exit code. */
const harnessFault = (msg, code) => { process.stderr.write(`fake: ${msg}\n`); process.exit(code); };

if ((E.FAKE_FAIL_PATTERN || E.FAKE_AUTH_AFTER !== undefined) && !E.FAKE_SPAWN_LOG) {
  harnessFault("FAKE_FAIL_PATTERN / FAKE_AUTH_AFTER need FAKE_SPAWN_LOG (the spawn counter) — refusing", 97);
}
if ((E.FAKE_MCP_HANG || E.FAKE_MCP_EXIT_ON) && !E.FAKE_ROUTE_LOG) {
  harnessFault("FAKE_MCP_HANG / FAKE_MCP_EXIT_ON need FAKE_ROUTE_LOG (the tool-call counter) — refusing", 97);
}

// ── The ONE source of payloads ───────────────────────────────────────────────
/**
 * Answer one command. `a` is the argv after the script path — what a spawn
 * passes, and what a tool call is turned back into.
 * @param {string[]} a
 * @param {boolean} [repeat]  the first-call comparison (header, FAKE_SPAWN_LOG):
 *   answered under the number of the call it repeats, and logged nowhere here
 * @returns {{code: number, out: string, err: string, said?: string}}
 *   said: a failure's own text (it may span lines), without what a warning
 *   printed before it — what the tool-error wrapper carries
 */
function answer(a, repeat = false) {
  const at = (f) => { const i = a.indexOf(f); return i > -1 ? a[i + 1] : undefined; };
  const id = at("--id") ?? at("--name");
  let err = "";
  const fail = (line) => ({ code: 1, out: "", err: err + line + "\n", said: line });
  const ok = (s) => ({ code: 0, out: s, err });
  let callN = 0;
  if (E.FAKE_SPAWN_LOG) {
    if (!repeat) {
      appendFileSync(E.FAKE_SPAWN_LOG, a.join(" ") + "\n");
      appendFileSync(E.FAKE_SPAWN_LOG + ".n", ".");
    }
    callN = existsSync(E.FAKE_SPAWN_LOG + ".n") ? statSync(E.FAKE_SPAWN_LOG + ".n").size : 0;
  }
  if (E.FAKE_AUTH_AFTER !== undefined && callN > Number(E.FAKE_AUTH_AFTER)) {
    return fail("Error: " + AUTH_LITERALS[Number(E.FAKE_AUTH_LITERAL ?? "3") - 1]);
  }
  if (E.FAKE_FAIL_PATTERN) {
    const p = E.FAKE_FAIL_PATTERN;
    if (p[(callN - 1) % p.length] === "F") return fail("boom: simulated transport failure on spawn " + callN);
  }
  if (E.FAKE_WARN_AUTH === "1") err += "Error: " + AUTH_LITERALS[2] + "\n";
  if (id === "r-fail") return fail("boom: simulated describe failure");
  // A server error, as the CLI prints one (captured on a sandbox at 1.0.14,
  // 2026-12-10: a rule id that does not exist answers HTTP 500): two lines,
  // the second naming the request. On the process route the tool error's
  // message is the same two lines without the `Error: ` lead.
  if (id === "r-500") return fail("Error: HTTP 500\n  Request ID: " + randomUUID());

  // W9 designer branch — the three levels of `dd t describe` at pin 1.0.8,
  // fixtures under $FAKE_DD (a JSON file: { templates: { <id>: { tasks:[summary
  // rows], details: { <taskId>: tables }, fields: { <taskId>: { <label>: rows } } } } }).
  // A design's dependency check (CP-7 e), recognised by its COMMAND WORDS —
  // the words before the first flag — never by a stray value (a `--field
  // dependencies` drilldown is a describe). The payload is the corpus's.
  if (pathWords(a).at(-1) === "dependencies" && (a.includes("dd") || a.includes("data-designer"))) {
    if (E.FAKE_DD_LOG && !repeat) appendFileSync(E.FAKE_DD_LOG, JSON.stringify(a) + "\n");
    return ok(JSON.stringify(DESIGN_DEPS.withDependents));
  }
  if (a.includes("dd") && a.includes("describe")) {
    if (E.FAKE_DD_LOG && !repeat) appendFileSync(E.FAKE_DD_LOG, JSON.stringify(a) + "\n");
    const fx = JSON.parse(readFileSync(/** @type {string} */ (E.FAKE_DD), "utf8"));
    const design = at("--config-id") !== undefined;
    const tid = at("--template-id") ?? at("--config-id"); const task = at("--task-id"); const field = at("--field");
    const t = fx.templates[tid];
    if (!t) return fail(design ? "No design found" : "No template found");
    if (t.scalar !== undefined && !task) return ok(JSON.stringify(t.scalar));
    const empty = () => Object.fromEntries(["_taskDetailRows", "_taskShowFields", "_taskFieldDetail", "_taskFieldFormula", "_taskFieldCase", "_taskJoinConditions", "_taskUnionMerged", "_taskUnionOther", "_taskS3Export", "_taskS3FieldOrder", "_taskCriteriaExpressionRows", "_taskCriteriaConditions", "_taskPivotColumns", "_taskPivotConditions"].map((k) => [k, []]));
    const header = { [design ? "configId" : "templateId"]: tid, name: t.name, description: "", folderId: "", modifiedByName: "", modifiedDateStr: new Date().toISOString(), _taskCount: t.taskCount ?? t.tasks.length };
    if (!task) return ok(JSON.stringify({ result: true, data: { ...header, _tasks: t.tasks, ...empty() } }));
    if (task === "t-fail" || (t.failTasks || []).includes(task)) return fail("boom: simulated drilldown failure");
    if (!field) return ok(JSON.stringify({ result: true, data: { ...header, _tasks: [], ...empty(), ...(t.details[task] || {}) } }));
    // The `--field` not-found sentence is the suite's choice (F-593: the CLI
    // reworded it at 1.0.14): $FAKE_DD_REFUSAL is a template with {task} and
    // {field}; unset, 1.0.12's.
    const rows = (t.fields[task] || {})[field];
    if (!rows) return fail((E.FAKE_DD_REFUSAL ?? 'No field found on task "{task}" matching: "{field}"').replace("{task}", () => task).replace("{field}", () => field));
    return ok(JSON.stringify({ result: true, data: { ...header, _tasks: [], ...empty(), _taskFieldDetail: rows, _hideHeaderFields: true } }));
  }
  // A rule's schedules (F-623), recognised by its COMMAND WORDS: `re r
  // schedules` (the spawn spelling) or the catalog's short path a tool call
  // comes back as. The payload is the captured shape (header: FAKE_RULE_SCHEDULE).
  if (pathWords(a).at(-1) === "schedules" && (a.includes("re") || a.includes("rules-engine"))) {
    if (E.FAKE_SCHEDULE_LOG && !repeat) appendFileSync(E.FAKE_SCHEDULE_LOG, JSON.stringify(a) + "\n");
    const shape = E.FAKE_RULE_SCHEDULE ?? "basic";
    if (shape === "fail") return fail("boom: simulated schedules failure");
    if (shape === "junk") return ok(JSON.stringify({ result: true, data: { schedules: "unexpected" } }));
    if (!["basic", "two", "none", "chain"].includes(shape)) harnessFault("FAKE_RULE_SCHEDULE must be basic, two, none, chain, junk or fail — refusing", 97);
    return ok(JSON.stringify(ruleSchedules(/** @type {"basic"|"two"|"none"|"chain"} */ (shape), { ruleId: id, ...(E.FAKE_RULE_SCHEDULE_CRON ? { cron: E.FAKE_RULE_SCHEDULE_CRON } : {}) }), null, 2));
  }
  if (a.includes("jo") && a.includes("describe")) {
    if (id === "prog-bad") return ok(JSON.stringify({ data: { foo: 1 } }));
    return ok(JSON.stringify({ data: { programId: id, name: `Program ${id}`, status: "ACTIVE",
      stepJson: JSON.stringify({ nodes: [
        { type: "EMAIL", name: "Send welcome", templateId: "tpl-1", x: 120, y: 340, style: { color: "#fff" } },
        { type: "WAIT", name: "Wait 3 days", timerValue: 3, intervalUnit: "DAY", position: { x: 1, y: 2 } },
      ], powerListConfig: { sourceType: "CSV", width: 99 } }),
      canvas: { zoom: 1.2 }, width: 800 } }));
  }
  // The email template describe, under either spelling of its path: the suites
  // write `jo email template`, and a tool call comes back as the catalog's
  // short path, `jo e template`.
  if (a.includes("email") || (a.includes("jo") && pathWords(a).at(-1) === "template")) {
    if (id === "tpl-bad") return ok(JSON.stringify({ data: { ruleId: id } }));
    return ok(JSON.stringify({ result: true, data: { emailTemplate: {
      templateId: id, title: `Template ${id}`, subject: "Hi &amp; welcome",
      plainTextContent: `Plain body for ${id} kept verbatim and long enough.`,
      htmlContent: "&lt;p&gt;HTML ONLY MARKER&lt;/p&gt;",
      folderId: 7, active: true, transactional: false, variantCount: 0,
      builderVersion: 2, system: false, published: true,
      createdDateStr: "2023-04-14 03:04:53 UTC", createdByName: "Jordan",
      modifiedDateStr: "2023-06-12 18:26:31 UTC", modifiedByName: "Leah",
    }, variants: [] } }));
  }
  // Default (rules) branch: modifiedDate moves every call (volatile — the
  // fingerprint must ignore it); FAKE_RULE_VERSION simulates a real content
  // change; FAKE_KEY_ORDER=rev permutes key order without changing content.
  // The payload rides the rules-engine ENVELOPE the CLI really returns (key set
  // captured at the pin — describe-envelopes.mjs) with a fresh requestId on
  // every call, as the real CLI does (F-611).
  // FAKE_RULE_RUNS (bus F-614): answer in the shape `re r describe` really
  // returns — the rule under data.ruleDetails with its run state
  // (describe-envelopes.mjs ruleDescribe, keys captured at the pin). The value
  // is how many times the rule has run: only its two run dates move with it.
  // FAKE_RULE_RESULT sets lastRunResult; FAKE_RULE_ACTIVE=0 is a real edit.
  if (E.FAKE_RULE_RUNS !== undefined) {
    // A typo here would read as "the rule did not run" (or as NaN dates), so
    // it is a harness fault, as the other switches' misuse is.
    if (!/^\d+$/.test(E.FAKE_RULE_RUNS)) harnessFault("FAKE_RULE_RUNS must be a whole number of runs — refusing", 97);
    return ok(JSON.stringify({
      ...ruleDescribe(0, { id, ran: Number(E.FAKE_RULE_RUNS), lastRunResult: E.FAKE_RULE_RESULT ?? "SUCCESS", active: E.FAKE_RULE_ACTIVE !== "0", ...(E.FAKE_RULE_TYPE ? { ruleType: E.FAKE_RULE_TYPE } : {}) }),
      requestId: randomUUID(),
    }));
  }
  const d = { ruleId: id, name: `Rule ${id}`, active: true, version: E.FAKE_RULE_VERSION ?? "1",
    modifiedDate: new Date().toISOString(), argsSeen: a.join(" ") };
  const keys = Object.keys(d);
  if (E.FAKE_KEY_ORDER === "rev") keys.reverse();
  const out = {};
  for (const k of keys) out[k] = d[k];
  return ok(JSON.stringify({ ...rulesEnvelope(null, 0), requestId: randomUUID(), data: out }));
}

/** The command's path words: what stands before its first flag (a leading `--json` aside). @param {string[]} a */
function pathWords(a) {
  const start = a[0] === "--json" ? 1 : 0;
  const firstFlag = a.findIndex((t, k) => k >= start && t.startsWith("-"));
  return a.slice(start, firstFlag < 0 ? a.length : firstFlag);
}
/** A call's flags and values as one string: what stays equal when the path is spelled another way. @param {string[]} a */
function flagTail(a) {
  const start = a[0] === "--json" ? 1 : 0;
  const firstFlag = a.findIndex((t, k) => k >= start && t.startsWith("-"));
  return firstFlag < 0 ? "" : a.slice(firstFlag).join(" ");
}
/** The last call a counting log recorded, as its line; null when no such log is in use. */
function lastLoggedCall() {
  const lastLine = (p) => (existsSync(p) ? readFileSync(p, "utf8").split("\n").filter(Boolean).pop() ?? null : null);
  if (E.FAKE_SPAWN_LOG) return lastLine(E.FAKE_SPAWN_LOG);
  if (E.FAKE_DD_LOG) { const l = lastLine(E.FAKE_DD_LOG); try { return l === null ? null : JSON.parse(l).join(" "); } catch { return null; } }
  if (E.FAKE_SCHEDULE_LOG) { const l = lastLine(E.FAKE_SCHEDULE_LOG); try { return l === null ? null : JSON.parse(l).join(" "); } catch { return null; } }
  return null;
}

const routeLog = (line) => { if (E.FAKE_ROUTE_LOG) appendFileSync(E.FAKE_ROUTE_LOG, line + "\n"); };
// The CLI's start-up version check (header: FAKE_VERSION_LOG, FAKE_VERSION_BLOCK).
const versionChecked = E.GS_SKIP_VERSION_CHECK !== "1";
if (E.FAKE_VERSION_LOG) appendFileSync(E.FAKE_VERSION_LOG, (versionChecked ? "ran" : "skipped") + "\n");
const OUTDATED = "Your gs-admin-cli (v" + "9.9.8) is older than the deployed NA server (v" + "9.9.9). Run 'npm update -g gs-admin-cli' to upgrade.";

if (!process.argv.includes("--mcp")) {
  // ── Spawn route: one command, one process ──────────────────────────────────
  const a = process.argv.slice(2);
  routeLog("spawn\t" + JSON.stringify(a));
  if (versionChecked && E.FAKE_VERSION_BLOCK === "1") { process.stderr.write(`Error: ${OUTDATED}\n`, () => process.exit(1)); }
  else if (E.FAKE_CRASH_ID && a.includes(E.FAKE_CRASH_ID)) { process.stderr.write("boom: simulated CLI crash\n", () => process.exit(3)); }
  else {
    const r = answer(a);
    // Write, then exit in the write callback (F-356 — a pipe write past the
    // first chunk is lost on a synchronous process.exit; macOS shows it).
    const done = () => { if (r.code === 0) process.stdout.write(r.out + "\n", () => process.exit(0)); else process.exit(r.code); };
    if (r.err) process.stderr.write(r.err, done); else done();
  }
} else {
  // ── Process route: newline-delimited JSON-RPC over stdio ───────────────────
  routeLog("mcp-start\t" + process.pid);
  if (versionChecked && E.FAKE_VERSION_BLOCK === "1") process.stderr.write(`\n✗  ${OUTDATED}\n\n`);
  if (E.FAKE_MCP_START === "exit") { process.stderr.write(MCP_NO_BASE_URL + "\n", () => process.exit(1)); }
  else {
    if (!E.FAKE_CATALOG) harnessFault("--mcp needs FAKE_CATALOG (the catalog that maps a tool call back to argv) — refusing", 97);
    const catalog = JSON.parse(readFileSync(/** @type {string} */ (E.FAKE_CATALOG), "utf8"));
    const listOf = (v) => new Set(String(v ?? "").split(",").filter(Boolean).map(Number));
    const hangOn = listOf(E.FAKE_MCP_HANG);
    const exitOn = listOf(E.FAKE_MCP_EXIT_ON);
    const callsSoFar = () => (E.FAKE_ROUTE_LOG && existsSync(E.FAKE_ROUTE_LOG)
      ? readFileSync(E.FAKE_ROUTE_LOG, "utf8").split("\n").filter((l) => l.startsWith("mcp-call\t")).length : 0);
    const warnOn = listOf(E.FAKE_MCP_WARN_ON);
    const delayMs = Number(E.FAKE_MCP_DELAY_MS ?? 0);
    let toolCallsHere = 0; // this server's own tool calls (the route log counts across restarts)
    // The read loop and the tool-call-to-argv mapping are the shared stdio
    // half (fake-stdio-server.mjs); what THIS fake does with a call is below.
    serveStdio({
      start: E.FAKE_MCP_START,
      onEnd: () => routeLog("mcp-end"),
      onToolCall(m, send) {
        /** Answer tool call n: at once, or after FAKE_MCP_DELAY_MS (then `mcp-done` marks when, so a suite can count the calls in flight). */
        const answerLater = (n, obj) => {
          if (!(delayMs > 0)) { send(obj); return; }
          // FAKE_MCP_SKEW=1: the delay shrinks with the call's number (n % 4), so calls in flight land OUT of the
          // order they were asked in, as a real server's do (measured: a Data Design's drilldowns at 4 in flight).
          const ms = E.FAKE_MCP_SKEW === "1" ? Math.round(delayMs / (1 + (n % 4))) : delayMs;
          setTimeout(() => { routeLog("mcp-done\t" + n); send(obj); }, ms);
        };
        const n = callsSoFar() + 1;
        routeLog("mcp-call\t" + m.params?.name + "\t" + JSON.stringify(m.params?.arguments ?? {}));
        // FAKE_MCP_NOISE=1 (bus F-634 item 2; not a captured CLI behaviour — CLI 1.0.14 sends no request of its own):
        // a server REQUEST that carries the pending call's own id, before the answer. Only a response may settle a call.
        if (E.FAKE_MCP_NOISE === "1") send({ jsonrpc: "2.0", id: m.id, method: "ping", params: {} });
        // Both on one call: the sentence, then the exit, with no answer (a server that dies of its token).
        if (warnOn.has(n)) process.stderr.write("Error: " + AUTH_LITERALS[0] + "\n");
        if (exitOn.has(n)) { process.stderr.write("boom: simulated CLI crash\n", () => process.exit(3)); return "stop"; }
        if (E.FAKE_CRASH_ID && Object.values(m.params?.arguments ?? {}).includes(E.FAKE_CRASH_ID)) { process.stderr.write("boom: simulated CLI crash\n", () => process.exit(3)); return "stop"; }
        if (hangOn.has(n)) return;
        const argv = toolCallToArgv(catalog, m.params?.name, m.params?.arguments, harnessFault);
        if (!argv) { send({ jsonrpc: "2.0", id: m.id, error: { code: -32602, message: `fake: tool ${m.params?.name} not found` } }); return; }
        // The first-call comparison (header, FAKE_SPAWN_LOG): this server's
        // first tool call, carrying the flags of the call a spawn just logged.
        const last = ++toolCallsHere === 1 ? lastLoggedCall() : null;
        const tail = flagTail(argv);
        const repeat = last !== null && tail !== "" && (last === tail || last.endsWith(" " + tail));
        const r = answer(argv, repeat);
        if (r.code !== 0) {
          const message = (r.said ?? r.err.trim()).replace(/^Error: /, "");
          answerLater(n, { jsonrpc: "2.0", id: m.id, result: { isError: true, content: [{ type: "text", text: JSON.stringify({ error: true, message }, null, 2) }] } });
          return;
        }
        let data = JSON.parse(r.out);
        if (E.FAKE_MCP_DRIFT === "1" && data && typeof data === "object" && !Array.isArray(data)) data = { ...data, routeDrift: true };
        const text = E.FAKE_MCP_FORMAT === "compact" ? JSON.stringify(data) : JSON.stringify(data, null, 2);
        answerLater(n, { jsonrpc: "2.0", id: m.id, result: { content: [{ type: "text", text }] } });
      },
    });
  }
}
