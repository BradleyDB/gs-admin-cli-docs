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
import { isDeepStrictEqual } from "node:util";
import {
  makeCliTransport, makeCliCallPlanner, resolveCliRoute, CLI_ROUTE_ENV, CLI_ROUTES, CLI_STDIO_PROTOCOL,
  resolveCliOverlap, CLI_OVERLAP_ENV, CLI_OVERLAP_MAX, CLI_OVERLAP_DEFAULT,
  resolveDescribeOverlap, DESCRIBE_OVERLAP_ENV, DESCRIBE_OVERLAP_MAX, DESCRIBE_OVERLAP_DEFAULT, TRANSPORT_OVERLAP_MAX,
  makeCommandResolver, assertReadOnlyCommand, isDescribeRead, isAuthDeath, canonicalFingerprint,
} from "../scripts/doc-lib.mjs";
import { pullTransport, classifyFailure } from "../scripts/engagement.mjs";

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
  // The shapes `report run` has in the pinned catalog: arrays that are not
  // comma-split, and an object. `--shown-unsaid` is a catalog that does not say.
  { name: "shown", flag: "--shown", char: null, type: "array", csv: false },
  { name: "shownWords", flag: "--shown-words", char: null, type: "array", csv: false },
  { name: "shownNone", flag: "--shown-none", char: null, type: "array", csv: false },
  { name: "shownUnsaid", flag: "--shown-unsaid", char: null, type: "array" },
  { name: "where", flag: "--where", char: null, type: "object" },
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
    matched: cmd, rest, argv: tokens, hooksDir: HOOKS, fail, printable: (s) => String(s),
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
  // Bus F-641 (R26): a read that changes the tenant is refused, and a collecting caller's refusal admits nothing.
  const hostSeen = [];
  gate(["--json", "--base-url", "https://acme--other.gainsightcloud.com", "re", "r", "describe-other", "--id", "r-1"], (msg) => { hostSeen.push(msg); });
  p = plan(["--json", "re", "r", "describe-other", "--id", "r-1"]);
  check("gate F-641: a read carrying --base-url is refused, the refusal names the flag and never its value, and its catalog entry is NOT admitted",
    hostSeen.some((m) => /carries --base-url, which changes the tenant/.test(m) && !/acme--other/.test(m)) && p.kind === "refused", { hostSeen, p });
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
  // Array- and object-typed flags (bus F-615's round, part 1): sent only as
  // JSON the CLI's flag layer reads as that one value; every other spelling
  // of a list is that layer's own and spawns.
  const notJson = /is not JSON the CLI reads as one (array|object)/;
  v = spawns([...DESCRIBE, "--id", "r-1", "--areas", "a,b"], notJson);
  check("route: a comma-split array flag given a comma list spawns", v === true, v);
  v = spawns([...DESCRIBE, "--id", "r-1", "--areas", '["a","b"]'], notJson);
  check("route: a comma-split array flag spawns even when its value is JSON (the CLI splits on commas before any parse)", v === true, v);
  v = spawns([...DESCRIBE, "--id", "r-1", "--shown", "a"], notJson);
  check("route: an array flag given a bare word spawns", v === true, v);
  v = spawns([...DESCRIBE, "--id", "r-1", "--shown", '{"name":"a"}'], notJson);
  check("route: an array flag given JSON of another type spawns", v === true, v);
  v = spawns([...DESCRIBE, "--id", "r-1", "--shown", '[{"name":"a"}'], notJson);
  check("route: an array flag given JSON that does not parse spawns", v === true, v);
  v = spawns([...DESCRIBE, "--id", "r-1", "--shown", '["{\\"name\\":\\"a\\"}"]'], notJson);
  check("route: an array of strings that themselves look like JSON spawns (the CLI may parse the elements once more)", v === true, v);
  v = spawns([...DESCRIBE, "--id", "r-1", "--shown-unsaid", '[{"name":"a"}]'], notJson);
  check("route: an array flag the catalog does not say is comma-split or not spawns", v === true, v);
  v = spawns([...DESCRIBE, "--id", "r-1", "--shown", '[{"name":"a"}]', "--shown", '[{"name":"b"}]'], /given twice/);
  check("route: a repeated array flag spawns", v === true, v);
  for (const bad of ['[{"conditions":[]}]', "null", '"x"', "3", "conditions"]) {
    v = spawns([...DESCRIBE, "--id", "r-1", "--where", bad], notJson);
    check(`route: an object flag given ${bad} spawns`, v === true, v);
  }
  p = plan([...DESCRIBE, "--id", "r-1", "--shown", ' [{"name":"a","n":1},{"name":"b,c"}] ', `--where={"conditions":[{"field":"x","op":"EQ","value":["y","{z}"]}]}`, "--shown-words", '["a","b"]', "--shown-none", "[]"]);
  check(
    "route: an array flag given one JSON array, and an object flag given one JSON object, are sent as those values",
    p.kind === "process" &&
      JSON.stringify(p.args) === '{"ruleId":"r-1","shown":[{"name":"a","n":1},{"name":"b,c"}],"where":{"conditions":[{"field":"x","op":"EQ","value":["y","{z}"]}]},"shownWords":["a","b"],"shownNone":[]}',
    p
  );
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

// An array and an object travel as JSON values and arrive as the same command
// line a spawn carries (the fake refuses an argument of the wrong JSON type).
{
  const shown = '[{"name":"Gsid"},{"name":"a,b","aggregation":"COUNT"}]';
  const where = '{"conditions":[{"field":"x","op":"IN","value":["y","z"]}]}';
  const { t, lines, call } = make();
  await call("r-1");
  const viaProcess = await call("r-2", 20_000, ["--shown", shown, "--where", where]);
  await t.close();
  const viaSpawn = make({}, { route: "spawn" });
  const spawned = await viaSpawn.call("r-2", 20_000, ["--shown", shown, "--where", where]);
  await viaSpawn.t.close();
  const sent = lines().filter((l) => l.startsWith("mcp-call\t")).map((l) => l.split("\t").slice(1))[1];
  check(
    "process: an array flag and an object flag are sent as JSON values, never as their text",
    viaProcess.ok && viaProcess.route === "process" && sent?.[1] === `{"ruleId":"r-2","shown":${shown},"where":${where}}`,
    { viaProcess, sent }
  );
  check(
    "process: the command the server answers is the one a spawn of the same line answers",
    spawned.ok && dataOf(viaProcess)?.argsSeen === dataOf(spawned)?.argsSeen && dataOf(spawned)?.argsSeen === `--json re r describe --id r-2 --shown ${shown} --where ${where}`,
    { p: dataOf(viaProcess), s: dataOf(spawned) }
  );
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
    a.ok && b.ok === false && b.timedOut === false && b.route === "process" && /^the CLI process exited \(3\): boom: simulated CLI crash/.test(b.why ?? "") && /simulated CLI crash/.test(b.processStderr ?? ""),
    b
  );
  check("process exit: a lone call in flight is never sent again", rep.resent === 0 && count("mcp-call") === 3, { rep, calls: count("mcp-call") });
  check("process exit: the next call restarts the process and succeeds", c.ok && c.route === "process" && count("mcp-start") === 2 && count("spawn") === 1 && rep.route === "process" && rep.processStarts === 2, { c, rep });
}

// Which error text belongs to which call (bus F-615): a server that wrote the
// re-login sentence beside an ANSWERED call and exits on a later one. The
// later call died of a crash, not of a dead token.
{
  const { t, call } = make({ FAKE_MCP_WARN_ON: "2", FAKE_MCP_EXIT_ON: "3" });
  await call("r-1");
  const warned = await call("r-2");
  const crashed = await call("r-3");
  const after = await call("r-4");
  await t.close();
  check("F-615: the call answered beside the sentence is an ordinary answer", warned.ok && warned.route === "process" && warned.stderr === "", warned);
  check(
    "F-615: the later crash is not an auth death — its stderr holds nothing the process wrote about another call",
    crashed.ok === false && crashed.route === "process" && /^the CLI process exited \(3\)/.test(crashed.why ?? "") && crashed.stderr === "" && !isAuthDeath(crashed),
    crashed
  );
  check(
    "F-615: what the dead process wrote is kept for a person, apart from the classified field",
    /Run `gs-admin login` to authenticate/.test(crashed.processStderr ?? "") && /simulated CLI crash/.test(crashed.processStderr ?? "") && after.ok && after.processStderr === undefined,
    { crashed, after: after.ok }
  );
}
// The line the rule draws: a process that dies BEFORE it has answered any
// tool call is still at its start, and its words are the call's. A fresh
// process that prints the re-login sentence and exits on its first call is a
// dead token, whichever call meets it.
{
  const { t, call } = make({ FAKE_MCP_EXIT_ON: "2,3", FAKE_MCP_WARN_ON: "3" });
  await call("r-1");
  const crashed = await call("r-2");
  const dead = await call("r-3");
  await t.close();
  check(
    "F-615: a process that had answered (the run's first call) and then crashes keeps its words apart; the FRESH process that exits on its first call with the re-login sentence is an auth death",
    crashed.ok === false && crashed.stderr === "" && !isAuthDeath(crashed) && dead.ok === false && dead.route === "process" && isAuthDeath(dead) && /Run `gs-admin login` to authenticate/.test(dead.stderr) && dead.processStderr === undefined,
    { crashed, dead }
  );
}
// The same rule through the engagement pull's own adapter (engagement.mjs
// pullTransport), whose classifier reads the adapter's `stderr`: the crash is
// not a dead token there either, a tool error that IS the re-login sentence
// still is, and the transport's reason reaches a person in `why` alone.
{
  const log = join(ROOT, "adapter-route.log");
  const adapter = (fakeEnv) => pullTransport({ cliArgv: [process.execPath, FAKE], catalog: CATALOG, route: "process", overlap: 1, env: { ...process.env, FAKE_CATALOG: CATALOG_FILE, FAKE_ROUTE_LOG: `${log}.${++runN}`, FAKE_SPAWN_LOG: join(ROOT, `adapter-spawn-${runN}.log`), ...fakeEnv } });
  const describe = (t, id) => t.run({ id, argv: [...DESCRIBE, "--id", id], timeoutMs: 20_000 });
  const crashing = adapter({ FAKE_MCP_WARN_ON: "2", FAKE_MCP_EXIT_ON: "3" });
  await describe(crashing, "r-1");
  await describe(crashing, "r-2");
  const crashed = await describe(crashing, "r-3");
  await crashing.close();
  check(
    "F-615 through the pull's adapter: a crash after the re-login sentence was printed beside an answered call is not classified as an expired login; the exit is said in `why`, for a person",
    crashed.ok === false && crashed.stderr === "" && /^the CLI process exited \(3\)/.test(crashed.why ?? "") && classifyFailure(crashed) === "other",
    { crashed, verdict: classifyFailure(crashed) }
  );
  const expiring = adapter({ FAKE_AUTH_AFTER: "1", FAKE_AUTH_LITERAL: "1" });
  await describe(expiring, "r-1");
  const dead = await describe(expiring, "r-2");
  const rep = expiring.report();
  await expiring.close();
  check("F-615 through the pull's adapter: a tool error that is the re-login sentence is still an expired login", dead.ok === false && classifyFailure(dead) === "auth-expired" && rep.route === "process", { dead, rep });
}
// The other half: a process that never finishes STARTING wrote about its
// start, and that text is the call's (the fallback's reason reads it).
{
  const { t, call } = make({ FAKE_MCP_START: "exit" });
  await call("r-1");
  const why = t.report().fallbackWhy ?? "";
  await t.close();
  check("F-615: a process that dies before its handshake keeps its words on the call that started it", /did not start.*GS_BASE_URL is required for MCP mode/.test(why), why);
}

// ── Several calls in flight on the one process ──────────────────────────────
/** The most tool calls in flight at once, from the fake's own log (a call is in flight from its `mcp-call` line to its `mcp-done`). */
const mostInFlight = (lines) => {
  let now = 0;
  let most = 0;
  for (const l of lines) {
    if (l.startsWith("mcp-call\t")) most = Math.max(most, ++now);
    else if (l.startsWith("mcp-done\t") || l.startsWith("mcp-start\t")) now = l.startsWith("mcp-start\t") ? 0 : now - 1;
  }
  return most;
};
{
  // Asked for nothing: one at a time, however many are asked for at once.
  const one = make({ FAKE_MCP_DELAY_MS: "60" });
  await one.call("r-0");
  const got1 = await Promise.all(["r-1", "r-2", "r-3", "r-4"].map((id) => one.call(id)));
  await one.t.close();
  check(
    "overlap: a transport asked for none runs one call at a time (describe-batch's behaviour)",
    got1.every((r) => r.ok && r.route === "process") && mostInFlight(one.lines()) === 1 && one.t.concurrency === 1 && one.t.report().overlap === 1,
    { most: mostInFlight(one.lines()), rep: one.t.report() }
  );
  // Asked for three: three in flight, never four, every answer its own.
  const three = make({ FAKE_MCP_DELAY_MS: "150" }, { concurrency: 3 });
  await three.call("r-0");
  const ids = ["r-1", "r-2", "r-3", "r-4", "r-5", "r-6", "r-7"];
  const got3 = await Promise.all(ids.map((id) => three.call(id)));
  const rep3 = three.t.report();
  await three.t.close();
  check(
    "overlap: asked for three, three calls are in flight on the ONE process and never a fourth",
    mostInFlight(three.lines()) === 3 && three.count("mcp-start") === 1 && three.count("spawn") === 1 && rep3.overlap === 3 && rep3.processStarts === 1 && rep3.resent === 0,
    { most: mostInFlight(three.lines()), rep3 }
  );
  check("overlap: every caller gets the answer to its own call", got3.every((r, k) => r.ok && r.route === "process" && dataOf(r)?.ruleId === ids[k]), got3.map((r) => dataOf(r)?.ruleId));
  // close() with calls in flight waits for them: each still gets its answer, and only then does the process end.
  // A call asked for but not yet sent when close() is called is refused, as it always was.
  const closing = make({ FAKE_MCP_DELAY_MS: "400" }, { concurrency: 3 });
  await closing.call("r-0");
  const pendingAtClose = ["r-1", "r-2", "r-3"].map((id) => closing.call(id));
  await new Promise((r) => setTimeout(r, 100)); // the three are sent, none is answered yet
  const late = closing.call("r-4");
  const closed = closing.t.close();
  const gotClosing = await Promise.all(pendingAtClose);
  const gotLate = await late;
  await closed;
  check(
    "overlap: close() waits for the calls in flight, which all answer, before the process is ended; a call asked for after them is refused",
    gotClosing.every((r) => r.ok && r.route === "process") && closing.count("mcp-end") === 1 && closing.t.report().resent === 0 && gotLate.ok === false && gotLate.route === null && /closed/.test(gotLate.why ?? ""),
    [gotClosing.map((r) => r.why), gotLate.why]
  );
  const capped = make({}, { concurrency: 64 });
  check("overlap: more than the cap is the cap (the larger of the two settings' caps)", capped.t.concurrency === TRANSPORT_OVERLAP_MAX, capped.t.concurrency);
  await capped.t.close();

  // The run's first call decides alone: asked for together, the first is
  // spawned and compared before any other is sent.
  const first = make({ FAKE_MCP_DELAY_MS: "100" }, { concurrency: 3 });
  const gotF = await Promise.all(["r-1", "r-2", "r-3"].map((id) => first.call(id)));
  const linesF = first.lines();
  await first.t.close();
  const firstDone = linesF.findIndex((l) => l.startsWith("mcp-done\t"));
  check(
    "overlap: the run's first call is decided alone — its spawn and its comparison finish before the next call is sent",
    gotF.every((r) => r.ok) && gotF[0].route === "spawn" && gotF[1].route === "process" && linesF[0].startsWith("spawn\t") && linesF.filter((l) => l.startsWith("spawn\t")).length === 1 &&
      linesF.slice(0, firstDone).filter((l) => l.startsWith("mcp-call\t")).length === 1,
    linesF
  );

  // A spawn made while the run is on the process (a command with no tool)
  // waits for the calls in flight and runs alone.
  const mixed = make({ FAKE_MCP_DELAY_MS: "150" }, { concurrency: 3 });
  await mixed.call("r-0");
  const before = mixed.lines().length;
  const gotM = await Promise.all([
    mixed.call("r-1"), mixed.call("r-2"),
    mixed.t.run({ argv: ["--json", "re", "chains", "describe", "--id", "c-1"], timeoutMs: 20_000 }),
    mixed.call("r-3"), mixed.call("r-4"),
  ]);
  const linesM = mixed.lines().slice(before);
  await mixed.t.close();
  const spawnAt = linesM.findIndex((l) => l.startsWith("spawn\t"));
  const kindsBefore = linesM.slice(0, spawnAt).map((l) => l.split("\t")[0]);
  const kindsAfter = linesM.slice(spawnAt + 1).map((l) => l.split("\t")[0]);
  check(
    "overlap: a spawn waits for every call in flight and runs alone, in the order it was asked for",
    gotM.every((r) => r.ok) && gotM[2].route === "spawn" && spawnAt === 4 &&
      kindsBefore.filter((k) => k === "mcp-call").length === 2 && kindsBefore.filter((k) => k === "mcp-done").length === 2 &&
      kindsAfter.filter((k) => k === "mcp-call").length === 2,
    linesM
  );
}

// One call's timeout ends the process under the others: the timed-out call
// fails as a timeout; the others are sent again on the fresh process and
// their callers never see the restart.
{
  const { t, count, lines } = make({ FAKE_MCP_DELAY_MS: "700", FAKE_MCP_HANG: "3" }, { concurrency: 3 });
  const run = (id, timeoutMs) => t.run({ argv: [...DESCRIBE, "--id", id], timeoutMs });
  await run("r-0", 20_000);
  const [a, hung, b] = await Promise.all([run("r-1", 20_000), run("r-2", 300), run("r-3", 20_000)]);
  const rep = t.report();
  const c = await run("r-4", 20_000);
  await t.close();
  check("overlap timeout: the call that timed out fails as a timeout", hung.ok === false && hung.timedOut === true && hung.why === "timed out after 300ms" && hung.route === "process", hung);
  check(
    "overlap timeout: the calls the process was ended under are sent again on a fresh process and answer",
    a.ok && b.ok && dataOf(a)?.ruleId === "r-1" && dataOf(b)?.ruleId === "r-3" && rep.resent === 2 && rep.processStarts === 2 && count("mcp-start") === 2 && c.ok,
    { a: a.why, b: b.why, rep, lines: lines() }
  );
  check("overlap timeout: nothing is spawned for it, and the run stays on the process", count("spawn") === 1 && rep.route === "process" && rep.fellBack === false, rep);
}
// A call sent again that is caught by another call's timeout a SECOND time
// comes back as a timeout itself, never as a failure with nothing said.
{
  // Tool calls 2, 3 and 4 go out together and 3 hangs: its timeout ends the process under 2 and 4, which are sent
  // again as calls 5 and 6 (each answer is due 900 ms after it arrives). A little later a second hung call, 7, is
  // asked for beside them with a short timeout: it ends the fresh process under the two calls already sent again.
  const { t, count } = make({ FAKE_MCP_DELAY_MS: "900", FAKE_MCP_HANG: "3,7" }, { concurrency: 3 });
  const run = (id, timeoutMs) => t.run({ argv: [...DESCRIBE, "--id", id], timeoutMs });
  await run("r-0", 20_000);
  const bystanders = [run("r-1", 20_000), run("r-3", 20_000)];
  const hung1 = await run("r-2", 300);
  await new Promise((r) => setTimeout(r, 100));
  const hung2 = await run("r-4", 300);
  const [a, b] = await Promise.all(bystanders);
  const rep = t.report();
  const after = await run("r-5", 20_000);
  await t.close();
  check(
    "overlap timeout twice: a call sent again and then caught by another call's timeout a second time comes back as a timeout (the caller's own rule for one applies), not as a failure with nothing said, and is not sent a third time",
    hung1.timedOut === true && hung2.timedOut === true && [a, b].every((r) => r.ok === false && r.timedOut === true && r.route === "process" && r.why === "timed out after 300ms" && r.stderr === "") &&
      rep.resent === 2 && rep.processStarts === 2 && count("mcp-call") === 1 + 3 + 2 + 1 + 1 && after.ok,
    { a, b, rep, calls: count("mcp-call") }
  );
}
// A process that exits with several calls in flight cannot say which it died
// of: each is sent again once. One in flight at a second death fails.
{
  const once = make({ FAKE_MCP_DELAY_MS: "300", FAKE_MCP_EXIT_ON: "3" }, { concurrency: 3 });
  await once.call("r-0");
  const got = await Promise.all(["r-1", "r-2", "r-3"].map((id) => once.call(id)));
  const rep = once.t.report();
  await once.t.close();
  check(
    "overlap exit: every call in flight when the process died is sent again once, and answers",
    got.every((r, k) => r.ok && dataOf(r)?.ruleId === ["r-1", "r-2", "r-3"][k]) && rep.resent === 3 && rep.processStarts === 2,
    { got: got.map((r) => r.why), rep }
  );
  const twice = make({ FAKE_MCP_DELAY_MS: "300", FAKE_MCP_EXIT_ON: "3,6" }, { concurrency: 3 });
  await twice.call("r-0");
  const got2 = await Promise.all(["r-1", "r-2", "r-3"].map((id) => twice.call(id)));
  const rep2 = twice.t.report();
  const next = await twice.call("r-4");
  await twice.t.close();
  check(
    "overlap exit: a call in flight when the process dies a SECOND time with others beside it runs once more as a CLI start of its own (review, 2026-12-19: one of them may crash every server), answers there, and is not sent to a third process",
    got2.every((r, k) => r.ok && r.route === "spawn" && dataOf(r)?.ruleId === ["r-1", "r-2", "r-3"][k]) && rep2.resent === 6 && twice.count("mcp-call") <= 1 + 3 + 3 + 1 && next.ok,
    { got2: got2.map((r) => [r.ok, r.route, r.why]), rep2 }
  );
  // One asset that crashes every CLI it reaches, beside healthy ones: only it fails, with its own crash text.
  const crasher = make({ FAKE_MCP_DELAY_MS: "300", FAKE_CRASH_ID: "r-2" }, { concurrency: 3 });
  await crasher.call("r-0");
  const got3 = await Promise.all(["r-1", "r-2", "r-3"].map((id) => crasher.call(id)));
  await crasher.t.close();
  check(
    "overlap exit: an asset whose call crashes every server it reaches fails ALONE, on a CLI start of its own with its own crash text; the calls in flight beside it are answered",
    got3[0].ok && got3[2].ok && dataOf(got3[0])?.ruleId === "r-1" && dataOf(got3[2])?.ruleId === "r-3" &&
      got3[1].ok === false && got3[1].route === "spawn" && /simulated CLI crash/.test(got3[1].why ?? ""),
    got3.map((r) => [r.ok, r.route, r.why])
  );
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

// Resolved once per transport (F-630): a thunk can cost a process of its own (`npm root -g`), so it is called for
// the first call that runs and never again, on either route, and its time is no part of a call's own length.
{
  const slow = (counter) => () => { counter.n++; Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 400); return [process.execPath, FAKE]; };
  const onSpawn = { n: 0 };
  const s = makeCliTransport({ cliArgv: slow(onSpawn), catalog: CATALOG, route: "spawn", env: { ...process.env } });
  const t0 = Date.now();
  const first = await s.run({ argv: [...DESCRIBE, "--id", "r-1"], timeoutMs: 20_000 });
  const firstWall = Date.now() - t0;
  const second = await s.run({ argv: [...DESCRIBE, "--id", "r-2"], timeoutMs: 20_000 });
  const third = await s.run({ argv: [...DESCRIBE, "--id", "r-3"], timeoutMs: 20_000 });
  await s.close();
  check("F-630 spawn route: three calls resolve the CLI once", first.ok && second.ok && third.ok && onSpawn.n === 1, { resolved: onSpawn.n });
  check("F-630 the resolution's time is not in the call's own length", first.ok && first.ms + 350 <= firstWall, { ms: first.ms, firstWall });
  const onProcess = { n: 0 };
  const log = join(ROOT, "resolve-once-route.log");
  const p = makeCliTransport({ cliArgv: slow(onProcess), catalog: CATALOG, env: { ...process.env, FAKE_CATALOG: CATALOG_FILE, FAKE_ROUTE_LOG: log } });
  const a = await p.run({ argv: [...DESCRIBE, "--id", "r-1"], timeoutMs: 20_000 });
  const b = await p.run({ argv: [...DESCRIBE, "--id", "r-2"], timeoutMs: 20_000 });
  const rep = p.report();
  await p.close();
  check("F-630 process route: the first call's spawn, the process start and a later call resolve the CLI once", a.ok && b.ok && rep.route === "process" && rep.processStarts === 1 && onProcess.n === 1, { resolved: onProcess.n, rep });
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
      `assertReadOnlyCommand({ matched: cmd, rest, argv, hooksDir: ${JSON.stringify(HOOKS)}, fail: (m) => { throw new Error(m); }, printable: String, isRead: isDescribeRead, shapeNoun: "a read", runsNoun: "reads" });`,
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
  // The overlap setting, beside the switch.
  const o = (value) => resolveCliOverlap({ env: value === undefined ? {} : { [CLI_OVERLAP_ENV]: value }, fail: failThrow });
  check("overlap setting: the variable is GS_SUPERADMIN_CLI_OVERLAP and the most is 4", CLI_OVERLAP_ENV === "GS_SUPERADMIN_CLI_OVERLAP" && CLI_OVERLAP_MAX === 4);
  check("overlap setting: unset or empty is the default, which is within the range", o(undefined) === CLI_OVERLAP_DEFAULT && o(" ") === CLI_OVERLAP_DEFAULT && CLI_OVERLAP_DEFAULT >= 1 && CLI_OVERLAP_DEFAULT <= CLI_OVERLAP_MAX);
  check("overlap setting: 1 to 4 are read as given", o("1") === 1 && o(" 3 ") === 3 && o("4") === 4);
  for (const bad of ["0", "5", "8", "-1", "2.5", "two", "1e0"]) {
    let said = null;
    try { o(bad); } catch (e) { said = e instanceof Refused ? e.message : null; }
    check(`overlap setting: ${bad} is refused by name, never read as a default or clamped`, said !== null && /GS_SUPERADMIN_CLI_OVERLAP must be a whole number from 1 to 4/.test(said), said);
  }
  // describe-batch's own setting (owner ruling R25): separate from the pull's, capped at 8.
  const d = (value) => resolveDescribeOverlap({ env: value === undefined ? {} : { [DESCRIBE_OVERLAP_ENV]: value }, fail: failThrow });
  check("describe overlap setting: the variable is GS_SUPERADMIN_DESCRIBE_OVERLAP, the most is 8, and the pull's variable does not set it",
    DESCRIBE_OVERLAP_ENV === "GS_SUPERADMIN_DESCRIBE_OVERLAP" && DESCRIBE_OVERLAP_MAX === 8 && resolveDescribeOverlap({ env: { [CLI_OVERLAP_ENV]: "1" }, fail: failThrow }) === DESCRIBE_OVERLAP_DEFAULT);
  check("describe overlap setting: unset or empty is the default, within the range; 1 to 8 are read as given",
    d(undefined) === DESCRIBE_OVERLAP_DEFAULT && d(" ") === DESCRIBE_OVERLAP_DEFAULT && DESCRIBE_OVERLAP_DEFAULT >= 1 && DESCRIBE_OVERLAP_DEFAULT <= 8 && d("1") === 1 && d(" 5 ") === 5 && d("8") === 8);
  for (const bad of ["0", "9", "-1", "2.5", "eight"]) {
    let said = null;
    try { d(bad); } catch (e) { said = e instanceof Refused ? e.message : null; }
    check(`describe overlap setting: ${bad} is refused by name, never read as a default or clamped`, said !== null && /GS_SUPERADMIN_DESCRIBE_OVERLAP must be a whole number from 1 to 8/.test(said), said);
  }
  check("the transport holds as many as a caller of either setting may ask (the larger cap)", TRANSPORT_OVERLAP_MAX === 8 && makeCliTransport({ cliArgv: ["node"], catalog: {}, concurrency: 8 }).concurrency === 8 && makeCliTransport({ cliArgv: ["node"], catalog: {}, concurrency: 20 }).concurrency === 8);
}

// ── The CLI's version check on REPEAT starts only (owner ruling R18; bus F-624 part 3) ──
// The fake logs, per CLI start, whether it made its version check (FAKE_VERSION_LOG), and can play an
// outdated CLI (FAKE_VERSION_BLOCK: a spawn refuses, a server only warns), both as CLI 1.0.14 does.
{
  const vlog = () => join(ROOT, `version-${++runN}.log`);
  const read = (f) => (existsSync(f) ? readFileSync(f, "utf8").split("\n").filter(Boolean) : []);
  {
    const f = vlog();
    const { t, call } = make({ FAKE_VERSION_LOG: f }, { route: "spawn" });
    const rs = [await call("r-1"), await call("r-2"), await call("r-3")];
    await t.close();
    check("version check (spawn route): the run's first CLI start makes the check; every start after one that ran past it skips it", rs.every((r) => r.ok) && isDeepStrictEqual(read(f), ["ran", "skipped", "skipped"]), read(f));
  }
  {
    const f = vlog();
    const { t, call } = make({ FAKE_VERSION_LOG: f, FAKE_MCP_HANG: "3" }, { route: "process" });
    const a = await call("r-1");
    const b = await call("r-2");
    const c = await call("r-3", 1500); // hangs: the server is ended
    const d = await call("r-4");       // a fresh server
    await t.close();
    check("version check (process route): the first call's spawn makes the check; the long-lived process and the one started after a timeout skip it",
      a.ok && b.ok && !c.ok && c.timedOut && d.ok && isDeepStrictEqual(read(f), ["ran", "skipped", "skipped"]) && t.report().processStarts === 2, read(f));
  }
  {
    const f = vlog();
    const { t, call } = make({ FAKE_VERSION_LOG: f, FAKE_VERSION_BLOCK: "1" }, { route: "spawn" });
    const rs = [await call("r-1"), await call("r-2")];
    await t.close();
    check("version check: an OUTDATED CLI refused on the first call is checked again on the next start (and refused again) — a run never gets past the block by retrying",
      rs.every((r) => !r.ok && /is older than the deployed NA server/.test(r.stderr)) && isDeepStrictEqual(read(f), ["ran", "ran"]), { stderr: rs.map((r) => r.stderr), log: read(f) });
  }
  {
    const f = vlog();
    const { t, call } = make({ FAKE_VERSION_LOG: f }, { route: "spawn" });
    const failed = await call("r-500");
    const next = await call("r-1");
    const after = await call("r-2");
    await t.close();
    check("version check: a first call that FAILS for another reason (a server error) proves nothing — the next start checks again, and skips only after one has run past it",
      !failed.ok && next.ok && after.ok && isDeepStrictEqual(read(f), ["ran", "ran", "skipped"]), read(f));
  }
  {
    const f = vlog();
    const { t, call } = make({ FAKE_VERSION_LOG: f, GS_SKIP_VERSION_CHECK: "1" }, { route: "spawn" });
    await call("r-1"); await call("r-2");
    await t.close();
    check("version check: a GS_SKIP_VERSION_CHECK the user set is theirs — the first start skips too, and the value is never overwritten", isDeepStrictEqual(read(f), ["skipped", "skipped"]), read(f));
  }
  {
    // Bus F-634 item 2: a line from the server with a pending call's id that is NOT a response (a request: it has a
    // method, and no result or error) settles nothing; the call takes the real answer that follows it.
    const { t, call } = make({ FAKE_MCP_NOISE: "1" }, { route: "process" });
    const a = await call("r-1");
    const b = await call("r-2");
    await t.close();
    check("F-634 (2) a server request carrying a pending call's id is not taken as its answer: both calls get their real answers on the process route",
      a.ok && b.ok && b.route === "process" && dataOf(b)?.ruleId === "r-2" && t.report().fellBack === false, [a.why, b.why, b.stdout.slice(0, 120)]);
  }
  {
    // Bus F-634 item 3: a timeout past what a Node timer holds is clamped, never fired at once.
    const { t, call } = make({}, { route: "process" });
    const a = await call("r-1", 2 ** 31 + 5);
    const b = await call("r-2", 2 ** 31 + 5);
    await t.close();
    check("F-634 (3): a --timeout-ms above 2^31-1 ms does not time every call out on arrival — both routes answer and the run keeps the process route",
      a.ok && b.ok && !b.timedOut && t.report().route === "process" && t.report().fellBack === false, [a.why, b.why, t.report()]);
  }
}

rmSync(ROOT, { recursive: true, force: true });
console.log(failures ? `\n${failures} cli-transport check(s) FAILED` : "\nAll cli-transport checks passed");
process.exit(failures ? 1 : 0);
