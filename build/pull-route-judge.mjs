#!/usr/bin/env node
// ─────────────────────────────────────────────────────────────────────────────
// pull-route-judge.mjs — the engagement pull's routes, LIVE (AGENTS.md tenet 8)
//
// The engagement pull (plugins/gs-superadmin/scripts/engagement.mjs) makes its
// calls through one long-lived `gs-admin --mcp` process, several report runs
// in flight (GS_SUPERADMIN_CLI_OVERLAP), and can start the CLI once per call
// instead (GS_SUPERADMIN_CLI_ROUTE=spawn). The suites hold every way of running
// equal against a stand-in CLI. This judge holds them against a real tenant,
// and times them: it is also how the default number of calls in flight is
// chosen (measured on the finished code, never copied from a plan).
//
// What it does: the SAME pull, once per pass, through the shipped engine's own
// `run` verb — a closed window of whole months, the same day and pull stamp
// given to every pass, each pass in its own run directory of a SCRATCH
// workspace in the OS temp dir (no knowledge base: nothing of a real workspace
// is read but its catalog, and nothing is written outside the scratch folder).
// A pass is `spawn` (one CLI start per call) or a number, the calls in flight
// on the long-lived process. The first pass is the reference.
//
// The VERDICT: every pass finished, ran on the route it was asked for with no
// fallback and held the calls in flight it was asked for, and its snapshot
// equals the reference's — the whole file: the pull stamp and the day are
// given, so two pulls of an unchanged window are the same facts. The health
// SAMPLES a `--health` pull reads, and what is derived from them (the refusals
// grouped per program, the samples' bookkeeping, one caveat's detail), are
// reported instead of judged (why is said where `judged` is defined, below), and so is each
// run's own conduct (`honesty.calls`: calls answered, split and sent once more; bus F-626), printed on
// its own line with the retries' kinds. The health counts read
// a lookback that ends today, so with `--health` a busy tenant can move them
// between passes too. A snapshot that differs is the tenant's data moving between two
// passes (a closed window should not: run it again) or a route difference (it
// stays). The table gives each pass's wall-clock seconds and calls; read the
// times from a quiet machine, and run nothing else with `gs-admin` beside it.
//
// Read-only: every CLI call is the engine's, behind its own gate (report runs,
// schema reads, the program list, a program describe, whoami). Check which
// tenant is active first (`gs-admin whoami`); a login lasts an hour, and a
// token that runs out ends the run (exit 1, said). Prints counts, times and
// the NAMES of snapshot keys that differ: never a program name, an id, a URL
// or a value.
//
// This is an INSTRUMENT, not a gate (needs a live tenant; build/route-judge.mjs
// is the precedent). It spawns the plugin's script rather than importing it.
//
// Run:  node build/pull-route-judge.mjs --from YYYY-MM --to YYYY-MM
//         [--passes spawn,1,2,3,4] [--workspace <a workspace, for its catalog>]
//         [--bin <the CLI's JS entry>] [--keep] [--progress] [-- <more engine flags>]
//       --progress prints each pass's own progress lines under it (how long
//       the pull said was left, to read against what the pass then took)
//       e.g.  … --from 2026-09 --to 2026-10 -- --sent-since 2026-09-01 --health
// Exit: 0 every pass equal to the first · 1 a difference, a fallback, a stop,
//       or nothing measured · 2 usage/setup.
// ─────────────────────────────────────────────────────────────────────────────
import { spawnSync } from "node:child_process";
import { copyFileSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { isDeepStrictEqual } from "node:util";
import { ROOT } from "./lib.mjs";

const all = process.argv.slice(2);
const cut = all.indexOf("--");
const argv = cut < 0 ? all : all.slice(0, cut);
const engineFlags = cut < 0 ? [] : all.slice(cut + 1);
/** @param {string} name */
const opt = (name) => { const i = argv.indexOf(name); return i >= 0 && argv[i + 1] !== undefined ? argv[i + 1] : undefined; };
/** @param {string} msg @returns {never} */
const usage = (msg) => {
  console.error(`pull-route-judge: ${msg}`);
  console.error("usage: node build/pull-route-judge.mjs --from YYYY-MM --to YYYY-MM [--passes spawn,1,2,3,4] [--workspace <dir>] [--bin <gs-admin entry>] [--keep] [--progress] [-- <more engine flags>]");
  process.exit(2);
};

const from = opt("--from");
const to = opt("--to");
const isMonth = (/** @type {unknown} */ s) => typeof s === "string" && /^\d{4}-(0[1-9]|1[0-2])$/.test(s);
if (!isMonth(from) || !isMonth(to) || String(from) > String(to)) usage("--from and --to are whole months, YYYY-MM, in order");
const now = new Date();
const pad = (/** @type {number} */ n) => String(n).padStart(2, "0");
const thisMonth = `${now.getFullYear()}-${pad(now.getMonth() + 1)}`;
// A month still filling moves between two passes: the comparison would read the tenant's new sends as a difference.
if (String(to) >= thisMonth) usage(`--to must be a month that has ended (before ${thisMonth}): the passes are compared, and a month still filling moves between them`);
const passes = (opt("--passes") ?? "spawn,1,2,3,4").split(",").map((s) => s.trim()).filter(Boolean);
if (passes.length < 2 || !passes.every((p) => p === "spawn" || /^[1-4]$/.test(p))) usage("--passes is a comma list of two or more of: spawn, 1, 2, 3, 4");
const keep = argv.includes("--keep");

const ENGINE = join(ROOT, "plugins", "gs-superadmin", "scripts", "engagement.mjs");
const root = mkdtempSync(join(tmpdir(), "pull-route-judge-"));
const ws = join(root, "ws");
mkdirSync(join(ws, ".gs-superadmin"), { recursive: true });
// The gate and the tool calls resolve through the workspace's catalog when it has one (what a real pull there does).
const wsCatalog = opt("--workspace") ? join(resolve(String(opt("--workspace"))), ".gs-superadmin", "catalog.json") : null;
if (wsCatalog && existsSync(wsCatalog)) copyFileSync(wsCatalog, join(ws, ".gs-superadmin", "catalog.json"));
console.log(`pull-route-judge: commands are checked and planned from ${wsCatalog && existsSync(wsCatalog) ? "the workspace's catalog" : "the plugin's bundled catalog"}; scratch folder ${keep ? root : "(removed at the end)"}`);

const today = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
const pulledAt = `${today}T00:00:00+00:00`;

/**
 * The keys under which two snapshots differ, as paths of key NAMES, at most
 * `depth` deep (an array is one key; a value is never printed).
 * @param {*} a @param {*} b @param {string} path @param {number} depth @param {string[]} out
 */
function differingKeys(a, b, path, depth, out) {
  if (isDeepStrictEqual(a, b)) return;
  const plain = (/** @type {*} */ x) => x !== null && typeof x === "object" && !Array.isArray(x);
  if (depth === 0 || !plain(a) || !plain(b)) { out.push(path || "(the whole file)"); return; }
  for (const k of new Set([...Object.keys(a), ...Object.keys(b)])) differingKeys(a[k], b[k], path ? `${path}.${k}` : k, depth - 1, out);
}

// The failure samples (`--health`) are REPORTED, never judged row by row: a sample is one small page of a program's
// newest failures, and rows that share a timestamp fall either side of the page's edge from one call to the next.
// Measured 2026-12-13 on a sandbox: two passes of ONE route differed in the counts of 1 sample row of 125 and in
// nothing else. What is judged of them is which programs have a sample of which part; everything else in the
// snapshot is judged whole. To see the noise for a tenant, give one route twice (`--passes 4,4`).
/** @param {*} snap @returns {Array<*>} */
const sampleRowsOf = (snap) => (Array.isArray(snap?.facts?.health?.failureSamples) ? snap.facts.health.failureSamples : []);
// A run's own CONDUCT is reported, never judged (bus F-626): `honesty.calls` counts what the run did to get the
// facts (calls answered, split, sent once more after a timeout or a login re-read), not the facts. One pass whose
// reference retried one transient timeout read DIFFERS under it with every fact equal (P-V, 2026-12-13). Each
// pass's conduct is printed on its own line instead, with the retries' kinds read from the pull's own call lines.
/** @param {*} snap */
const withoutConduct = (snap) => (snap?.honesty && "calls" in snap.honesty ? { ...snap, honesty: { ...snap.honesty, calls: null } } : snap);
/** @param {*} raw the snapshot as written @returns {*} the snapshot as judged: whole, its conduct left out, and each sample row reduced to its part and program */
const judged = (raw) => {
  const snap = withoutConduct(raw);
  const health = snap?.facts?.health;
  if (!health || !sampleRowsOf(snap).length) return snap;
  const sampled = [...new Set(sampleRowsOf(snap).map((/** @type {*} */ r) => JSON.stringify([r.part, r.programId])))].sort();
  // What is DERIVED from the sample pages moves with them and is left out with them: the refusals grouped per
  // program (`entrySamples`), the samples' own bookkeeping under honesty, and the detail of the one caveat that
  // counts wordings no category matched. Measured 2026-12-13 on a production tenant: these differed between every
  // two passes, two passes of the long-lived process included, and nothing else in the snapshot did.
  return {
    ...snap,
    facts: { ...snap.facts, health: { ...health, failureSamples: sampled, ...("entrySamples" in health ? { entrySamples: null } : {}) } },
    honesty: snap.honesty?.health ? { ...snap.honesty, health: { ...snap.honesty.health, samples: null } } : snap.honesty,
    caveats: Array.isArray(snap.caveats) ? snap.caveats.map((/** @type {*} */ c) => (c?.id === "unclassified-wordings" ? { id: c.id } : c)) : snap.caveats,
  };
};
/** @type {string[]} */
const notes = [];
/** @type {string[]} each pass's own conduct, reported and not judged */
const conductNotes = [];
/** @type {Array<{pass: string, ok: boolean, why: string, seconds: number, made: number, ran: string, inFlight: number, starts: number, resent: number, retried: number, equal: ?boolean, differs: string[]}>} */
const rows = [];
/** @type {*} */
let reference = null;
let tokenDied = false;
for (const [i, pass] of passes.entries()) {
  const out = join(root, `snapshot-${i}.json`);
  /** @type {NodeJS.ProcessEnv} */
  const env = { ...process.env, GS_SUPERADMIN_CLI_ROUTE: pass === "spawn" ? "spawn" : "process", GS_SUPERADMIN_CLI_OVERLAP: pass === "spawn" ? "1" : pass };
  const t0 = Date.now();
  const r = spawnSync(process.execPath, [
    ENGINE, "run", "--workspace", ws, "--from", String(from), "--to", String(to), "--today", today, "--pulled-at", pulledAt,
    "--run", `judge-${i}`, "--out", out, ...(opt("--bin") ? ["--bin", String(opt("--bin"))] : []), ...engineFlags,
  ], { encoding: "utf8", env, maxBuffer: 64 * 1024 * 1024 });
  const seconds = Math.round((Date.now() - t0) / 100) / 10;
  /** @type {*} */
  let summary = null;
  try { summary = JSON.parse(r.stdout); } catch { /* said below */ }
  const cr = summary?.cliRoute ?? {};
  const wantRan = pass === "spawn" ? "spawn" : "process";
  const wantInFlight = pass === "spawn" ? 1 : Number(pass);
  let why = "";
  if (r.status !== 0 || summary?.status !== "ok") {
    why = summary?.status === "token-expired" ? "the login ran out" : `the pull did not finish (${summary?.status ?? `exit ${r.status}`}${summary?.failed?.length ? `, ${summary.failed.length} failed call(s)` : ""})`;
    if (summary?.status === "token-expired") tokenDied = true;
    if (!summary) console.error((r.stderr ?? "").split("\n").filter(Boolean).slice(-3).join("\n"));
  } else if (cr.ran !== wantRan || cr.fellBack) why = `asked for ${wantRan}, ran ${cr.ran}${cr.fellBack ? " after a fallback" : ""}`;
  else if (cr.overlap !== wantInFlight) why = `asked for ${wantInFlight} in flight, the summary says ${cr.overlap}`;
  /** @type {*} */
  let snap = null;
  if (!why) { try { snap = JSON.parse(readFileSync(out, "utf8")); } catch { why = "the snapshot was not written"; } }
  /** @type {?boolean} */
  let equal = null;
  /** @type {string[]} */
  const differs = [];
  let sampleRows = "";
  if (snap && reference === null) reference = snap;
  else if (snap) {
    equal = isDeepStrictEqual(judged(snap), judged(reference));
    if (!equal) { differingKeys(judged(snap), judged(reference), "", 3, differs); why = "the snapshot differs from the first pass's"; }
    const a = sampleRowsOf(snap);
    const b = sampleRowsOf(reference);
    const moved = a.filter((row, k) => !isDeepStrictEqual(row, b[k])).length + Math.abs(a.length - b.length);
    if (a.length || b.length) sampleRows = `${moved} of ${Math.max(a.length, b.length)} sample rows differ`;
  }
  if (sampleRows) notes.push(`pass ${pass}: ${sampleRows}`);
  // The retries' kinds, from the pull's one line per call (`<id> timed out: trying once more (<ms> ms)`): counted
  // by kind only, never the call's id. Read from this pass's stderr, so they are printed with or without --keep.
  /** @type {Record<string, number>} */
  const retryKinds = {};
  for (const l of (r.stderr ?? "").split("\n")) {
    const m = / (timed out|no answer|not found): trying once more \(/.exec(l) ?? (/the token reads live: trying once more/.test(l) ? [l, "the login read again"] : null);
    if (m) retryKinds[m[1]] = (retryKinds[m[1]] ?? 0) + 1;
  }
  const conduct = snap?.honesty?.calls ?? null;
  const retried = Number(conduct?.retried ?? summary?.calls?.retried ?? 0);
  if (retried || Object.keys(retryKinds).length) conductNotes.push(`pass ${pass}: ${retried} call(s) sent once more (${Object.entries(retryKinds).map(([k, n]) => `${k} ${n}`).join(", ") || "kind not said"})`);
  rows.push({ pass, ok: !why, why, seconds, made: summary?.calls?.made ?? 0, ran: cr.ran ?? "-", inFlight: cr.overlap ?? 0, starts: cr.processStarts ?? 0, resent: cr.resent ?? 0, retried, equal, differs });
  console.log(`pull-route-judge: pass ${pass}: ${why || "ok"} · ${seconds} s · ${summary?.calls?.made ?? 0} calls${retried ? ` · ${retried} retried` : ""}`);
  // The pull's own progress lines (counts and times only), to read its "left" against what the pass then took.
  if (argv.includes("--progress")) for (const l of (r.stderr ?? "").split("\n").filter((x) => / progress: \d+ of about /.test(x))) console.log(`    ${l.replace(/^engagement\.mjs: /, "")}`);
  if (tokenDied) break;
}

const cell = (/** @type {unknown} */ v, /** @type {number} */ w) => String(v).padEnd(w);
console.log("");
console.log(`${cell("Pass", 7)}${cell("Ran", 9)}${cell("In flight", 11)}${cell("Seconds", 9)}${cell("Calls", 7)}${cell("Starts", 8)}${cell("Sent again", 12)}Snapshot`);
for (const r of rows) {
  console.log(`${cell(r.pass, 7)}${cell(r.ran, 9)}${cell(r.inFlight, 11)}${cell(r.seconds, 9)}${cell(r.made, 7)}${cell(r.starts, 8)}${cell(r.resent, 12)}${r.equal === null ? (r.ok ? "the reference" : r.why) : r.equal ? "equal" : `DIFFERS under: ${r.differs.slice(0, 8).join(", ")}`}${r.ok || r.equal === false ? "" : ` (${r.why})`}`);
}
const first = rows[0];
if (first?.ok) for (const r of rows.slice(1)) if (r.ok && r.seconds > 0) console.log(`pull-route-judge: pass ${r.pass} took ${Math.round((r.seconds / first.seconds) * 100)}% of pass ${first.pass}'s time`);
if (notes.length) console.log(`pull-route-judge: failure samples, reported and not judged (a page of the newest rows; ties move between any two calls): ${notes.join("; ")}`);
if (conductNotes.length) console.log(`pull-route-judge: retries, reported and not judged (what a run did to get its facts, never a fact): ${conductNotes.join("; ")}`);
if (tokenDied) console.log("pull-route-judge: the login ran out; the passes after the last row were not run");

if (keep) console.error(`pull-route-judge: kept ${root}`);
else rmSync(root, { recursive: true, force: true });
const compared = rows.filter((r) => r.equal !== null).length;
if (!compared) console.error("pull-route-judge: nothing was compared");
const pass = compared > 0 && rows.length === passes.length && rows.every((r) => r.ok);
console.log(`pull-route-judge: ${pass ? "PASS" : "FAIL"}`);
// The exit code, never process.exit: stdout is asynchronous on a pipe and the table above must reach it (F-356).
process.exitCode = pass ? 0 : 1;
