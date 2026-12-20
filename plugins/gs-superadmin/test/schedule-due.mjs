#!/usr/bin/env node
// Tests for scripts/schedule-due.mjs (bus F-623): the Quartz grammar it reads
// and refuses, the due times it works out (fixed "now", fixed zones, both
// directions, start and end bounds, a zone's skipped and repeated hours), and
// its --doc mode over a doc renderRunSnapshot wrote (the format's round trip).
// Its live judge is Gainsight's own evaluator, `re r test-schedule`; the
// differential below compares with answers captured from it
// (test/fixtures/test-schedule-answers.mjs, MAINTAINERS "Rule schedules").
// Zero dependencies.
import { spawnSync } from "node:child_process";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { parseQuartzCron, dueTimes, parseWhen } from "../scripts/schedule-due.mjs";
import { renderRawDescribeDoc, renderRunSnapshot, ruleSchedulesFromPayload, snapshotSchedules } from "../scripts/doc-lib.mjs";
import { ruleDescribe, ruleSchedules } from "./fixtures/describe-envelopes.mjs";
import { TEST_SCHEDULE_ANSWERS } from "./fixtures/test-schedule-answers.mjs";

const here = dirname(fileURLToPath(import.meta.url));
const SCRIPT = join(here, "..", "scripts", "schedule-due.mjs");
let failures = 0;
const check = (/** @type {string} */ label, /** @type {boolean} */ cond, /** @type {unknown} */ detail = undefined) => {
  console.log(`${cond ? "PASS" : "FAIL"}  ${label}`);
  if (!cond) { failures++; console.log(`      ${JSON.stringify(detail)}`); }
};
const iso = (/** @type {?number} */ ms) => (ms === null ? null : new Date(ms).toISOString());
const at = (/** @type {string} */ s) => /** @type {number} */ (parseWhen(s));
// A Saturday afternoon, Los Angeles time (2026-12-19 11:00 PST).
const NOW = at("2026-12-19T19:00:00Z");

// ── The grammar ─────────────────────────────────────────────────────────────
{
  const p = parseQuartzCron("0 36 8-17/2 1/1 * ? *");
  check("grammar: a range with a step reads as Quartz does (8-17/2 → 8,10,12,14,16) and 1/1 is every day",
    p.ok && [...(p.sets[2] ?? [])].join() === "8,10,12,14,16" && p.sets[3]?.size === 31 && p.sets[5] === null, p);
  const names = parseQuartzCron("0 0 17 ? JAN,MAR-MAY MON-FRI");
  check("grammar: month and day names, lists, six fields (no year)",
    names.ok && [...(names.sets[4] ?? [])].join() === "1,3,4,5" && [...(names.sets[5] ?? [])].join() === "2,3,4,5,6" && names.sets[6] === null, names);
  const wl = [parseQuartzCron("0 0 9 ? * MON,WED,FRI"), parseQuartzCron("0 0 9 ? * mon-wed *"), parseQuartzCron("0 0 0 1 JUL ? *")];
  check("grammar: names that carry the letters W or L (WED, JUL), any case, are names — never the W / L operators (review of S)",
    wl.every((r) => r.ok) && [...(wl[0].sets[5] ?? [])].join() === "2,4,6" && [...(wl[1].sets[5] ?? [])].join() === "2,3,4" && [...(wl[2].sets[4] ?? [])].join() === "7", wl.map((r) => r.why));
  const wrap = parseQuartzCron("0 0 0 ? * FRI-MON *");
  check("grammar: a day range that wraps (FRI-MON) covers FRI, SAT, SUN, MON", wrap.ok && [...(wrap.sets[5] ?? [])].sort().join() === "1,2,6,7", wrap);
  const refusals = ["0 0 12 L * ? *", "0 0 12 15W * ? *", "0 0 12 ? * 6#3 *", "0 0 12 ? * 6L", "0 0 12 1 * MON *", "0 0 25 * * ? *", "0 0 12 * *", "0 0 12 ? * MON * extra", "0 0/0 12 ? * MON"];
  check("grammar: L, W, #, both day fields constrained, an out-of-range value, a wrong field count and a zero step are refused with a reason — never guessed",
    refusals.every((c) => { const r = parseQuartzCron(c); return !r.ok && typeof r.why === "string" && r.why.length > 10; }), refusals.map((c) => parseQuartzCron(c)));
}

// ── Due times ───────────────────────────────────────────────────────────────
{
  const every2h = dueTimes({ cron: "0 36 8-17/2 1/1 * ? *", timezone: "America/Los_Angeles", nowMs: NOW, sinceMs: at("2026-12-14T06:55:52Z") });
  check("due: every 2 hours from 08:36 — last due 10:36 today, next 12:36, Los Angeles time",
    every2h.ok && iso(every2h.lastDue) === "2026-12-19T18:36:00.000Z" && iso(every2h.nextDue) === "2026-12-19T20:36:00.000Z", every2h);
  check("due: counted since the read (2026-12-14 06:55 UTC, 2026-12-13 22:55 PST): 5 a day for 5 days plus today's 2",
    every2h.ok && every2h.dueSinceRead === 27, every2h);
  const weekdays = dueTimes({ cron: "0 0 17 ? * MON-FRI *", timezone: "America/Los_Angeles", nowMs: NOW });
  check("due: weekdays at 17:00 seen on a Saturday — last due Friday, next Monday",
    weekdays.ok && iso(weekdays.lastDue) === "2026-12-19T01:00:00.000Z" && iso(weekdays.nextDue) === "2026-12-22T01:00:00.000Z", weekdays);
  const utc = dueTimes({ cron: "0 1 10 ? * MON-FRI *", timezone: "UTC", nowMs: NOW });
  check("due: a UTC schedule", utc.ok && iso(utc.lastDue) === "2026-12-18T10:01:00.000Z" && iso(utc.nextDue) === "2026-12-21T10:01:00.000Z", utc);
  const ended = dueTimes({ cron: "0 45 10 1/1 * ? *", timezone: "UTC", nowMs: NOW, startMs: parseWhen("Nov 21, 2025, 18:44 UTC"), endMs: parseWhen("Dec 15, 2025, 18:44 UTC") });
  check("due: an ended schedule — last due on its end day, nothing next", ended.ok && iso(ended.lastDue) === "2025-12-15T10:45:00.000Z" && ended.nextDue === null, ended);
  const future = dueTimes({ cron: "0 0 9 ? * MON *", timezone: "UTC", nowMs: NOW, startMs: at("2027-02-01T00:00:00Z") });
  check("due: a schedule that starts later — never due yet, first due on its start week", future.ok && future.lastDue === null && iso(future.nextDue) === "2027-02-01T09:00:00.000Z", future);
  const noZone = dueTimes({ cron: "0 0 12 * * ?", timezone: null, nowMs: NOW });
  check("due: no time zone reads as UTC", noZone.ok && noZone.zone === "UTC" && iso(noZone.lastDue) === "2026-12-19T12:00:00.000Z", noZone);
  const badZone = dueTimes({ cron: "0 0 12 * * ?", timezone: "Not/AZone", nowMs: NOW });
  check("due: an unknown zone is refused naming it", !badZone.ok && /Not\/AZone/.test(badZone.why), badZone);
  // The zone's own clock changes (Los Angeles, 2026-03-08 and 2026-11-01).
  // As Gainsight's scheduler reads them (the judge's 2027 rows found both; these are 2026's days).
  const gap = dueTimes({ cron: "0 30 2 * * ? *", timezone: "America/Los_Angeles", nowMs: at("2026-03-08T20:00:00Z") });
  check("due: a time the zone skips (02:30 on the spring-forward day) is due when the clock jumps, 03:00 local",
    gap.ok && iso(gap.lastDue) === "2026-03-08T10:00:00.000Z" && iso(gap.nextDue) === "2026-03-09T09:30:00.000Z", gap);
  const gaps = dueTimes({ cron: "0 0/15 2 * * ? *", timezone: "America/Los_Angeles", nowMs: at("2026-03-08T20:00:00Z"), sinceMs: at("2026-03-08T09:00:00Z") });
  check("due: four skipped times of one day are due once, at the jump", gaps.ok && gaps.dueSinceRead === 1 && iso(gaps.lastDue) === "2026-03-08T10:00:00.000Z", gaps);
  const repeat = dueTimes({ cron: "0 30 1 * * ? *", timezone: "America/Los_Angeles", nowMs: at("2026-11-01T12:00:00Z"), sinceMs: at("2026-11-01T00:00:00Z") });
  check("due: an hour the zone repeats (01:30 on the fall-back day) is due once, at its later occurrence (standard time)",
    repeat.ok && iso(repeat.lastDue) === "2026-11-01T09:30:00.000Z" && repeat.dueSinceRead === 1, repeat);
}

// ── The CLI's printed start/end ──────────────────────────────────────────────
check("parseWhen: the CLI's printed form in its own zone, ISO, epoch ms; — and junk read as none",
  parseWhen("Oct 05, 2026, 08:36 America/Los_Angeles") === Date.parse("2026-10-05T15:36:00Z") &&
  parseWhen("Mar 31, 2025, 10:13 UTC") === Date.parse("2025-03-31T10:13:00Z") &&
  parseWhen("2026-12-14T06:55:52.698Z") === Date.parse("2026-12-14T06:55:52.698Z") && parseWhen("1797208631548") === 1797208631548 &&
  parseWhen("—") === null && parseWhen("") === null && parseWhen("someday") === null && parseWhen("Foo 05, 2026, 08:36 UTC") === null);

// ── The doc round trip and the CLI ──────────────────────────────────────────
{
  const readAt = "2026-12-14T06:55:52.698Z";
  const docFor = (/** @type {*} */ answer) => renderRawDescribeDoc({
    name: "Acme rule", key: "rules-engine/r-1", id: "r-1", core: {}, fenceText: "{}",
    provenance: `> Full describe doc — generated by describe-batch.mjs, captured ${readAt}.`,
    snapshot: renderRunSnapshot({ payload: ruleDescribe(1), schedules: ruleSchedulesFromPayload(answer), schedulesRead: true, readAt }),
  });
  const two = snapshotSchedules(docFor(ruleSchedules("two")));
  check("round trip: snapshotSchedules reads back every schedule renderRunSnapshot wrote — cron, zone, start and end",
    two?.readOn === "2026-12-14" && two.schedules.length === 2 &&
    two.schedules[0].cron === "0 0 5 ? * MON-FRI *" && two.schedules[0].timezone === "America/Los_Angeles" && two.schedules[0].start === "Mar 02, 2026, 05:00 America/Los_Angeles" && two.schedules[0].end === null &&
    two.schedules[1].cron === "0 45 10 1/1 * ? *" && two.schedules[1].timezone === "UTC" && two.schedules[1].end === "Dec 15, 2025, 18:44 UTC", two);
  check("round trip: no schedule, a chain member, and a doc with no section",
    snapshotSchedules(docFor(ruleSchedules("none")))?.schedules.length === 0 && snapshotSchedules(docFor(ruleSchedules("chain")))?.schedules.length === 0 &&
    snapshotSchedules("# a doc\n\n- key: x\n\n```json\n{}\n```\n") === null);
  const dir = mkdtempSync(join(tmpdir(), "schedule-due-"));
  try {
    const doc = join(dir, "r-1.md");
    writeFileSync(doc, docFor(ruleSchedules("two")));
    const r = spawnSync(process.execPath, [SCRIPT, "--doc", doc, "--now", "2026-12-19T19:00:00Z"], { encoding: "utf8" });
    let out = null;
    try { out = JSON.parse(r.stdout); } catch { /* checked below */ }
    check("cli --doc: exit 0, read instant from the provenance line, one answer per schedule (the weekday one due Friday 05:00 and Monday next; the ended one says so)",
      r.status === 0 && out?.readOn === readAt && out.schedules.length === 2 &&
      out.schedules[0].lastDue?.local === "2026-12-18 05:00 America/Los_Angeles" && out.schedules[0].nextDue?.local === "2026-12-21 05:00 America/Los_Angeles" &&
      out.schedules[0].dueSinceRead === 5 && out.schedules[1].nextDue === null && /ended/.test(out.schedules[1].note ?? ""), { status: r.status, out, err: r.stderr });
    writeFileSync(doc, "# no snapshot\n");
    const none = spawnSync(process.execPath, [SCRIPT, "--doc", doc], { encoding: "utf8" });
    check("cli --doc: a doc with no snapshot is a usage error that says how to get one", none.status === 1 && /Runs and schedule/.test(none.stderr), { status: none.status, err: none.stderr });
    const far = spawnSync(process.execPath, [SCRIPT, "--cron", "0 0 0 1 1 ? 2199", "--end", "—", "--now", "2026-12-19T19:00:00Z"], { encoding: "utf8" });
    check("cli --cron: nothing due within the horizon and no end date is not called an ended schedule (the CLI's — reads as no end)",
      far.status === 0 && /eight years/.test(JSON.parse(far.stdout).schedules[0].note ?? "") && !/ended/.test(JSON.parse(far.stdout).schedules[0].note ?? ""), far.stdout);
    const L = spawnSync(process.execPath, [SCRIPT, "--cron", "0 0 12 L * ? *"], { encoding: "utf8" });
    check("cli --cron: a cron it does not evaluate is answered with a note pointing at test-schedule, exit 0",
      L.status === 0 && /not worked out: .*test-schedule/.test(JSON.parse(L.stdout).schedules[0].note), L.stdout);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

// ── The judge's answers (Gainsight's evaluator, captured) ───────────────────
{
  const rows = TEST_SCHEDULE_ANSWERS.answers;
  const bad = [];
  // Gainsight's preview starts at local midnight of the start date in the cron's zone (measured; the fixture's header).
  const MONTH = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  const localMidnight = (/** @type {string} */ iso, /** @type {string} */ zone) => {
    const p = Object.fromEntries(new Intl.DateTimeFormat("en-US", { timeZone: zone, year: "numeric", month: "numeric", day: "numeric" }).formatToParts(new Date(iso)).map((x) => [x.type, x.value]));
    return at(`${MONTH[Number(p.month) - 1]} ${String(p.day).padStart(2, "0")}, ${p.year}, 00:00 ${zone}`);
  };
  for (const row of rows) {
    // From the preview's start, walk this script's next due times and compare them one by one.
    let from = localMidnight(row.startTime, row.timezone) - 1;
    const mine = [];
    for (let k = 0; k < row.runs.length; k++) {
      const d = dueTimes({ cron: row.cron, timezone: row.timezone, nowMs: from });
      if (!d.ok || d.nextDue === null) break;
      mine.push(new Date(d.nextDue).toISOString());
      from = d.nextDue;
    }
    if (JSON.stringify(mine) !== JSON.stringify(row.runs)) bad.push({ cron: row.cron, timezone: row.timezone, theirs: row.runs, mine });
  }
  check(`judge: this script's due times equal Gainsight's own preview for every captured cron (${rows.length} captured${TEST_SCHEDULE_ANSWERS.capturedOn ? `, ${TEST_SCHEDULE_ANSWERS.capturedOn}` : ""})`,
    rows.length > 0 && bad.length === 0, bad.slice(0, 3));
}

if (failures) { console.log(`\n${failures} failure(s)`); process.exit(1); }
console.log("\nAll schedule-due checks passed");
