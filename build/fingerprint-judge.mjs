#!/usr/bin/env node
// ─────────────────────────────────────────────────────────────────────────────
// fingerprint-judge.mjs — the --if-changed fingerprint's LIVE JUDGE (bus F-611)
//
// describe-batch.mjs --if-changed skips an asset whose describe fingerprints
// the same as the one recorded at its last documented mark. The fingerprint is
// only as good as the payload is STABLE: any field that differs between two
// describes of an unchanged asset (a per-call request id, a timing, a list the
// server returns in no fixed order) makes every run re-document everything.
// That class recurs whenever a CLI release adds such a field, so this judge
// measures it against a real tenant instead of a list of known fields.
//
// For every domain of a workspace manifest that records a describe command, it
// samples entries from the inventory (no list calls) — documented or stale
// ones, else pending ones, never a failed one — and,
// per domain, in this order:
//
//   0. gate — runs the SHIPPED describe-batch.mjs with --limit 0 on a scratch
//      copy: its read-only catalog gate checks the recorded command and nothing
//      is spawned. A refused command stops the domain before any describe.
//   1. paths — describes each sampled asset back to back (--runs times) with
//      the domain's RECORDED describe command and reports every JSON path that
//      differed, array indices folded to [] and each tagged value | order |
//      presence ("order" = the same elements in another order). Paths and
//      types only: never a value.
//   2. if-changed — runs describe-batch.mjs twice with --if-changed on that
//      scratch copy (the sampled entries, fingerprints and doc paths removed).
//      Run 1 must document every sampled entry; run 2 must select and skip
//      every one. Both counts are describe-batch's own summary. Every domain
//      runs with --doc-mode raw: the fingerprint is taken from the describe
//      payload whatever the doc mode, and designer drilldowns would spend the
//      spawn budget without touching it.
//
// Read-only: every CLI call is the recorded describe command, run only after
// describe-batch's gate accepted it. Check which tenant is active
// (`gs-admin whoami`) before running it; use a sandbox. Writes only under the
// OS temp dir, removed at exit unless --keep.
//
// This is an INSTRUMENT, not a gate (needs a live tenant; build/sweep-twins.mjs
// is the precedent). It spawns the plugin's scripts rather than importing them
// (the build lane never reaches into the plugin — check-imports LAYERS).
//
// Run:  node build/fingerprint-judge.mjs --manifest <workspace>/<slug>/_manifest.json
//         [--domains a,b] [--per-domain 4] [--runs 2] [--paths-only] [--keep]
//         [--bin <path to the CLI's JS entry>]
// Exit: 0 at least one domain measured, and every measured domain passed its
//       gate, its describes and (unless --paths-only) both if-changed runs ·
//       1 otherwise, nothing measured included · 2 usage/setup.
// ─────────────────────────────────────────────────────────────────────────────
import { execSync, spawnSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { ROOT, readJsonFile } from "./lib.mjs";

const argv = process.argv.slice(2);
/** @param {string} name */
const opt = (name) => {
  const i = argv.indexOf(name);
  return i === -1 ? undefined : argv[i + 1];
};
/** @param {string} msg */
const usage = (msg) => {
  console.error(`fingerprint-judge: ${msg}`);
  process.exit(2);
};

const manifestArg = opt("--manifest");
if (!manifestArg) usage("--manifest <path to a workspace _manifest.json> is required");
const manifestPath = resolve(String(manifestArg));
if (!existsSync(manifestPath)) usage(`no manifest at ${manifestPath}`);
const perDomain = Number.parseInt(opt("--per-domain") ?? "4", 10);
const runs = Number.parseInt(opt("--runs") ?? "2", 10);
if (!(perDomain >= 1) || !(runs >= 2)) usage("--per-domain must be >= 1 and --runs >= 2");
const onlyDomains = opt("--domains")?.split(",").map((s) => s.trim()).filter(Boolean) ?? null;
const pathsOnly = argv.includes("--paths-only");
const keep = argv.includes("--keep");

// The CLI's JS entry, run with this node (no shell — {name} values are tenant
// text): --bin, else the package's own `bin` field (GS_ADMIN_PKG or the global
// npm root, as build/extract-catalog.mjs finds the package).
function resolveBin() {
  const explicit = opt("--bin");
  if (explicit) return resolve(explicit);
  const pkg = process.env.GS_ADMIN_PKG ?? join(execSync("npm root -g", { encoding: "utf8" }).trim(), "@gainsight", "gs-admin-cli");
  /** @type {any} */
  let bin = null;
  try { bin = readJsonFile(join(pkg, "package.json")).bin; } catch { /* reported below */ }
  const rel = typeof bin === "string" ? bin : bin && typeof bin === "object" ? (bin["gs-admin"] ?? Object.values(bin)[0]) : null;
  return typeof rel === "string" ? join(pkg, rel) : join(pkg, "bin", "gs-admin.js");
}
const BIN = resolveBin();
if (!existsSync(BIN)) usage(`gs-admin entry not found at ${BIN} (pass --bin or set GS_ADMIN_PKG)`);
const DESCRIBE_BATCH = join(ROOT, "plugins", "gs-superadmin", "scripts", "describe-batch.mjs");

/** @type {any} */
const manifest = readJsonFile(manifestPath); // BOM-tolerant (build/lib.mjs)
// The inventory is a map keyed "<domain>/<id>"; entries need not repeat the key.
const inventory = Object.entries(manifest.inventory ?? {}).map(([key, e]) => ({ ...e, key }));
const indexed = manifest.domains_indexed ?? {};

// Whitespace split, valid only for a template with no quote character — the
// caller refuses those (describe-batch parses quotes; this judge does not guess).
/** @param {string} template @param {any} entry */
function describeArgv(template, entry) {
  const tokens = template.trim().split(/\s+/);
  return tokens.slice(1).map((t) => (t === "{id}" ? String(entry.id) : t === "{name}" ? String(entry.name ?? "") : t));
}

/** @param {string[]} args */
function runCli(args) {
  const r = spawnSync(process.execPath, [BIN, ...args], { encoding: "utf8", maxBuffer: 1 << 28, timeout: 180000 });
  if (r.status !== 0) return { ok: false, why: `exit ${r.status ?? r.signal}: ${String(r.stderr || r.stdout).trim().split("\n")[0].slice(0, 160)}` };
  try {
    return { ok: true, payload: JSON.parse(r.stdout) };
  } catch {
    return { ok: false, why: "stdout is not JSON" };
  }
}

/** Sorted-key canonical JSON (for the order test only). @param {any} v @returns {string} */
const canonJson = (v) =>
  Array.isArray(v)
    ? "[" + v.map(canonJson).join(",") + "]"
    : v && typeof v === "object"
      ? "{" + Object.keys(v).sort().map((k) => JSON.stringify(k) + ":" + canonJson(v[k])).join(",") + "}"
      : JSON.stringify(v);

/**
 * Every path where a and b differ, into out (path → kind). Indices fold to [].
 * @param {any} a @param {any} b @param {string} p @param {Map<string,string>} out
 */
function diffPaths(a, b, p, out) {
  if (Array.isArray(a) && Array.isArray(b)) {
    if (canonJson(a) === canonJson(b)) return;
    if (a.length === b.length) {
      const sa = a.map(canonJson).sort(), sb = b.map(canonJson).sort();
      if (sa.every((x, i) => x === sb[i])) { out.set(p + "[]", "order"); return; }
    }
    for (let i = 0; i < Math.max(a.length, b.length); i++) {
      if (i >= a.length || i >= b.length) { out.set(p + "[]", "presence"); continue; }
      diffPaths(a[i], b[i], p + "[]", out);
    }
    return;
  }
  if (a && b && typeof a === "object" && typeof b === "object" && !Array.isArray(a) && !Array.isArray(b)) {
    for (const k of new Set([...Object.keys(a), ...Object.keys(b)])) {
      if (!Object.hasOwn(a, k) || !Object.hasOwn(b, k)) out.set(p + "." + k, "presence");
      else diffPaths(a[k], b[k], p + "." + k, out);
    }
    return;
  }
  if (canonJson(a) !== canonJson(b)) out.set(p, `value (${typeof a})`);
}

/** Deterministic spread sample over the entries sorted by key. @param {any[]} entries */
function sample(entries) {
  const sorted = [...entries].sort((x, y) => (x.key < y.key ? -1 : x.key > y.key ? 1 : 0));
  if (sorted.length <= perDomain) return sorted;
  const step = sorted.length / perDomain;
  return Array.from({ length: perDomain }, (_, i) => sorted[Math.floor(i * step)]);
}

/** @param {string} template @param {any[]} picked */
function measurePaths(template, picked) {
  /** @type {Map<string, {kind: string, entries: number}>} */
  const paths = new Map();
  let describes = 0;
  /** @type {string[]} */
  const failures = [];
  for (const entry of picked) {
    const args = describeArgv(template, entry);
    const results = [];
    for (let r = 0; r < runs; r++) {
      const res = runCli(args);
      describes++;
      if (!res.ok) { failures.push(res.why); break; }
      results.push(res.payload);
    }
    /** @type {Map<string,string>} */
    const seen = new Map();
    for (let r = 1; r < results.length; r++) diffPaths(results[0], results[r], "$", seen);
    for (const [p, kind] of seen) {
      const cur = paths.get(p);
      paths.set(p, { kind: cur && cur.kind !== kind ? `${cur.kind}|${kind}` : kind, entries: (cur?.entries ?? 0) + 1 });
    }
  }
  return { describes, failures, paths };
}

/** One describe-batch run on the scratch copy. @param {string} dir @param {string[]} args @param {number} limit */
function batch(dir, args, limit) {
  const res = spawnSync(process.execPath, [...args, "--limit", String(limit)], { cwd: dir, encoding: "utf8", maxBuffer: 1 << 28, timeout: 600000 });
  /** @type {any} */
  let s = null;
  try { s = JSON.parse(res.stdout); } catch { /* reported by the caller */ }
  return { s, why: `exit ${res.status ?? res.signal}: ${String(res.stderr).trim().split("\n").pop()?.slice(0, 200) ?? ""}` };
}

/** @param {string} domain @param {string} template @param {any[]} picked */
function measureDomain(domain, template, picked) {
  const dir = mkdtempSync(join(tmpdir(), "fp-judge-"));
  try {
    mkdirSync(join(dir, "ws"));
    const entries = picked.map((e) => {
      const c = { ...e, status: "documented" };
      delete c.fingerprint;
      delete c.doc_path;
      return c;
    });
    const scratch = { ...manifest, inventory: Object.fromEntries(entries.map((e) => [e.key, e])) };
    writeFileSync(join(dir, "ws", "_manifest.json"), JSON.stringify(scratch, null, 2));
    writeFileSync(join(dir, "keys.json"), JSON.stringify(entries.map((e) => e.key)));
    const args = [
      DESCRIBE_BATCH, "--manifest", "ws/_manifest.json", "--domain", domain, "--out-dir", `ws/${domain}`,
      "--statuses", "documented", "--if-changed", "--keys-file", "keys.json", "--bin", BIN, "--doc-mode", "raw",
    ];
    // 0. The shipped read-only gate decides before any describe is spawned.
    const gate = batch(dir, args, 0);
    if (!gate.s || gate.s.ok !== true) return { refused: `describe-batch refused the recorded command (${gate.why})` };
    const p = measurePaths(template, picked);
    if (pathsOnly) return { p, ic: null };
    const first = batch(dir, args, entries.length);
    if (!first.s) return { p, ic: { error: `describe-batch run 1 printed no summary (${first.why})` } };
    const second = batch(dir, args, entries.length);
    if (!second.s) return { p, ic: { error: `describe-batch run 2 printed no summary (${second.why})` } };
    const n = entries.length;
    const f = first.s, s = second.s;
    return {
      p,
      ic: {
        first: { selected: f.selected, documented: f.documented, failed: f.failed },
        second: { selected: s.selected, documented: s.documented, skippedUnchanged: s.skippedUnchanged, failed: s.failed },
        // Against the SAMPLE, not run 2's own selection: an entry run 1 failed
        // drops out of run 2's selection and must not read as a pass.
        pass: f.failed === 0 && f.documented === n && s.failed === 0 && s.selected === n && s.skippedUnchanged === n,
      },
    };
  } finally {
    if (keep) console.error(`  (kept ${dir})`);
    else rmSync(dir, { recursive: true, force: true });
  }
}

/** @type {any[]} */
const rows = [];
let allPass = true;
let measured = 0;
for (const [domain, rec] of Object.entries(indexed)) {
  const template = rec && typeof rec.describeCommand === "string" ? rec.describeCommand : null;
  if (onlyDomains && !onlyDomains.includes(domain)) continue;
  if (!template || !/\{(id|name)\}/.test(template)) continue; // no describe recorded (list-only domains)
  if (/["']/.test(template)) { rows.push({ domain, skipped: "the recorded command carries quotes; this judge does not parse them" }); allPass = false; continue; }
  const byName = template.includes("{name}");
  // Documented or stale entries first (most were described before; a
  // metadata stub was not), pending ones (real assets never documented) only
  // when a domain has none, failed ones (often gone from the tenant) never. An
  // asset the describe refuses shows as a describe failure and a FAIL — loud,
  // never a false pass. The row names the pool it sampled.
  const inDomain = inventory.filter((e) => e.domain === domain);
  const usable = inDomain.filter((e) => !byName || (typeof e.name === "string" && e.name !== ""));
  const read = usable.filter((e) => e.status === "documented" || e.status === "stale");
  const pool = read.length > 0 ? "documented or stale" : "pending";
  const entries = read.length > 0 ? read : usable.filter((e) => e.status === "pending");
  if (entries.length === 0) {
    // Counts, not a single cause: an entry can be failed, nameless or both.
    const failed = inDomain.filter((e) => e.status === "failed").length;
    const nameless = inDomain.length - usable.length;
    const why = inDomain.length === 0 ? "no inventory entries" : `of ${inDomain.length} entries, ${failed} failed${byName ? ` and ${nameless} have no name for the {name} command` : ""}`;
    rows.push({ domain, skipped: `no entry to sample: ${why}` });
    continue;
  }
  const picked = sample(entries);
  const t0 = Date.now();
  const m = measureDomain(domain, template, picked);
  if ("refused" in m) { rows.push({ domain, skipped: m.refused }); allPass = false; console.log(JSON.stringify(rows.at(-1))); continue; }
  measured++;
  const row = {
    domain,
    sampled: picked.length,
    pool,
    describes: m.p.describes,
    describeFailures: m.p.failures.length,
    paths: [...m.p.paths].map(([path, v]) => `${path} [${v.kind}; ${v.entries}/${picked.length}]`),
    ifChanged: m.ic,
    seconds: Math.round((Date.now() - t0) / 1000),
  };
  if (m.p.failures.length || (m.ic && ("error" in m.ic || !m.ic.pass))) allPass = false;
  rows.push(row);
  console.log(JSON.stringify(row));
}

console.log("\n| Domain | Sampled | Paths that differ between describes of an unchanged asset | --if-changed: run 1 documented, run 2 skipped |");
console.log("|---|---|---|---|");
for (const r of rows) {
  if ("skipped" in r) { console.log(`| ${r.domain} | 0 | (${r.skipped}) | — |`); continue; }
  const ic = r.ifChanged;
  const icCell = !ic ? "not run" : "error" in ic ? `error: ${ic.error}` : `${ic.first.documented}/${r.sampled}, ${ic.second.skippedUnchanged}/${r.sampled}${ic.first.failed || ic.second.failed ? ` (${ic.first.failed + ic.second.failed} failed)` : ""}${ic.pass ? "" : " FAIL"}`;
  console.log(`| ${r.domain} | ${r.sampled}${r.pool === "pending" ? " (pending)" : ""} | ${r.paths.join("<br>") || "none"}${r.describeFailures ? ` (${r.describeFailures} describe failure(s))` : ""} | ${icCell} |`);
}
if (measured === 0) {
  console.error("fingerprint-judge: no domain was measured — check --domains and that the manifest records describe commands with entries to sample");
  allPass = false;
}
// exitCode, never process.exit: the table above must flush (stdout-then-exit, F-356).
process.exitCode = allPass ? 0 : 1;
