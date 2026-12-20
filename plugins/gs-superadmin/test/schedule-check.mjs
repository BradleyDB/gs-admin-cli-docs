#!/usr/bin/env node
// Tests for scripts/schedule-check.mjs (bus F-623, owner ruling R14: a change in
// a rule's schedule counts as an edit). Driven against the two-way fake CLI
// (test/fixtures/fake-gs-admin.mjs, FAKE_RULE_SCHEDULE answers in the captured
// shape) on BOTH routes, in a scratch workspace: which entries are checked
// (documented, not absent, not a Power List, a readable doc), what is marked
// stale (a schedule that changed or was never recorded), what is left alone,
// the dead-token stop, and the refusals. Zero dependencies.
import { spawnSync } from "node:child_process";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { makeTempDir, removeTempDir } from "../../../test/rig.mjs";
import { canonicalFingerprint, renderRawDescribeDoc } from "../scripts/doc-lib.mjs";
import { ruleDescribe, ruleSchedules } from "./fixtures/describe-envelopes.mjs";

const here = dirname(fileURLToPath(import.meta.url));
const SCRIPT = join(here, "..", "scripts", "schedule-check.mjs");
const FAKE = join(here, "fixtures", "fake-gs-admin.mjs");
let failures = 0;
const check = (/** @type {string} */ label, /** @type {boolean} */ cond, /** @type {unknown} */ detail = undefined) => {
  console.log(`${cond ? "PASS" : "FAIL"}  ${label}`);
  if (!cond) { failures++; console.log(`      ${JSON.stringify(detail)}`); }
};
const sf = (/** @type {string} */ flag, /** @type {string} */ name) => ({ flag, name, type: "string" });
const CATALOG = {
  globalFlags: [{ flag: "--json" }],
  domains: [{ namespace: "rules-engine", aliases: ["re"] }],
  commands: [
    { path: "rules-engine rules describe", shortPath: "re r describe", mutating: false, mcpTool: "rules_engine_describe_rule", flags: [sf("--id", "ruleId")] },
    { path: "rules-engine rules schedules", shortPath: "re r schedules", mutating: false, actionKey: "list-rule-schedules", mcpTool: "rules_engine_list_rule_schedules", flags: [sf("--id", "ruleId"), sf("--name", "ruleName")] },
    { path: "rules-engine rules list", shortPath: "re r list", mutating: false, mcpTool: "rules_engine_list_rules", flags: [] },
  ],
};
const BASIC_FP = canonicalFingerprint(ruleSchedules("basic", { ruleId: "r-same" }));

for (const route of ["process", "spawn"]) {
  const WS = makeTempDir(`schedule-check-${route}`);
  try {
    mkdirSync(join(WS, ".gs-superadmin"), { recursive: true });
    writeFileSync(join(WS, ".gs-superadmin", "catalog.json"), JSON.stringify(CATALOG));
    const KB = join(WS, "acme");
    mkdirSync(join(KB, "rules-engine"), { recursive: true });
    const docOf = (/** @type {string} */ id, /** @type {string} */ ruleType = "BIONIC") => {
      writeFileSync(join(KB, "rules-engine", `${id}.md`), renderRawDescribeDoc({ name: id, key: `rules-engine/${id}`, id, core: {}, fenceText: JSON.stringify(ruleDescribe(1, { id, ruleType })), provenance: "> captured" }));
      return `acme/rules-engine/${id}.md`;
    };
    const entry = (/** @type {string} */ id, /** @type {Record<string, unknown>} */ extra) => [`rules-engine/${id}`, { id, domain: "rules-engine", status: "documented", depth: "full", doc_path: docOf(id), ...extra }];
    const MF = join(KB, "_manifest.json");
    const manifest = {
      slug: "acme", baseUrl: "https://acme.example", environment: "sandbox",
      domains_indexed: { "rules-engine": { at: "2026-12-19T00:00:00.000Z", idField: "ruleId", itemsPath: null, describeCommand: "gs-admin --json re r describe --id {id}", listCommand: "gs-admin --json re r list" } },
      inventory: Object.fromEntries([
        entry("r-same", { schedule_fingerprint: BASIC_FP }),
        entry("r-moved", { schedule_fingerprint: "0".repeat(40) }),
        entry("r-never", {}),
        entry("r-gone", { absent_since: "2026-12-19" }),
        entry("r-stale", { status: "stale" }),
        ["rules-engine/pl-1", { id: "pl-1", domain: "rules-engine", status: "documented", depth: "full", doc_path: docOf("pl-1", "ADVANCED_OUTREACH_QUERY_BUILDER") }],
        ["rules-engine/r-nodoc", { id: "r-nodoc", domain: "rules-engine", status: "documented", depth: "full", doc_path: "acme/rules-engine/missing.md" }],
      ]),
    };
    writeFileSync(MF, JSON.stringify(manifest));
    const LOG = join(WS, "sched.log");
    const run = (/** @type {Record<string, string>} */ env = {}, /** @type {string[]} */ extra = [], cwd = WS) => {
      const r = spawnSync(process.execPath, [SCRIPT, "--manifest", MF, "--domain", "rules-engine", "--bin", FAKE, ...extra], {
        encoding: "utf8", cwd,
        env: { ...process.env, GS_SUPERADMIN_CLI_ROUTE: route, FAKE_CATALOG: join(WS, ".gs-superadmin", "catalog.json"), FAKE_SCHEDULE_LOG: LOG, ...env },
      });
      let json = null;
      try { json = JSON.parse(r.stdout); } catch { /* refusal */ }
      return { code: r.status, json, stderr: r.stderr };
    };
    const inv = () => JSON.parse(readFileSync(MF, "utf8")).inventory;
    const calls = () => readFileSync(LOG, "utf8").split("\n").filter(Boolean).map((l) => JSON.parse(l)).map((a) => a[a.indexOf("--id") + 1]).sort();

    let r = run();
    check(`${route}: checks the documented rules only — not an absent one, a stale one, a Power List or one without a readable doc (each skip counted)`,
      r.code === 0 && r.json?.selected === 3 && r.json?.checked === 3 && JSON.stringify(calls()) === JSON.stringify(["r-moved", "r-never", "r-same"]) &&
        r.json?.skipped?.powerList === 1 && r.json?.skipped?.noDoc === 1 && r.json?.cliRoute?.ran === route, { json: r.json, err: r.stderr });
    check(`${route}: a schedule that changed and one never recorded are marked stale; the unchanged one is left alone`,
      r.json?.changed === 1 && r.json?.notOnFile === 1 && r.json?.unchanged === 1 && r.json?.marked === 2 &&
        inv()["rules-engine/r-moved"].status === "stale" && inv()["rules-engine/r-never"].status === "stale" && inv()["rules-engine/r-same"].status === "documented", r.json);
    check(`${route}: the pass records no fingerprint (describe-batch is the one writer of schedule_fingerprint)`,
      inv()["rules-engine/r-same"].schedule_fingerprint === BASIC_FP && !("schedule_fingerprint" in inv()["rules-engine/r-never"]), inv()["rules-engine/r-never"]);

    writeFileSync(MF, JSON.stringify(manifest));
    writeFileSync(LOG, "");
    r = run({ FAKE_RULE_SCHEDULE: "fail" });
    check(`${route}: a failed read is counted and marks nothing for that rule`, r.code === 0 && r.json?.failed === 3 && r.json?.marked === 0 && inv()["rules-engine/r-never"].status === "documented", r.json);

    writeFileSync(MF, JSON.stringify(manifest));
    writeFileSync(LOG, "");
    r = run({ FAKE_SPAWN_LOG: join(WS, "auth.log"), FAKE_AUTH_AFTER: "1" });
    check(`${route}: a dead token stops the pass (aborted auth) and marks only what was measured before it`,
      r.code === 0 && r.json?.aborted?.reason === "auth" && r.json?.checked <= 1 && r.json?.marked === (r.json?.changed ?? 0) + (r.json?.notOnFile ?? 0), r.json);

    writeFileSync(MF, JSON.stringify(manifest));
    r = run({}, ["--limit", "1"]);
    check(`${route}: --limit bounds how many rules are read and leftUnchecked counts the rest`, r.code === 0 && r.json?.selected === 1 && r.json?.leftUnchecked === 2, r.json);

    writeFileSync(MF, JSON.stringify(manifest));
    r = run({}, [], KB);
    check(`${route}: started from another folder it reads the same docs (doc_path is workspace-relative)`, r.code === 0 && r.json?.selected === 3 && r.json?.skipped?.noDoc === 1, r.json);

    const other = { ...manifest, domains_indexed: { "rules-engine": { ...manifest.domains_indexed["rules-engine"], describeCommand: "gs-admin --json re r list" } } };
    writeFileSync(MF, JSON.stringify(other));
    r = run();
    check(`${route}: refuses a domain not recorded from a rule describe`, r.code === 1 && /not recorded from a rule describe/.test(r.stderr), r.stderr);
  } finally {
    removeTempDir(WS);
  }
}

if (failures) { console.log(`\n${failures} failure(s)`); process.exit(1); }
console.log("\nAll schedule-check checks passed");
