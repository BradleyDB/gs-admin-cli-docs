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
// samples entries from the inventory (no list calls) and measures two things:
//
//   1. paths — describes each sampled asset back to back (--runs times) with
//      the domain's RECORDED describe command and reports every JSON path that
//      differed, array indices folded to [] and each tagged value | order |
//      presence ("order" = the same elements in another order). Paths and
//      types only: never a value.
//   2. if-changed — copies the sampled entries into a scratch manifest in the
//      OS temp dir and runs the SHIPPED describe-batch.mjs twice with
//      --if-changed. The second run must report every entry skippedUnchanged;
//      that count is the verdict, read from describe-batch's own summary.
//      Designer domains run with --doc-mode raw: the fingerprint is the same
//      template-describe call, and the drilldowns would spend the spawn
//      budget without touching it.
//
// Read-only: every CLI call is a recorded describe command, and describe-batch
// refuses a mutating one through its own read-only gate. Check which tenant is
// active (`gs-admin whoami`) before running it; use a sandbox. Writes only
// under the OS temp dir, removed at exit unless --keep.
//
// This is an INSTRUMENT, not a gate (needs a live tenant; build/sweep-twins.mjs
// is the precedent). It spawns the plugin's scripts rather than importing them
// (the build lane never reaches into the plugin — check-imports LAYERS).
//
// Run:  node build/fingerprint-judge.mjs --manifest <workspace>/<slug>/_manifest.json
//         [--domains a,b] [--per-domain 4] [--runs 2] [--paths-only] [--keep]
//         [--bin <path to gs-admin.js>]
// Exit: 0 every measured domain skipped every unchanged entry on the second
//       run · 1 at least one did not (or a describe failed) · 2 usage/setup.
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

// The CLI's JS entry, run with this node (no shell — {name} values are
// tenant text). Same resolution order as build/extract-catalog.mjs.
function resolveBin() {
  const explicit = opt("--bin");
  if (explicit) return resolve(explicit);
  const pkg = process.env.GS_ADMIN_PKG ?? join(execSync("npm root -g", { encoding: "utf8" }).trim(), "@gainsight", "gs-admin-cli");
  return join(pkg, "bin", "gs-admin.js");
}
const BIN = resolveBin();
if (!existsSync(BIN)) usage(`gs-admin entry not found at ${BIN} (pass --bin or set GS_ADMIN_PKG)`);
const DESCRIBE_BATCH = join(ROOT, "plugins", "gs-superadmin", "scripts", "describe-batch.mjs");

/** @type {any} */
const manifest = readJsonFile(manifestPath); // BOM-tolerant (build/lib.mjs)
// The inventory is a map keyed "<domain>/<id>"; entries need not repeat the key.
const inventory = Object.entries(manifest.inventory ?? {}).map(([key, e]) => ({ ...e, key }));
const indexed = manifest.domains_indexed ?? {};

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
      if (!(k in a) || !(k in b)) out.set(p + "." + k, "presence");
      else diffPaths(a[k], b[k], p + "." + k, out);
    }
    return;
  }
  if (canonJson(a) !== canonJson(b)) out.set(p, `value (${typeof a})`);
}

/** Deterministic spread sample over the domain's entries sorted by key. @param {any[]} entries */
function sample(entries) {
  const sorted = [...entries].sort((x, y) => (x.key < y.key ? -1 : x.key > y.key ? 1 : 0));
  if (sorted.length <= perDomain) return sorted;
  const step = sorted.length / perDomain;
  return Array.from({ length: perDomain }, (_, i) => sorted[Math.floor(i * step)]);
}

/** @param {string} domain @param {string} template @param {any[]} picked */
function measurePaths(domain, template, picked) {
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

/** @param {string} domain @param {any[]} picked */
function measureIfChanged(domain, picked) {
  const dir = mkdtempSync(join(tmpdir(), "fp-judge-"));
  try {
    const ws = join(dir, "ws");
    mkdirSync(ws);
    const entries = picked.map((e) => {
      const c = { ...e, status: "documented" };
      delete c.fingerprint;
      delete c.doc_path;
      return c;
    });
    const scratch = { ...manifest, inventory: Object.fromEntries(entries.map((e) => [e.key, e])) };
    writeFileSync(join(ws, "_manifest.json"), JSON.stringify(scratch, null, 2));
    writeFileSync(join(dir, "keys.json"), JSON.stringify(entries.map((e) => e.key)));
    const designer = /\bdd\s+(t|templates|d|designs)\s+describe\b/.test(String(indexed[domain].describeCommand));
    const args = [
      DESCRIBE_BATCH, "--manifest", "ws/_manifest.json", "--domain", domain, "--out-dir", `ws/${domain}`,
      "--limit", String(entries.length), "--statuses", "documented", "--if-changed", "--keys-file", "keys.json", "--bin", BIN,
      ...(designer ? ["--doc-mode", "raw"] : []),
    ];
    /** @type {any[]} */
    const summaries = [];
    for (let r = 0; r < 2; r++) {
      const res = spawnSync(process.execPath, args, { cwd: dir, encoding: "utf8", maxBuffer: 1 << 28, timeout: 600000 });
      let s = null;
      try { s = JSON.parse(res.stdout); } catch { /* reported below */ }
      if (!s) return { error: `describe-batch run ${r + 1} printed no summary (exit ${res.status}): ${String(res.stderr).trim().split("\n").pop()?.slice(0, 160)}` };
      summaries.push(s);
    }
    const [first, second] = summaries;
    return {
      designerAsRaw: designer,
      first: { selected: first.selected, documented: first.documented, failed: first.failed },
      second: { selected: second.selected, documented: second.documented, skippedUnchanged: second.skippedUnchanged, failed: second.failed },
      pass: second.failed === 0 && second.selected > 0 && second.skippedUnchanged === second.selected,
    };
  } finally {
    if (keep) console.error(`  (kept ${dir})`);
    else rmSync(dir, { recursive: true, force: true });
  }
}

const rows = [];
let allPass = true;
for (const [domain, rec] of Object.entries(indexed)) {
  const template = rec && typeof rec.describeCommand === "string" ? rec.describeCommand : null;
  if (onlyDomains && !onlyDomains.includes(domain)) continue;
  if (!template || !/\{(id|name)\}/.test(template)) continue; // no describe recorded (connectors list-only etc.)
  const entries = inventory.filter((e) => /** @type {any} */ (e).domain === domain);
  if (entries.length === 0) { rows.push({ domain, skipped: "no inventory entries" }); continue; }
  const picked = sample(entries);
  const t0 = Date.now();
  const p = measurePaths(domain, template, picked);
  const ic = pathsOnly ? null : measureIfChanged(domain, picked);
  const row = {
    domain,
    sampled: picked.length,
    describes: p.describes,
    describeFailures: p.failures.length,
    paths: [...p.paths].map(([path, v]) => `${path} [${v.kind}; ${v.entries}/${picked.length}]`),
    ifChanged: ic,
    seconds: Math.round((Date.now() - t0) / 1000),
  };
  if (p.failures.length || (ic && ("error" in ic || !ic.pass))) allPass = false;
  rows.push(row);
  console.log(JSON.stringify(row));
}

console.log("\n| Domain | Sampled | Paths that differ between describes of an unchanged asset | --if-changed run 2 skipped |");
console.log("|---|---|---|---|");
for (const r of rows) {
  if ("skipped" in r) { console.log(`| ${r.domain} | 0 | (${r.skipped}) | — |`); continue; }
  const ic = r.ifChanged;
  const icCell = !ic ? "not run" : "error" in ic ? `error: ${ic.error}` : `${ic.second.skippedUnchanged}/${ic.second.selected}${ic.second.failed ? ` (${ic.second.failed} failed)` : ""}${ic.designerAsRaw ? " (raw mode)" : ""}`;
  console.log(`| ${r.domain} | ${r.sampled} | ${r.paths.join("<br>") || "none"}${r.describeFailures ? ` (${r.describeFailures} describe failure(s))` : ""} | ${icCell} |`);
}
// exitCode, never process.exit: the table above must flush (stdout-then-exit, F-356).
process.exitCode = pathsOnly ? (rows.some((r) => "describeFailures" in r && r.describeFailures) ? 1 : 0) : allPass ? 0 : 1;
