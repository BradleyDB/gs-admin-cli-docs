#!/usr/bin/env node
// ─────────────────────────────────────────────────────────────────────────────
// flag-layer-judge.mjs — what the CLI's own flag layer does with a "--no-" flag
// (bus F-632; an INSTRUMENT a recipe runs at each CLI adoption, never a gate)
//
// The plugin's process route sends a tool call its arguments by name; the spawn
// route hands the CLI a command line, which the CLI's own flag layer turns into
// the same arguments (dist/core/artifact/oclif-flags.js: schemaToOclifFlags
// builds the flags, oclifProjectInput maps them back). For a default-true
// boolean the manifest spells `--no-<name>`, the two can disagree: at CLI
// 1.0.14 the layer names the flag after the spelling (`no-cache`) and the
// projection looks the value up under the property's bare name (`cache`), so on
// a command line the flag never reaches the handler, which keeps its default.
// The planner (scripts/doc-lib.mjs, makeCliCallPlanner's boolean branch) sends
// the flag's meaning (`cache: false`), so a describe with `--no-cache` reads the
// backend on the process route and the local working copy on a spawn.
//
// What it does: loads the INSTALLED CLI's own flag layer (no copy of it here),
// runs every manifest action's input through it, and for each default-true
// boolean asks the projection what the command line `--<its flag>` hands the
// handler. Prints every such flag with DROPPED or CARRIED. The pin: KNOWN_DROPPED
// below is what was read at the pin; exit 0 while the installed CLI drops
// exactly those, exit 1 when the list moved (a CLI release fixed or added one:
// then the planner's comment and MAINTAINERS' note are re-read, and the list
// here is set to what this prints).
//
// Offline: reads the installed package only, no tenant, no login.
// Run:  node build/flag-layer-judge.mjs          (GS_ADMIN_PKG overrides where the package is)
// Exit: 0 the dropped list is the known one · 1 it moved · 2 setup
// ─────────────────────────────────────────────────────────────────────────────
import { execSync, spawnSync } from "node:child_process";
import { existsSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { ROOT, readJsonFile } from "./lib.mjs";

// Read at CLI 1.0.14 (2026-12-19, the first run of this judge): EVERY default-true boolean spelled `--no-<name>` is
// dropped on a command line. Two are on reads (the plugin's routes differ there, bus F-632); the rest are on
// catalog-mutating commands, which the plugin only ever runs as a shell command (so its routes cannot differ), but
// which a user cannot set false from the command line at all — the upstream report's second half.
// (`jo p nodes create-cta set-flags` is not a catalog write at the pin, but no plugin gate admits it: it is neither
// describe- nor capture-shaped.)
const FLAG_GROUP = ["--no-add-unsubscribe-footer", "--no-duplicate-check", "--no-send-default-template", "--no-send-text-content", "--no-transactional"];
const KNOWN_DROPPED = [
  "journey programs describe --no-cache", "journey programs validate --no-cache",
  "journey programs nodes create-cta set-flags --no-duplicate-check",
  ...FLAG_GROUP.map((f) => `journey programs nodes email set-flags ${f}`),
  ...FLAG_GROUP.map((f) => `journey programs nodes survey set-flags ${f}`),
  "scorecard measure-group create --no-active",
];

const pkg = process.env.GS_ADMIN_PKG ?? join(execSync("npm root -g", { encoding: "utf8" }).trim(), "@gainsight", "gs-admin-cli");
const layerPath = join(pkg, "dist", "core", "artifact", "oclif-flags.js");
const artifacts = join(pkg, "dist", "artifacts");
if (!existsSync(layerPath) || !existsSync(artifacts)) {
  console.error(`flag-layer-judge: the CLI's flag layer is not at ${layerPath} (set GS_ADMIN_PKG, or install the pinned CLI)`);
  process.exit(2);
}
const version = readJsonFile(join(pkg, "package.json")).version;
// The CLI's own flag layer runs in a child node (its code is the installed package's, loaded there): this file's
// import graph stays the repo's own, which build/check-imports.mjs reads (a dynamic import of an outside path has no
// literal target to check). The child reads the action inputs on stdin and answers, per default-true boolean,
// what `--<its flag>` on a command line hands the handler: oclif's parser sets the flag it defined under that key
// true (its negation `--no-<key>` would set it false), and oclifProjectInput names what reaches the handler.
const LAYER_CHILD = [
  "const { pathToFileURL } = await import('node:url');",
  "const { readFileSync } = await import('node:fs');",
  "const L = await import(pathToFileURL(process.argv[1]).href);",
  "const inputs = JSON.parse(readFileSync(0, 'utf8'));",
  "const out = [];",
  "for (const [i, schema] of inputs.entries()) {",
  "  const { flags, meta } = L.schemaToOclifFlags(schema);",
  "  for (const opt of meta) {",
  "    if (opt.prop?.type !== 'boolean' || opt.prop.default !== true) continue;",
  "    const key = opt.flag.replace(/^--?/, '');",
  "    const input = L.oclifProjectInput(meta, key in flags ? { [key]: true } : {});",
  "    out.push({ i, flag: opt.flag, carried: Object.hasOwn(input, opt.name) });",
  "  }",
  "}",
  "process.stdout.write(JSON.stringify(out));",
].join("\n");

// Each action named as the plugin's catalog of the pinned CLI names it (its full path, nested groups included), and
// whether it writes (a write only ever runs as a shell command).
const catalog = readJsonFile(join(ROOT, "data", "catalog.json"));
/** @type {Map<string, {path: string, mutating: boolean}>} */
const byAction = new Map((catalog.commands ?? []).map((c) => [`${c.domain}:${c.actionKey}`, { path: c.path, mutating: !!c.mutating }]));
/** @type {Array<{label: string, mutating: boolean, schema: *}>} */
const actions = [];
for (const file of readdirSync(artifacts).filter((f) => f.endsWith(".json")).sort()) {
  const m = readJsonFile(join(artifacts, file));
  for (const [actionKey, action] of Object.entries(m.actions ?? {})) {
    const schema = /** @type {*} */ (action)?.input;
    if (!schema || typeof schema !== "object") continue;
    const known = byAction.get(`${m.namespace}:${actionKey}`);
    actions.push({ label: known?.path ?? `${m.namespace} ${actionKey} (not in the plugin's catalog)`, mutating: known?.mutating ?? false, schema });
  }
}
const child = spawnSync(process.execPath, ["--input-type=module", "-e", LAYER_CHILD, layerPath], { input: JSON.stringify(actions.map((a) => a.schema)), encoding: "utf8", maxBuffer: 16 * 1024 * 1024 });
if (child.status !== 0) {
  console.error(`flag-layer-judge: the CLI's flag layer could not be run (${(child.stderr ?? "").trim().split("\n").slice(-2).join(" ")})`);
  process.exit(2);
}
/** @type {Array<{i: number, flag: string, carried: boolean}>} */
const answered = JSON.parse(child.stdout);
const rows = answered.map((r) => ({ cmd: `${actions[r.i].label} ${r.flag}`, flag: r.flag, carried: r.carried, mutating: actions[r.i].mutating }));
const unique = [...new Map(rows.map((r) => [r.cmd, r])).values()].sort((a, b) => (a.cmd < b.cmd ? -1 : 1));
for (const r of unique) {
  console.log(`flag-layer-judge: ${r.carried ? "CARRIED" : "DROPPED"}  ${r.cmd}${r.carried ? "" : r.mutating ? "  (a write: run by a shell command only; the CLI's own command line cannot set it false)" : "  (not a catalog write: the plugin's process route sends it, a spawn drops it — the routes differ)"}`);
}
const dropped = unique.filter((r) => !r.carried).map((r) => r.cmd);
const same = JSON.stringify(dropped) === JSON.stringify([...KNOWN_DROPPED].sort());
console.log(`flag-layer-judge: CLI ${version}: ${unique.length} default-true boolean flag(s), ${dropped.length} dropped on a command line — ${same ? "the known list (bus F-632)" : `MOVED from the known list [${KNOWN_DROPPED.join(", ")}]: re-read the planner's boolean branch and MAINTAINERS' note, then set KNOWN_DROPPED to what this prints`}`);
process.exitCode = same ? 0 : 1;
