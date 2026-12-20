#!/usr/bin/env node
// ─────────────────────────────────────────────────────────────────────────────
// schedule-check.mjs — a rule whose SCHEDULE changed is a changed rule (bus F-623)
//
// Owner ruling R14 of the one-process-describe program: a change in a rule's
// schedule counts as an edit once the schedule is captured. describe-batch
// records each rule's schedules answer fingerprint beside its content
// fingerprint (manifest schedule_fingerprint) when it documents the rule, and
// its --if-changed gate re-documents a rule whose schedule moved. But a refresh
// only describes rules a list made stale, and nothing on a rule's list row
// says its schedule changed. This pass closes that: it reads the schedule of
// every DOCUMENTED rule of the domain, compares the answer's fingerprint with
// the recorded one, and marks stale every rule whose schedule changed or was
// never recorded (documented before the plugin read schedules). The next
// documentation pass then re-describes exactly those, with their schedules.
//
//   node schedule-check.mjs --manifest <slug>/_manifest.json --domain <rules-domain>
//       [--limit N] [--timeout-ms 120000] [--bin <path-to-gs-admin-js>]
//
// Which rules: documented entries of the domain, never one marked absent (its
// schedules read answers "no schedule" for a deleted rule, F-638) and never a
// Power List (its doc says so; a Power List runs as a program's source, doc-lib
// POWER_LIST_RULE_TYPE). An entry whose doc is not readable is skipped and
// counted. Stale, pending and failed entries are left to the documentation pass,
// which reads their schedules with their describes. Read-only toward the
// tenant: one `re r schedules --id` per rule, gated by the shared read-only gate
// and sent through the shared CLI transport (its route switch and calls in
// flight, GS_SUPERADMIN_CLI_ROUTE and GS_SUPERADMIN_DESCRIBE_OVERLAP); the only
// write is one `manifest.mjs mark --keys-file … --status stale`.
//
// One stated limit: a rule deleted from the tenant answers the schedules read
// with an empty list (doc-lib ruleSchedulesFromPayload says so), so a deleted
// rule this pass reaches reads as a schedule change and is marked stale; its
// next describe then fails. Refresh runs the rules domain's `absent` marking
// first (step 3b-1), which takes every deleted rule out of this pass; only a
// refresh whose rules sweep did not reconcile leaves them in.
//
// Output: one JSON summary on stdout — { ok, domain, selected, leftUnchecked
// (eligible rules past --limit), checked,
// changed, notOnFile, unchanged, failed, failures, skipped: { powerList, noDoc },
// marked, aborted?, cliRoute }. A dead token stops the pass (aborted.reason
// "auth") and marks only what it measured before. Exit 0 on a completed or
// stopped pass; 1 on a usage or setup error.
//
// Zero dependencies — Node built-ins + doc-lib.
// ─────────────────────────────────────────────────────────────────────────────
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import {
  makeCliHelpers, readJsonFile, findWorkspaceCatalog, makeCommandResolver, assertReadOnlyCommand, isDescribeRead,
  resolveCliArgv, resolveCliRoute, resolveDescribeOverlap, makeCliTransport, isAuthDeath, canonicalFingerprint,
  parseDocJson, normalizeText, ruleSchedulesFromPayload, RULE_SCHEDULE_READS, POWER_LIST_RULE_TYPE,
} from "./doc-lib.mjs";

const here = dirname(fileURLToPath(import.meta.url));
const MANIFEST_SCRIPT = join(here, "manifest.mjs");
const argv = process.argv.slice(2);
const { opt, fail } = makeCliHelpers("schedule-check.mjs", argv);
const printable = (/** @type {unknown} */ v, /** @type {number} */ cap) => String(v).replace(/[^\x20-\x7E]/g, " ").replace(/\s+/g, " ").trim().slice(0, cap);

const manifestPath = opt("--manifest");
const domain = opt("--domain");
if (!manifestPath || !domain) fail("required: --manifest <slug>/_manifest.json --domain <rules-domain>");
const limitOpt = opt("--limit");
const limit = limitOpt === undefined ? Infinity : Number.parseInt(limitOpt, 10);
if (limitOpt !== undefined && (!Number.isFinite(limit) || limit < 0)) fail("--limit must be a non-negative integer");
const timeoutMs = Number.parseInt(opt("--timeout-ms", "120000"), 10);
if (!Number.isFinite(timeoutMs) || timeoutMs < 1000) fail("--timeout-ms must be ≥ 1000");

/** @type {*} */
let m;
try { m = readJsonFile(resolve(manifestPath)); } catch (e) { fail(`cannot read manifest ${manifestPath} (${/** @type {Error} */ (e)?.message ?? e})`); }
const stamp = m?.domains_indexed?.[domain];
const catalog = findWorkspaceCatalog(dirname(resolve(manifestPath)), join(here, "..", "reference", "catalog.json"));
if (!catalog) fail("no catalog found (workspace or bundled) — cannot verify the schedules read is read-only; refusing");
const resolver = makeCommandResolver(catalog);
// The domain must be the one documented from a rule describe: the schedules read
// is the sibling doc-lib's RULE_SCHEDULE_READS names for that command, and only that.
const describedWith = stamp && typeof stamp === "object" && typeof stamp.describeCommand === "string" ? resolver.resolveLine(stamp.describeCommand)?.path ?? null : null;
const read = describedWith !== null && Object.hasOwn(RULE_SCHEDULE_READS, describedWith) ? RULE_SCHEDULE_READS[describedWith] : null;
if (!read) fail(`domain ${domain} is not recorded from a rule describe (its describeCommand resolves to ${describedWith ?? "nothing"}) — the schedules check runs on the rules domain only`);
const pathTokens = read.path.split(" ");
const probe = ["--json", ...pathTokens, read.idFlag, "{id}"];
const res0 = resolver.resolveTokens(probe);
assertReadOnlyCommand({
  matched: res0.cmd, rest: res0.rest, argv: probe, hooksDir: join(here, "..", "hooks"), fail, printable,
  isRead: isDescribeRead, shapeNoun: "a describe-shaped read", runsNoun: "read-only describes",
});
const declared = new Set((Array.isArray(res0.cmd?.flags) ? res0.cmd.flags : []).map((/** @type {*} */ f) => String(f?.flag ?? "").split(/\s+/)[0]));
if (res0.cmd?.path !== read.path || !declared.has(read.idFlag))
  fail(`the catalog does not declare "${read.path} ${read.idFlag} <id>" as doc-lib's RULE_SCHEDULE_READS reads it — re-derive it at this CLI pin`);
const argvFor = (/** @type {string} */ id) => ["--json", ...pathTokens, read.idFlag, id];

// ── Select ───────────────────────────────────────────────────────────────────
/** @type {Array<{key: string, id: string, recorded: ?string}>} */
const selected = [];
const skipped = { powerList: 0, noDoc: 0 };
// A recorded doc_path is relative to the workspace root, the knowledge base's
// parent folder (T-2; doc-lib absentDocs reads it the same way), so the pass
// reads the same docs from whatever folder it is started in (review of S).
const workspaceRoot = dirname(dirname(resolve(manifestPath)));
// Eligible rules past --limit: not checked this run (the skill relays the count).
let leftUnchecked = 0;
for (const [key, e] of Object.entries(m.inventory ?? {})) {
  if (!e || e.domain !== domain || e.status !== "documented" || typeof e.absent_since === "string") continue;
  let ruleType;
  try {
    ruleType = parseDocJson(normalizeText(readFileSync(resolve(workspaceRoot, String(e.doc_path)), "utf8")))?.data?.ruleDetails?.ruleType;
  } catch { ruleType = undefined; }
  if (typeof e.doc_path !== "string" || ruleType === undefined) { skipped.noDoc++; continue; }
  if (ruleType === POWER_LIST_RULE_TYPE) { skipped.powerList++; continue; }
  if (selected.length >= limit) { leftUnchecked++; continue; }
  selected.push({ key, id: String(e.id), recorded: typeof e.schedule_fingerprint === "string" ? e.schedule_fingerprint.toLowerCase() : null });
}

// ── Check ────────────────────────────────────────────────────────────────────
const transport = makeCliTransport({
  cliArgv: () => resolveCliArgv({ binOpt: opt("--bin"), fail }),
  catalog, route: resolveCliRoute({ fail }), concurrency: resolveDescribeOverlap({ fail }),
});
/** @type {string[]} */
const toMark = [];
let checked = 0, changed = 0, notOnFile = 0, unchanged = 0;
/** @type {Array<{key: string, error: string}>} */
const failures = [];
/** @type {?{reason: string, lastError: string}} */
let aborted = null;
let next = 0;
const worker = async () => {
  while (!aborted && next < selected.length) {
    const s = selected[next++];
    await checkOne(s);
  }
};
/** @param {{key: string, id: string, recorded: ?string}} s */
const checkOne = async (s) => {
  {
    const r = await transport.run({ argv: argvFor(s.id), timeoutMs });
    if (aborted) return;
    if (!r.ok) {
      if (isAuthDeath(r)) { aborted = { reason: "auth", lastError: printable(r.why, 200) }; return; }
      failures.push({ key: s.key, error: printable(r.why, 200) });
      return;
    }
    let p = null;
    try { p = JSON.parse(r.stdout); } catch { /* refused just below */ }
    if (!p || !ruleSchedulesFromPayload(p, s.id)) { failures.push({ key: s.key, error: "schedules answer is not the shape read at the 1.0.14 adoption: re-derive doc-lib ruleSchedulesFromPayload" }); return; }
    checked++;
    const fp = canonicalFingerprint(p);
    if (s.recorded === null) { notOnFile++; toMark.push(s.key); }
    else if (s.recorded !== fp) { changed++; toMark.push(s.key); }
    else unchanged++;
  }
};
// The first call settles the route (the transport compares a spawn with the
// long-lived process); the rest overlap up to the setting once it is settled,
// one at a time on the spawn route (describe-batch's "Calls in flight" rule).
if (selected.length) {
  next = 1;
  await checkOne(selected[0]);
  const n = transport.report().route === "process" ? transport.concurrency : 1;
  await Promise.all(Array.from({ length: Math.max(1, n) }, worker));
}
await transport.close();
const route = transport.report();

// ── Mark ─────────────────────────────────────────────────────────────────────
let marked = 0;
if (toMark.length) {
  const tmp = resolve(dirname(resolve(manifestPath)), "..", ".gs-superadmin", "tmp");
  mkdirSync(tmp, { recursive: true });
  const keysFile = join(tmp, `schedule-check-${domain}.json`);
  writeFileSync(keysFile, JSON.stringify(toMark.sort()));
  const r = spawnSync(process.execPath, [MANIFEST_SCRIPT, "mark", "--manifest", manifestPath, "--keys-file", keysFile, "--status", "stale"], { encoding: "utf8" });
  if (r.status !== 0) fail(`manifest.mjs mark failed: ${r.stderr.trim() || `exit ${r.status}`}`);
  marked = JSON.parse(r.stdout).marked;
}
process.stdout.write(JSON.stringify({
  ok: true, domain, selected: selected.length, leftUnchecked, checked, changed, notOnFile, unchanged,
  failed: failures.length, failures, skipped, marked,
  ...(aborted ? { aborted } : {}),
  cliRoute: { requested: route.requested, ran: route.route, fellBack: route.fellBack, fallbackWhy: route.fallbackWhy, calls: route.calls },
}, null, 2) + "\n");
