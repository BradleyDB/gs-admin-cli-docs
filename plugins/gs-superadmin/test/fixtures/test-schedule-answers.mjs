// ─────────────────────────────────────────────────────────────────────────────
// test-schedule-answers.mjs — Gainsight's own cron evaluator, captured (bus F-623)
//
// The judge of scripts/schedule-due.mjs: `gs-admin --json re r test-schedule
// --cron <c> --timezone <z> --start-time <t> --count <n>` previews a cron's next
// runs on the tenant's server (a read: the schedule validate endpoint, nothing
// saved). Each row is one such answer, captured, reduced to its run instants
// (ISO, UTC). The crons are the shapes seen on a production tenant's rules at
// CLI 1.0.14 plus the edge cases the suite pins (a zone's skipped and repeated
// hours, names, wraps, steps); no row names a rule or a tenant.
// test/schedule-due.mjs compares, row by row, this script's next due times
// from each start with these. Re-capture at a CLI adoption (MAINTAINERS.md
// "Rule schedules").
//
// Not a runner: this file lives under test/fixtures/.
// ─────────────────────────────────────────────────────────────────────────────

/** @type {{capturedOn: ?string, answers: Array<{cron: string, timezone: string, startTime: string, runs: string[]}>}} */
export const TEST_SCHEDULE_ANSWERS = {
  capturedOn: null,
  answers: [],
};
