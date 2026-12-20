#!/usr/bin/env node
// ─────────────────────────────────────────────────────────────────────────────
// schedule-due.mjs — when a rule was DUE, from the schedule on file (bus F-623)
//
// Owner rulings R14 and R34 of the one-process-describe program: asked when a
// rule last ran or runs next, a session says what is on file with its read
// date, then when the rule was DUE from its schedule, then offers a tenant
// read. This script is the middle part. It reads the schedule from the rule
// doc's run snapshot (doc-lib snapshotSchedules — the section describe-batch
// writes) or from flags, and works the Quartz cron out LOCALLY: no CLI call,
// no tenant, no login. It says when the rule was last due at or before now,
// when it is next due, and how many times it was due since the doc was read.
//
//   node schedule-due.mjs --doc <rule doc.md> [--now <ISO|epoch ms>]
//   node schedule-due.mjs --cron '<quartz cron>' [--timezone <IANA>]
//       [--start '<as the CLI prints it, or ISO>'] [--end '<same>']
//       [--since <ISO|epoch ms>] [--now <ISO|epoch ms>]
//
// Output: one JSON object on stdout — { ok, now, readOn, schedules: [{ title,
// cron, timezone, lastDue, nextDue, dueSinceRead, note }] } — each time as
// { at: ISO, local: "YYYY-MM-DD HH:MM <zone>" } or null. Exit 0 when every
// schedule was worked out or said why not; 1 on a usage error.
//
// The grammar it evaluates (Quartz, as the CLI prints a rule's crons): six or
// seven fields — second minute hour day-of-month month day-of-week [year] —
// each a list of `*`, `?`, a number or name, a range `a-b` (wrapping when
// a > b), and a step `x/n` (`*/n`, `a/n`, `a-b/n`). Day of week is 1 = SUN … 7
// = SAT, as Quartz numbers it. NOT evaluated, said so in `note` and never
// guessed: L, W, # and LW (last day, nearest weekday, nth weekday), and a cron
// that constrains both day fields. The zone's clock changes are read as
// Gainsight's scheduler reads them (instantOf says how; the judge found both):
// a time the zone skips fires when the clock jumps, and an hour the zone
// repeats fires once, at its later occurrence. Its JUDGE is Gainsight's own evaluator: `gs-admin re r
// test-schedule` previews the next runs of a cron on the tenant's server, and
// the suite's differential compares this script with answers captured from it
// (MAINTAINERS.md, "Rule schedules").
//
// Zero dependencies — Node built-ins only.
// ─────────────────────────────────────────────────────────────────────────────
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { makeCliHelpers, isMainModule, snapshotSchedules } from "./doc-lib.mjs";

const MONTHS = ["JAN", "FEB", "MAR", "APR", "MAY", "JUN", "JUL", "AUG", "SEP", "OCT", "NOV", "DEC"];
const DAYS = ["SUN", "MON", "TUE", "WED", "THU", "FRI", "SAT"];
// [min, max, names] per field, in cron order.
const FIELDS = [
  { name: "second", min: 0, max: 59 },
  { name: "minute", min: 0, max: 59 },
  { name: "hour", min: 0, max: 23 },
  { name: "day of month", min: 1, max: 31 },
  { name: "month", min: 1, max: 12, names: MONTHS },
  { name: "day of week", min: 1, max: 7, names: DAYS },
  { name: "year", min: 1970, max: 2199 },
];

/**
 * A Quartz cron → the allowed values per field (null = unconstrained), or a
 * refusal naming what is not evaluated.
 * One flat shape (the base type check does not narrow a union on `ok`): on a
 * refusal `ok` is false, `why` says what, and `sets` is empty.
 * @param {string} cron
 * @returns {{ok: boolean, why: string, sets: Array<?Set<number>>}}
 */
export function parseQuartzCron(cron) {
  const no = (/** @type {string} */ why) => ({ ok: false, why, sets: [] });
  const parts = String(cron).trim().split(/\s+/);
  if (parts.length !== 6 && parts.length !== 7) return no(`a Quartz cron has 6 or 7 fields; this one has ${parts.length}`);
  /** @type {Array<?Set<number>>} */
  const sets = [];
  for (let i = 0; i < 7; i++) {
    const f = FIELDS[i];
    const raw = parts[i] ?? "*";
    // Names first: WED carries a W and JUL an L (review of session S), and a
    // name is never the L / W / # operator.
    const unnamed = f.names ? raw.toUpperCase().replace(new RegExp(`\\b(${f.names.join("|")})\\b`, "g"), "") : raw;
    if (/[LW#]/i.test(unnamed)) return no(`the ${f.name} field uses ${raw} (L, W or #), which this script does not evaluate`);
    if (raw === "?" || raw === "*") { sets.push(null); continue; }
    const value = (/** @type {string} */ t) => {
      const up = t.toUpperCase();
      const n = f.names ? f.names.indexOf(up) : -1;
      if (n > -1) return n + 1;
      return /^\d+$/.test(t) ? Number(t) : NaN;
    };
    const set = new Set();
    for (const item of raw.split(",")) {
      const m = /^([^/]+)(?:\/(\d+))?$/.exec(item);
      if (!m) return no(`cannot read "${item}" in the ${f.name} field`);
      const step = m[2] === undefined ? 1 : Number(m[2]);
      if (step < 1) return no(`a step of 0 in the ${f.name} field`);
      let lo, hi;
      if (m[1] === "*") { lo = f.min; hi = f.max; }
      else if (m[1].includes("-")) { const [a, b] = m[1].split("-"); lo = value(a); hi = value(b); }
      else { lo = value(m[1]); hi = m[2] === undefined ? lo : f.max; }
      if (!Number.isInteger(lo) || !Number.isInteger(hi) || lo < f.min || lo > f.max || hi < f.min || hi > f.max)
        return no(`"${item}" is outside the ${f.name} field's ${f.min}–${f.max}`);
      const span = hi >= lo ? hi - lo : f.max - lo + 1 + (hi - f.min);
      for (let k = 0; k <= span; k += step) set.add(((lo - f.min + k) % (f.max - f.min + 1)) + f.min);
    }
    sets.push(set);
  }
  if (sets[3] !== null && sets[5] !== null) return no("both day fields are constrained (Quartz takes ? in one of them); not evaluated");
  return { ok: true, why: "", sets };
}

// One formatter per zone (building one per call made a long walk slow; review of S).
/** @type {Map<string, Intl.DateTimeFormat>} */
const FORMATTERS = new Map();
/** @param {number} ms @param {string} zone */
function wall(ms, zone) {
  let f = FORMATTERS.get(zone);
  if (!f) {
    f = new Intl.DateTimeFormat("en-US", { timeZone: zone, year: "numeric", month: "numeric", day: "numeric", hour: "numeric", minute: "numeric", second: "numeric", hourCycle: "h23", weekday: "short" });
    FORMATTERS.set(zone, f);
  }
  const p = Object.fromEntries(f.formatToParts(new Date(ms)).map((x) => [x.type, x.value]));
  return { y: Number(p.year), mo: Number(p.month), d: Number(p.day), h: Number(p.hour), mi: Number(p.minute), s: Number(p.second), dow: DAYS.indexOf(String(p.weekday).toUpperCase().slice(0, 3)) + 1 };
}
/** The zone's offset from UTC at an instant, in ms. @param {number} ms @param {string} zone */
const offsetAt = (ms, zone) => {
  const w = wall(ms, zone);
  return Date.UTC(w.y, w.mo - 1, w.d, w.h, w.mi, w.s) - Math.floor(ms / 1000) * 1000;
};
/**
 * The instant a wall-clock time in a zone names, as Gainsight's scheduler reads
 * it (measured with `re r test-schedule` on a sandbox, 2026-12-19, Los Angeles,
 * 2027): in an hour the zone REPEATS (the fall-back day) the LATER occurrence,
 * in standard time (01:30 → 09:30 UTC, not 08:30); a time the zone SKIPS (the
 * spring-forward day) fires at the moment the clock jumps (02:30 → 03:00
 * local, 10:00 UTC). `strict` true returns null for a skipped time instead
 * (for reading the CLI's printed start and end, which name real times).
 */
function instantOf(/** @type {number} */ y, /** @type {number} */ mo, /** @type {number} */ d, /** @type {number} */ h, /** @type {number} */ mi, /** @type {number} */ s, /** @type {string} */ zone, strict = false) {
  const guess = Date.UTC(y, mo - 1, d, h, mi, s);
  const before = offsetAt(guess - 86400000, zone);
  const candidates = [...new Set([before, offsetAt(guess, zone), offsetAt(guess + 86400000, zone)])]
    .map((off) => guess - off)
    .filter((t) => { const w = wall(t, zone); return w.y === y && w.mo === mo && w.d === d && w.h === h && w.mi === mi && w.s === s; })
    .sort((a, b) => a - b);
  if (candidates.length) return candidates[candidates.length - 1];
  if (strict) return null;
  // A skipped time: the first instant on the new offset (bisect the change,
  // which lies within the six hours before the old offset's reading).
  let hi = guess - before;
  let lo = hi - 6 * 3600000;
  if (offsetAt(lo, zone) === offsetAt(hi, zone)) return null;
  while (hi - lo > 1000) {
    const mid = lo + Math.floor((hi - lo) / 2);
    if (offsetAt(mid, zone) === offsetAt(hi, zone)) hi = mid; else lo = mid;
  }
  // The second the new offset starts (a zone changes on a whole second, in practice a whole hour).
  const down = Math.floor(hi / 1000) * 1000;
  return offsetAt(down, zone) === offsetAt(hi, zone) ? down : down + 1000;
}
/** @param {number} y @param {number} mo */
const daysIn = (y, mo) => new Date(Date.UTC(y, mo, 0)).getUTCDate();
/** @param {?Set<number>} set @param {number} min @param {number} max */
const values = (set, min, max) => (set ? [...set].sort((a, b) => a - b) : Array.from({ length: max - min + 1 }, (_, k) => min + k));

/**
 * Fire times of a parsed cron, walking day by day from the wall-clock day of
 * `fromMs`, forward or backward, yielding instants in order.
 * @param {Array<?Set<number>>} sets @param {string} zone @param {number} fromMs @param {1 | -1} dir @param {number} maxDays
 */
function* fires(sets, zone, fromMs, dir, maxDays) {
  const [sec, min, hour] = [values(sets[0], 0, 59), values(sets[1], 0, 59), values(sets[2], 0, 23)];
  const times = [];
  for (const h of hour) for (const mi of min) for (const s of sec) times.push([h, mi, s]);
  if (dir < 0) times.reverse();
  const start = wall(fromMs, zone);
  /** @type {?number} */
  let last = null;
  for (let k = 0; k <= maxDays; k++) {
    const day = new Date(Date.UTC(start.y, start.mo - 1, start.d + dir * k));
    const y = day.getUTCFullYear(), mo = day.getUTCMonth() + 1, d = day.getUTCDate(), dow = day.getUTCDay() + 1;
    if (sets[6] && !sets[6].has(y)) continue;
    if (sets[4] && !sets[4].has(mo)) continue;
    if (sets[3] && (!sets[3].has(d) || d > daysIn(y, mo))) continue;
    if (sets[5] && !sets[5].has(dow)) continue;
    for (const [h, mi, s] of times) {
      const t = instantOf(y, mo, d, h, mi, s, zone);
      // Several skipped times of one day fire at the same jump: once.
      if (t !== null && t !== last) { last = t; yield t; }
    }
  }
}

/**
 * When a schedule was last due (at or before now), is next due (after now),
 * and how many times it was due in (since, now]. A start or end bounds both.
 * @param {{cron: string, timezone?: ?string, startMs?: ?number, endMs?: ?number, sinceMs?: ?number, nowMs: number}} p
 *   One flat shape, as parseQuartzCron's: on a refusal `ok` is false and `why` says what.
 * @returns {{ok: boolean, why: string, zone: string, lastDue: ?number, nextDue: ?number, dueSinceRead: ?number}}
 */
export function dueTimes({ cron, timezone, startMs = null, endMs = null, sinceMs = null, nowMs }) {
  const zone = timezone && timezone !== "—" ? timezone : "UTC";
  const no = (/** @type {string} */ why) => ({ ok: false, why, zone, lastDue: null, nextDue: null, dueSinceRead: null });
  const parsed = parseQuartzCron(cron);
  if (!parsed.ok) return no(parsed.why);
  try { new Intl.DateTimeFormat("en-US", { timeZone: zone }); } catch { return no(`unknown time zone ${zone}`); }
  const inEffect = (/** @type {number} */ t) => (startMs === null || t >= startMs) && (endMs === null || t <= endMs);
  const HORIZON = 366 * 8;
  let lastDue = null;
  for (const t of fires(parsed.sets, zone, Math.min(nowMs, endMs ?? nowMs), -1, HORIZON)) {
    if (startMs !== null && t < startMs) break;
    if (t <= nowMs && inEffect(t)) { lastDue = t; break; }
  }
  let nextDue = null;
  for (const t of fires(parsed.sets, zone, Math.max(nowMs, startMs ?? nowMs), 1, HORIZON)) {
    if (endMs !== null && t > endMs) break;
    if (t > nowMs && inEffect(t)) { nextDue = t; break; }
  }
  let dueSinceRead = null;
  if (sinceMs !== null) {
    dueSinceRead = 0;
    for (const t of fires(parsed.sets, zone, Math.max(sinceMs, startMs ?? sinceMs), 1, HORIZON)) {
      if (t > nowMs || (endMs !== null && t > endMs)) break;
      if (t > sinceMs && inEffect(t)) dueSinceRead++;
      if (dueSinceRead >= 100000) break;
    }
  }
  return { ok: true, why: "", zone, lastDue, nextDue, dueSinceRead };
}

/**
 * An instant from the CLI's printed form ("Oct 05, 2026, 08:36 America/Los_Angeles"),
 * an ISO string, a date (midnight UTC) or epoch ms; null for none ("—", empty)
 * or anything unreadable.
 * @param {?string | number | undefined} v
 * @returns {?number}
 */
export function parseWhen(v) {
  if (v === null || v === undefined) return null;
  const t = String(v).trim();
  if (!t || t === "—") return null;
  if (/^\d{10,}$/.test(t)) return Number(t);
  const cli = /^([A-Za-z]{3}) (\d{1,2}), (\d{4}), (\d{1,2}):(\d{2}) (\S+)$/.exec(t);
  if (cli) {
    const mo = MONTHS.indexOf(cli[1].toUpperCase()) + 1;
    if (mo < 1) return null;
    try { return instantOf(Number(cli[3]), mo, Number(cli[2]), Number(cli[4]), Number(cli[5]), 0, cli[6], true); } catch { return null; }
  }
  const ms = Date.parse(t);
  return Number.isFinite(ms) ? ms : null;
}

/** @param {?number} ms @param {string} zone */
const shown = (ms, zone) => {
  if (ms === null) return null;
  const w = wall(ms, zone);
  const p2 = (/** @type {number} */ n) => String(n).padStart(2, "0");
  return { at: new Date(ms).toISOString(), local: `${w.y}-${p2(w.mo)}-${p2(w.d)} ${p2(w.h)}:${p2(w.mi)} ${zone}` };
};

if (isMainModule(import.meta.url)) {
  const argv = process.argv.slice(2);
  const { opt, fail } = makeCliHelpers("schedule-due.mjs", argv);
  const nowMs = parseWhen(opt("--now")) ?? Date.now();
  /** @type {Array<{title: string, cron: ?string, timezone: ?string, start: ?string, end: ?string}>} */
  let schedules;
  let readOn = null;
  const docOpt = opt("--doc");
  if (docOpt !== undefined) {
    let md;
    try { md = readFileSync(resolve(docOpt), "utf8"); } catch (e) { fail(`--doc ${docOpt}: ${/** @type {Error} */ (e)?.message ?? e}`); }
    const snap = snapshotSchedules(/** @type {string} */ (md));
    if (!snap) fail(`--doc ${docOpt} has no "Runs and schedule" section — document the rule again (describe-batch writes it), or pass --cron`);
    schedules = /** @type {NonNullable<typeof snap>} */ (snap).schedules;
    readOn = /** @type {NonNullable<typeof snap>} */ (snap).readOn;
    // The exact instant of the read: the provenance line describe-batch writes
    // ("captured <ISO>"), the same instant the snapshot's heading dates.
    const captured = /captured (\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?Z)/.exec(/** @type {string} */ (md));
    if (captured) readOn = captured[1];
  } else {
    const cron = opt("--cron");
    if (!cron) fail("pass --doc <rule doc> or --cron '<quartz cron>'");
    schedules = [{ title: "schedule", cron: /** @type {string} */ (cron), timezone: opt("--timezone") ?? null, start: opt("--start") ?? null, end: opt("--end") ?? null }];
  }
  // A bare read date (a doc with no provenance instant) counts from that day's start, UTC.
  const sinceMs = readOn !== null ? parseWhen(/^\d{4}-\d{2}-\d{2}$/.test(readOn) ? `${readOn}T00:00:00Z` : readOn) : parseWhen(opt("--since"));
  const out = schedules.map((s) => {
    if (!s.cron) return { title: s.title, cron: null, timezone: s.timezone, lastDue: null, nextDue: null, dueSinceRead: null, note: "no cron on file for this schedule (event-based, or not time-based): no due time to work out" };
    const endMs = parseWhen(s.end);
    const r = dueTimes({ cron: s.cron, timezone: s.timezone, startMs: parseWhen(s.start), endMs, sinceMs, nowMs });
    if (!r.ok) return { title: s.title, cron: s.cron, timezone: s.timezone, lastDue: null, nextDue: null, dueSinceRead: null, note: `not worked out: ${r.why} — preview it with gs-admin re r test-schedule, or read the rule live` };
    return {
      title: s.title, cron: s.cron, timezone: r.zone,
      lastDue: shown(r.lastDue, r.zone), nextDue: shown(r.nextDue, r.zone), dueSinceRead: r.dueSinceRead,
      // "ended" only for a real end date already past (the CLI's "—" reads as no end; review of S)
      note: r.nextDue === null ? (endMs !== null && endMs <= nowMs ? "no due time after now: the schedule has ended" : "no due time found in the next eight years") : null,
    };
  });
  process.stdout.write(JSON.stringify({ ok: true, now: new Date(nowMs).toISOString(), readOn, schedules: out }, null, 2) + "\n");
}
