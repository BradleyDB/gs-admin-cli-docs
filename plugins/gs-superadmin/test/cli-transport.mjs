#!/usr/bin/env node
// ─────────────────────────────────────────────────────────────────────────────
// cli-transport.mjs (test) — the CLI transport in scripts/doc-lib.mjs, driven
// directly against the two-way fake CLI (test/fixtures/fake-gs-admin.mjs)
//
// Covers, each from what the FAKE recorded (its route log: one line per spawn,
// per process start and per tool call) and never from the transport's own
// report alone:
//   - the per-command route decision (makeCliCallPlanner): a mapped command,
//     typed arguments, a tool-less command, a flag the catalog cannot map
//     (unknown, unnamed, array-typed, repeated, a dash-led value, a non-integer
//     for an integer), a global flag, no --json;
//   - reads only: a command that never passed the gate is refused on BOTH
//     routes with nothing spawned and nothing sent; a mutating command cannot
//     be admitted; a gate whose `fail` returns admits nothing;
//   - both routes return the same payload for the same command (one source in
//     the fake; a format-only difference still compares equal);
//   - the run's first call: spawned AND compared; a content difference, a
//     process that will not start, a refused handshake and a silent handshake
//     each put the whole run on spawn with the reason reported; a first call
//     whose spawn fails decides nothing;
//   - a timeout kills the process and the next call gets a fresh one; a
//     process that exits fails the call in flight and the next call restarts;
//   - a tool error carries the CLI's sentence, and the shared auth classifier
//     reads it the same on both routes;
//   - the switch; close() ends the process; a caller that never closes still
//     exits and leaves no process behind.
//
// Fixtures live under the OS temp dir — no real state, no tenant.
// Run:  node plugins/gs-superadmin/test/cli-transport.mjs
// Zero dependencies — Node built-ins only.
// ─────────────────────────────────────────────────────────────────────────────
import { mkdirSync, rmSync, readFileSync, writeFileSync, existsSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { tmpdir } from "node:os";
import { spawnSync } from "node:child_process";
import {
  makeCliTransport, makeCliCallPlanner, resolveCliRoute, CLI_ROUTE_ENV, CLI_ROUTES, CLI_STDIO_PROTOCOL,
  makeCommandResolver, assertReadOnlyCommand, isDescribeRead, isAuthDeath, canonicalFingerprint,
} from "../scripts/doc-lib.mjs";

const HERE = dirname(fileURLToPath(import.meta.url));
const DOC_LIB = join(HERE, "..", "scripts", "doc-lib.mjs");
const HOOKS = join(HERE, "..", "hooks");
const FAKE = join(HERE, "fixtures", "fake-gs-admin.mjs");
const ROOT = join(tmpdir(), `gs-superadmin-cli-transport-${process.pid}`);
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

// ── The catalog: the fields the route decision reads, on fictional commands ──
const describeFlags = [
  { name: "ruleId", flag: "--id", char: null, type: "string" },
  { name: "ruleName", flag: "--name", char: "n", type: "string" },
  { name: "depth", flag: "--depth", char: null, type: "integer" },
  { name: "verbose", flag: "--verbose", char: null, type: "boolean" },
  // The two shapes a default-true boolean takes in the pinned catalog: spelled
  // `--no-<name>` (journey programs describe: name "cache", flag "--no-cache"),
  // where the flag on the line means FALSE, and spelled as its own name
  // (connectors px: name "descending", flag "--desc"), where it means true.
  { name: "cache", flag: "--no-cache", char: null, type: "boolean", default: true },
  { name: "descending", flag: "--desc", char: null, type: "boolean", default: true },
  // A default-FALSE boolean whose own name starts with "no": present means true.
  { name: "noWrap", flag: "--no-wrap", char: null, type: "boolean", default: false },
  { name: "mode", flag: "--mode", char: null, type: "string", enum: ["full", "brief"] },
  { name: "areas", flag: "--areas", char: null, type: "array", csv: true },
  { flag: "--unnamed", type: "string" },
];
const CATALOG = {
  globalFlags: [{ flag: "--json" }, { flag: "--base-url <url>" }, { flag: "--format <fmt>" }, { flag: "--fields <a,b,c>" }, { flag: "--debug" }],
  domains: [{ namespace: "rules-engine", aliases: ["re"] }],
  commands: [
    { path: "rules-engine rules describe", shortPath: "re r describe", mutating: false, actionKey: "describe-rule",
      mcpTool: "rules_engine_describe_rule", mcpHidden: false, flags: describeFlags, endpoints: [{ method: "GET", path: "/v1/rules/{{ruleId}}" }] },
    // A read the catalog names no tool for.
    { path: "rules-engine chains describe", shortPath: "re chains describe", mutating: false, actionKey: "describe-chain",
      flags: [{ name: "chainId", flag: "--id", type: "string" }] },
    // A read with a tool that this suite never gates.
    { path: "rules-engine rules describe-other", shortPath: "re r describe-other", mutating: false, actionKey: "describe-other",
      mcpTool: "rules_engine_describe_other", flags: [{ name: "ruleId", flag: "--id", type: "string" }] },
    // A longer path under the describe (never gated here): a flag VALUE that
    // spells its last word must not be read as a path word.
    { path: "rules-engine rules describe list", shortPath: "re r describe list", mutating: false, actionKey: "describe-list",
      mcpTool: "rules_engine_describe_list", flags: [] },
    // A write WITH a tool: the one thing that must never be sent.
    { path: "rules-engine rules delete", shortPath: "re r delete", mutating: true, actionKey: "delete-rule",
      mcpTool: "rules_engine_delete_rule", flags: [{ name: "ruleId", flag: "--id", type: "string" }] },
  ],
};
const CATALOG_FILE = join(ROOT, "catalog.json");
writeFileSync(CATALOG_FILE, JSON.stringify(CATALOG));

class Refused extends Error {}
const resolver = makeCommandResolver(CATALOG);
/** Run the shared gate over a command line, as a spawn-capable script does. */
const gate = (tokens, /** @type {(msg: string) => *} */ fail = (msg) => { throw new Refused(msg); }) => {
  const { cmd, rest } = resolver.resolveTokens(tokens);
  assertReadOnlyCommand({
    matched: cmd, rest, hooksDir: HOOKS, fail, printable: (s) => String(s),
    isRead: isDescribeRead, shapeNoun: "a describe-shaped read", runsNoun: "read-only describes",
  });
};
const DESCRIBE = ["--json", "re", "r", "describe"];
const plan = makeCliCallPlanner(CATALOG);

// ── Reads only: nothing is admitted until the gate admits it ────────────────
{
  let p = plan([...DESCRIBE, "--id", "r-1"]);
  check("gate: a command that has not passed the gate is refused, whatever its catalog entry says", p.kind === "refused" && /has not passed the read-only gate/.test(p.why), p);
  // A collecting caller: `fail` records and RETURNS. Nothing may be admitted.
  const seen = [];
  gate(["--json", "re", "r", "delete", "--id", "r-1"], (msg) => { seen.push(msg); });
  p = plan(["--json", "re", "r", "delete", "--id", "r-1"]);
  check("gate: a mutating command stays refused even when the caller's fail() returns", seen.length >= 1 && p.kind === "refused", { seen: seen.length, p });
  let threw = false;
  try { gate(["--json", "re", "r", "delete", "--id", "r-1"]); } catch (e) { threw = e instanceof Refused; }
  check("gate: the shared gate refuses the mutating command", threw);
  p = plan(["--json", "re", "r", "nope", "--id", "r-1"]);
  check("gate: a command the catalog does not know is refused", p.kind === "refused" && /does not know/.test(p.why), p);
  p = plan(["--json", "re", "r", "describe-other", "--id", "TENANT-VALUE"]);
  check("gate: a refusal never echoes an argv value", p.kind === "refused" && !/TENANT-VALUE/.test(p.why), p);
}
gate([...DESCRIBE, "--id", "{id}"]);
gate(["--json", "re", "chains", "describe", "--id", "{id}"]);

// ── The per-command route decision ──────────────────────────────────────────
{
  let p = plan([...DESCRIBE, "--id", "r-1"]);
  check("route: a gated, fully mapped command plans a tool call", p.kind === "process" && p.tool === "rules_engine_describe_rule" && JSON.stringify(p.args) === '{"ruleId":"r-1"}', p);
  p = plan(["rules-engine", "rules", "describe", "--json", "--id=r-1", "--depth", "3", "--verbose", "-n", "Risk|Rule"]);
  check(
    "route: arguments are named and typed from the catalog (integer a number, boolean true, --flag=value, a short flag, --json anywhere)",
    p.kind === "process" && JSON.stringify(p.args) === '{"ruleId":"r-1","depth":3,"verbose":true,"ruleName":"Risk|Rule"}',
    p
  );
  p = plan([...DESCRIBE, "--id", "r-1", "--no-cache", "--desc", "--no-wrap"]);
  check(
    "route: a default-true boolean spelled --no-<name> is sent as false (the CLI reads that spelling as the negation); one spelled as its own name, and a default-false one named no…, as true",
    p.kind === "process" && JSON.stringify(p.args) === '{"ruleId":"r-1","cache":false,"descending":true,"noWrap":true}',
    p
  );
  p = plan([...DESCRIBE, "--name", "list"]);
  check(
    "route: a flag's value is never read as a path word (the command line is parsed as <path> then flags)",
    p.kind === "process" && p.tool === "rules_engine_describe_rule" && JSON.stringify(p.args) === '{"ruleName":"list"}',
    p
  );
  const spawns = (argv, re) => { const q = plan(argv); return q.kind === "spawn" && re.test(q.why) ? true : q; };
  let v = spawns(["--json", "re", "chains", "describe", "--id", "c-1"], /no tool/);
  check("route: a command with no tool spawns", v === true, v);
  v = spawns([...DESCRIBE, "--id", "r-1", "--nope", "x"], /does not list/);
  check("route: a flag the catalog does not list spawns", v === true, v);
  v = spawns([...DESCRIBE, "--id", "r-1", "--unnamed", "x"], /names no argument/);
  check("route: a flag with no argument name (a trimmed catalog) spawns", v === true, v);
  v = spawns([...DESCRIBE, "--id", "r-1", "--areas", "a,b"], /array-typed/);
  check("route: an array-typed flag spawns", v === true, v);
  v = spawns([...DESCRIBE, "--id", "r-1", "--id", "r-2"], /given twice/);
  check("route: a repeated flag spawns", v === true, v);
  v = spawns([...DESCRIBE, "--id", "-r-1"], /starts with a dash/);
  check("route: a dash-led value spawns", v === true, v);
  v = spawns([...DESCRIBE, "--id", "r-1", "--depth", "3x"], /not a plain integer/);
  check("route: a non-integer for an integer flag spawns", v === true, v);
  v = spawns([...DESCRIBE, "--id", "r-1", "--mode", "weird"], /not one of its choices/);
  check("route: a value outside a flag's choices spawns", v === true, v);
  v = spawns([...DESCRIBE, "--id", "r-1", "--verbose=true"], /boolean given a value/);
  check("route: a boolean flag given a value spawns", v === true, v);
  v = spawns([...DESCRIBE, "--id"], /has no value/);
  check("route: a flag with no value spawns", v === true, v);
  v = spawns([...DESCRIBE, "--id", "r-1", "stray"], /no flag before it/);
  check("route: a stray value spawns", v === true, v);
  for (const [label, extra] of [["--base-url", ["--base-url", "https://acme.example"]], ["--format", ["--format", "json"]], ["--fields", ["--fields=a,b"]], ["--debug", ["--debug"]]]) {
    v = spawns([...extra, ...DESCRIBE, "--id", "r-1"], new RegExp(`global flag ${label} has no per-call equivalent`));
    check(`route: global flag ${label} spawns`, v === true, v);
  }
  v = spawns(["re", "r", "describe", "--id", "r-1"], /no --json/);
  check("route: a command without --json spawns", v === true, v);
}

// ── The transport against the fake ──────────────────────────────────────────
let runN = 0;
/**
 * A transport with its own route log. `fakeEnv` sets the fake's switches.
 */
const make = (fakeEnv = {}, opts = {}) => {
  const log = join(ROOT, `route-${++runN}.log`);
  const spawnLog = join(ROOT, `spawn-${runN}.log`);
  const env = { ...process.env, FAKE_CATALOG: CATALOG_FILE, FAKE_ROUTE_LOG: log, FAKE_SPAWN_LOG: spawnLog, ...fakeEnv };
  const t = makeCliTransport({ cliArgv: [process.execPath, FAKE], catalog: CATALOG, env, ...opts });
  const lines = () => (existsSync(log) ? readFileSync(log, "utf8").split("\n").filter(Boolean) : []);
  const count = (prefix) => lines().filter((l) => l === prefix || l.startsWith(prefix + "\t")).length;
  return { t, lines, count, call: (id, timeoutMs = 20_000, extra = []) => t.run({ argv: [...DESCRIBE, "--id", id, ...extra], timeoutMs }) };
};
const dataOf = (r) => { try { return JSON.parse(r.stdout).data; } catch { return null; } };

// The switch set to spawn: today's behaviour, no process ever started.
{
  const { t, count, call } = make({}, { route: "spawn" });
  const a = await call("r-1");
  const b = await call("r-2");
  await t.close();
  const rep = t.report();
  check(
    "spawn switch: every call is one spawn and no process is started",
    a.ok && b.ok && a.route === "spawn" && b.route === "spawn" && count("spawn") === 2 && count("mcp-start") === 0 && count("mcp-call") === 0,
    { a, lines: count("spawn") }
  );
  check(
    "spawn switch: the result is C-1's shape (ok, why, stdout, stderr) plus route, ms, timedOut",
    a.why === null && typeof a.stdout === "string" && typeof a.stderr === "string" && typeof a.ms === "number" && a.timedOut === false && dataOf(a)?.ruleId === "r-1",
    a
  );
  check("spawn switch: the report names the route that ran", rep.requested === "spawn" && rep.route === "spawn" && rep.fellBack === false && rep.calls.spawn === 2 && rep.calls.process === 0 && rep.processStarts === 0, rep);
}

// The default: the first call spawned AND compared, the rest through one process.
{
  const { t, lines, count, call } = make();
  check("process: nothing starts before the first call", count("spawn") === 0 && count("mcp-start") === 0);
  const a = await call("r-1");
  const afterFirst = { spawn: count("spawn"), start: count("mcp-start"), mcp: count("mcp-call") };
  const b = await call("r-2");
  const c = await call("r-3", 20_000, ["--depth", "2", "--verbose", "--no-cache"]);
  const rep = t.report();
  check(
    "process: the run's first call is one spawn plus the same call through the process, and the caller gets the spawn's answer",
    a.ok && a.route === "spawn" && afterFirst.spawn === 1 && afterFirst.start === 1 && afterFirst.mcp === 1,
    { a: a.route, afterFirst }
  );
  check(
    "process: every later call is a tool call on the SAME process (no spawn, no second start)",
    b.ok && c.ok && b.route === "process" && c.route === "process" && count("spawn") === 1 && count("mcp-start") === 1 && count("mcp-call") === 3,
    { b: b.route, lines: lines() }
  );
  const sent = lines().filter((l) => l.startsWith("mcp-call\t")).map((l) => l.split("\t").slice(1));
  check(
    "process: the tool and its typed arguments are what the catalog names for the argv",
    sent[2]?.[0] === "rules_engine_describe_rule" && sent[2]?.[1] === '{"ruleId":"r-3","depth":2,"verbose":true,"cache":false}',
    sent
  );
  check(
    "process: a process-route payload is the payload a spawn of the same command returns",
    dataOf(b)?.ruleId === "r-2" && dataOf(b)?.argsSeen === "--json re r describe --id r-2" && dataOf(c)?.argsSeen === "--json re r describe --id r-3 --depth 2 --verbose --no-cache",
    { b: dataOf(b), c: dataOf(c) }
  );
  check("process: the report names the route, the calls per route and one start", rep.requested === "process" && rep.route === "process" && rep.fellBack === false && rep.fallbackWhy === null && rep.calls.spawn === 1 && rep.calls.process === 3 && rep.processStarts === 1, rep);
  check("process: the server is still running before close()", count("mcp-end") === 0);
  await t.close();
  check("process: close() ends the process through its stdin", count("mcp-end") === 1, lines());
  const after = await call("r-4");
  check("process: a closed transport refuses, and nothing runs", after.ok === false && after.route === null && /closed/.test(after.why ?? "") && count("spawn") === 1 && count("mcp-call") === 3, after);
}

// The differential over ONE source of payloads: the same commands on each
// route fingerprint the same (per-call fields dropped), and a format-only
// difference changes nothing.
{
  const viaSpawn = make({}, { route: "spawn" });
  const viaProcess = make({ FAKE_MCP_FORMAT: "compact" });
  const ids = ["r-1", "r-2", "r-3"];
  const fp = async (m) => {
    const out = [];
    for (const id of ids) { const r = await m.call(id); out.push(r.ok ? canonicalFingerprint(JSON.parse(r.stdout)) : `failed: ${r.why}`); }
    await m.t.close();
    return out;
  };
  const s = await fp(viaSpawn);
  const p = await fp(viaProcess);
  check("differential: the two routes return the same content for the same commands", JSON.stringify(s) === JSON.stringify(p) && new Set(s).size === 3, { s, p });
  check("differential: a format-only difference still passes the first-call comparison", viaProcess.t.report().route === "process" && viaProcess.count("mcp-call") === 3, viaProcess.t.report());
}

// The first call fails the comparison, or the process is not there: the whole
// run spawns, and says why.
for (const [label, fakeEnv, opts, whyRe] of /** @type {Array<[string, Record<string, string>, {startTimeoutMs?: number}, RegExp]>} */ ([
  ["a content difference", { FAKE_MCP_DRIFT: "1" }, {}, /answered the run's first call differently/],
  ["a process that exits at startup", { FAKE_MCP_START: "exit" }, {}, /did not start.*exited \(1\).*GS_BASE_URL is required for MCP mode/],
  ["a refused handshake", { FAKE_MCP_START: "refuse" }, {}, /did not start.*handshake was refused/],
  ["a handshake that never answers", { FAKE_MCP_START: "silent" }, { startTimeoutMs: 400 }, /did not start.*no answer to the handshake within 400ms/],
])) {
  const { t, count, call } = make(fakeEnv, opts);
  const a = await call("r-1");
  const b = await call("r-2");
  const c = await call("r-3");
  const rep = t.report();
  await t.close();
  check(
    `fallback (${label}): the whole run spawns and the report says why`,
    a.ok && b.ok && c.ok && [a, b, c].every((r) => r.route === "spawn") && count("spawn") === 3 && count("mcp-start") === 1 &&
      rep.route === "spawn" && rep.fellBack === true && whyRe.test(rep.fallbackWhy ?? ""),
    { rep, spawns: count("spawn"), starts: count("mcp-start") }
  );
}

// A first call whose spawn fails decides nothing.
{
  const { t, count, call } = make();
  const a = await call("r-fail");
  const mid = t.report();
  const b = await call("r-2");
  const rep = t.report();
  await t.close();
  check(
    "first call: a failed spawn is returned as it always was and decides nothing; the next call decides",
    a.ok === false && a.route === "spawn" && /^exit 1: boom: simulated describe failure/.test(a.why ?? "") && mid.route === null && mid.processStarts === 0 &&
      b.ok && rep.route === "process" && count("spawn") === 2 && count("mcp-call") === 1,
    { a, mid, rep }
  );
}

// A timeout kills the process; the next call gets a fresh one. Never a spawn.
{
  const { t, count, call } = make({ FAKE_MCP_HANG: "2" });
  const a = await call("r-1");
  const b = await call("r-2", 500);
  const c = await call("r-3");
  const rep = t.report();
  await t.close();
  check(
    "timeout: the call fails as a timeout, with a spawn timeout's own wording",
    a.ok && b.ok === false && b.timedOut === true && b.why === "timed out after 500ms" && b.route === "process" && b.stdout === "",
    b
  );
  check(
    "timeout: the next call runs on a FRESH process, and the run stays on the process route",
    c.ok && c.route === "process" && dataOf(c)?.ruleId === "r-3" && count("mcp-start") === 2 && count("spawn") === 1 && rep.route === "process" && rep.fellBack === false && rep.processStarts === 2,
    { c: c.route, rep }
  );
}

// A process that exits fails the call in flight; the next call restarts it.
{
  const { t, count, call } = make({ FAKE_MCP_EXIT_ON: "2" });
  const a = await call("r-1");
  const b = await call("r-2");
  const c = await call("r-3");
  const rep = t.report();
  await t.close();
  check(
    "process exit: the call in flight fails with the exit and the process's last words",
    a.ok && b.ok === false && b.timedOut === false && b.route === "process" && /^the CLI process exited \(3\): boom: simulated CLI crash/.test(b.why ?? "") && /simulated CLI crash/.test(b.stderr),
    b
  );
  check("process exit: the next call restarts the process and succeeds", c.ok && c.route === "process" && count("mcp-start") === 2 && count("spawn") === 1 && rep.route === "process" && rep.processStarts === 2, { c, rep });
}

// A tool error carries the CLI's own sentence; one classifier reads both routes.
{
  const { t, call } = make();
  await call("r-1");
  const bad = await call("r-fail");
  const good = await call("r-2");
  await t.close();
  check(
    "tool error: a failed call is a failed result whose stderr is the CLI's message, and the process lives on",
    bad.ok === false && bad.route === "process" && bad.why === "CLI error: boom: simulated describe failure" && bad.stderr === "boom: simulated describe failure" && bad.stdout === "" && good.ok && good.route === "process",
    { bad, good: good.route }
  );
  // The second call dies on both routes: the first call's comparison takes the
  // number of the call it repeats (the fake's header, FAKE_SPAWN_LOG), so one
  // setting means the same call whichever route carries it.
  const viaProcess = make({ FAKE_AUTH_AFTER: "1", FAKE_AUTH_LITERAL: "1" });
  await viaProcess.call("r-1");
  const pDead = await viaProcess.call("r-2");
  await viaProcess.t.close();
  const viaSpawn = make({ FAKE_AUTH_AFTER: "1", FAKE_AUTH_LITERAL: "1" }, { route: "spawn" });
  await viaSpawn.call("r-1");
  const sDead = await viaSpawn.call("r-2");
  await viaSpawn.t.close();
  check(
    "tool error: the re-login sentence classifies as an auth death on both routes",
    pDead.route === "process" && sDead.route === "spawn" && isAuthDeath(pDead) && isAuthDeath(sDead) &&
      pDead.stderr === "No stored token found. Run `gs-admin login` to authenticate." && /No stored token found/.test(sDead.stderr),
    { pDead, sDead }
  );
}

// Reads only, through run(): refused, with nothing spawned and nothing sent.
for (const route of CLI_ROUTES) {
  const { t, lines } = make({}, { route });
  const before = (await t.run({ argv: [...DESCRIBE, "--id", "r-1"], timeoutMs: 20_000 })).ok;
  const n = lines().length;
  const del = await t.run({ argv: ["--json", "re", "r", "delete", "--id", "r-1"], timeoutMs: 20_000 });
  const other = await t.run({ argv: ["--json", "re", "r", "describe-other", "--id", "r-1"], timeoutMs: 20_000 });
  const unknown = await t.run({ argv: ["--json", "whoami"], timeoutMs: 20_000 });
  check(
    `reads only (${route}): a mutating, an ungated and an unknown command are refused — no spawn, no tool call`,
    before && [del, other, unknown].every((r) => r.ok === false && r.route === null && /^refused: /.test(r.why ?? "") && r.stdout === "") && lines().length === n,
    { del, other, unknown, lines: lines() }
  );
  await t.close();
}

// A gated command with no tool spawns every time and never decides the run.
{
  const { t, count } = make();
  const chain = (id) => t.run({ argv: ["--json", "re", "chains", "describe", "--id", id], timeoutMs: 20_000 });
  const a = await chain("c-1");
  const mid = t.report();
  const b = await t.run({ argv: [...DESCRIBE, "--id", "r-1"], timeoutMs: 20_000 });
  const c = await chain("c-2");
  await t.close();
  check(
    "per-command: a tool-less command spawns before and after the run decided, and does not decide it",
    a.ok && a.route === "spawn" && mid.route === null && mid.processStarts === 0 && b.ok && c.ok && c.route === "spawn" && t.report().route === "process" && count("spawn") === 3 && count("mcp-call") === 1,
    { mid, rep: t.report() }
  );
}

// Resolution stays lazy (F-192): a thunk is not called until a call needs it.
{
  let resolved = 0;
  const t = makeCliTransport({ cliArgv: () => { resolved++; return [process.execPath, FAKE]; }, catalog: CATALOG, route: "spawn", env: { ...process.env } });
  const refusedFirst = await t.run({ argv: ["--json", "re", "r", "delete", "--id", "x"], timeoutMs: 20_000 });
  const none = resolved;
  const ok = await t.run({ argv: [...DESCRIBE, "--id", "r-1"], timeoutMs: 20_000 });
  await t.close();
  check("lazy: the CLI is not resolved at construction or for a refusal, only for a call that runs", refusedFirst.ok === false && none === 0 && ok.ok && resolved === 1, { none, resolved });
}

// A caller that never calls close() still exits, and its process does not outlive it.
{
  const log = join(ROOT, "orphan-route.log");
  const script = join(ROOT, "no-close.mjs");
  writeFileSync(
    script,
    [
      `import { makeCliTransport, makeCommandResolver, assertReadOnlyCommand, isDescribeRead } from ${JSON.stringify(pathToFileURL(DOC_LIB).href)};`,
      `import { readFileSync } from "node:fs";`,
      `const catalog = JSON.parse(readFileSync(${JSON.stringify(CATALOG_FILE)}, "utf8"));`,
      `const argv = ["--json", "re", "r", "describe", "--id", "r-1"];`,
      `const { cmd, rest } = makeCommandResolver(catalog).resolveTokens(argv);`,
      `assertReadOnlyCommand({ matched: cmd, rest, hooksDir: ${JSON.stringify(HOOKS)}, fail: (m) => { throw new Error(m); }, printable: String, isRead: isDescribeRead, shapeNoun: "a read", runsNoun: "reads" });`,
      `const t = makeCliTransport({ cliArgv: [process.execPath, ${JSON.stringify(FAKE)}], catalog });`,
      `await t.run({ argv, timeoutMs: 20000 });`,
      `const r = await t.run({ argv, timeoutMs: 20000 });`,
      `console.log(JSON.stringify({ route: r.route, ok: r.ok }));`,
    ].join("\n")
  );
  const t0 = Date.now();
  const res = spawnSync(process.execPath, [script], { encoding: "utf8", timeout: 30_000, env: { ...process.env, FAKE_CATALOG: CATALOG_FILE, FAKE_ROUTE_LOG: log } });
  const ms = Date.now() - t0;
  let out = null;
  try { out = JSON.parse(res.stdout); } catch { /* reported below */ }
  check("no close(): the caller exits on its own once its work is done", res.status === 0 && !res.error && out?.route === "process" && out?.ok === true, { status: res.status, err: res.error?.message, stderr: res.stderr, ms });
  // The caller's exit hook kills the server (and its stdin closes either way).
  // The fake logs its pid at start; that process must be gone.
  const pid = Number(/^mcp-start\t(\d+)$/m.exec(existsSync(log) ? readFileSync(log, "utf8") : "")?.[1]);
  let alive = null;
  for (let i = 0; i < 20 && alive !== false; i++) {
    try { process.kill(pid, 0); alive = true; spawnSync(process.execPath, ["-e", "setTimeout(() => {}, 100)"]); } catch { alive = false; }
  }
  check("no close(): the long-lived process does not outlive its caller", Number.isInteger(pid) && pid > 0 && alive === false, { pid, alive });
  // NOT held by any check: the transport's exit hook itself (doc-lib
  // startClient, `process.once("exit", …)`). An arm over a server that ignored
  // its stdin closing was tried and removed (2026-12-10): on Windows a child
  // with piped stdio goes with its parent whatever it ignores, so the mutant
  // that removes the hook survived it, and no Linux run of that mutant was
  // made. The check above passes with or without the hook.
}

// ── The switch ──────────────────────────────────────────────────────────────
{
  const failThrow = (msg) => { throw new Refused(msg); };
  const r = (value) => resolveCliRoute({ env: value === undefined ? {} : { [CLI_ROUTE_ENV]: value }, fail: failThrow });
  check("switch: the variable is GS_SUPERADMIN_CLI_ROUTE and the two routes are process and spawn", CLI_ROUTE_ENV === "GS_SUPERADMIN_CLI_ROUTE" && JSON.stringify(CLI_ROUTES) === '["process","spawn"]');
  check("switch: unset or empty is the process route", r(undefined) === "process" && r("") === "process" && r("  ") === "process");
  check("switch: spawn and process are read whatever their case", r("spawn") === "spawn" && r(" SPAWN ") === "spawn" && r("Process") === "process");
  let msg = null;
  try { r("mcp"); } catch (e) { msg = e instanceof Refused ? e.message : null; }
  check("switch: any other value is refused by name, never read as a default", msg !== null && /GS_SUPERADMIN_CLI_ROUTE must be "process" or "spawn"/.test(msg), msg);
  check("handshake: the protocol version sent is the one read to work at the pinned CLI (a change here is deliberate)", CLI_STDIO_PROTOCOL === "2025-06-18");
}

rmSync(ROOT, { recursive: true, force: true });
console.log(failures ? `\n${failures} cli-transport check(s) FAILED` : "\nAll cli-transport checks passed");
process.exit(failures ? 1 : 0);
