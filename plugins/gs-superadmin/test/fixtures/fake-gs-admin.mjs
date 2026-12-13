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
//   FAKE_MCP_FORMAT=compact the result text unindented. The CLI pretty-prints
//                    (JSON.stringify(data, null, 2), mcp-generator.js at
//                    1.0.14), which is this fake's default: a FORMAT-only
//                    difference the two routes must still compare equal over.
//   FAKE_MCP_DRIFT=1        one more key in the payload on THIS route only: a
//                    CONTENT difference the first-call comparison must catch.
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
import { rulesEnvelope, ruleDescribe } from "./describe-envelopes.mjs";
import { DESIGN_DEPS } from "./reader-payloads.mjs";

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
      ...ruleDescribe(0, { id, ran: Number(E.FAKE_RULE_RUNS), lastRunResult: E.FAKE_RULE_RESULT ?? "SUCCESS", active: E.FAKE_RULE_ACTIVE !== "0" }),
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
  return null;
}

const routeLog = (line) => { if (E.FAKE_ROUTE_LOG) appendFileSync(E.FAKE_ROUTE_LOG, line + "\n"); };

if (!process.argv.includes("--mcp")) {
  // ── Spawn route: one command, one process ──────────────────────────────────
  const a = process.argv.slice(2);
  routeLog("spawn\t" + JSON.stringify(a));
  const r = answer(a);
  // Write, then exit in the write callback (F-356 — a pipe write past the
  // first chunk is lost on a synchronous process.exit; macOS shows it).
  const done = () => { if (r.code === 0) process.stdout.write(r.out + "\n", () => process.exit(0)); else process.exit(r.code); };
  if (r.err) process.stderr.write(r.err, done); else done();
} else {
  // ── Process route: newline-delimited JSON-RPC over stdio ───────────────────
  routeLog("mcp-start\t" + process.pid);
  if (E.FAKE_MCP_START === "exit") { process.stderr.write(MCP_NO_BASE_URL + "\n", () => process.exit(1)); }
  else {
    if (!E.FAKE_CATALOG) harnessFault("--mcp needs FAKE_CATALOG (the catalog that maps a tool call back to argv) — refusing", 97);
    const catalog = JSON.parse(readFileSync(/** @type {string} */ (E.FAKE_CATALOG), "utf8"));
    const listOf = (v) => new Set(String(v ?? "").split(",").filter(Boolean).map(Number));
    const hangOn = listOf(E.FAKE_MCP_HANG);
    const exitOn = listOf(E.FAKE_MCP_EXIT_ON);
    const callsSoFar = () => (E.FAKE_ROUTE_LOG && existsSync(E.FAKE_ROUTE_LOG)
      ? readFileSync(E.FAKE_ROUTE_LOG, "utf8").split("\n").filter((l) => l.startsWith("mcp-call\t")).length : 0);
    const send = (obj) => process.stdout.write(JSON.stringify(obj) + "\n");

    /** A tool call back to the argv of the same catalog action. */
    const toArgv = (name, args) => {
      const cmd = (catalog.commands ?? []).find((c) => c.mcpTool === name);
      if (!cmd) return null;
      const argv = ["--json", ...String(cmd.shortPath ?? cmd.path).split(" ")];
      for (const [k, v] of Object.entries(args ?? {})) {
        const f = (cmd.flags ?? []).find((x) => x.name === k);
        if (!f) harnessFault(`tool ${name} was sent argument "${k}", which the catalog does not declare for it`, 96);
        // The CLI's server validates each argument against the action's schema
        // (options.js inputSchemaToZod): a string for an integer is refused
        // there. Here a wrong type is a harness fault, so a transport that
        // stops typing its arguments cannot pass.
        const want = f.type === "integer" ? "number" : f.type === "boolean" ? "boolean" : "string";
        if (typeof v !== want) harnessFault(`tool ${name} argument "${k}" arrived as ${typeof v}; the catalog types it ${f.type}`, 96);
        // A default-true boolean spelled `--no-<name>` is on the command line
        // when its argument is FALSE (the CLI's flag layer, oclif allowNo: read
        // in oclif-flags.js at 1.0.14); every other boolean when it is true.
        const negated = f.type === "boolean" && f.default === true && /^--no-/.test(String(f.flag));
        if (f.type === "boolean") { if (negated ? v === false : v) argv.push(f.flag); } else argv.push(f.flag, String(v));
      }
      return argv;
    };

    let toolCallsHere = 0; // this server's own tool calls (the route log counts across restarts)
    let buf = "";
    process.stdin.setEncoding("utf8");
    process.stdin.on("data", (chunk) => {
      buf += chunk;
      let nl;
      while ((nl = buf.indexOf("\n")) >= 0) {
        const line = buf.slice(0, nl); buf = buf.slice(nl + 1);
        let m; try { m = JSON.parse(line); } catch { continue; }
        if (m.method === "initialize") {
          if (E.FAKE_MCP_START === "silent") continue;
          if (E.FAKE_MCP_START === "refuse") { send({ jsonrpc: "2.0", id: m.id, error: { code: -32602, message: "fake: unsupported protocol version" } }); continue; }
          send({ jsonrpc: "2.0", id: m.id, result: { protocolVersion: m.params?.protocolVersion, capabilities: { tools: {} }, serverInfo: { name: "gs-admin", version: "1.0.0" } } });
          continue;
        }
        if (m.method !== "tools/call") continue; // notifications/initialized and anything else: no answer owed
        const n = callsSoFar() + 1;
        routeLog("mcp-call\t" + m.params?.name + "\t" + JSON.stringify(m.params?.arguments ?? {}));
        if (exitOn.has(n)) { process.stderr.write("boom: simulated CLI crash\n", () => process.exit(3)); return; }
        if (hangOn.has(n)) continue;
        const argv = toArgv(m.params?.name, m.params?.arguments);
        if (!argv) { send({ jsonrpc: "2.0", id: m.id, error: { code: -32602, message: `fake: tool ${m.params?.name} not found` } }); continue; }
        // The first-call comparison (header, FAKE_SPAWN_LOG): this server's
        // first tool call, carrying the flags of the call a spawn just logged.
        const last = ++toolCallsHere === 1 ? lastLoggedCall() : null;
        const tail = flagTail(argv);
        const repeat = last !== null && tail !== "" && (last === tail || last.endsWith(" " + tail));
        const r = answer(argv, repeat);
        if (r.code !== 0) {
          const message = (r.said ?? r.err.trim()).replace(/^Error: /, "");
          send({ jsonrpc: "2.0", id: m.id, result: { isError: true, content: [{ type: "text", text: JSON.stringify({ error: true, message }, null, 2) }] } });
          continue;
        }
        let data = JSON.parse(r.out);
        if (E.FAKE_MCP_DRIFT === "1" && data && typeof data === "object" && !Array.isArray(data)) data = { ...data, routeDrift: true };
        const text = E.FAKE_MCP_FORMAT === "compact" ? JSON.stringify(data) : JSON.stringify(data, null, 2);
        send({ jsonrpc: "2.0", id: m.id, result: { content: [{ type: "text", text }] } });
      }
    });
    // The CLI's server exits when its stdin closes (StdioServerTransport).
    process.stdin.on("end", () => {
      routeLog("mcp-end");
      process.exit(0);
    });
  }
}
