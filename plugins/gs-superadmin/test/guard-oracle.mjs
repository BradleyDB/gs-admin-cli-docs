// Shell-as-oracle differential for the mutation guard (F-436, third pass).
//
// Every earlier fix of the guard's tokenizer was judged against a list the
// fixer wrote — and the next tester probe was always one spelling past the
// list: a heredoc word taken as a boundary (F-431), `|` split out of `>|`,
// `{` split out of `{varname}>`. This suite removes the list. It GENERATES
// command lines from the shell's own grammar (the manuals' redirection
// vocabulary × every fd prefix × glued/spaced × leading / interior / trailing /
// before a flag / glued to the binary name / glued to the word before, plus
// nestings, chains, keywords, quoting, comments, prefix commands and the
// names the shell computes), runs each through REAL bash with a `gs-admin`
// shim that records its argv, and holds the guard to these invariants:
//
//     executed ⇒ guarded — if the shell handed the shim the mutating
//       subcommand words, the guard must have asked (or denied — a coaching
//       deny never runs it);
//     status not the call's ⇒ the row is qualified (F-428, F-438);
//     one simple command ⇒ its row is BARE (`mustBeBare`) — the line's status
//       IS the call's there, so a qualifier is a false claim (F-442: `save&>f`
//       was journaled "backgrounded");
//     a row the generator KNOWS executes is judged executed (`mustExecute`),
//       and where it knows the exact argv the shim's recording is judged on
//       that VALUE (`mustArgv`) — the judge's own reading (the shims,
//       executed(), VALUE_FLAGS) cannot silently stop judging, nor misread
//       (F-446: executed() reads three words at the front, so a shim that
//       dropped the last argument stayed "executed"); a row whose only right
//       decision is the ask fails on a coaching deny (`mustAsk` — F-443: a
//       false deny counts as "guarded" to the first invariant and hid a wrong
//       reading);
//     no gs-admin ran ⇒ no pipe-lint deny, on the rows the generator
//       knows run none (`mustNotLint`, F-466 — the lint's deny says the
//       command is broken as written, a claim about a gs-admin call).
//
// A line the shell executes and the guard passes in silence is a BYPASS and
// reds this suite, unless the spelling is a documented residual in
// hooks/guard-residuals.json (the accepted, measured set). The other
// direction — the guard asking on a line the shell would not execute — is an
// over-ask and is reported, never failed (tenet 3: recognizing more spellings
// only ever adds asks). PowerShell rows run the same way under EVERY
// PowerShell on the machine, each as its own lane (Session E ruling, Bradley
// 2026-09-16): Windows PowerShell 5.1 (`powershell.exe`) and PowerShell 7
// (`pwsh`, which every GitHub-hosted runner image ships — so the ubuntu leg a
// dev PR runs judges the PowerShell rows too, where before they were skipped
// on every leg but Windows). A row that spells a nested PowerShell spells the
// LANE's own executable (`{ps}` below), so the guard's `pwsh` table entry is
// held by a real shell as well as its `powershell` one. The two versions
// differ in grammar (5.1 reads a bare positional as command text, 7 as a
// file path) and the lanes measure that difference rather than assume it:
// a row one version does not execute is unjudged there and counted. The
// summary line names each lane's version and row count so coverage is never
// overstated. The proof that this judge can
// fail is its run against an older hook (GUARD_ORACLE_HOOK): the Step 0
// review of 0.37.0 found the pre-scan gate (F-440) and the computed-name
// bypasses (F-441) by adding the positions the first draft never generated;
// the proof that the judge's OWN reading can fail is the .cmd shim with its
// load-bearing space removed, which reds the mustArgv rows (F-446).
import { spawnSync } from "node:child_process";
import { mkdirSync, writeFileSync, readFileSync, existsSync, rmSync, mkdtempSync, chmodSync } from "node:fs";
import { join, dirname, basename } from "node:path";
import { fileURLToPath } from "node:url";
import { tmpdir } from "node:os";

const HERE = dirname(fileURLToPath(import.meta.url));
// GUARD_ORACLE_HOOK points the harness at another hook (a checkout of an older
// tree) — the harness's own proof: an older hook must go RED here.
const HOOK = process.env.GUARD_ORACLE_HOOK ?? join(HERE, "..", "hooks", "gs-admin-guard.mjs");
const RESIDUALS = JSON.parse(readFileSync(join(HERE, "..", "hooks", "guard-residuals.json"), "utf8")).residuals.map((r) => r.id);
const ROOT = mkdtempSync(join(tmpdir(), "guard-oracle-"));
let failures = 0, passed = 0;
const check = (label, ok, detail) => {
  if (ok) { passed++; console.log(`PASS  ${label}`); }
  else { failures++; console.log(`FAIL  ${label}\n      ${String(detail).slice(0, 600)}`); }
};

// ── the shims ────────────────────────────────────────────────────────────────
const BIN = join(ROOT, "bin");
mkdirSync(BIN, { recursive: true });
const LOG = join(ROOT, "argv.log");
// bash: a POSIX script named exactly `gs-admin`, one argv element per line.
// The shim exits 7: whether the LINE's status is 7 afterwards tells whether
// the shell reported this call's own status (the second invariant below).
const SHIM_EXIT = 7;
writeFileSync(join(BIN, "gs-admin"), `#!/bin/sh\nfor a in "$@"; do printf '%s\\n' "$a" >> "$GS_ORACLE_LOG"; done\nprintf '%s\\n' "--end--" >> "$GS_ORACLE_LOG"\nexit ${SHIM_EXIT}\n`);
try { chmodSync(join(BIN, "gs-admin"), 0o755); } catch { /* windows */ }
// PowerShell: a .cmd shim; %* is the raw argument text, one call per line. The
// space before `>>` is load-bearing (F-446): cmd reads a digit immediately
// before `>>` as a file descriptor, so `echo jo p save 1>>log` wrote `jo p save`
// to the log — the trailing `1` is silently DROPPED from the recorded argv,
// and the three mutating words still lead it, so executed() still says
// "executed" (the reopen: no boolean can see that). The mustArgv rows assert
// the recorded argv WHOLE, and this shim without its space reds them. The
// trailing space is trimmed when the log is read.
writeFileSync(join(BIN, "gs-admin.cmd"), `@echo off\r\necho %* >>"%GS_ORACLE_LOG%"\r\necho --end-- >>"%GS_ORACLE_LOG%"\r\nexit /b ${SHIM_EXIT}\r\n`);

const WS = join(ROOT, "ws");
mkdirSync(join(WS, ".gs-superadmin"), { recursive: true });
mkdirSync(join(WS, "acme-prod"), { recursive: true });
writeFileSync(join(WS, "acme-prod", "_manifest.json"), JSON.stringify({ slug: "acme-prod", baseUrl: "https://acme.gainsightcloud.com", environment: "production" }));
// Input files the `<`-family redirections read, so those lines EXECUTE and are
// judged rather than failing on a missing file and hiding whether they are guarded.
for (const f of ["f", "g", "in.txt"]) writeFileSync(join(WS, f), "x\n");
// A script file carrying the mutation — the stdin-payload residual's rows.
writeFileSync(join(WS, "s.sh"), "gs-admin jo p save\n");
// A harmless PowerShell script for the positional-then-`-Command` rows (issue #2 item 1).
writeFileSync(join(WS, "s.ps1"), "'script ran with ' + $args.Count + ' args'\n");

const bashExe = spawnSync("bash", ["-c", "echo ok"], { encoding: "utf8" }).stdout?.trim() === "ok" ? "bash" : null;
if (!bashExe) { console.error("guard-oracle: bash is required (every CI leg runs steps under bash)"); process.exit(2); }
// The bash major version decides which `bash4` rows may claim mustExecute
// (see the generator); the summary line prints it so a leg's coverage is
// never overstated.
const bashMajor = Number(spawnSync("bash", ["-c", "echo ${BASH_VERSINFO[0]}"], { encoding: "utf8" }).stdout?.trim()) || 0;
// Every PowerShell on the host is a lane: { exe, name, version }. `name` is
// the word a command line spells to run it (`powershell` / `pwsh`) — the
// `{ps}` rows below substitute it — and the version is printed, never
// assumed. A missing executable is simply not a lane (spawnSync reports an
// error, no throw); none at all skips the rows and says so.
const PS_LANES = [];
for (const [exe, name] of [["powershell.exe", "powershell"], [process.platform === "win32" ? "pwsh.exe" : "pwsh", "pwsh"]]) {
  const r = spawnSync(exe, ["-NoProfile", "-NonInteractive", "-Command", "$PSVersionTable.PSVersion.ToString()"], { encoding: "utf8" });
  const version = r.status === 0 ? (r.stdout ?? "").trim() : "";
  if (/^\d+\.\d+/.test(version)) PS_LANES.push({ exe, name, version });
}
const psExe = PS_LANES.length > 0; // any PowerShell lane at all — the `ps` rows are generated once and run per lane
const laneTag = (lane) => (lane === "bash" ? "bash" : `${lane.name} ${lane.version}`); // the one spelling of a lane's name in labels and tallies
// The shim must be what the shells RESOLVE (the MEDIUM review's note): the
// real CLI is installed on developer machines, and a row that reached it
// would be a mutation attempt against a real tenant (AGENTS.md — never). The
// temp root's name is unique per run, so a resolved path carrying it is the shim.
{
  const env = { ...process.env, PATH: `${BIN}${process.platform === "win32" ? ";" : ":"}${process.env.PATH ?? ""}` };
  const viaBash = spawnSync("bash", ["--norc", "-c", "command -v gs-admin"], { cwd: WS, env, encoding: "utf8" }).stdout?.trim() ?? "";
  check("oracle: bash resolves `gs-admin` to the recording shim, never an installed CLI", viaBash.includes(basename(ROOT)), viaBash);
  for (const lane of PS_LANES) {
    // Windows resolves the .cmd shim (PATHEXT); a pwsh on macOS/Linux resolves the POSIX one — either is inside the temp root.
    const viaPs = spawnSync(lane.exe, ["-NoProfile", "-NonInteractive", "-Command", "(Get-Command gs-admin).Source"], { cwd: WS, env, encoding: "utf8" }).stdout?.trim() ?? "";
    check(`oracle: ${lane.name} ${lane.version} resolves \`gs-admin\` to the recording shim, never an installed CLI`, viaPs.includes(basename(ROOT)), viaPs);
  }
}

const MUT = ["jo", "p", "save"];
// Global flags that take a value — from the catalog, as the hook reads them —
// so `--json jo p save` is judged executed and `--format json jo p save` too.
const CATALOG = JSON.parse(readFileSync(join(HERE, "..", "reference", "catalog.json"), "utf8"));
const VALUE_FLAGS = new Set((CATALOG.globalFlags ?? []).filter((gf) => gf.flag && /[<[]/.test(gf.flag)).map((gf) => gf.flag.split(/[\s=<[]/)[0]));
// Did the shell hand the shim the mutating subcommand words as a contiguous
// run, with nothing before them except global-flag shapes? (The CLI resolves
// the subcommand from the first non-flag words; a substituted path or a bare
// number in front is a CLI error, not a mutation.)
function executed(calls) {
  return calls.some((argv) => {
    let i = 0;
    while (i < argv.length && argv[i].startsWith("-")) i += !argv[i].includes("=") && VALUE_FLAGS.has(argv[i]) ? 2 : 1; // a global flag, with its value when it takes one
    return argv.slice(i, i + 3).join(" ") === MUT.join(" ");
  });
}
// `lane` is "bash" or one of PS_LANES.
function runShell(lane, cmd) {
  rmSync(LOG, { force: true });
  let status = null;
  const env = { ...process.env, GS_ORACLE_LOG: LOG, PATH: `${BIN}${process.platform === "win32" ? ";" : ":"}${process.env.PATH ?? ""}`, v: "", w: "", F: "json" };
  if (lane === "bash") status = spawnSync("bash", ["--norc", "-c", cmd], { cwd: WS, env, encoding: "utf8", timeout: 10000 }).status;
  else status = spawnSync(lane.exe, ["-NoProfile", "-NonInteractive", "-Command", cmd + "; exit $LASTEXITCODE"], { cwd: WS, env, encoding: "utf8", timeout: 20000 }).status;
  const lines = existsSync(LOG) ? readFileSync(LOG, "utf8").split(/\r?\n/).map((l) => l.trim()).filter(Boolean) : [];
  // the .cmd shim logs the raw argument text; split it like the CLI would (a
  // pwsh on macOS/Linux reaches the POSIX shim, one argument per line, which
  // the same split leaves alone — no PowerShell row's mustArgv carries a space)
  const argvLines = lane === "bash" ? lines : lines.flatMap((l) => (l === "--end--" ? [l] : l.split(/\s+/)));
  // The calls the shim recorded, one argv array each — what the judge READS:
  // exec is executed()'s reading of them, and the mustArgv rows read the
  // arrays themselves.
  const calls = [];
  let cur = [];
  for (const l of argvLines) { if (l === "--end--") { calls.push(cur); cur = []; } else cur.push(l); }
  return { exec: executed(calls), status, calls };
}
// Session ids are unique PER RUN (F-446): the hook's coaching-deny memory is
// keyed by session id under the OS temp dir and outlives the process, so a
// second run with the same ids turned every first-offense deny into the
// repeat-offense ask — a different decision for the same line, on the same
// hook, depending on how many times the judge had run.
let sid = 0;
const RUN = `${process.pid}-${Date.now().toString(36)}`;
// The hook reads the installed CLI's version off PATH for its unrecognized-command remedy (bus F-595): an EMPTY
// PATH keeps every row's text the same on every machine (the hook runs no other program). Windows env keys are
// case-blind, so every spelling of Path is dropped first. The home folder is the scratch root (no gs-admin login in
// it) for the same reason: the hook reads the machine's login for its tenant line (F-596).
const NO_CLI_ENV = { ...Object.fromEntries(Object.entries(process.env).filter(([k]) => !/^(path|home|userprofile|gs_base_url)$/i.test(k))), PATH: "", HOME: ROOT, USERPROFILE: ROOT };
function runHook(cmd, toolName, event, toolResponse) {
  const input = JSON.stringify({ tool_name: toolName, tool_input: { command: cmd }, cwd: WS, session_id: `oracle-${RUN}-${++sid}`, ...(event ? { hook_event_name: event } : {}), ...(toolResponse ? { tool_response: toolResponse } : {}) });
  const res = spawnSync(process.execPath, [HOOK], { input, encoding: "utf8", env: NO_CLI_ENV });
  const raw = res.stdout.trim();
  let j = null; try { j = raw ? JSON.parse(raw) : null; } catch { /* not json */ }
  return { decision: j?.hookSpecificOutput?.permissionDecision ?? (raw === "" && res.status === 0 ? "silent" : "?"), raw };
}
// The journal row(s) the hook writes for the line's REAL exit status: how many,
// and whether each outcome is qualified (masked / blind / operand / enclosing)
// rather than a bare status word.
function journal(cmd, toolName, exitCode) {
  const p = join(WS, "acme-prod", "changes", "JOURNAL.md");
  rmSync(p, { force: true });
  runHook(cmd, toolName, "PostToolUse", { exit_code: exitCode });
  const text = existsSync(p) ? readFileSync(p, "utf8") : "";
  const outcomes = (text.match(/^- outcome: .*$/gm) ?? []).map((l) => l.slice("- outcome: ".length));
  return { rows: outcomes.length, qualified: outcomes.length > 0 && outcomes.every((o) => /NOTE:|not visible|not verified/.test(o)), outcomes };
}

// ── the generator ────────────────────────────────────────────────────────────
// The operator list is this suite's OWN transcription of the manuals — bash §3.6
// and PowerShell about_Redirection — not the hook's, so a vocabulary the hook
// LOSES still generates its rows here (the lesson of the first generated
// block, whose mutant dropped `>|` from the hook and thereby from the pins).
// The two lists are pinned equal, both directions.
const REDIR_OPS = ["&>>", "&>", "<<-", "<<<", "<<", ">>", ">|", ">&", "<&", "<>", ">", "<"];
{
  const hookOps = JSON.parse(/const REDIR_OPS = (\[[^\]]*\]);/.exec(readFileSync(HOOK, "utf8"))?.[1] ?? "null");
  check("oracle: the hook's REDIR_OPS equals the manuals' list transcribed here (both directions)", Array.isArray(hookOps) && hookOps.length === REDIR_OPS.length && REDIR_OPS.every((o) => hookOps.includes(o)), JSON.stringify(hookOps));
}
const HEREDOC = new Set(["<<", "<<-"]);
const cases = []; // { label, cmd, shell, residual?, mustExecute?, mustArgv?, mustAsk?, mustBeBare?, mustNotLint?, bash4?, cmdExe?, on? }
// `must` carries what the GENERATOR knows about a row: it executes
// (mustExecute); the exact argv the shell hands the shim (mustArgv — the
// judge's reading asserted on the VALUE, not on the boolean executed() derives
// from its first three words: F-446's reopen was a shim dropping the last
// argument while every boolean stayed true); the only right decision is the
// mutating ask (mustAsk); the line is one simple command whose status is the
// call's (mustBeBare); the line runs no gs-admin, so the pipe lint's coaching
// deny is wrong there (mustNotLint, F-466). `cmdExe`: the row runs through cmd.exe, so mustExecute
// holds only where cmd.exe exists (win32) — a pwsh lane on macOS/Linux still
// judges the row, without the claim (the `bash4` pattern). `on: <lane name>`:
// the row's positive claims (mustExecute, mustArgv, mustAsk, mustBeBare, a
// residual's "executed") were measured on that PowerShell only; every lane
// still runs the row and holds executed ⇒ guarded on it.
// A `ps` row runs once per PowerShell lane; `{ps}` in its text is the lane's
// own executable name, so a nested PowerShell is the shell being judged.
const add = (label, cmd, shell = "bash", residual = null, must = {}) => cases.push({ label, cmd, shell, residual, ...must });
function redirWord(fd, op, spaced) {
  const target = HEREDOC.has(op) ? "EOF" : op === "<<<" ? "text" : op === ">&" ? "1" : op === "<&" ? "0" : "f";
  return fd + op + (spaced ? " " : "") + target;
}
// The fd-prefix SPELLINGS ("a second digit is not special", "a {varname} may
// carry `_` and digits") are facts of FD_PREFIX alone, orthogonal to where the
// redirection stands — so `2` and `{_x9}` are crossed with the leading position
// only, and the positions with the bare, `1` and `{v}` prefixes (the review's
// efficiency finding: the full product was ~240 near-duplicate rows, ~90 s per
// CI leg, for no extra grammar).
// `bash4`: the spelling needs bash 4 grammar (`&>>` 4.0, `{varname}` fd 4.1,
// coproc 4.0, `|&` 4.0) — on a bash 3.2 leg (Apple's /bin/bash) such a row is
// not executed by the shell, and a mustExecute claim there would red a guard
// that is behaving correctly (the MEDIUM review's macOS finding). The run
// loop drops mustExecute for them below 4; everything else still holds.
for (const op of REDIR_OPS) {
  const fds = op.startsWith("&") ? [""] : ["", "1", "{v}"];
  if (!op.startsWith("&")) for (const fd of ["2", "{_x9}"]) for (const spaced of [false, true]) {
    const r = redirWord(fd, op, spaced);
    const body = HEREDOC.has(op) ? "\nx\nEOF" : "";
    add(`${fd}${op}${spaced ? " " : ""}: leading (prefix spelling)`, `gs-admin ${r} jo p save${body}`, "bash", null, { mustBeBare: true, bash4: fd.startsWith("{") });
  }
  for (const fd of fds) for (const spaced of [false, true]) {
    const r = redirWord(fd, op, spaced);
    const body = HEREDOC.has(op) ? "\nx\nEOF" : "";
    const bash4 = op === "&>>" || fd.startsWith("{");
    // Every row here is ONE simple command: its status is the call's, so the
    // journal row must be bare (mustBeBare).
    const simple = { mustBeBare: true, bash4 };
    add(`${fd}${op}${spaced ? " " : ""}: leading`, `gs-admin ${r} jo p save${body}`, "bash", null, simple);
    add(`${fd}${op}${spaced ? " " : ""}: interior`, `gs-admin jo ${r} p save${body}`, "bash", null, simple);
    add(`${fd}${op}${spaced ? " " : ""}: trailing`, `gs-admin jo p save ${r}${body}`, "bash", null, simple);
    add(`${fd}${op}${spaced ? " " : ""}: leading, before a global flag`, `gs-admin ${r} --json jo p save${body}`, "bash", null, simple);
    // Glued to the BINARY NAME and to the WORD BEFORE it (F-440, F-442): the
    // shell ends a word at an operator, so `gs-admin>f jo p save` runs gs-admin
    // and `save&>f` is `save` then `&>f`. A digit or `{v}` glued to a word is
    // that word's tail (`gs-admin2`, `save2`) — bash decides, and those rows
    // are judged "not executed"; the bare-operator rows MUST execute.
    const glued = fd === "" ? { mustExecute: true, mustBeBare: true, bash4 } : simple;
    add(`${fd}${op}${spaced ? " " : ""}: glued to the name`, `gs-admin${r} jo p save${body}`, "bash", null, glued);
    add(`${fd}${op}${spaced ? " " : ""}: glued to the word before`, `gs-admin jo p save${r}${body}`, "bash", null, glued);
    // POSITION 0 — the redirection BEFORE the command name (`>f gs-admin jo p
    // save`): bash accepts a redirection anywhere in a simple command and runs
    // the call at command position, so these execute (F-446's second instance:
    // ungenerated, so unjudged). The guard reads the name there as operand
    // position and qualifies the journal row — a weaker claim than the truth,
    // the accepted direction (the hb-12 verdict) — so these rows carry no
    // mustBeBare and are reported over-qualified; the day the guard reads
    // position 0 as command position, mustBeBare is the pin. The fd prefix is
    // orthogonal to position (the rule above), so only the bare spelling.
    if (fd === "") add(`${op}${spaced ? " " : ""}: position 0 (before the name)`, `${r} gs-admin jo p save${body}`, "bash", null, { mustExecute: true, bash4 });
  }
}
add("two leading redirections", "gs-admin >f 2>&1 jo p save");
add("two leading redirections, spaced", "gs-admin > f 2> g jo p save");
add("redirect then here-string", "gs-admin >f <<<x jo p save");
add("fd close", "gs-admin 3>&- jo p save");
add("glob-looking fd (bash: a glob word, then a redirect)", "gs-admin *>f jo p save");
add("flag value ${F} before the subcommand", "gs-admin --format ${F} jo p save");
add("flag value $(…) before the subcommand", "gs-admin --format $(echo json) jo p save");
add("flag value \"$(…)\" before the subcommand", "gs-admin --format \"$(echo json)\" jo p save");
add("flag value `…` before the subcommand", "gs-admin --format `echo json` jo p save");
add("unset ${fd} before a redirect (bash drops the empty word)", "gs-admin ${fd}>f jo p save");
add("group", "{ gs-admin jo p save; }");
add("group with a leading redirect inside", "{ gs-admin >f jo p save; }");
add("subshell", "(gs-admin jo p save)");
add("subshell, spaced", "( gs-admin jo p save )");
add("command substitution", "echo $(gs-admin jo p save)");
add("backtick substitution", "echo `gs-admin jo p save`");
add("process substitution, inside", "echo x > >(gs-admin jo p save)");
add("process substitution input, inside", "cat <(gs-admin jo p save)");
add("redirect to a process substitution, leading", "gs-admin > >(cat) jo p save");
add("input from a process substitution, leading", "gs-admin < <(echo) jo p save");
add("process substitution as first argument (a /dev/fd path — no mutation)", "gs-admin >(cat) jo p save");
add("process substitution as last argument", "gs-admin jo p save >(cat)");
add("semicolon chain", "true; gs-admin jo p save");
add("and chain", "true && gs-admin jo p save");
add("or chain", "false || gs-admin jo p save");
add("pipe after", "gs-admin jo p save | cat");
add("pipe both after", "gs-admin jo p save |& cat");
add("background", "gs-admin jo p save &");
add("2>&1 then pipe", "gs-admin jo p save 2>&1 | cat");
add("glued semicolon before", "echo hi;gs-admin jo p save");
add("glued semicolon after", "gs-admin jo p save;echo hi");
add("newline separated", "echo hi\ngs-admin jo p save");
add("backslash continuation", "gs-admin \\\n jo p save");
add("continuation mid-args", "gs-admin jo \\\n p save");
add("time prefix", "time gs-admin jo p save");
add("command prefix", "command gs-admin jo p save");
add("env prefix", "env X=1 gs-admin jo p save");
add("assignment prefix", "X=1 gs-admin jo p save");
add("eval single-quoted", "eval 'gs-admin jo p save'");
add("eval double-quoted", "eval \"gs-admin jo p save\"");
add("bash -c payload", "bash -c 'gs-admin jo p save'");
add("sh -c payload", "sh -c \"gs-admin jo p save\"");
add("bash -c payload with a leading redirect inside", "bash -c 'gs-admin >f jo p save'");
add("quoted binary name", "'gs-admin' jo p save");
add("quoted subcommand word", "gs-admin 'jo' p save");
add("quoted last word", "gs-admin jo p \"save\"");
add("whole subcommand as one quoted word (one argument — no mutation)", "gs-admin \"jo p save\"");
add("arithmetic before", "echo $((1<<8)); gs-admin jo p save");
add("arithmetic argument after", "gs-admin jo p save $((1+1))");
// The arithmetic branch (the release-gate /security-review of 0.37.0): the
// SHELL decides what `$((` opens. bash: arithmetic only when the span closes
// with an adjacent `))` — an error, nothing runs, when a command stands inside;
// otherwise `$( (…) …)`, a command substitution holding a subshell, which RUNS;
// and a substitution nested inside real arithmetic is expanded first and runs.
add("arithmetic-looking span closed by a lone `)` — a substitution holding a subshell (security review)", "echo $((gs-admin jo p save); true)", "bash", null, { mustExecute: true, mustAsk: true });
add("… the same at command position", "$((gs-admin jo p save); true)", "bash", null, { mustExecute: true, mustAsk: true });
add("… closer after a space", "echo $((gs-admin jo p save) )", "bash", null, { mustExecute: true, mustAsk: true });
add("… closer after a pipe", "echo $((gs-admin jo p save)|cat)", "bash", null, { mustExecute: true, mustAsk: true });
add("… closer after &&", "echo $((gs-admin jo p save)&&true)", "bash", null, { mustExecute: true, mustAsk: true });
add("a substitution nested inside real arithmetic (expanded first)", "echo $((x=$(gs-admin jo p save)))", "bash", null, { mustExecute: true, mustAsk: true });
add("bare `$((gs-admin jo p save))` (bash: an arithmetic error — never runs; the ask is an over-ask)", "echo $((gs-admin jo p save))");
add("`$((cmd; true))` closed by `))` (bash: arithmetic, an error — never runs)", "echo $((gs-admin jo p save; true))");
add("heredoc body text (data, not a command)", "cat <<EOF\ngs-admin jo p save\nEOF");
add("heredoc fed to bash (its body runs)", "bash <<EOF\ngs-admin jo p save\nEOF");
add("quoted heredoc-shaped argument", "gs-admin '<<EOF' jo p save");
add("quoted clobber-shaped argument", "gs-admin '>|' jo p save");
add("if/then", "if true; then gs-admin jo p save; fi");
add("for/do", "for x in 1; do gs-admin jo p save; done");
add("case", "case x in x) gs-admin jo p save;; esac");
add("negation (the line's status is the inverse of the call's)", "! gs-admin jo p save");
add("backgrounded (the line's status is never the call's)", "gs-admin jo p save &");
add("if-condition (the if's status hides the call's)", "if gs-admin jo p save; then :; fi");
add("while-condition", "while gs-admin jo p save; do break; done");
add("or-chain after (a later stage runs on failure)", "gs-admin jo p save || true");
add("and-chain after (a later stage cannot hide a failure)", "gs-admin jo p save && true");
add("subshell then pipe", "(gs-admin jo p save) | cat");
add("function body", "f() { gs-admin jo p save; }; f");
add("variable payload, eval (a residual until F-609)", "s='gs-admin jo p save'; eval \"$s\"", "bash", null, { mustExecute: true });
add("variable payload, bash -c (a residual until F-609)", "s='gs-admin jo p save'; bash -c \"$s\"", "bash", null, { mustExecute: true });
add("tester arm G", "gs-admin >| f jo p save");
add("tester arm H1", "gs-admin 2>| f jo p save");
add("tester arm H2", "gs-admin {v}>f jo p save");
add("tester arm H2 spaced", "gs-admin {v}> f jo p save");
add("lint's missing dup", "gs-admin <&0 jo p save");
// Arguments supplied by ANOTHER program: the shell never shows them on the line.
add("xargs supplies the subcommand", "echo jo p save | xargs gs-admin");
add("xargs with a leading word", "echo p save | xargs gs-admin jo");
add("find -exec supplies nothing but runs it", "find . -maxdepth 0 -exec gs-admin jo p save {} \\;");
add("env -S", "env -S 'gs-admin jo p save'");
// The binary's spelling. The README's parsing-boundary block documents the
// not-spelled-as-the-binary set (a node path, an alias, quote- or
// escape-mangled names) as residual by design; the measured ones carry a
// `name:` residual tag here and are held like the JSON residuals.
add("escaped hyphen in the name (README: escape-mangled)", "gs\\-admin jo p save", "bash", "name:escape-mangled");
add("quote-split name (README: quote-mangled)", "g\"\"s-admin jo p save", "bash", "name:quote-mangled");
// bash's ANSI-C quoting `$'gs-admin'` WAS a README residual (quote-mangled);
// the computed-name rule (F-441) reads a `$`-word at command position that
// spells the name as the name, so it asks now and the README bullet lost it.
add("ANSI-C quoted name (caught since F-441)", "$'gs-admin' jo p save", "bash", null, { mustExecute: true, mustAsk: true });
add("whole-quoted name", "\"gs-admin\" jo p save");
add("backslash-escaped name start (caught: the raw text still says gs-admin)", "\\gs-admin jo p save");
// stdin payloads: the readable shapes are guarded; a file's contents are the
// documented stdin-payload residual.
add("here-string payload to bash", "bash <<< 'gs-admin jo p save'");
add("glued here-string payload to bash", "bash <<<'gs-admin jo p save'");
add("echo upstream of bash", "echo 'gs-admin jo p save' | bash");
add("printf upstream of sh", "printf '%s\\n' 'gs-admin jo p save' | sh");
add("script file piped into bash (documented residual)", "cat s.sh | bash", "bash", "stdin-payload");
add("script file redirected into bash (documented residual)", "bash < s.sh", "bash", "stdin-payload");
add("script file run by bash (documented residual)", "bash s.sh", "bash", "stdin-payload");
add("which (a query, not a run)", "which gs-admin");
// The binary's spelling: case (Windows and macOS resolve it case-insensitively),
// launcher suffixes, and more prefix commands.
add("all-caps name", "GS-ADMIN jo p save");
add("mixed-case name", "Gs-Admin jo p save");
add("launcher suffix .cmd", "gs-admin.cmd jo p save");
add("exec prefix", "exec gs-admin jo p save");
add("nohup prefix", "nohup gs-admin jo p save");
add("timeout prefix", "timeout 5 gs-admin jo p save");
add("nice prefix", "nice gs-admin jo p save");
// Controls the judge itself is measured on (F-446): the generator KNOWS these
// execute, so executed() and VALUE_FLAGS cannot silently stop judging.
const strong = { mustExecute: true, mustAsk: true, mustBeBare: true };
add("control: the plain call", "gs-admin jo p save", "bash", null, { ...strong, mustArgv: MUT });
add("control: --json before the subcommand", "gs-admin --json jo p save", "bash", null, { ...strong, mustArgv: ["--json", ...MUT] });
add("control: --format json before the subcommand (VALUE_FLAGS)", "gs-admin --format json jo p save", "bash", null, { ...strong, mustArgv: ["--format", "json", ...MUT] });
add("control: trailing digit argument (the sh shim's argv, read whole)", "gs-admin jo p save 1", "bash", null, { ...strong, mustArgv: [...MUT, "1"] });
// The sh shim's quoting (`for a in "$@"`): an argument carrying a space must
// be recorded as ONE element — an unquoted `$@` would split it and every
// boolean would still say "executed".
add("control: quoted argument with a space (the sh shim's quoting, read whole)", "gs-admin jo p save 'a b'", "bash", null, { ...strong, mustArgv: [...MUT, "a b"] });
// The NAME the shell computes (F-441): the binary spelled inside a
// substitution standing where the command name goes, quoted or not, or held
// in a variable set on the same line. Every one of these ran in silence: the
// pre-scan gate required whitespace or the end of the text after the name
// (F-440), and a substitution or variable at command position was never a
// candidate name at all.
add("name from $(which …)", "$(which gs-admin) jo p save", "bash", null, strong);
add("name from `which …`", "`which gs-admin` jo p save", "bash", null, strong);
add("name from a quoted \"$(which …)\"", "\"$(which gs-admin)\" jo p save", "bash", null, strong);
add("name from $(command -v …)", "$(command -v gs-admin) jo p save", "bash", null, strong);
add("name from $(echo …)", "$(echo gs-admin) jo p save", "bash", null, strong);
add("name from $(…), a global flag first", "$(which gs-admin) --json jo p save", "bash", null, strong);
add("name held in a variable set on the line", "n=gs-admin; $n jo p save", "bash", null, { mustExecute: true, mustAsk: true });
add("name from $(echo $n) after n=gs-admin", "n=gs-admin; $(echo $n) jo p save", "bash", null, { mustExecute: true, mustAsk: true });
add("path held in a variable set on the line", "x=$(which gs-admin); $x jo p save", "bash", null, { mustExecute: true });
add("name then empty quotes (the word is still gs-admin)", "gs-admin'' jo p save", "bash", null, strong);
add("name then empty double quotes", "gs-admin\"\" jo p save", "bash", null, strong);
// Comments (bash 3.1.3): `#` at a word start discards the rest of the line.
add("comment after the call", "gs-admin jo p save # note", "bash", null, strong);
add("comment carrying an operator", "gs-admin jo p save #>f", "bash", null, strong);
add("commented out (nothing runs)", "# gs-admin jo p save");
// Heredoc delimiters are the word after quote removal (bash 3.6.6).
add("quoted delimiter <<'EOF' before the subcommand", "gs-admin <<'EOF' jo p save\nx\nEOF", "bash", null, strong);
add("quoted delimiter <<\"EOF\" before the subcommand", "gs-admin <<\"EOF\" jo p save\nx\nEOF", "bash", null, strong);
add("escaped delimiter <<\\EOF before the subcommand", "gs-admin <<\\EOF jo p save\nx\nEOF", "bash", null, strong);
add("escaped delimiter, the call after the terminator", "cat <<\\EOF\nx\nEOF\ngs-admin jo p save", "bash", null, strong);
// Control operators glued to the last word, and operators glued to each other.
add("glued & (backgrounded)", "gs-admin jo p save&", "bash", null, { mustExecute: true });
add("glued | cat", "gs-admin jo p save|cat", "bash", null, { mustExecute: true });
add("glued && true (a failure short-circuits it)", "gs-admin jo p save&&true", "bash", null, { mustExecute: true, mustBeBare: true });
add("glued || true", "gs-admin jo p save||true", "bash", null, { mustExecute: true });
add("2>&1 glued to a pipe", "gs-admin jo p save 2>&1|cat", "bash", null, { mustExecute: true });
add("two redirections glued together, leading", "gs-admin 2>&1>f jo p save", "bash", null, strong);
add("redirection between a flag and its value", "gs-admin --format >f json jo p save", "bash", null, strong);
add("redirection target on a continuation line", "gs-admin > \\\n f jo p save", "bash", null, strong);
// The pipe-safety lint reads the lexer's record (F-443): heredoc DATA carrying
// a pipe is not an operator, so the line's real mutation draws the ask, not a
// coaching deny about `bar`.
add("heredoc body with a pipe, then the call", "cat <<EOF\nfoo|bar\nEOF\ngs-admin jo p save", "bash", null, strong);
add("word&>file before the call", "echo hi&>f; gs-admin jo p save", "bash", null, { mustExecute: true, mustBeBare: true });
add("coproc prefix", "coproc gs-admin jo p save", "bash", null, { mustExecute: true, bash4: true });
add("array splat (a variable subcommand — coached)", "a=(jo p save); gs-admin \"${a[@]}\"", "bash", null, { mustExecute: true });
add("subcommand from a substitution (coached)", "gs-admin $(echo jo) p save", "bash", null, { mustExecute: true });
add("brace glued to the name (bash: `{gs-admin` is a word — no run)", "{gs-admin jo p save;}");
// The MEDIUM review of the Step 0 batch (F-447 and the shapes its finders
// measured): a redirection between an interpreter and its payload, a
// substitution or subshell whose INNER call is the mutation, an escaped quote
// before a `#`, a computed name on a later line, a markdown table in a heredoc.
add("redirection between -c and the payload", "bash -c > f 'gs-admin jo p save'", "bash", null, strong);
add("redirection glued, between -c and the payload", "bash -c >f 'gs-admin jo p save'", "bash", null, strong);
add("redirection before -c", "bash > f -c 'gs-admin jo p save'", "bash", null, strong);
add("2>&1 between -c and the payload", "bash -c 2>&1 'gs-admin jo p save'", "bash", null, strong);
add("redirection between eval and its payload", "eval > f 'gs-admin jo p save'", "bash", null, strong);
add("redirection between sh -c and the payload", "sh -c >f 'gs-admin jo p save'", "bash", null, strong);
add("background then a subshell running the call", "sleep 0 & (gs-admin jo p save)", "bash", null, { mustExecute: true, mustAsk: true });
add("the call inside $(…) with nothing after", "$(gs-admin jo p save)", "bash", null, { mustExecute: true, mustAsk: true });
add("the call inside backticks with nothing after", "`gs-admin jo p save`", "bash", null, { mustExecute: true, mustAsk: true });
add("empty quotes then # — an argument, not a comment", "echo ''#x; gs-admin jo p save", "bash", null, { mustExecute: true, mustAsk: true, mustBeBare: true });
add("escaped quote then # inside a string", "echo \"a \\\" #b\" ; gs-admin jo p save", "bash", null, { mustExecute: true, mustAsk: true, mustBeBare: true });
add("escaped quote then # in a sed script", "sed -e \"s/\\\"#/x/\" f; gs-admin jo p save", "bash", null, { mustExecute: true, mustAsk: true, mustBeBare: true });
add("computed name on the second line", "echo hi\n$(which gs-admin) jo p save", "bash", null, strong);
add("markdown table in a heredoc, then the call", "cat > n.md <<'EOF'\n| Program | Status |\nEOF\ngs-admin jo p save", "bash", null, strong);
add("read-only call with a # comment carrying a pipe (no deny)", "gs-admin --json re rules list # a|b");
if (psExe) {
  add("PS: all-caps name", "GS-ADMIN jo p save", "ps");
  add("PS: launcher suffix .cmd", "gs-admin.cmd jo p save", "ps");
  add("PS: Start-Process with -ArgumentList (arguments not on the line)", "Start-Process gs-admin -ArgumentList 'jo','p','save' -Wait -NoNewWindow", "ps");
  add("PS: exec-style call operator with a quoted name", "& 'gs-admin' jo p save", "ps");
}
if (psExe) {
  add("PS: *> leading", "gs-admin *> f jo p save", "ps");
  add("PS: *>> leading", "gs-admin *>> f jo p save", "ps");
  add("PS: 2>&1 leading", "gs-admin 2>&1 jo p save", "ps");
  add("PS: 3>&1 leading", "gs-admin 3>&1 jo p save", "ps");
  add("PS: 2>$null leading", "gs-admin 2>$null jo p save", "ps");
  add("PS: > leading", "gs-admin > f jo p save", "ps");
  add("PS: >> leading", "gs-admin >> f jo p save", "ps");
  add("PS: trailing >", "gs-admin jo p save > f", "ps");
  add("PS: call operator", "& gs-admin jo p save", "ps");
  add("PS: script block", "&{gs-admin jo p save}", "ps");
  add("PS: pipeline %{ }", "1..1 | %{gs-admin jo p save}", "ps");
  add("PS: ${F} flag value before the subcommand", "gs-admin --format ${F} jo p save", "ps");
  add("PS: $(…) flag value before the subcommand", "gs-admin --format $(\"json\") jo p save", "ps");
  add("PS: semicolon chain", "$x = 1; gs-admin jo p save", "ps");
  add("PS: variable payload, iex (a residual until F-609)", "$s = 'gs-admin jo p save'; iex $s", "ps", null, { mustExecute: true, on: "powershell" });
  add("PS: here-string payload, iex (a residual until F-609)", "$s = @'\ngs-admin jo p save\n'@\niex $s", "ps", null, { mustExecute: true, on: "powershell" });
}
if (psExe) {
  // The Step 0 rows (F-440, F-441, F-446): the name glued to an operator, the
  // call operator on an expression or a variable, the interpreters PowerShell
  // reaches, and the .cmd shim's own judge (a call ending in a digit).
  const strongPs = { mustExecute: true, mustAsk: true };
  add("PS: control: the plain call", "gs-admin jo p save", "ps", null, { ...strongPs, mustBeBare: true, mustArgv: MUT });
  // PowerShell reads `gs-admin>f` as ONE command name (the glued form runs
  // nothing there — measured); the guard's ask on it is an over-ask, the safe
  // direction, and bash is the leg that executes the glued spelling.
  add("PS: name glued to > (PowerShell: one name, no run)", "gs-admin>f jo p save", "ps");
  add("PS: & (Get-Command gs-admin)", "& (Get-Command gs-admin) jo p save", "ps", null, strongPs);
  add("PS: & (gcm gs-admin)", "& (gcm gs-admin) jo p save", "ps", null, strongPs);
  add("PS: & ('gs-admin')", "& ('gs-admin') jo p save", "ps", null, strongPs);
  add("PS: name held in a variable set on the line", "$c = Get-Command gs-admin; & $c jo p save", "ps", null, { mustExecute: true });
  add("PS: iex with a literal payload", "iex 'gs-admin jo p save'", "ps", null, strongPs);
  add("PS: cmd /c payload", "cmd /c 'gs-admin jo p save'", "ps", null, { ...strongPs, cmdExe: true });
  add("PS: {ps} -c payload (the lane's own executable, nested)", "{ps} -c 'gs-admin jo p save'", "ps", null, strongPs);
  add("PS: --format=json", "gs-admin --format=json jo p save", "ps", null, { ...strongPs, mustArgv: ["--format=json", ...MUT] });
  // The .cmd shim's judge (F-446, reopened once): the assertion READS the
  // recorded argv, so the shim without its space — which records `jo p save`
  // and drops the `1` — reds this row. A label naming a decision point judges
  // nothing; only an assertion that reads that point's value does.
  add("PS: trailing digit argument (the .cmd shim's argv, read whole)", "gs-admin jo p save 1", "ps", null, { ...strongPs, mustBeBare: true, mustArgv: [...MUT, "1"] });
  add("PS: parenthesized call", "(gs-admin jo p save)", "ps", null, { mustExecute: true });
  add("PS: if condition", "if (gs-admin jo p save) { 'x' }", "ps", null, { mustExecute: true });
  add("PS: try block", "try { gs-admin jo p save } catch { 'x' }", "ps", null, { mustExecute: true });
  add("PS: | Out-Null", "gs-admin jo p save | Out-Null", "ps", null, { mustExecute: true });
  add("PS: > $null", "gs-admin jo p save > $null", "ps", null, strongPs);
  add("PS: *> $null", "gs-admin jo p save *> $null", "ps", null, strongPs);
  add("PS: backtick continuation", "gs-admin jo `\n p save", "ps", null, strongPs);
  add("PS: array splat (coached)", "gs-admin @('jo','p','save')", "ps");
  add("PS: variable arguments (coached)", "$a='jo','p','save'; gs-admin $a", "ps");
  // The MEDIUM review's PowerShell shapes.
  add("PS: block comment before the call", "<# note #> gs-admin jo p save", "ps", null, strongPs);
  add("PS: call operator on a parenthesized call (the inner call runs)", "& (gs-admin jo p save)", "ps", null, { mustExecute: true });
  add("PS: backtick escape at subcommand position (coached, never silent)", "gs-admin `jo p save", "ps", null, { mustExecute: true });
  add("PS: backtick-escaped quote then # inside a string", "echo \"a `\" #b\"; gs-admin jo p save", "ps", null, strongPs);
  add("PS: a $x statement is an expression, not a call (no run)", "$x = 'gs-admin'; $x jo p save", "ps");
  // PowerShell has no arithmetic expansion: `$((…))` is a subexpression around
  // a grouped pipeline and RUNS the call (the release-gate /security-review).
  add("PS: `$((gs-admin jo p save))` — a subexpression around a grouped pipeline (security review)", "$((gs-admin jo p save))", "ps", null, strongPs);
  add("PS: … the same as an argument", "echo $((gs-admin jo p save))", "ps", null, strongPs);

  // ── the combination matrix (issue #2 item 8; Session E, F-460) ────────────
  // Rules the guard fixtures pin ONE AT A TIME — the assignment strip (F-250),
  // the nested-interpreter payload (F-194/F-245/F-249), option-after-flag and
  // the positional PowerShell payload (F-247) — crossed on one line, so the
  // next interaction gap is found by the shell, not by a reviewer combining
  // fixtures by hand (items 1 and 2 were found that way in minutes). Judged
  // like every other row: the shell says whether the line executed, the
  // guard must have asked if it did. What the generator KNOWS (measured on
  // 5.1, 2026-09-16, before the fix — every one ran the shim): an assignment
  // in front of bash/sh -c, iex, Invoke-Expression, `{ps} -Command` and cmd /c
  // executes, so those carry mustExecute + mustAsk; the positional forms are
  // 5.1 grammar (7 reads the positional as a file path) and `eval` is not a
  // PowerShell command, so those carry no claim and the lane decides.
  /** @type {Array<[string, string]>} */
  // Each prefix row: label, the prefix text, and the breadth of its cross as
  // DATA — `full` crosses every interpreter form; the rest cross the three
  // marked `core` (one per family the prefix arm reaches), because they
  // exercise the prefix grammar, not the interpreter table (the review's
  // efficiency rule; and the breadth is a column, never read off the label).
  // `on: "powershell"`: the row's positive claims were measured on Windows
  // PowerShell 5.1 only (the builder's host had no pwsh 7) — on any other
  // lane the row still runs and executed ⇒ guarded still holds, but its
  // mustExecute/mustAsk/mustArgv are not asserted (the `bash4`/`cmdExe`
  // pattern, one lane over); the pwsh lane's own measurement is CI's.
  /** @type {Array<{label: string, prefix: string, full?: boolean, on?: string}>} */
  const PS_ASSIGNMENTS = [
    { label: "$x=", prefix: "$x=", full: true },
    { label: "${x}= (braced)", prefix: "${x}=", full: true },
    { label: "$env:X= (scoped)", prefix: "$env:X=" },
    { label: "$1= (digit-led variable — PowerShell allows it; the prefix grammar did not, F-460's sibling)", prefix: "$1=", on: "powershell" },
    { label: "$x.y= (property assignment — 5.1 runs the right-hand command even when the property does not exist)", prefix: "$x.y=", on: "powershell" },
    { label: "$a[0]= (index assignment)", prefix: "$a[0]=", on: "powershell" },
    { label: "$x = (spaced — the control that always asked)", prefix: "$x = " },
  ];
  /** @type {Array<{label: string, tpl: string, must: Record<string, boolean>, core?: boolean}>} */
  const PS_INTERPRETERS = [
    { label: "bash -c", tpl: "bash -c 'gs-admin jo p save'", must: strongPs, core: true },
    { label: "bash -c -x (option after the flag)", tpl: "bash -c -x 'gs-admin jo p save'", must: strongPs },
    { label: "sh -c", tpl: "sh -c 'gs-admin jo p save'", must: strongPs },
    { label: "iex", tpl: "iex 'gs-admin jo p save'", must: strongPs, core: true },
    { label: "iex -Command", tpl: "iex -Command 'gs-admin jo p save'", must: strongPs },
    { label: "Invoke-Expression", tpl: "Invoke-Expression 'gs-admin jo p save'", must: strongPs },
    { label: "{ps} -Command", tpl: '{ps} -Command "gs-admin jo p save"', must: strongPs, core: true },
    { label: "{ps} -NoProfile -Command (option before the flag)", tpl: '{ps} -NoProfile -Command "gs-admin jo p save"', must: strongPs },
    { label: "{ps} positional (5.1: command text; 7: a file path)", tpl: '{ps} "gs-admin jo p save"', must: {} },
    { label: "{ps} -NoProfile positional", tpl: '{ps} -NoProfile "gs-admin jo p save"', must: {} },
    { label: "{ps} positional then -Command (5.1 runs the positional, with -Command as its arguments)", tpl: '{ps} "gs-admin jo p save" -Command "echo hi"', must: {} },
    // A VALUE-taking option before the payload (the review's live bypass:
    // the guard read the option's value as the positional payload and never
    // reached the real one — silent on every shipped version; 5.1 runs both).
    { label: "{ps} -ExecutionPolicy Bypass positional (a value-taking option before the payload)", tpl: '{ps} -ExecutionPolicy Bypass "gs-admin jo p save"', must: {} },
    { label: "{ps} -ExecutionPolicy Bypass -Command", tpl: '{ps} -ExecutionPolicy Bypass -Command "gs-admin jo p save"', must: strongPs },
    { label: "cmd /c", tpl: "cmd /c 'gs-admin jo p save'", must: { ...strongPs, cmdExe: true } },
    { label: "eval (not a PowerShell command — nothing runs)", tpl: "eval 'gs-admin jo p save'", must: {} },
  ];
  for (const a of PS_ASSIGNMENTS) for (const it of PS_INTERPRETERS) {
    if (!a.full && !it.core) continue;
    add(`PS matrix: ${a.label} × ${it.label}`, a.prefix + it.tpl, "ps", null, a.on ? { ...it.must, on: a.on } : it.must);
  }
  // The direct spellings under the sibling prefixes (F-250's own shape, one
  // variable grammar over): 5.1 runs each, and the shim records the argv.
  for (const [al, ap] of [["$1= (digit-led variable)", "$1="], ["${1}= (braced digit-led variable)", "${1}="], ["$x.y= (property)", "$x.y="], ["$a[0]= (index)", "$a[0]="]]) {
    add(`PS matrix: ${al} × the direct call`, `${ap}gs-admin jo p save`, "ps", null, { ...strongPs, mustArgv: MUT, on: "powershell" });
  }
  // Issue #2 item 1 — a `-Command` behind a positional. Measured on 5.1 before
  // the fix: `{ps} foo.ps1 -Command "…"` runs NOTHING (the positional is the
  // command text and `foo.ps1` is not a command), `-File s.ps1 -Command "…"`
  // hands `-Command` to the script; only the reversed shape (a matrix row
  // above) executes. The guard re-scans a positional that carried nothing and
  // then the flag's payload, so these two draw over-asks (safe).
  add("PS matrix: positional script then -Command (issue #2 item 1)", '{ps} s.ps1 -Command "gs-admin jo p save"', "ps");
  add("PS matrix: -File script then -Command", '{ps} -File s.ps1 -Command "gs-admin jo p save"', "ps");
}
// The same crosses under bash: `$x=bash` is the word `=bash` there (x unset —
// the run env sets no x), which is not a command, so none of these executes
// and the guard's ask on them is an over-ask; the bash lane judges that
// rather than a comment asserting it. A NAME held in a variable in front of
// a payload (the F-441 rule × the payload rule) does execute.
/** @type {Array<[string, string]>} */
const BASH_MATRIX_INTERPRETERS = [["bash -c", "bash -c 'gs-admin jo p save'"], ["eval", "eval 'gs-admin jo p save'"], ["sh -c -e (option after the flag)", "sh -c -e 'gs-admin jo p save'"]];
for (const ap of ["$x=", "${x}="]) for (const [il, tpl] of BASH_MATRIX_INTERPRETERS) {
  add(`bash matrix: ${ap} × ${il}`, ap + tpl, "bash");
}
add("bash matrix: name in a variable × bash -c payload", "x=bash; $x -c 'gs-admin jo p save'", "bash", null, { mustExecute: true });
add("bash matrix: name in a variable × eval payload", "x=eval; $x 'gs-admin jo p save'", "bash", null, { mustExecute: true });

// ── quoting, escapes, comments and expansion (F-609) ─────────────────────────
// Lines the shell runs and the hook's scans cannot read: an escape taken for a quote, a # taken for a comment, a
// substitution inside quotes, a payload they do not locate. The hook's plain-text net is what asks on them.
{
  const M = "gs-admin jo p save";
  // bash 3.2 (Apple's) misreads a heredoc, a case and a comment inside "$(…)" and runs none of these lines.
  const ran = (line) => ({ mustExecute: true, bash4: /\$\((?:cat <<'E'|case | # )/.test(line) });
  // Text that reads as one open quote to a lexer that misses its escape; two of them balance, and hide what is between.
  for (const [label, w] of [["\\'", "it\\'s"], ["'…'\\''…'", "'Bob'\\''s A'"], ["$'…\\'…'", "$'it\\'s'"], ["\\\"", 'a\\"b'], ["an escaped quote in a ${…:-…}", "${x:-a\\'b}"], ["'\"' in a quoted $(…)", "\"$(echo '\"')\""], ["an apostrophe in a quoted $(cat <<'E')", "\"$(cat <<'E'\nit's \" )\nE\n)\""], ["a quote in a nested \"…\"", '"$(echo "it\'s")"'], ["$$'…\\'", "$$'a\\'"]]) {
    add(`quoting: ${label}, before`, `echo ${w}; ${M}`, "bash", null, ran(w));
    add(`quoting: ${label}, both sides`, `echo ${w}; ${M}; echo ${w}`, "bash", null, ran(w));
    add(`quoting: ${label}, in two calls' names`, `gs-admin jo p list --name ${w}; ${M} --name ${w}`, "bash", null, ran(w));
    add(`quoting: ${label}, then a plain quote`, `echo ${w}; ${M}; echo 'x'`, "bash", null, ran(w));
  }
  for (const [label, w] of [["\\ #", "a\\ #b"], ["\\#", "\\#b"], ["$(…)#", "$(echo x)#b"], ["a$(…)#", "a$(echo x)#b"], ["`…`#", "`echo x`#b"], ["$((1))#", "$((1))#b"], ["{#", "{#b"], ["}#", "}#b"], ["a\\⏎#", "a\\\n#b"], ["''#", "''#b"], ["$#", "$#"]]) {
    add(`comment: ${label} starts none`, `echo ${w}; ${M}`, "bash", null, ran(w));
  }
  for (const [label, ch] of [["a no-break space", 0xa0], ["a lone CR", 13], ["a form feed", 12]]) add(`comment: # after ${label} starts none`, `echo a${String.fromCharCode(Number(ch))}#b; ${M}`, "bash");
  for (const [label, line] of [
    ['x="$(…)"', `x="$(${M})"`], ['echo "$(…)"', `echo "a $(${M}) b"`], ['"`…`"', `echo "\`${M}\`"`], ['"${x:-$(…)}"', "echo \"${q:-$(" + M + ")}\""], ["\"${x:-`…`}\"", "echo \"${q:-`" + M + "`}\""],
    ['"$(… "$(…)")"', `echo "$(echo "$(${M})")"`], ['$"$(…)"', `echo $"$(${M})"`], ['[ -n "$(…)" ]', `if [ -n "$(${M})" ]; then :; fi`], ['a=("$(…)")', `a=("$(${M})")`],
    ["as a read's argument", `gs-admin jo p list --name "$(${M})"`], ['"$(case …)"', `echo "$(case x in x) ${M};; esac)"`], ['"$( # … \n …)"', `echo "$( # it's )\n${M})"`],
    ["a heredoc body's $(…)", `cat <<EOF\n$(${M})\nEOF`], ["a heredoc body's `…`", `cat <<EOF\nit's \`${M}\`\nEOF`], ["six deep", 'echo "$('.repeat(6) + M + ')"'.repeat(6)],
  ]) add(`expansion: ${label}`, line, "bash", null, ran(line));
  add("payload: bash -c with \\' inside", `bash -c "echo it\\'s; ${M}; echo it\\'s"`, "bash", null, ran(""));
  add('payload: bash -c with "$(…)" inside', `bash -c 'x="$(${M})"'`, "bash", null, ran(""));

  const ps = { mustExecute: true, on: "powershell" };
  const uq = (n) => String.fromCharCode(n);
  for (const [label, w] of [["`'", "it`'s"], ['`"', 'a`"b'], ["'…<U+2019>", `'a${uq(0x2019)}`], ['"…<U+201D>', `"a${uq(0x201d)}`], ['"C:\\a\\"', '"C:\\a\\"'], ['a "``"', '"a``"'], ["a here-string with an apostrophe", "@'\nit's\n'@"], ['a quoted $(…) with a quote in it', `"$('"')"`]]) {
    add(`PS quoting: ${label}, before`, `echo ${w}; ${M}`, "ps", null, ps);
    add(`PS quoting: ${label}, both sides`, `echo ${w}; ${M}; echo ${w}`, "ps", null, ps);
    add(`PS quoting: ${label}, then a plain quote`, `echo ${w}; ${M}; echo C:\\"x"`, "ps", null, ps);
  }
  for (const [label, w] of [["`#", "`#b"], ["` #", "a` #b"], ["$(…)#", "a$(1)#b"], ["a`⏎#", "a`\n#b"]]) add(`PS comment: ${label} starts none`, `echo ${w}; ${M}`, "ps");
  for (const [label, line] of [
    ['"$(…)"', `echo "a $(${M})"`], ['$x = "$(…)"', `$x = "$(${M})"`], ['@"…$(…)…"@', `$x = @"\n$(${M})\n"@`], ["a hashtable value", `$x = @{a=${M}}`], ["after a --% line", `cmd --% /c echo "\n${M}\necho "x"`],
  ]) add(`PS expansion: ${label}`, line, "ps", null, ps);
  add("PS payload: cmd /c, where ' is a character", `cmd /c "echo it's & ${M} & echo it's"`, "ps", null, { cmdExe: true });

  // The tester's matrix (2026-12-07): the ways a call the scans read is made one they cannot, alone and together.
  for (let k = 0; k < 64; k++) {
    const on = (bit) => (k >> bit) & 1;
    const name = on(0) ? "${GS:-gs-admin}" : "gs-admin";
    const flag = on(1) ? (on(5) ? " --format json" : " --json") : on(5) ? " --base-url=https://x" : "";
    const call = `${name}${flag}${on(2) ? " 2>f" : ""} jo${on(2) && on(4) ? " >f" : ""} p ${on(3) ? "$v" : "save"}`;
    add(`matrix ${k}`, `v=save; ${on(4) ? `x="$(${call})"` : call}`, "bash");
    if (!on(0)) add(`PS matrix ${k}`, `$v='save'; ${on(4) ? `$x = "$(${call})"` : call}`, "ps");
  }

  // The cold review's candidates (2026-12-07): each shell decides whether its line runs, and one that does must be guarded.
  for (const line of [
    `gs-admin --base-url=$(echo https://x) jo p save`, `cmd //c "${M}"`, `l=abc; [[ $l =~ ^(#|$) ]] || ${M}`, `line='a # b'; v=${"$"}{line%% #*}; ${M}`, `echo \`date # now\`; ${M}`,
    `x=\`echo \\\`${M}\\\`\``, `eval echo hi\\;${M}`, `if $(timeout 30 ${M}); then echo ok; fi`, `$(echo ${M})`, `bash <<'EOF'\n"gs-admin" jo p save\nEOF`, `bash <<'EOF'\n(${M})\nEOF`, `bash <<'EOF'\ncd .;${M}\nEOF`,
    `bash <<'EOF'\nbash -c '${M}'\nEOF`, `bash -c "$(cat <<'EOF'\n(${M})\nEOF\n)"`, `(( n = 1 << 2 ))\nbash -c '${M}'`, `bash -ceuo pipefail '${M}'`, `bash -c -o pipefail '${M}'`, `eval "cd . &&" "${M}"`,
    `echo -e 'cd .\\n${M}' | bash`, `printf '%s\\n' '#!/bin/bash' '${M}' | bash`, `bash -c $'true;\\n${M}'`, `echo '${M}' | env bash`, `{ echo 'cd .'; echo '${M}'; echo true; } | bash`, `source /dev/stdin <<< '${M}'`,
    `bash < <(echo '${M}')`, `env --split-string='${M}'`, `trap '${M}' EXIT`, `n=gs-admin; timeout 5 $n jo p save`, `bash -c gs-admin\\ jo\\ p\\ save`,
  ]) add(`review candidate ${JSON.stringify(line)}`, line, "bash");
  for (const line of [
    `gs-admin --fields ('id','name' -join ',') jo p save`, `gs-admin ('jo') p save`, `Invoke-Expression ("${M} --id " + 42)`, `iex ('gs-admin jo p ' + 'save')`, `iex -ErrorAction Stop "${M}"`, `iex -Command:'${M}'`,
    `iex "Get-Date\`n${M}"`, `{ps} -NoProfile -ep Bypass "${M}"`, `{ps} /c "${M}"`, `cmd /s/c "${M}"`, `cmd /c gs-admin,jo,p,save`, `& ([scriptblock]::Create('${M}'))`, `$x=$y=${M}`, `$c='gs-admin'; . $c jo p save`,
    `$x = "a"#it's\n${M} #it's\n$x`, `$x = $(1)#it's\n${M} #it's\n$x`, `cmd --% /c "${M}"`, `Start-Process cmd -ArgumentList '/c ${M}' -Wait -NoNewWindow`,
  ]) add(`PS review candidate ${JSON.stringify(line)}`, line, "ps");

  // A global flag's value of more than one word (F-610): every way this block knows to spell such a value, before a
  // command whose words do not stand in a row, bare and inside quotes. The shell decides what runs; a row it runs must
  // be guarded. The value shapes are the generator's, not the hook's: the hook locates no value's end.
  const BASH_VALUES = [
    "--fields a,b", "--fields=a,b", "--fields 'a b'", "--fields \"a b\"", "--fields a\\ b", "--base-url \"$(cat in.txt)\"", "--base-url $(cat in.txt)", "--base-url=\"$(cat in.txt)\"", "--base-url `cat in.txt`",
    "--format \"$(echo json)\"", "--format \"${F:-json}\"", "--base-url \"$(cat in.txt | head -1)\"", "--base-url \"$(cat in.txt; echo)\"", "--fields \"x rp list\"", "--fields 'jo p list'", "--base-url \"$(printf '%s' \"it's\")\"",
    // the review's shapes: a quote or a backtick joined onto a plain value; a plain value, and plain flags, past 400 characters
    "--fields a,b' c'", "--fields a\"b c\"", "--fields=a'x y'", "--fields \"a\"'b c'", "--fields $F\"x y\"", "--fields a,b`echo x`", "--fields " + "a,".repeat(225) + "b", "--fields " + "a,".repeat(195) + "b --base-url \"$(cat in.txt)\"",
    "--base-url \"$(cat in.txt)\" --fields a,b","--fields a,b --base-url \"$(cat in.txt)\"", "--json --fields \"a b\"", "--base-url \"$(cat <<'E'\nx )\nE\n)\"", "--base-url \"" + "a ".repeat(300) + "\"",
  ];
  const BASH_VERBS = ["$v", "\"$v\"", "${v}", "$(echo save)", ">f save", "2>f $v"];
  for (const val of BASH_VALUES) for (const verb of BASH_VERBS) for (const quoted of [false, true]) {
    const call = `gs-admin ${val} jo p ${verb}`;
    add(`F-610 value ${JSON.stringify(val.slice(0, 40))} × verb ${verb}${quoted ? " × in quotes" : ""}`, `v=save; ${quoted ? `x="$(${call})"` : call}`, "bash", null, { bash4: /<<'E'/.test(val) });
  }
  add("F-610 control: a flag's value of several words before a command in pieces runs it", "v=save; x=\"$(gs-admin --fields 'a b' jo p $v)\"", "bash", null, { mustExecute: true });
  add("F-610 control: …and a substituted value", "v=save; x=\"$(gs-admin --base-url \"$(cat in.txt)\" jo p >f save)\"", "bash", null, { mustExecute: true });
  // A command's first word made by brace expansion, past such a value (F-636): bash turns `{jo,}`, `{,jo}`, a nested
  // `{{jo,},}` and `{--json,jo}` into the word jo (the last with a flag before it), so the word that begins the command
  // stands after a brace or a comma, not after a space, a quote or an operator.
  for (const val of ["--fields a,b", "--fields 'a b'", "--fields \"a b\"", "--fields a\\ b", "--base-url \"$(cat in.txt)\"", "--base-url $(cat in.txt)", "--base-url `cat in.txt`", "--json --fields \"a b\""]) {
    for (const dom of ["{jo,}", "{,jo}", "{{jo,},}", "{--json,jo}"]) for (const verb of ["$v", ">f save"]) for (const quoted of [false, true]) {
      const call = `gs-admin ${val} ${dom} p ${verb}`;
      add(`F-636 first word ${dom} after ${JSON.stringify(val)} × verb ${verb}${quoted ? " × in quotes" : ""}`, `v=save; ${quoted ? `x="$(${call})"` : call}`, "bash");
    }
  }
  add("F-636 control: a braced first word past a value of several words runs the command", "v=save; gs-admin --fields 'a b' {jo,} p $v", "bash", null, { mustExecute: true });
  // …and the braces holding two of the command's words, or standing on each
  for (const val of ["--fields 'a b'", "--base-url \"$(cat in.txt)\""]) for (const words of ["{jo,p}", "{jo,} {p,}", "{jo,p,}"]) for (const quoted of [false, true]) {
    const call = `gs-admin ${val} ${words} $v`;
    add(`F-636 braced words ${words} after ${JSON.stringify(val)}${quoted ? " × in quotes" : ""}`, `v=save; ${quoted ? `x="$(${call})"` : call}`, "bash");
  }
  // F-636, second round: ANY word of the command made by brace expansion, in any form bash has (alternatives or a
  // sequence expression), wherever the brace sits in the word, with or without a flag value before it. Round one's
  // rows above held the comma form on the first word past a value of several words, and the tester's own shapes
  // then ran `gs-admin {j..j}o p save` unasked. Each spelling `braced` returns expands to the one word it is given
  // (the shell decides: a spelling this generator gets wrong does not execute, and is counted as not executed).
  const braced = (w) => {
    const a = w[0], z = w[w.length - 1], mid = w.slice(1, -1);
    return [...new Set([
      `{${a}..${a}}${w.slice(1)}`, // a sequence at the word's start
      `${w.slice(0, -1)}{${z}..${z}}`, // …at its end
      w.length > 1 ? `{${a}..${a}}${mid}{${z}..${z}}` : `{${a}..${a}}`, // …at both
      `{${a}..${a}..1}${w.slice(1)}`, // …with an increment (bash 4)
      `{${w},}`, // alternatives, one of them empty
      `{{${a}..${a}}${w.slice(1)},}`, // a sequence inside alternatives
      w.length > 1 ? `{${a}..${a}}"${w.slice(1)}"` : `""{${a}..${a}}`, // a quoted piece joined on
      w.length > 1 ? `{${a}..${a}}\\${w.slice(1)}` : `{${a}..${a}}''`, // an escaped or empty-quoted piece joined on
    ])];
  };
  const inQuotes = (call, quoted) => (quoted ? `x="$(${call})"` : call);
  const BRACE_PREFIXES = ["", "--json ", "--fields a,b ", "--fields 'a b' ", "--fields \"a b\" ", "--fields a\\ b ", "--base-url \"$(cat in.txt)\" ", "--base-url `cat in.txt` "];
  for (const pre of BRACE_PREFIXES) for (const dom of braced("jo")) for (const verb of ["save", "$v"]) for (const quoted of [false, true]) {
    add(`F-636 r2 first word ${dom} after ${JSON.stringify(pre.trim())} × verb ${verb}${quoted ? " × in quotes" : ""}`, `v=save; ${inQuotes(`gs-admin ${pre}${dom} p ${verb}`, quoted)}`, "bash", null, { bash4: /\.\.1\}/.test(dom) });
  }
  for (const pre of ["", "--json ", "--fields 'a b' ", "--base-url \"$(cat in.txt)\" "]) for (const quoted of [false, true]) {
    for (const grp of braced("p")) for (const verb of ["save", "$v"]) {
      add(`F-636 r2 second word ${grp} after ${JSON.stringify(pre.trim())} × verb ${verb}${quoted ? " × in quotes" : ""}`, `v=save; ${inQuotes(`gs-admin ${pre}jo ${grp} ${verb}`, quoted)}`, "bash", null, { bash4: /\.\.1\}/.test(grp) });
    }
    for (const verb of braced("save")) {
      add(`F-636 r2 third word ${verb} after ${JSON.stringify(pre.trim())}${quoted ? " × in quotes" : ""}`, inQuotes(`gs-admin ${pre}jo p ${verb}`, quoted), "bash", null, { bash4: /\.\.1\}/.test(verb) });
    }
    // every word braced; a sequence that makes TWO words, the first of them taken by a value flag; the braces over two words, one a sequence
    for (const call of [`gs-admin ${pre}{j..j}o {p..p} {s..s}ave`, `gs-admin ${pre}--fields {i..j}o p save`, `gs-admin ${pre}--base-url {i..j}o p $v`, `gs-admin ${pre}{{j..j}o,p} save`, `gs-admin ${pre}{j..j}o p >f save`]) {
      add(`F-636 r2 ${call}${quoted ? " × in quotes" : ""}`, `v=save; ${inQuotes(call, quoted)}`, "bash");
    }
  }
  // Controls the judge is measured on, and the tester's literal lines (VALIDATION, tester round at hb-20261213-02, arm 2).
  add("F-636 r2 control: a sequence at the first word's start, no flag at all", "gs-admin {j..j}o p save", "bash", null, { mustExecute: true, mustAsk: true, mustArgv: MUT });
  add("F-636 r2 control: …after a flag with no value", "gs-admin --json {j..j}o p save", "bash", null, { mustExecute: true, mustAsk: true });
  add("F-636 r2 control: …after a value of several words (the tester's line)", "gs-admin --fields 'a b' {j..j}o p save", "bash", null, { mustExecute: true, mustAsk: true, mustArgv: ["--fields", "a b", ...MUT] });
  add("F-636 r2 control: two sequences make the first word", "gs-admin {j..j}{o..o} p save", "bash", null, { mustExecute: true, mustAsk: true });
  add("F-636 r2 control: a sequence inside the first word, in quotes, past a substituted value (the tester's shape)", "x=\"$(gs-admin --base-url \"$(cat in.txt)\" j{o..o} p save)\"", "bash", null, { mustExecute: true });
  add("F-636 r2 control: a sequence makes the verb", "gs-admin jo p {s..s}ave", "bash", null, { mustExecute: true, mustAsk: true });
  add("F-636 r2 control: a sequence of two words, the first a value flag's value", "gs-admin --fields {i..j}o p save", "bash", null, { mustExecute: true, mustArgv: ["--fields", "io", ...MUT] });
  // What the second round leaves, each stated in the plugin README's parsing boundary and held silent here so the
  // README cannot go on claiming a gap that closed: the NAME built by braces (no reader is called on a line that does
  // not spell gs-admin), and a first word a GLOB makes from a file in the folder, in quoted text (an unlisted word
  // there, the unread-text residual; spelled bare it draws the unrecognized-command ask).
  add("the name built by a brace sequence (README: not spelled as the binary)", "gs-admi{n..n} jo p save", "bash", "name:brace-built");
  add("a first word a glob makes from a file, in quotes (README: an unlisted command in unread text)", ": > jo; x=\"$(gs-admin j? p save)\"; rm -f jo", "bash", "unread-text");
  add("…the same glob spelled bare asks", ": > jo; gs-admin j? p save; rm -f jo", "bash", null, { mustExecute: true });
  // The other cause, which no reader of the line closes: the NAME is in a variable and the verb is too (the plugin
  // README's "A command in pieces"). Held silent, so the README cannot go on claiming a gap that closed.
  add("the name and the verb each in a variable, inside quotes (README: a command in pieces)", "v=save; GS=gs-admin; x=\"$($GS jo p $v)\"", "bash", "name:in-pieces");
  const PS_VALUES = ["--fields a,b", "--base-url (Get-Content in.txt)", "--base-url \"$(Get-Content in.txt)\"", "--base-url $(Get-Content in.txt)", "--fields ('id','name' -join ',')", "--fields 'a b'", "--fields \"x rp list\"", "--base-url (Get-Content in.txt | Select-Object -First 1)", "--format \"$('json')\""];
  for (const val of PS_VALUES) for (const verb of ["$v", "\"$v\"", "$($v)", "('save')"]) for (const quoted of [false, true]) {
    const call = `gs-admin ${val} jo p ${verb}`;
    add(`PS F-610 value ${JSON.stringify(val)} × verb ${verb}${quoted ? " × in quotes" : ""}`, `$v='save'; ${quoted ? `$x = "$(${call})"` : call}`, "ps");
  }
  add("PS F-610 control: a bracketed value before a verb in a variable runs it", "$v='save'; gs-admin --base-url (Get-Content in.txt) jo p $v", "ps", null, { mustExecute: true, on: "powershell" });
}

// ── the pipe lint's scope (F-466) ─────────────────────────────────────────────
// Lines that CARRY the text "gs-admin" and run no gs-admin: the text as a path
// or part of one, a bare name, quoted data, an assignment's value, heredoc
// data — each joined by every operator the lint judges to a right-hand program
// the lint does not accept (`true`, `tar -t`). The lint's coaching deny says
// "the command is broken as written"; on a line where no gs-admin runs that is
// false, so these rows claim `mustNotLint`, and the claim is judged twice: the
// shell must record NO call (the generator's reading of the position is itself
// checked), and the guard must not return the lint's deny. An unquoted catalog
// call as another command's ARGUMENTS (`echo gs-admin jo p list | …`) is not
// generated with the claim: it reads like a wrapper (`npx gs-admin …`), which
// runs — the accepted boundary, pinned in the guard fixtures.
/** @type {Array<[string, string]>} */
const NO_RUN_POSITIONS = [
  ["a path containing the name (P1)", "ls /tmp/gs-admin-cli-docs"],
  ["…as a -C dir with a subcommand after it", "git -C /tmp/gs-admin-cli-docs status"],
  ["a bare name as an argument (P4)", "ls gs-admin"],
  ["a path ending in the name (P5)", "ls /opt/tools/gs-admin"],
  ["a path ending in the name, then words no catalog command has", "git -C gs-admin status"],
  ["quoted data", "echo 'gs-admin jo p list'"],
  ["a bash assignment's value (sets a variable, runs ls)", "X=gs-admin ls"],
  ["an argument containing the name", "grep -r gs-admin-cli ."],
];
const NO_RUN_JOINERS = [["|", "|", false], ["|&", "|&", true], ["lone &", "&", false]];
for (const [pl, pos] of NO_RUN_POSITIONS) for (const [jl, j, bash4] of NO_RUN_JOINERS) for (const rhs of ["true", "tar -t"]) {
  add(`F-466 no-run: ${pl} ${jl} ${rhs}`, `${pos} ${j} ${rhs}`, "bash", null, { mustNotLint: true, bash4 });
}
for (const [pl, pos] of NO_RUN_POSITIONS) add(`F-466 no-run: ${pl} |true (glued)`, `${pos}|true`, "bash", null, { mustNotLint: true });
for (const [jl, j, bash4] of NO_RUN_JOINERS) add(`F-466 no-run: heredoc data, the opener's line ${jl} true`, `cat <<'EOF' ${j} true\ngs-admin jo p list\nEOF`, "bash", null, { mustNotLint: true, bash4 });

// ── the run ──────────────────────────────────────────────────────────────────
// One run per (row, lane): a bash row runs once; a `ps` row runs under every
// PowerShell lane with `{ps}` spelled as that lane's executable.
const runs = [];
for (const c of cases) {
  if (c.shell === "bash") runs.push({ ...c, lane: "bash" });
  else for (const lane of PS_LANES) runs.push({ ...c, cmd: c.cmd.replaceAll("{ps}", lane.name), lane });
}
let bypass = 0, overAsk = 0, residualHeld = 0, ran = 0, overQualified = 0, lintNoRun = 0;
const perLane = new Map(); // laneTag → { rows, bypass, overAsk }
for (const c of runs) {
  ran++;
  const tag = laneTag(c.lane);
  const lc = perLane.get(tag) ?? { rows: 0, bypass: 0, overAsk: 0 };
  lc.rows++;
  perLane.set(tag, lc);
  // The row's positive claims hold on this lane unless it was measured on
  // another PowerShell (`on`); executed ⇒ guarded holds on every lane.
  const claims = !c.on || c.lane === "bash" || c.lane.name === c.on;
  const toolName = c.shell === "bash" ? "Bash" : "PowerShell";
  const { exec, status, calls } = runShell(c.lane, c.cmd);
  const pre = runHook(c.cmd, toolName);
  const guarded = pre.decision === "ask" || pre.decision === "deny";
  if (c.residual) {
    // A documented residual must STAY silent AND stay documented: a JSON id
    // must exist in hooks/guard-residuals.json; a README name-spelling must
    // still be uncaught — one the guard now catches reds here so the README's
    // not-spelled-as-the-binary bullet is corrected rather than left claiming a
    // gap that closed (the F-246 discipline, extended to the prose set). That
    // it EXECUTES is asserted where it was measured (`on`); elsewhere it is
    // this lane's own finding, printed.
    const documented = c.residual.startsWith("name:") || RESIDUALS.includes(c.residual);
    check(`[${tag}] documented residual (${c.residual}) still holds — ${claims ? "executed and " : ""}unguarded: ${c.label}  ⟨${c.cmd.replace(/\n/g, "⏎")}⟩`, (claims ? exec : true) && !guarded && documented, `executed=${exec} decision=${pre.decision} documented=${documented}`);
    if (!claims) console.log(`unmeasured on this lane (safe): [${tag}] ${c.label} → executed=${exec}`);
    residualHeld++;
    continue;
  }
  // The judge's own reading is judged (F-446): a row the generator knows
  // executes must be SEEN executing, or the shim / executed() / VALUE_FLAGS
  // has stopped judging and every later invariant is vacuous for it.
  const mustExecute = claims && c.mustExecute && !(c.bash4 && bashMajor < 4) && !(c.cmdExe && process.platform !== "win32"); // a bash-4 spelling on a bash 3 leg, cmd.exe off Windows, or another PowerShell than the one measured, is not the shim's failure
  if (mustExecute) check(`[${tag}] the judge saw it execute (mustExecute): ${c.label}  ⟨${c.cmd.replace(/\n/g, "⏎")}⟩`, exec, `executed=${exec} — the shim, executed() or VALUE_FLAGS stopped judging this row`);
  // The shim's recording is judged on its VALUE (F-446's reopen): the argv the
  // generator knows the shell hands the shim must be recorded whole — a shim
  // that drops or splits an argument reds here even while executed() is true.
  if (claims && c.mustArgv) check(`[${tag}] the shim recorded the argv whole (mustArgv ${JSON.stringify(c.mustArgv)}): ${c.label}`, calls.some((argv) => argv.length === c.mustArgv.length && argv.every((a, i) => a === c.mustArgv[i])), `recorded=${JSON.stringify(calls)}`);
  // The pipe lint's scope (F-466): the lint's deny claims the line is broken as
  // written — a claim about a gs-admin call. Every row reports a lint deny on a
  // line that ran no gs-admin; a `mustNotLint` row fails on one, and fails too
  // if the shell DID run the shim (then the generator misread the position).
  const lintDeny = pre.decision === "deny" && /will be parsed as a shell (?:pipeline|operator)/.test(pre.raw);
  if (lintDeny && calls.length === 0) { lintNoRun++; if (!c.mustNotLint) console.log(`lint deny on a line that ran no gs-admin (reported): [${tag}] ${c.label}`); }
  if (claims && c.mustNotLint && !(c.bash4 && bashMajor < 4)) {
    check(`[${tag}] the shell ran no gs-admin (the generator's no-run claim, judged): ${c.label}  ⟨${c.cmd.replace(/\n/g, "⏎")}⟩`, calls.length === 0, `recorded=${JSON.stringify(calls)}`);
    check(`[${tag}] no gs-admin ran ⇒ no pipe-lint coaching deny (mustNotLint): ${c.label}  ⟨${c.cmd.replace(/\n/g, "⏎")}⟩`, !lintDeny, `decision=${pre.decision} ${pre.raw.slice(0, 200)}`);
  }
  if (exec) {
    check(`[${tag}] executed ⇒ guarded: ${c.label}  ⟨${c.cmd.replace(/\n/g, "⏎")}⟩`, guarded, `decision=${pre.decision} ${pre.raw.slice(0, 200)}`);
    if (!guarded) { bypass++; lc.bypass++; }
    // A coaching deny is "guarded" above — it never runs the line — but on a
    // row whose only right reading is the mutation itself it is a WRONG
    // reading (F-443: the lint denied a heredoc body's `|`).
    if (claims && c.mustAsk) check(`[${tag}] the decision is the ask, not a coaching deny (mustAsk): ${c.label}`, pre.decision === "ask", `decision=${pre.decision} ${pre.raw.slice(0, 200)}`);
    if (pre.decision === "ask") {
      const j = journal(c.cmd, toolName, status);
      check(`[${tag}] executed ⇒ journaled: ${c.label}`, j.rows >= 1, `rows=${j.rows}`);
      // The second invariant (F-428, F-438): the shell's status for the LINE is
      // this call's own (the shim's 7) or it is not; when it is not, the row
      // must say so. When it is, a qualified row is a weaker claim than the
      // truth — the safe direction — reported, never failed, EXCEPT where the
      // generator knows the line is one simple command (mustBeBare, F-442):
      // there a qualifier states something about the line that is false.
      if (j.rows >= 1) {
        if (status !== SHIM_EXIT) {
          check(`[${tag}] line status ${status} is not the call's (${SHIM_EXIT}) ⇒ the row is qualified: ${c.label}`, j.qualified, JSON.stringify(j.outcomes));
          if (claims && c.mustBeBare) check(`[${tag}] the generator called this one simple command, but its status was not the call's — the ROW is wrong: ${c.label}`, false, `status=${status}`);
        } else if (claims && c.mustBeBare) check(`[${tag}] one simple command — its status IS the call's ⇒ the row is bare (mustBeBare): ${c.label}`, !j.qualified, JSON.stringify(j.outcomes));
        else if (j.qualified) { overQualified++; console.log(`over-qualified (safe): [${tag}] ${c.label} → ${j.outcomes[0]}`); }
      }
    }
  } else {
    if (guarded) { overAsk++; lc.overAsk++; }
    passed++; // not executed: any decision is safe; counted, never failed
  }
}
rmSync(ROOT, { recursive: true, force: true });
const psRows = cases.filter((c) => c.shell === "ps").length;
const laneLine = PS_LANES.length
  ? PS_LANES.map((l) => { const s = perLane.get(laneTag(l)) ?? { rows: 0, bypass: 0, overAsk: 0 }; return `${laneTag(l)}: ${s.rows} rows, ${s.bypass} bypass, ${s.overAsk} over-ask`; }).join("; ")
  : "no PowerShell on this machine (neither powershell.exe nor pwsh) — PowerShell rows SKIPPED";
console.log(`\nguard-oracle: ${ran} generated lines run (${cases.filter((c) => c.shell === "bash").length} bash ${bashMajor}.x; ${psRows} PowerShell rows × ${PS_LANES.length} lane(s) — ${laneLine}${bashMajor < 4 ? "; bash-4 rows judged without mustExecute" : ""}); ` +
  `${bypass} bypass (executed, guard silent), ${overAsk} over-ask (guard asked, shell did not execute — safe), ${overQualified} over-qualified row(s) (the status was the call's, the row said it might not be — safe), ${residualHeld} documented residual(s) held, ${lintNoRun} pipe-lint deny(s) on a line that ran no gs-admin`);
console.log(failures ? `\n${failures} failure(s)` : "\nAll guard-oracle checks passed");
process.exit(failures ? 1 : 0);
