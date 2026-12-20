#!/usr/bin/env node
// ─────────────────────────────────────────────────────────────────────────────
// engagement.mjs (test) — fixtures for scripts/engagement.mjs (ENG-1, ENG-2).
//
// The subject is driven two ways over ONE fictional tenant
// (test/fixtures/engagement/acme-tenant.mjs, whose answer() reproduces the
// server behaviours measured on CLI 1.0.10):
//   - in process, through the transport seam, for everything about WHICH calls
//     are made and what reduce does with the answers;
//   - as a real process with the fake CLI behind --bin, for what is about the
//     PROCESS: exit codes, resume across invocations, one call at a time.
//
// Expectations are derived independently (R-10): the ORACLE below counts the
// fixture's rows directly, with no query, no paging and no reducer, and the
// snapshot must equal it. A reducer bug and a fixture bug would have to agree
// to pass.
//
// Every pitfall the plan lists and every fact the spike recorded has a check
// named for it here; LEDGER at the foot maps each to its label, and the suite
// fails when a ledger label matches no check that ran.
//
// `--write-golden` regenerates test/fixtures/engagement/snapshot-acme.json
// (the fixture snapshot the contract pin also reads) instead of comparing it.
//
// Run:  node plugins/gs-superadmin/test/engagement.mjs
// Zero dependencies — Node built-ins only.
// ─────────────────────────────────────────────────────────────────────────────
import { readFileSync, writeFileSync, existsSync, mkdirSync, readdirSync, renameSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { isDeepStrictEqual } from "node:util";
import { makeTempDir, removeTempDir, writeFiles, runNode } from "../../../test/rig.mjs";
import { STEP_REMAINDER,
  fetchEngagement, reduceEngagement, reduceWithStore, loadRun, resolveParams, makeGate, parseWhoami, parseSentSince, parseIdList,
  expectedCalls, classifyFailure, classifyLink, readLinkClicks, parseUnsubscribeLink, validateQuery, buildQuery, splitUnit, selectAccounts, selectAccountsAcross, parseAccountListFlag, LOW_CADENCE_MAX_RATIO, LOW_CADENCE_MIN_DELIVERED, decideClickState,
  monthsBetween, ENGAGEMENT_READ_PATHS, joEngagementAdapter, readFailureReasons, healthDayWindow, HEALTH_PARTS, pickSchedule, isOneRunWindow, schemaFlags, NO_SCHEDULE,
  SAMPLES_PER_PROGRAM, SAMPLE_PROGRAM_CAP, SAMPLE_PAGE, MAX_PAGES, sampleTargets, matchCategory,
  templatesReferenced, templateGap, templateContentOf, TEMPLATE_GAP_LIST_FILE, TEMPLATE_GAP_STALE_FILE, TEMPLATE_GAP_KEYS_FILE,
  resolveAccountParams, reduceAccountTimeline, loadAccountRun, parseLast, accountResolutionText, reconcileWithDashboard,
  rankFromStore, accountStoreText, decodeAccountStore, sharedSecondsTable, pullSpeedup, UNPRICED_FAMILY_SECONDS, CALL_SECONDS,
} from "../scripts/engagement.mjs";
import { readLinkTracking, CLI_OVERLAP_DEFAULT, describeSpeedup, DESCRIBE_OVERLAP_DEFAULT } from "../scripts/doc-lib.mjs";
// What describe-batch's calls a plan proposes cost: `n` one-at-a-time seconds over its measured speedup at its default
// (this suite sets no GS_SUPERADMIN_DESCRIBE_OVERLAP), within each figure's rounding (review, 2026-12-19).
const atDescribePace = (/** @type {number} */ seconds, /** @type {number} */ got) => Math.abs(got - seconds / describeSpeedup(DESCRIBE_OVERLAP_DEFAULT)) < 0.01 + seconds / 300;
import { buildReport } from "../scripts/engagement-report.mjs";
// The T-10 read floor and the tables the adapter counts with live in the query
// module (ENG-4); the adapter imports them, and so does this suite.
import {
  openSnapshot, readClicked, clickAvailability, programClickAvailability, accountAvailability, readResponses,
  NON_CONTENT_LINK_RULES, SEND_MEASURES, T10_SCHEMA_VERSION, MASK_RULES, MASK_PROTECTED, MASK_MAX_LENGTH, maskMessage, healthAvailability, programHealth, HEALTH_LISTS, judgeHealth, dueDaysBefore, cronLastDue, validateCategories, FAILURE_CATEGORIES, STEP_FAILURE_CATEGORIES, QUIET_DUE_DAYS_DEFAULT, caveatText, FAILURE_KINDS, kindOf,
  LINK_READINGS, templateAvailability, reasonText,
} from "../scripts/engagement-query.mjs";
import { buildTenant, answer, applyFaults, kbFiles, templatePayload, TEMPLATES_DOMAIN, FAULT_TEXT, OWN_SITE_UNSUBSCRIBE, BOUNCE_REASONS, FAILURE_REASONS, NULL_EMAIL_REASON, NULL_EMAIL_REASONS, UNKNOWN_REASON, UNKNOWN_STEP_REASON, FIXTURE_BOUNCE_CATEGORIES, FIXTURE_BOUNCE_KIND_CATEGORY, ACCOUNT_INDUSTRIES, DUPLICATE_NAME, QUIET_ACCOUNT, HOSTILE_ACCOUNT_NAME } from "./fixtures/engagement/acme-tenant.mjs";

const HERE = dirname(fileURLToPath(import.meta.url));
const PLUGIN = join(HERE, "..");
const ENGINE = join(PLUGIN, "scripts", "engagement.mjs");
const FAKE = join(HERE, "fixtures", "engagement", "fake-gs-admin.mjs");
const GOLDEN = join(HERE, "fixtures", "engagement", "snapshot-acme.json");
const CATALOG = JSON.parse(readFileSync(join(PLUGIN, "reference", "catalog.json"), "utf8"));
const GATE = makeGate({ catalog: CATALOG, hooksDir: join(PLUGIN, "hooks") });
const WRITE_GOLDEN = process.argv.includes("--write-golden");

let failures = 0;
const ran = [];
/** Whether calling fn throws an error whose message matches re. */
const throwsMsg = (fn, re) => {
  try { fn(); return false; } catch (e) { return re.test(e instanceof Error ? e.message : String(e)); }
};
function check(label, cond, detail) {
  ran.push(label);
  console.log(`${cond ? "PASS" : "FAIL"}  ${label}`);
  if (!cond) {
    failures++;
    if (detail !== undefined) console.log(`      ${JSON.stringify(detail)?.slice(0, 1200)}`);
  }
}

const ROOT = makeTempDir("gs-superadmin-engagement");
const KB_DIR = join(ROOT, "kb", "acme-prod");
writeFiles(join(ROOT, "kb"), kbFiles("acme-prod"));
// The same KB with the cadence variant's four programs documented (HLT-1 S3b).
const KB_CADENCE = join(ROOT, "kb-cadence", "acme-prod");
writeFiles(join(ROOT, "kb-cadence"), kbFiles("acme-prod", { cadence: true }));
// The same KB with the signals variant's six programs documented too (HLT-1 F-491).
const KB_SIGNALS = join(ROOT, "kb-signals", "acme-prod");
writeFiles(join(ROOT, "kb-signals"), kbFiles("acme-prod", { cadence: true, signals: true }));
// A copy that a narrow refresh will move between a plan and its run (F-491, redesigned): p-undoc's doc lands later.
const KB_STAMP = join(ROOT, "kb-stamp", "acme-prod");
writeFiles(join(ROOT, "kb-stamp"), kbFiles("acme-prod", { cadence: true, signals: true }));
let runSeq = 0;
// Small selection numbers so the fixture's twelve accounts overflow them and
// the "all other accounts" row has something in it. The account grain is ON
// for the suite's pulls (the adapter's own default is off; its block is below).
const ACC = { busiest: 3, lowEngagement: 2, mostBounces: 2, lowEngagementMinDelivered: 4, pull: true };
// Health facts are ON for the suite's pulls, with the FICTIONAL category list (the shipped one is empty until V2).
const HEALTH = { pull: true, categories: { bounceReasons: FIXTURE_BOUNCE_CATEGORIES } };
const TODAY = "2026-09-15";
const PULLED_AT = "2026-09-15T09:00:00-07:00";

// The account store a pull writes beside its snapshot (F-548) rides on the snapshot object here, out of sight of
// JSON and of deep-equality (a non-enumerable symbol): a later pull given that snapshot (or copyOf it) as its previous
// gets its store with it, as a dashboard's refresh reads the store beside the latest snapshot file.
const STORE = Symbol("account store");
const withStore = (snapshot, store) => (snapshot && typeof snapshot === "object" ? Object.defineProperty(snapshot, STORE, { value: store ?? null, enumerable: false, configurable: true }) : snapshot);
const storeOf = (snapshot) => snapshot?.[STORE] ?? null;
/**
 * The template fetches a stand-in CLI answered, from its own log (argv.jsonl under `state`, from line `from` on), as
 * command lines: either spelling of the path (`jo email template` on a CLI start, `jo e template` on a tool call,
 * which the catalog's short path spells), and never the one call the long-lived process answers a second time (the
 * run's first call, compared: the stand-in marks it `compare`).
 */
const templateFetches = (state, from = 0) => readFileSync(join(state, "argv.jsonl"), "utf8").split("\n").filter(Boolean).slice(from).map((l) => JSON.parse(l)).filter((x) => !x.compare).map((x) => x.argv.join(" ")).filter((a) => / (?:email|e) template --id /.test(a));
/** `list.map(f)` for an asynchronous `f`, one item after another (a pull at a time, in the list's order). */
const mapSeq = async (list, f) => { const out = []; for (let i = 0; i < list.length; i++) out.push(await f(list[i], i)); return out; };
/** A deep copy of a snapshot that keeps its store (the suite's JSON copies, which drop the symbol, go through here). */
const copyOf = (s) => withStore(JSON.parse(JSON.stringify(s)), storeOf(s));
/**
 * One pull through the in-process transport. Returns everything a check may want.
 * @param {{variant?: *, raw?: *, faults?: Array<*>, previous?: *, previousStore?: *, kb?: boolean|string, phase?: "all"|"plan", runDir?: ?string, now?: () => number, gate?: (argv: string[]) => ?string, linkSettings?: *, overlap?: number, delayMs?: number, slow?: ?{match: string, ms: number}, saidMs?: ?number, dropAfter?: ?number}} [opts]
 *   kb: true for the suite's KB, or a KB directory; overlap and delayMs: how many calls the transport holds in
 *   flight, and how long after it was asked for each answer lands (one at a time and at once, unless given)
 */
async function pull({ variant = {}, raw = {}, faults = [], previous = null, previousStore = storeOf(previous), kb = false, phase = "all", runDir = null, now, gate = GATE, linkSettings = null, overlap = 1, delayMs = 0, slow = null, saidMs = null, dropAfter = null } = {}) {
  const tenant = buildTenant(variant);
  const dir = runDir ?? join(ROOT, `run-${++runSeq}`);
  const argv = [];
  const progress = [];
  const progressLines = [];
  const counts = {};
  // `overlap` more than 1 with a `delayMs`: the transport holds that many calls in flight (each answer lands
  // delayMs after it was asked for), and `flight.most` is the most it ever held. One at a time otherwise, as a
  // plain function, exactly as before the pull could overlap.
  const flight = { now: 0, most: 0, asked: 0, mostAfterDrop: 0 };
  const answerOf = (req) => {
    argv.push(req.argv);
    let r = applyFaults(faults, counts, req.argv);
    let warn = "";
    if (r?.warn) { warn = r.stderr; r = null; }
    r ??= answer(req.argv, tenant);
    return { ok: r.status === 0, status: r.status, stdout: r.stdout, stderr: [warn, r.stderr].filter(Boolean).join("\n"), timedOut: false, ms: saidMs ?? delayMs };
  };
  const transport = {
    name: "fake",
    // `dropAfter`: the transport holds `overlap` calls in flight until it has been asked for that many calls, and one
    // from then on (a run that falls back to one CLI start per call inside a batch). `flight.mostAfterDrop` is the
    // most it then held among calls asked for once the ones in flight at the drop had landed.
    get concurrency() { return dropAfter != null && flight.asked >= dropAfter ? 1 : overlap; },
    run(req) {
      if (!(delayMs > 0)) return answerOf(req);
      flight.asked++;
      flight.most = Math.max(flight.most, ++flight.now);
      if (dropAfter != null && flight.asked > dropAfter + overlap) flight.mostAfterDrop = Math.max(flight.mostAfterDrop, flight.now);
      const r = answerOf(req);
      // `slow`: the calls whose command line holds its `match` land that much later, so answers land out of the plan's order.
      const ms = slow && req.argv.join(" ").includes(slow.match) ? slow.ms : delayMs;
      return new Promise((done) => setTimeout(() => { flight.now--; done(r); }, ms));
    },
  };
  // Health facts are ON for the suite's pulls, like the account grain (the adapter's own default is off; its block is with the health checks).
  const params = resolveParams({ today: TODAY, pulledAt: PULLED_AT, internalDomains: ["acme.com"], pageSize: 400, accounts: ACC, health: HEALTH, ...raw });
  mkdirSync(dir, { recursive: true });
  if (!existsSync(join(dir, "run.json"))) writeFileSync(join(dir, "run.json"), JSON.stringify({ params }));
  let summary = null;
  let error = null;
  try {
    summary = await fetchEngagement({ params, runDir: dir, transport, gate, kbDir: kb === true ? KB_DIR : kb || null, previous, previousStore, phase, now, onCall: (line) => progress.push(line), onProgress: (p, line) => progressLines.push({ p, line }) });
  } catch (e) {
    error = e;
  }
  let snapshot = null;
  let input = null;
  if (summary?.status === "ok" && phase === "all") {
    input = loadRun(dir, { previous, previousStore, linkSettings, cliVersion: "fixture", pluginVersion: "fixture" });
    const reduced = reduceWithStore(input);
    snapshot = withStore(reduced.snapshot, reduced.store);
  }
  return { tenant, params, summary, error, snapshot, store: storeOf(snapshot), input, argv, progress, progressLines, flight, runDir: dir };
}

// ── The oracle: straight counts over the fixture's rows ──────────────────────
const isInternal = (email) => email.endsWith("@acme.com");
const blank = () => ({ sent: 0, delivered: 0, bounced: 0, rejected: 0, unsubscribed: 0, spamComplaints: 0, failed: 0, opened: 0, clicked: 0 });
function oracle(tenant, snapshot) {
  const months = new Set(snapshot.dimensions.months);
  const programs = new Set(snapshot.dimensions.programs.map((p) => p.id));
  const inScope = (r) => r.Source === "Advanced Outreach" && r.AddressType === "To" && months.has(r.ExecutedDate.slice(0, 7)) && programs.has(r.SourceId);
  const rows = tenant.tables.email_log_v2.filter(inScope);
  const tally = (keyOf) => {
    const out = new Map();
    for (const r of rows) {
      const k = keyOf(r).join("|");
      const m = out.get(k) ?? blank();
      m.sent++;
      if (r.IsSent === "YES" && r.IsBounced !== "YES") m.delivered++;
      if (r.IsBounced === "YES") m.bounced++;
      if (r.IsRejected === "YES") m.rejected++;
      if (r.IsUnsubscribed === "YES") m.unsubscribed++;
      if (r.IsSpam === "YES") m.spamComplaints++;
      // One failure per attempt, whichever of the two flags it carries (or both).
      if (r.IsBounced === "YES" || r.IsRejected === "YES") m.failed++;
      if (r.IsOpened === "YES") m.opened++;
      if (r._contentClick) m.clicked++;
      out.set(k, m);
    }
    return out;
  };
  const cls = (r) => (isInternal(r.LowerCaseEmailId) ? "internal" : "external");
  const distinct = (list, f) => new Set(list.map(f).filter((v) => v != null)).size;
  const uniques = new Map();
  for (const p of programs) {
    const mine = rows.filter((r) => r.SourceId === p);
    const ext = mine.filter((r) => !r.LowerCaseEmailId.includes("@acme.com"));
    uniques.set(p, { people: distinct(mine, (r) => r.GsPersonId), accounts: distinct(mine, (r) => r.GsCompanyId), extPeople: distinct(ext, (r) => r.GsPersonId), extAccounts: distinct(ext, (r) => r.GsCompanyId) });
  }
  return {
    rows,
    byTemplate: tally((r) => [r.SourceId, r.EmailTemplateId, r.ExecutedDate.slice(0, 7), cls(r)]),
    byAccount: tally((r) => [r.SourceId, r.GsCompanyId, r.ExecutedDate.slice(0, 7), cls(r)]),
    byProgramMonth: tally((r) => [r.SourceId, r.ExecutedDate.slice(0, 7)]),
    uniques,
    // The programs an account has in-scope sends on, straight from the rows (S5: a kept account has rows on every one).
    accountPrograms: (key) => [...new Set(rows.filter((r) => r.GsCompanyId === key).map((r) => r.SourceId))],
  };
}
const factMap = (rows, keyOf) => {
  const out = new Map();
  for (const r of rows) {
    const k = keyOf(r).join("|");
    const m = out.get(k) ?? blank();
    for (const x of SEND_MEASURES) m[x] += r[x];
    out.set(k, m);
  }
  return out;
};
const sameMap = (a, b) => isDeepStrictEqual([...a].sort(), [...b].sort());
const diffMap = (a, b) => [...new Set([...a.keys(), ...b.keys()])].filter((k) => !isDeepStrictEqual(a.get(k), b.get(k))).slice(0, 4).map((k) => ({ k, got: a.get(k), want: b.get(k) }));
// Where two values first differ, for a failing whole-snapshot comparison's detail.
const firstDiff = (a, b, path = "") => {
  if (isDeepStrictEqual(a, b)) return null;
  if (a && b && typeof a === "object" && typeof b === "object") for (const k of new Set([...Object.keys(a), ...Object.keys(b)])) { const d = firstDiff(a[k], b[k], `${path}/${k}`); if (d) return d; }
  return { path, left: a, right: b };
};
// Splits among the calls that feed the fact tables (a health call may split too; its cost is not what the estimate's split pricing is about).
const factSplits = (run) => readFileSync(join(run.runDir, "fetch-log.jsonl"), "utf8").split("\n").filter(Boolean).map((l) => JSON.parse(l)).filter((r) => (r.truncated || r.status === "split") && !String(r.family).startsWith("health-")).length;
const rpRuns = (argv) => argv.filter((a) => a.includes("rp") && a.includes("run"));
const flag = (a, name) => a[a.indexOf(name) + 1];
const parsed = (a) => ({
  object: flag(a, "--object"),
  show: JSON.parse(flag(a, "--show-fields")),
  group: a.includes("--group-by") ? JSON.parse(flag(a, "--group-by")) : [],
  where: a.includes("--where-filters") ? JSON.parse(flag(a, "--where-filters")).conditions : [],
});

try {
  // ══ The baseline pull: every later check compares against it ══════════════
  const base = (await pull({ kb: true }));
  const S = base.snapshot;
  check("baseline: the pull completes and reduces", base.summary?.status === "ok" && !!S, base.summary ?? String(base.error));
  const O = oracle(base.tenant, S);

  // ── ENG-2 · reduce equals the oracle ──────────────────────────────────────
  check("Sent counts every attempt: byTemplate equals a straight count of the fixture's rows, per program × template × month × class, all nine measures (SPIKE fact 4: a non-sent attempt is still a send)",
    sameMap(factMap(S.facts.byTemplate, (r) => [r.programId, r.templateId, r.month, r.recipientClass]), O.byTemplate), diffMap(factMap(S.facts.byTemplate, (r) => [r.programId, r.templateId, r.month, r.recipientClass]), O.byTemplate));
  check("baseline is non-vacuous: non-sent attempts, bounces after delivery, opens, clicks, rejections and both classes all occur",
    O.rows.some((r) => r.IsSent === "NO") && O.rows.some((r) => r.IsSent === "YES" && r.IsBounced === "YES") && O.rows.some((r) => r._contentClick) && O.rows.some((r) => r.IsRejected === "YES") &&
      S.facts.byTemplate.some((r) => r.recipientClass === "internal") && S.facts.byTemplate.some((r) => r.recipientClass === "external"));
  check("reconciliation: every check passes on a clean pull, and each compared something",
    S.reconciliation.ok && S.reconciliation.checks.every((c) => c.ok && c.compared > 0), S.reconciliation.checks);
  check("the account table sums to the program total: selected + all other accounts + no company link, per program × month × class",
    sameMap(factMap(S.facts.byAccount, (r) => [r.programId, r.month, r.recipientClass]), factMap(S.facts.byTemplate, (r) => [r.programId, r.month, r.recipientClass])));
  check("internal plus external equals all: the two classes of a program-month sum to a straight count",
    sameMap(factMap(S.facts.byTemplate, (r) => [r.programId, r.month]), O.byProgramMonth), diffMap(factMap(S.facts.byTemplate, (r) => [r.programId, r.month]), O.byProgramMonth));
  {
    const selected = S.facts.byAccount.filter((r) => r.bucket === "account");
    const want = new Map([...O.byAccount].filter(([k]) => selected.some((r) => k === [r.programId, r.accountKey, r.month, r.recipientClass].join("|"))));
    check("account level comes from email_log_v2 through a fieldPath to the company's Gsid: each selected account's rows equal a straight count",
      selected.length > 0 && sameMap(factMap(selected, (r) => [r.programId, r.accountKey, r.month, r.recipientClass]), want));
    const perProgram = new Map();
    for (const r of selected) perProgram.set(r.programId, (perProgram.get(r.programId) ?? new Set()).add(r.accountKey));
    // The cross-program lists (S5, DSH-2 ruling 4): the three defaults rank every account over its measures summed across
    // programs; a kept account has its own rows on every program it is on, so a program carries at most R24's picks
    // plus the cross-program picks that are on it.
    const sel = S.honesty.accountSelection;
    const crossKept = new Set(sel.lists.flatMap((l) => l.kept));
    check("R24 + the cross-program lists: a program carries at most busiest + low-engagement + most-bounces accounts plus the cross-program picks on it, an account picked twice takes one slot, and the selection is recorded (the three default lists of 25 with their floors, the low-cadence rule, the per-program numbers)",
      [...perProgram.values()].every((s) => s.size <= ACC.busiest + ACC.lowEngagement + ACC.mostBounces + crossKept.size) && [...perProgram.values()].some((s) => s.size >= ACC.busiest) &&
        isDeepStrictEqual(sel.lists.map((l) => [l.kind, l.n, l.floor, l.per, l.segment]), [["most-engaged", 25, 10, null, null], ["least-engaged", 25, 10, null, null], ["most-bounced", 25, 0, null, null]]) && sel.lists.every((l) => l.selectedFrom === "every program") &&
        isDeepStrictEqual(sel.lowCadenceRule, { maxRatio: 1.5, minDelivered: 3 }) && isDeepStrictEqual(sel.perProgram, { busiest: 3, lowEngagement: 2, mostBounces: 2, lowEngagementMinDelivered: 4 }) && Array.isArray(sel.lowCadencePrograms), sel);
    {
      // Each cross-program pick is independently derived: the account's measures summed across every program's account rows
      // (its own rows, which it has on every program it is on), ranked as the list says.
      const acrossOf = new Map();
      for (const r of selected) { const m = acrossOf.get(r.accountKey) ?? { sent: 0, delivered: 0, opened: 0, bounced: 0 }; for (const k of Object.keys(m)) m[k] += r[k]; acrossOf.set(r.accountKey, m); }
      const rate = (k) => acrossOf.get(k).opened / acrossOf.get(k).delivered;
      const most = sel.lists.find((l) => l.kind === "most-engaged").kept;
      const least = sel.lists.find((l) => l.kind === "least-engaged").kept;
      const bounced = sel.lists.find((l) => l.kind === "most-bounced").kept;
      const programsOf = (k) => new Set(S.facts.byAccount.filter((r) => r.bucket === "account" && r.accountKey === k).map((r) => r.programId));
      const onEveryProgram = [...crossKept].every((k) => [...programsOf(k)].length > 0 && O.accountPrograms(k).every((p) => programsOf(k).has(p)));
      check("the cross-program picks: every most-engaged pick has at least the floor delivered and the open rates fall from first to last; the least-engaged rates rise; every most-bounced pick bounced, falling; and each kept account has its own rows on every program it is on (the oracle's set)",
        most.length > 0 && most.every((k) => acrossOf.get(k).delivered >= 10) && most.every((k, i) => i === 0 || rate(most[i - 1]) >= rate(k)) && least.every((k, i) => i === 0 || !(acrossOf.get(least[i - 1]).delivered >= 10 && acrossOf.get(k).delivered >= 10) || rate(least[i - 1]) <= rate(k)) &&
          bounced.length > 0 && bounced.every((k) => acrossOf.get(k).bounced > 0) && bounced.every((k, i) => i === 0 || acrossOf.get(bounced[i - 1]).bounced >= acrossOf.get(k).bounced) && onEveryProgram, [most, least, bounced]);
      const r24Only = (await pull({ raw: { accounts: { ...ACC, lists: [] } } })).snapshot;
      const per24 = new Map();
      for (const r of r24Only.facts.byAccount.filter((x) => x.bucket === "account")) per24.set(r.programId, (per24.get(r.programId) ?? new Set()).add(r.accountKey));
      check("R24 alone (--no-account-lists): with no cross-program list a program carries at most busiest + low-engagement + most-bounces accounts, as before the redesign, and the selection records no list",
        [...per24.values()].every((s) => s.size <= ACC.busiest + ACC.lowEngagement + ACC.mostBounces) && r24Only.honesty.accountSelection.lists.length === 0);
      const segmented = (await pull({ raw: { accounts: { ...ACC, fields: ["Industry"], lists: [{ kind: "most-engaged", n: 2, floor: 1 }, { kind: "least-engaged", n: 2, floor: 1, per: "Industry" }] } } }));
      const seg = segmented.snapshot;
      const segLists = seg.honesty.accountSelection.lists.filter((l) => l.per === "Industry");
      check("a company field the spec names rides the names call (one show field more, checked against the company schema) and lands as attrs on every kept account; a per-segment list is one list per value of that field over the kept accounts, ranked within the segment",
        seg.dimensions.accounts.length > 0 && seg.dimensions.accounts.every((a) => a.attrs && ACCOUNT_INDUSTRIES.includes(a.attrs.Industry)) && rpRuns(segmented.argv).filter((a) => flag(a, "--object") === "company").every((a) => a.join(" ").includes("Industry")) &&
          segLists.length >= 2 && segLists.every((l) => l.kind === "least-engaged" && ACCOUNT_INDUSTRIES.includes(l.segment) && l.kept.length <= 2 && l.kept.every((k) => seg.dimensions.accounts.find((a) => a.key === k)?.attrs.Industry === l.segment)) &&
          seg.honesty.accountSelection.lists.find((l) => l.kind === "most-engaged" && l.per === null).kept.length <= 2, [seg.dimensions.accounts.slice(0, 2), segLists]);
      check("a company field the schema lacks is refused before any names call is made (never read as a blank), and a per-segment list naming a field the pull does not read is refused at the parameters",
        (await (async () => { const r = (await pull({ raw: { accounts: { ...ACC, fields: ["Region"] } } })); return r.error != null && /Region/.test(String(r.error?.message ?? r.error)) && !rpRuns(r.argv).some((a) => flag(a, "--object") === "company"); })()) &&
          (() => { try { resolveParams({ today: TODAY, accounts: { ...ACC, lists: [{ kind: "least-engaged", n: 2, floor: 1, per: "Industry" }] } }); return false; } catch (e) { return /per Industry/.test(e.message); } })() &&
          (() => { try { resolveParams({ today: TODAY, accounts: { ...ACC, lists: [{ kind: "churn", n: 2, floor: 1 }] } }); return false; } catch (e) { return /the kind must be one of most-engaged, least-engaged, most-bounced/.test(e.message); } })());
    }
    check("R24: the 'all other accounts' row exists where the selection left accounts out", S.facts.byAccount.some((r) => r.bucket === "other" && r.accountKey === null && r.sent > 0));
    const orphan = O.rows.filter((r) => r.GsCompanyId == null && r.SourceId === "p-onboard").length;
    check("a row with no company link gets its own bucket, never lost (null group values come back with no v key)",
      orphan > 0 && S.facts.byAccount.filter((r) => r.bucket === "no-company-link" && r.programId === "p-onboard").reduce((s, r) => s + r.sent, 0) === orphan && S.honesty.noCompanyLink.sent > 0);
    check("no account dimension row without a fact row, and every selected account has its name", S.dimensions.accounts.length === new Set(selected.map((r) => r.accountKey)).size && S.dimensions.accounts.every((a) => /^Acme Customer \d\d$/.test(a.name)));
  }
  {
    const noTpl = O.rows.filter((r) => r.EmailTemplateId == null).length;
    check("a send with no template id keeps its own row (templateId null) and is counted", noTpl > 0 && S.honesty.noTemplateId.sent === noTpl && S.facts.byTemplate.some((r) => r.templateId === null));
  }
  {
    const win = S.facts.uniques.filter((r) => r.scope === "window");
    check("unique recipients are distinct people and accounts reached distinct companies, exact per program over the window, for all and for external recipients",
      win.length === S.dimensions.programs.length && win.every((r) => {
        const o = O.uniques.get(r.programId);
        return r.people === o.people && r.accounts === o.accounts && r.external.people === o.extPeople && r.external.accounts === o.extAccounts;
      }), win.map((r) => [r.programId, r.people, r.accounts, r.external, O.uniques.get(r.programId)]));
    const months = S.facts.uniques.filter((r) => r.scope === "month" && r.programId === "p-onboard");
    const sumMonths = months.reduce((s, r) => s + r.people, 0);
    check("uniques are never summed: a program's monthly people add up to MORE than its window people, and the snapshot stores both", months.length === 13 && sumMonths > win.find((r) => r.programId === "p-onboard").people);
    check("participant records are not pulled without step detail: null, never 0, with the reason in meta for a reader's tooltip",
      S.facts.uniques.every((r) => r.participantRecords === null && r.external.participantRecords === null) && isDeepStrictEqual(S.meta.participantRecords, { pulled: false, reason: "step-detail-off" }) && S.caveats.some((c) => c.id === "participant-records-not-pulled"));
  }
  {
    const want = new Map();
    const program = new Map(base.tenant.tables.ao_participants.map((p) => [p.Gsid, p.AdvancedOutreachId]));
    let participants = 0;
    const allTime = { submitted: 0, partiallySubmitted: 0 };
    let testRows = 0;
    for (const r of base.tenant.tables.survey_participant) {
      const p = program.get(r.AOParticipantId);
      if (p !== "p-nps") continue;
      // Test participants are left out of every survey figure (F-474).
      if (r.TestParticipant === true) { testRows++; continue; }
      participants++;
      if (r.Responded) allTime[r.ResponseStatus === "Submitted" ? "submitted" : "partiallySubmitted"]++;
      if (!r.Responded || !S.dimensions.months.includes(r.RespondedDate.slice(0, 7))) continue;
      const k = r.RespondedDate.slice(0, 7);
      const x = want.get(k) ?? { submitted: 0, partiallySubmitted: 0 };
      x[r.ResponseStatus === "Submitted" ? "submitted" : "partiallySubmitted"]++;
      want.set(k, x);
    }
    const got = new Map(S.facts.responses.map((r) => [r.month, { submitted: r.submitted, partiallySubmitted: r.partiallySubmitted }]));
    check("responses come from survey_participant, attributed per program: Submitted and Partially submitted by response month, and the program's participant rows as the denominator",
      want.size > 1 && sameMap(got, want) && S.facts.responseParticipants.length === 1 && S.facts.responseParticipants[0].participants === participants && S.honesty.responses.unattributed > 0, { got: [...got], want: [...want], rp: S.facts.responseParticipants });
    const inWindow = [...want.values()].reduce((a, x) => ({ submitted: a.submitted + x.submitted, partiallySubmitted: a.partiallySubmitted + x.partiallySubmitted }), { submitted: 0, partiallySubmitted: 0 });
    check("the response rate's basis is all time: responseParticipants carries the program's all-time Submitted and Partially submitted beside its all-time denominator, and both exceed the window's on a program older than the window",
      isDeepStrictEqual(S.facts.responseParticipants, [{ programId: "p-nps", participants, ...allTime }]) && allTime.submitted > inWindow.submitted && allTime.partiallySubmitted > inWindow.partiallySubmitted, { rp: S.facts.responseParticipants, allTime, inWindow });
    check("F-474: test participants are left out of the denominator, of the all-time counts and of the monthly rows, as the UI's program analytics leaves them out, and the snapshot says how many were left out",
      testRows === 3 && base.tenant.tables.survey_participant.some((x) => x.TestParticipant === true && x.Responded && S.dimensions.months.includes(x.RespondedDate.slice(0, 7))) &&
        S.facts.responseParticipants[0].participants === participants && S.honesty.responses.testParticipantsExcluded === testRows &&
        rpRuns(base.argv).filter((a) => flag(a, "--object") === "survey_participant" && !flag(a, "--where-filters").includes("IS_NULL") && !flag(a, "--where-filters").includes('"TestParticipant"},"operator":"EQ","rightOperand":{"value":true}')).every((a) => flag(a, "--where-filters").includes('{"leftOperand":{"fieldName":"TestParticipant"},"operator":"EQ","rightOperand":{"value":false}}')), [S.facts.responseParticipants, S.honesty.responses, testRows]);
    const r = readResponses(S, "p-nps");
    check("readResponses, no months: the all-time counts with the all-time denominator, one basis, state tracked",
      isDeepStrictEqual(r, { state: "tracked", basis: "all-time", ...allTime, anyResponse: allTime.submitted + allTime.partiallySubmitted, participants }), r);
    const m = readResponses(S, "p-nps", S.dimensions.months);
    const one = readResponses(S, "p-nps", ["2025-10"]);
    check("readResponses, with months: the window's counts and NO denominator (participants null), so a window numerator never sits beside the all-time denominator",
      isDeepStrictEqual(m, { state: "tracked", basis: "months", ...inWindow, anyResponse: inWindow.submitted + inWindow.partiallySubmitted, participants: null }) &&
        isDeepStrictEqual(one, { state: "tracked", basis: "months", ...want.get("2025-10"), anyResponse: want.get("2025-10").submitted + want.get("2025-10").partiallySubmitted, participants: null }), { m, one });
  }

  // ── Programs: who is in the pull ──────────────────────────────────────────
  const ids = S.dimensions.programs.map((p) => p.id);
  check("status never limits the pull (R23): the Stopped program and the Paused one are in, the draft with no sends is not", ids.includes("p-promo") && ids.includes("p-renew") && !ids.includes("p-draft"), ids);
  check("status is a LIST: a Dynamic Program edited while live carries two", isDeepStrictEqual(S.dimensions.programs.find((p) => p.id === "p-renew").statuses, ["PAUSE", "NEW"]));
  check("deleted programs (sends in the log, absent from jo p list, describe says not found) are excluded and counted",
    !ids.includes("p-gone") && isDeepStrictEqual(S.honesty.excluded.deletedPrograms, { programs: 1, sent: 5 }) && S.caveats.some((c) => c.id === "deleted-programs-excluded"), S.honesty.excluded);
  {
    const gone = base.progress.filter((l) => l.startsWith("describe-") && !l.includes(" ok ("));
    check("F-479: the progress lines state each call's RECORDED outcome: the deleted program's two describes read 'not found: trying once more' and 'recorded as a deleted program, not a failure', and no line of a clean pull says failed",
      gone.length === 2 && /^describe-[0-9a-f]+ not found: trying once more \(\d+ ms\)$/.test(gone[0]) && /^describe-[0-9a-f]+ not found twice: recorded as a deleted program, not a failure \(\d+ ms\)$/.test(gone[1]) &&
        base.summary.status === "ok" && base.summary.failed.length === 0 && !base.progress.some((l) => /failed/.test(l)) && base.progress.length === base.summary.calls.made && base.progress.filter((l) => / ok \(\d+ ms\)$/.test(l)).length === base.summary.calls.made - 2,
      [gone, base.progress.filter((l) => !/ ok \(/.test(l))]);
    const broken = (await pull({ faults: [{ match: '"LinkClickedJson"', kind: "generic", times: 99 }] }));
    check("F-479: a call that IS recorded as failed says failed, with its kind, exactly once per failure in the summary",
      broken.summary.status === "partial" && broken.summary.failed.length >= 1 && broken.progress.filter((l) => /failed: /.test(l)).length === broken.summary.failed.length && broken.progress.some((l) => /^click-json-[0-9a-f]+ failed: other \(\d+ ms\)$/.test(l)),
      [broken.summary.failed, broken.progress.filter((l) => /failed/.test(l))]);
  }
  check("a not-found is re-checked once, on its own, before it is believed: the deleted program was described exactly twice", base.argv.filter((a) => a.includes("describe") && a.includes("p-gone")).length === 2);
  check("a program the list missed but describe finds is IN, with its status read from describe's string form", ids.includes("p-unlisted") && isDeepStrictEqual(S.dimensions.programs.find((p) => p.id === "p-unlisted").statuses, ["PROCESSING"]));
  check("CC copies carry AddressType = CC: left out by the To filter and counted; non-JO sources left out by the Source filter and counted",
    S.honesty.excluded.ccCopies === base.tenant.tables.email_log_v2.filter((r) => r.AddressType === "CC" && S.dimensions.months.includes(r.ExecutedDate.slice(0, 7))).length &&
      S.honesty.excluded.nonJoSources === base.tenant.tables.email_log_v2.filter((r) => r.Source !== "Advanced Outreach" && S.dimensions.months.includes(r.ExecutedDate.slice(0, 7))).length && S.honesty.excluded.ccCopies > 0 && S.honesty.excluded.nonJoSources > 0, S.honesty.excluded);
  check("the window is the last 12 full months plus the current one, and the month before it is not pulled", isDeepStrictEqual(S.dimensions.months, monthsBetween("2025-09", "2026-09")) && !S.facts.byTemplate.some((r) => r.month === "2025-08") && base.tenant.tables.email_log_v2.some((r) => r.ExecutedDate.startsWith("2025-08")));
  check("incompleteFrom defaults to the start of the current month; pulledAt carries a UTC offset", S.meta.incompleteFrom === "2026-09-01" && /[+-]\d\d:\d\d$/.test(S.meta.pulledAt));
  {
    const paged = (await pull({ kb: true, variant: { listMax: 2 } }));
    check("jo p list is paged by its envelope: three pages of two list every program", paged.argv.filter((a) => a.includes("list")).map((a) => flag(a, "--page")).join(",") === "1,2,3" && isDeepStrictEqual(paged.snapshot.dimensions.programs, base.snapshot.dimensions.programs.map((p) => p)));
  }

  // ── The calls themselves (what the engine builds, read off the argv) ─────
  const stepPull = (await pull({ kb: true, raw: { stepDetail: true } }));
  const SS = stepPull.snapshot;
  const every = [...rpRuns(base.argv), ...rpRuns(stepPull.argv)];
  check("every rp run passes --page-size (omitted, the CLI returns 50 rows and says nothing); a per-program sample passes its own small page", every.length > 60 && every.every((a) => a.includes("--page-size") && Number(flag(a, "--page-size")) === (a.includes("--order-by") ? SAMPLE_PAGE : 400)) && every.some((a) => a.includes("--order-by")));
  check("no rp run passes --limit (it does not bound the rows, and above 2000 it is refused client-side)", every.every((a) => !a.includes("--limit")));
  {
    const DATE = new Set(["ExecutedDate", "CreatedAt", "RespondedDate", "SentDate", "EmailSendTime", "FirstOpenDate"]);
    const bad = [];
    let dated = 0;
    for (const a of every) {
      const byField = new Map();
      for (const c of parsed(a).where) if (DATE.has(c.leftOperand.fieldName)) byField.set(c.leftOperand.fieldName, [...(byField.get(c.leftOperand.fieldName) ?? []), c.operator]);
      for (const [f, ops] of byField) {
        dated++;
        if (ops.sort().join(",") !== "GTE,LT" || !["ExecutedDate", "CreatedAt", "RespondedDate"].includes(f)) bad.push([f, ops]);
      }
    }
    check("every date window has both bounds, on ExecutedDate (email_log_v2), CreatedAt (ao_emails) or RespondedDate (responders only) — never on a send date, which non-sent attempts lack", dated > 60 && !bad.length, bad.slice(0, 3));
    const t = buildTenant({});
    const oneSided = JSON.parse(answer(["--json", "rp", "run", "--object", "email_log_v2", "--show-fields", '[{"name":"Gsid","aggregation":"COUNT"}]', "--where-filters", '{"conditions":[{"leftOperand":{"fieldName":"SentDate"},"operator":"GTE","rightOperand":{"value":"2026-09-01"}}]}', "--page-size", "10"], t).stdout)[0].count_of_email_log_v2_Gsid.v;
    check("the hazard the rule exists for: a single-sided bound on a send date also returns every undated (non-sent) attempt in the log's history", oneSided > t.tables.email_log_v2.filter((r) => r.SentDate && r.SentDate >= "2026-09-01").length);
  }
  {
    const types = (object) => new Map(base.tenant.schemas[object].map((f) => [f.fieldName, f.dataType]));
    const bad = every.filter((a) => {
      const q = parsed(a);
      const ty = types(q.object);
      return [...q.group, ...q.show.filter((s) => s.aggregation)].some((e) => e.name && ty.get(e.name) === "LOOKUP");
    });
    check("nothing groups or aggregates on a LOOKUP field by name; companies, people, participants and survey programs go through a fieldPath to the target",
      !bad.length && every.some((a) => flag(a, "--group-by")?.includes('"through":"GsCompanyId"')) && every.some((a) => flag(a, "--show-fields").includes('"through":"GsPersonId"')), bad.slice(0, 2));
    const t = buildTenant({});
    const collapsed = JSON.parse(answer(["--json", "rp", "run", "--object", "email_log_v2", "--show-fields", '[{"name":"Gsid","aggregation":"COUNT"}]', "--group-by", '[{"name":"GsCompanyId"}]', "--page-size", "400"], t).stdout);
    check("the hazard the rule exists for: grouping on the LOOKUP resolves to an empty name and collapses every row into one group", collapsed.length === 1 && !("v" in collapsed[0].email_log_v2_GsCompanyId__gr_Name));
    check("validateQuery refuses a LOOKUP grouped by name, and a field the schema lacks", validateQuery({ object: "email_log_v2", show: [], group: [{ name: "GsCompanyId" }], where: [] }, types("email_log_v2")).length === 1 && validateQuery({ object: "email_log_v2", show: [], group: [], where: [{ leftOperand: { fieldName: "Nope" }, operator: "EQ", rightOperand: { value: 1 } }] }, types("email_log_v2")).length === 1);
  }
  check("the default source is email_log_v2, filtered to Source = Advanced Outreach and AddressType = To; ao_emails is read only with step detail",
    rpRuns(base.argv).every((a) => ["email_log_v2", "survey_participant", "company", "ao_failed_participants", "ao_participants", "ao_participant_source_configuration"].includes(flag(a, "--object"))) && rpRuns(stepPull.argv).some((a) => flag(a, "--object") === "ao_emails") &&
      rpRuns(base.argv).filter((a) => flag(a, "--object") === "email_log_v2" && !flag(a, "--group-by")?.includes('"AddressType"')).every((a) => flag(a, "--where-filters").includes('"Advanced Outreach"') && flag(a, "--where-filters").includes('{"leftOperand":{"fieldName":"AddressType"},"operator":"EQ","rightOperand":{"value":"To"}}')));
  check("no call asks the server for what it cannot do: no MAX on a date, no formula, no pivot, and no content field (the send log holds none)",
    every.every((a) => !/"aggregation":"MAX"|"formula"|"pivoted"|EmailSubject|TextBody|HtmlBody/.test(a.join(" "))) && every.every((a) => parsed(a).show.every((s) => !s.aggregation || ["COUNT", "COUNT_DISTINCT", "SUM"].includes(s.aggregation))));
  check("a subset of programs goes in one call with IN (account batches),",
    rpRuns(base.argv).some((a) => /"SourceId"\},"operator":"IN","rightOperand":\{"value":\["p-/.test(flag(a, "--where-filters"))));
  check("month buckets are read from k, whatever order the rows come back in (the fixture returns them reversed)", S.facts.byTemplate.every((r) => /^\d{4}-\d{2}$/.test(r.month)) && isDeepStrictEqual(S.facts.byTemplate.map((r) => r.programId), [...S.facts.byTemplate.map((r) => r.programId)].sort()));
  check("email_log_v2 flags are YES/NO strings and ao_emails flags are booleans: both reduce to the same counts (steps sum to their template)", SS.reconciliation.checks.find((c) => c.id === "steps-sum-to-template")?.ok === true && SS.reconciliation.checks.find((c) => c.id === "steps-sum-to-template").compared > 100);
  check("cost: plan estimates the calls and seconds of this run, of a full run, and what step detail adds, against the token's remaining life",
    base.summary.estimate.thisRun.calls > 30 && base.summary.estimate.thisRun.seconds > 0 && base.summary.estimate.stepDetail.addsCalls > 0 && base.summary.estimate.stepDetail.addsSeconds > 0 && base.summary.estimate.token.fits === true && base.summary.estimate.token.expiresInSeconds === 3200, base.summary.estimate);
  {
    const p = (await pull({ phase: "plan" }));
    let refused = "";
    try { loadRun(p.runDir); } catch (e) { refused = e.message; }
    check("plan makes only the cheap tenant-wide calls (sends, accounts reached, the count-first reads of clicked sends, bounced attempts, the templates the sends reference, failed participants, refusals per month and refusals still happening in the day window), writes the estimate, and leaves a run reduce refuses",
      p.summary.status === "ok" && rpRuns(p.argv).length === 8 && isDeepStrictEqual(rpRuns(p.argv).map((a) => flag(a, "--object")), ["email_log_v2", "email_log_v2", "email_log_v2", "email_log_v2", "email_log_v2", "ao_failed_participants", "ao_failed_participants", "ao_failed_participants"]) && rpRuns((await pull({ raw: { health: {} }, phase: "plan" })).argv).length === 5 && existsSync(join(p.runDir, "plan.json")) && /not complete/.test(refused), [rpRuns(p.argv).length, refused]);
  }

  // ── Step detail (R21) ─────────────────────────────────────────────────────
  check("step detail adds facts.byStep and dimensions.steps and leaves the template table identical", SS.facts.byStep.length > 0 && SS.dimensions.steps.length > 0 && !("byStep" in S.facts) && !("steps" in S.dimensions) && isDeepStrictEqual(SS.facts.byTemplate, S.facts.byTemplate));
  check("the variant is on every step row; a step that sends two variants has both", new Set(SS.facts.byStep.filter((r) => r.stepId === "st-ob-1").map((r) => r.variantId)).size === 2);
  {
    const jo = stepPull.tenant.tables.ao_emails.filter((r) => SS.dimensions.months.includes(r.CreatedAt.slice(0, 7)) && r.AdvancedOutreachId !== "p-gone");
    const want = (p, f = (_row) => true) => new Set(jo.filter((r) => r.AdvancedOutreachId === p && f(r)).map((r) => r.GsParticipantId)).size;
    const win = SS.facts.uniques.filter((r) => r.scope === "window");
    check("participant records with step detail are distinct participants from the JO send log, for all and external recipients — and outnumber people where people re-enter",
      win.every((r) => r.participantRecords === want(r.programId) && r.external.participantRecords === want(r.programId, (x) => !x.ToAddress.includes("@acme.com"))) && win.find((r) => r.programId === "p-onboard").participantRecords > win.find((r) => r.programId === "p-onboard").people && SS.meta.participantRecords.pulled === true,
      win.map((r) => [r.programId, r.participantRecords, want(r.programId)]));
    const log = new Map(stepPull.tenant.tables.email_log_v2.map((r) => [r.Gsid, r]));
    const clicked = jo.filter((r) => log.get(r.EmailLogId)?._contentClick && r.AdvancedOutreachId === "p-onboard" && r.StepId === "st-ob-1").length;
    check("step-level clicks are content-link clicks too, joined through the send's delivery-log row", clicked > 0 && SS.facts.byStep.filter((r) => r.stepId === "st-ob-1").reduce((s, r) => s + r.clicked, 0) === clicked);
  }
  {
    const uses = (t, p) => SS.dimensions.templates.find((x) => x.id === t).uses.find((u) => u.programId === p);
    check("jo p describe embeds JSON as strings (stepJson, and emailActionJson inside it): step name and order come through the KB's one parser when the template sits on ONE step",
      isDeepStrictEqual(uses("tpl-welcome", "p-onboard"), { programId: "p-onboard", stepName: "Welcome", stepOrder: 1, stepCount: 1, asOf: "2026-09-01T00:00:00.000Z" }) && isDeepStrictEqual(uses("tpl-day7", "p-onboard"), { programId: "p-onboard", stepName: "Day 7 check-in", stepOrder: 2, stepCount: 1, asOf: "2026-09-01T00:00:00.000Z" }));
    check("a template reused on two steps of a program has no single step name (stepCount 2)", isDeepStrictEqual(uses("tpl-renew", "p-renew"), { programId: "p-renew", stepName: null, stepOrder: null, stepCount: 2, asOf: "2026-08-20T00:00:00.000Z" }));
    check("a program the KB has no full doc for keeps its template names from the send log and is counted, not described again",
      isDeepStrictEqual(uses("tpl-promo", "p-promo"), { programId: "p-promo", stepName: null, stepOrder: null, stepCount: 0, asOf: null }) && SS.dimensions.templates.find((x) => x.id === "tpl-promo").name === "Acme Promo" && isDeepStrictEqual(SS.honesty.stepNames, { source: "kb", programsWithDesign: 4, programsWithout: 2 }) && !base.argv.some((a) => a.includes("describe") && a.includes("p-promo")));
    check("template ids come from the send log's EmailTemplateId, never from a template list: a template no KB doc names is still a dimension row", SS.dimensions.templates.some((t) => t.id === "tpl-unlisted"));
    check("step rows carry the step's name and order where the KB has the design", SS.dimensions.steps.find((s) => s.stepId === "st-ob-2")?.name === "Day 7 check-in" && SS.dimensions.steps.find((s) => s.stepId === "st-pr-1")?.name === null);
  }
  {
    const extra = (await pull({ variant: { extraJoRow: true }, raw: { stepDetail: true } }));
    const c = extra.snapshot.reconciliation.checks.find((x) => x.id === "steps-sum-to-template");
    check("a seeded mismatch between the two logs is reported: one send only the JO log holds shows up in steps-sum-to-template, by program and month, and nowhere else",
      extra.snapshot.reconciliation.ok === false && c.mismatches >= 1 && c.examples[0].key[0] === "p-onboard" && c.examples[0].left === c.examples[0].right + 1 && extra.snapshot.reconciliation.checks.filter((x) => !x.ok).length === 1 && extra.snapshot.caveats.some((x) => x.id === "reconciliation-mismatch"), c);
  }

  // ── Seeded mismatches at reduce (the reducer is a pure function of its input) ──
  {
    const again = reduceEngagement(loadRun(base.runDir, { cliVersion: "fixture", pluginVersion: "fixture" }));
    check("reduce is pure: the same run directory reduces to the same snapshot, twice", isDeepStrictEqual(again, S));
    const input = loadRun(base.runDir, { cliVersion: "fixture", pluginVersion: "fixture" });
    // A closed month: a difference in the incomplete period would be drift (F-475).
    const unit = input.units.find((u) => u.family === "account" && u.cls === "all" && u.rows.length && u.window.start < "2026-09-01");
    unit.rows[0].count_of_email_log_v2_Gsid.v += 3;
    unit.rows[0].count_of_email_log_v2_Gsid.k += 3;
    const off = reduceEngagement(input);
    const c = off.reconciliation.checks.find((x) => x.id === "accounts-sum-to-program");
    check("a seeded mismatch is reported: three sends added to one account row fail accounts-sum-to-program for that program and month, with the two sides shown",
      off.reconciliation.ok === false && c.mismatches >= 1 && c.examples.some((e) => e.measure === "sent" && e.left === e.right + 3), c);
    const input2 = loadRun(base.runDir, {});
    const tu = input2.units.find((u) => u.family === "template" && u.cls === "all" && u.rows.length);
    tu.rows.pop();
    check("a seeded mismatch is reported: a template row lost in transit fails templates-sum-to-program against the cheap tenant-wide call", reduceEngagement(input2).reconciliation.checks.find((x) => x.id === "templates-sum-to-program").mismatches === 1);
  }

  // ── Row caps and splitting ────────────────────────────────────────────────
  // The failure samples are one page of whatever came back: a smaller page is a smaller sample, never a different fact.
  const sansSamples = (facts) => ({ ...facts, health: { ...facts.health, failureSamples: null } });
  {
    const small = (await pull({ kb: true, raw: { pageSize: 20 } }));
    check("a result as long as the page is treated as truncated and split, by program, then by day, then by flag: a 20-row page reduces to the same facts as a 400-row one",
      small.summary?.status === "ok" && small.summary.calls.split > 20 && isDeepStrictEqual(sansSamples(small.snapshot.facts), sansSamples(S.facts)) && small.snapshot.reconciliation.ok, small.summary);
    check("the truncated answer is kept as evidence and never reduced: its record says truncated", readFileSync(join(small.runDir, "fetch-log.jsonl"), "utf8").split("\n").filter(Boolean).map((l) => JSON.parse(l)).some((r) => r.truncated === true && r.rows === 20));
    const t = buildTenant({});
    const dflt = JSON.parse(answer(["--json", "rp", "run", "--object", "email_log_v2", "--show-fields", '[{"name":"Gsid"}]'], t).stdout).length;
    check("the hazard the rule exists for: with no --page-size the same query returns 50 rows of hundreds, silently", dflt === 50);
    check("splitUnit never cuts a distinct count inside a month, and a whole-window distinct count never by time",
      splitUnit({ family: "uniques-month", window: { start: "2026-06-01", end: "2026-07-01" } }) === null && splitUnit({ family: "uniques-window", window: { start: "2025-09-01", end: "2026-10-01" } }) === null &&
        isDeepStrictEqual(splitUnit({ family: "uniques-month", window: { start: "2026-06-01", end: "2026-08-01" } }).map((u) => u.window), [{ start: "2026-06-01", end: "2026-07-01" }, { start: "2026-07-01", end: "2026-08-01" }]));
  }

  // ── Timeouts, outages, warnings, not-found ────────────────────────────────
  {
    // May's template unit, by the lower bound of its window (April's ends on the same day).
    const MAY_FROM = '"operator":"GTE","rightOperand":{"value":"2026-05-01"}';
    const once = (await pull({ faults: [{ match: ["EmailTemplateName", MAY_FROM], kind: "timeout", times: 1 }] }));
    check("timeouts are transient: a timed-out call is retried once on its own and the run completes with the same facts, unsplit",
      once.summary.status === "ok" && once.summary.calls.retried === base.summary.calls.retried + 1 && once.summary.calls.split === 0 && isDeepStrictEqual(once.snapshot.facts, (await pull({})).snapshot.facts));
    // Bus F-625 (3): a call that timed out is not sent again once another call in flight has stopped the run. The
    // clicked-sends count (its filter is the batch's only GT) times out, slowly; the other reads of the first batch die
    // of the login (the token re-read finds it live once, the call dies again: the stop) long before it lands.
    const GT = '"operator":"GT"';
    const stopFirst = (await pull({ overlap: 4, delayMs: 10, slow: { match: GT, ms: 300 }, faults: [{ match: GT, kind: "timeout", times: 1 }, { match: "rp run", kind: "auth", times: 9999 }] }));
    const gtCalls = stopFirst.argv.filter((a) => a.join(" ").includes(GT)).length;
    check("F-625 (3) a timed-out call is not sent once more after a call beside it stopped the run on the login: the run stops token-expired and the timed-out read was asked exactly once",
      stopFirst.summary?.status === "token-expired" && gtCalls === 1 && stopFirst.flight.most >= 2, [stopFirst.summary?.status, gtCalls, stopFirst.flight]);
    const twice = (await pull({ faults: [{ match: ["EmailTemplateName", MAY_FROM], kind: "timeout", times: 2 }] }));
    check("a call that times out again after its retry is split (two half-month windows here), and the facts are unchanged",
      twice.summary.status === "ok" && twice.summary.calls.split === 1 && isDeepStrictEqual(twice.snapshot.facts, once.snapshot.facts) && twice.argv.some((a) => a.join(" ").includes('"value":"2026-05-16"')), twice.summary);
    const blip = (await pull({ faults: [{ match: '"name":"Source"},{"name":"AddressType"}', kind: "outage", times: 1 }] }));
    check("a 'network outage' that does not reproduce was transient: one retry, run complete", blip.summary.status === "ok" && blip.summary.calls.retried === base.summary.calls.retried + 1);
    const shape = (await pull({ faults: [{ match: '"name":"Source"},{"name":"AddressType"}', kind: "outage", times: 99 }] }));
    let refused = "";
    try { loadRun(shape.runDir); } catch (e) { refused = e.message; }
    check("a reproducible 'network outage' is a query-shape error: retried once, never again, recorded as shape-error, and the run is partial — no snapshot is built from it",
      shape.summary.status === "partial" && shape.summary.failed.length === 1 && shape.summary.failed[0].kind === "shape-error" && shape.argv.filter((a) => a.join(" ").includes('"name":"Source"},{"name":"AddressType"}')).length === 2 && /not complete/.test(refused), shape.summary);
    const generic = (await pull({ faults: [{ match: "click-attr-never", kind: "generic" }, { match: '"LinkClickedJson"', kind: "generic", times: 99 }] }));
    check("a generic refusal is not retried: one call, the unit fails, the run is partial", generic.summary.status === "partial" && generic.summary.failed[0].kind === "other" && generic.argv.filter((a) => a.join(" ").includes('"LinkClickedJson"')).length === 1);
    const warn = (await pull({ faults: [{ match: '"name":"Source"},{"name":"AddressType"}', kind: "warn" }] }));
    check("non-empty stderr is not a failure: a warning with exit 0 is recorded on the call and changes nothing", warn.summary.status === "ok" && isDeepStrictEqual(warn.snapshot.facts, once.snapshot.facts) && readFileSync(join(warn.runDir, "fetch-log.jsonl"), "utf8").includes("normalizeGroupByDedup"));
    const falseNf = (await pull({ faults: [{ match: ["describe", "p-unlisted"], kind: "not-found", times: 1 }] }));
    check("a seeded false not-found is re-checked and cleared: the program is in the snapshot, not among the deleted", falseNf.snapshot.dimensions.programs.some((p) => p.id === "p-unlisted") && falseNf.snapshot.honesty.excluded.deletedPrograms.programs === 1 && falseNf.argv.filter((a) => a.includes("describe") && a.includes("p-unlisted")).length === 2);
    check("classifyFailure sorts stderr into auth-expired / timeout / not-found / outage / other",
      isDeepStrictEqual(["auth", "timeout", "not-found", "outage", "generic"].map((k) => classifyFailure({ stderr: FAULT_TEXT[k] })), ["auth-expired", "timeout", "not-found", "outage", "other"]) && classifyFailure({ stderr: "", timedOut: true }) === "timeout");
    // F-549 (CP-4): CLI 1.0.11 and later refuse an unknown field by name before any request. The words say
    // "not found", but it is the query's shape: classified shape-error, never retried, never settled as a
    // deleted program. The differential is the outage case above: the same unit, one call instead of two.
    check("F-549: a 1.0.11-and-later field refusal (Field \"X\" not found on <object>; Filter field …) is a shape-error to classifyFailure, never a not-found",
      classifyFailure({ stderr: FAULT_TEXT["field-refused"] }) === "shape-error" && classifyFailure({ stderr: FAULT_TEXT["filter-field-refused"] }) === "shape-error" && classifyFailure({ stderr: FAULT_TEXT["not-found"] }) === "not-found");
    const fieldRefused = (await pull({ faults: [{ match: '"name":"Source"},{"name":"AddressType"}', kind: "filter-field-refused", times: 99 }] }));
    check("F-549: a field refusal on an rp run is made once (not retried as a not-found) and recorded as shape-error; the run is partial",
      fieldRefused.summary.status === "partial" && fieldRefused.summary.failed.length === 1 && fieldRefused.summary.failed[0].kind === "shape-error" && fieldRefused.argv.filter((a) => a.join(" ").includes('"name":"Source"},{"name":"AddressType"}')).length === 1, fieldRefused.summary);
    const describeRefused = (await pull({ faults: [{ match: ["describe", "p-unlisted"], kind: "field-refused", times: 99 }] }));
    check("F-549: a field refusal on a describe is never settled as a deleted program: one call, failed as shape-error, no notFound record",
      describeRefused.argv.filter((a) => a.includes("describe") && a.includes("p-unlisted")).length === 1 && describeRefused.summary.failed.some((f) => f.family === "describe" && f.kind === "shape-error") && !readFileSync(join(describeRefused.runDir, "fetch-log.jsonl"), "utf8").split("\n").some((l) => l.includes("p-unlisted") && l.includes('"notFound":true')), describeRefused.summary);
  }

  // ── Calls in flight side by side ─────────────────────────────────────────
  // The in-process transport holds several calls at once (each answer lands a little after it was asked for). What
  // is pulled, and what it reduces to, must not depend on that; only how long it takes and how that is said may.
  {
    const DELAY = 60;
    const one = (await pull({ kb: true, delayMs: DELAY }));
    const three = (await pull({ kb: true, overlap: 3, delayMs: DELAY }));
    check("overlap: three calls are in flight at once, never a fourth, and one at a time stays one", three.flight.most === 3 && one.flight.most === 1, [one.flight.most, three.flight.most]);
    check("overlap: the pull with calls in flight side by side reduces to the snapshot the one-at-a-time pull reduces to",
      three.summary.status === "ok" && isDeepStrictEqual(three.snapshot, one.snapshot) && isDeepStrictEqual(three.snapshot, base.snapshot), firstDiff(three.snapshot, one.snapshot));
    // Bus F-627 (the count): the progress line's figures are the WHOLE run's — every call made, the reads before the
    // facts included — so "of about N" is the calls the run makes, on every line, give or take the calls no plan can
    // foresee (a retry, a cut), and the first line already counts the reads that came before it. (Before the fix the
    // lines read the facts' calls alone: on this pull about 16 short of what was made.)
    for (const [label, run] of /** @type {Array<[string, *]>} */ ([["one at a time", one], ["three at once", three]])) {
      const made = run.summary.calls.made;
      const slack = 1 + run.summary.calls.retried + run.summary.calls.split;
      check(`F-627 progress (${label}): every line's "of about" is within ${slack} of the calls this run makes in all (${made}), and the first line counts the token read, the program list, the schemas and the first reads before it`,
        run.progressLines.length >= 2 && run.progressLines.every((x) => Math.abs(x.p.planned - made) <= slack && x.line.startsWith(`progress: ${x.p.made} of about ${x.p.planned} calls`)) && run.progressLines[0].p.made > 5,
        [run.summary.calls, run.progressLines.map((x) => [x.p.made, x.p.planned])]);
    }
    const sorted = (argv) => argv.map((a) => a.join(" ")).sort();
    check("overlap: the same calls are made, each once, whatever was in flight beside them",
      isDeepStrictEqual(sorted(three.argv), sorted(one.argv)) && isDeepStrictEqual(three.summary.calls, one.summary.calls), [three.summary.calls, one.summary.calls]);
    // The pace: a call's time is shared among the calls in flight beside it, so a family's seconds per call are what
    // one more call adds to the pull's length. One at a time that is the call's own length; three at once, a third.
    // The two fact families with the most calls: every call of theirs had others in flight beside it.
    const busiest = ["template", "account"].filter((f) => (three.summary.measuredPace[f]?.calls ?? 0) >= 6);
    const secondsOf = (run) => Object.values(run.summary.measuredPace).reduce((s, x) => s + x.calls * x.seconds, 0);
    // What a pull KEEPS as its pace is each call's own length, whatever was in flight beside it (the plan that prices
    // from it divides by the calls in flight then): the same figures one at a time and three at once.
    check("overlap pace: the pace a pull keeps is each call's own length, the same with three in flight as one at a time, and carries no mark of how it ran",
      busiest.length === 2 && Object.values(one.summary.measuredPace).every((x) => x.seconds === DELAY / 1000 && Object.keys(x).sort().join() === "calls,seconds") &&
        Object.values(three.summary.measuredPace).every((x) => x.seconds === DELAY / 1000 && Object.keys(x).sort().join() === "calls,seconds") && secondsOf(three) === secondsOf(one),
      [three.summary.measuredPace, secondsOf(three), secondsOf(one)]);
    // What the PROGRESS line prices the calls left from is each call's share of the clock. The transport here says
    // every call took 6 s (and answers in a few milliseconds): once no family is priced from the plan any more, a
    // call left costs about 6 s one at a time and about 2 s with three in flight.
    const SAID = 6000;
    // The part of "left" priced from what the run measured (left less the plan's part), at its largest over the run:
    // the same calls are left at that point either way, so the two runs differ by the price of a call alone.
    const measuredLeft = (run) => Math.max(0, ...run.progressLines.map((x) => x.p.leftSeconds - x.p.planSeconds));
    // A mass-send day at a small page: the account family is cut into many calls, so many are still left once every family has been seen.
    const manyCalls = { variant: { massDay: true }, raw: { pageSize: 20 } };
    const leftOne = measuredLeft((await pull({ ...manyCalls, delayMs: 5, saidMs: SAID })));
    const leftThree = measuredLeft((await pull({ ...manyCalls, overlap: 3, delayMs: 5, saidMs: SAID })));
    check("overlap progress: what is left is priced at each call's share of the clock — with three in flight the measured part of \"left\" is about a third of what it is one at a time, for the same calls",
      leftOne > 120 && leftThree / leftOne > 0.2 && leftThree / leftOne < 0.5,
      [leftOne, leftThree]);
    check("overlap progress: the line ends by saying how many calls are in flight, and the record carries it; one at a time neither does (owner ruling 2026-12-13)",
      three.progressLines.length >= 2 && three.progressLines.every((x) => x.p.atATime === 3 && x.line.endsWith(", 3 calls at a time") && /^progress: \d+ of about \d+ calls made this run · /.test(x.line)) &&
        one.progressLines.length >= 2 && one.progressLines.every((x) => !("atATime" in x.p) && !/calls at a time/.test(x.line) && / at this run's pace(?: \(.*\))?$|not yet seen\)$/.test(x.line)),
      [three.progressLines.at(-1)?.line, one.progressLines.at(-1)?.line]);
    // A transport that stops holding calls side by side in the middle of a batch (a run that falls back to one CLI
    // start per call there): the lanes thin out to one instead of queueing calls behind it, the progress line stops
    // saying how many at a time, and the pull still reduces to the same snapshot.
    const dropped = (await pull({ kb: true, overlap: 3, delayMs: 10, dropAfter: 30 }));
    check("overlap dropped mid-batch: once the transport holds one call at a time the pull asks for one at a time (no call queued beside another), its later progress lines say nothing of calls at a time, and the snapshot is the same",
      dropped.flight.most === 3 && dropped.flight.mostAfterDrop === 1 && dropped.summary.status === "ok" && isDeepStrictEqual(dropped.snapshot, base.snapshot) &&
        dropped.progressLines.length >= 2 && !/calls at a time/.test(dropped.progressLines.at(-1).line),
      [dropped.flight, dropped.summary.status, dropped.progressLines.at(-1)?.line]);
    // The PLAN is priced for the calls the pull holds in flight: a family the pull asks for side by side at its
    // one-at-a-time price over the MEASURED speedup at three in flight (pullSpeedup, bus F-627: calls side by side share
    // the server, so three at once is never three times as fast); the reads that always run one after another, and what
    // the plan proposes describe-batch should fetch (one after another too), at their own.
    const planOne = (await pull({ kb: true, phase: "plan" })).summary.estimate;
    const planThree = (await pull({ kb: true, phase: "plan", overlap: 3, delayMs: 5 })).summary.estimate;
    const sideBySide = ["account", "template", "uniques-window", "click-json", "health-bounce-sample", "account-names"];
    const oneAfterAnother = ["whoami", "programs", "schema", "describe", "sent-since", "account-lookup", "account-pick", "account-days"];
    // A shared price is kept to the millisecond.
    const near = (a, b) => Math.abs(a - b) < 0.001 * 600;
    const third = (s) => Math.round((s / pullSpeedup(3)) * 1000) / 1000;
    check("overlap plan: with three calls in flight the plan prices each family the pull asks for side by side at its one-at-a-time seconds over the measured speedup at three, the one-after-another reads and the proposed describes and template fetches at their own, and says so (atATime); one at a time nothing moves",
      pullSpeedup(3) > 1 && pullSpeedup(3) < 3 && planThree.atATime === 3 && planOne.atATime === undefined && sideBySide.filter((f) => f in planOne.secondsPerCall).length >= 4 && sideBySide.every((f) => !(f in planOne.secondsPerCall) || planThree.secondsPerCall[f] === third(planOne.secondsPerCall[f])) &&
        oneAfterAnother.every((f) => planThree.secondsPerCall[f] === planOne.secondsPerCall[f]) &&
        // The plan's own figure sums back from its recorded table and its calls by family.
        Object.keys(planThree.full.byFamily).every((f) => f in planThree.secondsPerCall) && near(Object.entries(planThree.full.byFamily).reduce((s, [f, n]) => s + n * planThree.secondsPerCall[f], 0), planThree.full.seconds) && isDeepStrictEqual(planThree.thisRun.byFamily, planOne.thisRun.byFamily) &&
        planThree.thisRun.seconds < planOne.thisRun.seconds && planThree.thisRun.seconds > planOne.thisRun.seconds / pullSpeedup(3) - 1 &&
        planThree.kb.refreshSeconds === planOne.kb.refreshSeconds && planThree.templates.secondsEach === planOne.templates.secondsEach && planThree.templates.seconds === planOne.templates.seconds,
      [planThree.atATime, planThree.thisRun.seconds, planOne.thisRun.seconds, planThree.kb.refreshSeconds, planOne.kb.refreshSeconds]);
    // The table itself, family by family (the plan's recorded table names only the families it counts, so the
    // report runs a pull never asks for side by side are held here): shared, a family the pull runs in its lanes;
    // at its own length, every read that decides what is asked next, named in the table or not.
    const sharedAt3 = sharedSecondsTable({ account: 6, "sent-since": 6, "account-lookup": 6, "account-pick": 6, "account-days": 6, whoami: 6, programs: 6, schema: 6, describe: 6 }, 3);
    const at3 = (s) => Math.round((s / pullSpeedup(3)) * 1000) / 1000;
    check("the price table for three calls in flight: a family the pull asks for side by side over the measured speedup at three; sent-since, the account timeline's lookup, pick and day reads, the token read, the program list, the schemas and the describes at their own; a report-run family no table names at the unpriced price over that speedup; and with one call in flight the table as it was given",
      sharedAt3.account === at3(6) && ["sent-since", "account-lookup", "account-pick", "account-days", "whoami", "programs", "schema", "describe"].every((f) => sharedAt3[f] === 6) &&
        sharedAt3["click-json"] === at3(UNPRICED_FAMILY_SECONDS) && isDeepStrictEqual(sharedSecondsTable({ account: 6 }, 1), { account: 6 }),
      sharedAt3);
    // Failures are listed in the plan's order, not in the order the answers landed. Two kinds of fact call fail (the
    // click detail, and every read of the survey object); the kind the plan makes FIRST is made to land last.
    const CLICK = '"LinkClickedJson"';
    const SURVEY_OBJECT = "survey_participant";
    const twoFaults = [{ match: CLICK, kind: "generic", times: 99 }, { match: ["rp run", SURVEY_OBJECT], kind: "generic", times: 99 }];
    const failedOne = (await pull({ kb: true, delayMs: 5, faults: twoFaults }));
    const failIds = (run) => run.summary.failed.map((f) => f.id);
    const firstIsClick = failedOne.summary.failed[0]?.family === "click-json";
    const failedThree = (await pull({ kb: true, overlap: 3, delayMs: 5, faults: twoFaults, slow: { match: firstIsClick ? CLICK : SURVEY_OBJECT, ms: 150 } }));
    const landed = failedThree.progress.filter((l) => / failed: /.test(l)).map((l) => l.split(" ")[0]);
    check("overlap failures: the failed calls and the status are the one-at-a-time pull's, listed in the plan's order though they landed in another",
      new Set(failedOne.summary.failed.map((f) => f.family)).size >= 2 && isDeepStrictEqual(failIds(failedThree), failIds(failedOne)) && !isDeepStrictEqual(landed, failIds(failedOne)) && isDeepStrictEqual([...landed].sort(), [...failIds(failedOne)].sort()) &&
        failedThree.summary.status === "partial" && failedOne.summary.status === "partial",
      [failedThree.summary.status, failIds(failedThree), failIds(failedOne), landed]);
    // A health read that fails costs its part alone, in flight side by side as one at a time.
    const healthFault = [{ match: ["rp run", '"BouncedReason"'], kind: "generic", times: 99 }];
    const healthOne = (await pull({ kb: true, delayMs: 5, faults: healthFault }));
    const healthThree = (await pull({ kb: true, overlap: 3, delayMs: 5, faults: healthFault }));
    check("overlap health: a health read that fails is listed under its part and never among the pull's failures, the same parts and kinds as one at a time, and the snapshot is the same",
      Object.keys(healthOne.summary.health.unread).length >= 1 && isDeepStrictEqual(healthThree.summary.health, healthOne.summary.health) && healthThree.summary.failed.length === 0 && healthThree.summary.status === "ok" && isDeepStrictEqual(healthThree.snapshot, healthOne.snapshot),
      [healthThree.summary.status, healthThree.summary.health, healthOne.summary.health]);
    // The login dies under calls in flight: the run stops once, what landed is kept, and the next run finishes it.
    const stopDir = join(ROOT, "overlap-resume");
    const stoppedRun = (await pull({ kb: true, overlap: 3, delayMs: 5, runDir: stopDir, faults: [{ match: "rp run", kind: "auth", skip: 20, times: 9999 }] }));
    const finished = (await pull({ kb: true, overlap: 3, delayMs: 5, runDir: stopDir }));
    check("overlap stop: a login that dies under calls in flight stops the run as token-expired, with what is left priced, and the same run directory finishes to the same snapshot",
      stoppedRun.summary.status === "token-expired" && stoppedRun.snapshot === null && stoppedRun.summary.remaining?.calls > 0 &&
        finished.summary.status === "ok" && finished.summary.calls.reused >= 10 && isDeepStrictEqual(finished.snapshot, base.snapshot),
      [stoppedRun.summary.status, stoppedRun.summary.stopped, finished.summary.status, finished.summary.calls]);
    // Calls die of the login together while the token reads live (F-581's case): they share ONE read of it. The
    // pull's first five report runs are the five count-first reads, asked for side by side: all five die once.
    const sharedRead = (await pull({ kb: true, overlap: 5, delayMs: 30, faults: [{ match: "rp run", kind: "auth", times: 5 }] }));
    const whoamis = (run) => run.argv.filter((a) => a.length === 1 && a[0] === "whoami").length;
    check("overlap token re-read: five calls that die of the login side by side share ONE read of the token, each is made once more, and the pull finishes to the same snapshot",
      sharedRead.flight.most === 5 && whoamis(sharedRead) === 1 + 1 && sharedRead.summary.calls.retried === base.summary.calls.retried + 5 && sharedRead.progress.filter((l) => /reads live: trying once more/.test(l)).length === 5 &&
        sharedRead.summary.status === "ok" && isDeepStrictEqual(sharedRead.snapshot, base.snapshot),
      [whoamis(sharedRead), sharedRead.summary.calls, sharedRead.summary.status, sharedRead.flight.most]);
  }

  // ── The token ────────────────────────────────────────────────────────────
  {
    const dead = (await pull({ variant: { token: { state: "expired" } } }));
    check("token pre-flight: an expired token stops the run at whoami, before any tenant call", dead.summary.status === "token-expired" && dead.argv.length === 1 && /gs-admin login/.test(dead.summary.stopped));
    const dir = join(ROOT, "resume-in-process");
    const first = (await pull({ runDir: dir, faults: [{ match: "rp run", kind: "auth", skip: 12, times: 9999 }] }));
    check("an expired token stops cleanly: status token-expired, the calls already made kept, nothing reduced", first.summary.status === "token-expired" && first.snapshot === null && first.summary.calls.made > 12 && first.summary.failed.length === 0, first.summary);
    const second = (await pull({ runDir: dir }));
    check("…and stays resumable: the second run re-reads whoami, skips every call already answered, makes only the rest, and reduces to the baseline's facts",
      second.summary.status === "ok" && second.summary.calls.reused >= 12 && second.summary.calls.made + second.summary.calls.reused === base.summary.calls.made - base.summary.calls.retried + base.summary.calls.reused + 1 && second.argv[0][0] === "whoami" && isDeepStrictEqual(second.snapshot.facts, (await pull({})).snapshot.facts), [second.summary.calls, base.summary.calls]);
    // F-518 (reopened at S5-V's fourth sitting): a run stopped on the login prices what is LEFT of the plan, at or
    // below the whole, falling as calls land, also when the stop falls inside the account family after units were
    // cut (a mass-send program-day at a small page forces cuts down to the address rung, every piece of which the
    // estimator prices like the whole program-month). Each stop is a fresh run of the same plan, stopped later each time.
    const small = { pageSize: 20 };
    const mass = { massDay: true };
    const whole = (await pull({ variant: mass, raw: small, phase: "plan" })).summary.estimate.thisRun;
    const totalRp = rpRuns((await pull({ variant: mass, raw: small })).argv).length;
    const stops = await mapSeq([0.15, 0.3, 0.45, 0.55, 0.65, 0.75, 0.85, 0.95], async (f, i) => {
      const runDir = join(ROOT, `f518-${i}`);
      const stoppedRun = (await pull({ variant: mass, raw: small, runDir, faults: [{ match: "rp run", kind: "auth", skip: Math.floor(totalRp * f), times: 9999 }] }));
      const log = readFileSync(join(runDir, "fetch-log.jsonl"), "utf8").trim().split("\n").map((l) => JSON.parse(l));
      const remaining = (await pull({ variant: mass, raw: small, runDir, phase: "plan" })).summary.estimate.thisRun.remaining;
      return { status: stoppedRun.summary.status, made: stoppedRun.summary.calls.made, accountCut: log.some((r) => r.family === "account" && (r.truncated || r.status === "split")), remaining, atStop: stoppedRun.summary.remaining };
    });
    check("F-518 a stopped run's remainder is never above the whole and falls as calls land: eight stops of the same plan, later each time, some inside the account family after its units were cut, each priced at or below the plan, none above the stop before it, and below the whole once anything was made; the stop carries the same remainder the resume's plan prices",
      whole.calls > 0 && stops.every((s) => s.status === "token-expired") && stops.some((s) => s.accountCut) &&
        stops.every((s) => s.remaining.calls <= whole.calls && s.remaining.seconds <= whole.seconds && s.remaining.units <= whole.units && s.remaining.calls < whole.calls) &&
        stops.every((s, i) => i === 0 || (s.remaining.calls <= stops[i - 1].remaining.calls && s.remaining.seconds <= stops[i - 1].remaining.seconds)) && stops.every((s) => isDeepStrictEqual(s.atStop, s.remaining)),
      { whole: { calls: whole.calls, seconds: whole.seconds, units: whole.units }, stops: stops.map((s) => [s.made, s.accountCut, s.remaining.calls, s.remaining.seconds, s.remaining.units]) });
    let clock = 0;
    const short = (await pull({ variant: { token: { state: "valid", seconds: 60 } }, now: () => (clock += 5000) }));
    check("a run that would outlast the token stops before the call that would cross it, and says so", short.summary.status === "token-expired" && /would expire/.test(short.summary.stopped) && short.argv.length < 12 && short.argv.length > 2, [short.summary, short.argv.length]);
    check("parseWhoami decides on the lines, never the exit code: valid with its seconds, expired, none, and the host from Base URL",
      isDeepStrictEqual(parseWhoami("Base URL: https://acme.gainsightcloud.com\nToken: valid (expires in 3252s)"), { tokenState: "valid", expiresInSeconds: 3252, baseUrl: "https://acme.gainsightcloud.com", host: "acme.gainsightcloud.com" }) &&
        parseWhoami("Base URL: (not set)\nToken: none — run 'gs-admin login'").tokenState === "none" && parseWhoami("Base URL: (not set)\nToken: none").host === null && parseWhoami("Token: expired").tokenState === "expired" && parseWhoami("").tokenState === "unreadable");
  }

  // ── Schema validation ─────────────────────────────────────────────────────
  {
    const t = buildTenant({ dropSchemaField: { object: "email_log_v2", field: "AddressType" } });
    const all = JSON.parse(answer(["--json", "rp", "run", "--object", "email_log_v2", "--show-fields", '[{"name":"Gsid","aggregation":"COUNT"}]', "--where-filters", '{"conditions":[{"leftOperand":{"fieldName":"AddressType"},"operator":"EQ","rightOperand":{"value":"To"}}]}', "--page-size", "10"], t).stdout)[0].count_of_email_log_v2_Gsid.v;
    check("the hazard the rule exists for: a where-filter on a field the schema lacks is silently dropped and the query widens (CC copies come back)", all === t.tables.email_log_v2.length);
    const p = (await pull({ variant: { dropSchemaField: { object: "email_log_v2", field: "AddressType" } } }));
    check("every filter field is validated against rp schema first: the run refuses, naming the field, before any rp run is made", /email_log_v2\.AddressType \(filter\) is not in the object's schema/.test(String(p.error?.message)) && rpRuns(p.argv).length === 0, String(p.error?.message));
    const noSurvey = (await pull({ variant: { noSurveyObject: true } }));
    check("an object with no schema is read as unavailable, not as empty: responses are unknown for every program and no survey call is made",
      noSurvey.summary.status === "ok" && Object.values(noSurvey.snapshot.meta.metricAvailability.responses.programs).every((x) => x.state === "unknown" && x.evidence.surveyParticipants === null) && !rpRuns(noSurvey.argv).some((a) => flag(a, "--object") === "survey_participant") && noSurvey.snapshot.caveats.some((c) => c.id === "responses-unreadable"));
  }

  // ── Selectors ─────────────────────────────────────────────────────────────
  {
    check("a CRLF id list works: parseIdList strips the carriage returns and a BOM", isDeepStrictEqual(parseIdList(String.fromCharCode(0xfeff) + "p-onboard\r\np-nps\r\n\r\n"), ["p-onboard", "p-nps"]));
    const byIds = (await pull({ raw: { ids: parseIdList("p-onboard\r\np-nps\r\n") } }));
    check("…and the ids select exactly those programs, with no carriage return reaching a filter; the rest are counted as unselected",
      isDeepStrictEqual(byIds.snapshot.dimensions.programs.map((p) => p.id), ["p-nps", "p-onboard"]) && !byIds.argv.some((a) => a.join(" ").includes("\\r")) && byIds.snapshot.honesty.excluded.unselectedPrograms.programs === 4 && byIds.snapshot.honesty.excluded.unselectedPrograms.sent > 0);
    const byName = (await pull({ raw: { names: ["acme old promo"] } }));
    check("--name selects by program name, case-insensitively", isDeepStrictEqual(byName.snapshot.dimensions.programs.map((p) => p.id), ["p-promo"]));
    const since = (await pull({ raw: { sentSince: "40d" } }));
    const cut = "2026-08-06";
    const want = [...new Set(since.tenant.tables.email_log_v2.filter((r) => r.Source === "Advanced Outreach" && r.AddressType === "To" && r.ExecutedDate.slice(0, 10) >= cut && r.SourceId !== "p-gone").map((r) => r.SourceId))].sort();
    check("--sent-since picks only programs with a send since then, resolved from one cheap tenant-wide call, and is separate from the reporting window: the picked programs keep all 13 months",
      isDeepStrictEqual(since.snapshot.dimensions.programs.map((p) => p.id), want) && want.length >= 3 && !want.includes("p-promo") && since.snapshot.facts.byTemplate.some((r) => r.month === "2025-09") && since.snapshot.meta.params.selector.sentSince.date === cut, [since.snapshot.dimensions.programs.map((p) => p.id), want]);
    let bad = "";
    try { resolveParams({ today: TODAY, sentSince: "soon" }); } catch (e) { bad = e.message; }
    check("--sent-since takes a date, Nd or Nm, and refuses anything else", parseSentSince("2026-07-04", TODAY) === "2026-07-04" && parseSentSince("90d", TODAY) === "2026-06-17" && parseSentSince("3m", TODAY) === "2026-06-15" && parseSentSince("1m", "2026-03-31") === "2026-02-28" && parseSentSince("2026-02-30", TODAY) === null && /--sent-since takes/.test(bad));
  }

  // ── Click detail (R18) and the tracking state (R19) ──────────────────────
  {
    check("LinkClickedJson is unwrapped from its `{type=json, value=[…], null=true}` string, and a bare JSON array is read too",
      isDeepStrictEqual(readLinkClicks('{type=json, value=[{"url":"https://www.example.com/a","clickedCount":2,"ip":"203.0.113.7"}], null=true}'), { content: 1, other: 0, byInput: 0, unreadable: false }) &&
        isDeepStrictEqual(readLinkClicks('[{"url":"mailto:cs@acme.com","clickedCount":1,"ip":"203.0.113.7"}]'), { content: 0, other: 1, byInput: 0, unreadable: false }) && readLinkClicks("{type=json, value=, null=true}").unreadable === true && readLinkClicks(null).unreadable === true);
    check("click rate counts content links only: unsubscribe and mailto links are not content, and a link that cannot be read counts as neither",
      classifyLink("https://www.example.com/guide") === "content" && classifyLink("https://mail.example.com/unsubscribe?t=1") === "unsubscribe" && classifyLink("MAILTO:cs@acme.com") === "mailto" && classifyLink("https://x.example.com/email-preferences") === "unsubscribe" && classifyLink("") === "unreadable" && classifyLink(undefined) === "unreadable");
    const files = readdirSync(join(base.runDir, "calls")).map((f) => readFileSync(join(base.runDir, "calls", f), "utf8")).join("\n");
    check("the clicker's ip is dropped at fetch time, and so are the URLs: no payload file on disk holds either", !files.includes("203.0.113.") && !files.includes("example.com/guide") && !files.includes("unsubscribe?") && base.tenant.tables.email_log_v2.some((r) => r.LinkClickedJson?.includes("203.0.113.")));
    check("clicked sends are counted honestly: content, non-content only, unreadable and detail-missing add up to the clicked sends pulled",
      S.honesty.clicks.clickedSends === S.honesty.clicks.withContentClick + S.honesty.clicks.nonContentOnly + S.honesty.clicks.unreadable + S.honesty.clicks.detailMissing && S.honesty.clicks.nonContentOnly > 0 && S.honesty.clicks.withContentClick === O.rows.filter((r) => r._contentClick).length, S.honesty.clicks);
    const raw = (await pull({ variant: { rawClickJson: true } }));
    check("a tenant whose LinkClickedJson has no wrapper reduces to the same facts", isDeepStrictEqual(raw.snapshot.facts, (await pull({})).snapshot.facts));

    // The five R19 fixtures, on one pull: no click is recorded from December
    // 2025 on, and TPL-1's reading (supplied here by hand) covers three templates.
    const linkSettings = {
      "tpl-nps": { reading: "tracked-link-present", asOf: "2026-09-01" },
      "tpl-renew-b": { reading: "links-none-tracked", asOf: "2026-09-01" },
      "tpl-renew": { reading: "links-none-tracked", asOf: "2026-09-01" },
      "tpl-welcome": { reading: "links-none-tracked", asOf: "2026-09-01" },
      "tpl-unlisted": { reading: "unreadable", asOf: "2026-09-01" },
    };
    const five = (await pull({ linkSettings })).snapshot;
    const R = copyOf(five);
    const row = (t, f = (_row) => true) => R.facts.byTemplate.find((r) => r.templateId === t && f(r));
    check("R19 fixture 1: content-link clicks in the period → tracked, and the count is the count", clickAvailability(R, "tpl-welcome").state === "tracked" && readClicked(R, row("tpl-welcome", (r) => r.clicked > 0)).value > 0);
    const hist = (await pull({ variant: { noClicksFrom: "2025-12-01" }, linkSettings })).snapshot;
    const quiet = hist.facts.byTemplate.find((r) => r.templateId === "tpl-promo" && r.month === "2025-12" && r.recipientClass === "external");
    check("R19 fixture 2: clicks in the template's history but none in the period → tracked at 0: a real 0",
      clickAvailability(hist, "tpl-promo").state === "tracked" && clickAvailability(hist, "tpl-promo").evidence.clickHistory.lastMonth === "2025-11" && quiet.delivered > 0 && isDeepStrictEqual(readClicked(hist, quiet), { state: "tracked", value: 0 }));
    check("R19 fixture 3: never clicked, and the link-settings reading shows a tracked link → tracked at 0",
      isDeepStrictEqual(readClicked(R, row("tpl-nps")), { state: "tracked", value: 0 }) && isDeepStrictEqual(clickAvailability(R, "tpl-nps").evidence, { clickHistory: { everClicked: false, firstMonth: null, lastMonth: null }, linkSettings: { reading: "tracked-link-present", asOf: "2026-09-01" } }));
    check("R19 fixture 4: never clicked, and the reading shows links but none tracked → not-tracked, with no value at all", isDeepStrictEqual(readClicked(R, row("tpl-renew-b")), { state: "not-tracked", value: null }));
    check("R19 fixture 5: never clicked, and no reading → unknown, the value shown beside its marker", isDeepStrictEqual(readClicked(R, row("tpl-day7")), { state: "unknown", value: 0 }) && clickAvailability(R, "tpl-day7").evidence.linkSettings === null);
    check("detection never guesses: an unreadable reading is unknown, and a template the snapshot does not list is unknown", clickAvailability(R, "tpl-unlisted").state === "tracked" && decideClickState({ everClicked: false, reading: "unreadable" }) === "unknown" && decideClickState({ everClicked: false, reading: null }) === "unknown" && clickAvailability(R, "tpl-never-seen").state === "unknown" && readClicked(R, { templateId: null, clicked: 0 }).state === "unknown");
    // Since TPL-1 the KB doc's own reading decides a never-clicked template: tpl-renew's doc says links, none tracked.
    check("unsubscribe-link clicks never count as evidence: a template whose only recorded clicks are on the unsubscribe link has no click history, and its sends count 0 clicked; its state is then the KB doc's reading (links, none tracked: not-tracked), never tracked",
      base.tenant.tables.email_log_v2.some((r) => r.EmailTemplateId === "tpl-renew" && r.LinkClickedCount > 0) && clickAvailability(S, "tpl-renew").state === "not-tracked" && clickAvailability(S, "tpl-renew").evidence.clickHistory.everClicked === false && clickAvailability(S, "tpl-renew").evidence.linkSettings.reading === "links-none-tracked" &&
        clickAvailability((await pull({})).snapshot, "tpl-renew").state === "unknown" && S.facts.byTemplate.filter((r) => r.templateId === "tpl-renew").every((r) => r.clicked === 0));
    check("click history decides before the link settings: a clicked template stays tracked whatever the reading says", clickAvailability(R, "tpl-welcome").state === "tracked" && clickAvailability(R, "tpl-welcome").evidence.linkSettings.reading === "links-none-tracked");
    // ENG-1's accessor floor.
    const states = new Set(Object.values(R.meta.metricAvailability.clicks.templates).map((t) => t.state));
    check("each of the three tracking states round-trips through JSON", isDeepStrictEqual([...states].sort(), ["not-tracked", "tracked", "unknown"]) && isDeepStrictEqual(R, five));
    check("a tracked 0 reads as 0", readClicked(R, row("tpl-nps")).value === 0 && row("tpl-nps").clicked === 0);
    check("a not-tracked metric cannot be read as 0 by any accessor: readClicked gives null for every row of a not-tracked template, readResponses gives null for every figure of a not-tracked program",
      R.facts.byTemplate.filter((r) => r.templateId === "tpl-renew-b" || r.templateId === "tpl-renew").every((r) => readClicked(R, r).value === null) &&
        isDeepStrictEqual(readResponses(R, "p-onboard"), { state: "not-tracked", basis: "all-time", submitted: null, partiallySubmitted: null, anyResponse: null, participants: null }) &&
        isDeepStrictEqual(readResponses(R, "p-onboard", R.dimensions.months), { state: "not-tracked", basis: "months", submitted: null, partiallySubmitted: null, anyResponse: null, participants: null }));
    // The per-program roll-up (V0 shape 1), one check per case. Each reduces
    // the baseline run again under a link-settings reading that makes the mix.
    const rolled = (settings, p) => programClickAvailability(reduceEngagement(loadRun(base.runDir, { linkSettings: settings })), p);
    const none = (t) => ({ [t]: { reading: "links-none-tracked", asOf: "2026-09-01" } });
    check("roll-up, tracked + unknown: a program with one tracked template and one unknown reads unknown, and the counts say 1 and 1",
      isDeepStrictEqual(rolled(null, "p-onboard"), { state: "unknown", templates: { tracked: 1, notTracked: 0, unknown: 1 } }), rolled(null, "p-onboard"));
    check("roll-up, tracked + not-tracked: a program with one tracked template and one not-tracked reads unknown, never tracked and never not-tracked",
      isDeepStrictEqual(rolled(none("tpl-day7"), "p-onboard"), { state: "unknown", templates: { tracked: 1, notTracked: 1, unknown: 0 } }), rolled(none("tpl-day7"), "p-onboard"));
    check("roll-up, all tracked: a program reads tracked only when every one of its templates is, so its 0% is a real 0%",
      isDeepStrictEqual(rolled({ "tpl-day7": { reading: "tracked-link-present", asOf: "2026-09-01" } }, "p-onboard"), { state: "tracked", templates: { tracked: 2, notTracked: 0, unknown: 0 } }) &&
        isDeepStrictEqual(rolled(null, "p-promo"), { state: "tracked", templates: { tracked: 1, notTracked: 0, unknown: 0 } }), rolled(null, "p-promo"));
    check("roll-up, all not-tracked: a program reads not-tracked only when every one of its templates is",
      isDeepStrictEqual(rolled({ ...none("tpl-renew"), ...none("tpl-renew-b") }, "p-renew"), { state: "not-tracked", templates: { tracked: 0, notTracked: 2, unknown: 0 } }), rolled({ ...none("tpl-renew"), ...none("tpl-renew-b") }, "p-renew"));
    // tpl-renew's not-tracked comes from its KB doc's reading (TPL-1); the file's unreadable reading on tpl-renew-b overrides its doc's.
    check("roll-up, not-tracked + unknown reads unknown; so does a program whose sends name no template, and one the snapshot does not list",
      isDeepStrictEqual(rolled({ "tpl-renew-b": { reading: "unreadable", asOf: "2026-09-01" } }, "p-renew"), { state: "unknown", templates: { tracked: 0, notTracked: 1, unknown: 1 } }) &&
        isDeepStrictEqual(programClickAvailability(R, "p-pilot"), { state: "unknown", templates: { tracked: 0, notTracked: 0, unknown: 1 } }) && programClickAvailability(R, "p-nobody").state === "unknown");
    check("responses: a program with survey participants is tracked, one with none on a readable object is not-tracked", R.meta.metricAvailability.responses.programs["p-nps"].state === "tracked" && R.meta.metricAvailability.responses.programs["p-onboard"].state === "not-tracked" && R.meta.metricAvailability.responses.programs["p-onboard"].evidence.surveyParticipants === 0);
    for (const bad of [{ ...R, schemaVersion: 2 }, { ...R, schemaVersion: "1" }, { ...R, schemaVersion: undefined }, { ...R, kind: "accountTimeline" }, null, []]) {
      let msg = "";
      try { openSnapshot(bad); } catch (e) { msg = e.message; }
      check(`a snapshot with an unknown schemaVersion is refused loudly (${JSON.stringify(bad?.schemaVersion)} / kind ${JSON.stringify(bad?.kind)})`, /refusing to read it \(T-10\)/.test(msg), msg);
    }
    check("openSnapshot returns a current snapshot unchanged", openSnapshot(R) === R && T10_SCHEMA_VERSION === 1);
  }

  // ── F-470 · the tenant's own unsubscribe link ─────────────────────────────
  {
    const page = `${OWN_SITE_UNSUBSCRIBE}/topics?u=7`;
    const INPUT = [OWN_SITE_UNSUBSCRIBE];
    const LINKS = [parseUnsubscribeLink(OWN_SITE_UNSUBSCRIBE)];
    const variant = { ownSiteUnsub: true };
    const off = (await pull({ variant }));
    const on = (await pull({ variant, raw: { unsubscribeLinks: INPUT } }));
    const A = off.snapshot;
    const B = on.snapshot;
    const tpl = (s) => factMap(s.facts.byTemplate, (r) => [r.programId, r.templateId, r.month, r.recipientClass]);
    const clicked = (s, t) => s.facts.byTemplate.filter((r) => r.templateId === t).reduce((x, r) => x + r.clicked, 0);
    const named = on.tenant.tables.email_log_v2.filter((r) => r.SourceId === "p-prefs" && r.LinkClickedJson?.includes(`${OWN_SITE_UNSUBSCRIBE}/`));
    check("F-470 fixture: the unsubscribe link is a page on the company's own site that no generic pattern matches, and sends were clicked on it",
      NON_CONTENT_LINK_RULES.every((rule) => !rule.re.test(page)) && named.length > 3 && named.some((r) => r.EmailTemplateId === "tpl-prefs"));
    check("F-470: without the input the own-site unsubscribe link reads as content: its clicks are counted, and the template clicked on nothing else reads tracked",
      classifyLink(page) === "content" && clicked(A, "tpl-prefs") > 0 && clickAvailability(A, "tpl-prefs").state === "tracked" && !sameMap(tpl(A), oracle(off.tenant, A).byTemplate) && A.honesty.clicks.byUnsubscribeInput === 0);
    check("F-470: with the input it reads as not content: every clicked count equals a straight count of the sends with a real content click",
      classifyLink(page, LINKS) === "unsubscribe" && sameMap(tpl(B), oracle(on.tenant, B).byTemplate) && clicked(B, "tpl-prefs") === 0 && clicked(B, "tpl-prefs-mix") > 0, diffMap(tpl(B), oracle(on.tenant, B).byTemplate));
    check("F-470: a template whose only clicks are on the named link reads unknown, never tracked, with no click history",
      clickAvailability(B, "tpl-prefs").state === "unknown" && clickAvailability(B, "tpl-prefs").evidence.clickHistory.everClicked === false && clickAvailability(B, "tpl-prefs-mix").state === "tracked" &&
        isDeepStrictEqual(programClickAvailability(B, "p-prefs"), { state: "unknown", templates: { tracked: 1, notTracked: 0, unknown: 1 } }));
    check("F-470: the honesty stats say what the input did: the sends clicked on a named link are counted, and those clicked on nothing else join the non-content-only count",
      B.honesty.clicks.byUnsubscribeInput === named.length && B.honesty.clicks.nonContentOnly - A.honesty.clicks.nonContentOnly === A.honesty.clicks.withContentClick - B.honesty.clicks.withContentClick && B.honesty.clicks.nonContentOnly > A.honesty.clicks.nonContentOnly, [A.honesty.clicks, B.honesty.clicks, named.length]);
    check("F-470: the input is echoed in meta.params, normalized (host and path, no scheme), and is empty when none was given",
      isDeepStrictEqual(B.meta.params.unsubscribeLinks, ["www.acme.com/mail-settings"]) && isDeepStrictEqual(A.meta.params.unsubscribeLinks, []));
    const files = readdirSync(join(on.runDir, "calls")).map((f) => readFileSync(join(on.runDir, "calls", f), "utf8")).join("\n");
    check("F-470: the named link's clicks are classified at fetch time like every other: no payload file holds a clicked URL", !files.includes("mail-settings") && files.includes('"byInput":1'));
    // The sibling the report did not list: the same site's OTHER pages stay content.
    check("F-470 sibling: a path that only begins like the named page stays content (whole segments match, never a prefix of one), and the look-alike's clicks are counted",
      classifyLink(`${OWN_SITE_UNSUBSCRIBE}-guide`, LINKS) === "content" && classifyLink("https://www.acme.com/", LINKS) === "content" && classifyLink("https://www.acme.com/pricing", LINKS) === "content" &&
        on.tenant.tables.email_log_v2.some((r) => r._contentClick && r.LinkClickedJson?.includes("-guide") && !r.LinkClickedJson.includes("/topics")));
    check("F-470: a named link matches whatever the scheme, letter case, query, trailing slash or sub-path, and on a subdomain of the named host; another site's page with the same path stays content",
      ["https://www.acme.com/mail-settings", "http://WWW.ACME.COM/Mail-Settings/", "https://www.acme.com/mail-settings?x=1#top", "www.acme.com/mail-settings/topics/weekly", "https://eu.www.acme.com/mail-settings"].every((u) => classifyLink(u, LINKS) === "unsubscribe") &&
        classifyLink("https://www.example.com/mail-settings", LINKS) === "content" && classifyLink("https://acme.com/mail-settings", LINKS) === "content");
    check("F-470: a value with no path names a whole host and its subdomains (an external preferences vendor), and nothing that merely ends in the same letters",
      classifyLink("https://links.example.net/u/abc", ["links.example.net"]) === "unsubscribe" && classifyLink("https://eu.links.example.net/", ["links.example.net"]) === "unsubscribe" && classifyLink("https://badlinks.example.net/u", ["links.example.net"]) === "content");
    check("F-470: the generic patterns are unchanged and still decide first: an unsubscribe wording needs no input, and mailto stays mailto on a named host",
      NON_CONTENT_LINK_RULES.length === 2 && classifyLink("https://mail.example.com/unsubscribe?t=1", LINKS) === "unsubscribe" && classifyLink("mailto:cs@acme.com", ["acme.com"]) === "mailto" && classifyLink("https://www.example.com/preferences-center") === "content");
    check("F-470: a mailto link to a named host is never counted as a link the input named", readLinkClicks('[{"url":"mailto:cs@acme.com","clickedCount":1}]', ["acme.com"]).byInput === 0 && readLinkClicks('[{"url":"https://www.acme.com/x","clickedCount":1}]', ["acme.com"]).byInput === 1);
    {
      // A run directory written before the input existed: its parameters have no list at all.
      const old = loadRun((await pull({ previous: copyOf((await pull({ variant: { cutoff: "2026-08-16" }, raw: { today: "2026-08-15", pulledAt: "2026-08-15T09:00:00-07:00" } })).snapshot) })).runDir, {});
      const prevAgain = copyOf((await pull({ variant: { cutoff: "2026-08-16" }, raw: { today: "2026-08-15", pulledAt: "2026-08-15T09:00:00-07:00" } })).snapshot);
      delete old.params.unsubscribeLinks;
      delete prevAgain.meta.params.unsubscribeLinks;
      check("F-470: parameters with no unsubscribe list at all read as none, not as a change: a selective pull still reduces as selective", reduceEngagement({ ...old, previous: prevAgain, previousStore: storeOf(prevAgain) }).meta.refresh.mode === "selective");
    }
    const two = resolveParams({ today: TODAY, unsubscribeLinks: ["www.acme.com/mail-settings?x=1", "links.example.net", "https://WWW.acme.com/mail-settings/"] }).unsubscribeLinks;
    check("F-470: the input repeats; values are normalized, de-duplicated and sorted, so the same links in any spelling are the same run", isDeepStrictEqual(two, ["links.example.net", "www.acme.com/mail-settings"]));
    for (const bad of ["mail-settings", "mailto:cs@acme.com", "ftp://files.acme.com/x", "https://user@www.acme.com/x", " "]) {
      let msg = "";
      try { resolveParams({ today: TODAY, unsubscribeLinks: [bad] }); } catch (e) { msg = e.message; }
      check(`F-470: resolveParams refuses an --unsubscribe-link that names no web host (${JSON.stringify(bad)})`, /--unsubscribe-link takes a link or a host/.test(msg), msg);
    }
    // A change to the input forces a full refresh, and click evidence classified under the old input is not carried.
    const prevOwn = copyOf((await pull({ variant: { ...variant, cutoff: "2026-08-16" }, raw: { today: "2026-08-15", pulledAt: "2026-08-15T09:00:00-07:00" } })).snapshot);
    const same = (await pull({ variant, previous: prevOwn })).snapshot;
    const changed = (await pull({ variant, raw: { unsubscribeLinks: INPUT }, previous: prevOwn })).snapshot;
    check("F-470: a change to the unsubscribe links forces a full refresh, and says so (carried months were classified under the old input)",
      same.meta.refresh.mode === "selective" && changed.meta.refresh.mode === "full" && /unsubscribe links changed/.test(changed.meta.refresh.why) && changed.facts.byTemplate.every((r) => r.provenance === "pulled") && isDeepStrictEqual(changed.facts, B.facts), changed.meta.refresh);
    check("F-470: click evidence classified under the old input is not carried: the template the previous snapshot called tracked on unsubscribe clicks reads unknown after the change, and tracked while the input is unchanged",
      clickAvailability(prevOwn, "tpl-prefs").state === "tracked" && clickAvailability(same, "tpl-prefs").state === "tracked" && clickAvailability(changed, "tpl-prefs").state === "unknown" && isDeepStrictEqual(changed.meta.metricAvailability, B.meta.metricAvailability));
    const back = (await pull({ variant, previous: copyOf(B), phase: "plan" })).summary.estimate;
    check("F-470: dropping the input is a change too: a snapshot pulled with it is not carried into a run without it", back.mode === "full" && /unsubscribe links changed/.test(back.why), back);
  }

  // ── F-471 · nothing is shown that is also grouped by ──────────────────────
  {
    // The CLI's key, spelled here on its own (R-10): object and field name, a
    // lookup path by the object its last hop lands on and its leaf.
    const keyOf = (object, e) => (e.fieldPath ? `${e.fieldPath.hops.at(-1).to}::${e.fieldPath.leaf}` : `${object}::${e.name}`);
    const own = (await pull({ variant: { ownSiteUnsub: true }, raw: { unsubscribeLinks: [OWN_SITE_UNSUBSCRIBE] } }));
    const all = [...every, ...rpRuns(own.argv)];
    const colliding = all.filter((a) => { const q = parsed(a); const g = new Set(q.group.map((e) => keyOf(q.object, e))); return q.show.some((e) => g.has(keyOf(q.object, e))); });
    const families = new Set([base, stepPull].flatMap((p) => readFileSync(join(p.runDir, "fetch-log.jsonl"), "utf8").split("\n").filter(Boolean).map((l) => JSON.parse(l))).map((r) => r.family));
    check("F-471: no call of any family, default or step detail, shows a field it also groups by (keyed as the CLI keys: object and field name, aggregation ignored)",
      all.length > 60 && colliding.length === 0 && ["click-attr", "click-json", "step-click", "account", "template", "step", "uniques-month", "resp-total", "participants-month"].every((x) => families.has(x)), colliding.slice(0, 2));
    const t = buildTenant({});
    const old = answer(["--json", "rp", "run", "--object", "email_log_v2", "--show-fields", '[{"name":"Gsid","aggregation":"COUNT"}]', "--group-by", '[{"name":"SourceId"},{"name":"Gsid"}]', "--page-size", "10"], t);
    const two = answer(["--json", "rp", "run", "--object", "email_log_v2", "--show-fields", '[{"name":"Gsid","aggregation":"COUNT"},{"name":"LinkClickedCount","aggregation":"COUNT"}]', "--group-by", '[{"name":"SourceId"},{"name":"Gsid"}]', "--page-size", "10"], t);
    check("the hazard the rule exists for: COUNT of Gsid beside a group on Gsid is dropped before the request is sent, and with no show field left the call is refused; with another left it is dropped with only a warning",
      old.status === 1 && old.stdout === "" && /normalizeGroupByDedup: removed 1 showField/.test(old.stderr) && /Report must have at least one entry in showFields/.test(old.stderr) && classifyFailure(old) === "other" &&
        two.status === 0 && /normalizeGroupByDedup: removed 1/.test(two.stderr) && Object.keys(JSON.parse(two.stdout)[0]).every((k) => k !== "count_of_email_log_v2_Gsid"), [old, two.stderr]);
    const types = (object) => new Map(t.schemas[object].map((x) => [x.fieldName, x.dataType]));
    const lookupPath = { fieldPath: { leaf: "Gsid", hops: [{ through: "EmailLogId", to: "email_log_v2" }] } };
    check("validateQuery refuses a query that shows what it groups by, plain or aggregated or through a lookup path, before it is run, and admits a count beside a path that lands on another object",
      validateQuery({ object: "email_log_v2", show: [{ name: "Gsid", aggregation: "COUNT" }], group: [{ name: "Gsid" }], where: [] }, types("email_log_v2")).some((p) => /shown and grouped by/.test(p)) &&
        validateQuery({ object: "email_log_v2", show: [{ name: "SourceId" }], group: [{ name: "SourceId" }], where: [] }, types("email_log_v2")).length === 1 &&
        validateQuery({ object: "email_log_v2", show: [{ ...lookupPath, aggregation: "COUNT_DISTINCT" }], group: [{ name: "Gsid" }], where: [] }, types("email_log_v2")).some((p) => /email_log_v2\.Gsid is shown and grouped by/.test(p)) &&
        validateQuery({ object: "ao_emails", show: [{ name: "Gsid", aggregation: "COUNT" }], group: [lookupPath], where: [] }, types("ao_emails")).length === 0);
    const warned = [base, stepPull].flatMap((p) => readFileSync(join(p.runDir, "fetch-log.jsonl"), "utf8").split("\n").filter((l) => l.includes("normalizeGroupByDedup")));
    check("F-471: no call draws the CLI's dropped-show-field warning: every show field the adapter asks for reaches the server", warned.length === 0, warned.slice(0, 1));
    check("F-471: the clicked-sends attribution completes and still counts by the send's id: one row per clicked send, counted on a field the query does not group by",
      rpRuns(base.argv).some((a) => flag(a, "--group-by")?.includes('{"name":"Gsid"}') && flag(a, "--show-fields") === '[{"name":"LinkClickedCount","aggregation":"COUNT"}]') && S.honesty.clicks.clickedSends > 0 && S.honesty.clicks.detailMissing === 0);
  }

  // ── F-472 · a program-day larger than the page ────────────────────────────
  {
    const big = (await pull({ variant: { massDay: true }, raw: { pageSize: 20 } }));
    const B = big.snapshot;
    const day = big.tenant.tables.email_log_v2.filter((r) => r.SourceId === "p-blast");
    const partition = day.filter((r) => r.IsOpened === "YES" && r.IsSent === "YES");
    check("F-472 fixture: one program sends to sixty accounts on ONE day, and a single opened-and-sent partition of that day holds more accounts than the page",
      new Set(day.map((r) => r.ExecutedDate.slice(0, 10))).size === 1 && new Set(day.map((r) => r.GsCompanyId)).size === 60 && new Set(partition.map((r) => r.GsCompanyId)).size > 20);
    const OB = B ? oracle(big.tenant, B) : null;
    check("F-472: a program-day whose accounts exceed the page in one flag partition completes, and every total equals a straight count: template rows, and the account table per program × month × class",
      big.summary?.status === "ok" && !!B && B.reconciliation.ok && sameMap(factMap(B.facts.byTemplate, (r) => [r.programId, r.templateId, r.month, r.recipientClass]), OB.byTemplate) &&
        sameMap(factMap(B.facts.byAccount, (r) => [r.programId, r.month, r.recipientClass]), factMap(B.facts.byTemplate, (r) => [r.programId, r.month, r.recipientClass])) &&
        B.facts.byAccount.filter((r) => r.programId === "p-blast").reduce((x, r) => x + r.sent, 0) === 60, big.summary?.failed ?? String(big.error));
    const cuts = rpRuns(big.argv).flatMap((a) => parsed(a).where.filter((c) => c.leftOperand.fieldName === "LowerCaseEmailId" && ["CONTAINS", "DOES_NOT_CONTAINS"].includes(c.operator) && !String(c.rightOperand.value).startsWith("@")));
    check("F-472: the unit is cut by the recipient's address, below one program, one day and one flag partition, and only a single character ever reaches a filter",
      cuts.length > 1 && cuts.every((c) => String(c.rightOperand.value).length === 1) && cuts.some((c) => c.operator === "CONTAINS") && cuts.some((c) => c.operator === "DOES_NOT_CONTAINS"), cuts.slice(0, 3));
    const unit = { family: "account", cls: "all", programs: ["p-1"], window: { start: "2026-07-14", end: "2026-07-15" }, partition: [{ field: "IsOpened", op: "EQ", value: "YES" }, { field: "IsSent", op: "EQ", value: "YES" }] };
    const halves = splitUnit(unit);
    const again = splitUnit(halves[0]);
    check("splitUnit, the address rung: after program, day and flags, a unit is cut into the sends whose address contains a character and those whose address does not (each other's complement), then on the next character",
      isDeepStrictEqual(halves.map((h) => h.partition.at(-1)), [{ field: "LowerCaseEmailId", op: "CONTAINS", value: "a" }, { field: "LowerCaseEmailId", op: "DOES_NOT_CONTAINS", value: "a" }]) &&
        isDeepStrictEqual(again.map((h) => h.partition.at(-1)), [{ field: "LowerCaseEmailId", op: "CONTAINS", value: "e" }, { field: "LowerCaseEmailId", op: "DOES_NOT_CONTAINS", value: "e" }]) && halves.every((h) => h.partition.length === 3));
    const oneDay = { cls: "all", programs: ["p-1"], window: { start: "2026-07-14", end: "2026-07-15" } };
    check("F-472 siblings: the click families and the step families have the same last rung, on their own log's address field; a distinct count is still never cut by it",
      ["click-attr", "click-json"].every((family) => splitUnit({ family, ...oneDay })?.[0].partition[0].field === "LowerCaseEmailId") && splitUnit({ family: "step-click", ...oneDay })?.[0].partition[0].field === "ToAddress" &&
        splitUnit({ family: "step", ...oneDay, partition: [{ field: "EmailOpened", op: "EQ", value: true }, { field: "EmailSend", op: "EQ", value: true }] })?.[1].partition.at(-1).op === "DOES_NOT_CONTAINS" &&
        splitUnit({ family: "uniques-month", ...oneDay }) === null && splitUnit({ family: "participants-window", ...oneDay }) === null);
    let last = { family: "click-json", ...oneDay };
    let depth = 0;
    for (let next = splitUnit(last); next; next = splitUnit(last)) { last = next[0]; depth++; }
    check("the ladder still ends: when the characters run out there is nothing left to split on, and the unit fails loudly instead of looping", depth > 30 && depth < 60 && splitUnit(last) === null);
    const tiny = (await pull({ variant: { massDay: true }, raw: { pageSize: 2 }, phase: "all" }));
    check("a unit no cut can bring under the page is still a failed unit and a partial run: no snapshot is built from a truncated answer",
      tiny.summary?.status === "partial" && tiny.snapshot === null && tiny.summary.failed.some((x) => x.kind === "truncated" && /nothing left to split on/.test(x.stderr)), tiny.summary?.status ?? String(tiny.error));
  }

  // ── F-473 · a lookup never decides whether a send is counted ──────────────
  {
    const t = base.tenant;
    const run = (group, show, where = []) => JSON.parse(answer(["--json", "rp", "run", "--object", "email_log_v2", "--show-fields", JSON.stringify(show), ...(group.length ? ["--group-by", JSON.stringify(group)] : []), "--where-filters", JSON.stringify({ conditions: where }), "--page-size", "5000"], t).stdout);
    const company = { fieldPath: { leaf: "Gsid", hops: [{ through: "GsCompanyId", to: "company" }] } };
    const count = [{ name: "Gsid", aggregation: "COUNT" }];
    const total = (rows) => rows.reduce((x, r) => x + r.count_of_email_log_v2_Gsid.v, 0);
    const nolink = t.tables.email_log_v2.filter((r) => r.GsCompanyId == null).length;
    check("the hazard the rule exists for: a call that groups or aggregates through a lookup path drops every row whose lookup is null — no null group, and not in the count — while a plain group on a field keeps them",
      nolink > 0 && total(run([company], count)) === t.tables.email_log_v2.length - nolink && run([company], count).every((r) => "v" in r.company_GsCompanyId__gr_Gsid) &&
        total(run([{ name: "SourceId" }], [...count, { ...company, aggregation: "COUNT_DISTINCT" }])) === t.tables.email_log_v2.length - nolink && total(run([{ name: "SourceId" }], count)) === t.tables.email_log_v2.length &&
        total(run([{ name: "SourceId" }], count, [{ leftOperand: { fieldName: "GsCompanyId" }, operator: "IS_NULL", rightOperand: {} }])) === nolink);
    const lookups = (a) => { const q = parsed(a); return [...q.group, ...q.show.filter((e) => e.aggregation)].filter((e) => e.fieldPath).map((e) => e.fieldPath.hops[0].through); };
    const twoOrCounted = every.filter((a) => flag(a, "--object") === "email_log_v2" && (new Set(lookups(a)).size > 1 || (lookups(a).length && parsed(a).show.some((e) => e.aggregation === "COUNT" && e.name === "Gsid") && !parsed(a).group.some((e) => e.fieldPath))));
    check("F-473: no call asks for a count of sends, or for two distinct counts, through a lookup: the program totals come from a call that names none, and people and accounts are each asked on their own",
      twoOrCounted.length === 0 && every.some((a) => { const q = parsed(a); return q.object === "email_log_v2" && !lookups(a).length && q.group.length === 2 && q.group[0].name === "SourceId" && q.group[1].summarize === "Month" && q.show.length === 1; }) &&
        every.some((a) => lookups(a).join() === "GsPersonId") && every.some((a) => lookups(a).join() === "GsCompanyId" && !parsed(a).group.some((e) => e.fieldPath)), twoOrCounted.slice(0, 1));
    const pilot = O.rows.filter((r) => r.SourceId === "p-pilot");
    check("F-473: a program whose EVERY send lacks a company link is still selected, its sends are in the template table and in its no-company-link rows, and it reaches 0 accounts",
      pilot.length > 0 && pilot.every((r) => r.GsCompanyId == null) && ids.includes("p-pilot") && S.facts.byTemplate.filter((r) => r.programId === "p-pilot").reduce((x, r) => x + r.sent, 0) === pilot.length &&
        S.facts.byAccount.filter((r) => r.programId === "p-pilot").every((r) => r.bucket === "no-company-link") && S.facts.byAccount.filter((r) => r.programId === "p-pilot").reduce((x, r) => x + r.sent, 0) === pilot.length &&
        S.facts.uniques.find((r) => r.programId === "p-pilot" && r.scope === "window").accounts === 0 && S.facts.uniques.find((r) => r.programId === "p-pilot" && r.scope === "window").people === 3);
    const all = O.rows.filter((r) => r.GsCompanyId == null).length;
    check("F-473: every send with no company link is counted once, in its program's no-company-link rows, and the honesty count says how many",
      S.honesty.noCompanyLink.sent === all && S.facts.byAccount.filter((r) => r.bucket === "no-company-link").reduce((x, r) => x + r.sent, 0) === all && all > 30);
    const variant = { orphanClicks: true };
    const oc = (await pull({ variant }));
    const OC = oracle(oc.tenant, oc.snapshot);
    const orphanClicked = OC.rows.filter((r) => r.GsCompanyId == null && r._contentClick).length;
    check("F-473: a clicked send with no company link is attributed like any other: clicked counts equal a straight count, in the template table and in the no-company-link rows",
      orphanClicked > 0 && sameMap(factMap(oc.snapshot.facts.byTemplate, (r) => [r.programId, r.templateId, r.month, r.recipientClass]), OC.byTemplate) &&
        oc.snapshot.facts.byAccount.filter((r) => r.bucket === "no-company-link").reduce((x, r) => x + r.clicked, 0) === orphanClicked && oc.snapshot.honesty.clicks.clickedSends === OC.rows.filter((r) => r.LinkClickedCount > 0).length && oc.snapshot.reconciliation.ok,
      [orphanClicked, oc.snapshot.honesty.clicks]);
    check("F-473: survey rows that no program owns are counted by their own call (the calls through the participant lookup never return them)",
      S.honesty.responses.unattributed === base.tenant.tables.survey_participant.filter((r) => r.AOParticipantId == null).length && S.honesty.responses.unattributed > 0 && rpRuns(base.argv).some((a) => flag(a, "--object") === "survey_participant" && flag(a, "--where-filters").includes('"IS_NULL"')));
  }

  // ── Delivered (ruling 2026-10-03) ─────────────────────────────────────────
  {
    const after = O.rows.filter((r) => r.IsSent === "YES" && r.IsBounced === "YES").length;
    const sum = (k) => S.facts.byTemplate.reduce((x, r) => x + r[k], 0);
    check("Delivered is the attempts that went out and did not bounce: an attempt that went out and bounced afterwards is bounced, not delivered, and Sent still counts every attempt",
      after > 0 && sum("delivered") === O.rows.filter((r) => r.IsSent === "YES").length - after && sum("bounced") === O.rows.filter((r) => r.IsBounced === "YES").length && sum("sent") === O.rows.length && S.facts.byTemplate.every((r) => r.delivered + r.bounced <= r.sent));
    const stepSum = (k) => SS.facts.byStep.reduce((x, r) => x + r[k], 0);
    check("…and the step table agrees: its delivered is EmailSend true and Bounce not true, equal to the template table's", stepSum("delivered") === SS.facts.byTemplate.reduce((x, r) => x + r.delivered, 0) && stepSum("delivered") < stepSum("sent") - stepSum("bounced") + after + 1);
  }

  // ── F-475 · the incomplete period drifts; closed months fail ──────────────
  {
    const seed = (month) => {
      const input = loadRun(base.runDir, { cliVersion: "fixture", pluginVersion: "fixture" });
      const unit = input.units.find((u) => u.family === "template" && u.cls === "all" && u.rows.some((r) => r.summarize_month_of_email_log_v2_ExecutedDate.k.startsWith(month)));
      const row = unit.rows.find((r) => r.summarize_month_of_email_log_v2_ExecutedDate.k.startsWith(month));
      row.count_of_email_log_v2_Gsid.v += 2;
      row.count_of_email_log_v2_Gsid.k += 2;
      return reduceEngagement(input);
    };
    const now = seed("2026-09");
    const closed = seed("2026-08");
    const c = (snap, id) => snap.reconciliation.checks.find((x) => x.id === id);
    check("F-475: a difference in the incomplete period is drift, reported with its size, and does not fail the pull: two sends that arrived between two calls leave reconciled true",
      S.meta.incompleteFrom === "2026-09-01" && now.reconciliation.ok === true && c(now, "templates-sum-to-program").ok === true && c(now, "templates-sum-to-program").drift === 1 && c(now, "templates-sum-to-program").mismatches === 0 &&
        c(now, "templates-sum-to-program").driftExamples[0].left === c(now, "templates-sum-to-program").driftExamples[0].right + 2 && c(now, "accounts-sum-to-program").drift >= 1 &&
        isDeepStrictEqual(now.caveats.find((x) => x.id === "incomplete-period-drift")?.detail.from, "2026-09-01") && !now.caveats.some((x) => x.id === "reconciliation-mismatch"), now.reconciliation.checks);
    check("F-475: the same difference in a closed month is still a failure: reconciled false, the mismatch counted and shown, and no drift",
      closed.reconciliation.ok === false && c(closed, "templates-sum-to-program").mismatches === 1 && c(closed, "templates-sum-to-program").drift === 0 && closed.caveats.some((x) => x.id === "reconciliation-mismatch") && !closed.caveats.some((x) => x.id === "incomplete-period-drift"));
    check("F-475: a clean pull has no drift and no drift caveat, and every check carries the count", S.reconciliation.checks.every((x) => x.drift === 0 && x.driftExamples.length === 0) && !S.caveats.some((x) => x.id === "incomplete-period-drift"));
    const moved = (await pull({ raw: { incompleteFrom: "2026-08-10" } }));
    const input = loadRun(moved.runDir, {});
    const tu = input.units.find((u) => u.family === "template" && u.cls === "all" && u.rows.some((r) => r.summarize_month_of_email_log_v2_ExecutedDate.k.startsWith("2026-08")));
    tu.rows.find((r) => r.summarize_month_of_email_log_v2_ExecutedDate.k.startsWith("2026-08")).count_of_email_log_v2_Gsid.v += 1;
    check("F-475: the boundary is meta.incompleteFrom's month, wherever it is set", reduceEngagement(input).reconciliation.ok === true && reduceEngagement(input).reconciliation.checks.find((x) => x.id === "templates-sum-to-program").drift === 1);
  }

  // ── F-476 · the estimate prices the splits ────────────────────────────────
  {
    const variant = { massDay: true };
    const raw = { pageSize: 50 };
    const full = (await pull({ variant, raw }));
    const flat = (await pull({ raw }));
    const within = (est, actual) => est <= actual * 2 && actual <= est * 2;
    // The calls plan makes before the estimate (whoami, the list, schemas, the four cheap reads, the describes of the two unlisted programs).
    const cheapCalls = (await pull({ raw, phase: "plan" })).summary.calls.made;
    const callsAfterPlan = (run) => run.summary.calls.made - cheapCalls;
    check("F-476 fixture: at this page the mass-send program-day splits the account grain, and the same pull without it is priced within 2x of the calls it took (its click detail splits at this page too, and the estimate prices that from the count-first read)",
      factSplits(full) > factSplits(flat) + 3 && within(flat.summary.estimate.thisRun.calls, callsAfterPlan(flat)) && flat.summary.estimate.thisRun.calls > flat.summary.estimate.thisRun.units, [flat.summary.calls, flat.summary.estimate.thisRun, full.summary.calls]);
    const planned = full.summary.estimate.thisRun;
    const afterPlan = callsAfterPlan(full);
    check("F-476: plan prices the splits it will meet: on a tenant with a mass-send day the estimated calls are within 2x of the calls the facts actually took, and above the count of unsplit units",
      planned.calls > planned.units && within(planned.calls, afterPlan) && planned.byFamily.account > flat.summary.estimate.thisRun.byFamily.account + 3 && planned.seconds > flat.summary.estimate.thisRun.seconds, [planned, afterPlan, full.summary.calls]);
    const prev = copyOf((await pull({ variant: { cutoff: "2026-08-16" }, raw: { ...raw, today: "2026-08-15", pulledAt: "2026-08-15T09:00:00-07:00" } })).snapshot);
    const sel = (await pull({ variant: { massDay: true, massMonth: "2026-09" }, raw, previous: prev }));
    const selPlanned = sel.summary.estimate.thisRun;
    const selActual = callsAfterPlan(sel);
    check("F-476: the selective refresh, the pull users run most, is priced the same way: its estimate is within 2x of what it took when the re-pull months hold the mass-send day",
      sel.snapshot.meta.refresh.mode === "selective" && sel.summary.calls.split > 3 && selPlanned.calls > selPlanned.units && within(selPlanned.calls, selActual), [selPlanned, selActual, sel.summary.calls]);
    const b = new Map([[JSON.stringify(["p", "2026-07"]), { sent: 9000, accounts: 6000 }], [JSON.stringify(["q", "2026-07"]), { sent: 40, accounts: 30 }], [JSON.stringify(["r", "2026-07"]), { sent: 9000, accounts: null }]]);
    const u = (programs) => ({ family: "account", cls: "all", window: { start: "2026-07-01", end: "2026-08-01" }, programs });
    check("expectedCalls: one call for a unit that fits; for a program-month over the page, the call that comes back full, two per rung down to one day and the two flags (seven rungs for a 31-day month), and two per half-page leaf; rows are 1.5 per account and never more than the sends; other families and classes are one call",
      expectedCalls(u(["q"]), b, 5000) === 1 && expectedCalls(u(["p"]), b, 5000) === 1 + 2 * 7 + 2 * Math.ceil(9000 / 2500) && expectedCalls(u(["p", "q"]), b, 5000) === 1 + 14 + 2 * 4 + 1 && expectedCalls(u(["r"]), b, 5000) === 1 + 14 + 2 * 4 &&
        expectedCalls(u(["nobody"]), b, 5000) === 1 && expectedCalls({ ...u(["p"]), cls: "internal" }, b, 5000) === 1 && expectedCalls({ family: "template", cls: "all", window: u([]).window }, b, 5000) === 1);
  }

  // ── The account grain is optional, and off unless asked for (it is most of a pull's calls) ──
  {
    const OFF = { accounts: { ...ACC, pull: false } };
    const off = (await pull({ kb: true, raw: OFF }));
    const N = off.snapshot;
    const families = (p) => new Set(readFileSync(join(p.runDir, "fetch-log.jsonl"), "utf8").split("\n").filter(Boolean).map((l) => JSON.parse(l).family));
    const ACCOUNT_FAMILIES = ["account", "account-nolink", "account-names"];
    check("accounts are off unless asked for: with nothing said the run's parameter is pull false, and only an explicit true turns the grain on",
      resolveParams({}).accounts.pull === false && resolveParams({ accounts: {} }).accounts.pull === false && resolveParams({ accounts: { pull: "yes" } }).accounts.pull === false && resolveParams({ accounts: { pull: true } }).accounts.pull === true);
    check("accounts off: the pull makes no account-grain call and no company call, and every other call it makes is one the pull with accounts makes too",
      off.summary?.status === "ok" && !ACCOUNT_FAMILIES.some((x) => families(off).has(x)) && !off.argv.some((a) => flag(a, "--object") === "company") &&
        ACCOUNT_FAMILIES.every((x) => families(base).has(x)) && off.argv.every((a) => base.argv.some((b) => isDeepStrictEqual(a, b))) && off.argv.length < base.argv.length, [off.summary?.calls, base.summary.calls]);
    check("accounts off: the account table and the account dimension are EMPTY and the snapshot says why (meta.accounts, a caveat); nothing reads as an account list with nobody in it",
      N.facts.byAccount.length === 0 && N.dimensions.accounts.length === 0 && isDeepStrictEqual(N.meta.accounts, { pulled: false, reason: "accounts-off" }) && N.caveats.some((c) => c.id === "accounts-not-pulled") &&
        N.honesty.noCompanyLink.sent === null && N.honesty.accountNames.requested === 0 && isDeepStrictEqual(S.meta.accounts, { pulled: true, reason: null }) && !S.caveats.some((c) => c.id === "accounts-not-pulled"));
    // Everything that is not about the account grain, compared whole: no list of tables to keep in step.
    const sansAccounts = (snap) => {
      const c = copyOf(snap);
      c.facts.byAccount = []; c.dimensions.accounts = []; c.meta.accounts = null; c.meta.accountStore = null; c.meta.params.accounts = null;
      c.honesty.noCompanyLink = null; c.honesty.accountNames = null; c.honesty.accountSelection = null; c.honesty.calls = null; c.honesty.rows = null;
      c.reconciliation.checks = c.reconciliation.checks.filter((k) => k.id !== "accounts-sum-to-program").map((k) => (k.id === "internal-within-all" ? { ...k, compared: null } : k));
      c.caveats = c.caveats.filter((k) => k.id !== "accounts-not-pulled");
      return c;
    };
    check("accounts off: everything else is the same pull — with the account grain's own parts set aside, the snapshot equals the pull with accounts (templates, clicks and their states, responses, uniques with accounts REACHED per program, the other checks)",
      isDeepStrictEqual(sansAccounts(N), sansAccounts(S)) && N.facts.uniques.some((r) => r.accounts > 0) && N.reconciliation.ok, N.reconciliation.checks.map((c) => c.id));
    check("accounts off: the account reconciliation check is ABSENT, not passed on nothing", !N.reconciliation.checks.some((c) => c.id === "accounts-sum-to-program") && S.reconciliation.checks.some((c) => c.id === "accounts-sum-to-program" && c.compared > 0));
    check("the cost is shown up front, on or off: plan prints what the account grain adds in calls and seconds either way, the same figure, and it is the difference between the two plans",
      off.summary.estimate.accounts.on === false && base.summary.estimate.accounts.on === true && isDeepStrictEqual({ ...off.summary.estimate.accounts, on: null }, { ...base.summary.estimate.accounts, on: null }) &&
        base.summary.estimate.accounts.addsCalls > 0 && base.summary.estimate.accounts.addsSeconds > 0 && base.summary.estimate.thisRun.calls - off.summary.estimate.thisRun.calls === base.summary.estimate.accounts.addsCalls &&
        // to the hundredth: the re-fitted constants (bus F-627) carry tenths, so a difference of sums is a float
        Math.abs(base.summary.estimate.thisRun.seconds - off.summary.estimate.thisRun.seconds - base.summary.estimate.accounts.addsSeconds) < 0.01, [off.summary.estimate.accounts, base.summary.estimate.accounts]);
    const AUG = { today: "2026-08-15", pulledAt: "2026-08-15T09:00:00-07:00" };
    const prevOff = copyOf((await pull({ variant: { cutoff: "2026-08-16" }, raw: { ...AUG, ...OFF } })).snapshot);
    const later = (await pull({ previous: prevOff }));
    // The judge of "correct": the same month's snapshot WITH accounts, refreshed in full. Both remember the same
    // click history (a click month that has left the window), so the two must agree on everything but the stated reason.
    const prevOn = copyOf((await pull({ variant: { cutoff: "2026-08-16" }, raw: AUG })).snapshot);
    const first = (await pull({ previous: prevOn, raw: { forceFull: true } }));
    const sansRefresh = (snap) => ({ ...snap, meta: { ...snap.meta, refresh: { ...snap.meta.refresh, why: null } } });
    check("accounts can be ADDED on a later pass: turning them on over a snapshot that holds none is a full refresh that says what it did, and the snapshot equals a full refresh over the same month's snapshot WITH accounts",
      later.snapshot.meta.refresh.mode === "full" && /accounts were switched on and the previous snapshot holds none, so every table is pulled again/.test(later.snapshot.meta.refresh.why) && later.snapshot.meta.refresh.carriedMonths.length === 0 &&
        isDeepStrictEqual(sansRefresh(later.snapshot), sansRefresh(first.snapshot)) && later.snapshot.facts.byAccount.length > 0 && later.snapshot.reconciliation.checks.some((c) => c.id === "accounts-sum-to-program" && c.ok), [later.snapshot.meta.refresh.why, firstDiff(sansRefresh(later.snapshot), sansRefresh(first.snapshot))]);
    const stay = (await pull({ previous: prevOff, raw: OFF }));
    check("…and a refresh that keeps them off stays selective, with no account call and the marker still set", stay.snapshot.meta.refresh.mode === "selective" && stay.snapshot.facts.byAccount.length === 0 && !ACCOUNT_FAMILIES.some((x) => families(stay).has(x)) && stay.snapshot.meta.accounts.pulled === false);
    const offPlan = (await pull({ previous: prevOff, raw: OFF, phase: "plan" })).summary.estimate;
    const onPlan = (await pull({ previous: prevOff, phase: "plan" })).summary.estimate;
    // The per-program health samples ride this run (a full refresh re-samples what a selective one carries): the account grain's cost is read without them.
    const sansSamples = (e) => { const sp = e.health.samples; const n = sp.participantFailures.planned + sp.bounceReasons.planned; return { calls: e.thisRun.calls - n, seconds: e.thisRun.seconds - sp.participantFailures.planned * sp.participantFailures.secondsEach - sp.bounceReasons.planned * sp.bounceReasons.secondsEach }; };
    check("the cost of ADDING accounts is the cost of the refresh that adds them: over a snapshot that holds none, a selective plan with accounts off prints what the full refresh with accounts would add to it, not the account calls of a selective one",
      offPlan.mode === "selective" && onPlan.mode === "full" && offPlan.accounts.addsCalls === sansSamples(onPlan).calls - sansSamples(offPlan).calls && offPlan.accounts.addsSeconds === sansSamples(onPlan).seconds - sansSamples(offPlan).seconds &&
        offPlan.accounts.addsCalls > base.summary.estimate.accounts.addsCalls, [offPlan.accounts, offPlan.thisRun, onPlan.thisRun]);
    const oldRun = (await pull({}));
    const oldParams = JSON.parse(readFileSync(join(oldRun.runDir, "run.json"), "utf8"));
    delete oldParams.params.accounts.pull;
    writeFileSync(join(oldRun.runDir, "run.json"), JSON.stringify(oldParams));
    check("a run directory fetched before the switch existed pulled the account grain, and reduces to the snapshot it always did: the account table filled and the marker saying pulled",
      isDeepStrictEqual(reduceEngagement(loadRun(oldRun.runDir, { cliVersion: "fixture", pluginVersion: "fixture" })), oldRun.snapshot) && oldRun.snapshot.facts.byAccount.length > 0);
    const offOtherCounts = (await pull({ previous: prevOff, raw: { accounts: { ...ACC, pull: false, busiest: 9 } }, phase: "plan" })).summary.estimate;
    check("with accounts off the selection numbers decide nothing: changing one does not force a full refresh", offOtherCounts.mode === "selective", offOtherCounts.why);
    const dropped = (await pull({ previous: prevOn, raw: OFF, phase: "plan" })).summary.estimate;
    const legacy = copyOf(prevOn);
    delete legacy.meta.accounts;
    delete legacy.meta.params.accounts.pull;
    const overLegacy = (await pull({ previous: legacy }));
    check("turning accounts off over a snapshot that has them is a full refresh too, and says so", dropped.mode === "full" && /accounts were switched off, so every table is pulled again without them/.test(dropped.why), dropped.why);
    check("a snapshot made before the switch existed counts as having pulled accounts: it carries no marker, reads as pulled, a refresh with accounts on carries from it, and one with accounts off is a full refresh",
      isDeepStrictEqual(accountAvailability(legacy), { pulled: true, reason: null }) && overLegacy.snapshot.meta.refresh.mode === "selective" && overLegacy.snapshot.facts.byAccount.some((r) => r.provenance === "carried") &&
        (await pull({ previous: legacy, raw: OFF, phase: "plan" })).summary.estimate.mode === "full", overLegacy.snapshot.meta.refresh);
    check("accountAvailability is the one reader of the marker: the reason when the grain was not pulled, pulled when it was", isDeepStrictEqual(accountAvailability(N), { pulled: false, reason: "accounts-off" }) && isDeepStrictEqual(accountAvailability(S), { pulled: true, reason: null }));
    const offSteps = (await pull({ kb: true, raw: { ...OFF, stepDetail: true } })).snapshot;
    check("accounts off with step detail on: the step table is whole and reconciles, and the two markers are independent", offSteps.facts.byStep.length > 0 && offSteps.reconciliation.ok && offSteps.meta.participantRecords.pulled === true && offSteps.meta.accounts.pulled === false && isDeepStrictEqual(offSteps.facts.byStep, SS.facts.byStep));
  }

  // ── F-478 · nothing is read from a previous snapshot the refresh could never carry from ──
  {
    const AUG = { today: "2026-08-15", pulledAt: "2026-08-15T09:00:00-07:00" };
    const prev = (await pull({ variant: { cutoff: "2026-08-16" }, raw: AUG })).snapshot;
    // A previous snapshot that says something else in EVERY leaf a lookup could bring back, under the same ids:
    // every number moved, every boolean flipped, every name changed. Nothing here lists which lookups exist.
    const poison = (v, key = "") =>
      Array.isArray(v) ? v.map((x) => poison(x, key))
        : v && typeof v === "object" ? Object.fromEntries(Object.entries(v).map(([k, x]) => [k, poison(x, k)]))
          : typeof v === "number" ? v + 7 : typeof v === "boolean" ? !v : typeof v === "string" && /name$/i.test(key) ? `OTHER ${v}` : v;
    const HOST = prev.meta.tenantHost;
    const poisoned = (edit) => { const p = poison(prev); p.schemaVersion = prev.schemaVersion; p.meta.params = prev.meta.params; p.meta.accounts = prev.meta.accounts; p.meta.stepDetail = prev.meta.stepDetail; edit(p); return p; };
    const foreign = poisoned((p) => { p.meta.tenantHost = "acme-sbx.gainsightcloud.com"; });
    const earlier = poisoned((p) => { for (const c of p.reconciliation.checks) { delete c.drift; delete c.driftExamples; } });
    const own = poisoned(() => {});
    // The fallbacks are reached when this pull cannot name a template or an account itself: take the names out of what it fetched.
    const run = (await pull({}));
    const nameless = { ...run.input, units: run.input.units.filter((u) => u.family !== "account-names").map((u) => (u.family === "template" ? { ...u, rows: u.rows.map((row) => Object.fromEntries(Object.entries(row).filter(([k]) => !/EmailTemplateName$/.test(k)))) } : u)) };
    const reduceWith = (previous, params = nameless.params) => reduceEngagement({ ...nameless, params, previous });
    const sansWhy = (snap) => ({ ...snap, meta: { ...snap.meta, refresh: { ...snap.meta.refresh, why: null } } });
    const alone = reduceWith(null);
    check("F-478 fixture: this pull names no template and no account itself, so the fallbacks to a previous snapshot are live", alone.dimensions.templates.every((t) => t.name === null) && alone.dimensions.accounts.length > 0 && alone.dimensions.accounts.every((a) => a.name === null) && HOST === run.snapshot.meta.tenantHost);
    const viaForeign = reduceWith(foreign);
    check("F-478: reduced against ANOTHER TENANT'S snapshot, the new snapshot equals the one reduced with no previous at all (the stated reason aside): no click history, no template name, no account name, no pull date crosses tenants",
      viaForeign.meta.refresh.mode === "full" && /another tenant/.test(viaForeign.meta.refresh.why) && isDeepStrictEqual(sansWhy(viaForeign), sansWhy(alone)) && !JSON.stringify(viaForeign).includes("OTHER "), viaForeign.meta.refresh);
    const viaEarlier = reduceWith(earlier);
    check("F-478: the same holds for this tenant's own snapshot built under EARLIER METRIC DEFINITIONS: the new snapshot equals the one reduced with no previous at all",
      viaEarlier.meta.refresh.mode === "full" && /earlier metric definitions/.test(viaEarlier.meta.refresh.why) && isDeepStrictEqual(sansWhy(viaEarlier), sansWhy(alone)), viaEarlier.meta.refresh);
    const forced = { ...nameless.params, forceFull: true };
    const viaOwn = reduceWith(own, forced);
    const flipped = Object.keys(alone.meta.metricAvailability.clicks.templates).filter((t) => clickAvailability(alone, t).state !== "tracked" && clickAvailability(viaOwn, t).state === "tracked");
    check("F-478 control: this tenant's OWN previous snapshot still gives its history to a full refresh — the same poisoned snapshot, under this tenant's host, supplies click history, template names, account names and its pull date",
      viaOwn.meta.refresh.mode === "full" && flipped.length > 0 && viaOwn.dimensions.templates.some((t) => /^OTHER /.test(t.name ?? "")) && viaOwn.dimensions.accounts.some((a) => /^OTHER /.test(a.name ?? "")) &&
        viaOwn.meta.refresh.previousPulledAt === prev.meta.pulledAt && !isDeepStrictEqual(sansWhy(viaOwn), sansWhy(reduceWith(null, forced))), [flipped, viaOwn.meta.refresh]);
    const through = (await pull({ previous: foreign }));
    check("F-478, through fetch as well: a pull given another tenant's snapshot makes exactly the calls a first pull makes and builds the same snapshot",
      isDeepStrictEqual(through.argv, run.argv) && isDeepStrictEqual(sansWhy(through.snapshot), sansWhy(run.snapshot)), through.snapshot.meta.refresh);
    // The sibling the report did not list: the unsubscribe-link gate on click history must hold on a usable snapshot too.
    const links = { ...forced, unsubscribeLinks: ["links.example.net"] };
    const viaOwnOtherLinks = reduceWith(own, links);
    check("click history is still withheld from this tenant's own snapshot when it was classified under other unsubscribe links, while its names are not", isDeepStrictEqual(viaOwnOtherLinks.meta.metricAvailability, reduceWith(null, links).meta.metricAvailability) && viaOwnOtherLinks.dimensions.templates.some((t) => /^OTHER /.test(t.name ?? "")));
  }

  // ── Privacy (house rule 9) ────────────────────────────────────────────────
  {
    // A template's own text (TPL-1) names the links the template carries: that is the template, not a click, and the KB
    // doc already holds it; it is judged apart (no address, no ip in it) and the rest of the snapshot holds no URL at all.
    const content = SS.dimensions.templates.map((t) => t.content).filter(Boolean);
    const text = JSON.stringify({ ...SS, dimensions: { ...SS.dimensions, templates: SS.dimensions.templates.map(({ content: _c, ...t }) => t) } });
    const leaks = ["@", "pe-0", "pe-int", "pe-orphan", "log-0", "jo-0", "par-p", "sp-0", "203.0.113", "https://", "mailto:"].filter((needle) => text.includes(needle));
    check("account is the finest detail: the snapshot holds no address, no person, participant or send id, no ip and no URL outside the templates' own text; that text holds no address and no ip", leaks.length === 0 && text.includes("co-01") && content.length > 0 && !["@", "203.0.113", "pe-0"].some((n) => JSON.stringify(content).includes(n)), leaks);
    check("no call asks for an address or a person as a column: they appear only inside filters and distinct counts",
      every.every((a) => { const q = parsed(a); return [...q.group, ...q.show.filter((s) => !s.aggregation)].every((e) => !["LowerCaseEmailId", "EmailId", "ToAddress", "GsPersonId"].includes(e.name) && e.fieldPath?.hops[0].to !== "person"); }));
  }

  // ── The read-only gate ────────────────────────────────────────────────────
  {
    const mutating = structuredClone(CATALOG);
    mutating.commands.find((c) => c.path === "report run").mutating = true;
    const p = (await pull({ gate: makeGate({ catalog: mutating, hooksDir: join(PLUGIN, "hooks") }) }));
    check("the engine refuses any catalogued-mutating command before it is spawned: with `report run` flagged mutating, no rp run is ever made", /is MUTATING/.test(String(p.error?.message)) && rpRuns(p.argv).length === 0 && p.argv.length > 0, String(p.error?.message));
    check("the gate admits exactly the adapter's five reads and refuses the rest: a real mutating command, a read it never issues, and an unknown one",
      [...ENGAGEMENT_READ_PATHS].length === 5 && GATE(["whoami"]) === null && GATE(["--json", "rp", "run", "--object", "x"]) === null && GATE(["--json", "jo", "p", "describe", "--id", "x"]) === null &&
        /MUTATING/.test(GATE(["--json", "rp", "create", "--object", "x"])) && /not one of the engagement adapter's reads/.test(GATE(["--json", "rp", "list"])) && /not in the catalog/.test(GATE(["--json", "rp", "frobnicate"])));
    check("the adapter interface names plan, fetch and reduce, and only jo-engagement ships", joEngagementAdapter.id === "jo-engagement" && ["plan", "fetch", "reduce"].every((k) => typeof joEngagementAdapter[k] === "function"));
  }

  // ── Selective refresh ─────────────────────────────────────────────────────
  {
    const prevPull = (await pull({ variant: { cutoff: "2026-08-16" }, raw: { today: "2026-08-15", pulledAt: "2026-08-15T09:00:00-07:00" } }));
    const prev = copyOf(prevPull.snapshot);
    const full = (await pull({}));
    const sel = (await pull({ previous: prev }));
    const F = full.snapshot;
    const L = sel.snapshot;
    check("selective refresh: with a previous snapshot the re-pull horizon is the current month and the one before, and older months are carried",
      L.meta.refresh.mode === "selective" && isDeepStrictEqual(L.meta.refresh.pulledMonths, ["2026-08", "2026-09"]) && isDeepStrictEqual(L.meta.refresh.carriedMonths, monthsBetween("2025-09", "2026-07")) && L.meta.refresh.previousPulledAt === "2026-08-15T09:00:00-07:00" && F.meta.refresh.mode === "full", L.meta.refresh);
    const totals = (s, table) => factMap(s.facts[table], (r) => [r.programId, r.month, r.recipientClass]);
    check("selective == full: the same totals as a full refresh over the same data, per program × month × class, in the template and the account table",
      sameMap(totals(L, "byTemplate"), totals(F, "byTemplate")) && sameMap(totals(L, "byAccount"), totals(F, "byAccount")) && sameMap(factMap(L.facts.byTemplate, (r) => [r.programId, r.templateId, r.month, r.recipientClass]), factMap(F.facts.byTemplate, (r) => [r.programId, r.templateId, r.month, r.recipientClass])), diffMap(totals(L, "byTemplate"), totals(F, "byTemplate")));
    const strip = (rows) => rows.map(({ provenance, pulledAt, ...r }) => r);
    check("selective == full: uniques, responses and the response denominator are identical too", isDeepStrictEqual(strip(L.facts.uniques), strip(F.facts.uniques)) && isDeepStrictEqual(strip(L.facts.responses), strip(F.facts.responses)) && isDeepStrictEqual(L.facts.responseParticipants, F.facts.responseParticipants));
    check("row provenance: carried rows say so and keep the date they were pulled; pulled rows carry this pull's",
      L.facts.byTemplate.every((r) => (r.month < "2026-08" ? r.provenance === "carried" && r.pulledAt === "2026-08-15T09:00:00-07:00" : r.provenance === "pulled" && r.pulledAt === PULLED_AT)) && L.facts.byTemplate.some((r) => r.provenance === "carried") && F.facts.byTemplate.every((r) => r.provenance === "pulled") &&
        L.facts.uniques.filter((r) => r.scope === "window").every((r) => r.provenance === "pulled") && L.facts.byAccount.some((r) => r.provenance === "carried"));
    const perProgram = new Set(rpRuns(sel.argv).flatMap((a) => parsed(a).where.filter((c) => c.operator === "IN" && c.leftOperand.fieldName === "SourceId").flatMap((c) => c.rightOperand.value)));
    const horizon = [...new Set(sel.tenant.tables.email_log_v2.filter((r) => r.ExecutedDate >= "2026-08-01" && r.Source === "Advanced Outreach" && r.AddressType === "To" && r.SourceId !== "p-gone").map((r) => r.SourceId))].sort();
    check("selective refresh pulls per-program calls only for the programs with sends in the horizon; the rest are carried untouched", isDeepStrictEqual([...perProgram].sort(), horizon) && !perProgram.has("p-promo") && !perProgram.has("p-nps") && L.dimensions.programs.some((p) => p.id === "p-promo"), [[...perProgram], horizon]);
    check("a selective refresh makes fewer calls than a full one — two months of template and account calls instead of thirteen — and plan prints both estimates",
      sel.summary.calls.made < full.summary.calls.made && sel.summary.estimate.mode === "selective" && sel.summary.estimate.thisRun.calls < sel.summary.estimate.full.calls && sel.summary.estimate.thisRun.byFamily.template === 2 + 1 && sel.summary.estimate.thisRun.byFamily.account === 2 + 1 && full.summary.estimate.thisRun.byFamily.template === 13 + 1, // + the one internal-domain call
      [sel.summary.calls.made, full.summary.calls.made, sel.summary.estimate.thisRun.byFamily]);
    check("a month that has left the window is dropped: the previous snapshot's first month is not carried", prev.dimensions.months[0] === "2025-08" && prev.facts.byTemplate.some((r) => r.month === "2025-08") && !L.facts.byTemplate.some((r) => r.month === "2025-08"));
    check("the carried-forward caveat names the months and the horizon", isDeepStrictEqual(L.caveats.find((c) => c.id === "carried-forward-months")?.detail, { months: monthsBetween("2025-09", "2026-07"), repullMonths: 2, previousPulledAt: "2026-08-15T09:00:00-07:00" }));
    const stateOf = (s) => Object.fromEntries(Object.entries(s.meta.metricAvailability.clicks.templates).map(([t, a]) => [t, a.state]));
    check("click evidence survives the carry: a template last clicked in a carried month is still tracked, every state equals the full refresh's, and the evidence reaches back to a month that has left the window",
      clickAvailability(L, "tpl-promo").state === "tracked" && isDeepStrictEqual(stateOf(L), stateOf(F)) && clickAvailability(L, "tpl-welcome").evidence.clickHistory.firstMonth === "2025-08" && clickAvailability(F, "tpl-welcome").evidence.clickHistory.firstMonth === "2025-09");
    const sameAccounts = (s) => [...new Set(s.facts.byAccount.filter((r) => r.bucket === "account" && r.programId === "p-onboard").map((r) => r.accountKey))].sort();
    check("a carried program keeps the accounts a full pull keeps (F-548: selected over its whole window, the carried months from the store), each with its whole row series across carried and pulled months, named", isDeepStrictEqual(sameAccounts(L), sameAccounts(F)) && L.dimensions.accounts.every((a) => a.name) && L.facts.byAccount.some((r) => r.bucket === "account" && r.programId === "p-onboard" && r.provenance === "carried"));

    const late = (await pull({ variant: { lateOpens: true }, previous: prev })).snapshot;
    const lateFull = (await pull({ variant: { lateOpens: true } })).snapshot;
    const opened = (s, m) => s.facts.byTemplate.filter((r) => r.month === m).reduce((x, r) => x + r.opened, 0);
    check("carried months keep the counts of the pull that made them: opens arriving after it are not captured (the caveat's subject), while the re-pulled months do capture theirs",
      opened(late, "2026-03") === opened(prev, "2026-03") && opened(lateFull, "2026-03") > opened(late, "2026-03") && opened(late, "2026-08") === opened(lateFull, "2026-08"));

    // F-548 (the judge, redesigned from F-521's carry): every refresh ranks the customer lists over every account and
    // month, the carried months from the account store beside the previous snapshot. Over unchanged data a selective
    // refresh's lists, account rows and kept accounts equal a full pull's; over changed data, a full pull's over the
    // same data; a list change ranked from the store equals a full pull with the new lists.
    const listsOf = (s) => s.honesty.accountSelection.lists.map((l) => [l.kind, l.n, l.floor, l.per, l.segment, l.kept]);
    const rowsOf = (s) => s.facts.byAccount.map(({ provenance, pulledAt, ...r }) => r);
    const watchOf = (s) => buildReport(s, { all: true }).sections.find((x) => x.startsWith("## Account watch list")) ?? "";
    const again = (await pull({ previous: copyOf(F) })).snapshot;
    const againLists = again.honesty.accountSelection.lists;
    check("F-548 over unchanged data a selective refresh RANKS the customer lists and they equal a full pull's (kind, n, floor, per, segment, kept, in order), each ranked by this pull and carried from nothing; its account rows (every bucket, class and measure) and kept accounts equal the full pull's, with carried months among them; the report prints the lists with no carried line",
      again.meta.refresh.mode === "selective" && isDeepStrictEqual(listsOf(again), listsOf(F)) && againLists.length === 3 && againLists.every((l) => l.kept.length > 0 && l.selectedFrom === "every program" && l.rankedAt === again.meta.pulledAt && l.carriedFrom === null && l.notRanked === null) &&
        isDeepStrictEqual(rowsOf(again), rowsOf(F)) && isDeepStrictEqual(again.dimensions.accounts, F.dimensions.accounts) && again.facts.byAccount.some((r) => r.provenance === "carried") &&
        !/ranked by the full pull/.test(watchOf(again)) && !/No account met/.test(watchOf(again)) && buildReport(again, { all: true }).counts.crossProgramLists === 3,
      [listsOf(again).map((l) => l[5].length), listsOf(F).map((l) => l[5].length)]);
    check("F-548 a refresh a month after its previous pull (carried months from that pull's store, two months pulled) holds a full pull's lists and account rows: the selection is the full pull's, never the previous pull's",
      L.meta.refresh.mode === "selective" && isDeepStrictEqual(listsOf(L), listsOf(F)) && isDeepStrictEqual(rowsOf(L), rowsOf(F)) && !isDeepStrictEqual(listsOf(prev), listsOf(F)), [listsOf(L).map((l) => l[5]), listsOf(prev).map((l) => l[5])]);
    const CHANGED = { recentUnopened: true };
    const moved = (await pull({ variant: CHANGED, previous: copyOf(F) })).snapshot;
    const movedFull = (await pull({ variant: CHANGED })).snapshot;
    check("F-548 over CHANGED data (no send of the pulled months opened) a selective refresh's lists and account rows equal a full pull's over the same data, and the lists moved from the previous pull's: membership follows the data, which a carried ranking never did",
      moved.meta.refresh.mode === "selective" && isDeepStrictEqual(listsOf(moved), listsOf(movedFull)) && isDeepStrictEqual(rowsOf(moved), rowsOf(movedFull)) && !isDeepStrictEqual(listsOf(movedFull), listsOf(F)),
      [listsOf(moved).map((l) => l[5]), listsOf(movedFull).map((l) => l[5]), listsOf(F).map((l) => l[5])]);
    const SEG = { ...ACC, fields: ["Industry"], lists: [{ kind: "most-engaged", n: 2, floor: 1 }, { kind: "least-engaged", n: 2, floor: 1, per: "Industry" }] };
    const segFull = (await pull({ raw: { accounts: SEG } })).snapshot;
    const segAgain = (await pull({ raw: { accounts: SEG }, variant: CHANGED, previous: copyOf(segFull) })).snapshot;
    const segMovedFull = (await pull({ raw: { accounts: SEG }, variant: CHANGED })).snapshot;
    check("F-548 per-segment lists are ranked on a selective refresh too, over the kept accounts with the company fields the names call read for them (the newly listed ones included): equal to a full pull's over the same data, every segment",
      segAgain.meta.refresh.mode === "selective" && isDeepStrictEqual(listsOf(segAgain), listsOf(segMovedFull)) && segAgain.honesty.accountSelection.lists.filter((l) => l.per === "Industry").length > 1 && segAgain.dimensions.accounts.every((a) => a.attrs && "Industry" in a.attrs),
      [listsOf(segAgain), listsOf(segMovedFull)]);
    // The migration (Bradley's contract): a snapshot with no store is continued by one full pull, priced and said, with
    // no hand step and no refusal; then the next refresh is selective again.
    const pre548 = withStore(copyOf(F), null);
    delete pre548.meta.accountStore;
    const migrated = (await pull({ previous: pre548 }));
    const migratedPlan = (await pull({ previous: pre548, phase: "plan" })).summary.estimate;
    const gone = (await pull({ previous: withStore(copyOf(F), null), phase: "plan" })).summary.estimate;
    const notItsOwn = (await pull({ previous: withStore(copyOf(F), storeOf(prev)), phase: "plan" })).summary.estimate;
    const afterMigration = (await pull({ previous: copyOf(migrated.snapshot) })).snapshot;
    check("F-548 migration: a snapshot made before the account store is continued by ONE full pull, said ('the customer lists need one full pull to start ranking on every refresh') and priced (the plan's this-run estimate is the full pull's), never a refusal; it writes a store, and the next refresh is selective again",
      migrated.error == null && migrated.snapshot.meta.refresh.mode === "full" && /the customer lists need one full pull to start ranking on every refresh/.test(migrated.snapshot.meta.refresh.why) &&
        migratedPlan.mode === "full" && migratedPlan.thisRun.calls === migratedPlan.full.calls && /start ranking on every refresh/.test(migratedPlan.why) &&
        migrated.store != null && afterMigration.meta.refresh.mode === "selective" && isDeepStrictEqual(listsOf(afterMigration), listsOf(F)),
      [migrated.snapshot?.meta.refresh, migratedPlan.mode, migratedPlan.why]);
    check("F-548 a store gone (the snapshot names one, none is given) or not the snapshot's own (another pull's) is the same one full pull, said as such",
      gone.mode === "full" && /account store .* missing or is not that snapshot's/.test(gone.why) && notItsOwn.mode === "full" && /missing or is not that snapshot's/.test(notItsOwn.why), [gone.why, notItsOwn.why]);
    // F-529's root: a list change ranked from the store with no pull, over a SELECTIVE latest pull (the case the narrow path could not rank).
    const NEW_LISTS = [{ kind: "most-bounced", n: 3, floor: 0 }, { kind: "least-engaged", n: 2, floor: 3 }];
    const reranked = rankFromStore({ snapshot: again, store: storeOf(again), lists: NEW_LISTS });
    const fullNew = (await pull({ raw: { accounts: { ...ACC, lists: NEW_LISTS } } })).snapshot;
    check("F-548 (F-529's root) a list change over a selective latest pull is ranked from its account store with no pull, and equals a full pull with the new lists over the same data: the lists, the account rows and the kept accounts; the pull's list echo is the new lists; the reconciliation is untouched",
      isDeepStrictEqual(listsOf(reranked.snapshot), listsOf(fullNew)) && isDeepStrictEqual(rowsOf(reranked.snapshot), rowsOf(fullNew)) && isDeepStrictEqual(reranked.snapshot.dimensions.accounts.map((a) => a.key), fullNew.dimensions.accounts.map((a) => a.key)) &&
        isDeepStrictEqual(reranked.snapshot.meta.params.accounts.lists, NEW_LISTS) && isDeepStrictEqual(reranked.snapshot.reconciliation, again.reconciliation) && reranked.snapshot.facts.byAccount.some((r) => r.provenance === "carried") &&
        reranked.newlyKept.every((k) => reranked.snapshot.dimensions.accounts.find((a) => a.key === k).name === null) && !isDeepStrictEqual(listsOf(reranked.snapshot), listsOf(again)),
      [listsOf(reranked.snapshot), listsOf(fullNew), reranked.newlyKept]);
    const segChange = rankFromStore({ snapshot: segFull, store: storeOf(segFull), lists: [...SEG.lists, { kind: "most-bounced", n: 2, floor: 0, per: "Tier" }] });
    check("F-548 a list change naming a company field the pull did not read ranks the rest and records that list not ranked (field-not-read) with the engine's sentence in the report, never every account under (none); rankFromStore refuses a store that is not the snapshot's",
      segChange.snapshot.honesty.accountSelection.lists.some((l) => l.per === "Tier" && l.notRanked === "field-not-read" && l.kept.length === 0) && watchOf(segChange.snapshot).includes(reasonText("field-not-read")) &&
        (() => { try { rankFromStore({ snapshot: F, store: storeOf(prev), lists: NEW_LISTS }); return false; } catch (e) { return /not this snapshot's/.test(e.message); } })(),
      segChange.snapshot.honesty.accountSelection.lists.map((l) => [l.kind, l.per, l.notRanked]));
    const storeText = accountStoreText(storeOf(F));
    check("F-548 the account store is plain JSON, one cell per line (a file a person or a session reads), and reads back to the same cells; the snapshot records its size",
      storeText.split(String.fromCharCode(10)).length > storeOf(F).cells.length && isDeepStrictEqual(JSON.parse(storeText), storeOf(F)) && isDeepStrictEqual([...decodeAccountStore(JSON.parse(storeText)).keys()].sort(), [...decodeAccountStore(storeOf(F)).keys()].sort()) && storeOf(F).pulledAt === F.meta.pulledAt && F.meta.accountStore.cells === storeOf(F).cells.length);

    const partialPrev = copyOf((await pull({ variant: { cutoff: "2026-08-16" }, raw: { today: "2026-08-15", pulledAt: "2026-08-15T09:00:00-07:00", ids: ["p-onboard", "p-nps", "p-renew", "p-pilot", "p-unlisted"] } })).snapshot);
    const grown = (await pull({ previous: partialPrev }));
    check("a program new to the snapshot is pulled for its whole window while the others are carried, and the totals still equal a full refresh",
      grown.snapshot.meta.refresh.mode === "selective" && grown.snapshot.meta.refresh.fullPrograms === 1 && sameMap(totals(grown.snapshot, "byTemplate"), totals(F, "byTemplate")) && sameMap(totals(grown.snapshot, "byAccount"), totals(F, "byAccount")) && grown.snapshot.facts.byTemplate.filter((r) => r.programId === "p-promo").every((r) => r.provenance === "pulled"), grown.snapshot.meta.refresh);
    const stale = copyOf((await pull({ variant: { cutoff: "2026-06-16" }, raw: { today: "2026-06-15", pulledAt: "2026-06-15T09:00:00-07:00" } })).snapshot);
    const skipped = (await pull({ previous: stale })).snapshot;
    check("a skipped refresh re-pulls from the month the previous snapshot was pulled in, not only the horizon: that month was incomplete when it was pulled, and the months after it never were",
      isDeepStrictEqual(skipped.meta.refresh.pulledMonths, ["2026-06", "2026-07", "2026-08", "2026-09"]) && sameMap(totals(skipped, "byTemplate"), totals(F, "byTemplate")) && sameMap(totals(skipped, "byAccount"), totals(F, "byAccount")), skipped.meta.refresh);
    const reasons = await mapSeq([
      [{ raw: { forceFull: true } }, /asked for/],
      [{ raw: { internalDomains: ["acme.com", "example.net"] } }, /internal domains changed/],
      [{ raw: { unsubscribeLinks: [OWN_SITE_UNSUBSCRIBE] } }, /unsubscribe links changed/],
      [{ raw: { stepDetail: true } }, /step-detail switch changed/],
      [{ raw: { accounts: { ...ACC, busiest: 4 } } }, /account selection changed/],
      [{ raw: { from: "2025-06" } }, /starts later/],
    ], async ([o, re]) => [(await pull({ ...o, previous: prev, phase: "plan" })).summary.estimate, re]);
    check("a previous snapshot the new pull cannot extend forces a full refresh, and the reason is stated: forced, domains changed, unsubscribe links changed, step detail changed, selection changed, window reaches further back", reasons.every(([e, re]) => e.mode === "full" && re.test(e.why)), reasons.map(([e]) => e.why));
    const older = copyOf(prev);
    for (const c of older.reconciliation.checks) { delete c.drift; delete c.driftExamples; }
    const dated = (await pull({ previous: older, phase: "plan" })).summary.estimate;
    check("a snapshot built under earlier metric definitions (before Delivered changed and the no-company-link sends were read) is never carried from", dated.mode === "full" && /earlier metric definitions/.test(dated.why), dated);
    const foreign = (await pull({ previous: { ...prev, meta: { ...prev.meta, tenantHost: "acme-sbx.gainsightcloud.com" } }, phase: "plan" })).summary.estimate;
    check("another tenant's snapshot is never carried from", foreign.mode === "full" && /another tenant/.test(foreign.why), foreign);
  }

  // ── Small pure pieces ─────────────────────────────────────────────────────
  {
    const acc = new Map([["a", { sent: 9, delivered: 9, opened: 9, bounced: 0 }], ["b", { sent: 8, delivered: 8, opened: 1, bounced: 0 }], ["c", { sent: 2, delivered: 1, opened: 0, bounced: 1 }], ["d", { sent: 1, delivered: 1, opened: 1, bounced: 0 }]]);
    check("selectAccounts: busiest by sends, lowest open rate among accounts with enough delivered, most bounces, and pinned always — an account below the delivered minimum is never 'low engagement'",
      isDeepStrictEqual([...selectAccounts(acc, { busiest: 1, lowEngagement: 1, mostBounces: 1, lowEngagementMinDelivered: 5, pinned: ["d", "zz"] })].sort(), ["a", "b", "c", "d"]) && isDeepStrictEqual([...selectAccounts(acc, { busiest: 0, lowEngagement: 1, mostBounces: 0, lowEngagementMinDelivered: 5, pinned: [] })], ["b"]));
    // The low-cadence rule (DSH-2 ruling 4): on a program that sends about once per contact the low-engagement pick is
    // "delivered at least 3 and opened 0", not the lowest rate; the cross-program lists rank summed measures.
    const quiet = new Map([["q", { sent: 3, delivered: 3, opened: 0, bounced: 0 }], ["r", { sent: 9, delivered: 9, opened: 1, bounced: 0 }], ["s", { sent: 2, delivered: 2, opened: 0, bounced: 0 }]]);
    check("the low-cadence rule: with lowCadence the low-engagement pick is the account with 3+ delivered and 0 opened (q, not r's lowest rate; s has too few); without it the lowest open rate wins",
      isDeepStrictEqual([...selectAccounts(quiet, { busiest: 0, lowEngagement: 1, mostBounces: 0, lowEngagementMinDelivered: 1, pinned: [] }, { lowCadence: true })], ["q"]) && isDeepStrictEqual([...selectAccounts(quiet, { busiest: 0, lowEngagement: 1, mostBounces: 0, lowEngagementMinDelivered: 1, pinned: [] })], ["q"]) &&
        isDeepStrictEqual([...selectAccounts(new Map([...quiet].filter(([k]) => k !== "q")), { busiest: 0, lowEngagement: 1, mostBounces: 0, lowEngagementMinDelivered: 1, pinned: [] }, { lowCadence: true })], []) && LOW_CADENCE_MAX_RATIO === 1.5 && LOW_CADENCE_MIN_DELIVERED === 3);
    const across = new Map([["a", { sent: 20, delivered: 20, opened: 18, bounced: 0 }], ["b", { sent: 12, delivered: 12, opened: 2, bounced: 1 }], ["c", { sent: 4, delivered: 4, opened: 0, bounced: 3 }], ["d", { sent: 1, delivered: 1, opened: 1, bounced: 0 }]]);
    const lists = selectAccountsAcross(across, [{ kind: "most-engaged", n: 2, floor: 10 }, { kind: "least-engaged", n: 2, floor: 10 }, { kind: "most-bounced", n: 5, floor: 0 }], { quietOnLowCadence: new Set(["c"]) });
    check("selectAccountsAcross: most-engaged ranks the highest open rates among accounts at the floor (d, at 100%, is below it), least-engaged the lowest (c joins through the low-cadence rule though below the floor), most-bounced the most bounce events, each capped at n; a per-segment list is one list per value of the field",
      isDeepStrictEqual(lists.map((l) => [l.kind, l.segment, l.keys]), [["most-engaged", null, ["a", "b"]], ["least-engaged", null, ["c", "b"]], ["most-bounced", null, ["c", "b"]]]) &&
        isDeepStrictEqual(selectAccountsAcross(across, [{ kind: "most-bounced", n: 1, floor: 0, per: "Tier" }], { attrs: new Map([["b", { Tier: "Gold" }], ["c", { Tier: "Silver" }]]) }).map((l) => [l.segment, l.keys]), [["(none)", []], ["Gold", ["b"]], ["Silver", ["c"]]]), lists);
    check("--account-list parses <kind>[:<n>[:<floor>[:<per>]]]", isDeepStrictEqual(parseAccountListFlag("least-engaged:10:5:Industry"), { kind: "least-engaged", n: 10, floor: 5, per: "Industry" }) && isDeepStrictEqual(parseAccountListFlag("most-bounced"), { kind: "most-bounced", n: undefined, floor: undefined }));
    const pinned = (await pull({ raw: { accounts: { ...ACC, busiest: 1, lowEngagement: 0, mostBounces: 0, pinned: ["co-10"] } } })).snapshot;
    check("accounts named in the spec are always kept as their own rows, whatever their rank", pinned.facts.byAccount.some((r) => r.programId === "p-onboard" && r.accountKey === "co-10" && r.bucket === "account"));
    const noNames = (await pull({ raw: { accounts: { ...ACC, names: false } } }));
    check("account names are a name only when asked for: without them the key stays and no company call is made", noNames.snapshot.dimensions.accounts.every((a) => a.name === null && a.key) && !rpRuns(noNames.argv).some((a) => flag(a, "--object") === "company"));
    const noDomains = (await pull({ raw: { internalDomains: [] } })).snapshot;
    check("with no internal domain declared nobody is known to be internal: every row is external, external uniques equal all, and the snapshot says the split is not configured",
      noDomains.facts.byTemplate.every((r) => r.recipientClass === "external") && noDomains.facts.uniques.every((r) => r.external.people === r.people) && noDomains.caveats.some((c) => c.id === "recipient-class-not-configured"));
    const looping = (await pull({ variant: { listNoEnvelope: true } }));
    check("the jo p list loop is bounded: a list that repeats its rows and names no last page is refused after 100 pages, never paged until the token runs out", /still returning rows after 100 pages/.test(String(looping.error?.message)) && looping.argv.filter((a) => a.includes("list")).length === 100, [String(looping.error?.message), looping.argv.length]);
    const d = new Date();
    check("the default today is the local date, like pulledAt", resolveParams({}).today === `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`);
    let threw = "";
    try { buildQuery({ family: "template", cls: "all", window: { start: "2026-01-01" } }); } catch (e) { threw = e.message; }
    check("a query without a two-sided window cannot be built", /no two-sided window/.test(threw));
    for (const [raw, re] of /** @type {Array<[*, RegExp]>} */ ([[{ from: "2026-10", to: "2026-09" }, /window must be/], [{ pageSize: 6000 }, /--page-size must be/], [{ today: "09/15/2026" }, /--today must be/], [{ accounts: { busiest: -1 } }, /--accounts-busiest/], [{ timeoutMs: NaN }, /--timeout-ms must be/]])) {
      let msg = "";
      try { resolveParams({ today: TODAY, ...raw }); } catch (e) { msg = e.message; }
      check(`resolveParams refuses ${JSON.stringify(raw)}`, re.test(msg), msg);
    }
  }

  // ══ The process: exit codes, resume, one call at a time, the golden ═══════
  {
    const WS = join(ROOT, "ws");
    writeFiles(WS, { ".gs-superadmin/.keep": "" });
    const LINKS = join(ROOT, "link-settings.json");
    writeFileSync(LINKS, JSON.stringify({ "tpl-nps": { reading: "tracked-link-present", asOf: "2026-09-01" }, "tpl-renew-b": { reading: "links-none-tracked", asOf: "2026-09-01" } }));
    // The fictional category list, as a tenant would pass its own (the shipped list is empty).
    const CATS = join(ROOT, "categories.json");
    writeFileSync(CATS, JSON.stringify({ bounceReasons: FIXTURE_BOUNCE_CATEGORIES }));
    const common = ["--workspace", WS, "--bin", FAKE, "--kb", KB_DIR, "--today", TODAY, "--pulled-at", PULLED_AT, "--from", "2026-06", "--internal-domain", "acme.com", "--step-detail", "--page-size", "400",
      "--accounts", "--accounts-busiest", "3", "--accounts-low", "2", "--accounts-bounce", "2", "--accounts-low-min-delivered", "4", "--health", "--failure-categories", CATS, "--link-settings", LINKS, "--unsubscribe-link", OWN_SITE_UNSUBSCRIBE];
    const cli = (mode, extra, env) => {
      const r = runNode(ENGINE, [mode, ...common, ...extra], { env: { ...process.env, ...env } });
      let json = null;
      try { json = JSON.parse(r.stdout); } catch { /* failure path */ }
      return { code: r.status, json, stderr: r.stderr };
    };
    const state = join(ROOT, "fake-state");
    mkdirSync(state);
    const out = join(ROOT, "snapshot.json");
    const env = { FAKE_STATE: state };
    const stopped = cli("run", ["--run", "golden", "--out", out], { ...env, FAKE_FAULTS: JSON.stringify([{ match: "rp run", kind: "auth", skip: 15, times: 9999 }]) });
    check("exit codes: a run the token dies under exits 3 with status token-expired, writes no snapshot, and says how to resume", stopped.code === 3 && stopped.json?.status === "token-expired" && stopped.json.ok === false && !existsSync(out), stopped);
    const before = readFileSync(join(state, "argv.jsonl"), "utf8").split("\n").filter(Boolean).length;
    const resumed = cli("run", ["--run", "golden", "--out", out], env);
    const lines = readFileSync(join(state, "argv.jsonl"), "utf8").split("\n").filter(Boolean).map((l) => JSON.parse(l));
    // The pull lock per knowledge base, in the engine's own CLI (F-575 (3)): a live holder's lock refuses a run before
    // any call and leaves a plan alone (it merges no pace); a dead holder's is taken over, said, and gone after.
    const kbLockFile = join(KB_DIR, "engagement-pull.lock");
    writeFileSync(kbLockFile, JSON.stringify({ by: "ben", dashboard: "other-dash", at: new Date().toISOString(), pid: process.pid }));
    const callsBeforeLock = readFileSync(join(state, "argv.jsonl"), "utf8").split("\n").filter(Boolean).length;
    const lockedRun = cli("run", ["--run", "golden-locked", "--out", join(ROOT, "locked.json")], env);
    const callsAfterRefusal = readFileSync(join(state, "argv.jsonl"), "utf8").split("\n").filter(Boolean).length;
    const lockedPlan = cli("plan", ["--run", "golden-locked-plan"], env);
    check("the engine's run over a knowledge base is refused up front while another pull holds its lock (the holder named, no call made, no snapshot); a plan under the same lock runs and says it merges no pace",
      lockedRun.code === 1 && /another pull is running over the knowledge base at .*: the pull of the dashboard "other-dash" started by ben at/.test(lockedRun.stderr) && !existsSync(join(ROOT, "locked.json")) && callsAfterRefusal === callsBeforeLock &&
        lockedPlan.code === 0 && /merges no pace into it/.test(lockedPlan.stderr) && readFileSync(kbLockFile, "utf8").includes('"ben"'), [lockedRun.code, lockedRun.stderr?.slice(-200), lockedPlan.code, lockedPlan.stderr?.slice(0, 400), lockedPlan.json?.error ?? lockedPlan.stdout?.slice(0, 200)]);
    writeFileSync(kbLockFile, JSON.stringify({ by: "ben", dashboard: "other-dash", at: new Date(Date.now() - 3 * 3600 * 1000).toISOString(), pid: 1 }));
    const takenRun = cli("run", ["--run", "golden", "--out", out], env);
    check("a stale knowledge-base pull lock is taken over by the engine's run (said on stderr) and gone after it", takenRun.code === 0 && /took over a stale pull lock of the knowledge base held by ben since/.test(takenRun.stderr) && !existsSync(kbLockFile), takenRun.stderr?.slice(-300));
    check("resume skips calls already done: the second invocation of the same --run makes only what was left, exits 0, and writes the snapshot",
      // What reached the CLI is the calls the run made, and one more: on the long-lived process the run's first call is
      // asked twice (a CLI start, then the same call through the process, compared), which the route report counts
      // once on each route.
      resumed.code === 0 && resumed.json?.ok === true && resumed.json.calls.reused >= 15 && lines.length - before === resumed.json.cliRoute.calls.spawn + resumed.json.cliRoute.calls.process &&
        lines.length - before === resumed.json.calls.made + (resumed.json.cliRoute.ran === "process" ? 1 : 0) && existsSync(out) && resumed.json.reconciled === true, resumed.json ?? resumed.stderr);
    // Bus F-631: the resumed run reused its program list and schemas, so its route was undecided at the facts; it
    // settled it on the delivery log's schema (a read that cannot move), never on a fact unit.
    {
      const after = lines.slice(before);
      const firstTool = after.findIndex((l) => l.route === "process");
      const decider = firstTool >= 0 ? after[firstTool] : null;
      const asText = (l) => JSON.stringify(l?.argv ?? []);
      check("F-631 a resumed pull settles its route on a read that cannot move: the run's first call on the long-lived process is the delivery log's schema (no report run), made just after the same call by a CLI start, the run stays on the process, and it says so",
        resumed.code === 0 && !!decider && /email_log_v2/.test(asText(decider)) && !/"run"/.test(asText(decider)) && after[firstTool - 1]?.route === "spawn" && asText(after[firstTool - 1]) === asText(decider) &&
          resumed.json?.cliRoute?.ran === "process" && resumed.json.cliRoute.fellBack === false && /route-decide ok: the route is settled on the delivery log's schema/.test(resumed.stderr),
        { decider, prev: after[firstTool - 1], cr: resumed.json?.cliRoute });
    }
    // A CLI START never has company: no other start, and no tool call held by the long-lived process (the stand-in
    // marks either as an overlap). Tool calls on the one process may: never more than the overlap asked for (the
    // default here), and with the stand-in answering at once, in fact one at a time.
    const cliStarts = lines.filter((l) => l.route === "spawn");
    const toolCalls = lines.filter((l) => l.route === "process");
    check("gs-admin calls run one at a time wherever a call is a CLI start: across both invocations no CLI start began while another start, or a tool call on the long-lived process, was in flight; and the process never held more tool calls than the overlap asked for",
      lines.length >= 30 && cliStarts.length >= 4 && cliStarts.every((l) => l.overlap === false) && toolCalls.length >= 20 && toolCalls.every((l) => l.inFlight >= 1 && l.inFlight <= CLI_OVERLAP_DEFAULT) && cliStarts.length + toolCalls.length === lines.length,
      [lines.length, cliStarts.filter((l) => l.overlap).length, Math.max(0, ...toolCalls.map((l) => l.inFlight))]);
    check("the summary a caller sees carries counts and verdicts, never rows: bulk JSON does not reach stdout (the bound grew by the per-family pace table, F-575: calls and seconds per call, counts again; and once more by the plan's full pull by family with the table it priced at — the re-pricing inputs, F-575's owed item — counts and seconds again, never rows; and by the route the run's calls took, cliRoute: counts and one reason, never rows)", JSON.stringify(resumed.json).length < 10000 && resumed.json.rows.byTemplate > 0 && !("facts" in resumed.json) && !JSON.stringify(resumed.json).includes("Welcome to Acme"), JSON.stringify(resumed.json).length);
    const snap = JSON.parse(readFileSync(out, "utf8"));
    const golden = { ...snap, meta: { ...snap.meta, cliVersion: "fixture", pluginVersion: "fixture" } };
    check("the snapshot records the CLI and plugin versions it was pulled with", snap.meta.cliVersion === CATALOG.meta.cliVersion && snap.meta.pluginVersion === JSON.parse(readFileSync(join(PLUGIN, ".claude-plugin", "plugin.json"), "utf8")).version);
    if (WRITE_GOLDEN) writeFileSync(GOLDEN, JSON.stringify(golden, null, 1) + "\n");
    check("reduce produces the expected snapshot: the run through the real process, interrupted and resumed, equals the committed fixture snapshot (versions aside)", isDeepStrictEqual(golden, JSON.parse(readFileSync(GOLDEN, "utf8"))));
    const twin = (await pull({ kb: true, raw: { from: "2026-06", stepDetail: true, unsubscribeLinks: [OWN_SITE_UNSUBSCRIBE] }, linkSettings: JSON.parse(readFileSync(LINKS, "utf8")) })).snapshot;
    check("the two transports agree: the same pull in process reduces to the same snapshot as the CLI transport's", isDeepStrictEqual(twin, golden));
    // The pull on each route, through the real process and the two-way fake: one CLI start per call behind the
    // switch, the long-lived process one call at a time, the long-lived process with four calls in flight (the fake
    // answers each a little later, so they really overlap), and a CLI with no stdio server. Each reduces to the same
    // snapshot, and the FAKE's own log says how each ran — never the summary alone.
    for (const [n, label, routeEnv, want] of /** @type {Array<[number, string, Record<string, string>, {ran: string, overlap: number, fellBack?: boolean}]>} */ ([
      [1, "one CLI start per call (the switch on spawn)", { GS_SUPERADMIN_CLI_ROUTE: "spawn", GS_SUPERADMIN_CLI_OVERLAP: "4" }, { ran: "spawn", overlap: 1 }],
      [2, "the long-lived process, one call at a time", { GS_SUPERADMIN_CLI_OVERLAP: "1", FAKE_MCP_DELAY_MS: "5" }, { ran: "process", overlap: 1 }],
      [3, "the long-lived process, four calls in flight", { GS_SUPERADMIN_CLI_OVERLAP: "4", FAKE_MCP_DELAY_MS: "40" }, { ran: "process", overlap: 4 }],
      [4, "a CLI with no stdio server (the run falls back)", { FAKE_MCP: "off", GS_SUPERADMIN_CLI_OVERLAP: "4" }, { ran: "spawn", overlap: 1, fellBack: true }],
    ])) {
      const routeState = join(ROOT, `route-state-${n}`);
      mkdirSync(routeState);
      const routeOut = join(ROOT, `route-${n}.json`);
      const r = cli("run", ["--run", `route-${n}`, "--out", routeOut], { FAKE_STATE: routeState, ...routeEnv });
      const seen = readFileSync(join(routeState, "argv.jsonl"), "utf8").split("\n").filter(Boolean).map((l) => JSON.parse(l));
      const routeSnap = r.code === 0 && existsSync(routeOut) ? JSON.parse(readFileSync(routeOut, "utf8")) : null;
      check(`route (${label}): the pull reduces to the same snapshot`, routeSnap !== null && isDeepStrictEqual({ ...routeSnap, meta: { ...routeSnap.meta, cliVersion: "fixture", pluginVersion: "fixture" } }, golden), r.json ?? r.stderr?.slice(-400));
      const starts = seen.filter((l) => l.route === "spawn");
      const tools = seen.filter((l) => l.route === "process");
      const most = Math.max(0, ...tools.map((l) => l.inFlight));
      const cr = r.json?.cliRoute;
      check(
        `route (${label}): the summary names the route that ran, and the fake saw it run that way (CLI starts one at a time; ${want.ran === "process" ? `${want.overlap} tool call(s) in flight at most, and that many reached` : "no tool call"})`,
        cr?.ran === want.ran && cr.overlap === want.overlap && cr.fellBack === (want.fellBack === true) && (want.fellBack ? /did not start/.test(cr.fallbackWhy ?? "") : cr.fallbackWhy === null) && cr.resent === 0 &&
          starts.every((l) => l.overlap === false) && starts.length === cr.calls.spawn && tools.length === (want.fellBack ? 0 : cr.calls.process) &&
          (want.ran === "process" ? most === want.overlap && tools.length > 20 && starts.length === 2 : tools.length === 0 && starts.length > 20),
        { cr, starts: starts.length, tools: tools.length, most }
      );
      const said = (r.stderr ?? "").split("\n").filter((l) => /progress: \d+ of about/.test(l));
      check(
        `route (${label}): the progress line ${want.overlap > 1 ? `ends ", ${want.overlap} calls at a time"` : "reads as it always has (no calls-at-a-time phrase)"}`,
        said.length >= 1 && said.every((l) => (want.overlap > 1 ? l.endsWith(`, ${want.overlap} calls at a time`) : !/calls at a time/.test(l))),
        said.slice(0, 3)
      );
    }
    check("the fixture snapshot shows all three tracking states and both recipient classes", new Set(Object.values(golden.meta.metricAvailability.clicks.templates).map((t) => t.state)).size === 3 && new Set(golden.facts.byStep.map((r) => r.recipientClass)).size === 2);

    const again = cli("reduce", ["--run-dir", join(WS, ".gs-superadmin", "tmp", "engagement", "golden"), "--out", join(ROOT, "again.json")], {});
    check("reduce runs on its own from the run directory and writes the same snapshot", again.code === 0 && isDeepStrictEqual(JSON.parse(readFileSync(join(ROOT, "again.json"), "utf8")), snap), again.json ?? again.stderr);
    const changed = cli("fetch", ["--run", "golden", "--sent-since", "30d"], env);
    check("a run directory is resumed only with the parameters it was started with", changed.code === 1 && /started with different parameters/.test(changed.stderr), changed.stderr);
    const otherLink = cli("fetch", ["--run", "golden", "--unsubscribe-link", "links.example.net"], env);
    check("F-470: the unsubscribe links are part of a run's identity: a run resumes only with the input it started with (its click payloads were classified under it), through the real process",
      otherLink.code === 1 && /started with different parameters/.test(otherLink.stderr) && isDeepStrictEqual(snap.meta.params.unsubscribeLinks, ["www.acme.com/mail-settings"]), otherLink.stderr);
    const strayCats = join(ROOT, "stray-categories.json");
    writeFileSync(strayCats, JSON.stringify({ bounceReason: [] }));
    const strayRun = runNode(ENGINE, ["plan", ...common.filter((x, i) => !(x === "--failure-categories" || common[i - 1] === "--failure-categories")), "--failure-categories", strayCats, "--run", "stray-cats"], { env: { ...process.env, FAKE_STATE: state } });
    check("a categories file with a key the adapter does not read is refused before any call, never ignored (a typo would silently count no category)", strayRun.status === 1 && /unknown key.s. bounceReason/.test(strayRun.stderr) && !existsSync(join(WS, ".gs-superadmin", "tmp", "engagement", "stray-cats")), strayRun.stderr.slice(-300));
    // Bus F-628: a route or overlap value neither takes is refused by name BEFORE the run directory is made — on the
    // pull's verbs and on the account timeline — so the tmp folder is left as it was.
    for (const [label, setting] of /** @type {Array<[string, Record<string, string>]>} */ ([["overlap 5", { GS_SUPERADMIN_CLI_OVERLAP: "5" }], ["route mcp", { GS_SUPERADMIN_CLI_ROUTE: "mcp" }]])) {
      const runId = `bad-setting-${label.replace(/\W+/g, "-")}`;
      const refusedPlan = cli("plan", ["--run", runId], { ...env, ...setting });
      check(`F-628 a refused setting (${label}) leaves no run directory behind: the plan exits 1 naming the variable, and tmp/engagement has no ${runId}`,
        refusedPlan.code === 1 && /GS_SUPERADMIN_CLI_(OVERLAP|ROUTE) must be/.test(refusedPlan.stderr) && !existsSync(join(WS, ".gs-superadmin", "tmp", "engagement", runId)), refusedPlan.stderr?.slice(-300));
      const accountRun = `bad-account-${label.replace(/\W+/g, "-")}`;
      const ra = runNode(ENGINE, ["account", "--workspace", WS, "--bin", FAKE, "--today", TODAY, "--account-name", "Acme Corp", "--last", "30d", "--run", accountRun, "--out", join(ROOT, `${accountRun}.json`)], { env: { ...process.env, ...env, ...setting } });
      const refusedAccount = { code: ra.status, stderr: ra.stderr };
      check(`F-628 the account timeline refuses the same setting (${label}) before its run directory is made`,
        refusedAccount.code === 1 && /GS_SUPERADMIN_CLI_(OVERLAP|ROUTE) must be/.test(refusedAccount.stderr) && !existsSync(join(WS, ".gs-superadmin", "tmp", "engagement", accountRun)), refusedAccount.stderr?.slice(-300));
    }
    const badLink = cli("plan", ["--run", "bad-link", "--unsubscribe-link", "mail-settings"], env);
    check("F-470: a value that names no web host is refused at the command line, before any call", badLink.code === 1 && /--unsubscribe-link takes a link or a host/.test(badLink.stderr) && !existsSync(join(WS, ".gs-superadmin", "tmp", "engagement", "bad-link")), badLink.stderr);
    const otherPlan = cli("fetch", ["--run", "golden", "--previous", GOLDEN], env);
    check("a run directory is resumed only with the --previous it was started with: two plans' payloads are never reduced together", otherPlan.code === 1 && /started with a different --previous/.test(otherPlan.stderr), otherPlan.stderr);
    const planned = cli("plan", ["--run", "planned"], env);
    check("exit codes: plan exits 0 and prints the estimate, with what step detail adds", planned.code === 0 && planned.json?.estimate.stepDetail.on === true && planned.json.estimate.stepDetail.addsSeconds > 0 && planned.json.whoami.host === "acme.gainsightcloud.com", planned.json ?? planned.stderr);
    const failing = cli("fetch", ["--run", "partial"], { ...env, FAKE_FAULTS: JSON.stringify([{ match: '"LinkClickedJson"', kind: "generic", times: 99 }]) });
    check("exit codes: a run with a failed call exits 4 (partial), names the unit, and stays resumable", failing.code === 4 && failing.json?.status === "partial" && failing.json.failed[0].family === "click-json", failing.json ?? failing.stderr);
    const bare = ["--workspace", WS, "--bin", FAKE, "--today", TODAY, "--pulled-at", PULLED_AT, "--from", "2026-06", "--page-size", "400"];
    const plainOut = join(ROOT, "snapshot-default.json");
    const plainRun = runNode(ENGINE, ["run", ...bare, "--run", "default-off", "--out", plainOut], { env: { ...process.env, FAKE_STATE: state } });
    const plainJson = plainRun.status === 0 ? JSON.parse(plainRun.stdout) : null;
    check("the process, with nothing said about accounts: the snapshot holds no account grain and says why, and the summary reports accounts as null with the reason, never as 0",
      plainRun.status === 0 && plainJson.accounts === null && isDeepStrictEqual(plainJson.accountData, { pulled: false, reason: "accounts-off" }) && plainJson.rows.byAccount === 0 && plainJson.caveats.includes("accounts-not-pulled") &&
        plainJson.estimate.accounts.on === false && plainJson.estimate.accounts.addsCalls > 0 && accountAvailability(JSON.parse(readFileSync(plainOut, "utf8"))).pulled === false, plainJson ?? plainRun.stderr.slice(-300));
    const stray = runNode(ENGINE, ["plan", ...bare, "--run", "stray-flag", "--accounts-busiest", "5"], { env: { ...process.env, FAKE_STATE: state } });
    check("a flag that shapes the account grain is refused without --accounts, never silently dropped", stray.status === 1 && /--accounts-busiest only applies with --accounts/.test(stray.stderr) && !existsSync(join(WS, ".gs-superadmin", "tmp", "engagement", "stray-flag")), stray.stderr.slice(-300));
    const noWs = runNode(ENGINE, ["plan", "--workspace", join(ROOT, "nowhere"), "--bin", FAKE]);
    check("the adapter is inert outside a gs-superadmin workspace", noWs.status === 1 && /no gs-superadmin workspace here/.test(noWs.stderr));
    writeFiles(join(ROOT, "kb-other"), Object.fromEntries(Object.entries(kbFiles("acme-sbx")).map(([k, v]) => [k, v.replace("https://acme.gainsightcloud.com", "https://acme-sbx.gainsightcloud.com")])));
    const wrong = runNode(ENGINE, ["plan", "--workspace", WS, "--bin", FAKE, "--kb", join(ROOT, "kb-other", "acme-sbx"), "--today", TODAY, "--run", "wrong-tenant"]);
    check("a KB that belongs to another tenant is refused before any pull: step names never cross tenants", wrong.status === 1 && /belongs to acme-sbx\.gainsightcloud\.com but the CLI is on acme\.gainsightcloud\.com/.test(wrong.stderr), wrong.stderr);
    // ── The run's clock (F-482, F-483) ──
    {
      const noClock = common.filter((x, i) => !(x === "--pulled-at" || common[i - 1] === "--pulled-at") && !(x === "--today" || common[i - 1] === "--today"));
      const runJson = () => JSON.parse(readFileSync(join(WS, ".gs-superadmin", "tmp", "engagement", "clock", "run.json"), "utf8"));
      const planned = runNode(ENGINE, ["plan", ...noClock, "--today", "2026-09-14", "--run", "clock"], { env: { ...process.env, FAKE_STATE: state } });
      const afterPlan = runJson();
      check("F-482: a plan stamps no pull time — the run directory records the parameters with pulledAt null until the fact calls start", planned.status === 0 && afterPlan.params.pulledAt === null && afterPlan.params.today === "2026-09-14", afterPlan.params.pulledAt);
      const stopped = runNode(ENGINE, ["run", ...noClock, "--run", "clock", "--out", join(ROOT, "clock.json")], { env: { ...process.env, FAKE_STATE: state, FAKE_FAULTS: JSON.stringify([{ match: "rp run", kind: "auth", skip: 12, times: 9999 }]) } });
      const stampedAt = runJson().params.pulledAt;
      const t0 = Date.now();
      const resumed = runNode(ENGINE, ["run", ...noClock, "--run", "clock", "--out", join(ROOT, "clock.json")], { env: { ...process.env, FAKE_STATE: state } });
      const snap = resumed.status === 0 ? JSON.parse(readFileSync(join(ROOT, "clock.json"), "utf8")) : null;
      check("F-482: the pull time is stamped when the fact calls START (after the plan's own calls, in this process) and kept across a resume: the run stopped by the token and resumed later carries ONE pulledAt, the one the first fact call was made under, on the snapshot and on every row",
        stopped.status === 3 && typeof stampedAt === "string" && /T\d\d:\d\d:\d\d[+-]\d\d:\d\d$/.test(stampedAt) && Date.parse(stampedAt) <= t0 && resumed.status === 0 && snap?.meta.pulledAt === stampedAt && runJson().params.pulledAt === stampedAt &&
          snap.facts.byTemplate.every((r) => r.pulledAt === stampedAt) && snap.facts.health.schedules.filter((r) => r.source === "live").every((r) => r.asOf === stampedAt) && typeof snap.meta.timeZone === "string", [stopped.status, stampedAt, resumed.status, snap?.meta.pulledAt]);
      check("F-483: a run planned on one day resumes on another: the same flags without --today continue the run under the day it was planned on (today is kept with the run's parameters, like the pull time), and the day in the snapshot is the plan's",
        afterPlan.params.today === "2026-09-14" && snap?.meta.incompleteFrom === "2026-09-01" && snap.meta.health.asOf === "2026-09-14" && new Date().toISOString().slice(0, 10) !== "2026-09-14");
      const moved = runNode(ENGINE, ["fetch", ...noClock, "--today", "2026-09-15", "--run", "clock"], { env: { ...process.env, FAKE_STATE: state } });
      check("F-483: a different --today given on purpose is still a different run, and the refusal names the parameter that moved", moved.status === 1 && /different parameters \(today/.test(moved.stderr), moved.stderr.slice(-300));
    }
    const mut = structuredClone(CATALOG);
    mut.commands.find((c) => c.path === "report run").mutating = true;
    const WS2 = join(ROOT, "ws-mutating");
    writeFiles(WS2, { ".gs-superadmin/catalog.json": JSON.stringify(mut) });
    const state2 = join(ROOT, "fake-state-2");
    mkdirSync(state2);
    const refusedRun = runNode(ENGINE, ["plan", "--workspace", WS2, "--bin", FAKE, "--today", TODAY, "--run", "refused"], { env: { ...process.env, FAKE_STATE: state2 } });
    check("the workspace catalog decides: where it flags `report run` mutating, the process exits 1 and no rp run reaches the CLI",
      refusedRun.status === 1 && /is MUTATING/.test(refusedRun.stderr) && !readFileSync(join(state2, "argv.jsonl"), "utf8").includes('"run"'), refusedRun.stderr);
  }

  // ══ HLT-1 · health facts (counted by category since S3b) ══════════════════
  // What each raw message of the fixture must read as, written by hand (never
  // through maskMessage or the category table): the oracle's half.
  const BOUNCE_TEXT = { "mailbox-full": "452 4.2.2 Mailbox full", none: null };
  const BOUNCE_LABEL = { "user-unknown": "Recipient address rejected: user unknown", "blocked-by-policy": "Message blocked by policy" };
  const FAILURE_TEXT = { "already-in-list": ["Participant already exists in participant list"], "invalid-email": ["Email address <email> is invalid"], "unique-criteria": ["Participant with unique criteria already exists"], "no-company": ["Participant <id> has no company"], "bounced-at-send": ["Bounced recipient(to) email <email>' in Step 'Send Email'"], array: ["Missing required field: Email", "Duplicate participant"] };
  // Which shipped category each refusal kind lands in, written by hand (the oracle's half of the sampled split).
  const FAILURE_KIND_CATEGORY = { "already-in-list": "already-in-list", "unique-criteria": "unique-criteria", "invalid-email": null, "no-company": null, array: null, "bounced-at-send": "bounced-at-send", "null-email": "invalid-field-value", "unknown-wording": null };
  const inScopeBounced = (tenant, snapshot) => {
    const months = new Set(snapshot.dimensions.months);
    const programs = new Set(snapshot.dimensions.programs.map((p) => p.id));
    return tenant.tables.email_log_v2.filter((r) => r.Source === "Advanced Outreach" && r.AddressType === "To" && months.has(r.ExecutedDate.slice(0, 7)) && programs.has(r.SourceId) && r.IsBounced === "YES");
  };
  // Per program × template × month × class × type × category: a categorised kind under its label, everything else in "other" with no text.
  const bounceOracle = (tenant, snapshot, isInt = (r) => isInternal(r.LowerCaseEmailId)) => {
    const out = new Map();
    for (const r of inScopeBounced(tenant, snapshot)) {
      const category = FIXTURE_BOUNCE_KIND_CATEGORY[r._bounceKind] ?? "other";
      const k = [r.SourceId, r.EmailTemplateId, r.ExecutedDate.slice(0, 7), isInt(r) ? "internal" : "external", r.BounceType, category, category === "other" ? null : BOUNCE_LABEL[category]].join("|");
      out.set(k, (out.get(k) ?? 0) + 1);
    }
    return out;
  };
  const bounceMap = (rows) => new Map(rows.map((r) => [[r.programId, r.templateId, r.month, r.recipientClass, r.bounceType, r.category, r.message].join("|"), r.count]));
  const H = S.facts.health;
  const logOf = (run) => readFileSync(join(run.runDir, "fetch-log.jsonl"), "utf8").split("\n").filter(Boolean).map((l) => JSON.parse(l));
  const bounceCalls = (run) => rpRuns(run.argv).filter((a) => flag(a, "--object") === "email_log_v2" && flag(a, "--where-filters").includes('"IsBounced"},"operator":"EQ","rightOperand":{"value":"YES"}'));
  {
    const local = O.rows.filter((r) => r._bounceKind === "unknown-user-local");
    check("HLT-1 fixture: every bounce kind the fixture writes has its category (or none) spelled by hand; the raw messages NAME people (addresses, long digit runs, an id); and one kind carries an address the mask cannot see — no dot after the @ — which survives masking",
      isDeepStrictEqual(BOUNCE_REASONS.map((r) => r.kind).sort(), Object.keys(FIXTURE_BOUNCE_KIND_CATEGORY).sort()) && isDeepStrictEqual(FAILURE_REASONS.map((r) => r.kind).sort(), Object.keys(FAILURE_TEXT).sort()) &&
        O.rows.some((r) => /@c\d\d\.example\.com/.test(r.BouncedReason ?? "") && /\d{5,}/.test(r.BouncedReason)) && O.rows.some((r) => r.IsBounced === "YES" && r.BouncedReason === null) &&
        base.tenant.tables.ao_failed_participants.some((r) => r.FailureReasons.includes("@")) && base.tenant.tables.ao_failed_participants.some((r) => /1P02ACMEX\d+ZQ/.test(r.FailureReasons)) &&
        local.length > 3 && local.every((r) => /@localhost>/.test(maskMessage(r.BouncedReason))), local.length);
    check("HLT-1 fixture: the fictional category list is a usable list (ids, labels, patterns, definitions; disjoint patterns); the SHIPPED bounce list is empty until the captured wordings are ruled product text, and the shipped refusal list is the nine product wordings measured 2026-10-07 and 2026-10-08, each with its kind: six business rules, three bad addresses (the bounce list, a bounce at the send step, a null address), no program error",
      validateCategories(FIXTURE_BOUNCE_CATEGORIES).length === 0 && FIXTURE_BOUNCE_CATEGORIES.length === 2 && isDeepStrictEqual(FAILURE_CATEGORIES.bounceReasons, []) && Object.isFrozen(FAILURE_CATEGORIES.bounceReasons) &&
        FAILURE_CATEGORIES.participantFailures.length === 9 && validateCategories(FAILURE_CATEGORIES.participantFailures).length === 0 && FAILURE_CATEGORIES.participantFailures.filter((c) => c.kind !== "business-rule").map((c) => c.id).join() === "bounce-list,bounced-at-send,invalid-field-value" && NULL_EMAIL_REASONS.every((t) => matchCategory(t, FAILURE_CATEGORIES.participantFailures)?.id === "invalid-field-value") && matchCategory(UNKNOWN_REASON, FAILURE_CATEGORIES.participantFailures) === null && FAILURE_CATEGORIES.participantFailures.filter((c) => c.kind === "business-rule").length === 6 &&
        FAILURE_REASONS.every((r) => matchCategory(maskMessage(r.text(3)), FAILURE_CATEGORIES.participantFailures)?.id === (FAILURE_KIND_CATEGORY[r.kind] ?? undefined) || (FAILURE_KIND_CATEGORY[r.kind] === null && matchCategory(maskMessage(r.text(3)), FAILURE_CATEGORIES.participantFailures) === null)) &&
        matchCategory(NULL_EMAIL_REASON, FAILURE_CATEGORIES.participantFailures)?.kind === "bad-address" && matchCategory("participant ALREADY EXISTS in participant list", FAILURE_CATEGORIES.participantFailures)?.id === "already-in-list", FAILURE_CATEGORIES.participantFailures.map((c) => c.id));
    check("HLT-1 send failures: failed counts an attempt that bounced or was rejected, per row of every send table, and with no attempt carrying both flags it is bounced plus rejected",
      [...S.facts.byTemplate, ...S.facts.byAccount].every((r) => r.failed === r.bounced + r.rejected) && S.facts.byTemplate.some((r) => r.failed > 0) && SS.facts.byStep.every((r) => r.failed === r.bounced + r.rejected));
    const both = (await pull({ kb: true, variant: { bothFlags: true } }));
    const OB = oracle(both.tenant, both.snapshot);
    const sums = [...OB.byTemplate.values()].reduce((a, m) => ({ failed: a.failed + m.failed, parts: a.parts + m.bounced + m.rejected }), { failed: 0, parts: 0 });
    check("HLT-1 send failures: an attempt flagged bounced AND rejected is ONE failure — with such attempts in the log, failed equals a straight count of attempts with either flag and is less than bounced plus rejected",
      sameMap(factMap(both.snapshot.facts.byTemplate, (r) => [r.programId, r.templateId, r.month, r.recipientClass]), OB.byTemplate) && sums.failed > 0 && sums.failed < sums.parts && both.snapshot.reconciliation.ok, sums);

    // Bounce reasons, counted by category (F-484, ruled 2026-10-05).
    check("HLT-1 categories: bounced attempts by program × template × month × class × type × CATEGORY equal a straight count of the fixture's bounced rows: a categorised row keeps message = the category's label and carries its id; the remainder is ONE row per key with category other, the count and no message (an attempt with no reason, and one whose reason no category names, are both in it)",
      H.bounceReasons.length > 5 && sameMap(bounceMap(H.bounceReasons), bounceOracle(base.tenant, S)) && H.bounceReasons.some((r) => r.category === "other" && r.message === null && r.count >= 1) &&
        H.bounceReasons.filter((r) => r.category !== "other").every((r) => r.message === BOUNCE_LABEL[r.category]) && new Set(H.bounceReasons.map((r) => r.recipientClass)).size === 2 && new Set(H.bounceReasons.map((r) => r.category)).size === 3,
      diffMap(bounceMap(H.bounceReasons), bounceOracle(base.tenant, S)));
    check("HLT-1 categories CUT, the mask keeps: the rows whose address the mask missed are counted under their category with no text at all, and no stored health message holds an @",
      O.rows.some((r) => r._bounceKind === "unknown-user-local") && H.bounceReasons.filter((r) => r.category === "user-unknown").reduce((x, r) => x + r.count, 0) === O.rows.filter((r) => ["unknown-user", "unknown-user-local"].includes(r._bounceKind)).length &&
        !JSON.stringify(H).includes("@") && !JSON.stringify(H).includes("localhost"));
    const bare = (await pull({ kb: true, raw: { health: { pull: true } } }));
    const BH = bare.snapshot.facts.health;
    check("HLT-1 with NO category (the shipped list): every bounce is in an other row (no text), the discovery sample carries the masked text — including the local address the mask misses, which is what the sample is for and why it never reaches a page — and the counts still equal the fixture's",
      BH.bounceReasons.length > 0 && BH.bounceReasons.every((r) => r.category === "other" && r.message === null) && BH.bounceReasons.reduce((x, r) => x + r.count, 0) === inScopeBounced(bare.tenant, bare.snapshot).length &&
        BH.failureSamples.some((r) => r.part === "bounceReasons" && /@localhost>/.test(r.message)) && !JSON.stringify(BH.bounceReasons).includes("@") && bare.snapshot.meta.health.categories.bounceReasons.ids.length === 0 && bare.snapshot.reconciliation.ok,
      BH.failureSamples.slice(0, 3));
    check("HLT-1 the stored rows scale with the categories, not the failures (F-484's class test): the same tenant with three hundred more failed participants holds the same number of failure rows, and the bounce rows per key are at most the categories plus one",
      await (async () => {
        const many = (await pull({ kb: true, variant: { manyFailures: 300 } }));
        const rowsOfP = (snap) => snap.facts.health.participantFailures.filter((r) => r.programId === "p-onboard");
        const perKey = new Map();
        for (const r of H.bounceReasons) { const k = [r.programId, r.templateId, r.month, r.recipientClass, r.bounceType].join("|"); perKey.set(k, (perKey.get(k) ?? 0) + 1); }
        return many.snapshot.facts.health.participantFailures.length === H.participantFailures.length && rowsOfP(many.snapshot)[0].participants === rowsOfP(S)[0].participants + 300 && [...perKey.values()].every((n) => n <= FIXTURE_BOUNCE_CATEGORIES.length + 1);
      })());
    const total = bounceCalls(base).filter((a) => !flag(a, "--where-filters").includes('"BouncedReason"') && flag(a, "--group-by")?.includes('"BounceType"'));
    const cat = bounceCalls(base).filter((a) => flag(a, "--where-filters").includes('"fieldName":"BouncedReason"},"operator":"CONTAINS"'));
    check("HLT-1 counting is server-side: the total and one CONTAINS call per category, each grouped by program, template, month and type with the reason text in NO group-by (measured: CONTAINS works on this STRING field in the grouped shape), and a capped sample of the rest with one DOES_NOT_CONTAINS per category, never split",
      total.length >= 2 && cat.length >= 2 * FIXTURE_BOUNCE_CATEGORIES.length && [...total, ...cat].every((a) => !flag(a, "--group-by").includes("BouncedReason") && flag(a, "--group-by").includes('"BounceType"')) &&
        FIXTURE_BOUNCE_CATEGORIES.every((c) => cat.some((a) => flag(a, "--where-filters").includes(`"operator":"CONTAINS","rightOperand":{"value":${JSON.stringify(c.pattern)}}`))) &&
        bounceCalls(base).filter((a) => !flag(a, "--group-by")).every((a) => FIXTURE_BOUNCE_CATEGORIES.every((c) => flag(a, "--where-filters").includes(`"operator":"DOES_NOT_CONTAINS","rightOperand":{"value":${JSON.stringify(c.pattern)}}`))) &&
        logOf(base).filter((r) => r.family === "health-bounce-sample").every((r) => r.status === "ok" && !r.truncated) && !rpRuns(base.argv).some((a) => flag(a, "--group-by")?.includes("BouncedReason")), [total.length, cat.length]);
    let refusedList = "";
    try { resolveParams({ today: TODAY, health: { pull: true, categories: { bounceReasons: [{ id: "a", label: "A", pattern: "User unknown", definition: "x" }, { id: "b", label: "B", pattern: "unknown", definition: "y" }] } } }); } catch (e) { refusedList = e.message; }
    const overlap = (await pull({ kb: true, raw: { health: { pull: true, categories: { bounceReasons: [{ id: "a", label: "A", pattern: "User unknown", definition: "x" }, { id: "b", label: "B", pattern: "virtual mailbox", definition: "y" }] } } } }));
    const OH = overlap.snapshot.facts.health;
    check("HLT-1 patterns must be disjoint: a list where one pattern is inside another is refused before any call; two patterns that both match one message (which text alone cannot show) count it twice, so the other row reads BELOW ZERO — flagged as a list defect by a caveat, never clamped — and the category rows sum to the bounced count all the same",
      /patterns must be disjoint/.test(refusedList) && OH.bounceReasons.some((r) => r.category === "other" && r.count < 0) && overlap.snapshot.caveats.some((c) => c.id === "failure-categories-overlap" && c.detail.rows > 0) &&
        overlap.snapshot.reconciliation.checks.find((c) => c.id === "bounce-reasons-sum-to-bounced").ok && !JSON.stringify(validateCategories([{ id: "a", label: "A", pattern: "User unknown", definition: "x" }, { id: "b", label: "B", pattern: "virtual mailbox", definition: "y" }])).includes("disjoint"),
      [refusedList, OH.bounceReasons.filter((r) => r.count < 0).slice(0, 2)]);
    for (const [bad, re] of /** @type {Array<[any, RegExp]>} */ ([[[{ id: "other", label: "x", pattern: "y", definition: "z" }], /reserved/], [[{ id: "a", label: "", pattern: "y", definition: "z" }], /label must be/], [[{ id: "a", label: "x", pattern: "y", definition: "z", extra: 1 }], /unknown key/], [[{ id: "a", label: "x", pattern: "y", definition: "z" }, { id: "a", label: "x", pattern: "q", definition: "z" }], /used twice/], ["no", /must be an array/]])) {
      check(`validateCategories refuses ${JSON.stringify(bad).slice(0, 60)}`, validateCategories(bad).some((p) => re.test(p)), validateCategories(bad));
    }
    check("HLT-1 reconciliation: category rows and other rows sum to the send tables' bounced per program × month (the other row is the remainder, so the sum is the total's), and a total row lost in transit fails the check", (() => {
      const c = S.reconciliation.checks.find((x) => x.id === "bounce-reasons-sum-to-bounced");
      const hit = base.input.units.findIndex((u) => u.family === "health-bounce-total" && u.cls === "all" && u.rows.length > 0);
      const input = { ...base.input, units: base.input.units.map((u, i) => (i === hit ? { ...u, rows: u.rows.slice(1) } : u)) };
      const lost = reduceEngagement(input).reconciliation.checks.find((x) => x.id === "bounce-reasons-sum-to-bounced");
      return c?.ok === true && c.compared > 5 && hit >= 0 && lost.mismatches + lost.drift === 1;
    })());
    // The expected class (ruled 2026-10-04): a tenant's own expected reasons are category data, flagged, and never hidden.
    const expected = (await pull({ kb: true, raw: { health: { ...HEALTH, expectedReasons: ["Duplicate participant", "Duplicate participant", "participant already exists in participant list"] } } }));
    const EM = expected.snapshot.meta;
    const shippedIds = FAILURE_CATEGORIES.participantFailures.map((c) => c.id);
    check("HLT-1 expected failures are data: --expected-reason becomes a participant category flagged expected (de-duplicated, echoed in meta.params; one the shipped list already names is dropped, not doubled); on this CLI the reason field takes no filter, so it is configured and not counted server-side — the snapshot says so (meta.health.categories, a caveat naming how many), every failure TOTAL row is category other and expected false, and the sampled split carries the expected category",
      isDeepStrictEqual(EM.params.health.expectedReasons, ["Duplicate participant"]) && EM.params.health.categories.participantFailures.length === shippedIds.length + 1 && EM.params.health.categories.participantFailures.at(-1).expected === true && EM.params.health.categories.participantFailures.at(-1).id === "expected-1" &&
        isDeepStrictEqual(EM.health.categories.participantFailures, { counted: false, reason: "not-filterable", ids: [], configured: [...shippedIds, "expected-1"] }) && expected.snapshot.caveats.some((c) => c.id === "participant-failures-no-breakdown" && c.detail.reason === "not-filterable" && c.detail.expectedReasons === 1) &&
        expected.snapshot.facts.health.participantFailures.every((r) => r.category === "other" && r.expected === false) && isDeepStrictEqual(expected.snapshot.facts.health.participantFailures, H.participantFailures) &&
        expected.snapshot.facts.health.entrySamples.some((r) => r.category === "expected-1" && r.expected === true) && expected.snapshot.facts.health.failureSamples.some((r) => r.message === "Duplicate participant" && r.category === "expected-1" && r.expected === true), [EM.health.categories, expected.snapshot.caveats.map((c) => c.id)]);

    // Masked BEFORE it reaches a snapshot, and before it reaches disk.
    const files = logOf(base).filter((r) => ["health-bounce-sample", "health-reasons-sample"].includes(r.family) && r.status === "ok").map((r) => readFileSync(join(base.runDir, r.file), "utf8"));
    check("HLT-1 masking: messages are masked when they are FETCHED — no payload file of a sample call holds an address or a long digit run — and nothing in the snapshot's health facts does",
      files.length >= 2 && files.every((t) => !t.includes("@") && !/\d{5,}/.test(t) && !/1P02ACMEX/.test(t)) && files.some((t) => t.includes("<email>")) &&
        !JSON.stringify(H).includes("@") && [...H.bounceReasons, ...H.participantFailures, ...H.failureSamples].every((r) => r.message === null || !/\d{5,}/.test(r.message)));
    const rawRows = base.input.units.filter((u) => u.family === "health-bounce-sample").flatMap((u) => u.rows);
    const dirty = { ...base.input, units: base.input.units.map((u) => (u.family === "health-bounce-sample" ? { ...u, rows: u.rows.map((r) => (r.message === BOUNCE_TEXT["mailbox-full"] ? { ...r, message: "452 4.2.2 Mailbox full for kim@c09.example.com (ref 7755001234)" } : r)) } : u)) };
    check("HLT-1 masking: the snapshot is masked whatever a payload file holds — a raw message seeded into a fetched sample row comes out masked",
      rawRows.some((r) => r.message === BOUNCE_TEXT["mailbox-full"]) && !JSON.stringify(reduceEngagement(dirty).facts.health).includes("@") && reduceEngagement(dirty).facts.health.failureSamples.some((r) => r.message === "452 4.2.2 Mailbox full for <email> (ref <number>)"));

    // The rules are data, and each one is tested.
    const MASKS = [
      ["email", "Mailbox ann.lee+promo@mail.c01.example.com unavailable", "Mailbox <email> unavailable"],
      ["email", "550 <raj@acme.com>: denied", "550 <email>: denied"],
      ["uuid", "trace 0f8fad5b-d9cb-469f-a165-70867728950e lost", "trace <id> lost"],
      ["ipv4", "host 198.51.100.24 refused the connection", "host <ip> refused the connection"],
      // F-492: a gateway id with dots, hyphens and underscores is an id; a help link's path is not (its query is).
      ["token", "participant 1P02ACMEX1000003ZQ skipped", "participant <id> skipped"],
      ["token", "see https://help.example.com/articles/12345678?t=abcDEF123456xyz", "see https://help.example.com/articles/12345678?<id>"],
      ["token", "queued as [AbC-123_xyz.eu1] by the gateway", "queued as [<id>] by the gateway"],
      ["token", "ticket a1B2c3D4e5F6g7H8+i9/j0k1= closed", "ticket <id> closed"],
      ["number", "ref 8842190731", "ref <number>"],
    ];
    check("HLT-1 mask rules: the rules are data (id, what, pattern, placeholder), and EVERY rule has a case here that it is the first to change (the rules apply in order): an address with and without angle brackets, a UUID, an IPv4 address, a record id and gateway ids with dots, hyphens, underscores, plus, slash and equals (F-492), a long digit run; the host rule is GONE (F-492, ruled 2026-10-08)",
      MASK_RULES.every((r) => typeof r.id === "string" && typeof r.what === "string" && r.re instanceof RegExp && r.re.global && /^<[a-z]+>$/.test(r.as)) && isDeepStrictEqual([...new Set(MASKS.map((m) => m[0]))], MASK_RULES.map((r) => r.id)) &&
        MASKS.every(([id, raw, want]) => maskMessage(raw) === want && MASK_RULES.find((r) => raw.replace(r.re, r.as) !== raw).id === id),
      MASKS.map(([id, raw]) => [id, maskMessage(raw), MASK_RULES.filter((r) => raw.replace(r.re, r.as) !== raw).map((r) => r.id)]));
    check("HLT-1 mask rules: what diagnoses the failure is kept — SMTP codes, enhanced status codes and short numbers — and masking twice changes nothing",
      maskMessage("550 5.1.1 Mailbox full (code 4.2.2) on port 2525") === "550 5.1.1 Mailbox full (code 4.2.2) on port 2525" && MASKS.every(([, raw]) => maskMessage(maskMessage(raw)) === maskMessage(raw)));
    // F-492 (reopened 2026-10-08): the widened mask took product text — Microsoft's dotted diagnostic codes and vendors' help links
    // were 11 of the 30 bounce wordings a tenant captured. The class test: a product wording is its own mask.
    const PRODUCT_WORDINGS = [
      "550 5.1.10 RESOLVER.ADR.RecipientNotFound; Recipient not found by SMTP address lookup",
      "550 5.7.129 RESOLVER.RST.RestrictedToRecipientsPermission; not authorized to send to recipient",
      "554 5.2.2 mailbox full; STOREDRV.Deliver.Exception:QuotaExceededException.MapiExceptionStorageShutoffQuotaExceeded",
      "550 5.7.1 TRANSPORT.RULES.RejectMessage; the message was rejected by organization policy",
      "550 5.4.1 Recipient address rejected: Access denied. For more information see https://aka.ms/EXOSmtpErrors [",
      "550 Envelope blocked - User Entry - https://community.mimecast.com/docs/DOC-1369#550 [",
      "550 5.1.1 The email account that you tried to reach does not exist. For more information, go to https://support.google.com/mail/?p=NoSuchUser",
      "The user or domain that you are sending to (or from) has a policy that prohibited the mail that you sent. For more information, go to https://support.google.com/a/answer/",
      "error dialing remote address: dial tcp",
      "unable to get mx info: failed to get IPs from PTR record: lookup",
    ];
    check("F-492 (reopened) class test: every product wording a category list may name is ITS OWN mask — Microsoft's dotted diagnostic codes, vendors' help links with their paths, SMTP phrases — while a recipient's value beside one still goes: the host rule is gone and the id and number rules stop at a URL's query",
      PRODUCT_WORDINGS.every((w) => maskMessage(w) === w) && maskMessage("550 5.1.10 RESOLVER.ADR.RecipientNotFound; Recipient ann.lee@mail.c01.example.com not found by SMTP address lookup") === "550 5.1.10 RESOLVER.ADR.RecipientNotFound; Recipient <email> not found by SMTP address lookup" &&
        maskMessage("see https://community.mimecast.com/docs/DOC-1369?ref=9f8e7d6c5b4a3f2e1d0c&id=8842190731") === "see https://community.mimecast.com/docs/DOC-1369?<id>&<id>" && maskMessage("queued as [AbC-123_xyz.eu1] via https://mta.example.com/q/AbC-123_xyz.eu1") === "queued as [<id>] via https://mta.example.com/q/AbC-123_xyz.eu1" &&
        MASK_PROTECTED.re.global && typeof MASK_PROTECTED.what === "string", PRODUCT_WORDINGS.map((w) => [w, maskMessage(w)]).filter(([w, m]) => w !== m));
    check("HLT-1 mask rules: white space is collapsed, an empty or non-text message is null (never an empty string), and a long message is cut at the limit",
      maskMessage("  mailbox \n\t full ") === "mailbox full" && maskMessage("   ") === null && maskMessage(null) === null && maskMessage(42) === null && Array.from(maskMessage("x ".repeat(400))).length === MASK_MAX_LENGTH + 3);
    check("HLT-1 mask rules, the known gap (ruled 2026-10-05): an address with no dot after its @ passes the email rule — Y2's leak search looks for it, and a category is what cuts it",
      maskMessage("550 <bob@localhost>: user unknown") === "550 <bob@localhost>: user unknown" && maskMessage("550 <bob@mail.example.com>: user unknown") === "550 <email>: user unknown");

    // Failed participants: a per-program total, the one read the object allows (measured S3b).
    const t = buildTenant({});
    const grouped = answer(["--json", "rp", "run", "--object", "ao_failed_participants", "--show-fields", '[{"name":"Gsid","aggregation":"COUNT"}]', "--group-by", '[{"name":"FailureReasons"}]', "--page-size", "400"], t);
    const filtered = answer(["--json", "rp", "run", "--object", "ao_failed_participants", "--show-fields", '[{"name":"Gsid","aggregation":"COUNT"}]', "--where-filters", '{"conditions":[{"leftOperand":{"fieldName":"FailureReasons"},"operator":"CONTAINS","rightOperand":{"value":"invalid"}}]}', "--page-size", "400"], t);
    const reasonCalls = rpRuns(base.argv).filter((a) => flag(a, "--object") === "ao_failed_participants");
    const fpTypes = new Map(t.schemas.ao_failed_participants.map((f) => [f.fieldName, f.dataType]));
    const fpFlags = schemaFlags({ data: { fields: t.schemas.ao_failed_participants } });
    const sampleCalls = reasonCalls.filter((a) => a.includes("--order-by"));
    const inDayWindow = (r) => r.ModifiedAt >= "2026-06-18" && r.ModifiedAt < "2026-09-16";
    const refusedPrograms = [...new Set(base.tenant.tables.ao_failed_participants.filter((r) => S.dimensions.programs.some((p) => p.id === r.AdvancedOutreachId) && inDayWindow(r)).map((r) => r.AdvancedOutreachId))].sort();
    const dayCounts = Object.fromEntries(refusedPrograms.map((id) => [id, base.tenant.tables.ao_failed_participants.filter((r) => r.AdvancedOutreachId === id && inDayWindow(r)).length]));
    check("HLT-1 the reason field takes NO filter (its schema says filterable false, groupable false; measured on the tenant with CONTAINS, DOES_NOT_CONTAINS and STARTS_WITH, all refused with one text): the stand-in refuses a filter on it with that text and a group-by with the outage text; validateQuery refuses a filter on a field the schema declares not filterable BEFORE it is spawned; and the pull's calls on the object are the per-program total (COUNT and SUM, grouped by program, no filter), the refusals per program × month (the window on ModifiedAt), the refusals per program still happening in the DAY window (the count the samples are picked from) and ONE sample per selected program with such refusals — plain rows of that program alone over that same day window, the most repeated first (F-484, redesigned 2026-10-08), never a tenant-wide page",
      filtered.status === 1 && /Unrecognized data type found in Filter/.test(filtered.stderr) && grouped.status === 1 && /network outage/.test(grouped.stderr) &&
        validateQuery({ object: "ao_failed_participants", show: [{ name: "Gsid", aggregation: "COUNT" }], group: [], where: [{ leftOperand: { fieldName: "FailureReasons" }, operator: "CONTAINS", rightOperand: { value: "x" } }] }, fpTypes, fpFlags).some((p) => /declared not filterable/.test(p)) &&
        validateQuery({ object: "ao_failed_participants", show: [{ name: "Gsid", aggregation: "COUNT" }], group: [{ name: "FailureReasons" }], where: [] }, fpTypes, fpFlags).some((p) => /declared not groupable/.test(p)) &&
        validateQuery({ object: "ao_failed_participants", show: [{ name: "Gsid", aggregation: "COUNT" }], group: [], where: [{ leftOperand: { fieldName: "FailureReasons" }, operator: "CONTAINS", rightOperand: { value: "x" } }] }, fpTypes, null).length === 0 &&
        reasonCalls.length === 3 + refusedPrograms.length && refusedPrograms.length >= 1 &&
        reasonCalls.some((a) => flag(a, "--group-by") === '[{"name":"AdvancedOutreachId"}]' && flag(a, "--show-fields") === '[{"name":"Gsid","aggregation":"COUNT"},{"name":"OccurrenceCount","aggregation":"SUM"}]' && parsed(a).where.map((c) => `${c.leftOperand.fieldName} ${c.operator}`).join() === "ModifiedAt GTE,ModifiedAt LT") &&
        reasonCalls.some((a) => flag(a, "--group-by") === '[{"name":"AdvancedOutreachId"}]' && flag(a, "--show-fields") === '[{"name":"Gsid","aggregation":"COUNT"},{"name":"OccurrenceCount","aggregation":"SUM"}]' && !a.includes("--where-filters")) &&
        reasonCalls.some((a) => flag(a, "--group-by") === '[{"name":"AdvancedOutreachId"},{"name":"ModifiedAt","summarize":"Month"}]' && parsed(a).where.map((c) => `${c.leftOperand.fieldName} ${c.operator}`).join() === "ModifiedAt GTE,ModifiedAt LT") &&
        isDeepStrictEqual(sampleCalls.map((a) => parsed(a).where.find((c) => c.operator === "IN").rightOperand.value).flat().sort(), refusedPrograms) &&
        sampleCalls.every((a) => flag(a, "--show-fields") === '[{"name":"AdvancedOutreachId"},{"name":"FailureReasons"},{"name":"ModifiedAt"},{"name":"OccurrenceCount"}]' && flag(a, "--order-by") === '[{"name":"OccurrenceCount","order":"DESC"}]' && flag(a, "--page-size") === String(SAMPLE_PAGE) && !a.includes("--group-by") &&
          parsed(a).where.map((c) => `${c.leftOperand.fieldName} ${c.operator}`).sort().join() === "AdvancedOutreachId IN,ModifiedAt GTE,ModifiedAt LT"), reasonCalls.map((a) => a.join(" ").slice(0, 200)));
    // The order-by itself: the stand-in refuses an entry that is not shown, and validateQuery refuses it first.
    const unordered = answer(["--json", "rp", "run", "--object", "ao_failed_participants", "--show-fields", '[{"name":"AdvancedOutreachId"}]', "--order-by", '[{"name":"ModifiedAt","order":"DESC"}]', "--page-size", "5"], t);
    check("rp run --order-by (measured 2026-10-07): the field must be shown or grouped by — the stand-in refuses one that is not, and validateQuery refuses the query before it is spawned; a shown DATETIME sorts newest first",
      unordered.status === 1 && validateQuery({ object: "ao_failed_participants", show: [{ name: "AdvancedOutreachId" }], group: [], where: [], orderBy: [{ name: "ModifiedAt", order: "DESC" }] }, fpTypes, fpFlags).some((p) => /ordered by but neither shown/.test(p)) &&
        (() => {
          const rows = JSON.parse(answer(["--json", "rp", "run", "--object", "ao_failed_participants", "--show-fields", '[{"name":"AdvancedOutreachId"},{"name":"ModifiedAt"}]', "--order-by", '[{"name":"ModifiedAt","order":"DESC"}]', "--page-size", "50"], t).stdout).map((r) => r.ao_failed_participants_ModifiedAt.k);
          return rows.length > 2 && rows.every((d, i) => i === 0 || d <= rows[i - 1]);
        })());
    const want = new Map();
    for (const r of base.tenant.tables.ao_failed_participants) {
      if (!S.dimensions.programs.some((p) => p.id === r.AdvancedOutreachId)) continue;
      const x = want.get(r.AdvancedOutreachId) ?? { participants: 0, occurrences: 0 };
      want.set(r.AdvancedOutreachId, { participants: x.participants + 1, occurrences: x.occurrences + r.OccurrenceCount });
    }
    const got = new Map(H.participantFailures.map((r) => [r.programId, { participants: r.participants, occurrences: r.occurrences }]));
    check("HLT-1 failed participants: ONE row per program, category other and no message, participants = its rows and occurrences = the SUM of theirs, a deleted program's left out; the marker says the breakdown could not be counted and why, the part's basis is all time, and the caveats say so (health-all-time naming both all-time parts, participant-failures-no-breakdown)",
      want.size >= 2 && sameMap(got, want) && H.participantFailures.every((r) => r.category === "other" && r.message === null && r.expected === false) && !H.participantFailures.some((r) => r.programId === "p-gone") &&
        isDeepStrictEqual(S.meta.health.categories.participantFailures, { counted: false, reason: "not-filterable", ids: [], configured: FAILURE_CATEGORIES.participantFailures.map((c) => c.id) }) && isDeepStrictEqual(S.meta.health.categories.bounceReasons, { counted: true, reason: null, ids: ["user-unknown", "blocked-by-policy"], configured: ["user-unknown", "blocked-by-policy"] }) &&
        S.meta.health.parts.participantFailures.basis === "all-time" && S.meta.health.parts.participantStates.basis === "all-time" && S.meta.health.parts.bounceReasons.basis === "window" && S.meta.health.parts.lastSends.basis === "lookback" && S.meta.health.parts.schedules.basis === "as-documented" &&
        isDeepStrictEqual(S.caveats.find((c) => c.id === "health-all-time")?.detail, { parts: ["participantFailures", "participantStates"], reason: "all-time" }) && S.caveats.some((c) => c.id === "participant-failures-no-breakdown"), { got: [...got], want: [...want] });
    check("readFailureReasons takes what the field holds: plain text, a JSON array, the {type=json, value=…} wrapper, an object naming its message, an already-parsed value; text that is not JSON after all is one reason; nothing is [null]; every text is masked",
      isDeepStrictEqual(readFailureReasons("No email for bo@c02.example.com"), ["No email for <email>"]) && isDeepStrictEqual(readFailureReasons('["A","B","A"]'), ["A", "B"]) &&
        isDeepStrictEqual(readFailureReasons('{type=json, value=["A",{"message":"B for 1234567"}], null=false}'), ["A", "B for <number>"]) && isDeepStrictEqual(readFailureReasons([{ reason: "C" }]), ["C"]) &&
        isDeepStrictEqual(readFailureReasons("[not json"), ["[not json"]) && isDeepStrictEqual(readFailureReasons(null), [null]) && isDeepStrictEqual(readFailureReasons("  "), [null]) && isDeepStrictEqual(readFailureReasons("[]"), [null]));
    const sampleTexts = new Set(H.failureSamples.filter((r) => r.part === "participantFailures").map((r) => r.message));
    const perKey = new Map();
    for (const r of H.failureSamples) perKey.set([r.programId, r.part].join("|"), (perKey.get([r.programId, r.part].join("|")) ?? 0) + 1);
    check("HLT-1 failure samples: at most five distinct masked texts per program and part (the most frequent in the page), for selected programs only, both parts present; the participant samples are the fixture's reasons as the oracle spells them masked, each with the shipped category it matches (or 'unclassified', kind unknown, never null; F-484 redesigned 2026-10-08), how many rows carried it and their occurrences; the bounce samples are the uncategorised texts only, labelled 'other' as the bounce table labels the same remainder (F-496); and the part has its own marker and basis",
      H.failureSamples.length > 3 && [...perKey.values()].every((n) => n <= SAMPLES_PER_PROGRAM) && new Set(H.failureSamples.map((r) => r.part)).size === 2 && H.failureSamples.every((r) => S.dimensions.programs.some((p) => p.id === r.programId)) &&
        [...sampleTexts].every((m) => Object.values(FAILURE_TEXT).flat().includes(m)) && sampleTexts.size >= 5 && H.failureSamples.filter((r) => r.part === "bounceReasons").every((r) => r.message === BOUNCE_TEXT["mailbox-full"] && r.category === "other" && r.kind === "unknown" && r.occurrences === r.count) &&
        H.failureSamples.every((r) => Number.isInteger(r.count) && r.count >= 1 && r.pulledAt === PULLED_AT && typeof r.expected === "boolean") &&
        H.failureSamples.some((r) => r.message === "Participant already exists in participant list" && r.category === "already-in-list" && r.expected === true) && H.failureSamples.some((r) => r.message === "Email address <email> is invalid" && r.category === "unclassified" && r.kind === "unknown" && r.expected === false && r.occurrences >= r.count) && !H.failureSamples.some((r) => r.category == null || r.kind == null) && H.failureSamples.some((r) => r.message === "Bounced recipient(to) email <email>' in Step 'Send Email'" && r.category === "bounced-at-send" && r.kind === "bad-address" && r.expected === false) &&
        isDeepStrictEqual(S.meta.health.parts.failureSamples, { pulled: true, reason: null, basis: "sample" }) && isDeepStrictEqual(S.meta.health.parts.entrySamples, { pulled: true, reason: null, basis: "sample" }), [...sampleTexts]);
    // The sampled split (entrySamples), against the oracle: per selected program, the refusals of the window by the category the oracle assigns their kind.
    const splitWant = new Map();
    for (const r of base.tenant.tables.ao_failed_participants) {
      if (!S.dimensions.programs.some((p) => p.id === r.AdvancedOutreachId) || r.ModifiedAt < "2026-06-18") continue;
      const cat = r._failureKind === "array" ? null : FAILURE_KIND_CATEGORY[r._failureKind];
      // The array row holds two texts, each a sample row of its own (neither in a category).
      for (const k of [[r.AdvancedOutreachId, cat ?? "unclassified"].join("|"), ...(r._failureKind === "array" ? [[r.AdvancedOutreachId, "unclassified"].join("|")] : [])]) splitWant.set(k, (splitWant.get(k) ?? 0) + 1);
    }
    check("HLT-1 entrySamples (F-484, F-491): per program, the sample's rows by shipped category — each with its kind, expected meaning a business rule, everything no category knows 'unclassified' (kind unknown) — equal a straight count of the fixture's refusals in the day window by the category the oracle gives their kind; sampleRows is the page each split came from; a page may show it as a SAMPLE and the caveat says so",
      sameMap(new Map(H.entrySamples.map((r) => [[r.programId, r.category].join("|"), r.participants])), splitWant) && H.entrySamples.every((r) => r.sampleRows >= r.participants && r.pulledAt === PULLED_AT && typeof r.kind === "string" && r.expected === (r.kind === "business-rule") && (r.category !== "unclassified" || r.kind === "unknown") && Number.isInteger(r.occurrences) && r.occurrences >= r.participants) &&
        S.caveats.some((c) => c.id === "failure-samples-sampled") && isDeepStrictEqual(S.meta.health.samples.participantFailures, { cap: SAMPLE_PROGRAM_CAP, sampled: refusedPrograms.length, carried: 0, notSampled: [], programs: refusedPrograms, window: { start: "2026-06-18", endExclusive: "2026-09-16" }, counts: dayCounts }), [diffMap(new Map(H.entrySamples.map((r) => [[r.programId, r.category].join("|"), r.participants])), splitWant), S.meta.health.samples]);
    // F-484's class, reopened: a sample is per program, so a program OUTSIDE the selection that refused more participants than a page cannot fill it.
    const outsider = (await pull({ kb: true, variant: { outsiderFailures: SAMPLE_PAGE * 3 } }));
    const OH2 = outsider.snapshot.facts.health;
    check("F-484 (reopened) class test: with a draft program (never selected) holding three pages of refusals this month, every selected program with refusals in the window still has its own sample, the draft has none, no sample call is tenant-wide (each names ONE program), and nothing is left unsampled or unnamed",
      refusedPrograms.every((id) => OH2.failureSamples.some((r) => r.programId === id && r.part === "participantFailures") && OH2.entrySamples.some((r) => r.programId === id)) && !OH2.failureSamples.some((r) => r.programId === "p-draft") &&
        rpRuns(outsider.argv).filter((a) => flag(a, "--object") === "ao_failed_participants" && a.includes("--order-by")).every((a) => parsed(a).where.some((c) => c.operator === "IN" && c.rightOperand.value.length === 1)) &&
        outsider.snapshot.meta.health.samples.participantFailures.notSampled.length === 0 && isDeepStrictEqual(OH2.failureSamples, H.failureSamples), outsider.snapshot.meta.health.samples);
    // The cap, and the carry: a program whose window counts did not move keeps the previous snapshot's sample at no call.
    const capped = (await pull({ kb: true, raw: { health: { ...HEALTH, samplePrograms: 1 } } }));
    const CM = capped.snapshot.meta.health.samples.participantFailures;
    const again = (await pull({ kb: true, previous: S }));
    const capClauses = {
      capped: CM.sampled === 1 && CM.notSampled.length === refusedPrograms.length - 1 && CM.notSampled.every((x) => x.reason === "cap"),
      caveat: capped.snapshot.caveats.some((c) => c.id === "failure-samples-capped" && c.detail.part === "participantFailures" && c.detail.notSampled === CM.notSampled.length && c.detail.cap === 1 && c.detail.secondsEach > 0),
      plan: capped.summary.estimate.health.samples.cap === 1 && capped.summary.estimate.health.samples.participantFailures.planned === 1 && capped.summary.estimate.health.samples.participantFailures.beyondCap === refusedPrograms.length - 1 && capped.summary.estimate.health.samples.participantFailures.secondsBeyondCap > 0,
      basePlan: isDeepStrictEqual(base.summary.estimate.health.samples.participantFailures, { withFailures: refusedPrograms.length, planned: refusedPrograms.length, carried: 0, beyondCap: 0, secondsEach: CALL_SECONDS["health-reasons-sample"], secondsBeyondCap: 0, family: "health-reasons-sample" }),
      carried: again.snapshot.meta.health.samples.participantFailures.sampled === 0 && again.snapshot.meta.health.samples.participantFailures.carried === refusedPrograms.length && again.snapshot.meta.health.samples.bounceReasons.sampled === 0,
      sameRows: isDeepStrictEqual(again.snapshot.facts.health.failureSamples, H.failureSamples) && isDeepStrictEqual(again.snapshot.facts.health.entrySamples, H.entrySamples),
      noCall: !rpRuns(again.argv).some((a) => a.includes("--order-by")),
    };
    check("F-484 the cap and the carry: with --sample-programs 1 the program with the most refusals is sampled, the other is named (reason cap) with a caveat that prices reading it, and the plan priced the samples against the cap; a second (selective) pull over the first's snapshot samples NOTHING (every program's counts are unchanged) and keeps the first pull's samples and split, saying how many it carried",
      Object.values(capClauses).every(Boolean), [capClauses, CM, again.snapshot.meta.health.samples, again.snapshot.meta.refresh.mode]);
    check("sampleTargets is pure data: most failures first, ties by id, a program whose count equals the previous snapshot's and which that snapshot sampled is carried, the cap cuts the rest and names them",
      isDeepStrictEqual(sampleTargets({ counts: new Map([["a", 5], ["b", 9], ["c", 0], ["d", 5]]), previousCounts: new Map([["a", 5], ["b", 8]]), previousSampled: new Set(["a"]), cap: 1 }), { sample: ["b"], carried: ["a"], notSampled: [{ programId: "d", reason: "cap" }] }) &&
        isDeepStrictEqual(sampleTargets({ counts: new Map([["a", 5]]), previousCounts: null, previousSampled: new Set(), cap: 0 }), { sample: [], carried: [], notSampled: [{ programId: "a", reason: "cap" }] }));
    // F-484, REDESIGNED (2026-10-08, second reopen): one window for the count and the page, the most repeated refusals first.
    const windowCall = reasonCalls.find((a) => flag(a, "--group-by") === '[{"name":"AdvancedOutreachId"}]' && a.includes("--where-filters"));
    const bounds = (a) => parsed(a).where.filter((c) => c.leftOperand.fieldName === "ModifiedAt").map((c) => `${c.operator} ${c.rightOperand.value}`).sort().join();
    const renewRow = Object.values(programHealth(S).lists).flat().find((r) => r.programId === "p-renew");
    check("F-484 (redesigned) class test: the picks are ranked by a count-first read over the DAY window and every sample page reads that SAME window (identical ModifiedAt bounds on the count call and on each sample call); a program whose refusals the per-month table shows but none still happening (p-renew: April and May) is neither picked, nor counted as sampled, nor named, and its entry signal reads none-recent; the snapshot stores the window and the counts the picks were made from",
      windowCall != null && sampleCalls.length >= 1 && sampleCalls.every((a) => bounds(a) === bounds(windowCall)) && bounds(windowCall) === "GTE 2026-06-18,LT 2026-09-16" &&
        H.entryFailures.some((r) => r.programId === "p-renew") && !H.failureSamples.some((r) => r.programId === "p-renew" && r.part === "participantFailures") && !S.meta.health.samples.participantFailures.programs.includes("p-renew") && !S.meta.health.samples.participantFailures.notSampled.some((x) => x.programId === "p-renew") &&
        (renewRow == null || renewRow.signals.entry.state === "none-recent") && isDeepStrictEqual(S.meta.health.samples.participantFailures.window, S.meta.health.dayWindow) && isDeepStrictEqual(Object.keys(S.meta.health.samples.participantFailures.counts), refusedPrograms) && !("p-renew" in S.meta.health.samples.participantFailures.counts),
      [bounds(windowCall ?? []), sampleCalls.map(bounds), S.meta.health.samples.participantFailures, renewRow?.signals.entry]);
    const chronic = (await pull({ kb: true, variant: { chronicFailures: true } }));
    const CH = chronic.snapshot.facts.health;
    const chronicSplit = Object.fromEntries(CH.entrySamples.filter((r) => r.programId === "p-onboard").map((r) => [r.category, r.participants]));
    const chronicRow = Object.values(programHealth(chronic.snapshot).lists).flat().find((r) => r.programId === "p-onboard");
    check("F-484 (redesigned): the page reads the most REPEATED refusals — with 150 newest once-refused opt-outs and 20 older null-address refusals repeated forty times each on one program, the page holds every null-address row (a newest-first page would hold none), the split names the bad address, the kept text counts it, and the program's entry signal reads unexpected; every sample call orders by OccurrenceCount DESC and shows the field",
      chronicSplit["invalid-field-value"] === 20 && chronicSplit["opt-out-at-send"] >= 70 && CH.failureSamples.filter((r) => r.programId === "p-onboard" && r.category === "invalid-field-value" && r.kind === "bad-address" && r.expected === false).reduce((n, r) => n + r.count, 0) === 20 &&
        chronicRow.signals.entry.state === "unexpected" && chronicRow.signals.entry.sample.byKind["bad-address"] >= 20 && chronicRow.signals.entry.sample.byKind["business-rule"] >= 76 &&
        rpRuns(chronic.argv).filter((a) => flag(a, "--object") === "ao_failed_participants" && a.includes("--order-by")).every((a) => flag(a, "--order-by") === '[{"name":"OccurrenceCount","order":"DESC"}]' && flag(a, "--show-fields").includes('"OccurrenceCount"')), [chronicSplit, chronicRow?.signals.entry]);
    const later = (await pull({ kb: true, previous: S, raw: { today: "2026-09-16", pulledAt: "2026-09-16T09:00:00-07:00" } }));
    check("F-484 (redesigned): the carry compares counts over the SAME window — a selective pull a day later, whose day window has moved, carries no refusal sample (the stored counts are another window's) and reads them again where refusals still happen, while the bounce text, compared over the window's months from stored rows, is carried as before",
      later.snapshot.meta.refresh.mode === "selective" && later.snapshot.meta.health.samples.participantFailures.carried === 0 && later.snapshot.meta.health.samples.participantFailures.sampled === refusedPrograms.length && isDeepStrictEqual(later.snapshot.meta.health.samples.participantFailures.window, later.snapshot.meta.health.dayWindow) &&
        later.snapshot.meta.health.dayWindow.start === "2026-06-19" && later.snapshot.meta.health.samples.bounceReasons.carried === S.meta.health.samples.bounceReasons.sampled && later.snapshot.meta.health.samples.bounceReasons.sampled === 0, [later.snapshot.meta.refresh.mode, later.snapshot.meta.health.samples]);

    const states = new Map();
    for (const p of base.tenant.tables.ao_participants) {
      if (!S.dimensions.programs.some((x) => x.id === p.AdvancedOutreachId)) continue;
      const k = [p.AdvancedOutreachId, p.ParticipantState].join("|");
      states.set(k, (states.get(k) ?? 0) + 1);
    }
    check("HLT-1 participant states: per program × state, a straight count of the program's participants, SYSTEM_ERROR among them",
      sameMap(new Map(H.participantStates.map((r) => [[r.programId, r.state].join("|"), r.participants])), states) && H.participantStates.some((r) => r.state === "SYSTEM_ERROR"));
  }
  {
    // Last sends, from day buckets; the silent rules, cadence-aware (ruled 2026-10-04).
    const dayCalls = rpRuns(base.argv).filter((a) => flag(a, "--object") === "email_log_v2" && a.includes("--group-by") && flag(a, "--group-by").includes('"summarize":"Day"'));
    const lastDay = (tenant, id, upTo) => tenant.tables.email_log_v2.filter((r) => r.SourceId === id && r.Source === "Advanced Outreach" && r.AddressType === "To" && r.ExecutedDate.slice(0, 10) <= upTo).map((r) => r.ExecutedDate.slice(0, 10)).sort().pop() ?? null;
    const hm = healthAvailability(S);
    check("HLT-1 last sends come from day buckets (SPIKE (k): there is no last-send aggregate): a program × day call over the lookback, two-sided, and no MAX anywhere",
      dayCalls.length >= 1 && dayCalls.every((a) => parsed(a).where.filter((c) => c.leftOperand.fieldName === "ExecutedDate").map((c) => c.operator).sort().join() === "GTE,LT") && !every.some((a) => /"aggregation":"MAX/.test(a.join(" "))) &&
        isDeepStrictEqual({ asOf: hm.asOf, ...hm.dayWindow }, { asOf: "2026-09-15", start: "2026-06-18", endExclusive: "2026-09-16" }) && isDeepStrictEqual(healthDayWindow(base.params), { asOf: "2026-09-15", start: "2026-06-18", end: "2026-09-16" }));
    check("HLT-1 last sends: each program's last send day equals the latest day in the fixture's rows up to the day silence is measured from",
      H.lastSends.length === S.dimensions.programs.length && H.lastSends.every((r) => r.selected && (lastDay(base.tenant, r.programId, "2026-09-15") ?? "") >= "2026-06-18" ? r.lastSendDay === lastDay(base.tenant, r.programId, "2026-09-15") : r.lastSendDay === null),
      H.lastSends.map((r) => [r.programId, r.lastSendDay, lastDay(base.tenant, r.programId, "2026-09-15")]));
    // The schedule rides the program dimension on every pull with a KB (ruled 2026-10-05).
    const sched = (snap, id) => snap.dimensions.programs.find((p) => p.id === id)?.schedule;
    check("HLT-1 the program dimension carries each program's schedule from the KB (classification as the audit classifies it, cron, zone, as of the doc's date): the weekly chain, the monthly survey, a documented program with none, null for one the KB has no doc for, and null on every program of a pull made without a KB — whether or not health is pulled",
      isDeepStrictEqual(sched(S, "p-onboard"), { classification: "recurring", cronExpression: "0 0 8 ? * MON *", timeZoneName: "America/Los_Angeles", startTime: 1767225600000, endTime: 1830297600000, asOf: "2026-09-01T00:00:00.000Z", oneRunWindow: false }) && sched(S, "p-nps").classification === "recurring" &&
        isDeepStrictEqual(sched(S, "p-renew"), { classification: NO_SCHEDULE, cronExpression: null, timeZoneName: null, startTime: null, endTime: null, asOf: "2026-08-20T00:00:00.000Z", oneRunWindow: false }) && sched(S, "p-unlisted") === null &&
        (await pull({})).snapshot.dimensions.programs.every((p) => p.schedule === null) && isDeepStrictEqual((await pull({ kb: true, raw: { health: {} } })).snapshot.dimensions.programs.map((p) => p.schedule), S.dimensions.programs.map((p) => p.schedule)), S.dimensions.programs.map((p) => [p.id, p.schedule]));
    check("pickSchedule: with several schedules the most frequent recurring one decides; recurring when any is, one-time when any is and none recurs; a documented program with none says so",
      pickSchedule({ asOf: "d", schedules: [{ classification: "recurring", cronExpression: "0 0 9 1 * ? *", timeZoneName: "UTC" }, { classification: "recurring", cronExpression: "0 0 8 ? * MON *", timeZoneName: "UTC" }] }, TODAY).cronExpression === "0 0 8 ? * MON *" &&
        pickSchedule({ asOf: "d", schedules: [{ classification: "unknown", cronExpression: null }, { classification: "one-time", cronExpression: null }] }, TODAY).classification === "one-time" && pickSchedule({ asOf: "d", schedules: [] }, TODAY).classification === NO_SCHEDULE && pickSchedule(null, TODAY) === null);
    check("pickSchedule (F-491, 2026-10-08): a LIVE recurring schedule decides before an ENDED one whatever its position or period (the tenant documents an ended daily job schedule beside the live participant sync); when every recurring schedule has ended, the latest end decides",
      pickSchedule({ asOf: "d", schedules: [{ classification: "recurring", cronExpression: "0 0 8 * * ? *", endTime: Date.parse("2024-03-13") }, { classification: "recurring", cronExpression: "0 0 9 ? * MON *", endTime: Date.parse("2030-03-11") }] }, TODAY).cronExpression === "0 0 9 ? * MON *" &&
        pickSchedule({ asOf: "d", schedules: [{ classification: "recurring", cronExpression: "0 0 8 * * ? *", endTime: Date.parse("2024-03-13") }, { classification: "recurring", cronExpression: "0 0 6 * * ? *", endTime: Date.parse("2025-05-06") }] }, TODAY).endTime === Date.parse("2025-05-06") &&
        pickSchedule({ asOf: "d", schedules: [{ classification: "recurring", cronExpression: "0 0 8 * * ? *", endTime: null }, { classification: "recurring", cronExpression: "0 0 9 ? * MON *", endTime: Date.parse("2030-03-11") }] }, TODAY).cronExpression === "0 0 8 * * ? *");
    // The health signals (F-491; ruled 2026-10-07): each read from its own data, one list per program.
    const health = programHealth(S);
    const onboard = Object.values(health.lists).flat().find((r) => r.programId === "p-onboard");
    const npsRow = Object.values(health.lists).flat().find((r) => r.programId === "p-nps");
    check("HLT-1 signals over the baseline: the weekly chain's source synced on its last due Monday (on-schedule), it admitted participants over its last five due days, its step failures this period are the expected kinds only, and it sends every month — Working as expected; the monthly-ingest survey program synced on the 1st and sends QUARTERLY by its own history, so it reads ok too (an ingest cron says nothing about sends); the rows are the alarms only, every Active program is in exactly one list, and the lists are the health lists",
      health.unavailable === null && health.days === 30 && health.quietDueDays === QUIET_DUE_DAYS_DEFAULT && health.rows.length === 0 &&
        onboard.list === "ok" && isDeepStrictEqual([onboard.signals.schedule.state, onboard.signals.ingest.state, onboard.signals.ingest.lastSync, onboard.signals.ingest.lastDue], ["recurring", "on-schedule", "2026-09-14", "2026-09-14"]) &&
        onboard.signals.admissions.state === "admitting" && onboard.signals.admissions.dueDays === 5 && onboard.signals.admissions.since === "2026-08-17" && onboard.signals.admissions.admitted > 0 && onboard.signals.steps.state === "none" && onboard.signals.sends.state === "ok" && onboard.signals.finished === false &&
        npsRow.list === "ok" && npsRow.signals.ingest.state === "on-schedule" && npsRow.signals.admissions.state === "too-few-due-days" && npsRow.signals.sends.state === "ok" && npsRow.signals.sends.rule === "history" && npsRow.signals.sends.longestGapMonths === 3 &&
        Object.values(health.lists).flat().length === H.lastSends.filter((r) => r.statuses.includes("PROCESSING")).length && H.lastSends.some((r) => r.programId === "p-promo" && r.lastSendDay === null && !r.statuses.includes("PROCESSING")) &&
        isDeepStrictEqual(Object.keys(health.lists), Object.keys(HEALTH_LISTS)), Object.fromEntries(Object.entries(health.lists).map(([k, v]) => [k, v.map((r) => r.programId)])));
    check("HLT-1 the schedule rows come from the KB alone (no live describe is made for them, F-491 retired it): every row source kb as of its doc, with the schedule's start and end; the run-state fields are stored as documented and never read as a run result; honesty counts the documented programs; the caveat names the oldest doc and the heartbeat",
      H.schedules.every((r) => r.source === "kb") && H.schedules.find((r) => r.programId === "p-onboard").asOf === "2026-09-01T00:00:00.000Z" && H.schedules.find((r) => r.programId === "p-onboard").lastRunSuccess === false &&
        !base.argv.some((a) => a.includes("describe") && (a.includes("p-nps") || a.includes("p-onboard"))) && isDeepStrictEqual(S.honesty.health.schedules, { programsWithDoc: 4, programsWithout: 2 }) &&
        isDeepStrictEqual(S.caveats.find((c) => c.id === "schedules-from-kb")?.detail, { oldest: "2026-08-20T00:00:00.000Z" }) && /last sync time at this pull/.test(caveatText("schedules-from-kb", { oldest: "x" })) &&
        H.schedules.filter((r) => r.classification === "recurring").every((r) => typeof r.startTime === "number" && typeof r.endTime === "number") && S.dimensions.programs.find((p) => p.id === "p-onboard").schedule.endTime > Date.parse("2027-01-01"), S.honesty.health.schedules);
    check("HLT-1 the sources table: each selected program's ACTIVE participant sources with their last sync (the superseded version is left out by the standing filter), null for one that never synced; admissions per program × day inside the day window equal a straight count of the fixture's participants by CreatedAt; refusals per program × month over the window equal a straight count by ModifiedAt",
      (() => {
        const want = base.tenant.tables.ao_participant_source_configuration.filter((r) => r.ActiveVersion && !r.Deleted && S.dimensions.programs.some((p) => p.id === r.AdvancedOutreachId)).map((r) => [r.AdvancedOutreachId, r.ParticipantSourceType, r.LastSyncedOn].join("|")).sort();
        const got = H.sources.map((r) => [r.programId, r.sourceType, r.lastSyncedOn].join("|")).sort();
        const adm = new Map();
        for (const p of base.tenant.tables.ao_participants) { const d = p.CreatedAt.slice(0, 10); if (S.dimensions.programs.some((x) => x.id === p.AdvancedOutreachId) && d >= "2026-06-18" && d < "2026-09-16") adm.set([p.AdvancedOutreachId, d].join("|"), (adm.get([p.AdvancedOutreachId, d].join("|")) ?? 0) + 1); }
        const ref = new Map();
        for (const r of base.tenant.tables.ao_failed_participants) if (S.dimensions.programs.some((x) => x.id === r.AdvancedOutreachId) && r.ModifiedAt >= "2025-09") ref.set([r.AdvancedOutreachId, r.ModifiedAt.slice(0, 7)].join("|"), (ref.get([r.AdvancedOutreachId, r.ModifiedAt.slice(0, 7)].join("|")) ?? 0) + 1);
        return isDeepStrictEqual(got, want) && !H.sources.some((r) => r.lastSyncedOn === "2025-12-01 08:00:00") && H.sources.some((r) => r.lastSyncedOn === null && r.programId === "p-pilot") &&
          sameMap(new Map(H.admissions.map((r) => [[r.programId, r.day].join("|"), r.participants])), adm) && sameMap(new Map(H.entryFailures.map((r) => [[r.programId, r.month].join("|"), r.participants])), ref) && H.entryFailures.every((r) => r.occurrences >= r.participants) &&
          isDeepStrictEqual([S.meta.health.parts.sources.basis, S.meta.health.parts.admissions.basis, S.meta.health.parts.entryFailures.basis, S.meta.health.parts.stepFailures.basis], ["at-pull", "lookback", "window", "window"]);
      })(), { sources: H.sources.slice(0, 3), admissions: H.admissions.length, entry: H.entryFailures });
    check("HLT-1 step failures are counted server-side by category (one CONTAINS per text category, the platform error by its STATE, a total with any reason): per program × month they equal a straight count of the fixture's participants by the kind the generator chose, with other = the remainder; the baseline's platform errors sit at the 2025 incident, outside the window; each row carries its KIND (a bounce drop is a bad address, a record delete a business rule; F-491, 2026-10-08), and expected means a business rule",
      (() => {
        const kinds = { "bounce-drop": "bounce-drop", "cta-failed": "step-action-failed", "record-delete": "record-delete", "platform-error": "platform-error", "unknown-step": "unclassified" };
        const want = new Map();
        for (const p of base.tenant.tables.ao_participants) {
          if (!S.dimensions.programs.some((x) => x.id === p.AdvancedOutreachId) || p.FailureReasons == null || p.ModifiedAt.slice(0, 7) < "2025-09") continue;
          const k = [p.AdvancedOutreachId, p.ModifiedAt.slice(0, 7), kinds[p._stepKind] ?? "unclassified"].join("|");
          want.set(k, (want.get(k) ?? 0) + 1);
        }
        const stepCalls = rpRuns(base.argv).filter((a) => flag(a, "--object") === "ao_participants" && flag(a, "--group-by")?.includes('"summarize":"Month"'));
        return sameMap(new Map(H.stepFailures.map((r) => [[r.programId, r.month, r.category].join("|"), r.participants])), want) && H.stepFailures.some((r) => r.category === "bounce-drop" && r.kind === "bad-address" && r.expected === false) && H.stepFailures.some((r) => r.category === "record-delete" && r.kind === "business-rule" && r.expected === true) && H.stepFailures.every((r) => r.expected === (r.kind === "business-rule")) &&
          !H.stepFailures.some((r) => r.category === "platform-error") && !H.stepFailures.some((r) => r.category === "other") && stepCalls.length === 1 + STEP_FAILURE_CATEGORIES.length &&
          STEP_FAILURE_CATEGORIES.filter((c) => c.pattern).every((c) => stepCalls.some((a) => flag(a, "--where-filters").includes(`"operator":"CONTAINS","rightOperand":{"value":${JSON.stringify(c.pattern)}}`))) && stepCalls.some((a) => flag(a, "--where-filters").includes('"ParticipantState"},"operator":"EQ","rightOperand":{"value":"SYSTEM_ERROR"}'));
      })(), H.stepFailures);
    check("HLT-1 the reader's thresholds: a flat threshold longer than the days held by day is refused, never answered from months; the quiet due days come from the pull's own setting and a bad value is refused",
      programHealth(S, { days: 1 }).lists.ok.length >= 1 && (() => { try { programHealth(S, { days: 200 }); return false; } catch (e) { return /from 1 to 90/.test(e.message); } })() &&
        (() => { try { programHealth(S, { quietDueDays: 0 }); return false; } catch (e) { return /quiet due days/.test(e.message); } })() && (await pull({ kb: true, raw: { health: { ...HEALTH, quietDueDays: 3 } } })).snapshot.meta.params.health.quietDueDays === 3);
    // The signals tenant: one program per list.
    const sig = (await pull({ kb: KB_SIGNALS, variant: { silent: true, cadence: true, signals: true } }));
    const sh = programHealth(sig.snapshot);
    const list = (id) => Object.entries(sh.lists).find(([, rows]) => rows.some((r) => r.programId === id))?.[0];
    const row = (id) => Object.values(sh.lists).flat().find((r) => r.programId === id);
    check("HLT-1 the lists, over the signals tenant (Bradley's four conditions, 2026-10-07): a schedule past its end reads Schedule ended; the list's disabled sync reads Participant sync disabled; a daily ingest last synced in August reads Participant sync overdue (since its last due day); a daily ingest that runs but admitted nobody over its last five due days reads Admitting nobody when its refusals are the expected kinds, and Only refused participants arriving when they carry the unexpected null address; a program whose participants fell off at a CTA step and a platform error this month reads Step errors this period with both categories named",
      list("p-ended") === "schedule-ended" && row("p-ended").signals.schedule.endDay === "2026-08-01" && row("p-ended").signals.ingest.state === "stopped" &&
        list("p-disabled") === "sync-disabled" && list("p-overdue") === "ingest-overdue" && isDeepStrictEqual([row("p-overdue").signals.ingest.lastSync, row("p-overdue").signals.ingest.lastDue, row("p-overdue").signals.ingest.daysOverdue], ["2026-08-20", "2026-09-14", 1]) &&
        list("p-nobody") === "admitting-nobody" && row("p-nobody").signals.admissions.state === "none" && row("p-nobody").signals.admissions.since === "2026-09-10" && row("p-nobody").signals.entry.state === "expected-only" && row("p-nobody").signals.entry.sample.unexpected === 0 &&
        list("p-refused") === "failing-entries" && row("p-refused").signals.entry.state === "unexpected" && row("p-refused").signals.entry.sample.unexpected === 8 && row("p-refused").signals.entry.sample.expected === 4 && row("p-refused").signals.entry.participants === 12 &&
        list("p-steperr") === "step-errors" && isDeepStrictEqual(Object.keys(row("p-steperr").signals.steps.byCategory).sort(), ["platform-error", "step-action-failed", "unclassified"]) && row("p-steperr").signals.steps.unclassified === 1 && row("p-steperr").signals.steps.byKind.unknown === 1 && row("p-steperr").signals.admissions.state === "admitting" && row("p-steperr").signals.ingest.state === "on-schedule",
      Object.fromEntries(Object.entries(sh.lists).map(([k, v]) => [k, v.map((r) => r.programId)])));
    check("HLT-1 the lists, continued: the one-time announcement whose participants have all completed is a Finished campaign, never late, and so is the hand-fed chain that sent once in February with nobody left in flight; the lapsed digest that sent most months, with participants still active, reads No recent sends under its own history; the hand-fed program that sends every third month is fine; the quarterly program (period longer than the 90-day window) reads Cannot judge, and so does the quiet chain the KB has no doc for (no-doc: its schedule is unknown, so it is neither Finished nor late; F-491 redesigned 2026-10-08); the Active program with no send in the window is listed apart; the alarm rows are exactly the alarms",
      list("p-once") === "finished" && row("p-once").signals.finished === true && row("p-once").signals.sends.state === "late" && row("p-once").signals.schedule.state === "one-time" && row("p-once").signals.ingest.state === "one-time" &&
        list("p-lapsed") === "no-recent-sends" && row("p-lapsed").signals.sends.rule === "history" && row("p-lapsed").signals.finished === false &&
        list("p-sporadic") === "ok" && row("p-sporadic").signals.sends.longestGapMonths === 3 && list("p-quarter") === "cannot-judge" && row("p-quarter").signals.ingest.periodDays > 90 && list("p-quiet") === "cannot-judge" && row("p-quiet").signals.schedule.state === "undocumented" && row("p-quiet").signals.why === "no-doc" && row("p-quiet").signals.finished === false && list("p-never") === "no-sends-in-window" && row("p-never").selected === false &&
        isDeepStrictEqual(new Set(sh.rows.map((r) => r.list)), new Set(["schedule-ended", "sync-disabled", "ingest-overdue", "admitting-nobody", "failing-entries", "step-errors", "no-recent-sends"])) && sh.rows.every((r) => !["ok", "finished", "cannot-judge", "no-sends-in-window"].includes(r.list)),
      Object.fromEntries(Object.entries(sh.lists).map(([k, v]) => [k, v.map((r) => [r.programId, r.signals.sends.state])])));
    const SEND_DROPS = ["reject-drop", "bounce-list-at-send", "opt-out-at-send"];
    const sf = sig.snapshot.facts.health.stepFailures.filter((r) => r.programId === "p-sendfail");
    check("F-491 (reopened 2026-10-08), one program per false read measured on the tenant: an ended job schedule documented beside the live participant sync reads by the live one (Working as expected, never Schedule ended); a documented schedule that ended before its source last synced is documentation behind the tenant (Cannot judge yet, doc-stale), never Schedule ended; a monthly program two months old with one completed cohort is too new to judge (Cannot judge yet, too-new), never No recent sends; the Send Email step's own drops are bad addresses and a business rule (Working as expected, never Step errors), each row with its kind and none in other; and a hand-fed program with a short history that is NOT new reads No recent sends",
      list("p-twosched") === "ok" && row("p-twosched").signals.schedule.state === "recurring" && row("p-twosched").signals.schedule.endDay === "2030-03-11" && row("p-twosched").signals.ingest.state === "on-schedule" && sig.snapshot.dimensions.programs.find((p) => p.id === "p-twosched").schedule.cronExpression === "0 0 6 * * ? *" &&
        list("p-staledoc") === "cannot-judge" && row("p-staledoc").signals.schedule.state === "doc-stale" && row("p-staledoc").signals.schedule.endDay === "2026-08-01" && row("p-staledoc").signals.ingest.state === "cannot-judge" && row("p-staledoc").signals.why === "doc-stale" &&
        list("p-newcohort") === "cannot-judge" && row("p-newcohort").signals.why === "too-new" && row("p-newcohort").signals.sends.state === "no-history" && row("p-newcohort").signals.sends.firstSendMonth === "2026-08" && row("p-newcohort").signals.admissions.state === "too-few-due-days" && row("p-newcohort").signals.finished === false &&
        list("p-sendfail") === "ok" && row("p-sendfail").signals.steps.state === "none" && (row("p-sendfail").signals.steps.byKind["bad-address"] ?? 0) > 0 && (row("p-sendfail").signals.steps.byKind["business-rule"] ?? 0) > 0 && !("program-error" in row("p-sendfail").signals.steps.byKind) &&
        SEND_DROPS.every((c) => sf.some((r) => r.category === c)) && !sf.some((r) => r.category === "other") && sf.every((r) => r.expected === (r.kind === "business-rule")) &&
        list("p-oldshort") === "no-recent-sends" && row("p-oldshort").signals.sends.rule === "flat" && row("p-oldshort").signals.finished === false && sh.rows.some((r) => r.programId === "p-oldshort"),
      Object.fromEntries(["p-twosched", "p-staledoc", "p-newcohort", "p-sendfail", "p-oldshort"].map((id) => [id, [list(id), row(id)?.signals.why, row(id)?.signals.schedule.state, row(id)?.signals.sends.state, row(id)?.signals.steps.byKind]])));
    // F-502 (Bradley's ruling at V2, 2026-10-10): a recurring cron whose window admits exactly one run is one-time by its
    // data; ended with nobody in flight it is a Finished campaign with the one-day note, never Schedule ended; a window
    // that admits two runs keeps alarming; a program re-run through one-day windows is the hand-fed class (recurring by
    // hand), which the grouping trait keeps out of One-off.
    const ONE_DAY = { classification: "recurring", cronExpression: "0 0 8 * * ? *", startTime: 1778544000000, endTime: 1778630340000 };
    const TWO_DAYS = { classification: "recurring", cronExpression: "0 0 8 * * ? *", startTime: 1781049600000, endTime: 1781222400000 };
    const LIVE_WEEKLY = { classification: "recurring", cronExpression: "0 0 8 ? * MON *", startTime: 1767225600000, endTime: 1830297600000 };
    check("F-502 pickSchedule: a recurring cron whose window is shorter than one period admits one run and reads one-time, marked oneRunWindow; a two-day window on a daily cron stays recurring; a one-run window beside a live recurring schedule leaves the program recurring; among one-run windows the latest end decides; an unreadable cron or a window without both ends decides nothing",
      isOneRunWindow(ONE_DAY, TODAY) === true && isOneRunWindow(TWO_DAYS, TODAY) === false && isOneRunWindow({ ...ONE_DAY, cronExpression: "not a cron" }, TODAY) === false && isOneRunWindow({ ...ONE_DAY, endTime: null }, TODAY) === false &&
        isDeepStrictEqual(pickSchedule({ asOf: "d", schedules: [ONE_DAY] }, TODAY), { classification: "one-time", cronExpression: ONE_DAY.cronExpression, timeZoneName: null, startTime: ONE_DAY.startTime, endTime: ONE_DAY.endTime, asOf: "d", oneRunWindow: true }) &&
        pickSchedule({ asOf: "d", schedules: [TWO_DAYS] }, TODAY).classification === "recurring" && pickSchedule({ asOf: "d", schedules: [TWO_DAYS] }, TODAY).oneRunWindow === false &&
        pickSchedule({ asOf: "d", schedules: [ONE_DAY, LIVE_WEEKLY] }, TODAY).classification === "recurring" && pickSchedule({ asOf: "d", schedules: [ONE_DAY, LIVE_WEEKLY] }, TODAY).cronExpression === LIVE_WEEKLY.cronExpression &&
        pickSchedule({ asOf: "d", schedules: [ONE_DAY, { ...ONE_DAY, startTime: 1781568000000, endTime: 1781654340000 }] }, TODAY).endTime === 1781654340000 &&
        pickSchedule({ asOf: "d", schedules: [{ classification: "one-time", cronExpression: null }] }, TODAY).oneRunWindow === false && pickSchedule({ asOf: "d", schedules: [] }, TODAY).oneRunWindow === false,
      pickSchedule({ asOf: "d", schedules: [ONE_DAY] }, TODAY));
    check("F-502 the lists: the one-day blast (everyone completed) is a Finished campaign whose schedule signal carries the one-day window and its end day, never Schedule ended; the two-day chain alarms Schedule ended; the re-run blast is finished on the list, and its program dimension reads one-time with the one-run mark",
      list("p-oneday") === "finished" && isDeepStrictEqual(row("p-oneday").signals.schedule, { state: "one-time", oneRunWindow: true, endDay: "2026-07-14", ended: true }) && row("p-oneday").signals.finished === true &&
        list("p-twoday") === "schedule-ended" && row("p-twoday").signals.schedule.endDay === "2026-06-12" && list("p-rerun") === "finished" && row("p-rerun").signals.schedule.oneRunWindow === true &&
        sig.snapshot.dimensions.programs.find((p) => p.id === "p-oneday").schedule.oneRunWindow === true && sig.snapshot.dimensions.programs.find((p) => p.id === "p-oneday").schedule.classification === "one-time" &&
        sig.snapshot.dimensions.programs.find((p) => p.id === "p-twoday").schedule.oneRunWindow === false && sig.snapshot.dimensions.programs.find((p) => p.id === "p-ended").schedule.oneRunWindow === false,
      Object.fromEntries(["p-oneday", "p-twoday", "p-rerun"].map((id) => [id, [list(id), row(id)?.signals.schedule]])));
    // F-491, REDESIGNED (2026-10-08, second reopen since the first redesign): the KB is the ONE source of schedules, and
    // what it lacks is named, never guessed — an undocumented program is Cannot judge yet (no-doc) and never a one-off; a
    // documented program the list says was modified after its doc is judged from the doc and flagged; the plan prices the
    // narrow refresh that closes the gap and writes its inputs beside plan.json.
    const kbMeta = sig.snapshot.honesty.kb;
    const undocRow = row("p-undoc");
    const kbEst = sig.summary.estimate.kb;
    const gapKeys = JSON.parse(readFileSync(join(sig.runDir, "kb-gap-keys.json"), "utf8"));
    const gapList = JSON.parse(readFileSync(join(sig.runDir, "kb-gap-list.json"), "utf8"));
    // F-497: the step remainder's category is one constant, written on the row and read by the overlap caveat. The
    // judge is a run whose category counts exceed the total (an overlapping list): the remainder row goes below zero
    // under the remainder's own category, and the caveat names stepFailures.
    {
      const input = loadRun(sig.runDir, { cliVersion: "fixture", pluginVersion: "fixture" });
      let bumped = 0;
      for (const u of input.units) {
        if (u.family !== "health-step-cat" || !Array.isArray(u.rows)) continue;
        for (const row of u.rows) for (const cell of Object.values(row ?? {})) if (cell && typeof cell === "object" && typeof cell.v === "number" && cell.v > 0) { cell.v += 50; cell.fv = String(cell.v); cell.k = cell.v; bumped++; }
      }
      const over = bumped ? reduceEngagement(input) : null;
      const remainder = over?.facts.health.stepFailures.filter((r) => r.category === STEP_REMAINDER && r.participants < 0) ?? [];
      const caveat = over?.caveats.find((c) => c.id === "failure-categories-overlap");
      check("F-497: a step category list that overlaps (a category's count bumped past the total in the run directory) leaves the remainder row below zero under the remainder's own category and the overlap caveat NAMES stepFailures, counting the rows; the shipped list does not overlap",
        bumped > 0 && remainder.length > 0 && !!caveat && caveat.detail.parts.includes("stepFailures") && caveat.detail.rows >= remainder.length && STEP_REMAINDER === "unclassified" && !sig.snapshot.caveats.some((c) => c.id === "failure-categories-overlap"),
        [bumped, remainder.length, caveat?.detail]);
    }
    check("F-491 (redesigned) class test: a program the KB has no doc for (p-undoc: a daily cron, synced yesterday, every participant completed) reads Cannot judge yet with why no-doc, its schedule undocumented and its ingest cannot-judge — never Finished, never ingest one-time; no list decision derives from the missing doc; a documented program modified after its doc (p-behind) is judged from the doc (Working as expected, ingest on-schedule) and flagged docBehind; honesty.kb names both and the kb-behind-tenant caveat counts them with the refresh remedy",
      list("p-undoc") === "cannot-judge" && undocRow.signals.why === "no-doc" && undocRow.signals.schedule.state === "undocumented" && undocRow.signals.ingest.state === "cannot-judge" && undocRow.signals.ingest.why === "no-doc" && undocRow.signals.finished === false && undocRow.signals.ingest.lastSync === "2026-09-14" &&
        sig.snapshot.dimensions.programs.find((p) => p.id === "p-undoc").schedule === null && !sh.lists.finished.some((r) => r.programId === "p-undoc") &&
        list("p-behind") === "ok" && row("p-behind").signals.schedule.docBehind === true && row("p-behind").signals.schedule.asOf === "2026-08-20T00:00:00.000Z" && row("p-behind").signals.schedule.modifiedAt === "2026-09-10T15:00:00.000Z" && row("p-behind").signals.ingest.state === "on-schedule" &&
        sig.snapshot.dimensions.programs.find((p) => p.id === "p-behind").modifiedAt === "2026-09-10T15:00:00.000Z" && sig.snapshot.dimensions.programs.find((p) => p.id === "p-twosched").modifiedAt === null &&
        kbMeta.source === "kb" && kbMeta.undocumented.includes("p-undoc") && kbMeta.undocumented.includes("p-quiet") && !kbMeta.undocumented.includes("p-behind") && isDeepStrictEqual(kbMeta.behind, [{ programId: "p-behind", asOf: "2026-08-20T00:00:00.000Z", modifiedAt: "2026-09-10T15:00:00.000Z" }]) &&
        sig.snapshot.caveats.some((c) => c.id === "kb-behind-tenant" && c.detail.undocumented === kbMeta.undocumented.length && c.detail.behind === 1 && c.detail.programs.includes("p-undoc") && c.detail.programs.includes("p-behind") && atDescribePace(c.detail.programs.length * 3, c.detail.refreshSeconds)) &&
        /refresh/.test(caveatText("kb-behind-tenant", sig.snapshot.caveats.find((c) => c.id === "kb-behind-tenant").detail)),
      [list("p-undoc"), undocRow?.signals, kbMeta, sig.snapshot.caveats.find((c) => c.id === "kb-behind-tenant")]);
    check("F-491 (redesigned): the plan prices the narrow refresh — estimate.kb names the undocumented and behind programs the list carries (a program the list itself lacks is counted apart), at one describe each — and writes its inputs beside plan.json: the manifest keys of every such program, and the list rows of the undocumented ones in the list's own envelope (what manifest upsert-batch --partial registers); nothing is written to the KB by the pull",
      kbEst.source === "kb" && kbEst.undocumented === kbMeta.undocumented.length && kbEst.behind === 1 && kbEst.unlisted === 1 && kbEst.programs.includes("p-undoc") && kbEst.programs.includes("p-behind") && !kbEst.programs.includes("p-unlisted") && atDescribePace(kbEst.programs.length * 3, kbEst.refreshSeconds) && kbEst.keysFile.endsWith("kb-gap-keys.json") &&
        isDeepStrictEqual(gapKeys, kbEst.programs.map((id) => "journey/" + id)) && isDeepStrictEqual(gapList.data.advancedOutreaches.map((r) => r.advancedOutreachId).sort(), kbMeta.undocumented.filter((id) => id !== "p-unlisted").sort()) && gapList.data.advancedOutreaches.every((r) => "participantSyncScheduleDisabled" in r && "advancedOutreachName" in r) &&
        !existsSync(join(KB_SIGNALS, "journey", "p-undoc.md")), [kbEst, gapKeys]);
    // The run directory's KB copy is re-read when the KB moved between a plan and its run (the narrow refresh lands in between).
    const stampPlan = (await pull({ kb: KB_STAMP, variant: { silent: true, cadence: true, signals: true }, phase: "plan" }));
    writeFiles(join(ROOT, "kb-stamp"), kbFiles("acme-prod", { cadence: true, signals: true, documentAll: true }));
    const stampRun = (await pull({ kb: KB_STAMP, variant: { silent: true, cadence: true, signals: true }, runDir: stampPlan.runDir }));
    const stampRow = Object.values(programHealth(stampRun.snapshot).lists).flat().find((r) => r.programId === "p-undoc");
    check("F-491 (redesigned): the KB is read again when it moved between a plan and its run — the plan named p-undoc undocumented, a refresh then wrote its doc, and the run over the same run directory judges it from the doc (Working as expected, recurring) instead of the plan's stale copy; the copy carries the KB's stamp",
      stampPlan.summary.estimate.kb.programs.includes("p-undoc") && !stampRun.snapshot.honesty.kb.undocumented.includes("p-undoc") && stampRow?.list === "ok" && stampRow.signals.schedule.state === "recurring" && existsSync(join(KB_STAMP, "journey", "p-undoc.md")) &&
        JSON.parse(readFileSync(join(stampRun.runDir, "kb-steps.json"), "utf8")).stamp !== JSON.parse(readFileSync(join(sig.runDir, "kb-steps.json"), "utf8")).stamp && typeof JSON.parse(readFileSync(join(sig.runDir, "kb-steps.json"), "utf8")).stamp === "string",
      [stampPlan.summary.estimate.kb, stampRun.snapshot.honesty.kb, stampRow?.list]);
    // F-484, REDESIGNED a second time (2026-10-08, third reopen): a pattern is the invariant core of a product wording, and a
    // wording no pattern matches is ONE explicit state everywhere.
    const refusedSplit = Object.fromEntries(sig.snapshot.facts.health.entrySamples.filter((r) => r.programId === "p-refused").map((r) => [r.category, r]));
    const refusedSamples = sig.snapshot.facts.health.failureSamples.filter((r) => r.programId === "p-refused" && r.part === "participantFailures");
    check("F-484 (redesigned, 2026-10-08) class test: every spelling of the null-address wording — the platform's field label varies per program (recipient address, custom field, manager address) — lands in ONE category (invalid-field-value, kind bad-address), by the invariant core, so a label never seen lands there too; a wording no pattern matches carries ONE label in every table and list — category unclassified, kind unknown, expected false — never null, never program-error, never a business rule; it counts as not expected (the program keeping people out with it reads Only refused participants arriving) and the signal and caveat name it as needing investigation; every sample row carries its occurrences",
      refusedSplit["invalid-field-value"]?.participants === 4 && refusedSplit["invalid-field-value"].kind === "bad-address" && refusedSplit["already-in-list"]?.participants === 4 && refusedSplit.unclassified?.participants === 4 && refusedSplit.unclassified.kind === "unknown" && refusedSplit.unclassified.expected === false && Object.keys(refusedSplit).length === 3 &&
        refusedSamples.filter((r) => r.category === "invalid-field-value").length === 3 && refusedSamples.filter((r) => r.category === "invalid-field-value").every((r) => r.kind === "bad-address" && /contains Invalid value/.test(r.message)) &&
        refusedSamples.some((r) => r.message === UNKNOWN_REASON && r.category === "unclassified" && r.kind === "unknown" && r.expected === false && r.count === 4 && r.occurrences === 3 + 6 + 9 + 12) &&
        list("p-refused") === "failing-entries" && row("p-refused").signals.entry.state === "unexpected" && row("p-refused").signals.entry.sample.unexpected === 8 && row("p-refused").signals.entry.sample.expected === 4 && row("p-refused").signals.entry.sample.unclassified === 4 && row("p-refused").signals.entry.sample.byKind.unknown === 4 && row("p-refused").signals.entry.sample.byKind["bad-address"] === 4 &&
        sig.tenant.tables.ao_participants.some((p) => p.AdvancedOutreachId === "p-steperr" && p.FailureReasons === UNKNOWN_STEP_REASON) && sig.snapshot.facts.health.stepFailures.some((r) => r.programId === "p-steperr" && r.category === "unclassified" && r.kind === "unknown" && r.expected === false && r.participants === 1) && !sig.snapshot.facts.health.stepFailures.some((r) => r.category === "other") &&
        sig.snapshot.caveats.some((c) => c.id === "unclassified-wordings" && c.detail.wordings >= 1 && c.detail.programs >= 1 && c.detail.participants >= 4 && c.detail.occurrences >= c.detail.participants && c.detail.stepParticipants === 1) && /report-bug/.test(caveatText("unclassified-wordings", sig.snapshot.caveats.find((c) => c.id === "unclassified-wordings").detail)) &&
        validateCategories([{ id: "unclassified", label: "x", pattern: "y", definition: "z" }]).some((p) => /reserved/.test(p)) && validateCategories([{ id: "a", label: "x", pattern: "y", definition: "z", kind: "unknown" }]).some((p) => /never a category/.test(p)) && FAILURE_KINDS.includes("unknown") && kindOf({ kind: "unknown" }) === "program-error",
      [refusedSplit, refusedSamples.map((r) => [r.message, r.category, r.kind, r.count, r.occurrences]), row("p-refused")?.signals.entry, sig.snapshot.caveats.find((c) => c.id === "unclassified-wordings")]);
    const wide = (await pull({ kb: KB_CADENCE, variant: { silent: true, cadence: true }, raw: { health: { ...HEALTH, lookbackDays: 120 } } }));
    const quiet = (await pull({ kb: KB_CADENCE, variant: { silent: true, cadence: true } }));
    const ws = programHealth(wide.snapshot);
    check("HLT-1 the lookback: with a 120-day lookback the quarterly program's ingest IS judged (last due July 1st, synced that day: on-schedule) and it reads fine; plan reports the longest schedule period among the programs, how many exceed the window and how many crons could not be read, and the lookback flag stays what the runner derives from them (annual is allowed)",
      ws.lists.ok.some((r) => r.programId === "p-quarter" && r.signals.ingest.state === "on-schedule" && r.signals.ingest.lastDue === "2026-07-01") && ws.windowDays === 120 &&
        isDeepStrictEqual(quiet.summary.estimate.health.lookback, { days: 90, longestPeriodDays: 91, programsBeyondWindow: 1, unreadableCrons: 0 }) && isDeepStrictEqual(wide.summary.estimate.health.lookback, { days: 120, longestPeriodDays: 91, programsBeyondWindow: 0, unreadableCrons: 0 }) &&
        resolveParams({ today: TODAY, health: { pull: true, lookbackDays: 366 } }).health.lookbackDays === 366, [quiet.summary.estimate.health.lookback, wide.summary.estimate.health.lookback]);
    const judgeOne = (p) => judgeHealth({ asOf: "2026-09-15", dayWindow: { start: "2026-06-18", endExclusive: "2026-09-16" }, days: 30, incompleteMonth: "2026-09", months: monthsBetween("2025-09", "2026-09"), programs: [{ programId: "x", name: "x", statuses: ["PROCESSING"], selected: true, lastSendDay: "2026-08-01", lastSendMonth: "2026-08", sentMonths: ["2026-08"], templates: 1, sources: [], admissionDays: [], entryFailures: null, stepFailures: null, participants: null, inFlight: null, kbSource: "kb", schedule: { classification: "no schedule captured" }, ...p }] })[0];
    check("HLT-1 judgeHealth over plain inputs: an unreadable cron makes the ingest cadence-unreadable and never alarms on it; a program whose one month of sends is recent is too NEW to judge (Cannot judge yet, too-new) while one whose two months of sends are a year old is late under the flat threshold (F-491, 2026-10-08); a part not read is a signal that says not-read and never alarms; a recurring schedule that never synced is ingest-overdue; a program with no in-flight count has finished null; a schedule the pull does not have (no doc, no KB) is never a one-off and reads Cannot judge yet before its sends are read as late (F-491, redesigned 2026-10-08); the last N due days of a cron stop at the window's floor",
      judgeOne({ schedule: { classification: "recurring", cronExpression: "0 0 9 ? * MON#6 *" } }).signals.ingest.state === "cadence-unreadable" && judgeOne({ schedule: { classification: "recurring", cronExpression: "0 0 9 ? * MON#6 *" } }).list === "cannot-judge" && judgeOne({}).signals.why === "too-new" && judgeOne({}).signals.sends.state === "no-history" &&
        judgeOne({ sentMonths: ["2025-10", "2025-11"], lastSendDay: null, lastSendMonth: "2025-11" }).list === "no-recent-sends" && judgeOne({ sentMonths: ["2025-10", "2025-11"], lastSendDay: null, lastSendMonth: "2025-11" }).signals.sends.rule === "flat" &&
        judgeOne({ sources: null, admissionDays: null }).signals.ingest.state === "not-read" && judgeOne({ sources: null, admissionDays: null }).signals.admissions.state === "not-read" &&
        judgeOne({ schedule: { classification: "recurring", cronExpression: "0 0 8 * * ? *" } }).list === "ingest-overdue" && judgeOne({ schedule: { classification: "recurring", cronExpression: "0 0 8 * * ? *" } }).signals.ingest.state === "never-synced" &&
        judgeOne({}).signals.finished === null && judgeOne({ participants: 3, inFlight: 0 }).signals.finished === true && judgeOne({ participants: 3, inFlight: 0 }).list === "finished" &&
        // F-491, redesigned: a schedule the pull does not HAVE decides nothing — no doc reads undocumented (Cannot judge yet, no-doc), no KB reads unknown (no-kb); neither is a one-off, however many participants completed; a doc behind the list's modified date is flagged, not discarded.
        judgeOne({ schedule: null }).signals.schedule.state === "undocumented" && judgeOne({ schedule: null }).signals.ingest.state === "cannot-judge" && judgeOne({ schedule: null }).signals.why === "no-doc" && judgeOne({ schedule: null, participants: 3, inFlight: 0 }).signals.finished === false && judgeOne({ schedule: null, participants: 3, inFlight: 0, sentMonths: ["2025-10", "2025-11"], lastSendDay: null, lastSendMonth: "2025-11" }).list === "cannot-judge" &&
        judgeOne({ schedule: null, kbSource: "none" }).signals.schedule.state === "unknown" && judgeOne({ schedule: null, kbSource: "none" }).signals.why === "no-kb" &&
        judgeOne({ schedule: { classification: "recurring", cronExpression: "0 0 8 * * ? *", asOf: "2026-08-20T00:00:00.000Z" }, docModifiedAt: "2026-09-10T15:00:00.000Z", sources: [{ lastSyncedOn: "2026-09-14 08:01:00" }] }).signals.schedule.docBehind === true && judgeOne({ schedule: { classification: "recurring", cronExpression: "0 0 8 * * ? *", asOf: "2026-08-20T00:00:00.000Z" }, docModifiedAt: "2026-09-10T15:00:00.000Z", sources: [{ lastSyncedOn: "2026-09-14 08:01:00" }] }).signals.ingest.state === "on-schedule" &&
        isDeepStrictEqual(dueDaysBefore("0 0 8 ? * MON *", "2026-09-15", 3, "2026-06-18"), ["2026-09-14", "2026-09-07", "2026-08-31"]) && dueDaysBefore("0 0 9 1 * ? *", "2026-09-15", 5, "2026-06-18").length === 3 && dueDaysBefore("bad", "2026-09-15", 5, "2026-06-18").length === 0 &&
        cronLastDue("0 0 9 ? * MON#6 *", TODAY).readable === false);
    const named = (await pull({ kb: true, variant: { silent: true }, raw: { names: ["Acme NPS Survey"] } }));
    check("HLT-1 health lists: a pull that named its programs lists only those", isDeepStrictEqual(named.snapshot.facts.health.lastSends.map((r) => r.programId), ["p-nps"]));
    check("HLT-1 health lists: a snapshot with no health facts has no list — it says why, and never reads as 'nothing wrong'",
      isDeepStrictEqual(programHealth({ ...S, meta: { ...S.meta, health: undefined } }).unavailable, { reason: "predates-health" }) &&
        isDeepStrictEqual(programHealth({ ...S, meta: { ...S.meta, health: { ...S.meta.health, parts: { ...S.meta.health.parts, lastSends: { pulled: false, reason: "call-failed" } } } } }).unavailable, { reason: "call-failed" }));
  }
  {
    // Schedules: read the way the schedule audit reads them, from the KB.
    const failing = H.schedules.find((r) => r.programId === "p-onboard");
    check("HLT-1 schedules: a schedule's configuration comes from the KB's program docs through the schedule audit's own parser and classifier — the weekly chain reads recurring, as of the doc's last verified date, its run-state fields as documented — and costs NO call (the only describes are the two programs the list lacks, one retried)",
      H.schedules.length === 4 && H.schedules.filter((r) => r.classification === "no schedule captured" && r.lastRunSuccess === null).map((r) => r.programId).join() === "p-pilot,p-renew" && failing?.lastRunSuccess === false && failing.classification === "recurring" && failing.asOf === "2026-09-01T00:00:00.000Z" &&
        base.argv.filter((a) => a.includes("describe")).length === 3 && S.caveats.some((c) => c.id === "schedules-from-kb" && c.detail.oldest === "2026-08-20T00:00:00.000Z") && S.caveats.some((c) => c.id === "step-names-as-of" && c.detail.oldest === "2026-08-20T00:00:00.000Z" && c.detail.programs === 4), [H.schedules, S.honesty.health]);
    const noKb = (await pull({}));
    check("HLT-1 schedules: with no KB the part is not read and says so (no-kb) — an empty table and a caveat, never 'no failing schedules'; the signals still read their own tables, and no step-names caveat is written; with no KB no program's schedule is known, so nothing reads ok or Finished — every program not alarmed on its own data is Cannot judge yet (no-kb) (F-491, redesigned 2026-10-08)",
      isDeepStrictEqual(healthAvailability(noKb.snapshot).parts.schedules, { pulled: false, reason: "no-kb", basis: "as-documented" }) && noKb.snapshot.facts.health.schedules.length === 0 && noKb.snapshot.caveats.some((c) => c.id === "health-incomplete" && c.detail.parts.some((p) => p.part === "schedules" && p.reason === "no-kb")) &&
        noKb.argv.filter((a) => a.includes("describe")).length === 3 && !noKb.snapshot.caveats.some((c) => c.id === "step-names-as-of") && noKb.snapshot.facts.health.sources.length > 0 && programHealth(noKb.snapshot).lists.ok.length === 0 && programHealth(noKb.snapshot).lists.finished.length === 0 && programHealth(noKb.snapshot).lists["cannot-judge"].length > 0 && programHealth(noKb.snapshot).lists["cannot-judge"].every((r) => r.signals.why === "no-kb" && r.signals.schedule.state === "unknown") && isDeepStrictEqual(noKb.snapshot.honesty.kb, { source: "none", undocumented: [], behind: [] }), Object.fromEntries(Object.entries(programHealth(noKb.snapshot).lists).map(([k, v]) => [k, v.map((r) => r.programId)])));
  }
  {
    // Health never fails a pull.
    const rest = (snap) => ({ ...snap.facts, health: { ...snap.facts.health, participantStates: null } });
    const flaky = (await pull({ kb: true, faults: [{ match: '{"name":"ParticipantState"}]', kind: "timeout", times: 99 }] }));
    const stateCalls = flaky.argv.filter((a) => a.includes("run") && a.join(" ").includes('{"name":"ParticipantState"}]'));
    check("HLT-1 health never fails a pull: a participant-state call that times out twice is recorded as not read (call-failed) — the pull is ok, every other table is as on a clean pull, the part is empty with a caveat — and it is NOT halved after the timeouts: two attempts, no more",
      flaky.summary?.status === "ok" && flaky.summary.failed.length === 0 && isDeepStrictEqual(flaky.summary.health.unread.participantStates, [{ family: "health-states", kind: "timeout" }]) && stateCalls.length === 2 &&
        isDeepStrictEqual(healthAvailability(flaky.snapshot).parts.participantStates, { pulled: false, reason: "call-failed", basis: "all-time" }) && flaky.snapshot.facts.health.participantStates.length === 0 &&
        isDeepStrictEqual(rest(flaky.snapshot), rest(S)) && flaky.snapshot.caveats.some((c) => c.id === "health-incomplete") && flaky.snapshot.reconciliation.ok, flaky.summary);
    const refused = (await pull({ kb: true, variant: { dropSchemaField: { object: "email_log_v2", field: "BouncedReason" } } }));
    check("HLT-1 health never fails a pull: on a tenant whose delivery log has no bounce-reason field the category and sample queries are refused before they are spawned (an unknown field would be dropped silently), the bounce-reason part and the samples are not read, and nothing else is affected",
      refused.summary?.status === "ok" && refused.summary.health.unread.bounceReasons?.every((f) => f.kind === "refused") && isDeepStrictEqual(healthAvailability(refused.snapshot).parts.bounceReasons, { pulled: false, reason: "call-failed", basis: "window" }) &&
        refused.snapshot.facts.health.bounceReasons.length === 0 && !refused.snapshot.reconciliation.checks.some((c) => c.id === "bounce-reasons-sum-to-bounced") && isDeepStrictEqual(refused.snapshot.facts.byTemplate, S.facts.byTemplate) &&
        !rpRuns(refused.argv).some((a) => a.join(" ").includes("BouncedReason")), refused.summary?.health);
    // F-504 (V2, 2026-10-10): what the bounce categories cost is said plainly in the plan — one counted call per category
    // per recipient class (all, each internal domain, the test accounts, the test accounts on each domain) — and the
    // category call is priced at its measured 2.5 s (3), not the 7 s default that priced a 55-category refresh twice too high.
    const priced = (await pull({ kb: true, raw: { health: HEALTH, internalDomains: ["acme.com", "acme.co.uk"], testAccounts: ["co-03"] }, phase: "plan" }));
    const cc = priced.summary?.estimate?.health?.categoryCalls?.bounce;
    check("F-504 the plan says what the bounce categories cost: the category count, the recipient classes (1 + 2 domains + 1 test + 2 test-on-domain = 6), the calls as categories × classes on a first pull, and the seconds at the fitted price a call (CALL_SECONDS, re-fitted at bus F-627)",
      cc != null && cc.categories === FIXTURE_BOUNCE_CATEGORIES.length && cc.classes === 6 && cc.calls === cc.categories * 6 && cc.secondsEach === CALL_SECONDS["health-bounce-cat"] && Math.abs(cc.seconds - cc.calls * CALL_SECONDS["health-bounce-cat"]) < 0.01 &&
        (await pull({ kb: true, raw: { health: HEALTH, internalDomains: [] }, phase: "plan" })).summary.estimate.health.categoryCalls.bounce.classes === 1 && (await pull({ kb: true, raw: { health: { pull: true } }, phase: "plan" })).summary.estimate.health.categoryCalls.bounce.calls === 0,
      cc);
    const bare = (await pull({ kb: true, variant: { noHealthObjects: true } }));
    check("HLT-1 health never fails a pull: a tenant without the failed-participant or participant object has those two parts not read (no-schema), no call is made on them, and the other parts are read",
      bare.summary?.status === "ok" && isDeepStrictEqual([healthAvailability(bare.snapshot).parts.participantFailures, healthAvailability(bare.snapshot).parts.participantStates], [{ pulled: false, reason: "no-schema", basis: "all-time" }, { pulled: false, reason: "no-schema", basis: "all-time" }]) &&
        !rpRuns(bare.argv).some((a) => ["ao_failed_participants", "ao_participants", "ao_participant_source_configuration"].includes(flag(a, "--object"))) && isDeepStrictEqual(bare.snapshot.facts.health.bounceReasons, H.bounceReasons) && healthAvailability(bare.snapshot).parts.lastSends.pulled &&
        ["entryFailures", "admissions", "stepFailures", "sources"].every((p) => healthAvailability(bare.snapshot).parts[p].reason === "no-schema" && bare.snapshot.facts.health[p].length === 0) && programHealth(bare.snapshot).lists.ok.concat(programHealth(bare.snapshot).rows).every((r) => r.signals.ingest.state === "not-read" && r.signals.steps.state === "not-read"));
    // The row budget (S3b, count-first): a part that would exceed it is not read, with the reason; the click detail refuses the plan.
    // One page of sixty rows is the whole budget: the day buckets (about two hundred rows) exceed it, the click detail (under fifty clicked sends) does not.
    const budgetRaw = { pageSize: 60, maxPages: 1 };
    const over = (await pull({ kb: true, raw: budgetRaw }));
    if (over.error) console.log("      over.error:", String(over.error?.stack ?? over.error).slice(0, 600));
    check("HLT-1 the row budget: a health part whose count-first read says it holds more rows than the budget (MAX_PAGES pages) is NOT read — no call is made on it, its reason is too-large, the silent list says so — and the pull is ok",
      over.summary?.status === "ok" && over.summary.health.unread.lastSends?.some((f) => f.kind === "too-large") && isDeepStrictEqual(healthAvailability(over.snapshot).parts.lastSends, { pulled: false, reason: "too-large", basis: "lookback" }) &&
        !rpRuns(over.argv).some((a) => flag(a, "--group-by")?.includes('"summarize":"Day"') && flag(a, "--object") === "email_log_v2") && programHealth(over.snapshot).unavailable.reason === "too-large" && over.summary.estimate.rowBudget.rows === 60 && MAX_PAGES === 40 && resolveParams({ today: TODAY }).maxPages === MAX_PAGES &&
        over.summary.estimate.rowBudget.overBudget.some((o) => o.family === "health-days" && o.rows > 60), [over.summary?.health, over.summary?.estimate.rowBudget]);
    const clicks = (await pull({ raw: { pageSize: 20, maxPages: 1 }, phase: "plan" }));
    check("the click detail is priced from its count-first read, and a pull whose clicked sends exceed the row budget is refused at the plan, naming the count and what to narrow, before any fact call",
      /click detail of this pull is about \d+ clicked sends, more than the 20 rows \(1 pages of 20\)/.test(String(clicks.error?.message)) && /--sent-since/.test(String(clicks.error?.message)) && clicks.summary === null && !rpRuns(clicks.argv).some((a) => flag(a, "--show-fields").includes("LinkClickedJson") || flag(a, "--group-by")?.includes("EmailTemplateName")), String(clicks.error?.message));
    const plan50 = (await pull({ raw: { pageSize: 50 } }));
    const madeBy = (run, family) => logOf(run).filter((r) => r.family === family && r.status !== "split" && !(r.status === "ok" && r.attempt > 1)).length;
    const HEALTH_FAMILIES = ["health-bounce-total", "health-bounce-cat", "health-bounce-sample", "health-days", "health-reasons-total", "health-entry-window", "health-reasons-sample", "health-states", "health-sources", "health-admissions", "health-entry-month", "health-step-total", "health-step-cat", "health-step-state"];
    const healthMade = HEALTH_FAMILIES.reduce((s, f) => s + madeBy(plan50, f), 0);
    const within2 = (est, actual) => est <= actual * 2 && actual <= est * 2;
    check("F-476 (reopened): every health family is priced from a count — at a 50-row page the day buckets and the bounce counts split, and the estimate of the health calls is within 2x of the health calls the pull made, where it was 7.8x on the measured tenant",
      plan50.summary?.status === "ok" && within2(plan50.summary.estimate.health.addsCalls, healthMade) && plan50.summary.estimate.thisRun.byFamily["health-days"] > 1 && madeBy(plan50, "health-days") > 1,
      [plan50.summary?.estimate.health.addsCalls, healthMade, plan50.summary?.estimate.thisRun.byFamily, Object.fromEntries(HEALTH_FAMILIES.map((x) => [x, madeBy(plan50, x)]))]);
    check("HLT-1 plan: the health calls are inside the estimate and stated on their own (the per-program samples among them, against their cap), and every part the snapshot reports is one of the eleven",
      base.summary.estimate.health.on === true && base.summary.estimate.health.addsCalls >= 5 && base.summary.estimate.health.addsSeconds > 0 &&
        base.summary.estimate.health.addsCalls === Object.entries(base.summary.estimate.thisRun.byFamily).filter(([f]) => f.startsWith("health-")).reduce((x, [, n]) => x + n, 0) &&
        isDeepStrictEqual(Object.keys(S.meta.health.parts), [...HEALTH_PARTS]) && base.summary.estimate.health.failedParticipantRows === base.tenant.tables.ao_failed_participants.length && base.summary.estimate.health.samples.cap === SAMPLE_PROGRAM_CAP, base.summary.estimate.health);
    // The adapter's own default: health facts are not pulled unless asked for.
    const off = (await pull({ kb: true, raw: { health: { categories: HEALTH.categories } } }));
    const families = new Set(logOf(off).map((r) => r.family));
    check("HLT-1 health is OFF unless asked for: no health call is made (no bounce-reason, day-bucket, failed-participant or participant-state read, and no schema read of the two objects only health uses), every health table is an empty array, the marker says health-off, and no caveat is added to an output that shows no health",
      off.summary?.status === "ok" && ![...families].some((f) => f.startsWith("health-")) && !off.argv.some((a) => ["ao_failed_participants", "ao_participants", "ao_participant_source_configuration"].includes(flag(a, "--object"))) &&
        isDeepStrictEqual(healthAvailability(off.snapshot), { pulled: false, reason: "health-off", asOf: null, dayWindow: null, parts: {} }) && Object.values(off.snapshot.facts.health).every((t) => Array.isArray(t) && t.length === 0) &&
        !off.snapshot.caveats.some((c) => ["health-incomplete", "schedules-from-kb", "health-all-time", "participant-failures-no-breakdown", "failure-samples-sampled"].includes(c.id)) && programHealth(off.snapshot).unavailable.reason === "health-off", [off.summary?.status, healthAvailability(off.snapshot)]);
    check("HLT-1 the failure count is not part of the switch: with health off every send row still carries failed, equal to the pull with health on, and the fact tables are the same",
      isDeepStrictEqual(off.snapshot.facts.byTemplate, S.facts.byTemplate) && isDeepStrictEqual(off.snapshot.facts.byAccount, S.facts.byAccount) && off.snapshot.facts.byTemplate.some((r) => r.failed > 0));
    check("HLT-1 plan prints what health adds whether it is on or off, the same figure either way but for the refusal samples (priced from a read health itself makes: with health off their count is unknown, null, never 0), and with it off the run plans exactly that many calls fewer",
      off.summary.estimate.health.on === false && off.summary.estimate.health.samples.participantFailures.withFailures === null && off.summary.estimate.health.samples.participantFailures.planned === 0 &&
        off.summary.estimate.health.addsCalls + base.summary.estimate.health.samples.participantFailures.planned === base.summary.estimate.health.addsCalls && off.summary.estimate.health.addsSeconds + base.summary.estimate.health.samples.participantFailures.planned * base.summary.estimate.health.samples.participantFailures.secondsEach === base.summary.estimate.health.addsSeconds &&
        base.summary.estimate.thisRun.calls - off.summary.estimate.thisRun.calls === base.summary.estimate.health.addsCalls, [off.summary.estimate.health, base.summary.estimate.health]);
    const earlierOff = (await pull({ kb: true, variant: { cutoff: "2026-08-01" }, raw: { today: "2026-07-31", pulledAt: "2026-07-31T09:00:00-07:00", health: {} } }));
    const turnedOn = (await pull({ kb: true, previous: earlierOff.snapshot }));
    const stillOff = (await pull({ kb: true, previous: earlierOff.snapshot, raw: { health: {} } }));
    const planOn = (await pull({ kb: true, previous: earlierOff.snapshot, raw: { health: {} }, phase: "plan" }));
    check("HLT-1 health can be ADDED on a later pass: turning it on over a snapshot that holds none is a full refresh that says so, and equals a full pull; with health off on both sides the refresh stays selective; and plan prices adding it under the full refresh it would be",
      turnedOn.snapshot?.meta.refresh.mode === "full" && /health was switched on and the previous snapshot holds none/.test(turnedOn.snapshot.meta.refresh.why) && isDeepStrictEqual(turnedOn.snapshot.facts, S.facts) &&
        stillOff.snapshot?.meta.refresh.mode === "selective" && planOn.summary.estimate.mode === "selective" && planOn.summary.estimate.health.addsCalls > base.summary.estimate.health.addsCalls, [turnedOn.snapshot?.meta.refresh, planOn.summary?.estimate.health]);
  }
  {
    // Refresh: bounce reasons carry like the facts; everything else is read again.
    const earlier = (await pull({ kb: true, variant: { cutoff: "2026-08-01" }, raw: { today: "2026-07-31", pulledAt: "2026-07-31T09:00:00-07:00" } }));
    const sel = (await pull({ kb: true, previous: earlier.snapshot }));
    const flat = (rows) => new Map(rows.map((r) => [[r.programId, r.templateId, r.month, r.recipientClass, r.bounceType, r.category, r.message].join("|"), r.count]));
    const sansPulledAt = (rows) => rows.map(({ pulledAt: _p, ...r }) => r);
    check("HLT-1 selective refresh: bounce reasons of the carried months come from the previous snapshot with provenance carried, the rest is pulled, and the table equals a full refresh's; last sends, states and failure totals are read again; the samples equal a full pull's text for text, a program whose counts did not move keeping the earlier pull's (its pulledAt) and the rest read again",
      sel.snapshot?.meta.refresh.mode === "selective" && sel.snapshot.facts.health.bounceReasons.some((r) => r.provenance === "carried") && sel.snapshot.facts.health.bounceReasons.some((r) => r.provenance === "pulled") &&
        sameMap(flat(sel.snapshot.facts.health.bounceReasons), flat(H.bounceReasons)) && isDeepStrictEqual(sel.snapshot.facts.health.lastSends, H.lastSends) && isDeepStrictEqual(sel.snapshot.facts.health.participantStates, H.participantStates) &&
        isDeepStrictEqual(sel.snapshot.facts.health.participantFailures, H.participantFailures) && isDeepStrictEqual(sansPulledAt(sel.snapshot.facts.health.failureSamples), sansPulledAt(H.failureSamples)) && isDeepStrictEqual(sansPulledAt(sel.snapshot.facts.health.entrySamples), sansPulledAt(H.entrySamples)) &&
        sel.snapshot.facts.health.failureSamples.every((r) => r.pulledAt === (sel.snapshot.meta.health.samples[r.part].programs.includes(r.programId) && sel.snapshot.meta.health.samples[r.part].carried && r.pulledAt !== PULLED_AT ? earlier.snapshot.meta.pulledAt : PULLED_AT)) && sel.snapshot.reconciliation.ok, [sel.snapshot?.meta.refresh, sel.snapshot?.meta.health.samples]);
    const otherList = (await pull({ kb: true, previous: earlier.snapshot, raw: { health: { pull: true } }, phase: "plan" })).summary.estimate;
    check("HLT-1 a changed category list forces a full refresh and says so: rows counted under one list never sit beside rows counted under another (a snapshot whose bounce reasons were read as text, before categories, is such a list)",
      otherList.mode === "full" && /bounce-reason categories changed/.test(otherList.why) && await (async () => {
        const textEra = copyOf(earlier.snapshot);
        delete textEra.meta.params.health.categories;
        return /bounce-reason categories changed/.test((await pull({ kb: true, previous: textEra, phase: "plan" })).summary.estimate.why);
      })(), otherList.why);
    const { health: _h, ...oldMeta } = earlier.snapshot.meta;
    const old = { ...earlier.snapshot, meta: oldMeta, facts: { ...earlier.snapshot.facts, byTemplate: earlier.snapshot.facts.byTemplate.map(({ failed: _f, ...r }) => r), health: undefined } };
    const afterOld = (await pull({ kb: true, previous: old }));
    check("HLT-1 refresh: a previous snapshot made before failures were counted (no health marker, no failed on its rows) is never carried from — a full refresh that says why, with a failure count on every row",
      afterOld.snapshot?.meta.refresh.mode === "full" && /before send failures and health facts were counted/.test(afterOld.snapshot.meta.refresh.why) && afterOld.snapshot.facts.byTemplate.every((r) => Number.isInteger(r.failed)) && isDeepStrictEqual(afterOld.snapshot.facts.byTemplate, S.facts.byTemplate));
    const noPrevReasons = withStore({ ...earlier.snapshot, meta: { ...earlier.snapshot.meta, health: { ...earlier.snapshot.meta.health, parts: { ...earlier.snapshot.meta.health.parts, bounceReasons: { pulled: false, reason: "call-failed", basis: "window" } } } }, facts: { ...earlier.snapshot.facts, health: { ...earlier.snapshot.facts.health, bounceReasons: [] } } }, storeOf(earlier.snapshot));
    const gap = (await pull({ kb: true, previous: noPrevReasons }));
    check("HLT-1 selective refresh: when the previous snapshot read no bounce reasons the carried months have none to give, so the part is not read (not-in-previous) and empty — never a table that silently lacks its older months",
      gap.snapshot?.meta.refresh.mode === "selective" && isDeepStrictEqual(healthAvailability(gap.snapshot).parts.bounceReasons, { pulled: false, reason: "not-in-previous", basis: "window" }) && gap.snapshot.facts.health.bounceReasons.length === 0);
    const { health: _p, ...preParams } = base.input.params;
    const pre = reduceEngagement({ ...base.input, params: preParams });
    check("HLT-1 a run directory fetched before health facts existed reduces with none: the marker says health-off, every health table is an empty array, and the send rows still carry their failure count",
      isDeepStrictEqual(healthAvailability(pre), { pulled: false, reason: "health-off", asOf: null, dayWindow: null, parts: {} }) && Object.values(pre.facts.health).every((t) => Array.isArray(t) && t.length === 0) && isDeepStrictEqual(pre.facts.byTemplate, S.facts.byTemplate) && !pre.caveats.some((c) => c.id === "health-incomplete"));
  }

  // ── Test accounts (ENG-2 item 1, ruled 2026-10-05): company records, excluded server-side, in the internal class ──
  {
    const TEST = ["co-01", "co-05"];
    const withTests = (await pull({ kb: true, raw: { testAccounts: [...TEST].reverse() } }));
    const T = withTests.snapshot;
    const isInt = (r) => isInternal(r.LowerCaseEmailId) || TEST.includes(r.GsCompanyId);
    const OT = (() => {
      const months = new Set(T.dimensions.months);
      const programs = new Set(T.dimensions.programs.map((p) => p.id));
      const rows = withTests.tenant.tables.email_log_v2.filter((r) => r.Source === "Advanced Outreach" && r.AddressType === "To" && months.has(r.ExecutedDate.slice(0, 7)) && programs.has(r.SourceId));
      const tally = (keyOf) => {
        const out = new Map();
        for (const r of rows) {
          const k = keyOf(r).join("|");
          const m = out.get(k) ?? blank();
          m.sent++;
          if (r.IsSent === "YES" && r.IsBounced !== "YES") m.delivered++;
          if (r.IsBounced === "YES") m.bounced++;
          if (r.IsRejected === "YES") m.rejected++;
          if (r.IsUnsubscribed === "YES") m.unsubscribed++;
          if (r.IsSpam === "YES") m.spamComplaints++;
          if (r.IsBounced === "YES" || r.IsRejected === "YES") m.failed++;
          if (r.IsOpened === "YES") m.opened++;
          if (r._contentClick) m.clicked++;
          out.set(k, m);
        }
        return out;
      };
      const distinct = (list, f) => new Set(list.map(f).filter((v) => v != null)).size;
      const uniques = new Map();
      for (const p of programs) {
        const mine = rows.filter((r) => r.SourceId === p);
        const ext = mine.filter((r) => !isInt(r));
        uniques.set(p, { people: distinct(mine, (r) => r.GsPersonId), accounts: distinct(mine, (r) => r.GsCompanyId), extPeople: distinct(ext, (r) => r.GsPersonId), extAccounts: distinct(ext, (r) => r.GsCompanyId) });
      }
      return { rows, byTemplate: tally((r) => [r.SourceId, r.EmailTemplateId, r.ExecutedDate.slice(0, 7), isInt(r) ? "internal" : "external"]), byAccount: tally((r) => [r.SourceId, r.GsCompanyId, r.ExecutedDate.slice(0, 7), isInt(r) ? "internal" : "external"]), uniques };
    })();
    const testSends = OT.rows.filter((r) => TEST.includes(r.GsCompanyId));
    const overlapSends = testSends.filter((r) => isInternal(r.LowerCaseEmailId));
    check("test accounts fixture: the two named companies have sends, and one of them also receives a send on the internal domain (the overlap the subtraction exists for)",
      testSends.length > 20 && overlapSends.length > 0 && new Set(testSends.map((r) => r.GsCompanyId)).size === 2);
    check("test accounts join the internal class, server-side: the template table equals a straight count where internal = the internal domain OR a test account (each send once, the overlap never twice), per program × template × month × class, all nine measures, clicks included",
      sameMap(factMap(T.facts.byTemplate, (r) => [r.programId, r.templateId, r.month, r.recipientClass]), OT.byTemplate) && T.facts.byTemplate.some((r) => r.recipientClass === "internal" && r.clicked > 0), diffMap(factMap(T.facts.byTemplate, (r) => [r.programId, r.templateId, r.month, r.recipientClass]), OT.byTemplate));
    const selected = T.facts.byAccount.filter((r) => r.bucket === "account");
    const want = new Map([...OT.byAccount].filter(([k]) => selected.some((r) => k === [r.programId, r.accountKey, r.month, r.recipientClass].join("|"))));
    check("…and so does the account table: a test account's rows are internal rows, and the table still sums to the program total", sameMap(factMap(selected, (r) => [r.programId, r.accountKey, r.month, r.recipientClass]), want) && T.reconciliation.ok && selected.some((r) => TEST.includes(r.accountKey) && r.recipientClass === "internal"));
    const win = T.facts.uniques.filter((r) => r.scope === "window");
    check("external distinct counts leave the test accounts out with NOT_IN on the company lookup (which keeps the sends with no company, as measured): external people and accounts per program equal a straight count over the sends that are neither internal nor a test account's",
      win.every((r) => { const o = OT.uniques.get(r.programId); return r.people === o.people && r.accounts === o.accounts && r.external.people === o.extPeople && r.external.accounts === o.extAccounts; }) &&
        rpRuns(withTests.argv).some((a) => flag(a, "--show-fields").includes("COUNT_DISTINCT") && flag(a, "--where-filters").includes('{"leftOperand":{"fieldName":"GsCompanyId"},"operator":"NOT_IN","rightOperand":{"value":["co-01","co-05"]}}')) &&
        win.some((r) => r.external.accounts < r.accounts), win.map((r) => [r.programId, r.external, OT.uniques.get(r.programId)]));
    const inCalls = rpRuns(withTests.argv).filter((a) => flag(a, "--where-filters").includes('"GsCompanyId"},"operator":"IN"'));
    check("the calls: one IN call per family and span for the test accounts, and one overlap call per internal domain (ENDS_WITH the domain AND IN the accounts); the ids are sorted and de-duplicated so the same set in any order is the same run; nothing names an address",
      inCalls.length >= 6 && inCalls.some((a) => !flag(a, "--where-filters").includes("ENDS_WITH")) && inCalls.some((a) => flag(a, "--where-filters").includes('"ENDS_WITH","rightOperand":{"value":"@acme.com"}')) &&
        inCalls.every((a) => flag(a, "--where-filters").includes('"value":["co-01","co-05"]')) && isDeepStrictEqual(T.meta.params.testAccounts, TEST) && isDeepStrictEqual(T.honesty.testAccounts, { accounts: 2, sent: testSends.length }), inCalls.length);
    const prevNone = copyOf((await pull({ kb: true, variant: { cutoff: "2026-08-16" }, raw: { today: "2026-08-15", pulledAt: "2026-08-15T09:00:00-07:00" } })).snapshot);
    const changed = (await pull({ kb: true, previous: prevNone, raw: { testAccounts: TEST }, phase: "plan" })).summary.estimate;
    const stepsToo = (await pull({ kb: true, raw: { testAccounts: TEST, stepDetail: true } })).snapshot;
    check("a change to the test accounts forces a full refresh and says so (they are a different class split); with step detail the step table is by domain alone and a caveat says why; without domains or test accounts nobody is internal",
      changed.mode === "full" && /test accounts changed/.test(changed.why) && stepsToo.caveats.some((c) => c.id === "test-accounts-not-on-steps" && c.detail.accounts === 2) && stepsToo.facts.byStep.length > 0 &&
        !T.caveats.some((c) => c.id === "test-accounts-not-on-steps") && (await pull({ raw: { internalDomains: [], testAccounts: TEST } })).snapshot.facts.byTemplate.some((r) => r.recipientClass === "internal"), changed.why);
  }

  // ══ Template content and the gap-fill (TPL-1, R14, R19) ═══════════════════
  {
    const MANIFEST = join(PLUGIN, "scripts", "manifest.mjs");
    const DESCRIBE_BATCH = join(PLUGIN, "scripts", "describe-batch.mjs");
    // A KB of its own: the gap-fill below writes into it.
    writeFiles(join(ROOT, "kb-gap"), kbFiles("acme-prod"));
    const KB_GAP = join(ROOT, "kb-gap", "acme-prod");
    const manifestPath = join(KB_GAP, "_manifest.json");
    const readManifest = () => JSON.parse(readFileSync(manifestPath, "utf8"));
    const tplKey = (id) => `${TEMPLATES_DOMAIN}/${id}`;
    const planned = (await pull({ kb: KB_GAP, phase: "plan" }));
    const est = planned.summary.estimate.templates;
    const readJson = (p) => JSON.parse(readFileSync(p, "utf8"));
    check("TPL-1 plan: the templates the selected programs reference (their sends over the window, and their designs) are read from one cheap tenant-wide call with the base reads, and judged against the KB: missing (no doc), behind (the doc predates the template's last send month), unread (a never-clicked template whose doc carries no link-tracking reading) — priced at one fetch each, and the pull makes no template call of its own",
      isDeepStrictEqual({ ...est, listFile: null, staleKeysFile: null, keysFile: null, seconds: 0, secondsEach: 0 }, { source: "kb", referenced: 8, designOnly: 1, inKb: 5, missing: 3, behind: 1, unread: 1, planned: 5, seconds: 0, secondsEach: 0, domain: TEMPLATES_DOMAIN, idField: "templateId", listFile: null, staleKeysFile: null, keysFile: null }) &&
        atDescribePace(5 * 3, est.seconds) && atDescribePace(3, est.secondsEach) &&
        planned.argv.filter((a) => a.includes("rp") && a.includes("run")).some((a) => a.join(" ").includes('"EmailTemplateId"')) && planned.argv.every((a) => !a.join(" ").includes("email template")), est);
    // F-507: the token's `fits` is the pull alone; `withProposals` prices the pull PLUS the re-documentation and the
    // gap-fill the plan proposes, and `afterPullSeconds` is what a gap-fill has to fit — on a login the pull just fits,
    // the proposals do not, and the skill's ask can say so before a budget is chosen.
    {
      const margin = resolveParams({}).tokenMarginSeconds;
      const e0 = planned.summary.estimate;
      // A token's life is whole seconds (the CLI prints it so); the plan's estimate carries tenths since the constants'
      // re-fit (bus F-627), so the 5 s to spare carry the fraction the round-up adds.
      const tight = (await pull({ kb: KB_GAP, phase: "plan", variant: { token: { state: "valid", seconds: Math.ceil(e0.thisRun.seconds) + margin + 5 } } }));
      const t = tight.summary.estimate;
      check("F-507 the plan prices the gap-fill with the pull: on a login the pull alone fits with 5 s to spare, token.fits is true, token.afterPullSeconds is 5 (and the round-up of a whole-second token), token.withProposals.seconds is the pull plus the knowledge-base re-documentation plus the template gap-fill, and token.withProposals.fits is false; on a roomy login both fit",
        t.token.fits === true && t.token.afterPullSeconds >= 5 && t.token.afterPullSeconds < 6 && Math.abs(t.token.withProposals.seconds - (t.thisRun.seconds + t.kb.refreshSeconds + t.templates.seconds)) < 0.01 && atDescribePace(15, t.templates.seconds) && t.token.withProposals.fits === false &&
          e0.token.fits === true && e0.token.withProposals.fits === true && e0.token.afterPullSeconds >= e0.token.withProposals.seconds - e0.thisRun.seconds, t.token);
    }
    check("TPL-1 plan: its inputs are written beside plan.json in the shapes email-report's gap-fill commands take — the missing ids as [{<idField>: id}] for manifest upsert-batch --partial, the keys to mark stale (the behind docs and the unread ones), and every key in fetch order (missing first) for describe-batch --keys-file; nothing is written to the KB",
      est.listFile.endsWith(TEMPLATE_GAP_LIST_FILE) && est.staleKeysFile.endsWith(TEMPLATE_GAP_STALE_FILE) && est.keysFile.endsWith(TEMPLATE_GAP_KEYS_FILE) &&
        isDeepStrictEqual(readJson(est.listFile), [{ templateId: "tpl-nps-reminder" }, { templateId: "tpl-promo" }, { templateId: "tpl-unlisted" }]) && isDeepStrictEqual(readJson(est.staleKeysFile), [tplKey("tpl-welcome"), tplKey("tpl-day7")]) &&
        isDeepStrictEqual(readJson(est.keysFile), ["tpl-nps-reminder", "tpl-promo", "tpl-unlisted", "tpl-welcome", "tpl-day7"].map(tplKey)) && !existsSync(join(KB_GAP, TEMPLATES_DOMAIN, "tpl-promo.md")) && readManifest().inventory[tplKey("tpl-promo")] === undefined,
      [readJson(est.listFile), readJson(est.staleKeysFile), readJson(est.keysFile)]);
    const kbCopy = readJson(join(planned.runDir, "kb-steps.json"));
    check("TPL-1: the run's KB copy holds the referenced templates' docs only (subject, body, variants, tokens, the capture and modified dates, the reading), the templates domain's folder and id field as the manifest records them, and the inputs it was read for",
      isDeepStrictEqual(Object.keys(kbCopy.templates).sort(), ["tpl-day7", "tpl-nps", "tpl-renew", "tpl-renew-b", "tpl-welcome"]) && isDeepStrictEqual(kbCopy.templatesDomain, { folder: TEMPLATES_DOMAIN, idField: "templateId", documentedInManifest: ["tpl-day7", "tpl-nps", "tpl-renew", "tpl-renew-b", "tpl-welcome"] }) &&
        isDeepStrictEqual(Object.keys(kbCopy.templates["tpl-nps"]).sort(), ["body", "bodyIncluded", "docPath", "lastVerified", "linkTracking", "modified", "subject", "title", "tokens", "variants"]) && kbCopy.templates["tpl-nps"].subject === "How is ${subj::gs-prod} working for you?" &&
        kbCopy.templates["tpl-day7"].linkTracking === null && kbCopy.templates["tpl-nps"].linkTracking.reading === "tracked-link-present" && isDeepStrictEqual(kbCopy.inputs.templateIds, ["tpl-day7", "tpl-nps", "tpl-promo", "tpl-renew", "tpl-renew-b", "tpl-unlisted", "tpl-welcome"]), [Object.keys(kbCopy.templates), kbCopy.templatesDomain, kbCopy.inputs]);
    // The sanctioned path, through the real scripts: register the missing ones, mark the stale ones, describe-batch
    // --keys-file within a budget, twice.
    const run = (script, args) => {
      const r = runNode(script, args, { env: { ...process.env, FAKE_STATE: join(ROOT, "fake-state-gap") } });
      let json = null;
      try { json = JSON.parse(r.stdout); } catch { /* asserted below */ }
      return { code: r.status, json, stderr: r.stderr };
    };
    mkdirSync(join(ROOT, "fake-state-gap"), { recursive: true });
    const reg = run(MANIFEST, ["upsert-batch", "--manifest", manifestPath, "--domain", TEMPLATES_DOMAIN, "--file", est.listFile, "--id-field", est.idField, "--partial"]);
    const marked = run(MANIFEST, ["mark", "--manifest", manifestPath, "--keys-file", est.staleKeysFile, "--status", "stale"]);
    const GAP_IDS = ["tpl-nps-reminder", "tpl-promo", "tpl-unlisted", "tpl-welcome", "tpl-day7"];
    const batchArgs = ["--manifest", manifestPath, "--domain", TEMPLATES_DOMAIN, "--command", "gs-admin --json jo email template --id {id}", "--doc-mode", "template", "--out-dir", join(KB_GAP, TEMPLATES_DOMAIN), "--keys-file", est.keysFile, "--limit", "3", "--bin", FAKE];
    const first = run(DESCRIBE_BATCH, batchArgs);
    const docsAfterFirst = GAP_IDS.filter((id) => readManifest().inventory[tplKey(id)]?.status === "documented" && readManifest().inventory[tplKey(id)].last_verified > "2026-09-15");
    const second = run(DESCRIBE_BATCH, batchArgs);
    const inv = readManifest().inventory;
    check("TPL-1 gap-fill: the sanctioned commands over the plan's files — upsert-batch --partial registers the missing templates (the design-only one included), mark --keys-file marks the behind and unread docs stale, describe-batch --keys-file --limit 3 lands three docs and reports more remaining, and a second invocation lands the rest — so every gap-filled template is in the KB with a fresh capture date; the template call is describe-batch's, through the stand-in CLI",
      reg.code === 0 && marked.code === 0 && first.code === 0 && first.json?.moreRemaining === true && docsAfterFirst.length === 3 && second.code === 0 && second.json?.moreRemaining === false &&
        GAP_IDS.every((id) => inv[tplKey(id)]?.status === "documented" && inv[tplKey(id)].last_verified > "2026-09-15" && existsSync(join(KB_GAP, TEMPLATES_DOMAIN, `${id}.md`))) &&
        readFileSync(join(KB_GAP, TEMPLATES_DOMAIN, "tpl-day7.md"), "utf8").includes("- linkTracking: unreadable") && readFileSync(join(KB_GAP, TEMPLATES_DOMAIN, "tpl-promo.md"), "utf8").includes("- linkTracking: tracked-link-present") &&
        templateFetches(join(ROOT, "fake-state-gap")).length === 5,
      [reg.stderr?.slice(-300), marked.stderr?.slice(-300), first.json ?? first.stderr?.slice(-400), second.json ?? second.stderr?.slice(-400), docsAfterFirst]);
    // The plan re-issued unchanged over the same run directory reads the moved KB again; the gap is closed.
    const replanned = (await pull({ kb: KB_GAP, phase: "plan", runDir: planned.runDir }));
    const est2 = replanned.summary.estimate.templates;
    check("TPL-1: the plan re-issued over the same run directory after the gap-fill reads the moved KB again (its stamp moved): no template missing, behind or unread, nothing planned, no file path",
      isDeepStrictEqual({ ...est2, secondsEach: 0 }, { source: "kb", referenced: 8, designOnly: 1, inKb: 8, missing: 0, behind: 0, unread: 0, planned: 0, seconds: 0, secondsEach: 0, domain: TEMPLATES_DOMAIN, idField: "templateId", listFile: null, staleKeysFile: null, keysFile: null }) && atDescribePace(3, est2.secondsEach), est2);
    const filled = (await pull({ kb: KB_GAP, runDir: planned.runDir }));
    const F = filled.snapshot;
    const tpl = (id) => F.dimensions.templates.find((t) => t.id === id);
    check("TPL-1: the run then carries content for every referenced template — the gap-filled ones included — with the link-tracking reading from the KB doc deciding each never-clicked template (tpl-day7's re-read reads unreadable: unknown; tpl-nps tracked at 0), a clicked template tracked whatever its doc says, and the marker and honesty counts say the KB is the source with nothing missing",
      F.dimensions.templates.every((t) => t.content && t.content.source === "kb") && isDeepStrictEqual(templateAvailability(F), { pulled: true, reason: null, content: true, source: "kb" }) && isDeepStrictEqual(F.honesty.templates, { referenced: 7, withContent: 7, missing: 0, behind: 0, unreadLinks: 0, source: "kb" }) &&
        clickAvailability(F, "tpl-day7").state === "unknown" && clickAvailability(F, "tpl-day7").evidence.linkSettings.reading === "unreadable" && isDeepStrictEqual(readClicked(F, F.facts.byTemplate.find((r) => r.templateId === "tpl-nps")), { state: "tracked", value: 0 }) &&
        clickAvailability(F, "tpl-welcome").state === "tracked" && clickAvailability(F, "tpl-welcome").evidence.linkSettings.reading === "links-none-tracked" && clickAvailability(F, "tpl-promo").state === "tracked" && clickAvailability(F, "tpl-unlisted").state === "tracked" &&
        !F.caveats.some((c) => ["template-content-missing", "template-content-behind", "template-link-readings-missing"].includes(c.id)) && F.caveats.some((c) => c.id === "template-content-current" && c.detail.templates === 7) && filled.argv.every((a) => !a.join(" ").includes("email template")),
      [F.honesty.templates, F.caveats.map((c) => c.id), Object.fromEntries(F.dimensions.templates.map((t) => [t.id, clickAvailability(F, t.id).state]))]);
    check("TPL-1: only rendered plain text reaches the snapshot, never a template's HTML: the welcome template's empty plain text was derived from its HTML with the script and the remote image stripped, and no page-breaking tag, script text or image host is anywhere in the snapshot",
      tpl("tpl-welcome").content.body === "Welcome to Acme!\nStart here: the getting-started guide" && tpl("tpl-welcome").content.variants.length === 1 && tpl("tpl-welcome").content.variants[0].name === "Variant B" && tpl("tpl-welcome").content.variants[0].subject === "Welcome aboard" &&
        !/<script|<img|cdn\.example\.com|alert\(1\)|&lt;p&gt;/.test(JSON.stringify({ ...F, dimensions: { ...F.dimensions, templates: F.dimensions.templates.filter((t) => t.id !== "tpl-day7") } })), tpl("tpl-welcome").content);
    // Over the static KB (base pull): the gap stands, and the content of the documented templates is as the docs hold it.
    const base = (await pull({ kb: true }));
    const B = base.snapshot;
    const tb = (id) => B.dimensions.templates.find((t) => t.id === id);
    check("TPL-1 reduce over a KB with gaps: the templates the sends reference carry their last send month and, where the KB has a doc, the content — subject and body with tokens rendered as their field labels (the template's own metadata), the capture day, the modified day and the \"edited after last send\" flag at month grain: after (true), before (false), inside the month or unknown (null) — null content where the KB has no doc",
      tb("tpl-nps").lastSendMonth === "2026-07" && tb("tpl-nps").content.subject === "How is {Product Name} working for you?" && tb("tpl-nps").content.body.includes("Tell us how {Product Name} is working") && tb("tpl-nps").content.asOf === "2026-09-01" && tb("tpl-nps").content.modified === "2026-08-10" && tb("tpl-nps").content.editedAfterLastSend === true &&
        tb("tpl-renew").content.editedAfterLastSend === false && tb("tpl-renew").content.modified === "2026-02-01" && tb("tpl-renew-b").content.editedAfterLastSend === null && tb("tpl-renew-b").content.modified === "2026-09-05" && tb("tpl-welcome").content.editedAfterLastSend === false && tb("tpl-welcome").content.asOf === "2026-08-20" && tb("tpl-welcome").lastSendMonth === "2026-09" &&
        tb("tpl-promo").content === null && tb("tpl-promo").lastSendMonth === "2025-12" && tb("tpl-unlisted").content === null && tb("tpl-day7").content.body.includes("<script>alert(1)</script>") && tb("tpl-day7").content.body.includes("${unresolved::token}") && tb("tpl-day7").content.bodyIncluded === true &&
        isDeepStrictEqual(Object.keys(tb("tpl-nps").content).sort(), ["asOf", "body", "bodyIncluded", "editedAfterLastSend", "modified", "source", "subject", "variants"]) && isDeepStrictEqual(Object.keys(tb("tpl-nps")).sort(), ["content", "id", "lastSendMonth", "name", "uses"]),
      B.dimensions.templates.map((t) => [t.id, t.lastSendMonth, t.content && { subject: t.content.subject, asOf: t.content.asOf, modified: t.content.modified, flag: t.content.editedAfterLastSend }]));
    check("TPL-1 reduce over a KB with gaps: honesty counts the gap by THIS pull's click history, the marker says the KB is the source, and the four caveats ride: the text is current as of the oldest doc, the missing templates with the keys file the plan wrote, the behind doc, the never-clicked doc with no reading",
      isDeepStrictEqual(B.honesty.templates, { referenced: 7, withContent: 5, missing: 2, behind: 1, unreadLinks: 1, source: "kb" }) && isDeepStrictEqual(templateAvailability(B), { pulled: true, reason: null, content: true, source: "kb" }) &&
        isDeepStrictEqual(B.caveats.find((c) => c.id === "template-content-current").detail, { templates: 5, oldest: "2026-08-20" }) && isDeepStrictEqual(B.caveats.find((c) => c.id === "template-content-missing").detail, { missing: 2, referenced: 7, keysFile: TEMPLATE_GAP_KEYS_FILE, seconds: 6 }) &&
        B.caveats.find((c) => c.id === "template-content-behind").detail.behind === 1 && B.caveats.find((c) => c.id === "template-link-readings-missing").detail.count === 1 && /gap-fill/.test(caveatText("template-content-missing", { missing: 2, referenced: 7 })) && /CURRENT text/.test(caveatText("template-content-current", { oldest: "2026-08-20" })),
      [B.honesty.templates, B.caveats.filter((c) => c.id.startsWith("template-"))]);
    const noKb = (await pull({})).snapshot;
    check("TPL-1: a pull made without a KB holds no content and says so (no-kb); the content, the marker and the honesty counts are additive on T-10 (a snapshot made before them reads as templates-not-pulled through the read floor); the --link-settings file still overrides the KB's reading per template",
      noKb.dimensions.templates.every((t) => t.content === null && "lastSendMonth" in t) && isDeepStrictEqual(templateAvailability(noKb), { pulled: false, reason: "no-kb", content: false, source: null }) && isDeepStrictEqual(noKb.honesty.templates, { referenced: 7, withContent: 0, missing: 7, behind: 0, unreadLinks: 0, source: "none" }) &&
        !noKb.caveats.some((c) => c.id.startsWith("template-")) && isDeepStrictEqual(templateAvailability(/** @type {*} */ ({ meta: {} })), { pulled: false, reason: "templates-not-pulled", content: false, source: null }) &&
        clickAvailability(reduceEngagement(loadRun(base.runDir, { linkSettings: { "tpl-renew": { reading: "tracked-link-present", asOf: "2026-09-10" } } })), "tpl-renew").state === "tracked" && clickAvailability(reduceEngagement(loadRun(base.runDir, { linkSettings: { "tpl-renew": { reading: "tracked-link-present", asOf: "2026-09-10" } } })), "tpl-renew").evidence.linkSettings.asOf === "2026-09-10",
      [noKb.honesty.templates, templateAvailability(noKb)]);
    // R19: the reading, read from the payload by doc-lib with the engine's link rules — the three readings, and nothing else.
    const readings = Object.fromEntries(Object.keys(templatePayload("tpl-nps") ? { "tpl-nps": 1, "tpl-renew": 1, "tpl-renew-b": 1, "tpl-welcome": 1, "tpl-day7": 1, "tpl-promo": 1, "tpl-unlisted": 1, "tpl-blast": 1 } : {}).map((id) => [id, readLinkTracking(templatePayload(id), NON_CONTENT_LINK_RULES)]));
    check("R19 readings: only a link-map entry present in the current content counts (a stale flagged entry is ignored), the unsubscribe link is left out, a tracked content link reads tracked-link-present, content links with none tracked read links-none-tracked, no entry or none present reads unreadable; the HTML is decoded before the links are looked for; the rules are the engine's, passed in, and the readings are exactly the engine's three",
      isDeepStrictEqual(readings["tpl-nps"], { reading: "tracked-link-present", entries: 3, present: 1, tracked: 1, system: 1, stale: 1 }) && isDeepStrictEqual(readings["tpl-renew"], { reading: "links-none-tracked", entries: 2, present: 2, tracked: 0, system: 0, stale: 0 }) && readings["tpl-renew-b"].reading === "links-none-tracked" &&
        isDeepStrictEqual(readings["tpl-welcome"], { reading: "links-none-tracked", entries: 1, present: 1, tracked: 0, system: 0, stale: 0 }) && isDeepStrictEqual(readings["tpl-day7"], { reading: "unreadable", entries: 0, present: 0, tracked: 0, system: 0, stale: 0 }) && readings["tpl-promo"].reading === "tracked-link-present" && readings["tpl-blast"].reading === "unreadable" &&
        Object.values(readings).every((r) => LINK_READINGS.includes(r.reading)) && (() => { try { /** @type {any} */ (readLinkTracking)(templatePayload("tpl-nps")); return false; } catch (e) { return /linkRules/.test(e.message); } })() && isDeepStrictEqual([...LINK_READINGS], ["tracked-link-present", "links-none-tracked", "unreadable"]),
      readings);
    // The pure pieces, on their own.
    const lastSend = new Map([["a", "2026-07"], ["b", "2026-09"], ["c", null]]);
    const docs = { a: { lastVerified: "2026-08-01T00:00:00.000Z", linkTracking: null }, b: { lastVerified: "2026-08-20T00:00:00.000Z", linkTracking: { reading: "unreadable" } }, c: { lastVerified: null, linkTracking: null }, d: { lastVerified: "2026-09-10T00:00:00.000Z", linkTracking: null } };
    check("templateGap: missing before behind before unread; a doc captured before the last send month's first day is behind; a doc with no capture date (an orphan, no inventory entry) is missing, so it is registered and described rather than marked (mark refuses a key with no entry); a behind doc is not also unread; a never-clicked template with a reading is neither; a clicked one is never unread",
      isDeepStrictEqual(templateGap({ referenced: ["a", "b", "c", "d", "e"], lastSend, templates: docs, clicked: new Set(["a"]) }), { missing: ["c", "e"], behind: ["b"], unread: ["d"] }) &&
        isDeepStrictEqual(templateGap({ referenced: ["a", "b"], lastSend, templates: docs, clicked: new Set() }), { missing: [], behind: ["b"], unread: ["a"] }) && isDeepStrictEqual(templateGap({ referenced: ["c"], lastSend: new Map([["c", "2026-09"]]), templates: docs, clicked: new Set() }), { missing: ["c"], behind: [], unread: [] }) &&
        isDeepStrictEqual(templateGap({ referenced: ["x"], lastSend: new Map(), templates: null, clicked: new Set() }), { missing: ["x"], behind: [], unread: [] }));
    check("templateContentOf: tokens render through jo-report's renderer with the doc's own metadata (an unresolvable one stays raw), the days come from the doc's dates, and the flag is null with no modified date or no last send",
      isDeepStrictEqual(templateContentOf({ subject: "Hi ${subj::k}", body: "Body ${subj::k} and ${other::z}", bodyIncluded: true, variants: [{ name: "V", subject: null, body: "v ${subj::k}" }], tokens: [{ tokenKey: "subj::k", displayName: "Name" }], lastVerified: "2026-09-01T00:00:00.000Z", modified: "2026-09-20 10:00:00 UTC" }, "2026-08"), { subject: "Hi {Name}", body: "Body {Name} and ${other::z}", bodyIncluded: true, variants: [{ name: "V", subject: null, body: "v {Name}" }], asOf: "2026-09-01", modified: "2026-09-20", editedAfterLastSend: true, source: "kb" }) &&
        templateContentOf({ subject: "s", body: "", bodyIncluded: false, variants: [], tokens: null, lastVerified: null, modified: null }, "2026-08").editedAfterLastSend === null && templateContentOf({ subject: "s", body: "b", bodyIncluded: true, variants: [], tokens: null, lastVerified: null, modified: "2026-01-01 00:00:00 UTC" }, null).editedAfterLastSend === null && templateContentOf(null, "2026-08") === null);
    const ref = templatesReferenced([{ family: "template-months", cls: "all", rows: [{ email_log_v2_SourceId: { v: "p-onboard" }, email_log_v2_EmailTemplateId: { v: "tpl-welcome" }, summarize_month_of_email_log_v2_ExecutedDate: { k: "2026-05-01" }, count_of_email_log_v2_Gsid: { v: 3 } }, { email_log_v2_SourceId: { v: "p-onboard" }, email_log_v2_EmailTemplateId: { v: "tpl-welcome" }, summarize_month_of_email_log_v2_ExecutedDate: { k: "2026-07-01" }, count_of_email_log_v2_Gsid: { v: 1 } }, { email_log_v2_SourceId: { v: "p-gone" }, email_log_v2_EmailTemplateId: { v: "tpl-gone" }, summarize_month_of_email_log_v2_ExecutedDate: { k: "2026-07-01" }, count_of_email_log_v2_Gsid: { v: 1 } }, { email_log_v2_SourceId: { v: "p-onboard" }, summarize_month_of_email_log_v2_ExecutedDate: { k: "2026-07-01" }, count_of_email_log_v2_Gsid: { v: 2 } }, { email_log_v2_SourceId: { v: "p-onboard" }, email_log_v2_EmailTemplateId: { v: "tpl-old" }, summarize_month_of_email_log_v2_ExecutedDate: { k: "2024-01-01" }, count_of_email_log_v2_Gsid: { v: 2 } }] }], new Map([["p-onboard", {}]]), ["2026-05", "2026-06", "2026-07"]);
    check("templatesReferenced: the selected programs' rows over the window only, a send with no template id left out, and the latest month with a send per template", isDeepStrictEqual(ref.referenced, ["tpl-welcome"]) && ref.lastSend.get("tpl-welcome") === "2026-07", [ref.referenced, [...ref.lastSend]]);
    // F-592: a doc moved aside by hand while its manifest entry still says documented. The plan counts it missing
    // (no doc) AND puts its key on the mark-stale list, so the sanctioned commands re-document it; before the fix
    // the register step kept it documented and the fetch selected nothing (calls 0). Judge: the doc is back on disk
    // and its entry re-verified, through the real manifest and describe-batch scripts.
    {
      const npsDoc = join(KB_GAP, TEMPLATES_DOMAIN, "tpl-nps.md");
      const aside = join(ROOT, "tpl-nps.md.aside");
      check("F-592 set-up: after the gap-fill tpl-nps is documented with its doc on disk", existsSync(npsDoc) && readManifest().inventory[tplKey("tpl-nps")]?.status === "documented", readManifest().inventory[tplKey("tpl-nps")]);
      renameSync(npsDoc, aside);
      const p592 = (await pull({ kb: KB_GAP, phase: "plan" }));
      const e592 = p592.summary.estimate.templates;
      check("F-592 plan: the doc-less documented template is missing and planned, registered, AND on the mark-stale list; the run's KB copy names it as held documented",
        e592.missing === 1 && e592.planned === 1 && isDeepStrictEqual(readJson(e592.listFile), [{ templateId: "tpl-nps" }]) && isDeepStrictEqual(readJson(e592.staleKeysFile), [tplKey("tpl-nps")]) &&
          isDeepStrictEqual(readJson(e592.keysFile), [tplKey("tpl-nps")]) && readJson(join(p592.runDir, "kb-steps.json")).templatesDomain.documentedInManifest.includes("tpl-nps"),
        [e592, e592.staleKeysFile && readJson(e592.staleKeysFile)]);
      // The review's cache case: the run's kb-steps.json as a 0.60.0 plan wrote it (no documentedInManifest), the
      // manifest unchanged so its stamp still matches. Re-planned over the same run directory, the copy is read again
      // rather than reused, and the held template is still on the mark-stale list.
      {
        const kbFile = join(p592.runDir, "kb-steps.json");
        const old = readJson(kbFile);
        delete old.templatesDomain.documentedInManifest;
        writeFileSync(kbFile, JSON.stringify(old));
        const again = (await pull({ kb: KB_GAP, phase: "plan", runDir: p592.runDir })).summary.estimate.templates;
        check("F-592 cache: a kb-steps copy without documentedInManifest (an older plugin's) is re-read, not reused — the held template stays on the mark-stale list",
          again.staleKeysFile !== null && isDeepStrictEqual(readJson(again.staleKeysFile), [tplKey("tpl-nps")]) && Array.isArray(readJson(kbFile).templatesDomain.documentedInManifest),
          [again, again.staleKeysFile && readJson(again.staleKeysFile)]);
      }
      const callsBefore = readFileSync(join(ROOT, "fake-state-gap", "argv.jsonl"), "utf8").split("\n").filter(Boolean).length;
      const reg592 = run(MANIFEST, ["upsert-batch", "--manifest", manifestPath, "--domain", TEMPLATES_DOMAIN, "--file", e592.listFile, "--id-field", e592.idField, "--partial"]);
      const mark592 = run(MANIFEST, ["mark", "--manifest", manifestPath, "--keys-file", e592.staleKeysFile, "--status", "stale"]);
      const fill592 = run(DESCRIBE_BATCH, ["--manifest", manifestPath, "--domain", TEMPLATES_DOMAIN, "--command", "gs-admin --json jo email template --id {id}", "--doc-mode", "template", "--out-dir", join(KB_GAP, TEMPLATES_DOMAIN), "--keys-file", e592.keysFile, "--limit", "50", "--bin", FAKE]);
      const calls592 = templateFetches(join(ROOT, "fake-state-gap"), callsBefore);
      check("F-592 gap-fill: register, mark stale, fetch — one describe of tpl-nps, its doc back on disk, its entry documented again",
        reg592.code === 0 && mark592.code === 0 && fill592.code === 0 && Number(fill592.json?.documented) === 1 && calls592.length === 1 && calls592[0].includes("--id tpl-nps") &&
          existsSync(npsDoc) && readManifest().inventory[tplKey("tpl-nps")]?.status === "documented",
        [reg592.stderr?.slice(-300), mark592.stderr?.slice(-300), fill592.json ?? fill592.stderr?.slice(-300), calls592]);
    }
  }

  // ══ The account timeline (ACC-1): one account by day, over the same fictional tenant ══
  // The oracle counts the tenant's own rows for the account (no query, no reducer); the timeline must equal it.
  {
    const TL_GOLDEN = join(HERE, "fixtures", "engagement", "timeline-acme.json");
    const pullAccount = async ({ variant = {}, raw = {}, faults = [], kb = true, runDir = null, against = null, now = undefined } = {}) => {
      const tenant = buildTenant(variant);
      const dir = runDir ?? join(ROOT, `acct-${++runSeq}`);
      const argv = [];
      const counts = {};
      const transport = {
        name: "fake", concurrency: 1,
        run(req) {
          argv.push(req.argv);
          const r = applyFaults(faults, counts, req.argv) ?? answer(req.argv, tenant);
          return { ok: r.status === 0, status: r.status, stdout: r.stdout, stderr: r.stderr ?? "", timedOut: false, ms: 0 };
        },
      };
      const params = resolveAccountParams({ today: TODAY, pulledAt: PULLED_AT, internalDomains: ["acme.com"], ...raw });
      mkdirSync(dir, { recursive: true });
      if (!existsSync(join(dir, "run.json"))) writeFileSync(join(dir, "run.json"), JSON.stringify({ params }));
      let summary = null;
      let error = null;
      try {
        summary = await fetchEngagement({ params, runDir: dir, transport, gate: GATE, kbDir: kb === true ? KB_DIR : kb || null, phase: "all", now });
      } catch (e) {
        error = e;
      }
      const timeline = summary?.status === "ok" && summary.resolution?.status === "resolved" ? reduceAccountTimeline(loadAccountRun(dir, { against, cliVersion: "fixture", pluginVersion: "fixture" })) : null;
      return { tenant, params, summary, error, timeline, argv, runDir: dir };
    };
    const MEASURE_OF = { sent: () => true, delivered: (r) => r.IsSent === "YES" && r.IsBounced !== "YES", bounced: (r) => r.IsBounced === "YES", rejected: (r) => r.IsRejected === "YES", unsubscribed: (r) => r.IsUnsubscribed === "YES", spamComplaints: (r) => r.IsSpam === "YES", failed: (r) => r.IsBounced === "YES" || r.IsRejected === "YES", opened: (r) => r.IsOpened === "YES" };
    const rowKey = (r) => JSON.stringify([r.day ?? "", r.programId, String(r.templateId), r.recipientClass]);
    const order = (rows) => [...rows].sort((a, b) => (rowKey(a) < rowKey(b) ? -1 : rowKey(a) > rowKey(b) ? 1 : 0));
    const inWindow = (r, w) => r.ExecutedDate.slice(0, 10) >= w.start && r.ExecutedDate.slice(0, 10) < w.endExclusive;
    const jo = (r) => r.Source === "Advanced Outreach" && r.AddressType === "To";
    /** The account's rows, counted straight: program × template × day × class, a deleted program's left out. */
    const oracleTimeline = (tenant, key, w, { testAccount = false, domains = ["acme.com"] } = {}) => {
      const out = new Map();
      for (const r of tenant.tables.email_log_v2) {
        if (r.GsCompanyId !== key || !jo(r) || !inWindow(r, w) || !tenant.describable.has(r.SourceId)) continue;
        const cls = testAccount || domains.some((d) => r.LowerCaseEmailId.endsWith(`@${d}`)) ? "internal" : "external";
        const k = JSON.stringify([r.SourceId, r.EmailTemplateId, r.ExecutedDate.slice(0, 10), cls]);
        if (!out.has(k)) out.set(k, { programId: r.SourceId, templateId: r.EmailTemplateId, day: r.ExecutedDate.slice(0, 10), recipientClass: cls, ...Object.fromEntries(Object.keys(MEASURE_OF).map((m) => [m, 0])) });
        for (const [m, is] of Object.entries(MEASURE_OF)) if (is(r)) out.get(k)[m]++;
      }
      return order([...out.values()]);
    };
    /** Every recipient of the given programs over the window, by class, counted straight. */
    const oracleTenant = (tenant, programs, w, { domains = ["acme.com"], testAccounts = [] } = {}) => {
      const out = new Map();
      for (const r of tenant.tables.email_log_v2) {
        if (!programs.has(r.SourceId) || !jo(r) || !inWindow(r, w)) continue;
        const cls = testAccounts.includes(r.GsCompanyId) || domains.some((d) => r.LowerCaseEmailId.endsWith(`@${d}`)) ? "internal" : "external";
        const k = JSON.stringify([r.SourceId, cls]);
        if (!out.has(k)) out.set(k, { programId: r.SourceId, recipientClass: cls, ...Object.fromEntries(Object.keys(MEASURE_OF).map((m) => [m, 0])) });
        for (const [m, is] of Object.entries(MEASURE_OF)) if (is(r)) out.get(k)[m]++;
      }
      return [...out.values()].sort((a, b) => a.programId.localeCompare(b.programId, "en") || a.recipientClass.localeCompare(b.recipientClass, "en"));
    };
    const byPair = (rows) => [...rows].sort((a, b) => a.programId.localeCompare(b.programId, "en") || a.recipientClass.localeCompare(b.recipientClass, "en"));
    const rpArgs = (argv) => argv.filter((a) => a[1] === "rp" && a[2] === "run");
    const objectOf = (a) => a[a.indexOf("--object") + 1];
    const whereOf = (a) => (a.includes("--where-filters") ? JSON.parse(a[a.indexOf("--where-filters") + 1]).conditions : []);

    const one = (await pullAccount({ raw: { account: { name: "Acme Customer 01" } } }));
    const w = one.params.window;
    check("ACC-1 the account is found by its exact name: one call on the company object by Name EQ, then its sends by program, email and day, equal to a straight count of the tenant's rows for that account (the internal class by domain)",
      one.summary?.resolution?.status === "resolved" && one.summary.resolution.match === "EQ" && one.timeline?.dimensions.account.key === "co-01" &&
        rpArgs(one.argv).filter((a) => objectOf(a) === "company").length === 1 && whereOf(rpArgs(one.argv).find((a) => objectOf(a) === "company")).some((c) => c.leftOperand.fieldName === "Name" && c.operator === "EQ" && c.rightOperand.value === "Acme Customer 01") &&
        isDeepStrictEqual(order(one.timeline.facts.accountTimeline), oracleTimeline(one.tenant, "co-01", w)) && one.timeline.facts.accountTimeline.some((r) => r.recipientClass === "internal") && one.timeline.facts.accountTimeline.some((r) => r.recipientClass === "external"),
      [one.summary?.resolution, one.error?.message]);
    const progs = new Set(one.timeline?.dimensions.programs.map((p) => p.id) ?? []);
    check("ACC-1 the comparison is every recipient of the same programs over the same days, by class, equal to a straight count (and only those programs)",
      progs.size > 1 && isDeepStrictEqual(byPair(one.timeline.facts.tenantByProgram), oracleTenant(one.tenant, progs, w)));
    check("ACC-1 the lookback: 90 days unless asked, counted back from the pull's day inclusive; months by the calendar; at most 24 months; anything else refused",
      isDeepStrictEqual(parseLast("90d", "2026-09-15"), { last: "90 days", days: 90, start: "2026-06-18", end: "2026-09-15", endExclusive: "2026-09-16" }) && isDeepStrictEqual(w, parseLast("90d", TODAY)) &&
        parseLast("3m", "2026-09-15")?.start === "2026-06-16" && parseLast("1d", "2026-09-15")?.start === "2026-09-15" && parseLast("24m", "2026-09-15")?.start === "2024-09-16" &&
        [parseLast("25m", "2026-09-15"), parseLast("731d", "2026-09-15"), parseLast("0d", "2026-09-15"), parseLast("90", "2026-09-15"), parseLast("abc", "2026-09-15")].every((x) => x === null) &&
        throwsMsg(() => resolveAccountParams({ today: TODAY, account: { name: "x" }, last: "25m" }), /at most 24 months/) && throwsMsg(() => resolveAccountParams({ today: TODAY, account: {} }), /one of the two/) &&
        throwsMsg(() => resolveAccountParams({ today: TODAY, account: { id: "co-01", name: "x" } }), /one of the two/) && throwsMsg(() => resolveAccountParams({ today: TODAY, account: { id: "co 01;rm" } }), /--account-id takes a company GSID/) && throwsMsg(() => resolveAccountParams({ today: TODAY, account: { id: "--kb" } }), /--account-id takes a company GSID/));
    // A name two companies share (a duplicate record): a pick list, never a guess.
    const twin = (await pullAccount({ raw: { account: { name: DUPLICATE_NAME } } }));
    const co05 = oracleTimeline(twin.tenant, "co-05", w).reduce((n, r) => n + r.sent, 0);
    check("ACC-1 a name several accounts share is a pick list, never a guess: nothing about the account is pulled, and each candidate comes with its GSID and its sends over the same days",
      twin.summary?.status === "ok" && twin.summary.resolution?.status === "pick" && twin.summary.resolution.match === "EQ" && twin.timeline === null &&
        isDeepStrictEqual(twin.summary.resolution.candidates, [{ key: "co-05", name: DUPLICATE_NAME, sent: co05 }, { key: "co-13", name: DUPLICATE_NAME, sent: 0 }]) && co05 > 0 &&
        !rpArgs(twin.argv).some((a) => whereOf(a).some((c) => c.leftOperand.fieldName === "GsCompanyId" && c.operator === "EQ")) && /2 accounts are named/.test(accountResolutionText(twin.summary.resolution) ?? ""),
      twin.summary?.resolution);
    const near = (await pullAccount({ raw: { account: { name: "Dormant" } } }));
    check("ACC-1 a name no account has exactly is looked up again by CONTAINS, and even ONE match there is a pick list, not the account",
      near.summary?.resolution?.status === "pick" && near.summary.resolution.match === "CONTAINS" && isDeepStrictEqual(near.summary.resolution.candidates.map((c) => c.key), [QUIET_ACCOUNT.Gsid]) &&
        rpArgs(near.argv).filter((a) => objectOf(a) === "company").map((a) => whereOf(a)[0].operator).join() === "EQ,CONTAINS" && /no account is named exactly/.test(accountResolutionText(near.summary.resolution) ?? ""), near.summary?.resolution);
    const nobody = (await pullAccount({ raw: { account: { name: "Nobody Here" } } }));
    const noId = (await pullAccount({ raw: { account: { id: "co-99" } } }));
    check("ACC-1 an account that does not exist is said, by name and by GSID, and nothing is pulled",
      nobody.summary?.resolution?.status === "not-found" && noId.summary?.resolution?.status === "not-found" && noId.summary.resolution.by === "id" && rpArgs(noId.argv).every((a) => objectOf(a) === "company") && /no account has the GSID co-99/.test(accountResolutionText(noId.summary.resolution) ?? ""));
    const quiet = (await pullAccount({ raw: { account: { id: QUIET_ACCOUNT.Gsid } } }));
    check("ACC-1 an account with no sends in the window: a timeline with no rows and no programs, its checks hold over nothing, and no comparison call is made (there is no program to compare)",
      quiet.timeline !== null && quiet.timeline.facts.accountTimeline.length === 0 && quiet.timeline.dimensions.programs.length === 0 && quiet.timeline.facts.tenantByProgram.length === 0 && quiet.timeline.reconciliation.ok === true &&
        !rpArgs(quiet.argv).some((a) => a.join(" ").includes('"operator":"IN"') && objectOf(a) === "email_log_v2" && whereOf(a).some((c) => c.leftOperand.fieldName === "SourceId")), quiet.timeline?.reconciliation);
    // The class toggle: the account named as a test account is internal whole.
    const test = (await pullAccount({ raw: { account: { id: "co-01" }, testAccounts: ["co-01"] } }));
    check("ACC-1 an account named as a test account is internal whole: every row of it is internal, no domain call is made for it, the comparison's test classes are read (IN and the overlap with each domain), and a caveat says so",
      test.timeline?.dimensions.account.testAccount === true && isDeepStrictEqual(order(test.timeline.facts.accountTimeline), oracleTimeline(test.tenant, "co-01", w, { testAccount: true })) && test.timeline.facts.accountTimeline.every((r) => r.recipientClass === "internal") &&
        rpArgs(test.argv).filter((a) => whereOf(a).some((c) => c.leftOperand.fieldName === "GsCompanyId" && c.operator === "EQ")).length === 1 &&
        isDeepStrictEqual(byPair(test.timeline.facts.tenantByProgram), oracleTenant(test.tenant, new Set(test.timeline.dimensions.programs.map((p) => p.id)), w, { testAccounts: ["co-01"] })) &&
        test.timeline.caveats.some((c) => c.id === "timeline-test-account"));
    const noDomain = (await pullAccount({ raw: { account: { id: "co-01" }, internalDomains: [] } }));
    check("ACC-1 with no internal domain named every row is external and a caveat says the classes are not configured",
      noDomain.timeline?.facts.accountTimeline.every((r) => r.recipientClass === "external") && noDomain.timeline.caveats.some((c) => c.id === "recipient-class-not-configured") &&
        isDeepStrictEqual(order(noDomain.timeline.facts.accountTimeline), oracleTimeline(noDomain.tenant, "co-01", w, { domains: [] })));
    const year = (await pullAccount({ raw: { account: { id: "co-01" }, last: "12m" } }));
    const goneSent = year.tenant.tables.email_log_v2.filter((r) => r.GsCompanyId === "co-01" && r.SourceId === "p-gone" && jo(r) && inWindow(r, year.params.window)).length;
    check("ACC-1 a deleted program's sends to the account (the list lacks it, and describe says not found) are left out, counted and said; an unlisted program the describe finds keeps its lane",
      goneSent > 0 && isDeepStrictEqual(year.timeline?.honesty.excluded.deletedPrograms, { programs: 1, sent: goneSent }) && year.timeline.caveats.some((c) => c.id === "deleted-programs-excluded") &&
        !year.timeline.facts.accountTimeline.some((r) => r.programId === "p-gone") && year.timeline.dimensions.programs.some((p) => p.id === "p-unlisted" && p.name === "Acme Unlisted Program") &&
        isDeepStrictEqual(order(year.timeline.facts.accountTimeline), oracleTimeline(year.tenant, "co-01", year.params.window)));
    check("ACC-1 subjects and step names come from the knowledge base (the step only where the template sits on one step), and without a KB the timeline says so and still counts every send",
      one.timeline.dimensions.templates.some((t) => t.subject && t.subjectAsOf && t.uses.some((u) => u.stepCount === 1 && u.stepName)) && one.timeline.meta.templates.subjects === true &&
        await (async () => { const bare = (await pullAccount({ raw: { account: { id: "co-01" } }, kb: false })); return bare.timeline.meta.templates.reason === "no-kb" && bare.timeline.dimensions.templates.every((t) => t.subject === null && t.uses.every((u) => u.stepCount === 0)) && isDeepStrictEqual(bare.timeline.facts, one.timeline.facts); })());
    // Bus F-625 (1): the comparison's reads stop being asked once one has failed (the ones already in flight finish).
    // Over a transport that holds one call at a time, a failed first comparison read is the LAST comparison read made.
    {
      const isComparison = (a) => objectOf(a) === "email_log_v2" && whereOf(a).some((c) => c.leftOperand.fieldName === "SourceId" && c.operator === "IN") && !whereOf(a).some((c) => c.leftOperand.fieldName === "GsCompanyId");
      const allComparisons = rpArgs(one.argv).filter(isComparison).length;
      const broken = (await pullAccount({ raw: { account: { name: "Acme Customer 01" } }, faults: [{ match: ['"fieldName":"SourceId"', '"operator":"IN"'], kind: "generic", times: 1 }] }));
      const madeComparisons = rpArgs(broken.argv).filter(isComparison).length;
      check("F-625 (1) the account timeline asks for no more comparison reads once one has failed: one comparison read made (the failed one) where a clean pull makes several, and the pull is partial with that failure listed",
        allComparisons >= 2 && madeComparisons === 1 && broken.summary?.status === "partial" && broken.summary.failed?.length >= 1, [allComparisons, madeComparisons, broken.summary?.status]);
    }
    // Splits: a page this small cuts the account's day call by day, then by flag, then by the address rung.
    const small = (await pullAccount({ raw: { account: { id: "co-01" }, pageSize: 2 } }));
    check("ACC-1 a full page is split (by day, by flag, by a character of the address) and the timeline is the same as unsplit",
      small.summary?.calls.split > 0 && isDeepStrictEqual(small.timeline?.facts, await (async () => { const t = (await pullAccount({ raw: { account: { id: "co-01" } } })).timeline; return t?.facts; })()), small.summary?.calls);
    // The token: a pull the login runs out under stops cleanly and the same run directory continues.
    const dir = join(ROOT, "acct-resume");
    const stoppedAcc = (await pullAccount({ raw: { account: { name: "Acme Customer 01" } }, runDir: dir, faults: [{ match: "rp run", kind: "auth", skip: 2, times: 9999 }] }));
    const resumedAcc = (await pullAccount({ raw: { account: { name: "Acme Customer 01" } }, runDir: dir }));
    check("ACC-1 a pull the token dies under stops cleanly (token-expired, no timeline) and the same run continues after a login, reusing what it had, to the same timeline",
      stoppedAcc.summary?.status === "token-expired" && stoppedAcc.timeline === null && resumedAcc.summary?.status === "ok" && resumedAcc.summary.calls.reused >= 2 && isDeepStrictEqual(resumedAcc.timeline?.facts, one.timeline.facts), [stoppedAcc.summary?.status, resumedAcc.summary?.calls]);
    check("ACC-1 reads only, through the gate: every call is a read the catalog and the gate allow (whoami, jo p list, rp schema, rp run, jo p describe), one family of rp run per purpose",
      [...one.argv, ...twin.argv, ...year.argv].every((a) => GATE(a) === null) && [...one.argv, ...year.argv].every((a) => ["whoami", "jo", "rp"].includes(a[0] === "--json" ? a[1] : a[0])));
    // Account is the finest grain: no address, person id or send id reaches the timeline or the run's payload files.
    const files = readdirSync(join(one.runDir, "calls")).map((f) => readFileSync(join(one.runDir, "calls", f), "utf8"));
    const tlText = JSON.stringify(one.timeline);
    check("ACC-1 no contact-level data anywhere: the timeline and every payload the pull wrote carry no address, no person id and no send id (recipients are added up to the account)",
      !/@/.test(tlText) && !/pe-\d|log-\d|jo-\d|par-/.test(tlText) && files.length > 5 && files.every((t) => !/[\w.+-]+@[\w-]+\.[\w.]+/.test(t) && !/"pe-|"log-\d|"par-/.test(t)), files.filter((t) => /@|"pe-/.test(t)).map((t) => t.slice(0, 200)));
    const hostile = (await pullAccount({ variant: { hostileAccount: true }, raw: { account: { id: "co-03" } } }));
    check("ACC-1 a hostile company name is data: it is stored as it is (escaping is the page's), and its sends are counted like any other",
      hostile.timeline?.dimensions.account.name === HOSTILE_ACCOUNT_NAME && isDeepStrictEqual(order(hostile.timeline.facts.accountTimeline), oracleTimeline(hostile.tenant, "co-03", w)));

    // Reconciliation against a dashboard snapshot's rows of the same account.
    const dash = (await pull({ kb: true })).snapshot;
    const kept = dash.dimensions.accounts.find((a) => dash.facts.byAccount.some((r) => r.accountKey === a.key && r.month === "2026-07" && r.sent > 0))?.key;
    const rec = (await pullAccount({ raw: { account: { id: kept } }, against: dash }));
    const recCheck = rec.timeline?.reconciliation.checks.find((c) => c.id === "matches-dashboard");
    check("ACC-1 reconciliation: against a dashboard snapshot holding the account's rows, every program and whole month both cover matches on every measure and class (closed months), through the engine on both sides",
      !!kept && recCheck?.ok === true && recCheck.compared > 0 && rec.timeline.reconciliation.ok === true && rec.timeline.reconciliation.against?.basis === "class" && rec.timeline.reconciliation.against.reason === null && rec.timeline.reconciliation.against.pulledAt === dash.meta.pulledAt,
      [kept, rec.timeline?.reconciliation]);
    const bumped = structuredClone(dash);
    const julyRow = bumped.facts.byAccount.find((r) => r.accountKey === kept && r.month === "2026-07" && r.sent > 0);
    julyRow.opened += 1;
    const bad = (await pullAccount({ raw: { account: { id: kept } }, against: bumped }));
    const badCheck = bad.timeline?.reconciliation.checks.find((c) => c.id === "matches-dashboard");
    check("ACC-1 reconciliation: a seeded difference in a closed month is a mismatch naming the program, month and measure, the timeline is flagged unreliable, and a caveat says so",
      badCheck?.ok === false && badCheck.mismatches === 1 && badCheck.examples[0].programId === julyRow.programId && badCheck.examples[0].month === "2026-07" && isDeepStrictEqual(badCheck.examples[0].measures, ["opened"]) &&
        bad.timeline.reconciliation.ok === false && bad.timeline.caveats.some((c) => c.id === "timeline-reconciliation-mismatch"), badCheck);
    const provisional = structuredClone(bumped);
    provisional.meta.incompleteFrom = "2026-07-01";
    const drift = (await pullAccount({ raw: { account: { id: kept } }, against: provisional })).timeline?.reconciliation.checks.find((c) => c.id === "matches-dashboard");
    check("ACC-1 reconciliation: the same difference in a month the dashboard still counted as provisional is drift, never a failure", drift?.ok === true && drift.drift === 1 && drift.mismatches === 0, drift);
    const offDash = (await pull({ kb: true, raw: { accounts: { pull: false } } })).snapshot;
    const off = (await pullAccount({ raw: { account: { id: kept } }, against: offDash })).timeline?.reconciliation;
    // A dashboard keeping only R24's few per program: some account is kept on one program and not on another.
    const thin = (await pull({ kb: true, raw: { accounts: { ...ACC, lists: [] } } })).snapshot;
    const keptOn = (key) => new Set(thin.facts.byAccount.filter((r) => r.accountKey === key).map((r) => r.programId));
    const partKey = thin.dimensions.accounts.map((a) => a.key).find((key) => one.tenant.tables.email_log_v2.some((r) => r.GsCompanyId === key && jo(r) && inWindow(r, w) && thin.dimensions.programs.some((p) => p.id === r.SourceId) && !keptOn(key).has(r.SourceId)));
    const partial = (await pullAccount({ raw: { account: { id: partKey } }, against: thin })).timeline?.reconciliation;
    const partialCheck = partial?.checks.find((c) => c.id === "matches-dashboard");
    check("ACC-1 reconciliation says why it compared nothing or not everything: a dashboard with accounts off (its own marker), and the programs where the dashboard did not keep the account named, the rest compared and matching",
      off?.against?.reason === "accounts-off" && !off.checks.some((c) => c.id === "matches-dashboard") && !!partKey &&
        partial?.against?.notCompared.length > 0 && partial.against.notCompared.every((n) => n.reason === "account-not-kept-on-program" && !keptOn(partKey).has(n.programId)) && partialCheck?.ok === true && partialCheck.compared > 0,
      [off?.against, partKey, partial?.against]);
    // F-520: "kept" is read over the snapshot's window, "compared" in the whole months. A crafted pair over `rec`:
    // the timeline's sends on one held program moved into the window's partial first month, on another into the
    // provisional month, and the dashboard's rows of the account on both moved out of the compared months (still
    // held, in its first month); a third program's rows of the account removed from the dashboard (truly unkept).
    const tlW = rec.timeline.meta.window;
    const cmpMonths = dash.dimensions.months.filter((m) => `${m}-01` >= tlW.start && `${m}-01` < tlW.end.slice(0, 7) + "-01");
    const heldOn = [...new Set(dash.facts.byAccount.filter((r) => r.accountKey === kept && cmpMonths.includes(r.month) && r.sent > 0).map((r) => r.programId))].filter((p) => rec.timeline.dimensions.programs.some((x) => x.id === p));
    const [early, late, gone] = heldOn;
    const craft = (moves, drop = []) => {
      const tl = structuredClone(rec.timeline);
      for (const r of tl.facts.accountTimeline) if (moves[r.programId]) r.day = moves[r.programId];
      const snap = structuredClone(dash);
      snap.facts.byAccount = snap.facts.byAccount.filter((r) => !(r.accountKey === kept && drop.includes(r.programId)));
      for (const r of snap.facts.byAccount) if (r.accountKey === kept && moves[r.programId] && cmpMonths.includes(r.month)) r.month = snap.dimensions.months[0];
      return reconcileWithDashboard(tl, snap);
    };
    const moved = craft({ [early]: tlW.start, [late]: tlW.end });
    const dropped = craft({}, [gone]);
    const reasonOf = (res, p) => res.against.notCompared.filter((n) => n.programId === p).map((n) => n.reason).join();
    check("F-520 a program the dashboard holds the account on, whose timeline sends fall only in the partial first month or the provisional month, is named no-send-in-months-compared (never not kept), the rest compared and matching; a program with no row of the account at all is still account-not-kept-on-program",
      heldOn.length >= 3 && !tlW.start.endsWith("-01") && reasonOf(moved, early) === "no-send-in-months-compared" && reasonOf(moved, late) === "no-send-in-months-compared" && reasonOf(moved, gone) === "" &&
        moved.check?.ok === true && moved.check.compared > 0 && moved.against.reason === null && moved.against.notCompared.length === 2 && /kept this account there, but/.test(reasonText("no-send-in-months-compared")) &&
        reasonOf(dropped, gone) === "account-not-kept-on-program" && dropped.against.notCompared.length === 1 && dropped.check?.ok === true && dropped.check.compared > 0,
      [heldOn, tlW, moved.against, dropped.against]);
    const allMoves = Object.fromEntries(rec.timeline.dimensions.programs.map((p) => [p.id, tlW.end]));
    const whole = craft(allMoves);
    const unkept = (() => { const snap = structuredClone(dash); snap.facts.byAccount = snap.facts.byAccount.filter((r) => r.accountKey !== kept); snap.dimensions.accounts = snap.dimensions.accounts.filter((a) => a.key !== kept); return reconcileWithDashboard(rec.timeline, snap); })();
    check("F-520 the whole account: a timeline with no send in the compared months on an account the dashboard keeps is no-send-in-months-compared, with no check; an account the dashboard holds no row of is still account-not-kept",
      whole.check === null && whole.against.reason === "no-send-in-months-compared" && whole.against.notCompared.every((n) => n.reason === "no-send-in-months-compared" || n.reason === "program-not-in-dashboard") &&
        unkept.check === null && unkept.against.reason === "account-not-kept", [whole.against, unkept.against]);

    // Through the real process: the golden timeline, a pick list's exit code, and the two transports agreeing.
    const tlWs = join(ROOT, "ws-timeline");
    mkdirSync(join(tlWs, ".gs-superadmin"), { recursive: true });
    const acct = (extra, env = {}) => {
      const r = runNode(ENGINE, ["account", "--workspace", tlWs, "--bin", FAKE, "--kb", KB_DIR, "--today", TODAY, "--pulled-at", PULLED_AT, "--internal-domain", "acme.com", ...extra], { env: { ...process.env, ...env } });
      let json = null;
      try { json = JSON.parse(r.stdout); } catch { /* failure path */ }
      return { code: r.status, json, stderr: r.stderr };
    };
    const tlOut = join(ROOT, "timeline.json");
    const proc = acct(["--account-name", "Acme Customer 01", "--run", "tl-golden", "--out", tlOut]);
    const produced = proc.code === 0 ? JSON.parse(readFileSync(tlOut, "utf8")) : null;
    const tlGolden = produced ? { ...produced, meta: { ...produced.meta, cliVersion: "fixture", pluginVersion: "fixture" } } : null;
    if (WRITE_GOLDEN && tlGolden) writeFileSync(TL_GOLDEN, JSON.stringify(tlGolden, null, 1) + "\n");
    check("ACC-1 through the real process: the account command's summary names the route its calls ran on (the long-lived process, no fallback), as a pull's does",
      proc.json?.cliRoute?.ran === "process" && proc.json.cliRoute.fellBack === false && proc.json.cliRoute.calls.process > 0 && proc.json.cliRoute.overlap === CLI_OVERLAP_DEFAULT, proc.json?.cliRoute ?? proc.stderr.slice(-300));
    check("ACC-1 through the real process: the account command exits 0 with a summary of counts and verdicts (never rows), and its timeline equals the committed fixture timeline (versions aside) and the in-process pull's",
      proc.code === 0 && proc.json?.ok === true && proc.json.account?.key === "co-01" && proc.json.sent > 0 && !("facts" in proc.json) && isDeepStrictEqual(tlGolden, JSON.parse(readFileSync(TL_GOLDEN, "utf8"))) && isDeepStrictEqual(tlGolden?.facts, one.timeline.facts),
      proc.json ?? proc.stderr.slice(-400));
    const pick = acct(["--account-name", DUPLICATE_NAME, "--run", "tl-pick", "--out", join(ROOT, "pick.json")]);
    check("ACC-1 through the real process: a pick list exits 6 with status needs-pick, the candidates and the sentence, and writes no timeline",
      pick.code === 6 && pick.json?.status === "needs-pick" && pick.json.resolution?.candidates.length === 2 && /pick one by its GSID/.test(pick.json.error) && !existsSync(join(ROOT, "pick.json")), pick.json ?? pick.stderr.slice(-300));
    const notOne = acct(["--account-id", "co-01", "--account-name", "x", "--out", join(ROOT, "x.json")]);
    check("ACC-1 through the real process: an account named both ways is refused before any call", notOne.code === 1 && /one of the two/.test(notOne.stderr));
  }

  // ── The ledger: every pitfall and every spike fact names its check ────────
  const LEDGER = {
    "pitfall: both bounds on a never-null date": "every date window has both bounds",
    "pitfall: MAX() on a DATETIME errors": "no call asks the server for what it cannot do",
    "pitfall: two group-by dimensions tenant-wide can time out": "a call that times out again after its retry is split",
    "pitfall: IN works on the id filter": "a subset of programs goes in one call with IN",
    "pitfall: null group values have no v key": "a row with no company link gets its own bucket",
    "pitfall: CC copies carry AddressType = CC": "CC copies carry AddressType = CC",
    "pitfall: deleted programs excluded and counted; Stopped ones not excluded": "deleted programs (sends in the log",
    "pitfall: content is not in the send log": "no call asks the server for what it cannot do",
    "pitfall: the template list cannot see nested folders": "template ids come from the send log's EmailTemplateId",
    "pitfall: a template's text is its current text (TPL-1's; S1 reads no text)": "no call asks the server for what it cannot do",
    "pitfall: parallel calls produce false errors": "gs-admin calls run one at a time",
    "pitfall: not-found re-checked once on its own": "a seeded false not-found is re-checked and cleared",
    "pitfall: CRLF id lists": "a CRLF id list works",
    "pitfall: account level from email_log_v2 by fieldPath; no-link bucket": "account level comes from email_log_v2 through a fieldPath",
    "pitfall: status is today's status, a list": "status is a LIST",
    "pitfall: cost against the token": "cost: plan estimates the calls and seconds",
    "fact 1: --page-size sets the rows; equal length is truncated": "a result as long as the page is treated as truncated and split",
    "fact 2: --limit above 2000 is refused client-side": "no rp run passes --limit",
    "fact 3: LOOKUP grouping resolves to an empty name (CLI 1.0.10 and earlier; 1.0.11 and later join the lookup object's key — fixed upstream, measured live at 1.0.12; the rule stays)": "nothing groups or aggregates on a LOOKUP field by name",
    "fact 4: non-sent rows are attempts; Sent counts all rows": "Sent counts every attempt",
    "fact 5: timeouts are unpredictable and transient": "timeouts are transient",
    "fact 6: a reproducible 'network outage' is a query-shape error": "a reproducible 'network outage' is a query-shape error",
    "fact 7: formula rejections are a generic error (CLI 1.0.10 and earlier; on 1.0.11 and later an aggregation nested in a formula is refused by the CLI by name before any request)": "a generic refusal is not retried",
    "fact 8: stderr warnings with exit 0": "non-empty stderr is not a failure",
    "fact 9: an unknown filter field is silently dropped (CLI 1.0.10 and earlier; on 1.0.11 and later refused by name before any request — Filter field \"X\" not found on <object>, a shape-error to the adapter, never a not-found)": "every filter field is validated against rp schema first",
    "F-549: a 1.0.11-and-later field refusal is the query's shape, never a missing asset": "F-549: a 1.0.11-and-later field refusal",
    "fact 10: null dates act as later than any date; window on ExecutedDate / CreatedAt": "the hazard the rule exists for: a single-sided bound",
    "fact 11: month buckets keyed by k, rows unordered": "month buckets are read from k",
    "fact 12: null group values have no v key; boolean cells": "a send with no template id keeps its own row",
    "fact 13: a pivot changes the envelope": "no call asks the server for what it cannot do",
    "fact 14: email_log_v2 flags are YES/NO strings; filter Source": "email_log_v2 flags are YES/NO strings and ao_emails flags are booleans",
    "fact 15: jo p describe embeds JSON as strings": "jo p describe embeds JSON as strings",
    "fact 16: jo p list paging envelope; several statuses": "jo p list is paged by its envelope",
    "fact 17: CC copies are marked by AddressType": "the default source is email_log_v2",
    "fact 6 / (k): a JSON-typed field cannot be grouped or distinct-counted; S3b: its schema declares it not filterable either, so failures are per-program totals": "HLT-1 the reason field takes NO filter",
    "(k): BouncedReason holds addresses and long digit runs; masking is required": "HLT-1 masking: messages are masked when they are FETCHED",
    "(k): no last-send aggregate; silent programs come from day buckets": "HLT-1 last sends come from day buckets",
    "(k): a schedule's last-run result is exposed (read from the KB, as the schedule audit reads it)": "HLT-1 schedules: a schedule's configuration comes from the KB's program docs",
    "R17: rejected, unsubscribed and spam measures come from the send tables; the error rate's numerator is counted once per attempt": "HLT-1 send failures: an attempt flagged bounced AND rejected is ONE failure",
    "(m): one account at day grain through email_log_v2 GsCompanyId EQ, program and template per send": "ACC-1 the account is found by its exact name",
  };
  for (const [what, label] of Object.entries(LEDGER)) {
    if (!ran.some((l) => l.startsWith(label))) {
      failures++;
      console.log(`FAIL  ledger: "${what}" names a check that did not run ("${label}")`);
    }
  }
  console.log(`PASS  ledger: ${Object.keys(LEDGER).length} pitfalls and spike facts each name a check that ran`);
} finally {
  removeTempDir(ROOT);
}

if (failures) {
  console.log(`\nengagement: ${failures} FAILED of ${ran.length}`);
  process.exit(1);
}
console.log(`\nengagement: all ${ran.length} checks passed`);
