// fake-gs-admin.mjs — a spawnable stand-in `gs-admin` for the engagement suite
// (ENG-2), answering from the fictional acme tenant in ./acme-tenant.mjs. The
// suite drives most scenarios through an in-process transport over the same
// answer(); this file is the same brain behind a real process, for the arms
// that are about the PROCESS: exit codes, resume across invocations, the token
// stop, one CLI start at a time, and the long-lived process with several calls
// in flight.
//
// It speaks BOTH ways, through ONE function (answerCall below): a spawned
// command (`node fake-gs-admin.mjs --json rp run …`), and, started with
// `--mcp`, tool calls over stdio — each turned back into the argv the same
// catalog action takes on the command line (the shared stdio half,
// ../fake-stdio-server.mjs) and answered there. There is no second payload
// table: a fault rule, a counter and an answer mean the same call on either
// route.
//
// Environment:
//   FAKE_TENANT  JSON — the buildTenant() variant
//   FAKE_FAULTS  JSON — applyFaults() rules; a rule of kind "deny-delete" is a
//                HOOK, not a fault (F-557's arm): when the call matches, the
//                named file is made undeletable by its owner on Windows (an
//                icacls deny of DELETE on the file and of DELETE_CHILD on its
//                folder, to Everyone — what a handle that forbids delete does
//                to a lock mid-refresh; the test removes both) and the call then
//                answers as usual; on POSIX, where no per-file rule forbids an
//                unlink while the folder stays writable, it does nothing
//   FAKE_STATE   a directory: fault counters persist in faults.json, every
//                call appends its argv to argv.jsonl (with `route`: "spawn" or
//                "process"), and a lock file marks a CLI START in flight (a
//                second start that finds it, or one that arrives while the
//                long-lived server holds a tool call, records an overlap — the
//                suite asserts there is none; a tool call on the long-lived
//                process starts nothing and records instead `inFlight`, how
//                many tool calls the server held when it arrived, itself
//                included, which the suite holds to the overlap asked for);
//                saved reports (rp create / update, NAT-2) persist in
//                reports.json
// `--mcp` mode only:
//   FAKE_CATALOG       the catalog that maps a tool call back to argv; the
//                      plugin's bundled reference/catalog.json when unset (the
//                      catalog the suites gate with)
//   FAKE_MCP=off       no stdio server: exit at startup the way bin/gs-admin.js
//                      does with no base URL (its sentence, read at 1.0.14), so
//                      a run that asks for the process falls back; the start
//                      is logged in argv.jsonl as `--mcp`, route "server-refused"
//   FAKE_MCP_DELAY_MS  answer every tool call that long after it arrived (the
//                      server stays free to take the next): calls overlap
//   FAKE_MCP_HANG      JSON list of strings: a tool call whose argv line holds
//                      one of them is never answered (once per string per
//                      FAKE_STATE, so the call made again is answered)
import { readFileSync, writeFileSync, appendFileSync, existsSync, rmSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { spawnSync } from "node:child_process";
import { buildTenant, answer, applyFaults } from "./acme-tenant.mjs";
import { serveStdio, toolCallToArgv } from "../fake-stdio-server.mjs";

const state = process.env.FAKE_STATE;
const allRules = process.env.FAKE_FAULTS ? JSON.parse(process.env.FAKE_FAULTS) : [];
const rules = allRules.filter((x) => x.kind !== "deny-delete");

/**
 * Answer one call, whichever way it arrived. `argv` is everything after the
 * program word. Everything a call does to the state folder happens here.
 * @param {string[]} argv @param {{route: "spawn" | "process", inFlight?: number}} how
 * @returns {{status: number, stdout: string, stderr: string, warning: string}}
 */
function answerCall(argv, how) {
  // The deny-delete hooks fire here, once per matching call, and never reach applyFaults (they answer nothing).
  for (const r of allRules.filter((x) => x.kind === "deny-delete")) {
    if (![].concat(r.match).every((m) => argv.join(" ").includes(m))) continue;
    // Both halves, since Windows allows a delete through EITHER the file's DELETE right or its folder's DELETE_CHILD:
    // the folder's deny is on the folder alone (not inherited), so its other files stay deletable and replaceable.
    if (process.platform === "win32" && existsSync(r.path)) for (const [target, right] of [[dirname(r.path), "DC"], [r.path, "DE"]]) spawnSync("icacls", [target, "/deny", `*S-1-1-0:(${right})`], { encoding: "utf8" });
  }
  let res = null;
  if (rules.length && state) {
    const file = join(state, "faults.json");
    const counts = existsSync(file) ? JSON.parse(readFileSync(file, "utf8")) : {};
    res = applyFaults(rules, counts, argv);
    writeFileSync(file, JSON.stringify(counts));
  }
  let warning = "";
  if (res?.warn) { warning = res.stderr; res = null; }
  if (!res) {
    const tenant = buildTenant(process.env.FAKE_TENANT ? JSON.parse(process.env.FAKE_TENANT) : {});
    // Saved reports persist across invocations in the state folder (NAT-2).
    const reportsFile = state ? join(state, "reports.json") : null;
    if (reportsFile && existsSync(reportsFile)) for (const r of JSON.parse(readFileSync(reportsFile, "utf8"))) tenant.reports.set(r.id, r);
    res = answer(argv, tenant);
    if (reportsFile && tenant.reports.size) writeFileSync(reportsFile, JSON.stringify([...tenant.reports.values()]));
  }
  return { ...res, warning, route: how.route };
}

if (!process.argv.includes("--mcp")) {
  // ── A spawned command: one CLI start, one call ─────────────────────────────
  const argv = process.argv.slice(2);
  const lock = state ? join(state, "in-flight.lock") : null;
  if (state) {
    // A CLI start overlaps when another start is in flight, or when a long-lived server holds tool calls right now.
    const heldFile = join(state, "server-held");
    // The file holds "<calls held> <server pid>": a server that was killed left it behind, and holds nothing.
    const [n, pid] = existsSync(heldFile) ? readFileSync(heldFile, "utf8").split(" ").map(Number) : [0, 0];
    let alive = false;
    try { alive = pid > 0 && process.kill(pid, 0); } catch { /* gone */ }
    const held = alive ? n || 0 : 0;
    appendFileSync(join(state, "argv.jsonl"), JSON.stringify({ argv, overlap: existsSync(lock) || held > 0, route: "spawn" }) + "\n");
    writeFileSync(lock, String(process.pid));
  }
  const res = answerCall(argv, { route: "spawn" });
  if (lock) rmSync(lock, { force: true });
  const stderr = [res.warning, res.stderr].filter(Boolean).join("\n");
  if (stderr) process.stderr.write(stderr + "\n");
  // Exit in the write callback: stdout is asynchronous when it is a pipe, and a
  // print-then-exit loses everything past the first chunk (F-356).
  process.stdout.write(res.stdout ? res.stdout + "\n" : "", () => process.exit(res.status));
} else if (process.env.FAKE_MCP === "off") {
  // bin/gs-admin.js, MCP mode with no base URL (read at 1.0.14). The start that failed is in the log, as its argv.
  if (state) appendFileSync(join(state, "argv.jsonl"), JSON.stringify({ argv: process.argv.slice(2), overlap: false, route: "server-refused" }) + "\n");
  process.stderr.write("Error: GS_BASE_URL is required for MCP mode.\n", () => process.exit(1));
} else {
  // ── The long-lived process: tool calls over stdio ──────────────────────────
  const here = dirname(fileURLToPath(import.meta.url));
  const catalog = JSON.parse(readFileSync(process.env.FAKE_CATALOG ?? join(here, "..", "..", "..", "reference", "catalog.json"), "utf8"));
  const harnessFault = (msg, code) => { process.stderr.write(`fake: ${msg}\n`); process.exit(code); };
  const delayMs = Number(process.env.FAKE_MCP_DELAY_MS ?? 0);
  const hangOn = process.env.FAKE_MCP_HANG ? JSON.parse(process.env.FAKE_MCP_HANG) : [];
  let held = 0;
  // How many tool calls this server holds right now, kept where a CLI start can read it (the spawn branch above):
  // a start beside held calls is an overlap. Cleared when the server leaves.
  const noteHeld = () => { if (state) writeFileSync(join(state, "server-held"), `${held} ${process.pid}`); };
  process.on("exit", () => { if (state) try { rmSync(join(state, "server-held"), { force: true }); } catch { /* the folder is gone */ } });
  let toolCalls = 0;
  /** A call's flags and values as one string: what stays equal when its path is spelled another way. @param {string[]} a */
  const flagTail = (a) => { const i = a.findIndex((t, k) => k > 0 && t.startsWith("-")); return i < 0 ? "" : a.slice(i).join(" "); };
  serveStdio({
    onToolCall(m, send) {
      const argv = toolCallToArgv(catalog, m.params?.name, m.params?.arguments, harnessFault);
      if (!argv) { send({ jsonrpc: "2.0", id: m.id, error: { code: -32602, message: `fake: tool ${m.params?.name} not found` } }); return; }
      held++;
      noteHeld();
      // The transport's first-call comparison: this server's FIRST tool call, carrying the flags of the CLI start
      // logged just before it. It is the caller's same call asked a second way, and is marked so (`compare`): a
      // suite that counts what a run fetched leaves it out.
      let compare = false;
      if (++toolCalls === 1 && state && existsSync(join(state, "argv.jsonl"))) {
        const last = readFileSync(join(state, "argv.jsonl"), "utf8").split("\n").filter(Boolean).pop();
        const prev = last ? JSON.parse(last) : null;
        compare = !!prev && prev.route === "spawn" && flagTail(argv) !== "" && flagTail(prev.argv) === flagTail(argv);
      }
      if (state) appendFileSync(join(state, "argv.jsonl"), JSON.stringify({ argv, overlap: false, route: "process", inFlight: held, ...(compare ? { compare } : {}) }) + "\n");
      const line = argv.join(" ");
      const hang = hangOn.find((h) => line.includes(h));
      if (hang !== undefined && state) {
        const file = join(state, "hung.json");
        const hung = existsSync(file) ? JSON.parse(readFileSync(file, "utf8")) : [];
        if (!hung.includes(hang)) { writeFileSync(file, JSON.stringify([...hung, hang])); return; }
      }
      const res = answerCall(argv, { route: "process" });
      const answerNow = () => {
        held--;
        noteHeld();
        // A failure is re-wrapped as the CLI wraps a thrown error (mcp-generator.js at 1.0.14): the message is the
        // stderr text with BaseCommand.catch's `Error: ` prefix removed, so the sentences are the captured ones the
        // spawn side prints, never written for this route. A warning beside a good answer went to the server's own
        // stderr on the real CLI, about no one call: it is written there here too.
        if (res.warning) process.stderr.write(res.warning + "\n");
        if (res.status !== 0) send({ jsonrpc: "2.0", id: m.id, result: { isError: true, content: [{ type: "text", text: JSON.stringify({ error: true, message: String(res.stderr ?? "").replace(/^Error: /, "") }, null, 2) }] } });
        else send({ jsonrpc: "2.0", id: m.id, result: { content: [{ type: "text", text: res.stdout }] } });
      };
      if (delayMs > 0) setTimeout(answerNow, delayMs); else answerNow();
    },
  });
}
