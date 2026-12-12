#!/usr/bin/env node
// ─────────────────────────────────────────────────────────────────────────────
// route-judge.mjs — the describe routes' LIVE JUDGE (AGENTS.md tenet 8)
//
// describe-batch.mjs runs its describes through ONE long-lived `gs-admin --mcp`
// process by default and can start the CLI once per describe instead
// (GS_SUPERADMIN_CLI_ROUTE=spawn). The suites hold the two routes equal against
// a fake CLI. This judge holds them against a real tenant, which is where a CLI
// release that changes the stdio server, a tool's arguments or a result's
// shape would show. Three modes, each over a SCRATCH copy of a workspace
// manifest in the OS temp dir (the workspace itself is only read, once):
//
//   (default) sample — for every domain that records a describe command, the
//     first --sample entries are documented twice by the SHIPPED
//     describe-batch.mjs, once per route, each from its own scratch copy with
//     that domain's entries set back to pending. The VERDICT reads what the
//     two runs marked: the same entries, each with the same status, depth,
//     doc_path and FINGERPRINT (describe-batch's own, which leaves out the
//     fields that change on every describe of an unchanged asset), the same
//     doc file names, and the process run on the process route with no
//     fallback, with at least one mark compared. A designer-mode domain
//     documents ONE entry per route, under a call budget large enough for the
//     entry to finish (an unfinished entry is not marked, and only a mark is
//     compared). A domain whose recorded command the process cannot carry at
//     all reads "n/a", never FAIL.
//     The doc TEXT is compared too, and reported, never judged: two describes
//     of one unchanged asset already differ there (a report's duration and key
//     order, a program's nextRowId), so the row counts the docs equal as
//     written, equal as a set of lines, and different, and names the KEYS of
//     the differing lines (never a value). Read those: per-call keys are the
//     tenant's noise; an asset's own content there, with fingerprints still
//     equal, would be a fingerprint that covers too little. A fingerprint that
//     differs is the asset changing between the two runs (a scheduled rule
//     that ran: re-run the domain) or a route difference (it stays on a
//     re-run). A key can be a tenant's own field name: read the row before
//     quoting it anywhere public.
//   --full — a whole deep ingest on the route the environment asks for (the
//     default, the long-lived process): every entry of every describable
//     domain set back to pending, then describe-batch re-invoked in chunks of
//     --chunk until it reports nothing more, as the setup skill's loop does.
//     Prints the pace per domain and what every summary's cliRoute said. A
//     domain that leaves an entry FAILED fails its row: an asset gone from the
//     tenant fails on either route, so run that domain again with
//     GS_SUPERADMIN_CLI_ROUTE=spawn and compare the counts.
//     Designer-mode domains (priced per call, minutes per entry) run for
//     --designer-minutes each and report how far they got; 0 means no limit.
//   --kill-check — starts one run, kills describe-batch hard while the
//     long-lived process is answering, and looks for a leftover CLI process,
//     a manifest lock, and docs on disk the manifest does not mark.
//
// Read-only: every CLI call is describe-batch's, behind its own gate. Check
// which tenant is active (`gs-admin whoami`) first. A token that dies mid-run
// ends the run (exit 1, said on the last line); start with enough of it left.
// Prints counts and times only: never an asset name, an id or a URL.
//
// This is an INSTRUMENT, not a gate (needs a live tenant;
// build/fingerprint-judge.mjs is the precedent). It spawns the plugin's
// scripts rather than importing them (check-imports LAYERS).
//
// Run:  node build/route-judge.mjs --manifest <workspace>/<slug>/_manifest.json
//         [--domains a,b] [--sample 20] [--keep] [--bin <the CLI's JS entry>]
//       … --full [--chunk 100] [--designer-minutes 10]
//       … --kill-check [--domains <one single-call domain>]
// Exit: 0 the mode's verdict passed · 1 it did not (a route difference, a
//       fallback, an abort, a leftover process), nothing measured included ·
//       2 usage/setup.
// ─────────────────────────────────────────────────────────────────────────────
import { spawn, spawnSync } from "node:child_process";
import { copyFileSync, existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { ROOT, readJsonFile } from "./lib.mjs";

const argv = process.argv.slice(2);
/** @param {string} name */
const opt = (name) => {
  const i = argv.indexOf(name);
  return i === -1 ? undefined : argv[i + 1];
};
/** @param {string} msg @returns {never} */
const usage = (msg) => {
  console.error(`route-judge: ${msg}`);
  process.exit(2);
};
/** @param {string} name @param {string} dflt @param {number} min */
const intOpt = (name, dflt, min) => {
  const n = Number.parseInt(opt(name) ?? dflt, 10);
  if (!(n >= min)) usage(`${name} must be a whole number >= ${min}`);
  return n;
};

const manifestArg = opt("--manifest");
if (!manifestArg) usage("--manifest <path to a workspace _manifest.json> is required");
const manifestPath = resolve(String(manifestArg));
if (!existsSync(manifestPath)) usage(`no manifest at ${manifestPath}`);
const full = argv.includes("--full");
const killCheck = argv.includes("--kill-check");
if (full && killCheck) usage("--full and --kill-check are two modes; pass one");
const sampleN = intOpt("--sample", "20", 2);
const chunk = intOpt("--chunk", "100", 1);
const designerMinutes = intOpt("--designer-minutes", "10", 0);
const onlyDomains = opt("--domains")?.split(",").map((s) => s.trim()).filter(Boolean) ?? null;
const keep = argv.includes("--keep");
const binArgs = opt("--bin") ? ["--bin", resolve(String(opt("--bin")))] : [];

const SCRIPTS = join(ROOT, "plugins", "gs-superadmin", "scripts");
const DESCRIBE_BATCH = join(SCRIPTS, "describe-batch.mjs");
const ROUTE_ENV = "GS_SUPERADMIN_CLI_ROUTE";
// describe-batch's call budget for the ONE designer entry a sample documents
// per route: enough for the entry to finish (a design measured about 54 calls).
const SAMPLE_DESIGNER_BUDGET = 200;
const MANIFEST = join("ws", "_manifest.json");

/** @type {any} */
const manifest = readJsonFile(manifestPath); // BOM-tolerant (build/lib.mjs)
const indexed = manifest.domains_indexed ?? {};
/** @type {string[]} */
const domains = [];
for (const [domain, rec] of Object.entries(indexed)) {
  if (onlyDomains && !onlyDomains.includes(domain)) continue;
  // A describe recipe carries a placeholder; a list-only domain records none (or the word "none").
  if (!rec || typeof rec.describeCommand !== "string" || !/\{(id|name)\}/.test(rec.describeCommand)) continue;
  if (!Object.values(manifest.inventory ?? {}).some((/** @type {any} */ e) => e.domain === domain)) continue;
  domains.push(domain);
}
if (domains.length === 0) usage("no domain to measure — check --domains and that the manifest records describe commands with inventory");

// The catalog describe-batch plans its tool calls from is the WORKSPACE's
// (`.gs-superadmin/catalog.json` above the manifest), the plugin's bundled one
// only when a workspace has none. The scratch copies get the same file, so the
// judge measures the catalog the workspace's own runs use.
/** @returns {?string} */
function workspaceCatalog() {
  let dir = dirname(manifestPath);
  for (;;) {
    const p = join(dir, ".gs-superadmin", "catalog.json");
    if (existsSync(p)) return p;
    const up = dirname(dir);
    if (up === dir) return null;
    dir = up;
  }
}
const WS_CATALOG = workspaceCatalog();
console.log(`route-judge: tool calls are planned from ${WS_CATALOG ? "the workspace's catalog (.gs-superadmin/catalog.json)" : "the plugin's bundled catalog (the manifest has no workspace catalog above it)"}`);

const root = mkdtempSync(join(tmpdir(), "route-judge-"));
/** A scratch workspace holding the manifest with `only`'s entries pending. @param {string} name @param {string[]} only */
function scratch(name, only) {
  const dir = join(root, name);
  mkdirSync(join(dir, "ws"), { recursive: true });
  if (WS_CATALOG) {
    mkdirSync(join(dir, ".gs-superadmin"));
    copyFileSync(WS_CATALOG, join(dir, ".gs-superadmin", "catalog.json"));
  }
  /** @type {any} */
  const copy = JSON.parse(JSON.stringify(manifest));
  let reset = 0;
  for (const e of Object.values(copy.inventory)) {
    if (!only.includes(e.domain)) continue;
    e.status = "pending";
    delete e.fingerprint;
    delete e.doc_path;
    delete e.error;
    reset++;
  }
  writeFileSync(join(dir, MANIFEST), JSON.stringify(copy, null, 2) + "\n");
  return { dir, reset };
}

/** @param {string} dir @param {string} domain @param {number} limit @param {?string} route @param {string[]} [extra] */
const batchArgs = (dir, domain, limit, route, extra = []) => ({
  args: [DESCRIBE_BATCH, "--manifest", MANIFEST, "--domain", domain, "--out-dir", join("ws", domain), "--limit", String(limit), ...extra, ...binArgs],
  options: { cwd: dir, env: route ? { ...process.env, [ROUTE_ENV]: route } : process.env },
});

/** One describe-batch run. @param {string} dir @param {string} domain @param {number} limit @param {?string} route @param {string[]} [extra] */
function batch(dir, domain, limit, route, extra = []) {
  const { args, options } = batchArgs(dir, domain, limit, route, extra);
  const t0 = Date.now();
  const res = spawnSync(process.execPath, args, { ...options, encoding: "utf8", maxBuffer: 1 << 28, timeout: 30 * 60000 });
  /** @type {any} */
  let s = null;
  try { s = JSON.parse(res.stdout); } catch { /* reported by the caller */ }
  // The last stderr line, with anything URL-shaped removed: a refusal names no asset, a CLI error may name the tenant.
  const last = String(res.stderr).trim().split("\n").pop()?.replace(/https?:\/\/\S+/g, "<url>").slice(0, 200) ?? "";
  return { s, ms: Date.now() - t0, why: `exit ${res.status ?? res.signal}: ${last}` };
}

/** What a summary's cliRoute said, without the fallback's text. @param {any} s */
const routeOf = (s) => {
  const c = s?.cliRoute ?? {};
  return { requested: c.requested ?? null, ran: c.ran ?? null, fellBack: c.fellBack === true, calls: c.calls ?? null, processStarts: c.processStarts ?? null };
};
/** @param {any} s */
const cutOff = (s) => s?.budgetExhausted === true || s?.drilldowns?.budgetExhausted === true;

// What may differ between two describes of unchanged content: clocks and
// per-call ids. Line order is compared apart (see the header).
/** @param {string} text */
const settle = (text) =>
  text.replace(/\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(?:\.\d+)?Z/g, "<when>")
    .replace(/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/gi, "<uuid>");
/** @param {string} text */
const sortedLines = (text) => settle(text).split("\n").map((l) => l.replace(/,\s*$/, "")).sort().join("\n");
/**
 * The JSON key names of the lines two docs do not share — the key, never the
 * value. The two runs are minutes apart on a live tenant, so an asset can
 * change between them (a scheduled rule that ran: its last-run and next-run
 * keys); the names let a reader tell that from a route difference.
 * @param {string} a @param {string} b @returns {string[]}
 */
function keysOfDifferingLines(a, b) {
  const lines = (/** @type {string} */ t) => settle(t).split("\n").map((l) => l.replace(/,\s*$/, ""));
  const la = lines(a), lb = lines(b);
  const sa = new Set(la), sb = new Set(lb);
  const keys = new Set();
  for (const l of [...la.filter((x) => !sb.has(x)), ...lb.filter((x) => !sa.has(x))]) {
    const m = /^\s*"([A-Za-z_][A-Za-z0-9_]*)":/.exec(l);
    keys.add(m ? m[1] : "(a line with no key)");
  }
  return [...keys];
}
/** @param {string} dir @param {string} domain @returns {Map<string, string>} */
function docsOf(dir, domain) {
  const d = join(dir, "ws", domain);
  return new Map((existsSync(d) ? readdirSync(d).filter((f) => f.endsWith(".md")).sort() : []).map((f) => [f, readFileSync(join(d, f), "utf8")]));
}
/** @param {string} dir @param {string} domain @returns {Map<string, any>} */
function marksOf(dir, domain) {
  /** @type {any} */
  const m = readJsonFile(join(dir, MANIFEST));
  return new Map(Object.entries(m.inventory).filter(([, e]) => e.domain === domain && e.status !== "pending"));
}

let pass = true;
let measured = 0;
/** @type {any[]} */
const rows = [];
/** @param {any} row @param {boolean} ok @param {string} [label] */
const record = (row, ok, label) => {
  if (!ok) pass = false;
  rows.push({ ...row, verdict: label ?? (ok ? "pass" : "FAIL") });
  console.log(JSON.stringify(rows.at(-1)));
};

// ── sample: both routes over the same entries ────────────────────────────────
function runSample() {
  for (const domain of domains) {
    const a = scratch(`${domain}--spawn`, [domain]);
    const b = scratch(`${domain}--process`, [domain]);
    const gate = batch(a.dir, domain, 0, "spawn");
    if (!gate.s || gate.s.ok !== true) { record({ domain, skipped: `describe-batch refused the recorded command (${gate.why})` }, false); continue; }
    const designer = gate.s.docMode === "designer";
    const limit = designer ? 1 : sampleN;
    // One designer entry must COMPLETE on both routes to be marked, and only a
    // mark is compared: the default call budget cuts an entry off mid-way.
    const extra = designer ? ["--spawn-budget", String(SAMPLE_DESIGNER_BUDGET)] : [];
    const bySpawn = batch(a.dir, domain, limit, "spawn", extra);
    const byProcess = bySpawn.s ? batch(b.dir, domain, limit, "process", extra) : null;
    if (!bySpawn.s || !byProcess?.s) { record({ domain, error: `a run printed no summary (${(bySpawn.s ? byProcess : bySpawn)?.why})` }, false); continue; }
    const sp = bySpawn.s, pr = byProcess.s;
    // A recorded command the process cannot carry (a one-off --base-url, an
    // array-typed flag) is a CLI start per call on BOTH runs, by plan: there
    // is no second route to compare, and that is not a failure.
    if (pr.selected > 0 && !pr.aborted && pr.cliRoute?.ran === null && (pr.cliRoute?.calls?.process ?? 0) === 0 && (pr.cliRoute?.calls?.spawn ?? 0) > 0) {
      record({ domain, skipped: "not applicable: the process route cannot carry this domain's recorded command, so every call is a CLI start on either setting" }, true, "n/a");
      continue;
    }
    measured++;
    const docsA = docsOf(a.dir, domain), docsB = docsOf(b.dir, domain);
    let equal = 0, equalReordered = 0, differ = 0, unpaired = 0;
    /** @type {Set<string>} */
    const differingKeys = new Set();
    for (const [name, text] of docsA) {
      const other = docsB.get(name);
      if (other === undefined) unpaired++;
      else if (settle(text) === settle(other)) equal++;
      else if (sortedLines(text) === sortedLines(other)) equalReordered++;
      else {
        differ++;
        for (const k of keysOfDifferingLines(text, other)) differingKeys.add(k);
      }
    }
    for (const name of docsB.keys()) if (!docsA.has(name)) unpaired++;
    const marksA = marksOf(a.dir, domain), marksB = marksOf(b.dir, domain);
    let marksEqual = 0, marksDiffer = 0;
    for (const [key, e] of marksA) {
      const o = marksB.get(key);
      if (o && ["status", "depth", "doc_path", "fingerprint"].every((f) => o[f] === e[f])) marksEqual++;
      else marksDiffer++;
    }
    for (const key of marksB.keys()) if (!marksA.has(key)) marksDiffer++;
    const rp = routeOf(pr);
    const calls = (/** @type {any} */ s) => (s.cliRoute?.calls?.spawn ?? 0) + (s.cliRoute?.calls?.process ?? 0);
    const ok =
      sp.selected > 0 && sp.selected === pr.selected && sp.documented === pr.documented && sp.failed === pr.failed &&
      !sp.aborted && !pr.aborted && unpaired === 0 && marksDiffer === 0 && marksA.size > 0 && docsA.size > 0 &&
      rp.ran === "process" && !rp.fellBack && sp.cliRoute?.ran === "spawn";
    record({
      domain, docMode: gate.s.docMode,
      spawn: { selected: sp.selected, documented: sp.documented, failed: sp.failed, aborted: sp.aborted?.reason ?? null, seconds: +(bySpawn.ms / 1000).toFixed(1), calls: calls(sp) },
      process: { selected: pr.selected, documented: pr.documented, failed: pr.failed, aborted: pr.aborted?.reason ?? null, seconds: +(byProcess.ms / 1000).toFixed(1), calls: calls(pr) - 1, route: rp },
      docs: { compared: docsA.size, onOneRouteOnly: unpaired, equal, equalInAnotherLineOrder: equalReordered, differ, keysOfDifferingLines: [...differingKeys].sort().slice(0, 12) },
      marks: { compared: marksA.size, equal: marksEqual, differ: marksDiffer },
    }, ok);
    if (sp.aborted?.reason === "auth" || pr.aborted?.reason === "auth") { console.log("route-judge: the token died; the remaining domains were not measured"); pass = false; break; }
  }
  console.log("\n| Domain | Entries | Spawn route | Process route | Doc text: equal + equal as a set of lines + different | Marks and fingerprints equal | Verdict |");
  console.log("|---|---|---|---|---|---|---|");
  for (const r of rows) {
    if (!r.spawn) { console.log(`| ${r.domain} | 0 | (${r.skipped ?? r.error}) | — | — | — | ${r.verdict} |`); continue; }
    console.log(`| ${r.domain} | ${r.spawn.selected} | ${r.spawn.seconds} s, ${r.spawn.calls} calls | ${r.process.seconds} s, ${r.process.calls} calls, ran ${r.process.route.ran}${r.process.route.fellBack ? " (FELL BACK)" : ""} | ${r.docs.equal} + ${r.docs.equalInAnotherLineOrder} + ${r.docs.differ} of ${r.docs.compared}${r.docs.differ ? ` (keys: ${r.docs.keysOfDifferingLines.join(", ")})` : ""} | ${r.marks.equal}/${r.marks.compared} | ${r.verdict} |`);
  }
}

// ── full: one deep ingest on the route the environment asks for ─────────────
function runFull() {
  const ws = scratch("full", domains);
  console.log(`route-judge: ${ws.reset} entries in ${domains.length} domains set back to pending in a scratch copy`);
  let tokenDied = false;
  for (const domain of domains) {
    if (tokenDied) break;
    const gate = batch(ws.dir, domain, 0, null);
    if (!gate.s || gate.s.ok !== true) { record({ domain, skipped: `describe-batch refused the recorded command (${gate.why})` }, false); continue; }
    const designer = gate.s.docMode === "designer";
    const total = gate.s.domainProgress?.total ?? null;
    const t0 = Date.now();
    // `ran`: every cliRoute.ran the domain's summaries reported, in first-seen order (F-618) — a rollback or
    // fallback run otherwise reads the same as a process run in the table. null (a run that made no call, or
    // whose command the process cannot carry) prints as "none".
    const d = { invocations: 0, documented: 0, calls: 0, ms: 0, slowestMs: 0, slowestPerAssetMs: 0, processStarts: 0, fellBack: 0, notOnRequested: 0, ran: /** @type {string[]} */ ([]) };
    /** @type {string} */
    let ended = "complete";
    for (;;) {
      if (designer && designerMinutes > 0 && Date.now() - t0 > designerMinutes * 60000) { ended = `stopped at --designer-minutes ${designerMinutes}`; break; }
      const r = batch(ws.dir, domain, designer ? 2 : chunk, null);
      if (!r.s) { ended = `a run printed no summary (${r.why})`; break; }
      const s = r.s, c = routeOf(s);
      d.invocations++; d.ms += r.ms; d.documented += s.documented ?? 0;
      d.calls += (c.calls?.spawn ?? 0) + (c.calls?.process ?? 0) - (c.ran === "process" ? 1 : 0);
      d.processStarts += c.processStarts ?? 0;
      d.slowestMs = Math.max(d.slowestMs, r.ms);
      if (s.documented > 0) d.slowestPerAssetMs = Math.max(d.slowestPerAssetMs, r.ms / s.documented);
      if (c.fellBack) d.fellBack++;
      if (c.ran !== null && c.ran !== c.requested) d.notOnRequested++;
      if (!d.ran.includes(c.ran ?? "none")) d.ran.push(c.ran ?? "none");
      if (s.aborted?.reason === "auth") { ended = "the token died"; tokenDied = true; break; }
      if (s.aborted) { ended = `aborted: ${s.aborted.reason}`; break; }
      if (s.selected > 0 && s.documented === 0 && !cutOff(s)) { ended = "complete (only failed entries are left)"; break; }
      if (!s.moreRemaining || s.selected === 0) break;
    }
    measured++;
    const timeBoxed = ended.startsWith("stopped at --designer-minutes");
    // The entries the run left FAILED, read from the scratch manifest (a
    // summary counts one invocation). Any left fails the row: an asset gone
    // from the tenant fails on either route, a route fault only on one, and
    // the reader tells them apart by running that domain again by spawn.
    const failedLeft = [...marksOf(ws.dir, domain).values()].filter((e) => e.status === "failed").length;
    const ok = (ended.startsWith("complete") || timeBoxed) && d.fellBack === 0 && d.notOnRequested === 0 && d.documented > 0 && failedLeft === 0;
    record({
      domain, docMode: gate.s.docMode, entries: total, documented: d.documented, failedAtEnd: failedLeft, ended,
      invocations: d.invocations, minutes: +(d.ms / 60000).toFixed(1), calls: d.calls,
      secondsPerAsset: d.documented ? +(d.ms / 1000 / d.documented).toFixed(2) : null,
      secondsPerCall: d.calls ? +(d.ms / 1000 / d.calls).toFixed(2) : null,
      slowestChunkSecondsPerAsset: +(d.slowestPerAssetMs / 1000).toFixed(2), slowestInvocationSeconds: +(d.slowestMs / 1000).toFixed(0),
      processStarts: d.processStarts, runsThatFellBack: d.fellBack, ran: d.ran,
    }, ok);
  }
  console.log("\n| Domain | Documented / entries (left failed) | Minutes | Invocations | s per asset (slowest chunk) | s per call | Ran | Fell back | Ended | Verdict |");
  console.log("|---|---|---|---|---|---|---|---|---|---|");
  for (const r of rows) {
    if (r.skipped) { console.log(`| ${r.domain} | — | — | — | — | — | — | — | ${r.skipped} | ${r.verdict} |`); continue; }
    console.log(`| ${r.domain} | ${r.documented} / ${r.entries} (${r.failedAtEnd}) | ${r.minutes} | ${r.invocations} | ${r.secondsPerAsset} (${r.slowestChunkSecondsPerAsset}) | ${r.secondsPerCall} | ${r.ran.join(", ") || "—"} | ${r.runsThatFellBack} | ${r.ended} | ${r.verdict} |`);
  }
  if (tokenDied) console.log("route-judge: the token died; the domains after the last row were not run");
}

// ── kill-check: a hard kill leaves no CLI process, no lock, at most one unmarked doc ──
/** Every process as { pid, ppid, cmd }. */
function processes() {
  if (process.platform === "win32") {
    const r = spawnSync("powershell", ["-NoProfile", "-Command", "Get-CimInstance Win32_Process -Filter \"Name='node.exe'\" | Select-Object ProcessId,ParentProcessId,CommandLine | ConvertTo-Json -Compress"], { encoding: "utf8" });
    /** @type {any} */
    let parsed = [];
    try { parsed = JSON.parse(r.stdout || "[]"); } catch { /* none readable */ }
    return (Array.isArray(parsed) ? parsed : [parsed]).map((/** @type {any} */ p) => ({ pid: Number(p.ProcessId), ppid: Number(p.ParentProcessId), cmd: String(p.CommandLine ?? "") }));
  }
  const r = spawnSync("ps", ["-eo", "pid=,ppid=,args="], { encoding: "utf8" });
  return String(r.stdout).split("\n").map((l) => /^\s*(\d+)\s+(\d+)\s+(.*)$/.exec(l)).filter(Boolean).map((m) => ({ pid: Number(m?.[1]), ppid: Number(m?.[2]), cmd: String(m?.[3]) }));
}
/** @param {number} ms */
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
/** @param {{cmd: string}} p */
const isServer = (p) => /\s--mcp(\s|$)/.test(p.cmd);

async function runKillCheck() {
  const domain = domains[0];
  const ws = scratch("kill", [domain]);
  const { args, options } = batchArgs(ws.dir, domain, 60, "process");
  const child = spawn(process.execPath, args, { ...options, stdio: "ignore" });
  const out = join(ws.dir, "ws", domain);
  const docCount = () => (existsSync(out) ? readdirSync(out).filter((f) => f.endsWith(".md")).length : 0);
  /** @type {?{pid: number}} */
  let server = null;
  for (let i = 0; i < 80 && !server && child.exitCode === null; i++) {
    await sleep(500);
    server = processes().find((p) => isServer(p) && p.ppid === child.pid) ?? null;
  }
  for (let i = 0; i < 80 && docCount() < 6 && child.exitCode === null; i++) await sleep(250);
  const docsAtKill = docCount();
  const ranOut = child.exitCode !== null;
  if (!ranOut) {
    if (process.platform === "win32") spawnSync("taskkill", ["/F", "/PID", String(child.pid)]);
    else child.kill("SIGKILL");
  }
  await sleep(5000);
  const serverAlive = server ? processes().some((p) => p.pid === server?.pid && isServer(p)) : null;
  const locks = readdirSync(join(ws.dir, "ws")).filter((f) => f.endsWith(".lock")).length;
  const docs = docCount();
  const marked = [...marksOf(ws.dir, domain).values()].filter((e) => e.status === "documented").length;
  measured++;
  const ok = !ranOut && server !== null && docsAtKill >= 1 && serverAlive === false && locks === 0 && docs - marked >= 0 && docs - marked <= 1;
  record({ domain, killedMidRun: !ranOut, serverSeen: server !== null, docsAtKill, serverAliveFiveSecondsAfter: serverAlive, manifestLocksLeft: locks, docsOnDisk: docs, documentedMarks: marked }, ok);
}

try {
  if (killCheck) await runKillCheck();
  else if (full) runFull();
  else runSample();
} finally {
  if (keep) console.error(`route-judge: kept ${root}`);
  else rmSync(root, { recursive: true, force: true, maxRetries: 3, retryDelay: 200 });
}
if (measured === 0) {
  console.error("route-judge: nothing was measured");
  pass = false;
}
console.log(`route-judge: ${pass ? "PASS" : "FAIL"}`);
// exitCode, never process.exit: the table above must flush (stdout-then-exit, F-356).
process.exitCode = pass ? 0 : 1;
