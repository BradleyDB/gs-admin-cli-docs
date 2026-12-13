// ─────────────────────────────────────────────────────────────────────────────
// describe-envelopes.mjs — describe payloads in the ENVELOPE the CLI really
// returns, with the fields that change on every call (bus F-611).
//
// The ENVELOPE key sets (every top-level key, with its value type), the
// participant-source element's key set and the objectStatsDto product keys
// are CAPTURED from CLI 1.0.14 describes (sandbox, 2026-12-09, one asset per
// domain, keys and value types read, no value kept); the rest of each `data`
// is abbreviated, and every value here is fictional (acme tenant). The per-call fields are the ones
// build/fingerprint-judge.mjs measured differing between two describes of an
// unchanged asset — the suites use these to prove the fingerprint ignores
// exactly them, and nothing beside them. Before F-611 the suites' fake CLI
// emitted `{ data }` alone, so its --if-changed checks were blind to every
// per-call field in the envelope.
//
// `call` is the call number: each factory varies only its per-call fields
// with it, so two calls describe the SAME unchanged asset.
//
// Not a runner: this file lives under test/fixtures/ so check-doc-drift's
// battery enumeration (non-recursive over test/) never lists it.
// ─────────────────────────────────────────────────────────────────────────────

/** A per-call request id, distinct per call (the real one is a UUID). @param {number} call */
const requestId = (call) => `00000000-0000-4000-8000-${String(call).padStart(12, "0")}`;

/**
 * The rules-engine / scorecard envelope: five null error fields beside data.
 * @param {unknown} data @param {number} call
 */
export const rulesEnvelope = (data, call) => ({
  result: true, errorCode: null, errorDesc: null, localizedErrorDesc: null,
  requestId: requestId(call), data, message: null, localizedMessage: null,
});

/**
 * A rule describe as `re r describe` returns it: the rules envelope around
 * `data.ruleDetails`, which carries the rule's own run state (bus F-614). The
 * keys of `data` and the run-state keys with their value types are CAPTURED
 * from CLI 1.0.14 describes (sandbox, 2026-12-12, every rule of the tenant:
 * nextScheduledRun is null or a number, lastRunDate null, a number or a
 * digit string, lastRunResult null or a string); the rest of ruleDetails is
 * abbreviated and every value is fictional. `ran` is how many times the rule
 * has run since the first describe: only its two run dates move with it.
 * @param {number} call
 * @param {{ ran?: number, lastRunResult?: ?string, active?: boolean, neverRan?: boolean, id?: string, numericLastRun?: boolean }} [opts]
 *   numericLastRun: lastRunDate as a number where it is a digit string by
 *   default (the CLI returns either)
 */
export const ruleDescribe = (call, opts = {}) => rulesEnvelope({
  ruleDetails: {
    ruleId: opts.id ?? "r-1", ruleName: "Acme rule", ruleType: "BIONIC", active: opts.active ?? true, status: true,
    modifiedDate: 1700000000000, modifiedDateStr: "2023-11-14 22:13:20 UTC",
    nextScheduledRun: opts.neverRan ? null : 1700090000000 + (opts.ran ?? 0) * 86400000,
    lastRunDate: opts.neverRan ? null : opts.numericLastRun ? 1700003600000 + (opts.ran ?? 0) * 86400000 : String(1700003600000 + (opts.ran ?? 0) * 86400000),
    lastRunResult: opts.neverRan ? null : Object.hasOwn(opts, "lastRunResult") ? opts.lastRunResult ?? null : "SUCCESS",
    _configTasks: [], _configActions: [],
  },
  actionDetails: [{ actionType: "LOAD_TO_MDA" }], taskDetails: null, criteriaDetails: [], gsRuleMetaActionDetails: null,
}, call);

/**
 * The report envelope: a per-call duration (ms) and an alerts list beside data.
 * @param {unknown} data @param {number} call @param {unknown[]} [alerts]
 */
export const reportEnvelope = (data, call, alerts = []) => ({
  result: true, requestId: requestId(call), data, duration: 40 + call * 7, alerts,
});

/**
 * A data-management dropdown category: CONTENT outside data (_category,
 * _values) — the reason the envelope is never dropped wholesale.
 * @param {number} call @param {string[]} [values]
 */
export const dropdownEnvelope = (call, values = ["Gold", "Silver", "Bronze"]) => ({
  requestId: requestId(call), result: true,
  data: values.map((v, i) => ({ name: v, order: i + 1 })),
  _category: { createdAt: 1700000000000, deleted: false, modifiedAt: 1700000000000 + call, name: "Tier", description: "Acme tier", type: "PICKLIST", count: values.length, limit: 500, variant: "STANDARD", systemName: null, gsid: "cat-1" },
  _values: values.map((v) => ({ label: v })),
});

/**
 * A journey program: nextRowId on each participant source is a per-call cursor.
 * @param {number} call @param {{ name?: string }} [opts]
 */
export const journeyProgram = (call, opts = {}) => ({
  result: true, requestId: requestId(call),
  data: { advancedOutreach: {
    advancedOutreachId: "jo-1", name: opts.name ?? "Acme Onboarding", status: "ACTIVE",
    participantSourceConfigurations: [{
      createdAt: 1700000000000, deleted: false, modifiedAt: 1700000000000, advancedOutreachId: "jo-1",
      participantSourceConfigurationId: "psc-1", participantSourceType: "POWERLIST", participantSourceName: "Acme list",
      participantSourceCollectionId: "col-1", participantOperationType: "ADD", mappingInformation: "{}", customMappings: "{}",
      ruleId: "rule-1", honorPowerListRefreshConfig: false, activeVersion: true, nextRowId: `row-${1000 + call}`, gsid: "psc-1",
    }],
  } },
});

/** The objectStatsDto stats items (product keys as captured; counts fictional). */
const STATS = [
  { key: "totalColumns", label: "Total Columns", type: "COUNT", sequence: 1, value: 42, matchingFields: [] },
  { key: "namedField", label: "Name Field", type: "FIELD", sequence: 2, value: 1, matchingFields: ["Name"] },
  { key: "searchableFields", label: "Searchable Fields", type: "COUNT", sequence: 3, value: 5, matchingFields: [] },
  { key: "numOfUpdateKeys", label: "Update Keys", type: "COUNT", sequence: 8, value: 1, matchingFields: [] },
];
const ACTIVE = ["totalColumns", "namedField", "searchableFields", "numOfUpdateKeys"];
const DISABLED = ["totalRecords", "numOfFormulaFields", "totalCustomColumns", "maxColumns"];
/** Rotate a list by n (the same items in another order). @template T @param {T[]} a @param {number} n */
const rotate = (a, n) => a.map((_, i) => a[(i + n) % a.length]);

/**
 * A data-management object: the objectStatsDto lists come back in no fixed
 * order (rotated per call here); lastUpdatedTime is already volatile.
 * @param {number} call @param {{ totalColumns?: number }} [opts]
 */
export const dmObject = (call, opts = {}) => {
  const stats = STATS.map((s) => (s.key === "totalColumns" && opts.totalColumns !== undefined ? { ...s, value: opts.totalColumns } : s));
  return {
    requestId: requestId(call), result: true,
    data: {
      objectId: "obj-1", name: "acme_company", label: "Acme Company", dataStore: "HAPOSTGRES",
      columns: [{ fieldName: "Name", dataType: "STRING" }, { fieldName: "Arr__gc", dataType: "CURRENCY" }],
      objectStatsDto: {
        allStats: rotate(stats, call), activeStats: rotate(ACTIVE, call), disabledStats: rotate(DISABLED, call),
        lastUpdatedTime: `2026-12-0${(call % 9) + 1}T00:00:00Z`,
      },
    },
  };
};
