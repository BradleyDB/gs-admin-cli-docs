// fake-dd-cli.mjs — a stand-in `gs-admin` for the reader-shape tracer's spawn
// of scripts/describe-batch.mjs in designer doc-mode (F-390 tester item 2:
// the drilldown reader at describe-batch.mjs ~:549/:584 is inline and
// unexported, so it is traced as a child process under the preload).
//
// Answers `--json dd t describe --template-id <id> [--task-id <t> [--field <f>]]`
// with the corpus's DESIGNER_DRILLDOWN payloads, printed as
// JSON.stringify(payload) — the tracer labels exactly those strings, so every
// JSON.parse of a level's stdout inside describe-batch lands on the
// `dd t describe` label. Nothing here parses a label string. Anything else
// (an unknown template, a field the fixture lacks) fails the way the CLI does.
import { readFileSync, appendFileSync } from "node:fs";
import { DESIGNER_DRILLDOWN, DESIGN_DRILLDOWN, DESIGN_DEPS } from "./reader-payloads.mjs";

// FAKE_DD_OVERRIDE (the tracer's deletion probes): a JSON file holding a
// variant of DESIGNER_DRILLDOWN with one path removed — printed instead of
// the corpus so the reader is measured against the sparse shape.
//
// `--json dd d describe --config-id <id> […]` (CLI 1.0.14 and later, CP-7) is
// answered the same way from DESIGN_DRILLDOWN: the argv's own parent flag
// picks the corpus, as the catalog command picks the handler. The override
// file replaces whichever corpus the argv selected.
const isDesign = process.argv.includes("--config-id");
const DD = process.env.FAKE_DD_OVERRIDE ? JSON.parse(readFileSync(process.env.FAKE_DD_OVERRIDE, "utf8")) : isDesign ? DESIGN_DRILLDOWN : DESIGNER_DRILLDOWN;

// FAKE_DD_REFUSAL (F-593): the `--field` not-found sentence to print, as a
// template with {task} and {field} — the CLI reworded it at 1.0.14, so the
// suite that drives this fake chooses the wording (its DD_FIELD_REFUSALS
// table holds both, as the CLI's source spells them). Unset, the 1.0.12 one.
const REFUSAL = process.env.FAKE_DD_REFUSAL ?? 'No field found on task "{task}" matching: "{field}"';

const a = process.argv;
// This fake answers spawned commands only. Started as the long-lived server
// (`--mcp`, the process route's first call) it leaves at once, before it logs
// anything, so describe-batch falls back to one CLI start per call for the
// whole run and says so in its summary: every run over this fake is a spawn
// run, whatever the route switch says. (The two-way fake is fake-gs-admin.mjs.)
if (a.includes("--mcp")) { process.stderr.write("fake-dd-cli: no stdio server here; spawned commands only\n"); process.exit(1); }
const at = (f) => { const i = a.indexOf(f); return i > -1 ? a[i + 1] : undefined; };
const finish = (s) => { process.stdout.write(s + "\n", () => process.exit(0)); };
const fail = (msg) => { process.stderr.write(msg + "\n"); process.exit(1); };

// `--json data-designer designs dependencies --config-id <id>` (CP-7 e): the
// design's dependency check. FAKE_DD_DEPS picks the outcome — a key of
// DESIGN_DEPS (default withDependents), `fail` for a transport-style failure,
// or `garbage` for output that is not the payload.
// FAKE_DD_LOG: append this call's argv (after the script path) as one JSON
// line — the suites assert the exact argv of a call from it, where the
// script's own counters could not see a dropped flag.
if (process.env.FAKE_DD_LOG) appendFileSync(process.env.FAKE_DD_LOG, JSON.stringify(a.slice(2)) + "\n");
// FAKE_DD_ANY_ID: answer for any design id (a two-design batch over the one
// corpus design). Unset, only the corpus id is known, like a real tenant.
const anyId = process.env.FAKE_DD_ANY_ID === "1";

// The dependency check is recognised by its COMMAND WORDS in order, never by
// a stray argv element (a `--field dependencies` drilldown is a describe).
const depsAt = a.indexOf("dependencies");
if (depsAt > 0 && a[depsAt - 1] === "designs" && a[depsAt - 2] === "data-designer") {
  const which = process.env.FAKE_DD_DEPS ?? "withDependents";
  // `fail` exits synchronously, so each line below is reached only when the
  // ones above did not apply.
  if (!anyId && at("--config-id") !== DESIGN_DRILLDOWN.configId) fail("No design found");
  if (which === "fail") fail("boom: simulated dependency-check failure");
  // the CLI's own expired-token sentence (dist/core/auth/index.js at 1.0.14)
  if (which === "auth") fail("Error: Access token has expired. Run `gs-admin login` to re-authenticate.");
  // a value the fixture does not know is a FIXTURE error, loud and distinct
  if (which !== "garbage" && !Object.hasOwn(DESIGN_DEPS, which)) { process.stderr.write(`fake-dd-cli: unknown FAKE_DD_DEPS "${which}"\n`); process.exit(3); }
  // a real CLI without --json prints a table, which is not the payload
  if (!a.includes("--json")) finish("Application Area  Dependency In  Fields Used");
  else if (which === "garbage") finish(JSON.stringify({ result: true, data: { unexpected: true } }));
  else finish(JSON.stringify(DESIGN_DEPS[which]));
} else {
  if (!(a.includes("dd") && a.includes("describe"))) fail("fake-dd-cli: only dd t describe, dd d describe and dd d dependencies are faked");
  const task = at("--task-id");
  const field = at("--field");
  if (!anyId && (isDesign ? at("--config-id") !== DD.configId : at("--template-id") !== DD.templateId)) fail(isDesign ? "No design found" : "No template found");
  if (!task) finish(JSON.stringify(DD.template));
  else if (!field) {
    const t = DD.tasks[task];
    if (!t) fail("boom: simulated drilldown failure");
    finish(JSON.stringify(t));
  } else {
    const rows = (DD.fields[task] ?? {})[field];
    if (!rows) fail(REFUSAL.replace("{task}", () => task).replace("{field}", () => field));
    finish(JSON.stringify(rows));
  }
}
