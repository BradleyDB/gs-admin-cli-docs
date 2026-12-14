// ─────────────────────────────────────────────────────────────────────────────
// acme-tenant.mjs — the fictional acme tenant behind the engagement suites
// (ENG-1, ENG-2): a small deterministic dataset plus `answer()`, a stand-in
// for the five reads scripts/engagement.mjs issues (whoami, jo p list,
// jo p describe, rp schema, rp run).
//
// Why a query engine in a fixture: the adapter's pitfalls are properties of
// how the server ANSWERS, so a canned payload per call would certify the
// reader against itself (Class: reader-shape). `answer()` reproduces the
// behaviours the spike measured on CLI 1.0.10 — every one is read off the
// scrubbed response samples and the notes beside them, never invented:
//   - `rp run --json` prints a BARE array; no envelope, no total, no paging
//   - no --page-size returns 50 rows; -1 returns the server maximum; N returns
//     N; the cut is silent
//   - a group value that is null comes back with NO `v` key
//   - month buckets are {k: YYYY-MM-DD, v: MM-01-YYYY, fv: Mon-YYYY}; rows are
//     not returned in date order
//   - a null date acts as later than any date: GTE keeps it, LT drops it
//   - grouping on a LOOKUP field resolves to the target's name, which is
//     empty, and collapses every row into one group
//   - a where-filter on a field the schema lacks is silently dropped
//   - an unknown operator fails with "The filter operator cannot be left blank."
//   - a failure is exit 1, empty stdout, text on stderr
//   - a call that names a lookup path as a group-by or an aggregate DROPS every
//     row whose lookup is null: it comes back neither as a null group nor in a
//     count (measured on a production tenant, F-473; a PLAIN null field does
//     come back, as a group with no `v`)
//   - before a request is sent, a show field whose object and field name a
//     group-by field also has is DROPPED, whatever its aggregation, with a
//     warning on stderr; when no show field is left the request is refused
//     (read off the CLI's dist/artifacts/validators/report.js at 1.0.10:
//     normalizeGroupByDedup, then assertShowFieldsNonEmpty)
//   - a field typed JSONSTRING cannot be grouped by or distinct-counted: the
//     call fails with the "network outage" text; plain rows of it are returned
//   - a WHERE condition on a field whose schema says filterable: false fails
//     with "Unrecognized data type found in Filter or Ranking fields" (measured
//     2026-10-07 on ao_failed_participants.FailureReasons with CONTAINS,
//     DOES_NOT_CONTAINS and STARTS_WITH; the field is a JSON-path extraction
//     and its schema declares it neither filterable nor groupable — S3b)
//   - CONTAINS on a filterable STRING field works in a plain count and in a
//     grouped call alike, and DOES_NOT_CONTAINS is its complement (measured
//     on email_log_v2.BouncedReason, S3b); IN and NOT_IN on the company LOOKUP
//     work, and NOT_IN KEEPS rows whose company is null (measured S3b: IN plus
//     NOT_IN equals the plain count on a window holding order 10^4 null rows)
//   - SUM is an aggregation: `sum_of_<obj>_<Field>`, a numeric cell (measured S3b)
//   - day buckets are summarize_day_of_<obj>_<Field> with k = YYYY-MM-DD
//   - a bounce reason comes back in `fv`, and in `v` too on only some rows
// Every behaviour above was measured on a real tenant. Two are still ASSUMED,
// measured only where they have nothing to act on: DOES_NOT_CONTAINS keeps a
// row whose field is null (the measured tenant has no in-scope send with a null
// address, and the month measured for bounce reasons had no bounce with a null
// reason). The failed participant's FailureReasons shape was measured at the
// spot check (Y3): plain text in {v, fv}, one product sentence per cell; the
// fixture also writes one row as a JSON array of texts, which the reader takes.
// Values are fictional throughout (acme.com is the tenant's own domain, the
// customers live under example.com); the SHAPES are the tenant's.
//
// Not a runner: it lives under test/fixtures/ so check-doc-drift's battery
// enumeration (non-recursive over test/) never lists it.
// Imports (TPL-1): the KB's template docs are written through the plugin's
// own renderer (doc-lib renderTemplateDoc, with the engine's link rules), so
// a fixture doc is byte for byte what describe-batch's template doc-mode
// writes — never a second spelling of the doc format. Nothing else.
// ─────────────────────────────────────────────────────────────────────────────
import { renderTemplateDoc } from "../../../scripts/doc-lib.mjs";
import { NON_CONTENT_LINK_RULES } from "../../../scripts/engagement-query.mjs";

const pad = (n) => String(n).padStart(2, "0");
const MON = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

function monthsBetween(from, to) {
  const out = [];
  let y = Number(from.slice(0, 4));
  let m = Number(from.slice(5, 7));
  for (;;) {
    const ym = `${y}-${pad(m)}`;
    if (ym > to) break;
    out.push(ym);
    m++;
    if (m === 13) { m = 1; y++; }
  }
  return out;
}

export const JO_SOURCE = "Advanced Outreach";
export const INTERNAL_DOMAIN = "acme.com";
const FIRST_MONTH = "2025-08";
const LAST_MONTH = "2026-09";

// ── Programs ─────────────────────────────────────────────────────────────────
// `steps` is the program's design: what a KB doc and `jo p describe` carry.
// tpl-renew sits on two steps of p-renew (the reuse case: no single step name).
const PROGRAMS = [
  {
    id: "p-onboard", name: "Acme Onboarding Chain", model: "DRIPV2", modelName: "Email Chain", statuses: ["PROCESSING"], type: "CUSTOMER", folderId: "101",
    months: monthsBetween(FIRST_MONTH, LAST_MONTH), accounts: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9], perAccount: 2, internalOn: 0,
    // Its last scheduled run FAILED (the health facts read this from the KB doc).
    schedules: [{ type: "CRON", cronExpression: "0 0 8 ? * MON *", lastRunSuccess: false, lastSuccessTime: 1756712400000, nextRunTime: 1757926800000, runningNow: false, timeZoneName: "America/Los_Angeles", jobType: "PARTICIPANT_SYNC", startTime: 1767225600000, endTime: 1830297600000 }],
    steps: [
      { stepId: "st-ob-1", stepName: "Welcome", order: 1, templateId: "tpl-welcome", variants: ["var-welcome-a", "var-welcome-b"] },
      { stepId: "st-ob-2", stepName: "Day 7 check-in", order: 2, templateId: "tpl-day7", variants: ["var-day7"] },
    ],
  },
  {
    id: "p-nps", name: "Acme NPS Survey", model: "CSAT_SURVEY_V2", modelName: "CSAT Survey", statuses: ["PROCESSING"], type: "CUSTOMER", folderId: "101",
    months: ["2025-10", "2026-01", "2026-04", "2026-07"], accounts: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11], perAccount: 1, survey: true,
    schedules: [{ type: "CRON", cronExpression: "0 0 9 1 * ? *", lastRunSuccess: true, lastSuccessTime: 1756717200000, nextRunTime: 1759309200000, runningNow: false, timeZoneName: "America/Los_Angeles", jobType: "PARTICIPANT_SYNC", startTime: 1767225600000, endTime: 1830297600000 }],
    steps: [
      { stepId: "st-nps-1", stepName: "Survey email", order: 1, templateId: "tpl-nps", variants: ["var-nps"] },
      // A step the design names but that never sent in any month (noSends): its template is referenced by the design
      // alone, so the plan's template gap counts it (TPL-1) while the snapshot's send-referenced dimension does not.
      { stepId: "st-nps-2", stepName: "Survey reminder", order: 2, templateId: "tpl-nps-reminder", variants: ["var-nps-reminder"], noSends: true },
    ],
  },
  {
    id: "p-renew", name: "Acme Renewal Dynamic", model: "DYNAMIC_PROGRAM", modelName: "Dynamic Program", statuses: ["PAUSE", "NEW"], type: "CUSTOMER", folderId: "202",
    months: monthsBetween("2026-03", LAST_MONTH), accounts: [2, 3, 4, 5, 6, 7], perAccount: 1,
    steps: [
      { stepId: "st-rn-1", stepName: "Renewal notice", order: 1, templateId: "tpl-renew", variants: ["var-renew"] },
      { stepId: "st-rn-2", stepName: "Renewal reminder", order: 2, templateId: "tpl-renew", variants: ["var-renew"] },
      { stepId: "st-rn-3", stepName: "Renewal thanks", order: 3, templateId: "tpl-renew-b", variants: ["var-renew-b"] },
    ],
  },
  {
    id: "p-promo", name: "Acme Old Promo", model: "SIMPLE_PROGRAM", modelName: "Simple Program", statuses: ["STOP"], type: "CUSTOMER", folderId: "202",
    months: ["2025-11", "2025-12"], accounts: [0, 1, 2, 3, 4, 5, 6, 7], perAccount: 2,
    steps: [{ stepId: "st-pr-1", stepName: "Promo", order: 1, templateId: "tpl-promo", variants: ["var-promo"] }],
  },
  {
    id: "p-pilot", name: "Acme Internal Pilot", model: "DRIPV2", modelName: "Email Chain", statuses: ["PROCESSING"], type: "USER", folderId: "303",
    months: monthsBetween("2026-06", LAST_MONTH), internalOnly: true,
    steps: [{ stepId: "st-pl-1", stepName: "Pilot note", order: 1, templateId: null, variants: [null] }],
  },
  { id: "p-draft", name: "Acme Draft Program", model: "DRIPV2", modelName: "Email Chain", statuses: ["NEW"], type: "CUSTOMER", folderId: "303", months: [], steps: [] },
];
// In the send log but NOT in `jo p list`: one that still describes (the list
// missed it) and one that is gone (deleted).
const UNLISTED = { id: "p-unlisted", name: "Acme Unlisted Program", model: "DRIPV2", modelName: "Email Chain", statuses: ["PROCESSING"], type: "CUSTOMER", folderId: "303", months: ["2026-08"], accounts: [0, 1, 2], perAccount: 2, steps: [{ stepId: "st-ul-1", stepName: "Unlisted note", order: 1, templateId: "tpl-unlisted", variants: ["var-unlisted"] }] };
const DELETED = { id: "p-gone", name: "Acme Deleted Program", months: ["2026-01"], accounts: [0, 1, 2, 3, 4], perAccount: 1, steps: [{ stepId: "st-gn-1", templateId: "tpl-gone", variants: ["var-gone"] }] };

// Only with the ownSiteUnsub variant (F-470): a program whose emails' unsubscribe
// link is a mail-settings page on acme's OWN site, worded so that no generic
// unsubscribe pattern matches it. tpl-prefs is clicked on that link alone;
// tpl-prefs-mix also has content clicks, one of them on a page of the same
// site whose path merely begins with the same characters.
const OWN_SITE = {
  id: "p-prefs", name: "Acme Preferences Chain", model: "DRIPV2", modelName: "Email Chain", statuses: ["PROCESSING"], type: "CUSTOMER", folderId: "404",
  months: monthsBetween("2026-06", LAST_MONTH), accounts: [0, 1, 2, 3, 4, 5], perAccount: 2,
  steps: [
    { stepId: "st-pf-1", stepName: "Prefs note", order: 1, templateId: "tpl-prefs", variants: ["var-prefs"] },
    { stepId: "st-pf-2", stepName: "Prefs follow-up", order: 2, templateId: "tpl-prefs-mix", variants: ["var-prefs-mix"] },
  ],
};
// Only with the massDay variant (F-472): one program sends to sixty accounts on
// ONE day, so a single program-day holds more accounts than a small page.
const BLAST = {
  id: "p-blast", name: "Acme Mass Send", model: "DRIPV2", modelName: "Email Chain", statuses: ["PROCESSING"], type: "CUSTOMER", folderId: "505",
  months: ["2026-07"], steps: [{ stepId: "st-bl-1", stepName: "Announcement", order: 1, templateId: "tpl-blast", variants: ["var-blast"] }],
};
// Only with the silent variant (HLT-1): an Active program whose last send is
// months back (before the day window the health facts read), and an Active
// program that has never sent anything in the window at all.
const QUIET = {
  id: "p-quiet", name: "Acme Quiet Chain", model: "DRIPV2", modelName: "Email Chain", statuses: ["PROCESSING"], type: "CUSTOMER", folderId: "606",
  months: ["2026-02"], accounts: [0, 1], perAccount: 1, steps: [{ stepId: "st-qt-1", stepName: "Quiet note", order: 1, templateId: "tpl-quiet", variants: ["var-quiet"] }],
};
const NEVER = { id: "p-never", name: "Acme Never Sent", model: "DRIPV2", modelName: "Email Chain", statuses: ["PROCESSING"], type: "CUSTOMER", folderId: "606", months: [], steps: [] };
// Only with the cadence variant (HLT-1 S3b, the cadence-aware silent rule).
// Each is Active and documented in the KB (kbFiles takes the variant):
//   p-quarter   a quarterly schedule the audit's humanizer does not read (the
//               scheduleType says RECURRING; the cron steps months): last sent
//               in July, next due in October, so it is NOT a silent failure in
//               September though the flat 30-day rule would flag it
//   p-sporadic  no schedule (hand-fed), sends about every third month: judged
//               against its own history, its 60-odd quiet days are its habit
//   p-once      a ONE-TIME schedule that sent in one month: never on a silent list
//   p-lapsed    no schedule, sent every month until June and nothing since:
//               "No recent sends" under its own history
const QUARTER = {
  id: "p-quarter", name: "Acme Quarterly Review", model: "DRIPV2", modelName: "Email Chain", statuses: ["PROCESSING"], type: "CUSTOMER", folderId: "707",
  months: ["2025-10", "2026-01", "2026-04", "2026-07"], accounts: [0, 1, 2], perAccount: 1,
  schedules: [{ type: "RECURRING", cronExpression: "0 0 9 1 1/3 ? *", lastRunSuccess: true, lastSuccessTime: 1751360400000, nextRunTime: 1759309200000, runningNow: false, timeZoneName: "America/Los_Angeles", jobType: "PARTICIPANT_SYNC" }],
  steps: [{ stepId: "st-qr-1", stepName: "Quarterly note", order: 1, templateId: "tpl-quarter", variants: ["var-quarter"] }],
};
const SPORADIC = {
  id: "p-sporadic", name: "Acme Sporadic Outreach", model: "DRIPV2", modelName: "Email Chain", statuses: ["PROCESSING"], type: "CUSTOMER", folderId: "707",
  months: ["2025-10", "2026-01", "2026-04", "2026-07"], accounts: [3, 4], perAccount: 1,
  steps: [{ stepId: "st-sp-1", stepName: "Sporadic note", order: 1, templateId: "tpl-sporadic", variants: ["var-sporadic"] }],
};
const ONCE = {
  id: "p-once", name: "Acme One-time Announcement", model: "SIMPLE_PROGRAM", modelName: "Simple Program", statuses: ["PROCESSING"], type: "CUSTOMER", folderId: "707",
  months: ["2026-03"], accounts: [5, 6, 7], perAccount: 1,
  schedules: [{ type: "ONE-TIME", cronExpression: null, lastRunSuccess: true, lastSuccessTime: 1741000000000, nextRunTime: 0, runningNow: false, timeZoneName: "America/Los_Angeles", jobType: "PARTICIPANT_SYNC" }],
  steps: [{ stepId: "st-on-1", stepName: "Announcement", order: 1, templateId: "tpl-once", variants: ["var-once"] }],
};
const LAPSED = {
  id: "p-lapsed", name: "Acme Lapsed Digest", model: "DRIPV2", modelName: "Email Chain", statuses: ["PROCESSING"], type: "CUSTOMER", folderId: "707",
  months: monthsBetween("2025-09", "2026-06"), accounts: [8, 9], perAccount: 1,
  steps: [{ stepId: "st-lp-1", stepName: "Digest", order: 1, templateId: "tpl-lapsed", variants: ["var-lapsed"] }],
};
const CADENCE = [QUARTER, SPORADIC, ONCE, LAPSED];
// Only with the signals variant (HLT-1 F-491, the health signals). Each is Active and documented in the KB.
// `lastSync` is the participant source's LastSyncedOn (the ingest heartbeat); `endTime` ends a schedule.
//   p-ended     weekly schedule that ENDED on 2026-08-01, synced last in July: "Schedule ended"
//   p-overdue   daily cron, last synced 2026-08-20 though due daily: "Participant sync overdue"
//   p-nobody    daily cron, synced yesterday, but no participant created since July: "Admitting nobody"
//   p-refused   like p-nobody, and its recent refusals carry the UNEXPECTED null-email wording: "Only refused participants arriving"
//   p-steperr   daily cron, synced, admitting; its dropped participants carry the CTA step failure and a
//               platform error this month: "Step errors this period"
//   p-disabled  the list says its participant sync is disabled: "Participant sync disabled"
const DAILY = "0 0 8 * * ? *";
const sched = (cron, extra = {}) => ({ type: "CRON", cronExpression: cron, lastRunSuccess: false, lastSuccessTime: 0, lastFailureTime: 0, failingSince: 0, nextRunTime: 0, runningNow: false, timeZoneName: "America/Los_Angeles", jobType: "PARTICIPANT_SYNC", startTime: 1767225600000, endTime: 1830297600000, ...extra });
const ENDED = { id: "p-ended", name: "Acme Ended Chain", model: "DRIPV2", modelName: "Email Chain", statuses: ["PROCESSING"], type: "CUSTOMER", folderId: "808", months: monthsBetween("2026-03", "2026-07"), accounts: [0, 1], perAccount: 1, lastSync: "2026-07-27 08:01:00", schedules: [sched("0 0 8 ? * MON *", { endTime: 1785542400000 })], steps: [{ stepId: "st-en-1", stepName: "Ended note", order: 1, templateId: "tpl-ended", variants: ["var-ended"] }] };
const OVERDUE = { id: "p-overdue", name: "Acme Overdue Chain", model: "DRIPV2", modelName: "Email Chain", statuses: ["PROCESSING"], type: "CUSTOMER", folderId: "808", months: monthsBetween("2026-06", LAST_MONTH), accounts: [2, 3], perAccount: 1, lastSync: "2026-08-20 08:01:00", schedules: [sched(DAILY)], steps: [{ stepId: "st-ov-1", stepName: "Overdue note", order: 1, templateId: "tpl-overdue", variants: ["var-overdue"] }] };
const NOBODY = { id: "p-nobody", name: "Acme Nobody Chain", model: "DRIPV2", modelName: "Email Chain", statuses: ["PROCESSING"], type: "CUSTOMER", folderId: "808", months: monthsBetween("2026-05", "2026-07"), accounts: [4, 5], perAccount: 1, lastSync: "2026-09-14 08:01:00", schedules: [sched(DAILY)], steps: [{ stepId: "st-nb-1", stepName: "Nobody note", order: 1, templateId: "tpl-nobody", variants: ["var-nobody"] }] };
const REFUSED = { id: "p-refused", name: "Acme Refused Chain", model: "DRIPV2", modelName: "Email Chain", statuses: ["PROCESSING"], type: "CUSTOMER", folderId: "808", months: monthsBetween("2026-05", "2026-07"), accounts: [6, 7], perAccount: 1, lastSync: "2026-09-14 08:01:00", schedules: [sched(DAILY)], steps: [{ stepId: "st-rf-1", stepName: "Refused note", order: 1, templateId: "tpl-refused", variants: ["var-refused"] }] };
const STEPERR = { id: "p-steperr", name: "Acme Step Error Chain", model: "DRIPV2", modelName: "Email Chain", statuses: ["PROCESSING"], type: "CUSTOMER", folderId: "808", months: monthsBetween("2026-06", LAST_MONTH), accounts: [8, 9], perAccount: 2, fixedDay: "14", lastSync: "2026-09-14 08:01:00", schedules: [sched(DAILY)], stepErrors: true, steps: [{ stepId: "st-se-1", stepName: "Step error note", order: 1, templateId: "tpl-steperr", variants: ["var-steperr"] }] };
const DISABLED = { id: "p-disabled", name: "Acme Disabled Chain", model: "DRIPV2", modelName: "Email Chain", statuses: ["PROCESSING"], type: "CUSTOMER", folderId: "808", months: monthsBetween("2026-06", LAST_MONTH), accounts: [10, 11], perAccount: 1, lastSync: "2026-09-14 08:01:00", syncDisabled: true, schedules: [sched(DAILY)], steps: [{ stepId: "st-di-1", stepName: "Disabled note", order: 1, templateId: "tpl-disabled", variants: ["var-disabled"] }] };
// The second round of F-491 (2026-10-08), each a false read measured on the tenant:
//   p-twosched  an ENDED daily job schedule documented BESIDE the live daily participant sync (as the tenant's
//               programs carry them), synced yesterday, admitting, sending monthly: "Working as expected" —
//               never "Schedule ended" (15 of 35 such reads were false)
//   p-staledoc  its one documented schedule ended on 2026-08-01, yet its source synced on 2026-09-14: the KB doc is
//               behind the tenant — "Cannot judge yet" (doc-stale), never "Schedule ended"
//   p-newcohort a monthly cron, one cohort admitted on 2026-08-01, all completed, sends in August only: too new to
//               judge — "Cannot judge yet" (too-new), never "No recent sends" under the flat threshold
//   p-sendfail  daily cron, synced, admitting; its dropped participants carry the Send Email step's own drops (a
//               reject, the bounce list, an opt-out): bad addresses and a business rule, so "Working as expected",
//               never "Step errors this period"
//   p-oldshort  hand-fed, sent in two months a year ago with people still in flight: a SHORT history that is NOT
//               new reads "No recent sends" under the flat threshold (the too-new rule does not reach it)
const TWOSCHED = { id: "p-twosched", name: "Acme Two-schedule Chain", model: "DRIPV2", modelName: "Email Chain", statuses: ["PROCESSING"], type: "CUSTOMER", folderId: "808", months: monthsBetween("2025-10", LAST_MONTH), accounts: [0, 1], perAccount: 1, fixedDay: "14", freshEntry: true, lastSync: "2026-09-14 06:05:00",
  schedules: [sched(DAILY, { jobType: "ADVANCED_OUTREACH_SCHEDULE", startTime: 1678665600000, endTime: 1710288000000 }), sched("0 0 6 * * ? *", { jobType: "ADVANCED_OUTREACH_BIONIC_QUERY", startTime: 1678665600000, endTime: 1899417600000 })],
  steps: [{ stepId: "st-ts-1", stepName: "Two-schedule note", order: 1, templateId: "tpl-twosched", variants: ["var-twosched"] }] };
const STALEDOC = { id: "p-staledoc", name: "Acme Stale Doc Chain", model: "DRIPV2", modelName: "Email Chain", statuses: ["PROCESSING"], type: "CUSTOMER", folderId: "808", months: monthsBetween("2026-03", LAST_MONTH), accounts: [2, 3], perAccount: 1, lastSync: "2026-09-14 08:01:00", schedules: [sched("0 0 8 ? * MON *", { endTime: 1785542400000 })], steps: [{ stepId: "st-sd-1", stepName: "Stale doc note", order: 1, templateId: "tpl-staledoc", variants: ["var-staledoc"] }] };
const NEWCOHORT = { id: "p-newcohort", name: "Acme New Cohort Chain", model: "DRIPV2", modelName: "Email Chain", statuses: ["PROCESSING"], type: "CUSTOMER", folderId: "808", months: ["2026-08"], accounts: [4, 5, 6], perAccount: 2, fixedDay: "01", fixedState: "COMPLETED", lastSync: "2026-09-01 09:00:12", schedules: [sched("0 0 9 1 * ? *")], steps: [{ stepId: "st-nc-1", stepName: "New cohort note", order: 1, templateId: "tpl-newcohort", variants: ["var-newcohort"] }] };
const SENDFAIL = { id: "p-sendfail", name: "Acme Send Fail Chain", model: "DRIPV2", modelName: "Email Chain", statuses: ["PROCESSING"], type: "CUSTOMER", folderId: "808", months: monthsBetween("2026-06", LAST_MONTH), accounts: [7, 8, 9], perAccount: 3, fixedDay: "14", freshEntry: true, sendFail: true, fixedState: "DROP", lastSync: "2026-09-14 08:01:00", schedules: [sched(DAILY)], steps: [{ stepId: "st-sf-1", stepName: "Send Email", order: 1, templateId: "tpl-sendfail", variants: ["var-sendfail"] }] };
const OLDSHORT = { id: "p-oldshort", name: "Acme Old Short Chain", model: "DRIPV2", modelName: "Email Chain", statuses: ["PROCESSING"], type: "CUSTOMER", folderId: "808", months: ["2025-11", "2025-12"], accounts: [10, 11], perAccount: 1, fixedState: "ACTIVE", steps: [{ stepId: "st-os-1", stepName: "Old short note", order: 1, templateId: "tpl-oldshort", variants: ["var-oldshort"] }] };
// The third round of F-491 (2026-10-08, redesigned: the KB is the one source of schedules; what it lacks is named, never guessed):
//   p-undoc     an Active daily program the KB has NO doc for (created after its last journey capture), synced yesterday,
//               its participants all completed: "Cannot judge yet" (no-doc) — never "Finished" and never ingest
//               one-time from the missing doc (the tenant's twelfth undocumented program was a daily cron read as a one-off)
//   p-behind    documented, but the list says it was modified AFTER its doc was written: judged from the doc (Working as
//               expected) and flagged behind, named by honesty.kb and the kb-behind-tenant caveat
const UNDOC = { id: "p-undoc", name: "Acme Undocumented Chain", model: "DRIPV2", modelName: "Email Chain", statuses: ["PROCESSING"], type: "CUSTOMER", folderId: "808", months: monthsBetween("2026-03", LAST_MONTH), accounts: [0, 2], perAccount: 1, fixedDay: "14", freshEntry: true, fixedState: "COMPLETED", noDoc: true, lastSync: "2026-09-14 10:15:00", schedules: [sched("0 15 10 1/1 * ? *")], steps: [{ stepId: "st-ud-1", stepName: "Undocumented note", order: 1, templateId: "tpl-undoc", variants: ["var-undoc"] }] };
const BEHIND = { id: "p-behind", name: "Acme Behind Doc Chain", model: "DRIPV2", modelName: "Email Chain", statuses: ["PROCESSING"], type: "CUSTOMER", folderId: "808", months: monthsBetween("2026-03", LAST_MONTH), accounts: [1, 3], perAccount: 1, fixedDay: "14", freshEntry: true, modifiedDate: "2026-09-10T15:00:00.000Z", lastSync: "2026-09-14 08:01:00", schedules: [sched(DAILY)], steps: [{ stepId: "st-bh-1", stepName: "Behind doc note", order: 1, templateId: "tpl-behind", variants: ["var-behind"] }] };
// F-502 (ruled by Bradley at V2, 2026-10-10): the measured tenant schedules one-off sends as a DAILY cron boxed into one day
// (68 of its 127 "recurring" programs), which read Schedule ended once the day had passed, while the same campaign run by
// hand read Finished campaign. A window admitting exactly one run is one-time by its data:
//   p-oneday    a daily cron whose window is one day (2026-07-14, 23 h 59 min), sent that month, everyone completed:
//               "Finished campaign" with the one-day note, never "Schedule ended"; the grouping trait reads not recurring
//   p-twoday    a daily cron whose window is TWO days (2026-06-10 to 2026-06-12), ended: it could have run twice, so it
//               stays recurring and alarms "Schedule ended" (Bradley's hard-to-spot case: meant recurring, set too short)
//   p-rerun     RE-RUN through one-day windows (2026-04-14 and 2026-06-16), sending in both months, everyone completed:
//               one-time by its schedule, but hand-fed (F-491's taxonomy), so the grouping trait reads RECURRING
const ONEDAY = { id: "p-oneday", name: "Acme One-day Blast", model: "DRIPV2", modelName: "Email Chain", statuses: ["PROCESSING"], type: "CUSTOMER", folderId: "808", months: ["2026-07"], accounts: [0, 1], perAccount: 1, fixedState: "COMPLETED", lastSync: "2026-07-14 08:01:00", schedules: [sched(DAILY, { startTime: 1783987200000, endTime: 1784073540000 })], steps: [{ stepId: "st-od-1", stepName: "One-day note", order: 1, templateId: "tpl-oneday", variants: ["var-oneday"] }] };
const TWODAY = { id: "p-twoday", name: "Acme Two-day Chain", model: "DRIPV2", modelName: "Email Chain", statuses: ["PROCESSING"], type: "CUSTOMER", folderId: "808", months: ["2026-06"], accounts: [2, 3], perAccount: 1, fixedState: "COMPLETED", lastSync: "2026-06-11 08:01:00", schedules: [sched(DAILY, { startTime: 1781049600000, endTime: 1781222400000 })], steps: [{ stepId: "st-td-1", stepName: "Two-day note", order: 1, templateId: "tpl-twoday", variants: ["var-twoday"] }] };
const RERUN = { id: "p-rerun", name: "Acme Re-run Blast", model: "DRIPV2", modelName: "Email Chain", statuses: ["PROCESSING"], type: "CUSTOMER", folderId: "808", months: ["2026-04", "2026-06"], accounts: [4, 5], perAccount: 1, fixedState: "COMPLETED", lastSync: "2026-06-16 08:01:00", schedules: [sched(DAILY, { startTime: 1776124800000, endTime: 1776211140000 }), sched(DAILY, { startTime: 1781568000000, endTime: 1781654340000 })], steps: [{ stepId: "st-rr-1", stepName: "Re-run note", order: 1, templateId: "tpl-rerun", variants: ["var-rerun"] }] };
const SIGNALS = [ENDED, OVERDUE, NOBODY, REFUSED, STEPERR, DISABLED, TWOSCHED, STALEDOC, NEWCOHORT, SENDFAIL, OLDSHORT, UNDOC, BEHIND, ONEDAY, TWODAY, RERUN];
// What the product writes on a participant who got in and fell off at a STEP (ao_participants.FailureReasons;
// measured 2026-10-07, the Send Email step's own drops 2026-10-08), by the participant's state. `kind` is the
// oracle's key. The first two DROP wordings keep their positions (the generator indexes them).
export const STEP_REASONS = {
  DROP: [
    { kind: "bounce-drop", text: (step) => `Email is Bounce, participant is dropped from process at step '${step}'` },
    { kind: "cta-failed", text: () => "CTA creation failed at step 'Create CTA', Reason: 'Found invalid IDs in fields : OwnerId'" },
    { kind: "reject-drop", text: (step) => `Email is Reject, participant is dropped from process at step '${step}'` },
    { kind: "bounce-list-at-send", text: (step) => `Sending email failed with errors Email Failed: Recipient on Gainsight bounce list at step ${step}` },
    { kind: "opt-out-at-send", text: (step) => `Sending email failed with errors Email Failed: Recipient has opted out at step ${step}` },
  ],
  KNOCKED_OFF: [{ kind: "record-delete", text: () => "Participant was dropped from the journey as part of Record Delete operation. The base object record that got deleted was of type: Company_Person" }],
  SYSTEM_ERROR: [{ kind: "platform-error", text: () => "Failed to evaluate condition, Reason: null" }],
};
const BLAST_ACCOUNTS = Array.from({ length: 60 }, (_, i) => ({ Gsid: `co-b${pad(i + 1)}`, Name: `Acme Blast Customer ${pad(i + 1)}` }));
const BLAST_NAMES = ["ann", "bo", "cy", "dee", "eli", "fay", "gus", "hal", "ivy", "jo", "kit", "lou", "max", "ned", "oz", "pru", "quin", "roy", "sy", "tu"];
export const OWN_SITE_UNSUBSCRIBE = "https://www.acme.com/mail-settings";

const TEMPLATE_NAMES = {
  "tpl-welcome": "Acme Welcome", "tpl-day7": "Acme Day 7", "tpl-nps": "Acme NPS Request", "tpl-nps-reminder": "Acme NPS Reminder", "tpl-renew": "Acme Renewal",
  "tpl-renew-b": "Acme Renewal Thanks", "tpl-promo": "Acme Promo", "tpl-unlisted": "Acme Unlisted", "tpl-gone": "Acme Gone",
  "tpl-prefs": "Acme Prefs", "tpl-prefs-mix": "Acme Prefs Follow-up", "tpl-blast": "Acme Announcement", "tpl-quiet": "Acme Quiet",
  "tpl-quarter": "Acme Quarterly", "tpl-sporadic": "Acme Sporadic", "tpl-once": "Acme One-time", "tpl-lapsed": "Acme Digest",
  "tpl-ended": "Acme Ended", "tpl-overdue": "Acme Overdue", "tpl-nobody": "Acme Nobody", "tpl-refused": "Acme Refused", "tpl-steperr": "Acme Step Error", "tpl-disabled": "Acme Disabled",
  "tpl-oneday": "Acme One-day", "tpl-twoday": "Acme Two-day", "tpl-rerun": "Acme Re-run",
  "tpl-twosched": "Acme Two-schedule", "tpl-staledoc": "Acme Stale Doc", "tpl-newcohort": "Acme New Cohort", "tpl-sendfail": "Acme Send Fail", "tpl-oldshort": "Acme Old Short", "tpl-undoc": "Acme Undocumented", "tpl-behind": "Acme Behind Doc",
};
// Click behaviour per template (the five R19 fixtures ride on these):
//   content — content-link clicks are recorded
//   unsub   — the only clicks ever recorded are on the unsubscribe link
//   none    — never clicked at all
//   ownsite — the only clicks ever recorded are on the own-site unsubscribe page
//   ownsite-mix — that page, and content links too
const CLICK_MODE = {
  "tpl-welcome": "content", "tpl-promo": "content", "tpl-unlisted": "content", "tpl-gone": "content",
  "tpl-renew": "unsub", "tpl-day7": "none", "tpl-nps": "none", "tpl-renew-b": "none",
  "tpl-prefs": "ownsite", "tpl-prefs-mix": "ownsite-mix", "tpl-blast": "content",
};

// ── Templates (TPL-1): what `jo email template --id` returns ─────────────────
// Per template: the subject and plain text, the HTML stored ESCAPED (as the
// tenant stores it, measured 2026-10-02), the per-link tracking flags
// (builderMetadata.links keeps STALE entries that appear nowhere in the text),
// the last-modified text and the CLI-synthesized `_tokens`. Which templates
// the KB documents, and how, is kbFiles's below.
//   tpl-nps      one tracked content link present in the text (the survey), the
//                unsubscribe link present but a system link, and a stale
//                flagged entry that appears nowhere: tracked-link-present. Its
//                subject carries a token with its metadata, so the snapshot
//                renders `{Product Name}`. Modified after its last send (July).
//   tpl-renew    two content links present, none tracked: links-none-tracked.
//                Modified long before its sends.
//   tpl-renew-b  one content link present, not tracked: links-none-tracked.
//                Modified inside its last send month.
//   tpl-welcome  an EMPTY plain text; the HTML carries a script and a remote
//                image, which the doc derives its text from with both stripped;
//                its one content link is not tracked (the click history decides
//                first). One variant.
//   tpl-day7     a payload with no link entry (unreadable); its KB doc is a
//                LEGACY one written by hand without the reading (kbFiles).
//   tpl-promo    a raw token with no metadata (it stays raw everywhere); the KB
//                has no doc for it (missing: the gap-fill fetches it).
//   tpl-unlisted no link entry, no doc (missing).
//   every other id of TEMPLATE_NAMES: a generic payload (no doc).
const escapeHtml = (s) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const TEMPLATES = {
  "tpl-nps": {
    subject: "How is ${subj::gs-prod} working for you?",
    plain: "Hi there,\n\nTell us how ${subj::gs-prod} is working for your team: https://survey.example.com/s/nps\n\nThanks,\nAcme\n\nUnsubscribe: https://mail.example.com/unsubscribe?t=abc",
    html: `<p>Hi there,</p><p>Tell us how \${subj::gs-prod} is working for your team: <a href="https://survey.example.com/s/nps">take the survey</a></p><p>Thanks,<br>Acme</p><p><a href="https://mail.example.com/unsubscribe?t=abc">Unsubscribe</a></p>`,
    links: {
      "lnk-nps-survey": { uniqueId: "u-nps-survey", href: "https://survey.example.com/s/nps", enableClickTracking: true },
      "lnk-nps-unsub": { uniqueId: "u-nps-unsub", href: "https://mail.example.com/unsubscribe?t=abc", enableClickTracking: false },
      "lnk-nps-stale": { uniqueId: "u-nps-stale", href: "https://www.example.com/old-guide", enableClickTracking: true },
    },
    tokens: [{ variant: "Default", tokenKey: "subj::gs-prod", displayName: "Product Name", defaultValue: "Acme", tokenType: "STANDARD" }],
    modified: "2026-08-10 09:15:00 UTC",
  },
  "tpl-renew": {
    subject: "Your Acme renewal is coming up",
    plain: "Hello,\n\nYour Acme plan renews soon. Review your plan: https://www.example.com/account/plan\nQuestions about renewals: https://www.example.com/help/renewals\n\nThe Acme team",
    html: `<p>Hello,</p><p>Your Acme plan renews soon. <a href="https://www.example.com/account/plan">Review your plan</a>. <a href="https://www.example.com/help/renewals">Questions about renewals</a></p><p>The Acme team</p>`,
    links: { "lnk-rn-plan": { uniqueId: "u-rn-plan", href: "https://www.example.com/account/plan", enableClickTracking: false }, "lnk-rn-help": { uniqueId: "u-rn-help", href: "https://www.example.com/help/renewals", enableClickTracking: false } },
    tokens: null,
    modified: "2026-02-01 08:00:00 UTC",
  },
  "tpl-renew-b": {
    subject: "Thanks for renewing",
    plain: "Thank you for renewing with Acme! Your receipt: https://www.example.com/account/receipt",
    html: `<p>Thank you for renewing with Acme! <a href="https://www.example.com/account/receipt">Your receipt</a></p>`,
    links: { "lnk-rb-receipt": { uniqueId: "u-rb-receipt", href: "https://www.example.com/account/receipt", enableClickTracking: false } },
    tokens: null,
    modified: "2026-09-05 12:00:00 UTC",
  },
  "tpl-welcome": {
    subject: "Welcome to Acme",
    plain: "",
    html: `<p>Welcome to Acme!</p><script>alert(1)</script><img src="https://cdn.example.com/pixel.gif" alt=""><p>Start here: <a href="https://www.example.com/guide/getting-started">the getting-started guide</a></p>`,
    links: { "lnk-wl-guide": { uniqueId: "u-wl-guide", href: "https://www.example.com/guide/getting-started", enableClickTracking: false } },
    tokens: null,
    modified: "2026-08-15 10:00:00 UTC",
    variants: [{ name: "Variant B", subject: "Welcome aboard", plain: "Welcome to Acme, from the B side. Start here: https://www.example.com/guide/getting-started" }],
  },
  "tpl-day7": { subject: "Day 7: how is it going?", plain: "It has been a week since you joined Acme. Need a hand? Reply to this email.", html: `<p>It has been a week since you joined Acme. Need a hand? Reply to this email.</p>`, links: {}, tokens: null, modified: "2026-01-20 08:00:00 UTC" },
  "tpl-promo": {
    subject: "Promo: ${promo::gs-code} inside",
    plain: "Use code ${promo::gs-code} before December 31: https://www.example.com/promo/winter",
    html: `<p>Use code \${promo::gs-code} before December 31: <a href="https://www.example.com/promo/winter">claim it</a></p>`,
    links: { "lnk-pr-claim": { uniqueId: "u-pr-claim", href: "https://www.example.com/promo/winter", enableClickTracking: true } },
    tokens: null,
    modified: "2025-10-20 08:00:00 UTC",
  },
  "tpl-unlisted": { subject: "A note from Acme", plain: "A note from a program the list missed. Nothing to click here.", html: `<p>A note from a program the list missed. Nothing to click here.</p>`, links: {}, tokens: null, modified: "2026-07-01 08:00:00 UTC" },
};
/**
 * The `jo email template --id` payload of a template, in the shape the CLI
 * returns (an envelope, the template, its variants); null for an id the
 * tenant has no template for.
 * @param {string} id
 */
export function templatePayload(id) {
  const name = TEMPLATE_NAMES[id];
  if (!name) return null;
  const t = TEMPLATES[id] ?? { subject: name, plain: `A note from ${name}. Details: https://www.example.com/notes/${id}`, html: `<p>A note from ${name}. <a href="https://www.example.com/notes/${id}">Details</a></p>`, links: {}, tokens: null, modified: "2026-01-10 08:00:00 UTC" };
  const variants = (t.variants ?? []).map((v) => ({ variantName: v.name, subject: v.subject, plainTextContent: v.plain, htmlContent: escapeHtml(`<p>${v.plain}</p>`) }));
  return {
    result: true,
    requestId: "00000000-0000-4000-8000-000000000002",
    data: {
      emailTemplate: {
        templateId: id, title: name, subject: t.subject, plainTextContent: t.plain, htmlContent: escapeHtml(t.html), editorContent: escapeHtml(t.html),
        folderId: "501", active: true, transactional: false, variantCount: variants.length, builderVersion: 2, system: false, published: true,
        createdDateStr: "2025-06-01 08:00:00 UTC", createdByName: "Jordan", modifiedDateStr: t.modified, modifiedByName: "Leah",
        builderMetadata: { links: t.links },
        ...(t.tokens ? { _tokens: t.tokens } : {}),
      },
      variants,
    },
  };
}
// Which templates the KB documents, and the day each doc was captured (the manifest's last_verified): tpl-welcome's
// doc predates the month of its last send (September: behind, at month grain); the others were captured inside it,
// or after the template's last send (tpl-nps, July). tpl-day7's doc is the legacy one (below), captured in September too.
const TEMPLATE_DOCS = { "tpl-nps": "2026-09-01", "tpl-renew": "2026-09-01", "tpl-renew-b": "2026-09-01", "tpl-welcome": "2026-08-20" };
export const TEMPLATES_DOMAIN = "journey-email-templates";

// Industry: the fictional tenant's own company field (S5: a spec may name company fields to read beside the name).
export const ACCOUNT_INDUSTRIES = ["Software", "Retail", "Finance"];
const ACCOUNTS = Array.from({ length: 12 }, (_, i) => ({ Gsid: `co-${pad(i + 1)}`, Name: `Acme Customer ${pad(i + 1)}`, Industry: ACCOUNT_INDUSTRIES[i % 3] }));
// Company records no send names (ACC-1, the account timeline): a SECOND record named like co-05 (a duplicate company,
// so the name is ambiguous and the lookup answers with a pick list), and an account nothing was ever sent to. Neither
// is in any send, so no other fixture figure moves.
export const DUPLICATE_NAME = "Acme Customer 05";
export const QUIET_ACCOUNT = { Gsid: "co-14", Name: "Acme Dormant Account", Industry: "Retail" };
const UNSENT_ACCOUNTS = [{ Gsid: "co-13", Name: DUPLICATE_NAME, Industry: "Finance" }, QUIET_ACCOUNT];
// The hostileAccount variant's name for co-03 (it has sends on three programs): markup, quotes and a script end, which
// every page must render inert.
export const HOSTILE_ACCOUNT_NAME = `<img src=x onerror=alert(1)> "Acme" & 'Co' </script><script>alert(2)</script>`;
const INTERNAL_PEOPLE = [
  { id: "pe-int-1", email: `ann@${INTERNAL_DOMAIN}` },
  { id: "pe-int-2", email: `raj@${INTERNAL_DOMAIN}` },
  { id: "pe-int-3", email: `lee@${INTERNAL_DOMAIN}` },
];

// ── Raw error messages (HLT-1) ──────────────────────────────────────────────
// What a mail service writes for a bounce: free text that NAMES the recipient
// and carries ids. Every address and id here is fictional. `kind` is the
// oracle's key: which message a row is, written by the generator that chose it.
// "unknown-user-local" carries an address the email mask cannot see (no dot
// after the @, no digit in it): the category CUTS it where the mask would keep it.
export const BOUNCE_REASONS = [
  { kind: "unknown-user", text: (email, n) => `550 5.1.1 <${email}>: Recipient address rejected: User unknown in virtual mailbox table (ref ${8842100000 + n})` },
  { kind: "policy", text: (email, n) => `smtp;554 5.7.1 Message for ${email} blocked by policy at 203.0.113.${n % 250}, id=4f9a2c1e-0000-4000-8000-${String(100000000000 + n)}` },
  { kind: "mailbox-full", text: () => "452 4.2.2 Mailbox full" },
  { kind: "none", text: () => null },
  { kind: "unknown-user-local", text: (email) => `550 5.1.1 <${email.split("@")[0]}@localhost>: Recipient address rejected: User unknown in virtual mailbox table` },
];
const bounceReason = (n) => BOUNCE_REASONS[n % BOUNCE_REASONS.length];
// FICTIONAL failure categories, in the shape the adapter's table takes (S3b):
// a pattern the server counts with CONTAINS, the label a row keeps instead of
// its text, and the one-sentence definition a page shows. The shipped list in
// engagement-query.mjs is EMPTY until V2 captures the product wordings; this
// list proves the mechanism over the fictional tenant. "Mailbox full" and a
// bounce with no reason are in no category: they are the "Other" rows.
export const FIXTURE_BOUNCE_CATEGORIES = [
  { id: "user-unknown", label: "Recipient address rejected: user unknown", pattern: "User unknown in virtual mailbox table", definition: "The receiving mail server says the address does not exist." },
  { id: "blocked-by-policy", label: "Message blocked by policy", pattern: "blocked by policy", definition: "The receiving mail server refused the message under a policy of its own." },
];
// Which category each bounce kind lands in, written by hand: the oracle's half.
export const FIXTURE_BOUNCE_KIND_CATEGORY = { "unknown-user": "user-unknown", "unknown-user-local": "user-unknown", policy: "blocked-by-policy", "mailbox-full": null, none: null };
// What the product writes for a participant it refused at entry. The first two are the shipped EXPECTED
// wordings (measured 2026-10-07); the others carry a value the mask must take out.
export const FAILURE_REASONS = [
  { kind: "already-in-list", text: () => "Participant already exists in participant list" },
  { kind: "invalid-email", text: (i) => `Email address first.last${i}@c0${(i % 9) + 1}.example.com is invalid` },
  { kind: "unique-criteria", text: () => "Participant with unique criteria already exists" },
  { kind: "no-company", text: (i) => `Participant 1P02ACMEX${String(1000000 + i)}ZQ has no company` },
  // One row carries its reasons as a JSON array of texts.
  { kind: "array", text: () => JSON.stringify(["Missing required field: Email", "Duplicate participant"]) },
  // The Send Email step's bounced-recipient refusal (measured 2026-10-08 on the largest program's newest page): a
  // shipped BAD-ADDRESS wording, with the address the mask must take out.
  { kind: "bounced-at-send", text: (i) => `Bounced recipient(to) email first.last${i}@c0${(i % 9) + 1}.example.com' in Step 'Send Email'` },
];
// The UNEXPECTED refusal (a data problem), as the product writes it: a TEMPLATE whose field label the platform fills in
// per program (three labels measured on one tenant, 2026-10-08) — every spelling is one category (F-484, redesigned).
export const NULL_EMAIL_REASON = "Recipient Email Address field contains Invalid value {null} for EMAIL data type";
export const NULL_EMAIL_REASONS = [NULL_EMAIL_REASON, "Custom field contains Invalid value {null} for EMAIL data type", "Manager Email Address field contains Invalid value {null} for EMAIL data type"];
// A wording NO shipped category knows (fictional product text): unclassified, kind unknown, never a known kind.
export const UNKNOWN_REASON = "Participant source returned no rows for the mapped object";
// A step-failure wording no shipped step category knows: the step remainder is unclassified too.
export const UNKNOWN_STEP_REASON = "Participant could not be processed: unexpected engine state at step 'Step error note'";
const PARTICIPANT_STATES = ["ACTIVE", "COMPLETED", "ACTIVE", "COMPLETED", "DROP", "ACTIVE", "SYSTEM_ERROR", "COMPLETED", "KNOCKED_OFF"];
// When the platform's own errors happened on this tenant: one incident, long before any window the suites pull.
const PLATFORM_INCIDENT = "2025-06-20T03:00:00.000Z";

const wrapClicks = (entries) => `{type=json, value=${JSON.stringify(entries)}, null=true}`;
const LINKS = {
  content: (n) => ({ url: "https://www.example.com/guide/getting-started", clickedCount: 1 + (n % 2), ip: `203.0.113.${n % 250}` }),
  unsub: (n) => ({ url: "https://mail.example.com/unsubscribe?t=abc", clickedCount: 1, ip: `203.0.113.${n % 250}` }),
  mailto: (n) => ({ url: "mailto:cs@acme.com", clickedCount: 1, ip: `203.0.113.${n % 250}` }),
  ownsite: (n) => ({ url: `${OWN_SITE_UNSUBSCRIBE}/topics?u=${n}`, clickedCount: 1, ip: `203.0.113.${n % 250}` }),
  // Content, on the same site: its path only BEGINS like the unsubscribe page's.
  lookalike: (n) => ({ url: `${OWN_SITE_UNSUBSCRIBE}-guide`, clickedCount: 1, ip: `203.0.113.${n % 250}` }),
};
const CONTENT_KINDS = new Set(["content", "lookalike"]);

/**
 * Build the tenant. Variants (all optional) reshape it for one scenario:
 *   cutoff          "YYYY-MM-DD" — sends on or after this day do not exist yet
 *   lateOpens       true — every unopened delivered send before 2026-07 is now opened
 *   recentUnopened  true — no send on or after 2026-08 is opened (F-548: data that changed inside the months a refresh pulls)
 *   token           {state: "valid"|"expired"|"none", seconds}
 *   dropSchemaField {object, field} — the schema (and so the filter) lacks it
 *   noSurveyObject  true — survey_participant has no schema at all
 *   listMax         number — `jo p list` returns at most this many rows a page
 *   serverMax       number — the row cap --page-size -1 resolves to (default 5000)
 *   rawClickJson    true — LinkClickedJson is a plain JSON array, no wrapper
 *   listNoEnvelope  true — `jo p list` repeats its rows on every page and says nothing about paging
 *   noClicksFrom    "YYYY-MM-DD" — no click is recorded on a send from this day on
 *   extraJoRow      true — the JO send log holds one send the delivery log lacks
 *   ownSiteUnsub    true — one more program, whose unsubscribe link is a page on acme's own site
 *   massDay         true — one more program, which sends to sixty accounts on a single day
 *   massMonth       "YYYY-MM" — the month of that day (default 2026-07)
 *   orphanClicks    true — the sends with no company link are clicked on a content link (F-473)
 *   bothFlags       true — some attempts that bounced at send are ALSO flagged rejected (one failure, two flags)
 *   silent          true — two more Active programs: one whose last send is months back, one with no send at all
 *   noHealthObjects true — ao_failed_participants and ao_participants have no schema
 *   cadence         true — four more Active, documented programs for the cadence-aware silent rules (see CADENCE)
 *   manyFailures    number — that many more failed participants on p-onboard, each with a distinct value in its reason
 *   outsiderFailures number — that many refused participants on the DRAFT program (never selected: no sends), all
 *                   refused this month — more than a sample page holds (F-484's class: a tenant-wide page is theirs)
 *   signals         true — six more Active, documented programs, one per health signal (see SIGNALS)
 *   hostileAccount  true — co-03's company name is HOSTILE_ACCOUNT_NAME (markup and a script end; ACC-2)
 */
export function buildTenant(variant = {}) {
  const log = [];
  const joLog = [];
  const participants = new Map();
  const surveyRows = [];
  let n = 0;
  const cutoff = variant.cutoff ?? "9999-12-31";

  const send = (program, step, month, { account, person, email, source = JO_SOURCE, addressType = "To", onDay = null }) => {
    n++;
    const day = onDay ?? program.fixedDay ?? pad((n % 27) + 1);
    const executed = `${month}-${day}T10:00:00.000Z`;
    if (executed.slice(0, 10) >= cutoff) return;
    const tpl = step.templateId;
    const sent = n % 11 !== 0;
    const bounced = sent ? n % 37 === 0 : n % 2 === 0;
    const rejected = (!sent && !bounced) || (!!variant.bothFlags && !sent && bounced && n % 4 === 0);
    let opened = sent && n % 3 !== 0;
    if (variant.lateOpens && sent && month < "2026-07") opened = true;
    if (variant.recentUnopened && month >= "2026-08") opened = false;
    const mode = CLICK_MODE[tpl] ?? "none";
    let kinds = null;
    if (sent && opened && mode.startsWith("ownsite") && n % 2 === 0) {
      if (mode === "ownsite") kinds = ["ownsite"];
      else kinds = n % 3 === 0 ? ["content", "ownsite"] : n % 3 === 1 ? ["lookalike"] : ["ownsite"];
    } else if (sent && opened && n % 5 === 0 && mode !== "none" && !mode.startsWith("ownsite") && executed.slice(0, 10) < (variant.noClicksFrom ?? "9999-12-31")) {
      if (mode === "unsub") kinds = ["unsub"];
      else if (n % 15 === 0) kinds = ["unsub"];
      else if (n % 25 === 0) kinds = ["mailto"];
      else if (n % 35 === 0) kinds = ["content", "unsub"];
      else kinds = ["content"];
    }
    if (variant.orphanClicks && account == null && sent && opened && (program.id === "p-onboard" || program.id === "p-pilot")) kinds = ["content"];
    const links = kinds && kinds.map((k) => LINKS[k](n));
    const gsid = `log-${String(n).padStart(5, "0")}`;
    const row = {
      Gsid: gsid, Source: source, SourceId: program.id, SourceName: program.name, AddressType: addressType,
      EmailTemplateId: tpl, EmailTemplateName: tpl ? TEMPLATE_NAMES[tpl] : null,
      ExecutedDate: executed, SentDate: sent ? executed : null,
      IsSent: sent ? "YES" : "NO", IsOpened: opened ? "YES" : "NO", IsBounced: bounced ? "YES" : "NO",
      IsRejected: rejected ? "YES" : "NO", IsUnsubscribed: sent && n % 53 === 0 ? "YES" : "NO", IsSpam: sent && n % 97 === 0 ? "YES" : "NO",
      BounceType: bounced ? (n % 3 === 0 ? "SOFT_BOUNCE" : "HARD_BOUNCE") : null,
      BouncedReason: bounced ? bounceReason(n).text(email, n) : null,
      LowerCaseEmailId: email, GsCompanyId: account, GsPersonId: person,
      LinkClickedCount: links ? links.reduce((a, l) => a + l.clickedCount, 0) : 0,
      LinkClickedJson: links ? (variant.rawClickJson ? JSON.stringify(links) : wrapClicks(links)) : null,
      // Oracle-only (underscore keys are invisible to answer()): what the row's
      // clicks ARE, written by the generator that chose them.
      _contentClick: !!kinds && kinds.some((k) => CONTENT_KINDS.has(k)),
      _bounceKind: bounced ? bounceReason(n).kind : null,
    };
    log.push(row);
    if (source !== JO_SOURCE || addressType !== "To") return;
    // The JO send log mirrors each To-row of a JO program, with the step and
    // variant the delivery log lacks. A person re-enters p-onboard every six
    // months, so participant records outnumber people.
    // The step-error program (and any program marked freshEntry) admits its people afresh every month (so its admissions are recent).
    const entry = program.id === "p-onboard" ? Math.floor(program.months.indexOf(month) / 6) : program.stepErrors || program.freshEntry ? program.months.indexOf(month) : 0;
    const parId = `par-${program.id}-${person}-${entry}`;
    if (!participants.has(parId)) {
      // The state cycles; a one-off program's participants have all finished (p-once: a finished campaign).
      // The lapsed digest keeps people in flight (so it is late, not finished). A fixedState program's are all one state.
      const state = program.fixedState ?? (program.id === "p-once" ? "COMPLETED" : program.id === "p-lapsed" ? "ACTIVE" : PARTICIPANT_STATES[participants.size % PARTICIPANT_STATES.length]);
      // Admitted (CreatedAt) at the first send; a participant who fell off at a step carries the product's
      // wording and was last touched when it fell (the platform's errors at the one incident; the step-error
      // program's this month). The underscore key is the oracle's. A sendFail program's drops are the Send Email
      // step's own (the three wordings after the first two), in turn.
      const reasons = STEP_REASONS[state] ?? null;
      const reason = reasons ? reasons[state === "DROP" && program.sendFail ? 2 + (participants.size % 3) : program.stepErrors ? 1 % reasons.length : 0] : null;
      const modified = state === "SYSTEM_ERROR" ? (program.stepErrors ? "2026-09-12T03:00:00.000Z" : PLATFORM_INCIDENT) : executed;
      participants.set(parId, { Gsid: parId, AdvancedOutreachId: program.id, ParticipantState: state, ParticipantSourceType: "QUERY_BUILDER", CreatedAt: executed, ModifiedAt: modified, FailureReasons: reason ? reason.text(step.stepName ?? "Step") : null, _stepKind: reason?.kind ?? null });
    }
    const variantId = step.variants[n % step.variants.length];
    joLog.push({
      Gsid: `jo-${String(n).padStart(5, "0")}`, AdvancedOutreachId: program.id, StepId: step.stepId,
      EmailTemplateId: tpl, EmailTemplateVarianceId: variantId, EmailTemplateVarianceName: variantId ? `${variantId} name` : null,
      CreatedAt: executed, EmailSendTime: sent ? executed : null,
      EmailSend: sent, EmailOpened: opened, Bounce: bounced, Rejected: rejected,
      Unsubscribed: row.IsUnsubscribed === "YES", Spam: row.IsSpam === "YES", EmailClicked: !!links,
      AddressType: "To", ToAddress: email, EmailLogId: gsid, GsParticipantId: parId,
    });
    if (program.survey) {
      const responded = sent && n % 4 === 0;
      const partial = responded && n % 12 === 0;
      // One response in three lands the month AFTER the send.
      const respMonth = n % 3 === 0 ? monthsBetween(month, "2099-12")[1] : month;
      surveyRows.push({
        Gsid: `sp-${String(n).padStart(5, "0")}`, AOParticipantId: parId, Responded: responded,
        RespondedDate: responded ? `${respMonth}-${day}T12:00:00.000Z` : null,
        ResponseStatus: responded ? (partial ? "Partially Submitted" : "Submitted") : sent ? "Not Responded" : "Undelivered Or Bounced",
        SurveyOpened: responded || n % 2 === 0,
      });
    }
  };

  const listed = [...PROGRAMS, ...(variant.ownSiteUnsub ? [OWN_SITE] : []), ...(variant.massDay ? [BLAST] : []), ...(variant.silent ? [QUIET, NEVER] : []), ...(variant.cadence ? CADENCE : []), ...(variant.signals ? SIGNALS : [])];
  // A variant's program goes last, so every other send keeps its number.
  for (const program of [...PROGRAMS, UNLISTED, DELETED, ...(variant.ownSiteUnsub ? [OWN_SITE] : []), ...(variant.silent ? [QUIET] : []), ...(variant.cadence ? CADENCE : []), ...(variant.signals ? SIGNALS : [])]) {
    for (const month of program.months) {
      for (const step of program.steps) {
        if (step.noSends) continue;
        if (program.internalOnly) {
          for (const p of INTERNAL_PEOPLE) send(program, step, month, { account: null, person: p.id, email: p.email });
          continue;
        }
        for (const a of program.accounts) {
          for (let k = 0; k < program.perAccount; k++) {
            const person = `pe-${pad(a + 1)}-${k}`;
            send(program, step, month, { account: ACCOUNTS[a].Gsid, person, email: `user${k}@c${pad(a + 1)}.example.com` });
          }
        }
        // One internal recipient rides a customer program (the class split),
        // and one send has no company link at all (its own bucket).
        if (program.internalOn != null) send(program, step, month, { account: ACCOUNTS[program.internalOn].Gsid, person: INTERNAL_PEOPLE[0].id, email: INTERNAL_PEOPLE[0].email });
        if (program.id === "p-onboard") send(program, step, month, { account: null, person: "pe-orphan", email: "orphan@nolink.example.org" });
      }
      // CC copies and a non-JO source: both must be left out and counted.
      if (program.id === "p-onboard") {
        send(program, program.steps[0], month, { account: ACCOUNTS[0].Gsid, person: "pe-cc", email: "cc@c01.example.com", addressType: "CC" });
        send({ id: "cockpit-1", name: "Cockpit", months: [] }, { templateId: null, variants: [null] }, month, { account: ACCOUNTS[1].Gsid, person: "pe-02-0", email: "user0@c02.example.com", source: "COCKPIT" });
      }
    }
  }
  if (variant.massDay) {
    for (const [i, a] of BLAST_ACCOUNTS.entries()) send(BLAST, BLAST.steps[0], variant.massMonth ?? "2026-07", { account: a.Gsid, person: `pe-b${pad(i + 1)}`, email: `${BLAST_NAMES[i % BLAST_NAMES.length]}${i}@b${pad(i + 1)}.example.org`, onDay: "14" });
  }
  // A survey response that no JO program owns (another distribution channel).
  surveyRows.push({ Gsid: "sp-other", AOParticipantId: null, Responded: true, RespondedDate: "2026-07-09T12:00:00.000Z", ResponseStatus: "Submitted", SurveyOpened: true });

  // Responses to p-nps from before any window the suites pull: its all-time
  // counts are larger than any window's, as on a program older than the window.
  for (const [i, status] of ["Submitted", "Submitted", "Partially Submitted", null].entries()) {
    const parId = `par-p-nps-early-${i}`;
    participants.set(parId, { Gsid: parId, AdvancedOutreachId: "p-nps", ParticipantState: "COMPLETED", ParticipantSourceType: "QUERY_BUILDER", CreatedAt: `2025-03-0${i + 1}T09:00:00.000Z`, ModifiedAt: `2025-03-1${i}T12:00:00.000Z`, FailureReasons: null, _stepKind: null });
    surveyRows.push({ Gsid: `sp-early-${i}`, AOParticipantId: parId, Responded: status != null, RespondedDate: status ? `2025-03-1${i}T12:00:00.000Z` : null, ResponseStatus: status ?? "Not Responded", SurveyOpened: true });
  }

  // Test participants of p-nps (F-474): three rows the survey figures leave out,
  // one of them a submitted response inside the window.
  for (const [i, status] of ["Submitted", null, null].entries()) {
    const parId = `par-p-nps-test-${i}`;
    participants.set(parId, { Gsid: parId, AdvancedOutreachId: "p-nps", ParticipantState: "COMPLETED", ParticipantSourceType: "QUERY_BUILDER", CreatedAt: "2026-07-15T09:00:00.000Z", ModifiedAt: "2026-07-20T12:00:00.000Z", FailureReasons: null, _stepKind: null });
    surveyRows.push({ Gsid: `sp-test-${i}`, AOParticipantId: parId, Responded: status != null, RespondedDate: status ? "2026-07-20T12:00:00.000Z" : null, ResponseStatus: status ?? "Not Responded", SurveyOpened: true, TestParticipant: true });
  }
  for (const r of surveyRows) if (!("TestParticipant" in r)) r.TestParticipant = false;

  // Participants the programs refused at entry: one row each, with the reason as the product wrote it and
  // the day the same participant was LAST refused (ModifiedAt moves when the key is refused again; measured).
  // p-gone's are a deleted program's and must be left out. p-onboard's refusals of the window's months are spread
  // over July to September 2026 so the per-month table and the samples have something to read; p-renew's all
  // fall in April and May 2026 — inside the pull's window, BEFORE the day window — so a program with refusals the
  // per-month table shows but none still happening is never picked for a sample (F-484, redesigned 2026-10-08).
  const failedParticipants = [];
  const refusedOn = (i) => `2026-0${7 + (i % 3)}-${pad(1 + (i % 27))}T06:00:00.000Z`;
  const refusedBeforeDayWindow = (i) => `2026-0${4 + (i % 2)}-${pad(1 + i)}T06:00:00.000Z`;
  // p-nps's two are recent too, so a cap of one program has one to name.
  for (const [programId, count] of /** @type {Array<[string, number]>} */ ([["p-onboard", 7], ["p-renew", 4], ["p-nps", 2], ["p-gone", 2]])) {
    for (let i = 0; i < count; i++) {
      const reason = FAILURE_REASONS[(i + (programId === "p-renew" ? 1 : 0)) % FAILURE_REASONS.length];
      failedParticipants.push({ Gsid: `fp-${programId}-${i}`, AdvancedOutreachId: programId, FailureReasons: reason.text(i), OccurrenceCount: 1 + (i % 3), ModifiedAt: programId === "p-renew" ? refusedBeforeDayWindow(i) : refusedOn(i), _failureKind: reason.kind });
    }
  }
  // The chronic variant (F-484, redesigned): p-onboard's page-and-a-half of Send Email opt-out refusals are the
  // NEWEST rows, each refused once; its twenty null-address refusals are older in the window and each refused forty
  // times or more — the wording that dominates the program, which a newest-first page could not see.
  for (let i = 0; i < (variant.chronicFailures ? 150 : 0); i++) {
    failedParticipants.push({ Gsid: `fp-chronic-new-${i}`, AdvancedOutreachId: "p-onboard", FailureReasons: `GlobalOptOut recipient(to) email first.last${i}@c0${(i % 9) + 1}.example.com' in Step 'Send Email'`, OccurrenceCount: 1, ModifiedAt: `2026-09-${pad(10 + (i % 5))}T${pad(i % 24)}:${pad(i % 60)}:00.000Z`, _failureKind: "opt-out-at-send" });
  }
  for (let i = 0; i < (variant.chronicFailures ? 20 : 0); i++) {
    failedParticipants.push({ Gsid: `fp-chronic-old-${i}`, AdvancedOutreachId: "p-onboard", FailureReasons: NULL_EMAIL_REASONS[i % NULL_EMAIL_REASONS.length], OccurrenceCount: 40 + i, ModifiedAt: `2026-09-01T0${i % 10}:00:00.000Z`, _failureKind: "null-email" });
  }
  // The large variant: most failures share one wording with a distinct value in each (F-484's class).
  for (let i = 0; i < (variant.manyFailures ?? 0); i++) {
    failedParticipants.push({ Gsid: `fp-many-${i}`, AdvancedOutreachId: "p-onboard", FailureReasons: FAILURE_REASONS[1].text(1000 + i), OccurrenceCount: 1, ModifiedAt: refusedOn(i), _failureKind: FAILURE_REASONS[1].kind });
  }
  // The outsider (F-484 reopened): the draft program, never selected, refused more participants this month
  // than a sample page holds — a tenant-wide first page would be all theirs.
  for (let i = 0; i < (variant.outsiderFailures ?? 0); i++) {
    failedParticipants.push({ Gsid: `fp-outsider-${i}`, AdvancedOutreachId: "p-draft", FailureReasons: FAILURE_REASONS[0].text(i), OccurrenceCount: 1, ModifiedAt: `2026-09-14T0${i % 10}:00:00.000Z`, _failureKind: FAILURE_REASONS[0].kind });
  }
  // The signals variant's refusals: p-refused's recent ones carry the UNEXPECTED null-email wording beside
  // expected ones; p-nobody's are all expected (and older).
  if (variant.signals) {
    // Four expected refusals, four null addresses (one per field label the platform writes, cycling) and four of a
    // wording no list knows: the split reads 4 business-rule, 4 bad-address (ONE category), 4 unclassified (F-484).
    for (let i = 0; i < 12; i++) failedParticipants.push({ Gsid: `fp-refused-${i}`, AdvancedOutreachId: "p-refused", FailureReasons: i % 3 === 0 ? FAILURE_REASONS[0].text(i) : i % 3 === 1 ? NULL_EMAIL_REASONS[Math.floor(i / 3) % NULL_EMAIL_REASONS.length] : UNKNOWN_REASON, OccurrenceCount: 1 + i, ModifiedAt: `2026-09-${pad(2 + i)}T06:00:00.000Z`, _failureKind: i % 3 === 0 ? "already-in-list" : i % 3 === 1 ? "null-email" : "unknown-wording" });
    // One participant of the step-errors program fell off for a reason the shipped step list does not name.
    participants.set("par-steperr-unknown", { Gsid: "par-steperr-unknown", AdvancedOutreachId: "p-steperr", ParticipantState: "DROP", ParticipantSourceType: "QUERY_BUILDER", CreatedAt: "2026-09-10T09:00:00.000Z", ModifiedAt: "2026-09-12T09:00:00.000Z", FailureReasons: UNKNOWN_STEP_REASON, _stepKind: "unknown-step" });
    for (let i = 0; i < 6; i++) failedParticipants.push({ Gsid: `fp-nobody-${i}`, AdvancedOutreachId: "p-nobody", FailureReasons: FAILURE_REASONS[i % 2 === 0 ? 0 : 2].text(i), OccurrenceCount: 1 + i, ModifiedAt: `2026-09-${pad(2 + i)}T06:00:00.000Z`, _failureKind: FAILURE_REASONS[i % 2 === 0 ? 0 : 2].kind });
  }
  // Each program's participant sources with the time they last synced (the ingest heartbeat; F-491): one
  // active row per documented program, plus one superseded version of p-onboard's that the standing filter
  // must leave out. A program with no `lastSync` has never synced.
  const sourceRows = [];
  const syncOf = (p) => p.lastSync ?? (p.id === "p-onboard" ? "2026-09-14 08:02:11" : p.id === "p-nps" ? "2026-09-01 09:03:40" : p.id === "p-quarter" ? "2026-07-01 09:00:12" : p.id === "p-once" ? "2026-03-01 09:00:00" : p.id === "p-renew" ? "2026-03-02 10:00:00" : null);
  for (const p of listed) {
    if (!p.steps.length) continue;
    sourceRows.push({ Gsid: `psc-${p.id}`, AdvancedOutreachId: p.id, ParticipantSourceType: p.schedules ? "QUERY_BUILDER" : "CSV", LastSyncedOn: syncOf(p), ActiveVersion: true, Deleted: false, ParticipantOperationType: "ADD_ALL_PARTICIPANT_IN_POWER_LIST" });
  }
  sourceRows.push({ Gsid: "psc-p-onboard-v1", AdvancedOutreachId: "p-onboard", ParticipantSourceType: "QUERY_BUILDER", LastSyncedOn: "2025-12-01 08:00:00", ActiveVersion: false, Deleted: false, ParticipantOperationType: "ADD_ALL_PARTICIPANT_IN_POWER_LIST" });

  if (variant.extraJoRow) joLog.push({ ...joLog.find((r) => r.AdvancedOutreachId === "p-onboard" && r.CreatedAt.startsWith("2026-08")), Gsid: "jo-extra", EmailLogId: null });

  // A JSON-path field (JSONSTRING) is declared neither filterable nor groupable, as the real schema declares it (S3b).
  const fields = (names, types = {}) => names.map((fieldName) => {
    const dataType = types[fieldName] ?? "STRING";
    const json = dataType === "JSONSTRING";
    return { fieldName, dataType, meta: { filterable: !json, groupable: !json, aggregatable: true } };
  });
  const schemas = {
    email_log_v2: fields(
      ["Gsid", "Source", "SourceId", "SourceName", "AddressType", "EmailTemplateId", "EmailTemplateName", "ExecutedDate", "SentDate", "IsSent", "IsOpened", "IsBounced", "IsRejected", "IsUnsubscribed", "IsSpam", "BounceType", "BouncedReason", "LowerCaseEmailId", "GsCompanyId", "GsPersonId", "LinkClickedCount", "LinkClickedJson"],
      { Gsid: "GSID", ExecutedDate: "DATETIME", SentDate: "DATETIME", LowerCaseEmailId: "EMAIL", GsCompanyId: "LOOKUP", GsPersonId: "LOOKUP", LinkClickedCount: "NUMBER" }
    ),
    ao_emails: fields(
      ["Gsid", "AdvancedOutreachId", "StepId", "EmailTemplateId", "EmailTemplateVarianceId", "EmailTemplateVarianceName", "CreatedAt", "EmailSendTime", "EmailSend", "EmailOpened", "Bounce", "Rejected", "Unsubscribed", "Spam", "EmailClicked", "AddressType", "ToAddress", "EmailLogId", "GsParticipantId"],
      { Gsid: "GSID", CreatedAt: "DATETIME", EmailSendTime: "DATETIME", EmailSend: "BOOLEAN", EmailOpened: "BOOLEAN", Bounce: "BOOLEAN", Rejected: "BOOLEAN", Unsubscribed: "BOOLEAN", Spam: "BOOLEAN", EmailClicked: "BOOLEAN", EmailLogId: "LOOKUP", GsParticipantId: "LOOKUP" }
    ),
    survey_participant: fields(
      ["Gsid", "AOParticipantId", "Responded", "RespondedDate", "ResponseStatus", "SurveyOpened", "TestParticipant"],
      { Gsid: "GSID", AOParticipantId: "LOOKUP", Responded: "BOOLEAN", RespondedDate: "DATETIME", SurveyOpened: "BOOLEAN", TestParticipant: "BOOLEAN" }
    ),
    company: fields(["Gsid", "Name", "Industry"], { Gsid: "GSID" }),
    ao_failed_participants: fields(["Gsid", "AdvancedOutreachId", "FailureReasons", "OccurrenceCount", "ModifiedAt"], { Gsid: "GSID", FailureReasons: "JSONSTRING", OccurrenceCount: "NUMBER", ModifiedAt: "DATETIME" }),
    // FailureReasons is a plain STRING here (filterable: CONTAINS works), unlike the refusal object's JSON-path field (measured 2026-10-07).
    ao_participants: fields(["Gsid", "AdvancedOutreachId", "ParticipantState", "ParticipantSourceType", "CreatedAt", "ModifiedAt", "FailureReasons"], { Gsid: "GSID", CreatedAt: "DATETIME", ModifiedAt: "DATETIME" }),
    ao_participant_source_configuration: fields(["Gsid", "AdvancedOutreachId", "ParticipantSourceType", "LastSyncedOn", "ActiveVersion", "Deleted", "ParticipantOperationType"], { Gsid: "GSID", LastSyncedOn: "DATETIME", ActiveVersion: "BOOLEAN", Deleted: "BOOLEAN" }),
  };
  if (variant.noHealthObjects) { delete schemas.ao_failed_participants; delete schemas.ao_participants; delete schemas.ao_participant_source_configuration; }
  if (variant.dropSchemaField) {
    const { object, field } = variant.dropSchemaField;
    schemas[object] = schemas[object].filter((f) => f.fieldName !== field);
  }
  if (variant.noSurveyObject) delete schemas.survey_participant;

  const companies = [...ACCOUNTS.map((a) => (variant.hostileAccount && a.Gsid === "co-03" ? { ...a, Name: HOSTILE_ACCOUNT_NAME } : a)), ...UNSENT_ACCOUNTS, ...(variant.massDay ? BLAST_ACCOUNTS : [])];
  const tables = { email_log_v2: log, ao_emails: joLog, survey_participant: surveyRows, company: companies, ao_participants: [...participants.values()], ao_failed_participants: failedParticipants, ao_participant_source_configuration: sourceRows };
  const byGsid = Object.fromEntries(Object.entries(tables).map(([name, rows]) => [name, new Map(rows.map((r) => /** @type {[string, *]} */ ([r.Gsid, r])))]));
  const token = variant.token ?? { state: "valid", seconds: 3200 };
  return {
    variant, tables, schemas, byGsid, token,
    // baseUrl (S5): the tenant whoami names; a variant moves it so the wrong-tenant refusal can be driven.
    baseUrl: variant.baseUrl ?? "https://acme.gainsightcloud.com",
    listed,
    describable: new Map([...listed, UNLISTED].map((p) => [p.id, p])),
    serverMax: variant.serverMax ?? 5000,
    listMax: variant.listMax ?? 1000,
    // Saved reports (NAT-2): what `rp create` saved, by id. The spawned fake keeps them in its state folder.
    /** @type {Map<string, *>} */
    reports: new Map(),
  };
}

// What `jo p describe` returns for a program, and what a KB doc embeds: the
// design as an embedded-JSON stepJson whose email action is embedded AGAIN.
export function programPayload(p) {
  const stepJson = p.steps.map((s) => ({
    stepId: s.stepId, stepName: s.stepName ?? null, order: s.order ?? null, stepType: "EMAIL",
    emailActionJson: JSON.stringify({ emailTemplateId: s.templateId, emailTemplateName: s.templateId ? TEMPLATE_NAMES[s.templateId] : null, variantMappings: [] }),
  }));
  return {
    result: true,
    requestId: "00000000-0000-4000-8000-000000000001",
    data: {
      advancedOutreach: {
        advancedOutreachId: p.id, advancedOutreachName: p.name, advancedOutreachModel: p.model, advancedOutreachModelName: p.modelName,
        advancedOutreachType: p.type, advancedOutreachStatus: p.statuses[0], folderId: p.folderId, stepJson: JSON.stringify(stepJson),
        // A schedule sits on the participant source, as embedded JSON; the source carries its last sync too.
        ...(p.schedules ? { participantSourceConfigurations: [{ participantSourceConfigurationId: `psc-${p.id}`, participantSourceType: "QUERY", lastSyncedOn: p.lastSync ? Date.parse(p.lastSync.replace(" ", "T") + "Z") : null, scheduleInfo: JSON.stringify({ schedules: p.schedules }) }] } : {}),
      },
      versions: [],
    },
  };
}
export const listedPrograms = () => PROGRAMS;

// A tenant KB folder, as writeFiles() input: the manifest plus one full program
// doc per listed program that has a design — except p-promo, which the KB has
// no doc for (its template gets no step name), and p-unlisted, which the list
// never showed setup.
export function kbFiles(slug = "acme-prod", variant = {}) {
  const files = {
  };
  const inventory = {};
  for (const p of [...PROGRAMS, ...(variant.cadence ? CADENCE : []), ...(variant.signals ? SIGNALS : [])]) {
    if (!p.steps.length || p.id === "p-promo" || (p.noDoc && !variant.documentAll)) continue;
    files[`${slug}/journey/${p.id}.md`] = [
      `# ${p.name}`, "",
      "> Full describe doc — generated by describe-batch.mjs, captured 2026-01-15T00:00:00.000Z.", "",
      `- key: journey/${p.id}`, `- id: ${p.id}`, `- name: ${p.name}`, "",
      "```json", JSON.stringify(programPayload(p), null, 2), "```", "",
    ].join("\n");
    // When the doc was last checked against the tenant: what a schedule result read from it is "as of".
    // A full inventory entry (S5: the entry command's re-documentation selects by domain and status through the manifest script).
    inventory[`journey/${p.id}`] = { id: p.id, domain: "journey", status: "documented", depth: "full", last_verified: p.id === "p-onboard" ? "2026-09-01T00:00:00.000Z" : "2026-08-20T00:00:00.000Z", doc_path: `${slug}/journey/${p.id}.md` };
  }
  // The template docs (TPL-1), through the plugin's own renderer from the same payloads the stand-in CLI answers, each
  // with a full inventory entry (the gap-fill's manifest verbs select by status and domain) under the templates
  // domain's recording (its id field is what a gap registration passes).
  for (const [id, day] of Object.entries(TEMPLATE_DOCS)) {
    files[`${slug}/${TEMPLATES_DOMAIN}/${id}.md`] = renderTemplateDoc(templatePayload(id), { key: `${TEMPLATES_DOMAIN}/${id}`, linkRules: NON_CONTENT_LINK_RULES }).doc;
    inventory[`${TEMPLATES_DOMAIN}/${id}`] = { id, domain: TEMPLATES_DOMAIN, status: "documented", depth: "full", last_verified: `${day}T00:00:00.000Z`, doc_path: `${slug}/${TEMPLATES_DOMAIN}/${id}.md` };
  }
  // tpl-day7: a LEGACY doc, written by hand the way the renderer wrote docs before the link-tracking bullet existed —
  // no reading (a never-clicked template whose doc carries none reads unknown, and the plan lists it for a re-read),
  // and a body that is hostile plain text: a literal script element and a raw token, which a page escapes.
  files[`${slug}/${TEMPLATES_DOMAIN}/tpl-day7.md`] = [
    "# Acme Day 7", "",
    `- key: ${TEMPLATES_DOMAIN}/tpl-day7`,
    "- subject: Day 7: how is it going?",
    "- folderId: 501 · active: true · transactional: false",
    "- variants: 0 · builderVersion: 2 · system: false · published: true",
    "- created: 2025-06-01 08:00:00 UTC by Jordan",
    "- modified: 2026-01-20 08:00:00 UTC by Leah",
    "",
    "> Full HTML body not stored (~50 KB/template) — re-fetch:",
    "> `gs-admin --json jo email template --id tpl-day7`",
    "",
    "## Body (plain text)", "",
    "It has been a week since you joined Acme. <script>alert(1)</script> Need a hand? Reply to this email, ${unresolved::token}.",
    "",
  ].join("\n");
  inventory[`${TEMPLATES_DOMAIN}/tpl-day7`] = { id: "tpl-day7", domain: TEMPLATES_DOMAIN, status: "documented", depth: "full", last_verified: "2026-09-02T00:00:00.000Z", doc_path: `${slug}/${TEMPLATES_DOMAIN}/tpl-day7.md` };
  const domains_indexed = { [TEMPLATES_DOMAIN]: { at: "2026-01-15T00:00:00.000Z", idField: "templateId", itemsPath: "data.emailTemplates", listCommand: "gs-admin --json jo email templates" } };
  files[`${slug}/_manifest.json`] = JSON.stringify({ slug, baseUrl: "https://acme.gainsightcloud.com", environment: "production", created: "2026-01-01T00:00:00.000Z", last_refresh: null, domains_indexed, inventory }, null, 2);
  return files;
}

// ── The stand-in CLI ─────────────────────────────────────────────────────────
const REQUEST_ID = "Request ID: 00000000-0000-4000-8000-000000000000";
export const FAULT_TEXT = {
  timeout: `Error: The query has timed out. Reduce data by applying filters.\n${REQUEST_ID}`,
  unfilterable: `Error: Unrecognized data type found in Filter or Ranking fields. Modify the data type to run the report.\n${REQUEST_ID}`,
  "not-found": `Error: Advanced Outreach not found\n${REQUEST_ID}`,
  auth: "Error: Access token has expired. Run `gs-admin login` to re-authenticate.",
  outage: `Error: The communication with the external API could not be established due to a network outage. Try again later. If the issue persists, contact Gainsight Support for further assistance.\n${REQUEST_ID}`,
  generic: `Error: The request could not be processed. Contact Gainsight Support for more information.\n${REQUEST_ID}`,
  // CLI 1.0.11 and later refuse an unknown field by name before any request (F-549): the
  // words carry "not found", but they describe the query, not a missing asset. The two
  // lines are the real stderr captured at 1.0.12 (F-551; dev VALIDATION, CP-6 (f)): no
  // Request ID — the CLI refused before any request — and a case-only miss is ACCEPTED
  // there (the filter field resolves case-insensitively), so the example is a name that
  // is really unknown.
  "field-refused": `Error: Field "Nmae" not found on email_log_v2. Did you mean "Name"? List the object's fields with \`rp schema email_log_v2\`.`,
  "filter-field-refused": `Error: Filter field "NoSuchField" not found on email_log_v2. List the object's fields with \`rp schema email_log_v2\`.`,
};
const WARN_TEXT = "[report] normalizeGroupByDedup: removed 1 showField(s) already present in groupByFields.";

const flagValue = (argv, name) => {
  const i = argv.indexOf(name);
  return i === -1 ? undefined : argv[i + 1];
};
const fail = (stderr, status = 1) => ({ status, stdout: "", stderr });
const ok = (payload, stderr = "") => ({ status: 0, stdout: typeof payload === "string" ? payload : JSON.stringify(payload), stderr });

const numCell = (v) => ({ k: v, v, s: "", fv: String(v) });
const monthCell = (iso) => {
  if (iso == null) return { fv: "" };
  const y = iso.slice(0, 4);
  const m = iso.slice(5, 7);
  return { k: `${y}-${m}-01`, v: `${m}-01-${y}`, fv: `${MON[Number(m) - 1]}-${y}` };
};
const dayCell = (iso) => {
  if (iso == null) return { fv: "" };
  const [y, m, d] = [iso.slice(0, 4), iso.slice(5, 7), iso.slice(8, 10)];
  return { k: `${y}-${m}-${d}`, v: `${m}-${d}-${y}`, fv: `${d}-${MON[Number(m) - 1]}-${y}` };
};
const plainCell = (v, type) => {
  if (v == null) return { fv: "" };
  if (type === "NUMBER") return numCell(v);
  if (type === "DATETIME") return { k: v, v, fv: v.slice(0, 10) };
  if (typeof v === "boolean") return { k: v, v, fv: v ? "Yes" : "No" };
  return { v, fv: String(v) };
};

function hopValue(tenant, row, fieldPath) {
  const hop = fieldPath.hops[0];
  const id = row[hop.through];
  if (id == null) return null;
  const target = tenant.byGsid[hop.to]?.get(id);
  if (target) return target[fieldPath.leaf] ?? null;
  // A lookup target this fixture does not materialise (person): its Gsid is
  // the id the row carries.
  return fieldPath.leaf === "Gsid" ? id : null;
}

function evalCond(row, c, types) {
  const name = c?.leftOperand?.fieldName;
  if (!types.has(name)) return true; // unknown field: the condition is silently dropped
  const x = row[name];
  const val = c?.rightOperand?.value;
  const day = (v) => String(v).slice(0, 10);
  switch (c.operator) {
    case "EQ": return x === val;
    case "NE": return x !== val; // keeps nulls
    case "IN": return Array.isArray(val) && val.includes(x);
    case "NOT_IN": return !(Array.isArray(val) && val.includes(x)); // keeps nulls (measured on the company lookup)
    case "GT": return typeof x === "number" && x > val;
    case "GTE": return x == null ? true : day(x) >= val; // a null date acts as later than any date
    case "LT": return x == null ? false : day(x) < val;
    case "CONTAINS": return typeof x === "string" && x.includes(val);
    case "DOES_NOT_CONTAINS": return !(typeof x === "string" && x.includes(val));
    case "ENDS_WITH": return typeof x === "string" && x.endsWith(val);
    case "IS_NULL": return x == null;
    case "IS_NOT_NULL": return x != null;
    default: throw new Error(`Error: The filter operator cannot be left blank.\n${REQUEST_ID}`);
  }
}

function rpRun(argv, tenant) {
  const object = flagValue(argv, "--object");
  const schema = tenant.schemas[object];
  if (!schema) return fail(FAULT_TEXT.generic);
  const types = new Map(schema.map((f) => [f.fieldName, f.dataType]));
  const limit = flagValue(argv, "--limit");
  if (limit !== undefined && Number(limit) > 2000) return fail(`Error: --limit ${limit} exceeds the server cap of 2000. Reduce --limit to 2000 or lower.`);
  let show, group, where;
  try {
    show = JSON.parse(flagValue(argv, "--show-fields") ?? "[]");
    group = JSON.parse(flagValue(argv, "--group-by") ?? "[]");
    where = JSON.parse(flagValue(argv, "--where-filters") ?? '{"conditions":[]}');
  } catch {
    return fail("Error: whereFilters must be object");
  }
  if (!where || typeof where !== "object" || Array.isArray(where)) return fail("Error: whereFilters must be object");
  // The CLI's request normalizer, before anything is sent: keyed by object and
  // field name alone (a lookup path by its target object and leaf).
  const keyOf = (e) => (e.fieldPath ? `${e.fieldPath.hops[e.fieldPath.hops.length - 1].to}::${e.fieldPath.leaf}` : `${object}::${e.name}`);
  let dedupWarning = "";
  if (group.length) {
    const grouped = new Set(group.map(keyOf));
    const kept = show.filter((e) => !grouped.has(keyOf(e)));
    if (kept.length < show.length) dedupWarning = `[report] normalizeGroupByDedup: removed ${show.length - kept.length} showField(s) already present in groupByFields.`;
    show = kept;
  }
  if (!show.length) return fail(`${dedupWarning ? `${dedupWarning}\n` : ""}Error: Report must have at least one entry in showFields (spec §2.1, EMPTY_SHOW_ME_FIELDS).`);
  // A JSON-typed field can be shown, never grouped by or distinct-counted: the
  // server fails with a text that reads like an outage.
  if ([...group, ...show.filter((e) => e.aggregation === "COUNT_DISTINCT")].some((e) => !e.fieldPath && types.get(e.name) === "JSONSTRING")) return fail(FAULT_TEXT.outage);
  // A condition on a field the schema declares not filterable fails whatever the operator (measured S3b).
  const filterable = new Map(schema.map((f) => [f.fieldName, f.meta?.filterable !== false]));
  if ((where.conditions ?? []).some((c) => filterable.has(c?.leftOperand?.fieldName) && !filterable.get(c.leftOperand.fieldName))) return fail(FAULT_TEXT.unfilterable);
  let rows;
  try {
    rows = tenant.tables[object].filter((r) => (where.conditions ?? []).every((c) => evalCond(r, c, types)));
  } catch (e) {
    return fail(e.message);
  }
  // A lookup path in a group-by or an aggregate is an inner join: a row whose
  // lookup is null is gone from the whole answer.
  for (const e of [...group, ...show.filter((x) => x.aggregation)]) {
    if (e.fieldPath) rows = rows.filter((r) => hopValue(tenant, r, e.fieldPath) != null);
  }

  const groupKeyAndCell = (g, row) => {
    if (g.fieldPath) {
      const hop = g.fieldPath.hops[0];
      const v = hopValue(tenant, row, g.fieldPath);
      return [`${hop.to}_${hop.through}__gr_${g.fieldPath.leaf}`, v == null ? { fv: "" } : { v, fv: String(v) }];
    }
    if (g.summarize === "Month") return [`summarize_month_of_${object}_${g.name}`, monthCell(row[g.name])];
    if (g.summarize === "Day") return [`summarize_day_of_${object}_${g.name}`, dayCell(row[g.name])];
    // Grouping on a LOOKUP resolves to the target's name field, which is empty:
    // no `v`, and every row lands in ONE group.
    if (types.get(g.name) === "LOOKUP") return [`${object}_${g.name}__gr_Name`, { fv: "" }];
    return [`${object}_${g.name}`, plainCell(row[g.name], types.get(g.name) === "NUMBER" ? "NUMBER" : null)];
  };
  const aggregate = (s, members) => {
    if (s.aggregation === "COUNT") return [`count_of_${object}_${s.name}`, numCell(members.length)];
    if (s.aggregation === "SUM") return [`sum_of_${object}_${s.name}`, numCell(members.reduce((x, r) => x + (typeof r[s.name] === "number" ? r[s.name] : 0), 0))];
    if (s.aggregation === "COUNT_DISTINCT") {
      if (s.fieldPath) {
        const hop = s.fieldPath.hops[0];
        const set = new Set(members.map((r) => hopValue(tenant, r, s.fieldPath)).filter((v) => v != null));
        return [`count_distinct_of_${hop.to}_${s.fieldPath.leaf}`, numCell(set.size)];
      }
      if (types.get(s.name) === "LOOKUP") return [`count_distinct_of_${object}_Name`, numCell(members.length ? 1 : 0)];
      return [`count_distinct_of_${object}_${s.name}`, numCell(new Set(members.map((r) => r[s.name]).filter((v) => v != null)).size)];
    }
    throw new Error(`Error: The aggregation function selected is not valid. Supported function is [SUM, MIN, MAX, COUNT, COUNT_DISTINCT, AVG, MEDIAN].\n${REQUEST_ID}`);
  };

  let out;
  try {
    if (group.length || show.every((s) => s.aggregation)) {
      const groups = new Map();
      for (const row of rows) {
        const cells = group.map((g) => groupKeyAndCell(g, row));
        const key = JSON.stringify(cells.map(([, c]) => ("k" in c ? c.k : "v" in c ? c.v : null)));
        if (!groups.has(key)) groups.set(key, { cells, members: [] });
        groups.get(key).members.push(row);
      }
      if (!group.length && !groups.size) groups.set("[]", { cells: [], members: [] });
      out = [...groups.values()].map(({ cells, members }) => Object.fromEntries(/** @type {Array<[string, *]>} */ ([...cells, ...show.map((s) => aggregate(s, members))])));
    } else {
      out = rows.map((row) =>
        Object.fromEntries(show.map((s) => (s.fieldPath ? groupKeyAndCell(s, row) : [`${object}_${s.name}`, plainCell(row[s.name], types.get(s.name))])))
      );
    }
  } catch (e) {
    return fail(e.message);
  }
  // A bounce reason is in `fv` on every row and in `v` on only some of them.
  for (const r of out) {
    const cell = r[`${object}_BouncedReason`];
    if (cell && typeof cell.v === "string" && cell.v.length % 2 === 1) delete cell.v;
  }
  out.reverse(); // rows are not returned in any useful order
  // --order-by sorts by a SHOWN field (measured 2026-10-07 on a DATETIME, DESC); an entry that is not shown fails.
  const orderBy = flagValue(argv, "--order-by");
  if (orderBy !== undefined) {
    let entries;
    try { entries = JSON.parse(orderBy); } catch { return fail("Error: orderBy must be an array"); }
    for (const e of entries) {
      if (![...show, ...group].some((s) => s.name === e.name)) return fail(`Error: orderBy entry ${e.name} must exist in showFields or groupBy (spec §10.14).\n${REQUEST_ID}`);
      const key = `${object}_${e.name}`;
      const val = (r) => r[key]?.k ?? r[key]?.v ?? "";
      out.sort((a, b) => (val(a) < val(b) ? -1 : val(a) > val(b) ? 1 : 0) * (e.order === "DESC" ? -1 : 1));
    }
  }
  const ps = flagValue(argv, "--page-size");
  const size = ps === undefined ? 50 : Number(ps) === -1 ? tenant.serverMax : Math.min(Number(ps), tenant.serverMax);
  return ok(out.slice(0, size), dedupWarning);
}

/**
 * Answer one invocation. `argv` is everything after the program word.
 * @param {string[]} argv
 * @param {ReturnType<typeof buildTenant>} tenant
 * @returns {{status: number, stdout: string, stderr: string}}
 */
export function answer(argv, tenant) {
  const words = argv.filter((t) => !t.startsWith("-"));
  if (words[0] === "whoami") {
    const t = tenant.token;
    const line = t.state === "valid" ? `Token: valid (expires in ${t.seconds}s)` : t.state === "expired" ? "Token: expired" : "Token: none — run 'gs-admin login'";
    return ok(`Base URL: ${tenant.baseUrl}\nAuth mode: not configured — run 'gs-admin login'\n${line}`);
  }
  if (tenant.token.state !== "valid") return fail(FAULT_TEXT.auth);
  if (words[0] === "rp" && words[1] === "run") return rpRun(argv, tenant);
  if (words[0] === "rp" && words[1] === "schema") {
    const object = flagValue(argv, "--object");
    const fields = tenant.schemas[object];
    return ok(fields ? { data: { objectName: object, fields } } : { data: {} });
  }
  if (words[0] === "jo" && words[1] === "p" && words[2] === "list") {
    const limit = Math.min(Number(flagValue(argv, "--limit") ?? 20), tenant.listMax);
    const page = Number(flagValue(argv, "--page") ?? 1);
    const all = tenant.listed;
    const rows = all.slice((page - 1) * limit, page * limit).map((p) => ({
      // When the program was last modified (0 = the list did not say; a doc older than it is behind the tenant, F-491).
      advancedOutreachId: p.id, advancedOutreachName: p.name, modified_date: p.modifiedDate ? Date.parse(p.modifiedDate) : 0, advancedOutreachModelName: p.modelName, folderId: p.folderId,
      advancedOutreachStatus: p.statuses, advancedOutreachType: p.type, advancedOutreachModel: p.model, gsid: `gs-${p.id}`, testrun: false,
      // What the list says of the participant sync (measured 2026-10-07: a boolean on every row).
      participantSyncScheduleDisabled: p.syncDisabled === true,
    }));
    if (tenant.variant.listNoEnvelope) return ok({ result: true, requestId: "r", data: { advancedOutreaches: all.slice(0, limit).map((p) => ({ advancedOutreachId: p.id, advancedOutreachName: p.name, advancedOutreachStatus: p.statuses })) } });
    const totalPages = Math.ceil(all.length / limit);
    return ok({ result: true, requestId: "r", data: { advancedOutreaches: rows, pageNumber: page, limit, lastPage: page >= totalPages, totalPages, totalRecords: all.length } });
  }
  if (words[0] === "jo" && words[1] === "p" && words[2] === "describe") {
    const p = tenant.describable.get(flagValue(argv, "--id"));
    return p ? ok(programPayload(p)) : fail(FAULT_TEXT["not-found"]);
  }
  // The sanctioned template fetch (TPL-1): what the gap-fill's describe-batch spawns, never the engagement adapter.
  // Either spelling of the path: `jo email template` as a skill's fence spells it, `jo e template` as the catalog's
  // short path does (what a tool call on the long-lived process is turned back into).
  if (words[0] === "jo" && (words[1] === "email" || words[1] === "e") && words[2] === "template") {
    const payload = templatePayload(flagValue(argv, "--id"));
    return payload ? ok(payload) : fail(`Error: Email template not found\n${REQUEST_ID}`);
  }
  if (words[0] === "rp" && words[1] === "create") return rpSave(argv, tenant, null);
  if (words[0] === "rp" && words[1] === "update") return rpSave(argv, tenant, flagValue(argv, "--id") ?? null);
  if (words[0] === "rp" && words[1] === "describe") return rpDescribe(argv, tenant);
  if (words[0] === "rp" && words[1] === "run-saved") return rpRunSaved(argv, tenant);
  return fail(`Error: command ${words.join(" ")} is not faked`);
}

// ── Saved reports (NAT-2): rp create / update / describe / run-saved ────────
// Modelled on the CLI's report handler at the pin (dist/artifacts/handlers/report.js and validators/report.js at
// 1.0.10, read off the source): the body is built from the schema (a where condition on a field the schema lacks is
// DROPPED silently, as for rp run; a condition keeps its value only — a `dateLiteral` beside it is lost, as
// enrichFilterConditions keeps `rightOperand.value` alone); a show-field list must not be empty; a pivoted group-by
// needs a GRID with two group-bys or more and exactly one pivoted; a KPI has no group-by and one show field;
// `describe --name` matches the exact name first, letter case ignored, and refuses a name only a fragment matches;
// `update` with show fields replaces the report's columns (so a column added in the UI goes); `run-saved` answers
// rows keyed by each column's LABEL with display-formatted string values (shapes/e-3). ASSUMED, as nothing measured
// them: what `create` prints on success, and the refusal text of a duplicate name. The scripts read neither (the
// id is read back by name through `describe`).
const DISPLAY_TYPES = ["PIE", "BAR", "COLUMN", "GRID", "LINE", "AREA", "STACKED_BAR", "STACKED_COLUMN", "BUBBLE", "D3BUBBLE", "SCATTER", "CHART", "COLUMN_LINE", "HEATMAP", "DONUT", "KPI", "WIDGET", "FUNNEL", "GAUGE"];
function rpSave(argv, tenant, updateId) {
  const existing = updateId ? tenant.reports.get(updateId) : null;
  if (updateId && !existing) return fail(`Error: Failed to fetch existing report definition for id "${updateId}".\n${REQUEST_ID}`);
  const object = flagValue(argv, "--object") ?? existing?.object;
  const name = (updateId ? flagValue(argv, "--new-name") : flagValue(argv, "--name")) ?? existing?.name;
  if (!name) return fail("Error: --name is required");
  if (!object || !tenant.schemas[object]) return fail(FAULT_TEXT.generic);
  const schema = tenant.schemas[object];
  let show, group, where;
  try {
    show = JSON.parse(flagValue(argv, "--show-fields") ?? JSON.stringify(existing?.show ?? []));
    group = JSON.parse(flagValue(argv, "--group-by") ?? JSON.stringify(existing?.group ?? []));
    where = JSON.parse(flagValue(argv, "--where-filters") ?? JSON.stringify(existing?.where ?? { conditions: [] }));
  } catch {
    return fail("Error: whereFilters must be object");
  }
  const display = flagValue(argv, "--display-type") ?? existing?.display ?? "GRID";
  if (!DISPLAY_TYPES.includes(display)) return fail(`Invalid input: /displayType must be equal to one of the allowed values`, 2);
  if (!Array.isArray(show) || !show.length) return fail("Error: Report must have at least one entry in showFields (spec §2.1, EMPTY_SHOW_ME_FIELDS).");
  const pivots = group.filter((g) => g.pivoted === true).length;
  if (pivots && !(display === "GRID" && group.length >= 2 && pivots === 1)) return fail("Error: A pivoted group-by requires reportDisplayType=GRID, at least 2 group-by fields and exactly one pivoted (spec §10.5).");
  if (display === "KPI" && (group.length || show.length > 1)) return fail("Error: KPI requires no group-by fields and at most one show field (spec §10.6).");
  const known = new Set(schema.map((f) => f.fieldName.toLowerCase()));
  for (const e of [...show, ...group]) if (!e.fieldPath && !known.has(String(e.name ?? "").toLowerCase())) return fail(`Error: Field "${e.name}" not found on object ${object}.\n${REQUEST_ID}`);
  const conditions = (where.conditions ?? []).filter((c) => known.has(String(c?.leftOperand?.fieldName ?? "").toLowerCase())).map((c) => ({ leftOperand: { fieldName: c.leftOperand.fieldName }, operator: c.operator ?? c.comparisonOperator, rightOperand: { value: c.rightOperand?.value ?? c.value } }));
  const lower = String(name).toLowerCase();
  if ([...tenant.reports.values()].some((r) => r.id !== updateId && r.name.toLowerCase() === lower)) return fail(`Error: A report named "${name}" already exists.\n${REQUEST_ID}`);
  const id = updateId ?? `rpt-${String(tenant.reports.size + 1).padStart(4, "0")}`;
  const replacedColumns = updateId && flagValue(argv, "--show-fields") !== undefined;
  tenant.reports.set(id, { id, name, object, show, group, where: { conditions }, display, uiColumns: replacedColumns ? [] : existing?.uiColumns ?? [] });
  return ok({ result: true, data: { reportId: id, reportName: name } });
}
function rpDescribe(argv, tenant) {
  const id = flagValue(argv, "--id");
  const name = flagValue(argv, "--name");
  let r = id ? tenant.reports.get(id) : null;
  if (!id && name) {
    const lower = name.toLowerCase();
    r = [...tenant.reports.values()].find((x) => x.name.toLowerCase() === lower) ?? null;
    if (!r) {
      const hits = [...tenant.reports.values()].filter((x) => x.name.toLowerCase().includes(lower));
      return fail(hits.length ? `Error: No report matches "${name}" exactly (consumerType: REPORT_BUILDER).\n${hits.map((h) => `    • ${h.name}   (id: ${h.id})`).join("\n")}` : `Error: No report named "${name}" found.\n${REQUEST_ID}`);
    }
  }
  if (!r) return fail(`Error: Failed to fetch saved report definition (id="${id ?? "<by name>"}").\n${REQUEST_ID}`);
  return ok({ result: true, data: { reportId: r.id, reportName: r.name, sourceDetails: { objectName: r.object }, showFields: r.show, groupByFields: r.group, whereFilters: r.where, reportDisplayType: r.display } });
}
function rpRunSaved(argv, tenant) {
  const id = flagValue(argv, "--id");
  const r = id ? tenant.reports.get(id) : null;
  if (!r) return fail(`Error: Failed to fetch saved report definition (id="${id ?? "<by name>"}").`);
  const run = rpRun(["rp", "run", "--object", r.object, "--show-fields", JSON.stringify(r.show), ...(r.group.length ? ["--group-by", JSON.stringify(r.group)] : []), "--where-filters", JSON.stringify(r.where), "--page-size", flagValue(argv, "--page-size") ?? "50"], tenant);
  if (run.status !== 0) return run;
  // Each cell by its column's label, as a display string (group-bys first, then the show fields, in the order the
  // answer carries them); then the columns an admin added in the UI (the suite writes them, standing for the admin).
  const labelOf = (e) => e.displayName ?? e.name;
  const rows = JSON.parse(run.stdout).map((row) => {
    const keys = Object.keys(row);
    /** @type {Object<string, ?string>} */
    const out = {};
    [...r.group, ...r.show].forEach((e, i) => { const cell = row[keys[i]]; out[labelOf(e)] = cell == null ? null : String(cell.fv ?? cell.v ?? ""); });
    for (const u of r.uiColumns) out[u.label] = String(u.value);
    return out;
  });
  return ok(rows);
}


/**
 * Fault injection, shared by the spawned fake and the in-process transport.
 * A rule fires on the invocations whose space-joined argv contains `match`
 * (every string of it, when it is a list):
 * the first `skip` pass, the next `times` fail (default 1), the rest pass.
 * `counts` is the caller's state (a plain object the spawned fake persists).
 * @param {Array<{match: string | string[], kind: string, skip?: number, times?: number}>} rules
 * @param {Record<string, number>} counts
 * @param {string[]} argv
 * @returns {{status: number, stdout: string, stderr: string, warn?: boolean} | null}
 */
export function applyFaults(rules, counts, argv) {
  const line = argv.join(" ");
  for (const [i, rule] of rules.entries()) {
    if (![].concat(rule.match).every((m) => line.includes(m))) continue;
    const seen = (counts[i] = (counts[i] ?? 0) + 1);
    const skip = rule.skip ?? 0;
    if (seen <= skip || seen > skip + (rule.times ?? 1)) continue;
    if (rule.kind === "warn") return { status: 0, stdout: "", stderr: WARN_TEXT, warn: true };
    return fail(FAULT_TEXT[rule.kind]);
  }
  return null;
}
