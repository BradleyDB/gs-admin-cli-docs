# FEEDBACK — gs-superadmin

> Bus file for the /dev-loop workflow (user-level skill; formerly /plugin-loop).
> Tester appends findings at the BOTTOM of this file, below the comment history — a section
> runs from its heading to the next, and check-stale-facts reads every copy-out row inside
> it (next F-number); builder flips statuses
> and adds Fix: notes. Statuses: OPEN → FIXED → VERIFIED | WONTFIX |
> DEFERRED (past X.Y.Z). Severity: polish | normal | high on every entry.
> Never renumber, delete, or rewrite another role's text.

Profile: plugin
Load: claude --plugin-dir <repo>\plugins\gs-superadmin
Reload: /reload-plugins (restart for MCP/hooks)
Validate: claude plugin validate plugins/gs-superadmin
Version: plugins/gs-superadmin/.claude-plugin/plugin.json
Canary: plugins/gs-superadmin/skills/dev-canary/SKILL.md description
Dev-only: dev plugins/gs-superadmin/skills/dev-canary
Checks: battery review ci walk
Pointer: none — close-out 2026-12-14 (builder): fix/f-636-brace-sequence merged (PR #90) at 6abe92c9bb33; next free F-641; F-636 VERIFIED at hb-20261214-01 (R2-V: arm 2, 0 silent of 11,590 lines that ran a mutating argv); F-638 deferred past 0.63.5 by the owner; CI on the PR head b5f0da5: all checks pass; Noticed item 1 logged as F-640 polish; plugin 0.63.5 staged on dev
Hooks: dev/hooks/pre-push is the tracked source of this clone's .git/hooks/pre-push (install: cp dev/hooks/pre-push .git/hooks/pre-push — LF, executable); it blocks main, runs the two doc gates (check-doc-drift, check-stale-facts) on dev's pushed tip, and runs check-instance-data on EVERY ref (F-423) — each gate over the TREES BEING PUSHED, checked out one by one into a temporary worktree, never over the checkout the hook runs in; WHICH commits are gated is read from the receiving remote itself (git ls-remote --heads --tags), never from tracking refs, and the hook refuses when it cannot establish the set, naming the recovery (F-584). Beside each tree the push's other text is gated too (F-588): every gated commit's message (every check) and its author and committer identities (the private patterns alone), a pushed annotated tag's message and tagger line, and every pushed ref's NAME — gated first, before the hook prints it, refused unprinted. The checker is staged once per push in a temporary folder of its own OUTSIDE every worktree and pointed at each tree with --root, so the pushed tree cannot pre-plant it (F-589). A worktree shares the hooks and the checker reads the main checkout's private-pattern config from there; the hook inherits PRIVATE_INSTANCE_PATTERNS from the shell (from Git Bash, set MSYS2_ENV_CONV_EXCL=PRIVATE_INSTANCE_PATTERNS beside it — AGENTS.md § Data hygiene). After editing dev/hooks/pre-push, re-copy it into .git/hooks (cmp the two).
Release checklist: dev/RELEASE-CHECKLIST.md (repo-specific gates + the fill-in close-out note; the /dev-loop skill Step 4 remains the procedure of record)
Walk hint (DS-44, 2026-09-07; procedure fixed by F-415, 2026-09-08): no CI suite executes
skill prose — a SKILL.md-only change passes every check green. So every SKILL.md a round
changes is walked ONCE, for real, in the tester session, and the walk is recorded under
the finding's verdict. WHO invokes it derives from the skill's frontmatter, never from
the kickoff's wording: a skill WITHOUT `disable-model-invocation` (the plugin README's
catalog table: "slash + natural language") is invoked by the tester session itself; a
skill WITH it ("slash only" — six of the eight shipped) is refused by the Skill tool by
design, so the USER types its slash command once in the tester session and the tester
records the first artifact or first ask it produced. A walk stops at a mutating skill's
first ask (decline it). The round's kickoff prompt lists both sets from the frontmatter
census, so "walked" and "cannot be walked" are never conflated: a walk the session cannot
run (no tenant token, no user present to type) is banked in dev/VALIDATION.md and named
on the round's Blind spots line, keyed by the token. Each tester round also records ONE
guard-wiring line: a catalog-mutating gs-admin command issued in the scratch workspace and
the ask it drew (decline it) — the hook's wiring in the real loader is otherwise assumed,
never measured; a session that auto-approves asks records the hook's decision object and
says the rendered prompt is unmeasured.
Entry hint: read this header for the Under test line, then grep '^## F-' for the live
findings and read at those offsets. Released sections are moved to
dev/FEEDBACK-archive.md after each release (last move: 2026-12-07, after release 0.62.0 — F-596, F-604..F-607 and F-609, 6 sections, with 3 header Walk lines, leaving two DEFERRED (past 0.62.0) live: F-608, F-610; the 0.61.0 move (2026-11-29) took F-592..F-603, 11 sections (all of them but F-596), with 5 header Walk lines, leaving four DEFERRED (past 0.61.0) live: F-596, F-604, F-605, F-606; the 0.58.0 move (2026-10-26) took F-563..F-591, 16 sections (all of them but F-592), with 2 header Walk lines, leaving one DEFERRED (past 0.58.0) live: F-592; the 0.57.0 move (2026-10-21) took F-567..F-581, 13 sections (all of them but F-575 and F-576), with 2 header Walk lines, leaving seven DEFERRED (past 0.57.0) live; the 0.56.3 move (2026-10-17) took F-556..F-562, 6 sections (F-556, F-557, F-558, F-560, F-561, F-562), with 2 header Walk lines, leaving F-568 FIXED and five DEFERRED (past 0.56.3) live; the 0.56.2 move (2026-10-16) took F-530..F-555, 14 sections, with 4 header Walk lines, leaving no live section and no DEFERRED one; the 0.54.0 move took F-469..F-547, 72 sections, with 25 header Walk lines; the 0.43.4 move (a hotfix cut from main) took F-487; the 0.43.3 move took F-461 and F-466, leaving no live section; the 0.43.0 move took F-462, F-463, F-464, F-465, F-467 and F-468; the 0.42.0 move took F-448..F-460 with their round blocks and the four header Walk lines; the 0.37.0 move took
F-414..F-447 with their round blocks; the 0.36.3 move took F-410..F-413; the 0.36.2 move took F-390, F-391,
F-396..F-409; the 0.36.1 move took F-387..F-389 and F-392..F-395;
the 0.35.4 move took F-360..F-386, the 0.35.0 move F-357..F-359, the 0.34.3 move F-224..F-356
and the older comment history; the sections a verdict cites may therefore live in the archive). The NEXT FREE NUMBER is what
`dev-utils log` mints: the max across BOTH files' '^## F-' section headers on every ref
and in every worktree, after a fetch (header-comment claims are not read, 2026-10-17) — a
bus with zero live sections does not restart at F-001.
Seed note (2026-09-09): this bus was seeded EMPTY from the private predecessor repo; its
archive, which ended at F-447, is not carried, so dev/FEEDBACK-archive.md began fresh at the 0.42.0 move (F-448..F-460)
and the NEXT FREE NUMBER is F-448 — numbering continues rather than restarting, so new
findings never collide with the F-numbers cited in shipped code (CONTRIBUTING, "Reading the
citations in code comments").
Issues hint (2026-09-10): this bus is NOT the whole picture of open work. A finding a
stranger could act on without a design conversation first is filed as a GitHub Issue
instead of a bus section; issues consume no F-number, so the NEXT FREE NUMBER rule above
is unaffected by them. Read `gh issue list` alongside this file. Open from the 2026-09-10
multi-tenant round: #11 recover list-invisible email templates from program payloads (help
wanted); #12 deep-ingest performance — concurrent describes and batched marks, to bring a
full run inside one token lifetime (help wanted). Closed since (hint updated 2026-09-28):
#10 and #13 by #19 (d23f890, plugin 0.39.0); #28, the 2026-09-26 round's deps-report
corroborate-live caveat (re-homed from F-465, which closed on the bus as WONTFIX with a
Re-homed: line — the bus has no status for a move), by #31 (7a75662, plugin 0.43.1), its
live walk banked in dev/VALIDATION.md.
Round-assessment hint (F-161, extended by F-223; reconciled for long-lived branches
2026-10-17): ANY status transition — a fix, a verdict, a WONTFIX, a flip back to OPEN —
may ride an UNMERGED PR. Assess a round with `gh pr list` as well as the dev log. On a
short branch the role landing a transition says so on dev's header `Pointer:` line above
(`Pointer: <date> · <branch> · PR #N · <token> · next free F-NNN`; `none` when nothing
rides a branch), REWRITTEN IN PLACE like the Under test line and never inserted — the
pointer COMMENT it replaces (F-572, 2026-10-18) was inserted at the top of this comment
history, the same anchor the branch's round block lands on, so every push of either side
made the PR CONFLICTING and no CI ran until dev was merged back; a header line among the
typed keys merges cleanly both ways (measured in a scratch repo; directly under Under
test it conflicts too — adjacent edits are one hunk to git). Right after re-stamping it
the builder merges dev into the branch. The line is re-stamped whenever the branch's
statuses change, not only in the entry's note on that branch. A long-lived branch owes ONE pointer on the same line (branch, draft PR,
worktree — spelled relative to PROJECTS_ROOT or by folder name, never its real path, which
check-instance-data refuses at push) when it opens, re-stamped at landing; the draft PR and the branch's own bus
carry the rounds between. A finding NUMBER is claimed by its committed '^## F-' section,
never by a comment: `dev-utils log` numbers above every ref's bus and archive and every
worktree, and reads no header comment — a session picking a next number fetches first
and runs `dev-utils log`. Rule of record: AGENTS.md § Review-gate rules.
CI-dispatch hint (CI-cost round 2026-08-27; the repo has been PUBLIC since 2026-09-09, so
Actions minutes are free — the discipline stands because the 3-OS matrix is slow and its
signal is per handoff, not per edit): the local verbatim battery is the mid-wave evidence, NOT CI.
Dispatch workflows only at HANDOFF POINTS — once on the tip a tester round will load
(because a [skip ci] bus commit at the head suppresses the PR suite) and once on dev
after a merge — never per fix batch. A bare `gh workflow run` is ubuntu-only by
design; the full 3-OS matrix runs on release PRs and the weekly cron, or on an
explicit `-f full_matrix=true` dispatch reserved for release-grade rechecks
(CI-1-style banked arcs). Cross-OS drift between full runs is bounded by the cron.
Dispatch-evidence rule (F-340): a handoff note QUOTES each dispatch's conclusion
- run id + verdict pasted verbatim AFTER the run finishes - never asserts it.
A dispatch whose conclusion is not quoted in the note counts as evidence nobody
read; "green" written before the run concluded is the F-340 failure verbatim.

Quoting hint (F-328 round 3): quote rendered output as 4-space-indented
lines. Fenced code blocks are NOT this file's quoting convention — a
line-leading run of 3-plus backticks or tildes is refused by
check-stale-facts at that line (a wrapped prose line is indistinguishable
from a fence, so the checker keeps no fence state at all).
Version literals (F-389): the checker holds EVERY v-prefixed three-part version in prose to
the pinned CLI version — it cannot tell a Node, Claude Code or git version from a CLI
claim. Record another tool's version bare (24.16.0) or on an indented line; both are the
encoded convention, not workarounds.

Token hint (F-390 round 3, tester): a handoff token hb-<yyyymmdd>-<nn> is minted from the MAX
<nn> for today present across BOTH bus files and every live branch's bus after a fresh pull —
not from a per-session count. Two concurrent branches minting from one day-counter collide
(hb-20260905-05 was minted on dev's release-gate round AND on reader-shapes-emitter in the same
hour), and this header keys Blind-spots lines BY TOKEN, so a shared token is not a key. Same
shape as the NEXT FREE NUMBER rule above.

Proportionality hint (IDEAS "Dev-loop proportionality valve", banked 2026-09-01 after
the F-332..F-337 arc ran five full ceremonies for a lint helper; landed in the /dev-loop
skill 2026-09-03): every entry declares Severity: polish | normal | high, right after
Reported. One question decides it - is shipped behaviour wrong for a user? no (battery,
tooling, tests, docs, lint) = polish; yes = normal; yes and it must not reach anyone
before the fix = high; unsure = normal. Either role may re-declare by APPENDING a dated
Severity line (latest wins; never rewrite). Entries logged before this hint read as
normal (legacy, undeclared). Teeth: polish findings ACCUMULATE - no handoff token, no
dispatch of their own; the builder names every OPEN polish finding at kickoff and they
ride the next substantive round's ONE handoff and ONE verdict round; a polish-only batch
on the build lane with the local battery green skips the per-round dispatch (unless it
touches CI). high = its own round now, blocks a feature-branch merge as well as a release.
Release-scoped status DEFERRED (past X.Y.Z) = real, agreed, not for that release; header
form is the status plus the version in parentheses, and the body MUST carry
Defer: <date> (<who decided>) - past <version>. Why not now: <reason>. Reopen: <trigger>.
WONTFIX now means decided against, not coming back (F-192 / F-240 / F-246 / F-248 were
the improvised deferrals that motivated this; F-248 stays archived as WONTFIX). At
release: step 0 re-opens every finding deferred past an OLDER version, then auto-defers
each OPEN polish finding ONCE (Defer line stamped "auto, release ceremony"); a polish
finding already auto-deferred once blocks like a normal one. Gate: every live section
is VERIFIED, WONTFIX, or DEFERRED past the version being cut. DEFERRED sections are
never moved to the archive. Procedure of record: /dev-loop skill Steps 2-4;
repo order: dev/RELEASE-CHECKLIST.md section 1.

Verification-doctrine hint (GP-B5 W10 / B14, 2026-09-03; rule of record AGENTS.md
§ Review-gate rules, "Verification must be able to surprise" + "Defect classes are
registered where a check reads them"; check-stale-facts refuses the structure):
(1) every handoff writes `Blind spots (hb-20261015-01): …` directly under Under test — what this
round's verification could NOT see (frames not used, measurements skipped with the
argument), or `none — <reason>`; keyed by the token, so a re-stamped token needs its own
line. A tester verdict comment states its own blind spots the same way — and never infers the session's approval
mode or a prompt's absence from its own transcript (prompts are invisible in tool results, F-437): it ASKS the
operator what rendered, or records the attribution as unmeasured and says why. (2) Every
mutation copy-out row (indented, KILLED/SURVIVED) carries pred:KILL or pred:SURVIVE
written BEFORE the run (MISMATCH where they differ), and the table's header line names its
enumeration source (`sweep (source: …)`); a table whose mutants come from the fix's own
arms is labelled a vacuity check, never closure. build/sweep-fence-grammar.mjs prints
the tokens. A verbatim quote of an older table is introduced by a line saying "quoted
verbatim" and is exempt. (3) A finding of a registered class carries `Class: <key>`
after Severity — the key alone on the line (keys in build/defect-classes.mjs,
append-only); its FIXED note carries `Sibling sweep: …` — the check-19 pass line for a
mechanical class, the recipe's copy-out and cost for a manual one, or
`batched — <reason>` on polish. (4) From F-436 on, that FIXED note also carries
`Judge: …` — what decides the fix's correctness independently of the fixer's list (an
oracle, a differential against the real shell, the tester's live arm) — and (5) a section
reopened twice is not FIXED again without `Redesign: …` naming the model replaced. A
reopening verdict's `Verdict:` line says REOPENED (or "back to OPEN") — that vocabulary is
what the gate counts (F-444). The gate refuses both. Sections from F-360 on; the Class: key
rule also reads the archive.

Under test: fix/f-636-brace-sequence · hb-20261214-01 · 2026-12-14
Blind spots (hb-20261214-01): the braced spellings are the builder's own list again, run through bash 5 on Windows only (no macOS or Linux shell before CI, no zsh, whose brace expansion differs; PowerShell has no brace expansion, so no PowerShell row was added and the rule's asks on PowerShell lines are a cost nobody measured on real sessions); how often a read-only line in real use carries a brace among its words was not measured, only reasoned; the rendered ask for a braced line was not seen by a person; the two stated boundaries (the binary's name built by braces, a glob in quoted text) are held silent, not closed; no code review ran on this fix batch (it follows the release's review and is judged by its tester round); no mutation sweep, the proof each new check can fail is its red run on the unfixed hook
Checks (hb-20261214-01): battery pass (58/58 on 8d6e788) · review n/a (a fix batch after the release review) · ci pass (all four on 8d6e788) · walk n/a (no SKILL.md changed in this round)
Blind spots (hb-20261016-02): 2026-10-16 (tester) — F-546's killed writer was never caught live inside a mark (two kills, a 2 ms poll, both after the release): the dead-pid lock was laid by hand in a killed mark's shape, so the kill-to-lock path itself is the suite's; the writers' SIGINT/SIGTERM release does not exist on Windows and was not exercised; the held-handle and kill arms ran on this Windows host alone; the four-process contention driver was not re-run. F-541 and F-542 are judged by the stand-in suite alone, F-542's base-directory variant by construction; no live refresh restarted, so the skill's restarted relay is read, not walked. F-552's display-change half is suite-only. F-553/F-554/F-555 by reading; of F-555's Judge only the dashboard and page suites were run. R4 and the walk ran through the session's own shell tools, not a human paste into a terminal; cmd was not run. setup's changed sentence is unwalkable at CLI 1.0.12. The guard ask's rendering is Bradley's report; prompts are invisible to the session.
Blind spots (hb-20261015-10): 2026-10-16 (tester) — F-546's lock never met a second writer live: the production KB is current (both R2 plans: 0 programs behind, 0 undocumented, 0 templates), so neither refresh re-documented and the manifest stayed byte-equal — the lock is measured by test/manifest-ops.mjs alone; the natural live arm is any later refresh whose plan finds programs behind. F-541, F-542 and F-545 are judged by the suite alone (no tenant can produce their states, VALIDATION § R13 R3). F-536's three shells: Git Bash and Windows PowerShell 5.1 ran the line through the session's own shell tools, cmd from a .bat file run by `cmd /d /c` — none was a human paste into a terminal window. The guard ask's rendering is Bradley's report; prompts are invisible to the session.
Walk (hb-20261213-02): 2026-12-13 (tester) — cleanup round on dev after PR 89 (session C): F-636 arm 1 PASS 11 of 11, arm 2 FAIL (92 of 2,844 tester lines silent, brace sequence expressions; F-636 reopened), arm 3 PASS (owner declined the rendered ask); F-630 arm 4 PASS; F-612 verified on the B-V walk. Production, one login: refresh PASS as a refresh (18 sweeps, 3b documented its gap on the process route) but it does not mark deleted rules; setup walk PASS (owner typed setup --budget 100: each limit sized by the batch paragraph, cliRoute read in every summary, ran process, no fallback); arm 6 closed by the owner's ruling. VALIDATION pruned of the F-611 and Phase B arms. Record: VALIDATION, tester round at hb-20261213-02
Walk (hb-20261213-01): 2026-12-13 (tester) — walked email-report (search for one phrase, sandbox: sweep, index, search, one command at a time, gap-fill declined) and email-engagement refresh of the saved dashboard (production, owner at the screen: background, progress relayed as printed, every line ending with 4 calls at a time, first line about 3 min left against a pull of about 3.3 min, cliRoute ran process with no fallback at overlap 4, reconciled, 12 closed months unchanged by the summary and by a snapshot comparison, the page judged right by the owner); judge PASS on its re-run, settings and F-615 arms PASS; record in VALIDATION, Tester round at hb-20261213-01
Walk (hb-20261212-01): 2026-12-12 (tester) — refresh on the sandbox (owner typed it): every stamp lacked nameField, each derived once from a row and passed; 34 upserts recorded it, 17 of 19 stamps carry it after, the two empty lists record nothing (rules-engine 2-day filter, journey-surveys). email-report to 4c item 3 (tester invoked, --budget 150, 4a re-run at a 1-day TTL because none was past 14 days): --limit 100 then 50, cliRoute process both, no timeout. email-engagement and setup changed sentences ride session C (arm 6 and the setup walk): banked, not walked. Detail: VALIDATION F-610 and the polish batch, tester round @ hb-20261212-01
Walk (hb-20261210-01): 2026-12-11 (tester) — B-V acceptance round over two sittings (2026-12-10, 2026-12-11), CLI 1.0.14: arms 1, 2, 4, 5 and 7 PASS (sandbox and CI); arm 3 on production PASS - route-judge sample PASS, marks and fingerprints n/n in all 12 domains, process 3.5 times faster; full ingest Fell back 0 in every row, its entries left failed fail alike by plain spawn (deleted assets; two limits said in VALIDATION); arm 6 CARRIED to the cleanup round and the setup walk BANKED there, by the owner rulings; refresh, deps-report and email-report walks PASS; rollback and fallback probes PASS; R4 bar met. Record: VALIDATION, tester round @ hb-20261210-01, both sittings
Walk (hb-20261207-03): 2026-12-07 (builder) — post-release re-stamp after 0.62.0, closed by the builder: no skill or script changed since the release cut; no tester round is owed for this token.
Noticed (hb-20261214-01): 2026-12-14 (tester) — (1) the guard's ask for a brace in a gs-admin call's FIRST word (gs-admin {j..j}o p save; gs-admin {jo,} p save) carries the operand-position caveat, which says the gs-admin text is "not at the start of a command segment, so it may be inert": false there, and new in R2's round (before it those lines were silent or carried the quote-blind caveat); the guard still asks → owner ruling 2026-12-14: polish, the next change to the guard logs it as F-NNN polish; it does not block the cut; (2) dev's header Pointer line still names PR #90 after its merge → the release session re-stamps it (Pointer: none), as R2's ledger entry says; (3) R2's worktree and its local branch remain after the merge → Bradley's yes, then any session removes them. Full shape: VALIDATION, tester round at hb-20261214-01, and session R2-V's ledger entry
Noticed (hb-20261213-02): 2026-12-13 (tester) — (1) a knowledge base keeps assets the tenant has deleted, with no path that removes them: refresh's rules list is recency-filtered so it never proves a deletion, setup's Phase 4 lists whole but never prunes, and refresh's remove path needs a complete list; production's rules list taken whole reconciles short of the knowledge base by about one rule in six, which the deps reports would still name → the F-636 re-fix round's builder logs it at kickoff (F-NNN, tier its call) or the owner rules WONTFIX; (2) refresh 3b's carry-over is reachable on these knowledge bases only at the 200 spawn budget with Power Lists marked stale by an owner's ruling (none references a thousand) → session S, bank that arm or say the suites hold it; (3) the header's Pointer line says next free F-637 after F-637 was logged → the next builder re-stamps it; (4) arm 6's program half (cliRoute.programs on a production refresh) was seen by the builder only, the arm closed by the owner's ruling → session L, whose production refresh (R23) can read it; (5) check-stale-facts reads a bare v-prefixed plugin version in bus prose as a CLI version and failed dev's docs-drift once (this round, fixed by rewording) → the next builder round, polish or WONTFIX. Full shape: VALIDATION, tester round at hb-20261213-02, and session C's ledger entry
Noticed (hb-20261213-01): 2026-12-13 (tester) — (1) build/pull-route-judge.mjs judges a run's own retry count (honesty.calls.retried) as a fact, so one retry on either route reads FAIL with no route difference (arm 1's first run: the spawn reference retried one call) → session L, F-NNN polish; (2) the progress lines count "of about 64" calls where 80 are made (judge, sandbox), so the last lines understate "left" (about 4 s with about 25 s to go), within arm 1's minute → session L, polish or WONTFIX; (3) a refused GS_SUPERADMIN_CLI_OVERLAP or route value leaves a run directory holding only run.json (prepareRun runs before the settings are read) → session L, polish or WONTFIX; (4) at 4 in flight on production five report runs drew the server's "The query has timed out" at about 36 s (all four of the plan's count-first reads, sent together, and one pull uniques-month), each tried once more and answered, nothing wrong written; the default of 4 (R20) rests on two production pulls that drew none → owner ruling (keep 4, or the count-first reads one at a time), session L measures again; (5) with no pace file the first line's "left" reads about 1.3 times long at 4 in flight and about 2.4 times at 1 → session L, polish or WONTFIX. Full shape: the P-V verdict report (PR 88 comment)
Noticed (hb-20261212-02): 2026-12-13 (tester) — (1) the banked refresh walk's bar (skippedUnchanged 0 on the rules batch) cannot arise on a knowledge base refreshed the same day: no rule was stale, and the arm named no Start-when state; reached by the owner's ruling (8 rule entries marked stale through manifest.mjs) → the next builder that banks a re-document walk names that precondition in the arm (session S, which re-documents rules with the schedule capture) · (2) one more instance of F-622: the rules-engine recency list was empty again (no rule edited in a 1-day window) and recorded no nameField → F-622, owner ruling · (3) refresh step 3b's describe-batch line carries no --if-changed, and the --document passage says "every describe-batch.mjs invocation" without saying whether 3b is one, so a Power List rule re-queued by a stale mark is rewritten without the gate (here 3 of the 8 marked) → session S, F-NNN polish wording or WONTFIX (a stale mark on a Power List means re-capture). Full shape: the E-V verdict report (PR 87 comment)
Noticed (hb-20261212-01): (1) the rules-engine stamp gets no nameField from a refresh whose 2-day recency window holds no edited rule (an empty list records nothing, as F-613 states), so each such refresh derives ruleName again → owner ruling (WONTFIX proposed: stated limit, one derivation) · (2) the Checks line reads ci owed while every check on PR 86 passes → session G at F-620's verdict · (3) email-report's banked 4c walk is unreachable on a KB refreshed within the TTL (4a total 0; walked at a 1-day TTL) → the next builder that banks a 4c walk names that precondition · (4) the guard's variable-subcommand coaching fires on a heredoc body that is only data for cat and quotes a garbled excerpt (gs-admin u) jo p $v"}]); dev's hook quotes the same, so not this round, and it errs toward asking → next builder round as polish, or WONTFIX. Full shape: the G-V verdict report (PR 86 comment)
Noticed (hb-20261210-01): 2026-12-11 (tester) — (1) the guard's reason text did not render in the mobile app's approval card (only the tool description and the raw command) → next builder round, F-NNN polish doc line, or owner WONTFIX; (2) the setup-walk recipe in VALIDATION cannot reach a batch on a knowledge base with no metadata stubs (`next --upgrade` never selects pending) → cleanup round, reword before running the banked walk; (3) email-report 4c item 3 ran one 251 s invocation, past the two-minute shell timeout → next builder round, F-NNN polish (chunk it); (4) route-judge's --full table has no ran column → next builder round, F-NNN polish; (5) refresh 3b's carry-over and its 200 budget were not exercised (queue under budget, no fallback) → cleanup round, bank an arm or say why none can be; (6) a knowledge base not refreshed since October lists rules the tenant no longer describes (HTTP 500 on both routes, as a nonexistent id answers), and each describe-batch run over them trips the 5-in-a-row abort that setup reads as a dead describe command → cleanup round's production refresh for the data; owner ruling (polish or WONTFIX) for the abort's reading; (7) the arm 2/3 settle rule is not runnable on production as banked (whole-domain spawn about an hour; a describe-batch spawn re-run stops at five) → cleanup round, reword if the arm stays. Full shapes: VALIDATION, tester round @ hb-20261210-01, second sitting
Noticed (hb-20261209-01): 2026-12-09 (tester) — (1) refresh step 3b on a KB with a Power List backlog: this sandbox has 828 queued lists, so every refresh owes 828 re r describes (the skill says "a few hundred calls at most") before step 4; the walk skipped it → next builder round, F-NNN polish; (2) refresh step 3's upserts take --name-field but domains_indexed records none and the step names no source, so each session re-derives 19 → next builder round, F-NNN polish; (3) data-management objectStatsDto.lastUpdatedTime differs between describes, held by the old VOLATILE_KEY → WONTFIX as a finding, recorded for the next CLI adoption's judge run. Full shapes: VALIDATION, F-611 tester round @ hb-20261209-01
Noticed (hb-20261207-01): 2026-12-07 (tester) — a command run through Claude Code's Monitor tool does reach the guard (the owner read the ask), so the last blind spot above is closed for Monitor; whether an approved one is journaled is unmeasured → next builder round, with F-609's fix. Full shape: VALIDATION, tester round @ hb-20261207-01
Noticed (hb-20261206-01): 2026-12-06 (tester) — (1) the dashboard interview's customer-lists ask prices the plan's reporting window, not the one answered: 13 months changed to 12 after the plan left both figures as they were (the plan's loose key, ruled 2026-10-12) → owner ruling: polish finding or WONTFIX, at the next round touching the interview's asks; (2) manifest.mjs mark with --key given more than once marks the first and exits 0, the rest dropped unsaid → next builder round, F-NNN polish. Full shape in the PR's verdict comment
Noticed (hb-20261129-01): (1) the F-595 session-start sentence reaches the model's context only, the owner saw nothing on screen - owner ruling; (2) email-report 4c item 5's fetch line has no keys file, so a template budget below the queue of already-stale entries never reaches the template 4a counted - owner ruling (polish, or a sample of F-592's class); (3) arm 4's email-report half was mis-priced for this sandbox KB (1075 TTL-stale programs), the 4b/4c budget path with a held template stays unwalked - builder, at the next banking for email-report step 4; (4) the dashboard interview's customer-lists ask reads about 2 minutes instead of about 2 minutes on a one-program selection - next builder round, polish; F-596 sampled again by the guard-wiring line, carried. Full shapes: the verdict comment on PR #79 and VALIDATION, tester round @ hb-20261129-01
Noticed (hb-20261128-02): 2026-11-28 (tester) — six items, each with its full shape in VALIDATION (tester round @ hb-20261128-02, Noticed): (1) the guard journal's kb-snapshot names the namespace folder (gs-admin-guard.mjs line 2241), so a dd d write points at <slug>/data-designer/: next builder round, F-NNN polish; (2) a budget-cut --statuses documented run leaves a documented entry whose doc says INCOMPLETE — resumes on the next describe-batch run, and no ordinary run resumes it (doc-lib.mjs line 1033), and the banked arm 3 step drives that path: next builder round, F-NNN polish plus a reword of the bank; (3) the workspace catalog at 1.0.10 makes the guard refuse or ask on dd d reads: evidence for F-595; (4) a sandbox read's ask named the production manifest: evidence for F-596; (5) a union task's --field refuses 16 labels from its own list: owner ruling (gs-fortress watch or leave); (6) the spawn summary counts a design describe as template and a design doc prints name twice: next builder round, F-NNN polish
Noticed (hb-20261127-03): 2026-11-27 (tester) — (1) the guard-wiring arm's scratch workspace takes effect only when the SESSION's cwd is moved into it: the hook reads the event's cwd, and a cd inside the command does not change it, so from the session workspace the arm would have measured that workspace's catalog → a sample of hb-20261127-02's Noticed item (1), the owner's ruling pending; meanwhile the builder words the next kickoff's guard line as "move the session's cwd into a scratch folder"; (2) the session workspace's own catalog is 1.0.10 while the global CLI is 1.0.14, so from there a dd d command reaches the guard as unknown to its primary catalog (it still asks, fail-closed) → a sample of F-595, no new number; (3) the kickoff named F-598 OPEN polish, the bus has it WONTFIX on the owner's ruling at 1941deb, after the handoff → nothing to do, the verdict left it alone. Full shape (what, where, owner, trigger, check): the tester's verdict comment on PR #77 @ hb-20261127-03.
Noticed (hb-20261127-02): 2026-11-27 (tester) — (1) the guard's ask named the session workspace's two manifests (production and sandbox) while the command ran in a scratch folder holding one sandbox manifest: it reads the session's project dir, not the command's cd target (warns more, never less) → owner ruling: polish finding or WONTFIX, at the next round touching the guard's tenant line; (2) CP-5 (c)'s Steps name the PATH name as what blocks the paginated capture; the blocker is the workspace catalog (capture.mjs refuses dd d list on a 1.0.12 catalog, fail-closed) and capture.mjs takes --bin → builder, reword (c)'s Steps if re-run (E2 or E3); (3) dd d list's pageInfo.totalPages reads floor (2 for 127 rows at 50 a page), harmless to the helper, which stops on totalRecords → E3, for its reader; (4) the design describe's _tasks rows carry _fieldCount and _filterCount as the string "?" where a template's carry numbers → E3, before its reader trusts either count; (5) 1.0.14 adds an _index key to the template describe's _tasks rows (1.0.12's has none) → E2, at the adoption re-read; (6) 1.0.14 per-task describes ran 1.37 to 3.36 s, three of six above the 3 s the spawn budget assumes → E2, re-price the budget figures; (7) KI-034: re r describe --criteria-name matched the fragment "Gree" to the criterion Green (substring, the help says exact) → ledger, audit-1.0.14; (8) an ask rendered mid-arm without the tester's warning and was approved; its text was not kept (every command was read-only) → tester, warn before any command that can draw an ask. Full shape (what, where, owner, trigger, check): the tester's verdict comment on PR #76 @ hb-20261127-02.
Noticed (hb-20261025-02): 2026-10-26 (tester) — (1) R17 R1's bar quotes the lock's removal as "(EPERM)"; Windows returned EBUSY for the unlink under the handle (the claim met) → builder, reword the bar if R1 is re-run; (2) R17 R6's bar cannot see another dashboard's pull: the dashboard's own pace.json named every family its plan priced, so B's moves to the knowledge base's file never entered A's quote — what discriminated was A's own second pull → builder, re-aim R6 (a sibling dashboard's FIRST plan priced from the knowledge base's pace) at the next round touching F-575's pricing; (3) R17 R3's set-up ("move a template doc aside") cannot make a refresh re-document: F-592, logged polish on the owner's ruling → builder, with F-592; (4) R17 R4's Start when needs a program that SENT in the window and was refused within the dashboard's derived health lookback (30 days on the production scratch); a refused program that sent nothing, or a deleted one, plans no sample (two picks fell through) → builder, add it to R4's Start when; (5) owner inputs surfaced mid-round (R4's tenant, the guard decline, a login) → dev-loop skill owner: a tester package line `Owner inputs:` listing every arm that waits on the owner, answered before the first arm; (6) this round's never-pushed probe commits and tags (arms A-G) stay unreachable in the local object store after their refs were deleted → owner, prune with the earlier sets (git gc --prune=now); (7) dev-utils flip failed once with OSError Errno 22 writing the bus, nothing written, the retry clean → dev-utils owner, only if it recurs. Full shape (what, where, owner, trigger, check): the tester's verdict comment on PR #74 @ hb-20261025-02.
Noticed (hb-20261025-01): 2026-10-25 (tester) — (1) the kickoff's fictional PLANT is the pre-push suite's own committed constant (build/test-pre-push-hook.mjs line 66), so with PLANT as the pattern every tree from 03cfb73 on is refused and an arm's "refused on the planted commit" does not tell the planted file from the suite's line (this round added probe-only re-runs) → builder, polish: the next kickoff picks a string absent from the tree, or the suite assembles its constant from parts, at the next round touching the hook or its suite; (2) arm O's bar ("from Git Bash, no exclusion: the push PASSES") fails on the head tree because the converted acme example quoted at AGENTS.md:762 and dev/hooks/pre-push:67 is matched by the converted pattern itself; the documented limit holds (the probe was not hit; on a 03cfb73^ base the push passed counting 1 from PRIVATE_INSTANCE_PATTERNS) and a real slug is unaffected → builder, reword the bar or base the probe before 03cfb73 if arm O is re-run; (3) the hook printed the probe ref name in clear on 3 lines while its contents were masked: a sample of F-588 (stated limit 6), already in its What → F-588, the owner's call pending, no new number; (4) this round's never-pushed probe commits stay unreachable in the local object store after their branches were deleted → owner, prune with the hb-20261024-02 set (git gc --prune=now). Full shape (what, where, owner, trigger, check): the tester's verdict comment on PR #73 @ hb-20261025-01.
Noticed (hb-20261024-02): 2026-10-25 (tester) — (1) Git Bash rewrites a PRIVATE_INSTANCE_PATTERNS value that begins with a URL scheme before node reads it (each escaped dot became slash-dot), so the pattern loads, is counted in the pass line, and never matches: a silent weaker run for anyone who sets the variable from Git Bash, the pre-push hook included (it inherits the shell's value) → builder, polish: AGENTS.md § Data hygiene names MSYS2_ENV_CONV_EXCL=PRIVATE_INSTANCE_PATTERNS (or the config file) for Git Bash, in F-584's next fix round; (2) the learned-literal limit (a string matched only joined to a suffix token, or shorter than four characters, is not masked where it recurs bare) is written only in check-instance-data.mjs's comment and F-583's Fix note, not in AGENTS.md § Data hygiene or the example config → builder, polish doc line in F-584's next fix round; owner, confirm the PRIVATE_INSTANCE_PATTERNS secret lists each org slug bare as well as any folder-name pattern; (3) arm K's interrupt was a SIGINT sent by a script, not a keyboard Ctrl-C → tester, re-run with a keyboard Ctrl-C when F-584's H to K are re-run; (4) this round's never-pushed probe commits (7bf15f0, c2b2156, c012689) stay unreachable in the local object store after their branches were deleted → owner, prune with the earlier e259cba (git gc --prune=now). Full shape (what, where, owner, trigger, check): the tester's verdict comment on PR #73 @ hb-20261024-02.
Noticed (hb-20261024-01): 2026-10-24 (tester) — (1) arm D's bar reads "a line ending 'in the file path'", but the path finding goes on with the hint every finding carries (" — org-specific string — remove it before committing"); the mechanics met the bar → builder, reword the bar if arm D is re-run in F-583's next round; (2) with PRIVATE_INSTANCE_PATTERNS holding only "# only a comment" the refusal says "PRIVATE_INSTANCE_PATTERNS is empty" (it held a line, all of it comment) → builder, polish wording in F-583's next fix round (same file), not a reopen; (3) the kickoff's cited memory "verdict-bar-vs-expected-when-live-arm-clears" is not in this workspace's memory folder → owner, write it or drop the citation from the next kickoff. Full shape (what, where, owner, trigger, check): the tester's verdict comment on PR #73 @ hb-20261024-01.
Noticed (hb-20261021-02): 2026-10-21 (tester) — (1) VALIDATION § R16's banked F-576 line and the kickoff carry `PROCESSING,PAUSED`, but PAUSED is not a status the writer accepts (`must be one of PROCESSING, PAUSE, NEW, STOP`), so the line as banked exits 1 even on the fixed tree → builder, correct the banked value at the next round touching R16; (2) the fast path saved a dashboard that selects 0 programs on the sandbox with no word of it (the closing ask priced "about 40 calls and about 5 minutes"; the pull summary's `pull.programs` 0 and the pages empty) → owner ruling: polish finding or WONTFIX, at the next round touching the fast path or the closing step; (3) R1 case (a)'s bar reads the last line's measured part, which is 0 whenever the tail is all unseen families (it was here: 0 s for 0 s), so case (a) checks the split's honesty, not the live pace → builder, reword the bar if case (a) is re-run. Full shape (what, where, owner, trigger, check): the tester's verdict comment on PR #71 @ hb-20261021-02.
Noticed (hb-20261021-01): 2026-10-21 (tester) — (1) VALIDATION § R16 R1's BROKEN list names "status.progress null while the run holds the lock", the designed state through the plan's reads (step P: null until the first fact call) → builder, reword the bar in the next round touching R16; (2) F-581's whoami re-read and retry never ran live (no call died on the login wording in R3; both pulls small, re-documentation 0) → builder, bank a re-run of R3 with both pulls re-documenting, at the next round touching engagement.mjs's auth path or the pull lock per knowledge base; (3) the refusal sample is unreachable on the sandbox (0 entry refusals in the last 30 days) → builder, bank it for a tenant with recent refusals; (4) the accounts add-on's price moved from 3 calls / 21 s (A's first plan) to 14 calls / 94.70 s (A's second), unexplained, and change --dry-run quotes it → builder, explain or log at the next round touching F-575's pricing. Full shape (what, where, owner, trigger, check): the tester's verdict comment on PR #71 @ hb-20261021-01.

<!-- builder 2026-12-13 (close-out: fix/f-630-and-guard-net merged, PR #89, at dfe516e, by Bradley; a merge
       commit, not squash; plugin 0.63.4 staged on dev):
     The round @ hb-20261213-02 was merged BEFORE its verdict, because it is tested from dev: the cleanup
       round is its tester round. F-636 (the finding the review comment below calls "held off this bus",
       logged with its fix) and F-630 read FIXED and wait for that verdict; so does F-612.
     CI per job on the PR head 22e11da, all pass: GitGuardian; validate-plugin changes / manifests / validate
       (ubuntu-latest, 12m51s); docs-drift drift (full) (4m55s). Battery 58/58 on b04f8d8 (builder).
     Next free F-637. Open PRs to dev after the merge: none. The remote branch is the owner's to delete in the
       GitHub UI. The Under test line and the canary name this landed round until dev's next handoff.
     If you cut now, these block: F-636, F-630 and F-612 (FIXED, each waiting on the cleanup round's
       verdict). F-623 and F-624 stand, DEFERRED past 0.63.4; the OPEN polish is auto-deferred once. -->

<!-- builder 2026-12-13 (the two reviews before the cut, session R of the one-process-describe plan; no code
       changed; no release branch exists; plugin 0.63.3 staged on dev):
     Both ran on dev at c967b1f over everything the release adds, the range [v]0.62.0...refs/heads/dev, from a
       fresh session: cold finders on opus (Read and Grep only, the diff handed over as files), then verifiers
       batched by file or mechanism, each candidate with its own verdict.
     Security review (2026-12-13; the first on this program; two finders: the long-lived process, its
       read-only gate, the two settings and the JSON flag values; then the guard's plain-text net, the
       fingerprint, the pull with calls in flight, the expired-login rule and the judges). Outcome: nothing
       this range adds lets a command that changes a tenant reach the long-lived process, crosses one call's
       answer with another's, reaches a shell or writes a token; the fingerprint's ignored paths are exact
       paths. No finding at high or medium in what the range adds. Two low hardening items are in F-634
       (items 2 and 5). ONE finding outside what the range adds is held off this bus on the owner's ruling of
       2026-12-13 (private until fixed, as F-609 and F-610 were); it takes its F-number when its fix lands,
       and the cut waits for its round.
     Code review, the release's second gate (2026-12-13; /code-review medium [v]0.62.0...refs/heads/dev;
       requested medium, ran high: four finder angles, three verifiers). Outcome: 10 findings reported, none
       fixed here (this session changes no code). One makes shipped behaviour worse than the released
       version: F-630 (normal, CONFIRMED), a builder round on dev before the cut. The rest are polish:
       F-631, F-632, F-633, F-634, F-635 (the sibling of F-617 in the email-engagement skill), and Instance
       lines on F-627 and F-628. Refuted by its verifier: two CLI processes side by side after a timeout,
       and a clock-share error that persists past a pull's first call. Not findings, by the record: a lone
       call in flight when the process dies is not sent again (F-615's shipped rule); the top-level
       requestId and duration ignored in every domain (the path-scoped ruling behind F-611).
     If you cut now, these block: F-630 (OPEN normal), F-612 (FIXED, its verdict is the cleanup round's),
       and the finding held off this bus. Read as the release ceremony's first step would for 0.63.3:
       F-623 and F-624 are DEFERRED past 0.63.3 and stand; the OPEN polish (F-622, F-625 to F-629, F-631 to
       F-635) is auto-deferred once and does not block.
     Next free F-636. Open PRs to dev: none. -->

<!-- builder 2026-12-13 (close-out: feat/pull-on-process merged, PR #88, at a6802d9, by Bradley; a merge
       commit, not squash; plugin 0.63.3 staged on dev):
     The round @ hb-20261213-01 has its verdict: F-615 VERIFIED by the tester (its own repro and a sibling the
       tester built); the acceptance arms for the pull on the long-lived process passed (the judge on its
       re-run, the two settings, the email-report walk on the sandbox, the email-engagement refresh walk on
       production with the owner at the screen). Record: VALIDATION "Tester round @ hb-20261213-01".
     From the round's Noticed line, every item has a section: (1) F-626, (2) and (5) F-627, (3) F-628,
       (4) F-629 with the owner's ruling of 2026-12-13 (the default of 4 calls in flight stays; measured again
       after the release). All four are OPEN polish for the session that next changes the pull.
     CI per job on the PR head 11c5f3f, all pass: GitGuardian; validate-plugin changes / manifests / validate
       (ubuntu-latest, 13m54s); docs-drift drift (full) (5m1s). Battery 58/58 on cea65a4 (builder).
     Next free F-630. Open PRs to dev after the merge: none. The remote branch is the owner's to delete in the
       GitHub UI. Until dev's next handoff the Under test line and the canary name this landed round.
     Carried: F-612 FIXED (its verdict is the cleanup round's); F-622 and F-625 to F-629 OPEN polish; F-623
       and F-624 DEFERRED past 0.63.3. -->

<!-- builder 2026-12-13 (close-out: fix/f-614-run-dates merged, PR #87, at a8b49069dd84, by Bradley; a merge
       commit, not squash; plugin 0.63.2 staged on dev):
     The round @ hb-20261212-02 has its verdict: F-614 VERIFIED by the tester on its fingerprint half (VALIDATION
       "F-614 — a rule that only ran is not a changed rule", tester round @ hb-20261212-02); the refresh walk
       passed. How run dates read to a user is F-623, not judged.
     From the round's Noticed line, no new section: (1) a re-document walk names its starting state and (3)
       refresh step 3b's describe-batch line and --if-changed are both with the next builder on the refresh
       skill and rule docs (the work F-623 holds), dispositioned in that round's first commit; (2) is one more
       instance of F-622, the owner's to rule.
     CI per job on the PR head 7a40863, all pass: GitGuardian; validate-plugin changes / manifests / validate
       (ubuntu-latest, 12m32s); docs-drift drift (full) (7m48s). Battery 58/58 on 4949e08 (builder).
     Next free F-625. Open PRs to dev after the merge: none. The remote branch is the owner's to delete in the
       GitHub UI. Until dev's next handoff the Under test line and the canary name this landed round.
     Carried: F-612 FIXED (its verdict is the cleanup round's); F-615 OPEN polish, fixed in the next build
       round before the cut by the owner's ruling; F-622 OPEN polish; F-623 and F-624 DEFERRED past 0.63.2,
       re-stamped at the next version bump. -->

<!-- builder 2026-12-12 (close-out: fix/f-610-guard-and-polish merged, PR #86, at e2ac6262f776, by Bradley; a merge
       commit, not squash; plugin 0.63.1 staged on dev):
     The round @ hb-20261212-01 has its verdict: F-610, F-608, F-613, F-616, F-617, F-618, F-619 VERIFIED by the
       tester (the Walk line above; VALIDATION "F-610 and the polish batch", tester round @ hb-20261212-01). F-620
       was fixed by the tester under role inversion on the owner's instruction and VERIFIED by the builder.
     Logged from the round's Noticed line: F-621 (the guard's coaching on a heredoc body) and F-622 (an empty list
       records no name field; the owner has not ruled and may WONTFIX it), both polish, OPEN. Its item 3 (the
       email-report 4c walk's precondition) is with the program's cleanup round.
     CI per job on the PR head 39aa98b, all pass: GitGuardian; validate-plugin changes / manifests / validate
       (ubuntu-latest, 17m40s); docs-drift drift (full) (7m8s). Battery 58/58 on 34f177a (builder) and on 7c591cf
       (tester, with the F-620 fix).
     Next free F-623; the program's next build session numbers from F-624. Open PRs to dev after the merge: none.
       The remote branch is the owner's to delete in the GitHub UI. Until dev's next handoff the Under test line
       and the canary name this landed round.
     Carried: F-612 FIXED (its verdict is the cleanup round's); F-614 and F-615 DEFERRED past 0.63.0; F-621 and
       F-622 OPEN polish. -->

<!-- builder 2026-12-11 (close-out: feat/one-process-describe merged, PR #85, at d201ac36d437, by Bradley; a merge
       commit, not squash; plugin 0.63.0 staged on dev):
     The round @ hb-20261210-01 has its verdict: the Walk line above (R4's bar met on the sandbox and on production;
       VALIDATION "Tester round @ hb-20261210-01", both sittings). No section was FIXED on the branch, so none flipped.
     F-612 FIXED on dev at this close-out (the fix is the branch's refresh step 3b text); its VERIFIED is the other
       role's flip, with the tester's refresh walk @ hb-20261210-01 already on record as the evidence.
     F-614 and F-615 DEFERRED past 0.63.0 (F-614 carries the owner's ruling in its Defer line). Logged from the
       round's Noticed line: F-616, F-617, F-618, polish, OPEN; its items 2, 5, 6, 7 are with the program's cleanup
       round, as are the two carried live checks (the production dashboard refresh, the setup walk).
     CI per job on the PR head 0ec6a9f, all pass: GitGuardian; validate-plugin changes / manifests / validate
       (ubuntu-latest, 10m48s); docs-drift drift (full) (5m11s). Battery 58/58 on 410e309.
     Next free F-619. Open PRs to dev after the merge: none. The remote branch is the owner's to delete in the GitHub
       UI (the feat/** ruleset). Until dev's next handoff the Under test line and the canary name this landed round.
     Carried: F-613, F-616, F-617, F-618 OPEN polish; F-608 and F-610 DEFERRED past 0.62.0. -->

<!-- builder 2026-12-09 (close-out: fix/f-611-fingerprint merged, PR #84, at 8b7c7d1e067f, by Bradley; plugin 0.62.1 staged on dev):
     F-611 VERIFIED @ hb-20261209-01 (tester round: judge arm 1, workspace arm 2, refresh walk, guard wiring; VALIDATION
       "Tester round @ hb-20261209-01"). Logged from its Noticed line: F-612 and F-613, polish, OPEN; the third item
       (objectStatsDto.lastUpdatedTime, held by VOLATILE_KEY) needs nothing.
     CI per job on the PR head a72b6ce, all pass: GitGuardian; validate-plugin changes / manifests / validate
       (ubuntu-latest, 12m27s); docs-drift drift (full) (7m51s). Battery 56/56 on 2a2f472.
     Merge commit (not squash); the remote branch is deleted. Next free F-614. Open PRs to dev after the merge: none.
     Carried: F-612 rides the one-process-describe program's B3 round (its skills re-measure); F-613 waits for the next
       round touching manifest.mjs upsert-batch or refresh step 3; F-608 and F-610 stay DEFERRED past 0.62.0. -->
<!-- builder 2026-12-09 (Dependabot #83 MERGED to dev — actions/setup-node 7.1.0 -> 7.2.0, workflows only):
     Reviewed before merge: the new pin 8fccf151e3ba8038c300f83b40c8fd1e94f9c5ce is the commit actions/setup-node's 7.2.0
       tag names, 6 commits ahead of the old pin and 0 behind; all three setup-node uses (docs-drift.yml once,
       validate-plugin.yml twice) moved; released 2026-12-02, not a prerelease; runtime still node24. Release notes
       touch nothing we use (node-version: 20 is pinned, no alias; no mirror token; allow-alpha unused).
     CI on the PR head cb7aaab, all pass: GitGuardian; validate-plugin changes / manifests / validate (ubuntu-latest);
       docs-drift drift (full) (generic instance-data patterns only: a Dependabot PR gets no secrets; the push run on the
       merge commit loads the private ones). CLEAN.
     Merged as a merge commit (as #50 was) at 769257b on Bradley's go-ahead for this PR. No plugin bytes: no version bump,
       no CHANGELOG entry. Open PRs to dev after the merge: none.
     Carried forward: the next release's close-out reads "Now live from main: workflow change (actions/setup-node 7.2.0
       pin in docs-drift.yml and validate-plugin.yml)", not "nothing". -->

<!-- builder 2026-12-07 (0.62.0 RELEASED — post-release housekeeping):
     Payload: a security fix, the guard's plain-text net (F-609), and the polish round (PR #81): the prompt names the
       login's tenant (F-596), the catalog sentence on screen (F-606), dates backfilled without a re-queue (F-607),
       email-report's template budget (F-605), the dashboard's equal estimates (F-604). Staged versions: 0.62.0.
     Gate 1 (bus): terminal; step 0 auto-deferred F-608 (polish), and F-610 was deferred by the tester on the two-round
       rule, both past 0.62.0; open PRs to dev: none.
     Gate 2 (review): release-gate code review, low, one cold finder over the polish payload: no finding. Security review
       over the same: one LOW, fixed with F-609. F-609 itself: four cold reviews while it was built, two verdict rounds, its
       last change (the tester's) read by the builder.
     Held off GitHub until the release on Bradley's ruling, so F-609 reached dev by a direct push, with no PR of its own.
     Cut: release/[v]0.62.0 from dev @ 81bf91e, recut from fffc0a6 after the macOS leg (test-only: six oracle rows need
       bash 4), ONE commit beyond (the strip, 709bf88); claude plugin validate PASS on the first cut; battery 56/56 full
       (33m54s) and 55/55 stripped (32m50s), both on 81bf91e, not run again on fffc0a6.
     CI on the release PR #82 (709bf88), QUOTED per job after completion:
         validate-plugin 47926110344: changes pass / manifests pass / validate (ubuntu-latest) pass /
           validate (windows-latest) pass / validate (macos-latest) pass
         docs-drift 47926110232: drift (full) pass
         pr-target-guard 47926136248: guard pass
     Merged by Bradley (main @ e054658, 2026-12-07T22:10:17Z); tag [v]0.62.0 pushed by hand at origin/main; release branch
       deleted local and remote; checkout on dev.
     Housekeeping: F-596, F-604..F-607 and F-609 moved VERBATIM to the archive with 3 header Walk lines (live 8 -> 2,
       archive 154 -> 160, sum 162; 77 lines removed equal the 77 added; block sha256
       0c51a98333c5f4210441cba0a5c54b75d8bef2fb60c8e4d56b7e249fbb7c4b61); entry hint updated; Under test + canary -> dev ·
       hb-20261207-03, closed by a builder walk line. Next free number F-611. Released: 0.62.0; dev stages nothing.
     Now live from main: nothing (no workflow or Dependabot change).
     GitHub Release: https://github.com/BradleyDB/gs-admin-cli-docs/releases/tag/v0.62.0 (Latest; notes = the 0.62.0
       CHANGELOG entry behind .github/release-intro.md).
     Consumer refresh: claude plugin marketplace update gs-admin-cli-docs; claude plugin update
       gs-superadmin@gs-admin-cli-docs.
     Carried forward: F-608 and F-610, back at the next ceremony or sooner; Noticed (hb-20261206-01) item 1, the owner's
       ruling; Noticed (hb-20261207-01), whether a command approved through Monitor is journaled; refresh/SKILL.md does not
       name datesBackfilled (builder, at the next round that touches it). -->

<!-- builder 2026-11-29 (0.61.0 RELEASED — post-release housekeeping):
     Payload: CLI 1.0.14 support and pin (PRs #76, #77), Data Designs as a documented KB domain with "Read by" from
       Gainsight's dependency check (PR #78), and the next-release blockers and polish (PR #79): the workspace
       catalog's vintage said at session start and in the guard's unrecognized-command ask (F-595), a hand-deleted
       template doc fetched again by the three gap-fills (F-592), the journal's KB folder (F-601), a cut-short
       re-describe resumed (F-602), spawns.describe and one name line (F-603). Staged versions folded in: 0.58.1,
       0.59.0, 0.60.0, 0.61.0.
     Gate 1 (bus): step 0 (afb0065) found nothing DEFERRED past an older version; F-596, F-604, F-605 and F-606
       (polish) auto-deferred past 0.61.0, each its one free pass. Terminal: F-592..F-595, F-597, F-599..F-603
       VERIFIED, F-598 WONTFIX; open PRs to dev: none (PR #79 merged at fde1e8f before the cut).
     Gate 2 (review): /code-review low origin/main...dev — no finding (every shipped hunk reviewed at its round:
       #76 and #77 requested medium, ran high; #78 33 found, 31 fixed; #79 medium, cold, 10 found, 10 fixed), run as
       one cold finder over the payload (tests and generated files excluded). /security-review over the payload — run
       (the guard's new reads, the new spawns' argv, the session-start line, the CSV writer were the angles); nothing
       at MEDIUM or above; highest severity none.
     Cut: release/[v]0.61.0 from dev @ ce12b87, ONE commit beyond (the strip, 6eac408), in the main checkout; git
       rev-list --count dev..HEAD read 1, no declared dev-only path survived, merge-tree against main conflict-free;
       claude plugin validate on the release branch PASS; battery (node build/run-battery.mjs) 56/56 full (45m04s)
       and 55/55 stripped (43m30s), both on ce12b87, run side by side.
     CI on the release PR #80 (6eac408), QUOTED per job after completion:
         validate-plugin 46327975435: changes success / manifests success / validate (ubuntu-latest) success /
           validate (windows-latest) success / validate (macos-latest) success
         docs-drift 46327975341: drift (full) success
         pr-target-guard 46327975452: guard success
     Merged by Bradley (main @ ec74a0f, 2026-11-30T00:37:56Z); tag [v]0.61.0 pushed by dev-utils release-finish at
       origin/main; release branch deleted local and remote; checkout on dev.
     Housekeeping: F-592..F-603's 11 terminal sections moved VERBATIM to the archive with 5 header Walk lines
       (hb-20261025-02, hb-20261026-01, hb-20261127-02, hb-20261127-03, hb-20261128-02) (live 15 -> 4, archive
       143 -> 154, sum 158; 334 lines removed equal the 334 added; block sha256
       a40749308ed963a4025a3e25702ff2c410fa15e817f3f3f7f23981954c3398ce; d675bac); entry hint updated; Under test +
       canary -> dev · hb-20261129-02 (430b939), closed by a builder walk line (1fb646d; no skill or script changed
       since the cut, no tester round owed). Next free number F-607. Released: 0.61.0; dev stages nothing
       (plugin.json on dev reads 0.61.0, the released number).
     Now live from main: nothing (no workflow or Dependabot change between main and dev).
     GitHub Release: https://github.com/BradleyDB/gs-admin-cli-docs/releases/tag/v0.61.0 (notes = the 0.61.0,
       0.60.0, 0.59.0 and 0.58.1 CHANGELOG entries behind .github/release-intro.md; Latest, not a draft, not a
       prerelease).
     Consumer refresh: claude plugin marketplace update gs-admin-cli-docs; claude plugin update
       gs-superadmin@gs-admin-cli-docs.
     Carried forward (not in this release): F-596, F-604, F-605, F-606 DEFERRED (past 0.61.0), back at the next
       ceremony or sooner in a fix round; the email-report step 4 banking note (VALIDATION, the F-595/F-592 round's
       Noticed (3)); gs-fortress owes close-out.mjs 1.0.14 --release [v]0.61.0 for E1, V1, E2 and E3 (in that repo); the
       owner's consumer workspace catalog, still 1.0.10 from the test round, refreshed by /gs-superadmin:setup. -->

<!-- builder 2026-10-26 (0.58.0 RELEASED — post-release housekeeping):
     Payload: the NEXT RELEASE SCOPE round (PR #74) — every finding left open after 0.57.0 fixed at its root: the
       run's bookkeeping classified (F-563, with F-565 and F-575 items 1-2 folded in: a held handle on the lock record,
       the progress record or a pace file never decides the pull's outcome; a lock left is said on every exit path);
       one pull at a time over a knowledge base (F-575 item 3, F-581's race; <kb>/engagement-pull.lock, a dead holder
       taken over and said); the pace merge a weighted mean capped at 50 calls (F-575 item 4); a change or report
       re-priced at today's pace (F-575); a relative --bin and a cross-drive knowledge base re-document correctly
       (F-564); a refused export writes nothing (F-566); change reads the writer's declared kind first (F-576); the
       fast path's closing ask names the selection's count (F-590). No plugin bytes: the instance-data gate reads its
       private patterns from a CI secret with redacted output (F-583, F-585); the dev-branch pre-push hook gates the
       pushed trees, messages, identities, tag objects and ref names from a checker staged outside every tree
       (F-584, F-588, F-589); AGENTS.md's review brief names its angles (F-582). Staged versions folded in: none
       (0.58.0 alone).
     Gate 1 (bus): step 0 (da1764d) found nothing DEFERRED past an older version; F-592 (polish, logged by the tester
       @ hb-20261025-02) auto-deferred past 0.58.0, its one free pass. Terminal: F-563..F-566, F-575, F-576,
       F-582..F-590 VERIFIED, F-591 WONTFIX (re-homed to the dev-utils ideas file); open PRs to dev: none (PR #74
       merged at 734f019 before the cut).
     Gate 2 (review): /code-review low origin/main...dev — no finding (every shipped hunk was reviewed at its round:
       medium, three cold finders, 19 fixed in 7f14276). /security-review over origin/main...dev — run (the pre-push
       hook's untrusted inputs and the checker's redaction were the angles); nothing at MEDIUM or above; highest
       severity none.
     Cut: release/[v]0.58.0 from dev @ 774a0f8, ONE commit beyond (the strip, 1d89672), in a short-path worktree;
       git rev-list --count origin/dev..HEAD read 1, no declared dev-only path survived, merge-tree against main
       conflict-free; stripped tree: both strict validates PASS inside the battery; battery (node build/run-battery.mjs)
       56/56 on the dev tip 774a0f8 (32m01s) and 55/55 on the stripped tree 1d89672 (30m57s).
     CI on the release PR #75 (1d89672), QUOTED per job after completion:
         validate-plugin 40292762025: changes pass / manifests pass / validate (ubuntu-latest) pass /
           validate (windows-latest) pass / validate (macos-latest) pass
         docs-drift 40292762027: drift (full) pass
         pr-target-guard 40292761948: guard pass
         GitGuardian Security Checks: pass
     Merged by Bradley (main @ e373e4b, 2026-10-26); tag [v]0.58.0 pushed by hand from the dev checkout (the pre-push
       hook gated the tag's tree); release branch deleted by GitHub at the merge and locally; its worktree removed;
       checkout on dev.
     Housekeeping: F-563..F-591's 16 terminal sections moved VERBATIM to the archive with 2 header Walk lines
       (hb-20261021-02, hb-20261021-03) (live 17 -> 1, archive 127 -> 143, sum 144; 271 lines removed equal the
       271 added; block sha256 a820fb18e6c94c687c6bbbf1b07feb6f0c913993c18d220244e03a4490972b76; 8992289);
       entry hint updated; Under test + canary -> dev · hb-20261026-01 (40de818), closed by a builder walk line
       (679e5e8; no skill or script changed since the cut, no tester round owed). Next free number F-593.
       Released: 0.58.0; dev stages nothing (plugin.json on dev reads 0.58.0, the released number).
     Now live from main: nothing (no workflow or Dependabot change between main and dev).
     GitHub Release: https://github.com/BradleyDB/gs-admin-cli-docs/releases/tag/v0.58.0 (notes = the 0.58.0
       CHANGELOG entry behind .github/release-intro.md; Latest, not a draft, not a prerelease).
     Consumer refresh: claude plugin marketplace update gs-admin-cli-docs; claude plugin update
       gs-superadmin@gs-admin-cli-docs.
     Carried forward (not in this release): F-592 DEFERRED (past 0.58.0), back at the next ceremony or sooner if the
       owner pulls it into a fix round; VALIDATION § R17 R6's re-aim, banked for the next round touching F-575's
       pricing; the Noticed (hb-20261025-02) items 5-7 with their owners (an Owner inputs: line in the dev-loop
       tester package — the skill's owner; git gc --prune=now on the main clone — owner; the transient dev-utils flip
       write failure — dev-utils owner, nothing until it recurs); the earlier Noticed lines' owner items (hb-20261021-01
       and -02, hb-20261024-01 and -02, hb-20261025-01) as written there; issues #11 and #12 (help wanted); the
       merged fix/release-scope-root-fixes still checked out in the app's worktree (local branch only; the remote
       is gone); the feat/rehearsal-2 remote branch (PR #66 closed, left by the owner's choice). -->

<!-- builder 2026-10-26 (VERDICT @ hb-20261025-02 read; the tester's Noticed (hb-20261025-02) items dispositioned before the
     release, since no fix round follows this one — dev-loop Step 2, Noticed items at kickoff, applied at the cut's doorstep):
     (1) R17 R1's bar quoting the removal as EPERM — REWORDED in this commit (VALIDATION § R17 R1: the code is the OS's,
       EBUSY on Windows, the claim the lock left and said); (2) R17 R6 blind to another dashboard's pull — RE-AIM BANKED in
       this commit under § R17 R6 (a sibling scratch's FIRST plan priced from the knowledge base's file), owed at the next
       round touching F-575's pricing; (3) R17 R3's set-up cannot make a refresh re-document — F-592 (OPEN polish, the owner's
       ruling), carried: the ceremony auto-defers it once at the cut unless the owner pulls it into a fix round first; (4) R17
       R4's Start when — REWORDED in this commit (the program sent in the window AND was refused inside the DERIVED health
       lookback, read from the plan's health-entry-window call); (5) owner inputs surfaced mid-round — OWED to the dev-loop
       skill's owner (an `Owner inputs:` line in the tester package), outside this repo; (6) the never-pushed probe objects —
       OWNER, git gc --prune=now on the main clone with the earlier sets (hb-20261024-02, hb-20261025-01); (7) one transient
       dev-utils flip write failure — dev-utils owner, nothing until it recurs.
     Release doorstep: every live section but F-592 is VERIFIED or WONTFIX (F-591 re-homed); nothing DEFERRED past an older
       version; plugin 0.58.0 and its CHANGELOG entry already on this branch; PR #74 is the one open PR to dev (BLOCKED only
       while its CI on the verdict tip runs). Owed by the ceremony on dev after the merge, not by this round: the LOW
       /code-review over origin/main...dev (every hunk was reviewed at its round), /security-review (the payload touches the
       pre-push hook and scripts that spawn), the battery on the dev tip, then the cut. The two merges on the release path:
       PR #74 into dev, then release/[v]0.58.0 into main.
     If you cut now, these block: nothing; F-592 is OPEN polish (auto-deferred once at the cut). -->

<!-- builder 2026-10-25 (round hb-20261025-02 on fix/release-scope-root-fixes, PR #74 — the NEXT RELEASE SCOPE round: Bradley's
     2026-10-21 ruling, every open finding fixed at its root, plus F-585, F-588, F-589 and the hook's Noticed items; from dev @ 0aa62e1):
     Kickoff: open PRs to dev: none. OPEN polish at kickoff: F-563, F-564, F-565, F-566, F-575 (re-declared polish), F-576, F-582,
       F-585 — all in this round's batch; OPEN normal: F-588, F-589 — in the batch (the hook's items). Branch kind: a normal branch
       with one PR per tester round, not a feat/<topic> long-lived branch — VALIDATION § LB-1's rehearsal verdict is owed before
       the first real long branch opens (its three findings F-560..F-562 landed; the rehearsal itself was not re-run), and this
       round is one round's work.
     Noticed items at kickoff, each logged, ruled or closed with a reason (dev-loop Step 2):
       hb-20261021-01 (1) R16 R1's BROKEN list — DONE at hb-20261021-02 (reworded in VALIDATION § R16 R1: null through the plan's
         reads is the designed state); (2) F-581's re-read never ran live — BANKED again as VALIDATION § R17 R3 (this round
         touches the pull lock per knowledge base, its trigger); (3) the refusal sample — BANKED as R17 R4 for a tenant with recent
         refusals (the owner names the tenant); (4) the accounts add-on's price moving — EXPLAINED at hb-20261021-02 (VALIDATION
         § R16: lists turned on over a snapshot with no store are planned as the full refresh they cause), not a defect.
       hb-20261021-02 (1) the banked PROCESSING,PAUSED value — FIXED in this commit (VALIDATION § R16 reads PROCESSING,PAUSE; the
         writer's statuses are PROCESSING, PAUSE, NEW, STOP); (2) the fast path saving a dashboard that selects 0 programs with
         no word of it — LOGGED as F-590 (polish) and fixed in this round: the closing step's ask names the selection's program
         count and says when it is empty; the owner's ruling (polish, or WONTFIX) is asked in the handoff and stands either way;
         (3) R1 case (a)'s bar — REWORDED in this commit (VALIDATION § R16 R1: case (a) judges the split's honesty, case (b) the
         live pace).
       hb-20261025-01 (1) the suite's committed PLANT constant — FIXED in this commit (build/test-pre-push-hook.mjs assembles it
         from parts, so the literal is in no tracked file and a kickoff may name it); (2) arm O's bar — RULED, not banked: arm O
         is a kickoff arm, not a VALIDATION one; if re-run, from Git Bash with no exclusion the push is REFUSED on the two tracked
         lines that quote the converted form (AGENTS.md § Data hygiene, the comment block of dev/hooks/pre-push) and the probe is
         NOT hit — the documented limit holding, and the bar reads so; (3) the ref name printed in clear — F-588, this round;
         (4) the never-pushed probe commits — owner: git gc --prune=now (with hb-20261024-02's set).
       hb-20261024-01 (3) the kickoff's cited memory absent from the tester workspace — owner (the memory lives in the builder's
         project memory folder, not the consumer workspace's); this round's kickoff cites no memory.
     Logged mid-round at Bradley's ask: F-591 (polish, process) — the round's ceremony cost measured, with four levers for the
       owner's ruling; this round took lever (1) (the dashboard sweep cut to what its arms do not pin by construction) and ran
       the battery beside the sweep, said on the Blind spots line.
     Batch: F-563 (the class entry for the run's bookkeeping; F-565 and F-575 (1), (2) under it), F-564, F-566, F-575 (the
       knowledge base's pull lock, the weighted merge, the re-priced quote, one runs root; Redesign), F-576 (Redesign), F-582,
       F-585, F-588, F-589, F-590 — all FIXED; F-591 logged (polish, process). Plugin 0.58.0 with its CHANGELOG entry.
     Ordering decision (work order is not severity order): the lock primitive and the bookkeeping home first (group 1), the
       knowledge-base pull lock on the same primitive second (group 2), the single-root fixes, then the hook; no fix removes a
       manual step this round, and nothing pending re-arranges what is verified.
     Review (F-582's brief, the four angles named: a best-effort write that can throw on the hot path; a shared file's
       read-merge-write with no lock; a merge that ignores sample size; a parse ahead of the declared kind — plus the hook under
       dash and the checker's printed labels): /code-review medium as three cold finders on opus over the diff on disk (the
       plugin scripts; the build lane and the hook; the contracts, tests and prose), 25 candidates, 19 fixed in 7f14276 and
       pinned in the suites, 6 written as limits or left as before the round (the Review lines under F-563, F-575 and F-588);
       verifiers not run — each finding is pinned by the arm that reproduces it; the hook finder's two confirmed fail-open paths
       (a NUL byte and a UTF-16 mark in a tag message) were probed in a scratch repo before the fix.
     Battery (the committed runner, over 7f14276, in its temporary worktree; the review's fixes in that commit, so the battery
       ran after the review, the F-573 order kept):
         battery: PASS - 56/56 steps run (2 ci-only skipped), tree full, ref 7f14276, 47m55s
       The runner's self-guard fired once: the dashboard sweep below mutated and restored dashboard.mjs in this checkout while
       the battery ran in its worktree; the steps ran there, the summary stands. Noticed, for the next round touching the
       runner: the guard line printed the changed path with its first letter missing ("lugins/…": the status line is sliced at
       a fixed three characters); the masker was probed and is not the cause.
     Sweeps (predicted first): doc-lib 3 (2 killed, 1 predicted survivor; under F-563), the hook 4 of 4 killed (under F-588),
       the dashboard pricing points S4 and S8 (under F-575; S8 re-aimed once at the line the review fix left — the first aim
       did not apply, nothing measured). The four order-of-operations points (changeValue's kind-before-parse, verbExport's
       check-before-write, the knowledge-base lock's refusal, CLOSING_ASK's sentence) were not swept: each is pinned by
       construction by its arm (F-591's lever 1).
     CI on 7f14276, QUOTED per job after completion: validate-plugin 40253623660: changes success / manifests success /
       validate (ubuntu-latest) success (the pre-push suite's symlink arm real there); docs-drift 40253623714: drift (full)
       success; GitGuardian pass. The handoff commit after it is bus and canary only: its suite is owed a quote by the tester.
     Tester: VALIDATION § R17 R1-R6 and the walk (the sandbox; R4 on a tenant the owner names); the hook's dry-run arms from a
       clean checkout after re-installing the hook. F-590 needs no ruling (its Ruling line); F-591 was re-homed to the dev-utils
       ideas file on Bradley's word after the handoff — nothing OPEN rides this round.
     If you cut now, these block: F-563, F-564, F-565, F-566, F-575, F-576, F-582, F-585, F-588, F-589, F-590 (FIXED, verdict
       owed); nothing OPEN, nothing DEFERRED past an older version.
     -->

<!-- builder 2026-10-21 (NEXT RELEASE SCOPE — Bradley's ruling after the 0.57.0 release: every open finding is
     fixed for the next release, each at its root cause, none deferred again. All seven are OPEN, so the next
     builder round's kickoff takes them as its batch; read each section before designing):
     1. The run's bookkeeping writes — F-563 is the CLASS ENTRY, with F-565 and F-575's 0.57.0 review items (1)
        and (2) folded in. One classified bookkeeping writer, built with its judge first: the fault-injection arm
        and the held-handle live arm in F-563's block. F-565 closes as fixed under F-563.
     2. The knowledge base's shared pace state — F-575 keeps items (3) and (4) (no knowledge-base lock,
        last writer per family) with the two items its Review lines already owe: the pull lock per knowledge
        base (F-581's race) and the last plan's price a change or report quotes. Item (6) rides along. A
        Redesign: line is owed (second reopen). The pull lock and group 1's lock home share the lock primitive:
        design them together.
     3. Single findings, each its own root:
        - F-564: the path edges: a relative --bin forwarded raw to a child run from the workspace, and an
          absolute doc_path across Windows drives.
        - F-566: a refused export has already written --out (nothing written on refusal, as import does).
        - F-576: changeValue's JSON parse runs ahead of the writer's declared list kind.
     4. Process — F-582: the round's pre-handoff review brief names the angles the 0.57.0 gate used (a
        best-effort write that can throw on the hot path; a shared file's read-merge-write; a merge that ignores
        sample size; parse order ahead of a declared kind), where AGENTS.md § Review-gate rules sets the review
        before the handoff.
     5. Noticed items owed to that round's FIRST commit (dev-loop Step 2, Noticed items at kickoff):
        - hb-20261021-02 (1): the banked PAUSED value in VALIDATION § R16 (builder);
        - hb-20261021-02 (2): the fast path saves a dashboard that selects 0 programs with no word of it
          (owner ruling at kickoff: polish finding or WONTFIX);
        - hb-20261021-02 (3): R1 case (a)'s bar wording (builder);
        - hb-20261021-01 (2): F-581's re-read never ran live (bank a re-documenting R3);
        - hb-20261021-01 (3): the refusal sample needs a tenant with recent refusals (bank it).
     Release mechanics: at the next ceremony's step 0, F-563..F-566 and F-582 block (their free pass is spent).
       F-575 and F-576 have not had theirs, so the tool would auto-defer them once if still OPEN. The round fixes
       them before any cut, and its handoff's "If you cut now" line names any that are left. GitHub issues #11
       and #12 (help wanted) are not in this scope. Next free F-583. -->

<!-- builder 2026-10-21 (0.57.0 RELEASED — post-release housekeeping):
     Payload: the R16 round (PR #71) — the email-engagement pull says its progress and about how long is left,
       and `status` relays it (F-575); every plan prices from the pulls already measured, the knowledge base's
       engagement-pace.json under the dashboard's pace.json (F-575); the change grammar as one table, the comma
       form read for every list of texts (F-576); the "left" figure falls to what is left (F-580); a token the
       CLI misreports no longer stops the pull (F-581); a lock left behind said on every verb (F-567); with
       PR #70's committed battery and mutation runners (F-569..F-574, F-577) and the AGENTS.md battery-time
       rule (F-579), no plugin bytes. Staged versions folded in: none (0.57.0 alone).
     Gate 1 (bus): step 0 (3067023) re-opened F-563..F-566 (deferred past 0.56.3); F-564, F-565, F-566
       auto-deferred past 0.57.0, their one free pass; F-563, its pass spent, deferred past 0.57.0 on Bradley's
       ruling (1b3e85d; reopen: the next change to acquireFileLock). Terminal: F-567..F-574, F-577, F-579,
       F-580, F-581 VERIFIED, F-578 WONTFIX; open PRs to dev: none (PR #71 merged at 4b342f3 before the cut).
     Gate 2 (review): /code-review medium origin/main...dev — requested medium, ran high (8 inline angles);
       6 findings, read not reproduced, none decision-changing: F-575 (second reopen: progress.json and the pace
       files written unguarded inside the pull, the knowledge base's pace file merged with no lock,
       last-pull-wins per family, runsRootOf a second spelling) and F-576 (a one-item JSON-scalar value read as
       a scalar) reopened by hand and DEFERRED past 0.57.0 under the two-rounds valve; F-582 logged polish
       (process: the round's own reviews rode past them) and auto-deferred (396fa76, 32b9f6b).
       /security-review over the payload — run, no finding above the bar; highest severity none.
     Cut: release/v0.57.0 from dev @ 32b9f6b, ONE commit beyond (the strip, f5c1e5a), in a short-path worktree;
       the first cut (strip 7379f8e on 1b3e85d) was recut after the bus-only gate commits, its stripped tree
       hash unchanged; battery (node build/run-battery.mjs) 55/55 on the dev tip 1b3e85d (36m41s) and 54/54 on
       the stripped tree 7379f8e (36m22s), both strict validates included.
     CI on the release PR #72 (f5c1e5a), QUOTED per job after completion:
         validate-plugin 39703579437: changes success / manifests success / validate (ubuntu-latest) success /
           validate (windows-latest) success / validate (macos-latest) success
         docs-drift 39703579450: drift (full) success
         pr-target-guard 39703579510: guard success
     Merged on Bradley's word, by the builder (main @ 4338b6c); tag v0.57.0 pushed by hand from the worktree;
       release branch deleted by GitHub at the merge and locally; worktree removed; checkout on dev.
     Housekeeping: F-567..F-581's 13 terminal sections moved VERBATIM to the archive with 2 header Walk lines
       (hb-20261021-01, hb-20261017-04) (live 20 -> 7, archive 114 -> 127, sum 134; 174 lines removed equal the
       174 added; block sha256 27897351615e0bbd81ceac70b12b12eba26d9c30e2c1b99cfe2eb8df7199767e; 5d49a53);
       entry hint updated; Under test + canary -> dev · hb-20261021-03 (57634aa), closed by a builder walk line
       (bb8984b). Next free number F-583. Released: 0.57.0; dev stages nothing.
     Now live from main: the workflows' added fixture steps (PR #70) are on main; no Dependabot or
       pull_request_target change.
     GitHub Release: https://github.com/BradleyDB/gs-admin-cli-docs/releases/tag/v0.57.0 (notes = the 0.57.0
       CHANGELOG entry after the fixed intro).
     Consumer refresh: claude plugin marketplace update gs-admin-cli-docs; claude plugin update
       gs-superadmin@gs-admin-cli-docs.
     Carried forward (not in this release): F-563..F-566, F-575, F-576, F-582 DEFERRED (past 0.57.0), back at
       the next ceremony — F-563..F-566 and F-582 with their free pass spent, so they block there until decided;
       the tester's Noticed (hb-20261021-02) items, on the header line above. -->

<!-- tester 2026-10-19 (VERDICT @ hb-20261018-01 — F-569, F-570, F-571, F-572, F-573, F-574, F-577 FIXED -> VERIFIED, a
     re-verification round on fix/f569-battery-runner (worktree at f4cb1d9, clean and level with origin; a session in the
     consumer workspace with --plugin-dir on the worktree, canary matched the Under test line); PR #70 to dev, its merge the
     maintainer's. F-568 VERIFIED on dev, the section's home, in the same round):
     Pass bar, stated before measuring: each finding's Repro plus the property its Fix note claims, every arm offline from
     the worktree; each Verified note states its own bar and readings.
     F-569: --list 55 / 2 ci-only / 2 off arm; the two-step --steps run PASS 2/2, exit 0, tracked status and is-shallow
       unchanged before and after, the log masked; PR #70's suite green on the same head; a two-mutant prediction file of
       mine over build/test-mutate.mjs: the right prediction matched, the deliberately wrong one read MISMATCH, exit 1.
     F-570: the Repro's file planted under a git-ignored handoffs/; the old bare include reds on it (control), the shipped
       include does not read it; typecheck and check-imports green (113 tracked .mjs). Plant removed.
     F-571: 78/78, the six 15b cases read. F-572: MERGEABLE / CLEAN on f4cb1d9, and clean WITHOUT the merge-back too
       (merge-tree of dev's re-stamp against the pre-merge tip). F-573: the line came in the handoff commit alone.
     F-574: nothing re-derived. F-577: the step runs in PR CI; G1 green, and G1 kills the step's removal (my mutant).
     F-568 (on dev): the recut matrix's windows-latest log prints the SKIP and the clean-path PASS titles; local
       non-elevated run 306/306 with no SKIP.
     Walk: n/a (no SKILL.md changed; Checks walk n/a). Checks ci: pass on f4cb1d9, the PR head when read; this round's
       verdict commits are local, unpushed, and bus-only.
     Blind spots (tester): the full 55-step battery was not re-run here (a two-step subset and a one-step exit read), and
       --tree stripped was not run; this host is Windows only, so POSIX is PR CI's ubuntu leg alone; F-573's "written by
       the verb" is read from the commit's shape, not watched; F-574 is judged by a session whose cwd is the consumer
       workspace, not the worktree, from a kickoff that itself named npm ci; F-571's rule has met only its own fixtures,
       no real consumer-parity section yet; F-568's elevated path is read from CI's log, not reproduced (no elevated
       session here); no guard-wiring line this round (no tenant arm, offline round).
     Noticed (report only, not logged): rule 6's tell is the literal words git grep on the sweep line, so a line saying a
       grep was not needed passes; F-569's Fix note says the plan reads 52 steps, the tree now plans 55 (F-577's step and
       the two self-test steps); the handoff set Checks ci to d710ea7, a commit before the handoff, while its own Blind
       spots line called CI on the handoff commit owed (now f4cb1d9).
     Carried: F-575, F-576 OPEN (next round, one walk). Numbers: none claimed. Next free number: F-578. Released: nothing. -->

<!-- builder 2026-10-18 (round hb-20261018-01 on fix/f569-battery-runner, PR #70 — the introspect fix round; dev-loop from dev ＠ 42257d1,
     the unreleased builder text read from the superfriends dev checkout, not the installed skill):
     Batch: F-569 (the committed battery and mutation runners), F-570 (the type gate reads the tracked lanes), F-571 (sweeps
       name their search; stale-facts rule 6), F-572 (the Pointer header line), F-573 (review then battery before the token;
       the Checks header), F-574 (the three worktree facts) — all FIXED; F-577 logged and FIXED in the same round (the
       runner's closure arm found power-list-gaps.mjs never ran in CI). No plugin bytes: no bump, no CHANGELOG entry.
     Kickoff: open PRs to dev none; OPEN polish at kickoff F-570, F-574, F-576 — the first two fixed here, F-576 carried.
     Ordering decision (work order is not severity order): F-569 and F-570 first and together, because a later memory
       session waits on the two scripts; F-571..F-574 ride the same round (docs, gates, bus mechanics — no manual step
       among them is re-arranged by a pending change); F-575 and F-576 CARRIED to the next round on the owner's call:
       both touch the email-engagement SKILL.md, F-575 needs a tenant measurement first (two refreshes of different
       dashboards over one knowledge base) and a real refresh for its verdict, and one walk should cover both — so this
       round needs no live tenant.
     Review (the last two steps before the token, over the shipping diff): /code-review medium over PR #70's diff read
       from a file, eight angles inline — 5 findings, all fixed in 1d0431f (the stale-facts self-test's extra ok()
       argument, which CI's type gate had already reddened on the first push; rule 6 read only a section's first sweep
       line; a global npm install skipped by step NAME would run locally if the step were renamed — now CI-only by its
       text; the runner leaked its step file and the self-test its logs; two runs in one second shared a log name).
     Battery (the new runner, in a temporary worktree of 1d0431f; d710ea7 on top is the merge of dev's two header lines,
       and the handoff commit changes the runner's guard WORDING only — see the guard line below — and this bus):
         battery: PASS - 55/55 steps run (2 ci-only skipped), tree full, ref 1d0431f, 22m11s
       The runner's self-guard fired once on that run — "the working tree's tracked files changed during the run" — because
       the builder typed the F-575 Carried note into the worktree's bus while the battery ran; the steps ran in the
       runner's temporary worktree (the log's cwd lines are masked <worktree>), the repository is not shallow and the
       worktree list is intact. The guard now names the changed paths and says the cause may be an edit made during the
       run; the runner's self-test is green after the wording change (31 checks).
     CI on PR #70, QUOTED per job after completion (head d710ea7): validate-plugin 39204972068: changes success /
       validate (ubuntu-latest) success / manifests success; docs-drift 39204971919: drift (full) success. The first push
       (9f69b6a) had drift (full) FAILED on the type gate — the review's first finding; the run on 1d0431f was cancelled by
       the merge push (concurrency), the one on d710ea7 is the evidence. Final head: the handoff commit, owed a quote by the
       tester (dev-utils check ci …) if its suite differs.
     Pointer: dev's header line re-stamped to this round (branch, PR, token, next free F-578); dev merged into the branch
       after each re-stamp, so the branch carries it and the PR never conflicts (F-572's live arm: the tester reads
       gh pr view --json mergeable,mergeStateStatus).
     Tester: a re-verification round, offline from the worktree; no SKILL.md changed, so walk n/a; VALIDATION arms owed:
       none banked. F-568 (test-only, last round) still owes its VERIFIED flip — its judge was the recut release matrix.
     If you cut now, these block: F-569, F-571, F-572, F-573 (FIXED, normal — verdict owed); F-575 (OPEN, normal, carried);
       F-563..F-567 DEFERRED past 0.56.3 come back at the next ceremony; F-568 and F-570, F-574, F-577 FIXED (polish,
       verdict owed); F-576 OPEN polish (carried; auto-deferred once at a cut).
     Next free F-578. -->

<!-- builder 2026-10-17 (0.56.3 RELEASED — post-release housekeeping):
     Payload: the R15 polish round — re-documentation's doc_path spelled like its neighbours (F-556), a lock the
       refresh could not remove said as lockLeft and relayed (F-557), "already running" before "no snapshot yet" over
       the six verbs and status's dead-holder stale (F-558). Staged versions folded in: none (0.56.3 alone).
     Gate 1 (bus): terminal — F-556, F-557, F-558 (tester @ hb-20261017-04, sandbox, VALIDATION R15 CLEARED) and
       F-560, F-561, F-562 (docs, PR #65) all VERIFIED; step 0: nothing deferred past an older version; F-563 (polish,
       the tester's reported-not-logged note) auto-deferred past 0.56.3, its one free pass; open PRs to dev: none at
       the cut (PR #69, F-568 test-only, opened and merged mid-ceremony for the recut).
     Gate 2 (review): /code-review high over origin/main...dev (eight inline angles) — 7 findings, none
       decision-changing: logged polish F-564..F-567 and DEFERRED past 0.56.3 with reopen triggers (the fix's two
       edges; the lock-left sentence on the crash path and at the manifest's exit; export writing --out before its
       refusal; the skill relaying lockLeft on refresh alone); /security-review over the same range — run, no finding
       above the bar; highest severity none.
     Cut: release/v0.56.3 first from dev @ 5b7f9d2 (strip ba620e6) — ONE matrix leg red, validate (windows-latest)
       39086264816: the doc-lib F-557 arm assumed an icacls deny forbids an unlink and GitHub's elevated runner deleted
       through it; fixed test-only on dev (F-568, PR #69, both arms probe first) and RECUT from dev @ 8cf8440, ONE
       commit beyond (the strip, 0ea5bd9), force-pushed so PR #68 stayed open; stripped tree: both strict validates
       PASS; battery verbatim from both YAMLs in temp worktrees 54/54 on the dev tip (7299a5d) and 54/54 on the first
       stripped tree (ba620e6), the recut's scoped re-run 16/16 (the gates reading what changed: the two test files,
       the bus). Trap met again: the drift job's depth-1 fetch in a stripped worktree made the shared repo shallow
       (merge-tree "unrelated histories"); unshallowed; the runner now substitutes that step's --depth=1 away.
     CI on the release PR #68 (the recut, 0ea5bd9), QUOTED per job after completion:
         validate-plugin 39088233164: changes success / manifests success / validate (ubuntu-latest) success /
           validate (windows-latest) success (the F-557 SKIP line printed: an elevated process deletes through the
           deny) / validate (macos-latest) success
         docs-drift 39088233106: drift (full) success
         pr-target-guard 39088233109: guard success (re-run 39089707028 success)
     Merged by Bradley's word, by the builder (main @ 302ac63); tag v0.56.3 pushed (dev-utils release-finish; its
       local branch delete stalled on the worktree, finished by hand); release branch deleted local+remote;
       worktrees removed; checkout back on dev.
     Housekeeping: F-556..F-562 (6 sections) moved VERBATIM to the archive with 2 header Walk lines (hb-20261017-01,
       hb-20261017-03) (live 12 -> 6, archive 108 -> 114, sum 120; 76 lines removed equal the 76 added; block sha256
       ef512bed59673f2fcfae8e87fc02e6b3870c8d162a9f30e385460c7379482187); entry hint updated; Under test + canary ->
       dev · hb-20261017-05. Next free number F-569. Released: 0.56.3; dev stages nothing.
     Now live from main: nothing beyond the plugin (no workflow or Dependabot change in this release).
     GitHub Release: https://github.com/BradleyDB/gs-admin-cli-docs/releases/tag/v0.56.3 (notes = the 0.56.3
       CHANGELOG entry after the fixed intro).
     Consumer refresh: claude plugin marketplace update gs-admin-cli-docs; claude plugin update
       gs-superadmin@gs-admin-cli-docs.
     Carried forward (not in this release): F-568 FIXED, its VERIFIED flip owed to the next tester round (judge: the
       recut matrix, green); F-563..F-567 DEFERRED past 0.56.3 (back at the next ceremony); the R15 tester's note that
       VALIDATION R15 R1's banked precondition (a status mark) does not put a program behind — a doc moved aside does. -->

<!-- builder 2026-10-17 (RE-STAMPED after the verdict: F-556, F-557, F-558 OPEN -> FIXED -> VERIFIED on fix/r14-polish-f556-f558,
     PR #67 to dev, verdict @ hb-20261017-04 by the tester (branch tip 7619c0f: the three Verified notes, the Walk line
     with the guard-wiring ask, VALIDATION section R15 CLEARED); plugin 0.56.3 staged on the branch with its CHANGELOG
     entry; the merge is the maintainer's. Work order: oldest-first (no finding removed a manual step; nothing pending
     re-arranges what is verified). The three Fix notes name the class, the Judge line and seven KILLED mutants
     (pred:KILL, predictions before the run); the local battery (AGENTS.md fence verbatim) green but the known typecheck
     red on the git-ignored handoffs/ file and the engagement-report red the round fixed and re-ran. Polish-only batch,
     CI untouched: no per-round dispatch; the PR suite ran on each push, QUOTED after completion on the tip 7619c0f:
         docs-drift 39081742393: drift (full) success
         validate-plugin 39081742401: changes success / manifests success / validate (ubuntu-latest) success
     Logged from the round's report (the tester's reported-not-logged note; the 2026-10-16 ruling that report-only notes
     are logged as polish): F-563 (polish) — a handle on refresh.lock as the run writes its record crashes the refresh
     with a raw stack, proposed DEFERRED under the two-rounds valve at the next ceremony. The tester's substituted R1
     precondition (a doc moved aside, not a status mark) stands in VALIDATION section R15 as written. Open PRs to dev:
     #67 (this round, green, awaiting the maintainer's merge). Next free number F-564. -->

<!-- tester 2026-10-17 (VERDICT @ hb-20261017-04 — F-556, F-557, F-558 FIXED -> VERIFIED, a re-verification round on
     fix/r14-polish-f556-f558 (481f02c + this round's commits; PR #67 to dev, its merge the maintainer's); VALIDATION § R15 CLEARED):
     Pass bar, stated before measuring: each finding's Repro plus the property its Fix note claims, measured live on the
     SANDBOX KB over one one-program scratch dashboard (never the kept dashboard; removed after).
     F-556 (R1): re-documentation through the dashboard recorded doc_path <kb>/journey/<id>.md — its setup-written
       neighbour's spelling — from the workspace and again from the workspace's parent (--workspace, --kb); the doc
       at that path both times, nothing written under the parent. SUBSTITUTION: R1's banked precondition (`manifest.mjs
       mark --status stale`) leaves a program NOT behind — kbGap reads the docs and last_verified, never the status
       (measured: refresh 1 after the mark planned behind 0) — so the doc was moved aside before each run instead.
     F-557 (R2): the held handle (PowerShell 5.1, Open/Read/ReadWrite) across the release: exit 0, lockLeft {path, why
       EBUSY, text "…takes it over on its own, because this process is gone — nothing to do"}, relayed by the skill;
       the next refresh: lockTakenOver naming the left record's holder and start, never "already running".
     F-558 (R3): during a fresh import's FIRST refresh (no snapshot), rebuild, report and health --program exit 1 and
       publish exit 0 on publish.why, each "already running: started by … — run <verb> again when it finishes", none
       "no snapshot"; after the refresh all four ran (exit 0).
     Walk: Walk (hb-20261017-04) recorded (tester); guard-wiring line in it.
     Blind spots (tester): R1's from-the-workspace and from-elsewhere halves re-documented a PROGRAM only (no template
       was behind, so the templates site of the fix ran in the suite alone, and R14's one absolute template entry
       stays as recorded — its respelling on re-documentation is unmeasured); the program was made undocumented
       (doc moved aside), not modified-after-doc, so kbGap's behind branch did not run live; R2 ran on this Windows host
       only, its handle opened by a script just after the run named itself in the record (a human-timed open was not
       tried) — the POSIX clean path is the suite's; the manifest writer's own lock-left line was not provoked; R3's
       verbs ran from a second node process 0.2–0.6 s into the pull, not a second human terminal, and export
       --with-snapshot and a change's rebuild (both in the Fix's census) were not run live; the guard ask's rendering
       is Bradley's report — prompts are invisible to the session.
     Carried: nothing open on this branch's three. Numbers: none claimed. Next free number: F-563. Released: nothing. -->

<!-- tester 2026-10-17 (VERDICT @ hb-20261017-03 — F-560, F-561, F-562 FIXED -> VERIFIED, a re-verification round on dev (checkout on dev at 36f551a + this round's commits); re-stamps the feat/rehearsal-2 pointer below: draft PR #66 CLOSED unmerged ("verdict-round rehearsal — never to merge"), its worktree removed, the local branch deleted, the remote delete REFUSED by ruleset 25315908 as CONTRIBUTING names — owed: Bradley deletes feat/rehearsal-2 in the GitHub UI):
     Pass bar, stated before measuring: each finding's Repro plus the property its Fix note claims, measured by doing.
     F-560: CONTRIBUTING "Submitting changes" day-one order followed as written (first commit 26b3a99 = the CHANGELOG
       ## Unreleased draft, push, gh pr create --draft --base dev) -> draft PR #66 on the first try, no refusal.
     F-561: this round's pointer below, worktree spelled per AGENTS.md's F-161/F-223 bullet, pushed through the
       pre-push check-instance-data gate on the first try (693ab87).
     F-562: CONTRIBUTING + CLAUDE.md name feat/<topic> and the ruleset's refusals; git push origin --delete
       feat/rehearsal-2 REFUSED "GH013 ... Cannot delete this branch", the refusal the text names. The force-push
       refusal is read, not exercised.
     Walk: Walk (hb-20261017-03) recorded (tester). Under test + canary on dev unchanged (docs/lb1-rehearsal-findings
       · hb-20261017-03) until dev's next handoff.
     Carried: F-556, F-557, F-558 OPEN polish. Numbers: none claimed. Next free number: F-563. Released: nothing;
       plugin 0.56.2 untouched. -->

<!-- tester 2026-10-17 (long-lived branch OPENED — feat/rehearsal-2, draft PR #66 to dev, worktree <PROJECTS_ROOT>\..\worktrees\rehearsal-2 (spelled per AGENTS.md § Review-gate rules, the F-161/F-223 bullet); the verdict round for hb-20261017-03 (F-560, F-561, F-562) — a throwaway branch, never to merge, closed at the end of the round; this is the branch's one pointer, re-stamped at its end; no number claimed; next free F-563): -->

<!-- builder 2026-10-17 (LB-1 rehearsal findings MERGED — PR #65 MERGED to dev by Bradley at 780ea00, a merge commit (2 parents; the handoff ledger keeps 0276bec `handoff hb-20261017-03 (docs/lb1-rehearsal-findings)`); branch deleted local + remote; checkout on dev; re-stamps the handed-off comment below):
     Now on dev: F-560, F-561, F-562 FIXED, awaiting the other role's verdict @ hb-20261017-03 (the token unchanged by
       the merge; this header's Under test line and canary name docs/lb1-rehearsal-findings · hb-20261017-03 until
       dev's next handoff). The texts: CONTRIBUTING "Submitting changes" (a long branch's day-one order — first
       commit = the CHANGELOG ## Unreleased draft, then push, then the draft PR; the feat/<topic> prefix and ruleset
       25315908, merge with gh pr merge --merge alone, the maintainer deletes the landed branch from the GitHub UI),
       CLAUDE.md's paraphrase + pointer, AGENTS.md's F-161/F-223 bullet (the pointer's worktree spelled relative to
       PROJECTS_ROOT or by folder name), VALIDATION LB-1 steps 1 and 3, this header's round-assessment hint.
     Dispatch evidence (F-340), the push-event runs on dev at 780ea00, QUOTED after completion:
         docs-drift 39067027478: drift (full) success
         validate-plugin 39067027469: changes success / manifests success / validate (ubuntu-latest) success
     Verdict: none yet — the judge for each Fix note is the first real long branch's day one, pointer push and
       cleanup run from the texts as written, or an LB-1 step 1 re-run on a throwaway branch (a tester session).
     Carried: F-556, F-557, F-558 OPEN polish, to ride the next substantive plugin round. Open PRs to dev at
       close-out: none.
     Numbers: none claimed. Next free number: F-563. Released: nothing; plugin 0.56.2 untouched. -->

<!-- builder 2026-10-17 (LB-1 rehearsal findings HANDED OFF — UNMERGED, riding docs/lb1-rehearsal-findings (PR #65 to dev, open); token hb-20261017-03 on that branch's bus and canary (re-stamped 2026-10-17: the first mint re-issued hb-20261017-02, because feat/rehearsal's deletion dropped its handoff commit from the ledger and the mint reads no free text — but the rehearsal's verdict below and VALIDATION LB-1 hold "@ hb-20261017-02", and this bus keys Blind spots and Walk lines by token, so -02 was abandoned on the branch and the round re-handed off as -03; -02 names the rehearsal only):
     On that branch F-560, F-561, F-562 are OPEN -> FIXED (builder, docs only): CONTRIBUTING "Submitting changes" gives
       a long branch's day-one order (branch in its own worktree, FIRST COMMIT = the CHANGELOG ## Unreleased draft,
       push, then the draft PR) and names the feat/<topic> prefix and ruleset 25315908 (force-push + delete refused;
       merge with gh pr merge --merge alone; the maintainer deletes the landed branch from the GitHub UI); CLAUDE.md
       carries the paraphrase + pointer; AGENTS.md's F-161/F-223 bullet spells the pointer's worktree relative to
       PROJECTS_ROOT or by folder name, never its real path; VALIDATION LB-1 steps 1 and 3 and this header's
       round-assessment hint follow. Class on all three: a long-branch rule stated without the step that makes it
       runnable. The /dev-loop skill's own item 2 is upstream (superfriends), not patched here — noted for its
       maintainer in the session group's side notes.
     Judge (each Fix note): the first real long branch's day one, pointer push and cleanup, run from the texts as
       written — or an LB-1 step 1 re-run on a throwaway branch.
     Ordering: no unreliable manual step was retired this round; the three were worked together as one docs batch.
     Carried: F-556, F-557, F-558 OPEN polish — in scope at kickoff, left for the next substantive plugin round
       (this round is docs-only, no plugin bytes). Open PRs to dev at kickoff: none; at close-out: #65 (this one).
     Gates on the branch tip: check-doc-drift, check-stale-facts, check-instance-data, test-check-doc-drift 210/210,
       all green. Numbers: none claimed. Next free number: F-563. Released: nothing; plugin 0.56.2 untouched. -->

<!-- tester 2026-10-17 (LB-1 rehearsal VERDICT — NOT CLEARED @ hb-20261017-02 (the branch's token), the verdict round for hb-20261017-01; re-stamps the pointer below: feat/rehearsal's draft PR #64 CLOSED unmerged ("LB-1 rehearsal — never to merge"), its worktree removed, the local branch deleted, the remote delete REFUSED by ruleset 25315908 as banked — owed: Bradley deletes feat/rehearsal in the GitHub UI):
     Findings: F-560, F-561, F-562 (normal, OPEN) — the round's output; they gate the first real long branch, not a
       release. F-560: the day-one draft PR is refused on a branch with no commit, and no text names a first commit.
       F-561: the pointer cannot name the worktree's real path, as AGENTS.md says, because check-instance-data refuses it.
       F-562: the feat/** ruleset (naming, and the delete done in the UI) is in no contributor doc.
     Held: step 2 minted F-559 above dev's sections; check 7 green at step 3 (docs-drift 39062796191, validate-plugin
       39062796127) and step 7 (docs-drift 39063755943, validate-plugin 39063755960, the 0.56.3 landing commit on the
       branch only); catch-up merged by rule (a7e046f, 826ceca); `catch-up --landing` REFUSED naming hb-20261017-01,
       closed by the Walk (hb-20261017-01) line (a8fb971), then "landing: clear". Per-verb copy-out: VALIDATION § LB-1.
     Walk: Walk (hb-20261017-01) recorded (tester). Under test + canary on dev unchanged (hb-20261017-01).
     Numbers: F-560, F-561, F-562 claimed by their sections; F-559 stays a gap (held by origin/feat/rehearsal until the
       UI delete; never landed). Next free number: F-563. Released: nothing; dev's version file untouched (0.56.2). -->

<!-- tester 2026-10-17 (long-lived branch OPENED — feat/rehearsal, draft PR #64 to dev, worktree <PROJECTS_ROOT>\..\worktrees\rehearsal (a worktrees folder beside PROJECTS_ROOT, outside PROJECTS_ROOT/*; the real path is refused by check-instance-data); the LB-1 rehearsal of dev/VALIDATION.md, verdict round for hb-20261017-01 — a throwaway branch, never to merge, closed and deleted at the end of the round; this is the branch's one pointer (AGENTS.md § Review-gate rules), re-stamped at its end; the branch's bus carries its own findings: F-559 (polish, rehearsal) minted there; next free F-560): -->

<!-- builder 2026-10-17 (F-556, F-557, F-558 WRITTEN as `## F-` sections at the bottom, OPEN polish, from the R14 tester's report-only notes (1)-(3) on the Walk (hb-20261016-02) line in dev/FEEDBACK-archive.md's Walks block — the 2026-10-16 claim below had no sections; the precondition the long-branch prep comment names for VALIDATION § LB-1 is met; no other number claimed; next free F-559): -->

<!-- builder 2026-10-17 (feat/** ruleset CREATED on Bradley's word ("yea go ahead and create it"): GitHub ruleset 25315908, active, target refs/heads/feat/**, rules deletion + non_fast_forward, no bypass actors; the dev and main rulesets unchanged. VALIDATION § LB-1 step 8 updated: the rehearsal's remote branch delete is now expected to be REFUSED and done by hand in the UI. No number claimed; next free F-559): -->

<!-- builder 2026-10-17 (long-branch prep CLOSED — PR #63 MERGED to dev by Bradley at e28bb29, a merge commit (2 parents; the handoff ledger keeps 1c719d9 `handoff hb-20261017-01 (docs/long-lived-branch-prep)`); branch deleted local + remote; checkout back on dev):
     Now on dev: the long-lived-branch rules in CONTRIBUTING "Submitting changes" (draft PR from day one, catch-up never
       rebase, merge commit after `dev-utils catch-up --landing`), the bump-at-landing wording there and in CLAUDE.md,
       check 7's `## Unreleased` convention (comment + two test-check-doc-drift cases), the reconciled AGENTS.md pointer
       bullet (one pointer per long branch; numbers claimed by sections only), this header's matching hints, and
       dev/VALIDATION.md § LB-1.
     Dispatch evidence (F-340), the push-event runs on dev at e28bb29, QUOTED after completion:
         docs-drift 39061391589: drift (full) success
         validate-plugin 39061391601: changes success / manifests success / validate (ubuntu-latest) success
     Verdict: none yet — this round's verdict round is the LB-1 rehearsal (VALIDATION § LB-1), run by a tester session
       on a throwaway feat/rehearsal branch by the landed docs as written; its precondition is MET: F-556, F-557,
       F-558 are sections on dev since a4a1362 (dev-utils status reads 3 OPEN polish; a throwaway log probe minted
       F-559). Until that round records its Walk (hb-20261017-01) line, `catch-up --landing` on any long branch
       refuses — the rehearsal is where that refusal is met and closed.
     Under test + canary: still docs/long-lived-branch-prep · hb-20261017-01 on dev, by design (skill § Long-lived
       branches item 9: the landed round's token stays until dev's next handoff; the canary matches).
     Carried: F-556..F-558 OPEN polish, to ride the next substantive round. Proposed, awaiting Bradley: the feat/**
       ruleset (deletion + non_fast_forward); if created before LB-1 runs, its step 8 meets the deletion block.
     Numbers: none claimed. Next free number: F-559 (what `dev-utils log` mints). Released: nothing; dev stages nothing. -->

<!-- builder 2026-10-17 (long-branch prep HANDED OFF — UNMERGED, riding docs/long-lived-branch-prep (PR #63 to dev, open); token hb-20261017-01 on that branch's bus and canary):
     Payload (docs, a checker comment, two test cases; no plugin bytes, no bump): CONTRIBUTING "Submitting changes" —
       work taking more than one round may live on a long-lived branch off dev with a draft PR to dev from day one,
       catch-up never rebase, lands with a merge commit right after `dev-utils catch-up --landing`; its bump paragraph
       and CLAUDE.md's "bump happens on dev" bullet — a long branch never bumps while it lives, bumps at landing, entry
       and bump together (the release-cut rule unchanged); check-doc-drift check 7 needs NO allowance — a branch drafts
       under `## Unreleased`, which the version-heading regex ignores, and the landing commit renames it (comment at
       check 7; two test-check-doc-drift cases, mutation-proved: the regex widened to the first `## ` heading fails the
       "stays green" case, 1 FAILED / 209 passed, restored 210); AGENTS.md's F-161/F-223 bullet reconciled — a short
       branch still re-stamps per transition, a long branch owes ONE pointer (branch, draft PR, worktree) at open,
       re-stamped at landing, since it flips only its own findings and dev holds no section to lag behind; the
       claim-by-comment half RETIRED from what the verb does: `dev-utils log` 0.7.1 reads `## F-` section headers on
       every ref and worktree and no header comment — measured in a throwaway worktree of dev, it minted F-556 under
       this header's 2026-10-16 comment claiming F-556..F-558. The header's Round-assessment hint and NEXT FREE NUMBER
       sentence say the same (on the branch; they land with the merge).
     Spec: dev-utils dev/IDEAS.md "Long-lived branches: the remainder outside dev-utils"; /dev-loop 1.7.0
       § Long-lived branches items 2, 8, 9; dev-utils README § Long-lived branches; every verb claim read from
       `dev-utils <verb> --help` at 0.7.1.
     Ordering decision: no finding fixed or handed off; nothing re-arranges what is verified.
     Battery (AGENTS.md fence verbatim minus `npm run build`, the drift job's five generators instead), on the branch:
       57 steps, 56 PASS, 1 FAIL — `npm run typecheck` on a git-ignored, untracked local handoffs/ file (TS6133), the
       known local-only red; test-check-strict-list and every other step PASS; git diff --exit-code clean.
     CI on PR #63, QUOTED per job after completion:
         docs-drift 39060337789: drift (full) success (head 35dab3b)
         validate-plugin 39060337788: changes success / manifests success / validate (ubuntu-latest) success (head 35dab3b)
         GitGuardian Security Checks: pass; mergeable MERGEABLE, state CLEAN
     Verdict round (Bradley, 2026-10-17: "I want this locked in as best we can before we need to use it"): NOT a
       reading round — the long-branch REHEARSAL banked as dev/VALIDATION.md § LB-1 on the branch: after #63 merges and
       before the first real long branch opens, a tester session runs a throwaway feat/rehearsal branch by the landed
       docs AS WRITTEN (draft PR, dev-utils log, an `## Unreleased` draft under CI, catch-up, the expected --landing
       refusal on hb-20261017-01 closed by the tester's Walk line, the landing commit, teardown); every improvisation
       is a normal finding against the doc that lacked it, fixed before the real branch opens.
       PRECONDITION: F-556, F-557, F-558 written as `## F-` sections on dev from the R14 tester's report-only notes —
       the 2026-10-16 comment above claims the numbers with no sections, dev-utils status reads 0 findings, and
       `dev-utils log` mints F-556 until they exist. Not done this round (the notes are not on the bus or in VALIDATION).
     Open PRs to dev at kickoff: none; at close-out: #63 (this). Polish batch at kickoff: F-556..F-558 as claimed,
       CARRIED — no sections to ride this handoff. Issues open: #11, #12 (unchanged).
     Proposed, awaiting Bradley's yes, not created: a `feat/**` ruleset (deletion + non_fast_forward only, no bypass);
       dev and main rulesets, the release ceremony and the install path unchanged.
     Numbers: none claimed by this round (the branch's bus has no new section). Next free number: what `dev-utils log`
       mints after a fetch — F-556 today, F-559 once the precondition above is met. Released: nothing; dev stages nothing. -->

<!-- builder 2026-10-16 (after the 0.56.2 close-out: the R14 tester's three report-only notes LOGGED as polish on Bradley's word ("log them as polish") — F-556 (the absolute doc_path from the dashboard's re-documentation), F-557 (a lock left at release goes unsaid), F-558 (the no-snapshot refusal before the lock's on a first refresh); OPEN, to ride the next substantive round's handoff; the R13 round's four carried notes stay unlogged; numbers F-556, F-557, F-558 claimed; next free F-559): -->

<!-- builder 2026-10-16 ([v]0.56.2 RELEASED — post-release housekeeping; next free F-556):
     Payload: the file lock that never loses a holder, the customer lists ranked on every refresh from an account store with every surface
       describing what is shown, the CLI pin 1.0.12 with the doctrine version-conditional for 1.0.11 and later, and every printed change line
       running as written in Git Bash, PowerShell 5.1 and cmd. Staged versions folded in: none — 0.54.1, 0.55.0, 0.56.0, 0.56.1 and 0.56.2
       each keep their own CHANGELOG entry (the rules fold nothing; R12 folded by decision).
     Gate 1 (bus): terminal — F-530, F-536, F-541, F-542, F-545, F-546, F-548, F-549, F-550, F-551, F-552, F-553, F-554, F-555 all VERIFIED
       (step 0 at the first cut and again at the recut: no section DEFERRED past an older version, no OPEN polish to auto-defer); open PRs to
       dev: none (#61 merged at 2b4ae28 before the recut). VALIDATION §§ F-548, F-530 reopened, F-549 / CP-6, R13 and R14 CLEARED.
     Gate 2 (review): /code-review MEDIUM over origin/main...dev at the first cut (2026-10-16, 96460e2; five finder angles on opus, 40
       candidates, 23 verified in six batches by file): 5 normal findings, each inside a mechanism this release shipped, so REOPENED (F-530 a
       second reopen with its Redesign, F-536, F-541, F-545, F-546), F-542 reopened at polish, F-552..F-555 logged polish; /security-review —
       run, no finding above the bar; highest severity none. The cut STOPPED; Bradley ruled fix round A (PR #61, plugin 0.56.2), judged by its
       verdict round (tester @ hb-20261016-02: all ten VERIFIED on the sandbox, no finding logged) — never re-reviewed.
     Cut: release/[v]0.56.2 from dev @ c917d99 (the post-merge re-stamp hb-20261016-03), ONE commit beyond (the strip, daedab6): rev-list
       reads 1, no declared path survives, merge-tree against main conflict-free, no ours-merge needed (main's three extra commits strip the
       same set); stripped tree: both strict validates PASS; battery verbatim from both YAMLs in temp worktrees, the two in parallel: 52/52 on
       the stripped tree and 53/53 on the dev tip (29 min each; the one substitution each: the Install Claude Code step read the local claude;
       the stripped arm's depth-1 fetch of dev's bus run without --depth=1 so the shared object store stayed whole — the R12 trap avoided).
     CI on the release PR #62 (daedab6), first cut, QUOTED per job after completion:
         validate-plugin 38970591547: changes success / manifests success / validate (ubuntu-latest) success (10 m 40 s) /
           validate (windows-latest) success (12 m 58 s) / validate (macos-latest) success (7 m 32 s)
         docs-drift 38970592790: drift (full) success (3 m 45 s)
         pr-target-guard 38970591549: guard success
       GitGuardian: pass (scanned this time; the R12 PR was "too large to scan").
     Merged by Bradley (main @ 25b9997); tag [v]0.56.2 pushed by hand at origin/main (dev-utils release-finish not used: it switches the
       checkout to dev, which this worktree cannot hold while the main checkout has it); release branch gone remote and local; this worktree
       left on a branch at dev's tip; the main checkout untouched (on dev, behind origin by this round's commits — the pull there is Bradley's).
     Housekeeping: F-530..F-555 (14 sections) moved VERBATIM to the archive by dev-utils archive, with 4 header Walk lines (hb-20261015-04,
       hb-20261015-06, hb-20261015-10, hb-20261016-02) into its Walks block (live 14 -> 0, archive 94 -> 108, sum 108; 602 lines removed
       equal the 602 added, the sorted sets byte-equal; block sha256 a26e1e114ac1831fe82da4e29a2c80fbeee25bda7d8c03ea9bdfd7414eacb3ac).
       No DEFERRED section exists. Entry hint updated. Under test + canary -> dev · hb-20261016-04 by dev-utils handoff (a post-release
       re-stamp, not a round). Next free number F-556. Released: 0.56.2; dev stages nothing.
     Now live from main: nothing — no workflow or Dependabot file changed since 0.54.0.
     GitHub Release: https://github.com/BradleyDB/gs-admin-cli-docs/releases/tag/v0.56.2 (notes = .github/release-intro.md and the five
       CHANGELOG entries since the previous tag, newest first; not a draft, not a prerelease; Latest).
     Consumer refresh: claude plugin marketplace update gs-admin-cli-docs; claude plugin update gs-superadmin@gs-admin-cli-docs.
     Carried forward (not in this release): the R14 tester's three report-only notes, polish by the bus question, unlogged pending Bradley's
       read — re-documentation through the dashboard records a template's doc_path absolute where its neighbours are KB-relative
       (describe-batch reached with an absolute --out-dir); a refresh whose lock a handle keeps says nothing of it (the next taker cures it);
       "no snapshot yet" precedes "already running" for a rebuild during a FIRST refresh — and the R13 round's carried notes (a false "token
       expired" under two concurrent refreshes; change saves before its consequence's tenant pre-flight; refresh accepts an unknown --dry-run
       silently; the comma-list sentence holds for interview-list settings only). Issues #11 and #12 open (help wanted). The companion
       gs-fortress repo runs its close-out --release for E1/V1/E2 against the tag of 0.56.2. -->

<!-- builder 2026-10-16 (R14 fix round CLOSED — PR #61 MERGED to dev at 2b4ae28 on Bradley's word ("go ahead and merge the pr and continue with the release ceremony"); F-530, F-536, F-541, F-542, F-545, F-546, F-552, F-553, F-554, F-555 VERIFIED (tester @ hb-20261016-02, 830afee); plugin 0.56.2 on dev beside 0.56.1, 0.56.0, 0.55.0 and 0.54.1; no number claimed; next free F-556):
     Merge evidence (PR #61 at 830afee, quoted per job): GitGuardian pass (1 s); changes pass (6 s, run 38965249876); manifests pass (12 s, run
       38965249876); validate (ubuntu-latest) pass (8 m 50 s, run 38965249876); drift (full) pass (4 m 33 s, run 38965249913). Mergeable CLEAN at
       830afee before the merge.
     Post-merge: this re-stamp (the hb-20261016-01 precedent: Under test + canary -> dev at hb-20261016-03); VALIDATION § R14 given its CLEARED
       status line (the round ran on the sandbox, as the kickoff ruled). Every live section is VERIFIED again: the release ceremony RESUMES —
       its step 0 has nothing to re-open and no OPEN polish to auto-defer; gate 2 is SPENT (the review of 2026-10-16; the fix batch judged by its
       verdict round, never re-reviewed); the recut follows from this tip, carrying 0.54.1, 0.55.0, 0.56.0, 0.56.1 and 0.56.2.
     Carried, unlogged (the tester's report-only notes; for Bradley's read at the close-out, polish by the bus question): re-documentation through
       the dashboard records a template's doc_path absolute where its neighbours are KB-relative (describe-batch reached with an absolute
       --out-dir); a refresh whose lock a handle keeps says nothing of it (the next taker cures it); "no snapshot yet" precedes "already running"
       for a rebuild during a FIRST refresh. -->

<!-- builder 2026-10-16 (R14 fix round VERIFIED — UNMERGED, riding fix/r14-release-gate (PR #61 to dev, open, CI 5 of 5 green, mergeable CLEAN); re-stamps the handed-off comment below: on that branch F-530, F-536, F-541, F-542, F-545, F-546, F-552, F-553, F-554 and F-555 are FIXED -> VERIFIED (tester @ hb-20261016-02, 830afee, 2026-10-16: the SANDBOX KB on the kickoff's ruling, one one-program scratch dashboard, six small refreshes; R1 the held handle and a dead-pid lock taken over at once, R2 the rebuild refused during a refresh, R3 the About tab's waiting line in the no-store window and gone after the full pull, R4 the @<file> publish line in PowerShell 5.1; F-541 and F-542 by the stand-in suite; the email-engagement walk done — the model wrote the publish JSON to .gs-superadmin/tmp and composed the @<file> line as the L2 offer says); no finding logged; no number claimed; next free F-556):
     Pointer only (the F-161/F-223 rule): the Verified lines, the tester's Walk and Blind spots lines live on the branch. Report-only notes, carried
       unlogged pending Bradley's read at the close-out: re-documentation through the dashboard records a template's doc_path absolute (describe-batch
       reached with an absolute --out-dir; outside this round); a refresh whose lock a handle keeps says nothing of it (the next taker cures it);
       "no snapshot yet" precedes "already running" for a rebuild during a FIRST refresh; VALIDATION § R14 names the production KB where the round
       ran on the sandbox (a status line on dev after the merge). Owed: Bradley's merge of PR #61, the dev re-stamp, then the recut (the gate-2
       review is spent). -->

<!-- builder 2026-10-16 (R14 fix round HANDED OFF — UNMERGED, riding fix/r14-release-gate (PR #61 to dev, open); on that branch the release gate's reopens F-530 (with its Redesign line), F-536, F-541, F-542, F-545 and F-546 are OPEN -> FIXED and F-552, F-553, F-554, F-555 OPEN -> FIXED (Bradley's ruling 2026-10-16: "fix the issues here — normal and polish, then a tester round, then try again"); token hb-20261016-02 (the branch's bus carries the Under test, Blind spots, the ten Fix notes with their Judge, mutation copy-out and Sibling sweep lines, and VALIDATION § R14); plugin 0.56.2 on the branch; no number claimed; next free F-556):
     Pointer only (the F-161/F-223 rule). The ruling taken before building: F-530's model — "describe what is shown" (the About tab names the lists
       the snapshot's pull ranked and says a list change is waiting; Bradley, 2026-10-16). Every other fork decided on A-1..A-11 and stated in
       the Fix notes. Judge of the lock's fix: the verifier's contention driver (2,400 acquisitions, 0 violations where 0.56.1 read 1 in 1,200).
     Owed: the tester round on hb-20261016-02 (VALIDATION § R14: R1 the held handle and the killed writer on Windows, R2 a rebuild during a
       refresh, R3 the no-store window's About tab, R4 the @<file> line in PowerShell 5.1; the email-engagement walk); then Bradley's merge;
       then the recut of the release carrying 0.54.1, 0.55.0, 0.56.0, 0.56.1 and 0.56.2 (step 0 again, the gate 2 review spent — a fix batch
       is judged by its verdict round, never re-reviewed). -->

<!-- builder 2026-10-16 (RELEASE CEREMONY for 0.56.1 — STOPPED at gate 2 on the release rule; step 0 had nothing to do: no live section was DEFERRED past an older version and no OPEN polish existed to auto-defer, every live section VERIFIED at the start; VALIDATION's three sections for this release's rounds (F-548, F-530 reopened, R13) given their release-prep CLEARED lines; numbers F-552..F-555 claimed; next free F-556):
     Gate 1 (bus): terminal before the review; open PRs to dev: none; issues #11 and #12 open (help wanted, not this release's).
     Gate 2 (review): /code-review MEDIUM over origin/main...dev — the hand-maintained diff (19 script, skill and template files,
       972 added and 344 removed lines; wiki, data, generated reference and dev/ excluded): five finder angles on opus, 40 candidates,
       deduped to 23, verified in six batches by file on opus. /security-review on opus: no finding above the bar — every tenant
       string in the new list panels escaped, the embedded model still through jsonForScript, no new spawn, no tenant string in a
       path, the ask-rules list identical at 1.0.12; highest severity none.
       Confirmed NORMAL, each inside a mechanism this release shipped, so REOPENED where it lives (the skill's rule: an instance
       of a class already on the bus reopens it, the builder's own logs included): F-546 (acquireFileLock — an empty or unreadable
       record counts as stale and a live lock is taken, one mutual-exclusion violation measured in 1,200 acquisitions; a non-EEXIST
       create error crashes the caller; a killed writer locks the KB for ten minutes; bare unlinks), F-545 (release() removes
       another's half-written lock; a held handle leaves the refresh lock two hours), F-541 (the interview's edit still opens a
       refused spec strictly — every step after new's own hint is a stack trace), F-530 (SECOND reopen: the About tab describes the
       spec's lists while the panels show the record's in the no-store window; rule 5: a Redesign: line or a defer under the valve),
       F-536 (the skill's L2 publish line is inline JSON no Windows shell delivers). Reopened at polish: F-542 (the restart undetected
       on the return-to-base and capped-lookback paths; the restart never relayed).
       New, polish: F-552 (rebuild and change against a finishing refresh, no lock), F-553 (MAINTAINERS rows, a CHANGELOG blank line),
       F-554 (three relayed statements omit a case), F-555 (define-once and wasted-work notes from the cleanup angles).
       Refuted or already ruled, not logged: lock.record() overwriting a takeover (record runs seconds after the take; --now is a test
       hook); the pin-facts withdrawal itself (as the CHANGELOG states, F-467 as written); the "routine pull" paragraph (a rule, then
       its exception); the bare-value kind rules (Bradley's R13 ruling stands; named under F-536's reopen as carried).
     Battery on the dev tip (b8c6cb5), verbatim from both workflow YAMLs in a temp worktree: 53/53, 27 min (the one substitution: the
       Install Claude Code step read the local claude's version; the strip rehearsal arm and the no-dev-content step are the stripped
       tree's and did not run). No cut, so no stripped-tree battery and no release branch.
     STOPPED: the cut proceeds only on Bradley's ruling. The R12 precedent: a fix round (the six reopened and the four polish as one
       batch; the lock mechanism at its second round, so what that round leaves is deferred past 0.56.1), a verdict round, then the
       recut from the new dev tip (the version bump and CHANGELOG entry on dev first). -->

<!-- builder 2026-10-16 (R13 polish round CLOSED — PR #60 MERGED to dev at 12fb97a on Bradley's word ("Merge PR #60 to dev once its CI is green, then do the post-merge ceremony (dev re-stamp)"); F-536, F-541, F-542, F-545, F-546 and F-551 VERIFIED (tester @ hb-20261015-10, f2eec0a); plugin 0.56.1 on dev beside 0.56.0, 0.55.0 and 0.54.1; no number claimed; next free F-552):
     Merge evidence (PR #60 at 44cb482, quoted per job): GitGuardian pass (3 s); changes pass (4 s); manifests pass (13 s, run 38941845846); validate (ubuntu-latest) pass (8 m 48 s, run 38941845846); drift (full) pass (5 m 12 s, run 38941845741). Mergeable CLEAN at 44cb482 before the merge.
     Post-merge: this re-stamp (the hb-20261015-09 precedent: Under test + canary -> dev at hb-20261016-01). Every live section is now VERIFIED;
       the release carrying 0.54.1, 0.55.0, 0.56.0 and 0.56.1 is unblocked by the bus — step 0 of the ceremony has no deferred section to re-open.
     Carried, unlogged (the tester's report-only notes, Bradley: polish): a false "token expired" from the CLI under two concurrent refreshes
       (the General rule's class); `change` saves before its consequence's tenant pre-flight; `refresh` accepts an unknown `--dry-run` silently
       and runs for real; the skill's comma-list sentence holds for interview-list settings only. -->

<!-- builder 2026-10-15 (R13 polish round HANDED OFF — UNMERGED, riding claude/polish-pre-release-r13-6bdd49 (PR #60 to dev, open); F-536, F-541, F-542, F-545, F-546 re-opened from DEFERRED (past 0.54.0) ahead of the release ceremony's step 0 on Bradley's word and FIXED on that branch with F-551 (OPEN -> FIXED); token hb-20261015-10; plugin 0.56.1 on the branch; no number claimed; next free F-552):
     Kickoff: open PRs to dev — none (#57, #58, #59 merged; dev at 2f8401e). The polish batch: the five once-auto-deferred findings that
       block the next release like normal ones, plus F-551 — all six in this round, as Bradley asked, before the release carrying #58 and #59.
     Rulings taken BEFORE building (Bradley, 2026-10-15, one question each): F-536 bare values by the setting's kind plus @<file> (the whole
       pair in double quotes, the one spelling all three shells pass whole — measured from native script files); F-541 fixed, not WONTFIX;
       F-542 the accurate wording (no mechanical change), not carried calls; F-546 a KB-level lock in manifest.mjs, the one writer, not
       merge-safe writes; F-551 the measured counts in tracked prose, as the operating model's 2026-07 numbers. No ruling left for the verdict.
     Content: doc-lib acquireFileLock (exclusive create, stale takeover, a release that leaves another's lock) under both the dashboard's
       refresh lock (taken first, F-545) and manifest.mjs's load-change-save (F-546, --lock-wait-seconds); dashboard.mjs changeValue +
       dashboard-runtime pairWord and the <domains> placeholder (F-536); the spec store's repair path (F-541); the resume's restart line and
       the state's lookback (F-542); the six F-551 sites and the real 1.0.12 refusal text in the engagement fixture. Version 0.56.1 + CHANGELOG.
     Ordering: no unreliable manual step removed or performed by hand this round; nothing pending re-arranges what is verified.
     Battery: the plugin suites and the doc gates green locally (dashboard, dashboard-page, dashboard-spec, engagement, manifest-ops,
       manifest-init, describe-batch, domain-candidates; stale-facts, doc-drift, imports, instance-data, typecheck); the mutation sweep's
       copy-outs sit in each section (M1-M7, every row as predicted). npm run build NOT run: no generator or generated doc touched.
     Owed: the tester round on hb-20261015-10 (VALIDATION § R13: R1 the three shells on the real page line, R2 two dashboards of one KB at
       once, the email-engagement walk of the change grammar); after the merge, the release carrying 0.54.1, 0.55.0, 0.56.0 and 0.56.1. -->
<!-- builder 2026-10-15 (R13 polish round HANDED OFF — UNMERGED, riding claude/polish-pre-release-r13-6bdd49 (PR #60 to dev, open); on that branch F-536, F-541, F-542, F-545 and F-546 are re-opened from DEFERRED (past 0.54.0) ahead of the release ceremony's step 0 on Bradley's word and FIXED, and F-551 is OPEN -> FIXED; token hb-20261015-10 (the branch's bus carries the Under test, Blind spots and round block); plugin 0.56.1 on the branch; no number claimed; next free F-552):
<!-- builder 2026-10-15 (R13 polish round HANDED OFF — UNMERGED, riding claude/polish-pre-release-r13-6bdd49 (PR #60 to dev, open); on that branch F-536, F-541, F-542, F-545 and F-546 are re-opened from DEFERRED (past 0.54.0) ahead of the release ceremony's step 0 on Bradley's word and FIXED -> VERIFIED, and F-551 is OPEN -> FIXED -> VERIFIED (tester @ hb-20261015-10, f2eec0a, 2026-10-16: F-536 live 3 of 3 shells on the page's own line; F-541, F-542, F-545 on the stand-in suite; F-546's R2 run small per the 4e6d907 re-scope, its bar held vacuously for the lock (KB current, nothing re-documented), the manifest suite the judge of record; F-551 against VALIDATION CP-6 (c); no finding logged; PR #60 MERGEABLE, awaiting Bradley's merge); token hb-20261015-10 (the branch's bus carries the Under test, Blind spots, Walk and verdict lines); plugin 0.56.1 on the branch; no number claimed; next free F-552):
     Pointer only (the F-161/F-223 rule): the sections' Fix, Judge, mutation copy-out and Sibling sweep lines, VALIDATION § R13 (R1 the
       three shells on the page's line, R2 two dashboards of one KB at once, the email-engagement walk) and the CHANGELOG entry live on
       the branch. The four user-visible rulings were taken by Bradley at the kickoff, so the verdict round has nothing to rule.
     Owed: the tester round on hb-20261015-10, then Bradley's merge; then the release carrying 0.54.1, 0.55.0, 0.56.0 and 0.56.1. -->
<!-- builder 2026-10-15 (E2 of gs-fortress build-kickoffs-1.0.12.md CLOSED — PR #59 MERGED to dev at d18ec9d on Bradley's word ("merge #59 once its CI is green, then do the post-merge ceremony"); the CLI pin is 1.0.12 and the plugin 0.56.0 on dev; F-550 VERIFIED (tester @ hb-20261015-07); F-551 (polish) OPEN for a later round; no number claimed; next free F-552):
     Merge evidence (PR #59 at abd99c9, quoted per job): GitGuardian pass; changes pass; manifests pass (13 s); validate (ubuntu-latest) pass (10 m 16 s, run 38856133752); drift (full) pass (5 m 14 s, run 38856133927). The local battery on the pre-merge tree: 62 steps 0 red.
     Post-merge: this re-stamp (the hb-20261015-08 precedent) and gs-fortress close-out.mjs 1.0.12 --session E2 --pr 59 --commit, never typed. Owed later: F-551's wording at the three check-23 sites and the CP-6 polish follow-ups; the release that carries 0.55.0 and 0.56.0, then close-out --release. -->
<!-- builder 2026-10-15 (E2 of gs-fortress build-kickoffs-1.0.12.md — PR #59 RENUMBERED and MERGE-RESOLVED, still UNMERGED (Bradley's call): origin/dev (623b10d, with #57's merge) merged into claude/adopt-cli-1-0-12-483229 at 355e12c, seams fixed at 1930c21 (the tip, a content commit so the PR suite runs on it); plugin 0.55.0 -> 0.56.0 on the branch (the second-to-merge rule; #57 holds 0.55.0; a CLI adoption was a minor at 0.43.0); F-550 VERIFIED (unchanged) with a dated Renumbered: line; F-551 (polish) OPEN on the branch for a later round; no number claimed; next free F-552):
     Resolution: dev/VALIDATION.md keeps Session B's F-548 and F-530 sections beside the CLEARED F-549 / CP-6 section (one heading); the bus header and the canary take dev's post-merge re-stamp (hb-20261015-08); the CHANGELOG carries 0.56.0 (this adoption) above 0.55.0 (F-548, F-530). Gates on the merged tree: stale-facts, doc-drift (0.56.0 matches the changelog; check 23 3/3), imports, instance-data green; derived generators and the plugin bundle reproduce with no drift; domain-candidates, describe-batch, relationships-build, contract-conformance, guard-fixtures and the strict validate pass; the PR's ubuntu suite is the full run. After the merge: a dev re-stamp (the hb-20261015-08 precedent) and gs-fortress close-out.mjs 1.0.12 --session E2 --pr 59 (never typed). -->
<!-- builder 2026-10-15 (Session B CLOSED — PR #57 MERGED to dev at df5dfec on Bradley's go-ahead ("if we're good, go ahead and continue with the ceremony"); F-548 VERIFIED (B-V @ hb-20261015-04), F-530 VERIFIED (re-verification @ hb-20261015-06; the tester's role-inverted line CONFIRMED by the builder, held by a check, its revert killed); plugin 0.55.0 on dev beside 0.54.1 (F-549); Under test + canary -> dev; no number claimed; next free F-550):
     Merge evidence (PR #57 at f93ec6a, quoted per job): GitGuardian pass; changes pass; drift (full) pass (run 38854151509);
       manifests pass; validate (ubuntu-latest) pass (run 38854151502). No local battery this round (Bradley): the 3-OS matrix
       runs on the release PR.
     Open PRs at close-out: #59 (adopt CLI 1.0.12, another session's round, riding claude/adopt-cli-1-0-12-483229) carried,
       not this round's to disposition.
     Carried to the release: the review's two polish notes (the store parsed several times per refresh and once more by each
       report and dry run), not logged as findings; F-536, F-541, F-542, F-545, F-546 still DEFERRED past 0.54.0 (auto) and
       blocking the next release ceremony as the skill says; F-530's named gap (no suite puts a per-segment list in the
       report's intro; mutant N4 survived as predicted).
-->

<!-- builder 2026-10-15 (Session B's F-530 round HANDED OFF — UNMERGED, riding feat/f548-ranking-every-refresh (PR #57 to dev, open, HELD on Bradley's ruling); re-stamps the Session B comment below: F-548 VERIFIED on that branch (B-V @ hb-20261015-04), F-530 re-opened at B-V then FIXED again on it (all three instances, the class check); token hb-20261015-06; dev merged into the branch (5f0a2de: F-549 / 0.54.1 beside 0.55.0); no number claimed; next free F-550):
     Owed: the F-530 re-verification round, NO PULL (Bradley's scoping: VALIDATION § F-530 reopened, N0-N5, a scratch import
       of the kept dashboard). No ranking or store code changed, so no refresh arm. No local battery this round (Bradley):
       PR #57's CI on its head is the battery, and the final send-off runs CI again.
-->

<!-- builder 2026-10-15 (E2 of gs-fortress build-kickoffs-1.0.12.md HANDED OFF — UNMERGED, riding claude/adopt-cli-1-0-12-483229 (PR #59 to dev, open); F-550 (normal) logged OPEN -> FIXED -> VERIFIED on that branch (CP-1 + CP-7: the CLI pin 1.0.10 -> 1.0.12; tester @ hb-20261015-07, c58a176: bar (1)-(7) pass; dev/VALIDATION.md F-549 / CP-6 (a)-(f) CLEARED there at 1.0.12 on the sandbox, all six FIXED, KI-030 persists; a same-round reopen, c2a114e, was the tester's overreach and is reverted in 259f9fc); F-551 (polish) logged OPEN on that branch: the templates scope wording at check 23's three sites plus the other CP-6 wording follow-ups — Bradley: picked up in a later session, never gating #59; token hb-20261015-07; plugin 0.55.0 on the branch (collides with #57's 0.55.0 on purpose: whichever merges second takes the next number); numbers F-550 and F-551 claimed; next free F-552):
     Kickoff: open PRs to dev — #57 (Session B, F-548/F-530, green on its five checks, CONFLICTING against dev again since #58's bus lines landed; keep both sides) and now #59; no OPEN polish (the seven DEFERRED past 0.54.0 stay).
     Content: CP-1 regen at 1.0.12 — counts 10 / 188 / 182 unchanged, nonMutatingWrites 0 strict / 20 withPost on the same ids; the catalog differs from 1.0.10's only in the two meta stamps and the dm o list --sort-field description, reader-shapes only in cliVersion. CP-7 — the version pass driven by check-stale-facts (23 reds at the regen, 0 after, no pattern edited), the Known CLI issues header restated for 1.0.12, SEMANTICS_BASIS records 1.0.11 and 1.0.12, the three doc-lib fact carriers cleared by re-verification (the same two auth literals in 1.0.12's dist; READ_VERB_EXACT unchanged; CLI_PIN_FACTS stamped 1.0.12 with alsoVerifiedOn 1.0.11 — F-467 as written, the byte-identical dist as the basis). CP-6 (c) is NOT cleared, so the journey:email:templates entry keeps 1.0.10's wording (comment beside it; the live count still owed).
     Battery 62 steps 0 red locally (51 minutes on this host). Close-out after the merge: gs-fortress close-out.mjs 1.0.12 --session E2 --pr 59 (never typed), and again with --release once tagged. -->
<!-- builder 2026-10-15 (E1+V1 of gs-fortress build-kickoffs-1.0.12.md HANDED OFF — UNMERGED, riding doctrine-cli-1-0-11-plus (PR #58 to dev, open); F-549 (normal) OPEN -> FIXED -> VERIFIED on that branch (tester @ hb-20261015-05, 4b7914d: bar (1)-(5) pass, the six CP-6 live checks owed on a 1.0.11-or-later CLI; #57 reads MERGEABLE/CLEAN again at 28f1630); token hb-20261015-05; plugin 0.54.1 on the branch; no number claimed; next free F-550):
     Kickoff: open PRs to dev — #57 (Session B, F-548/F-530, green on its five checks, CONFLICTING against dev since the F-549
     emission landed on the tail of this file; keep both sides) and now #58; no OPEN polish (the five DEFERRED past 0.54.0 stay).
     Content: CP-2 (sc measures --id: cause named, fixed at 1.0.11, --name the default), CP-3 (libuv abort and the one-level
     template-folder flattening scoped to 1.0.10 and earlier, parse-stderr kept on every version, the ### heading untouched),
     CP-4 (engagement.mjs header facts version-stamped, one-at-a-time rule and every validateQuery guard kept, classifyFailure
     reads a 1.0.11+ field refusal as shape-error before the not-found class — mutation-proved: 3 FAILED of 380 with the branch
     removed), CP-5 (0.54.0 -> 0.54.1 + CHANGELOG), CP-6 (six live checks banked in dev/VALIDATION.md § F-549 / CP-6 (a)-(f)).
     Battery 60 steps 0 red locally; npm run build NOT run (ungated leg; the regen is the gated session E2).
     Ordering vs #57: both edit scripts/engagement.mjs and test/engagement.mjs and both bump from 0.54.0 (#57 -> 0.55.0, #58 ->
     0.54.1); whichever merges second rebases and takes the next number — Bradley's call. Close-out after the merge: gs-fortress
     close-out.mjs 1.0.12 --session E1,V1 --pr 58 (never typed). -->
<!-- builder 2026-10-15 (Session B — F-548 redesign round HANDED OFF — UNMERGED, riding feat/f548-ranking-every-refresh (PR #57 to dev, open); F-548 and F-530 (both normal) OPEN -> FIXED on that branch, re-opened from DEFERRED (past 0.54.0) by their defers' trigger; token hb-20261015-04; plugin 0.55.0; no number claimed; next free F-549):
     Kickoff: no open PR to dev; no OPEN polish (F-536, F-541, F-542, F-545, F-546 stay DEFERRED past 0.54.0, auto, and
       block the next release ceremony as the skill says: carried, not in this round).
     Step 1 (measured, then ruled): the account store measured offline on the kept dashboard's full run directory
       (15,436 accounts, 185,675 cells, 4.56 MB plain JSON; the full pull's lists reproduced in order); Bradley ruled
       BUILD, plain JSON (no zipped file), one store for the latest snapshot only (F-548's Measured: and Ruling: lines).
     Built: every refresh ranks the customer lists over every account and month (stored months + pulled months); a list
       change ranks from the store with no pull (F-529's narrow path replaced); a 0.54.0 snapshot is continued by one
       full pull, said and priced, no hand step; the page's list panels show the pull's ranking (F-530); T-10 additive
       (meta.accountStore). Redesign: carry-the-last-ranking (F-521) replaced.
     Judge: engagement 384, dashboard 146, dashboard-page 214, engagement-report 56, contract-conformance 318; 13
       mutants KILLED pred:KILL (M7 after its check was strengthened); /code-review medium 6 findings (3 fixed, 2
       polish skipped, 1 no change); local battery on a temp worktree (quoted on the branch's Fix note).
     Owed: the verdict round, LIVE on the kept dashboard (VALIDATION § F-548 — ranking on every refresh, L0-L4: the
       migration first, then a full and a selective pull, about two hours; a list change on a scratch import; the
       skill's changed lines walked). Ordering: nothing pending re-arranges what is verified.
-->

<!-- builder 2026-10-15 ([v]0.54.0 RELEASED — post-release housekeeping; R12, the JO-dashboards release, one folded entry; next free F-549):
     Payload: email engagement, from a one-off report to a dashboard refreshed with one command — the new
       /gs-superadmin:email-engagement skill (report, dashboards from an interview, refresh with no model in the loop,
       the leaders' copy published, one account's timeline; read-only on the tenant) and the CSV formula hardening.
       Staged versions folded in: 0.44.0–0.53.0, as ONE CHANGELOG entry (78f9919, amended by R12-A).
     Gate 1 (bus): terminal — step 0 at 96905a7 (F-530, F-548 DEFERRED past 0.54.0 to Session B; polish F-536, F-541,
       F-542, F-545, F-546 auto-deferred once); every other live section VERIFIED or WONTFIX; open PRs to dev: none.
       VALIDATION §§ R12-A and R12-A-V close-out CLEARED before the cut.
     Gate 2 (review): spent at the first R12 session — /code-review medium over origin/main...dev: 7 decision-wrong
       classes F-529..F-535 (normal) and 12 polish F-536..F-547; /security-review: highest severity Low (F-547). The fix
       batch was judged by its verdict round (R12-A-V; F-534 by the builder's close-out), never re-reviewed.
     Cut: release/[v]0.54.0 from dev @ 73ec81a — first-parent TWO commits beyond: the strip (d42f233) and
       `git merge -s ours origin/main` (a1634c6; Bradley 2026-10-14), its tree byte-identical to the strip's.
       `git rev-list --count dev..HEAD` read 15, not the checklist's 1: the strip, the merge, and main's 13 commits dev
       never had (the 0.43.4 hotfix and its release merge, reachable through the merge's second parent);
       --first-parent read 2; `git merge-tree --write-tree origin/main HEAD` conflict-free. Line audit: every line the
       hotfix added (5353b7f..736abda, 28 files) is in the release tree, or is an adjust line (the 0.43.4 version, the
       CHANGELOG heading dev retitles "(hotfix, released from main)", reader-shapes' generated runs count), or was
       carried by dev's F-487 merge a5d8a0b and later rewritten on dev (S3b's F-488/F-489, a2f6a80) — no hotfix code
       lost. Battery verbatim from both YAMLs, in temp worktrees: 52/52 on the dev tip, 53/53 on the stripped tree
       (strict validates and no-dev-content included; the one skip the global CLI install).
     CI on the release PR #55, first cut, QUOTED per job after completion:
         validate-plugin 38787822945: changes success / manifests success / validate (ubuntu-latest) success /
           validate (windows-latest) success / validate (macos-latest) FAILURE
         docs-drift 38787822986: drift (full) success
         pr-target-guard 38787822857: guard success
       The macOS red, test-only: test/dashboard.mjs 1 FAILED of 145, F-533's "the remedy line run as printed finishes
       the pull" (resumed false). macOS's temp dir /var/folders/... is a symlink into /private/var/...; the suite passed
       the temp path as --workspace to one run and ran the printed line from a cwd under it, so the second run spelled
       the snapshot path differently and planned afresh instead of resuming. Unreachable by a user: no printed line or
       recipe passes --workspace. Class: a suite comparing two spellings of one temp directory; its one home is the rig.
       Fix on dev, PR #56 (0b1e732, merged 4f03995 on Bradley's "merge if green"): test/rig.mjs makeTempDir returns
       the real path. Judge: a full-matrix validate-plugin dispatch on the branch, run 38789683815 — changes /
       manifests / validate (ubuntu-latest) / validate (windows-latest) / validate (macos-latest) success; the 19
       rig-using suites green locally on Windows. No bus section claimed (test-only; the 3-OS run is the verdict).
     Recut from dev @ 4f03995: the strip (e197d71) and the ours-merge (ede0981); the tree differs from the first cut by
       test/rig.mjs alone (outside the hotfix's files: the line audit stands); stripped battery 53/53; force-pushed.
     CI on the release PR #55, recut ede0981, QUOTED per job after completion:
         validate-plugin 38796062032: changes success / manifests success / validate (ubuntu-latest) success /
           validate (windows-latest) success / validate (macos-latest) success
         docs-drift 38796061769: drift (full) success
         pr-target-guard 38796079806: guard success
       GitGuardian: neutral both times, "Pull request too large to scan" (~38k added lines). Backstops: all 14 PRs merged
       to dev since 0.43.4 (#40, #41, #43–#54) scanned "No secrets detected"; the only direct dev commits touching
       shipped files are prose (78f9919, a2f6a80); a secret-pattern sweep over the release diff's 38,319 added lines
       found nothing; the pre-push instance-data gate passed with the private patterns loaded.
     Merged by Bradley (main @ bb95a20); tag [v]0.54.0 pushed by `dev-utils release-finish`; release branch deleted
       local+remote; checkout back on dev.
     Housekeeping: F-469..F-547 (72 sections) moved VERBATIM to the archive by `dev-utils archive`, with 25 header Walk
       lines into its Walks block (live 79 → 7, archive 22 → 94, sum 101; 1,152 non-blank lines removed equal the 1,152
       added; block sha256 c444e7665193166b12372ed80c36cfac813801c3a2e9d5864998cb87ca7dc659). NOT archived: F-530, F-548
       and the auto-deferred F-536, F-541, F-542, F-545, F-546. Entry hint updated. Under test + canary → dev ·
       hb-20261015-03 by `dev-utils handoff` (1c4659d; a post-release re-stamp, not a round). Next free number F-549.
       Released: 0.54.0; dev stages nothing.
     Trap, recorded: the stripped-tree battery's docs-drift step ("Fetch dev's bus header", `git fetch --depth=1`) made
       the SHARED repo shallow at the dev tip — a temp worktree shares the object store; repaired by
       `git fetch --unshallow origin` (pushed refs unaffected; the release merge's parents intact on GitHub).
     Now live from main: the two workflow files changed since 0.43.4 (docs-drift.yml, validate-plugin.yml) now drive
       main's own and the weekly scheduled runs; no Dependabot change shipped.
     GitHub Release: https://github.com/BradleyDB/gs-admin-cli-docs/releases/tag/v0.54.0 (notes = .github/release-intro.md
       and the ONE 0.54.0 entry, the entries since the previous tag; not a draft, not a prerelease; Latest).
     Consumer refresh: claude plugin marketplace update gs-admin-cli-docs; claude plugin update
       gs-superadmin@gs-admin-cli-docs.
     Carried forward (not in this release): Session B, THE FAST FOLLOW — F-548 (lists re-ranked on every refresh, the
       list mechanism's redesign) with F-530 and F-529's root under it; its kickoff is in the handoffs' SESSION-PROMPTS.md.
       Polish F-536, F-541, F-542, F-545, F-546 (auto-deferred once: each blocks the next release like a normal finding
       until fixed, WONTFIX or deferred by hand). LTR-27 (F-531's level default). The program wind-down
       (CLEANUP-PLAN.md) opens after Session B: VALIDATION holds no OPEN program section without a reason (checked);
       the [VAL-TEST] / zz-test-* sweep, the ideas notes, shapes/ and the folder's fate are Bradley's. -->
<!-- builder 2026-10-15 (R12-A-V CLOSE-OUT — the verdict of record for the tester's F-534 role-inversion fix, on fix/r12a-v-f534-held-words, PR #54, UNMERGED pending Bradley's word; no number claimed; next free F-549):
     C1 PASSED (145/145; the code hunk reverted alone fails exactly the two new checks, predicted); C2 PASSED by reading;
       C3 RED at 1aa9b49 (the skill wrote its pull-again mode's name bare; engagement-report's prose check), fixed by a
       builder rewording at e1c2c1f and GREEN there (validate-plugin 38770931304, docs-drift 38770931245; CLEAN).
       F-534 VERIFIED. The rewording is the builder's: Bradley's read of that one sentence is open, not a gate.
     Bus after PR #54 merges: twelve R12-A sections VERIFIED plus F-534; F-530 and F-548 DEFERRED (session B); F-536,
       F-541, F-542, F-545, F-546 OPEN polish (auto-defer once at the recut). Next: merge PR #54, then the 0.54.0 recut. -->
<!-- builder 2026-10-15 (R12-A fix round HANDED OFF and MERGED — PR #53 merged to dev at d2cfd08 on Bradley's standing word ("if this comes back clean, go ahead and merge the pr, and do the closeout to prep for the validation session"); token hb-20261015-01, Under test: dev; no number claimed; next free F-549):
     Kickoff: no open PR to dev. Scope as ruled: F-529 (narrow), F-531..F-535, folded polish F-537, F-538, F-539, F-540,
       F-543, F-544, F-547 — all FIXED on feat/r12-fix-a with Fix, Judge, a mutation copy-out (predictions written first:
       27 mutants, every one matching its prediction; M23 first SURVIVED, a mismatch that gave the report refreshSeconds)
       and a Sibling sweep. CHANGELOG 0.54.0 amended in place (no bump), with the customer-lists line and F-547's hardening.
     Clean, as defined before merging: suites green (dashboard 143/143), check-doc-drift / check-stale-facts /
       check-instance-data / check-imports pass, claude plugin validate pass, typecheck 0 errors, the local battery 0 failed
       suites (temp worktree, no strip steps), /code-review low over this diff 0 findings; CI on PR #53 at 329a67b, per job:
       GitGuardian pass; validate-plugin run 38717380030 changes, manifests, validate (ubuntu-latest) pass; docs-drift run
       38717380114 drift (full) pass; mergeStateStatus CLEAN. Branch deleted; checkout on dev.
     Carried, not in scope (auto-defer at the recut): F-536, F-541, F-542, F-545, F-546 (polish). Deferred to session B:
       F-530, F-548.
     Next: the R12-A verdict round — dev/VALIDATION.md § R12-A, V1–V7, on dev with --plugin-dir (canary hb-20261015-01),
       no pull; then the 0.54.0 recut. Bradley's eye is owed on F-531's default view (V2) and F-529's done.text (V1). -->

<!-- builder 2026-10-14 (F-528 fix round CLOSED — PR #52 MERGED to dev (665bf1e) after F-528-V @ hb-20261014-03/-04 and the builder's close-out; F-528 VERIFIED; no number claimed; next free F-529):
     F-528-V (tester @ hb-20261014-03): W1 and W3 passed; W2 failed — the plugin README's skill-table row still offered
       the panels as Gainsight reports (no "native" in it, so the sibling grep missed it), and a router mutant survived
       the span-bounded check. F-528 REOPENED once. Fixed by ROLE INVERSION on Bradley's word (tester, cc83ea6): the row
       back to its pre-S8 words, the check reading whole files; handoff hb-20261014-04; Bradley's wording read "fine as is".
     Builder close-out (the verdict of record, f07f9fa): C1 13 of 13 hunks KILLED pred:KILL with the builder's own
       harness; sibling probe S1 (an offer worded with neither key word) SURVIVED pred:SURVIVE — a word-keyed check's
       limit, recorded, not logged (the check's second round: not tuned a third time); C2 the row and the S8 differential
       read (53 surviving S8 lines, none about native reports); C3 test/dashboard.mjs 124/124, dashboard-native 23/23.
     CI on f07f9fa, per job: GitGuardian pass; validate-plugin run 38690510173 changes, manifests, validate
       (ubuntu-latest) success; docs-drift run 38690510311 drift (full) success; PR #52 CLEAN → merge commit 665bf1e on
       Bradley's go-ahead; branch deleted local and remote; checkout on dev.
     Open PRs to dev: none. Bus: every section VERIFIED or WONTFIX. Next: the release round (R12); its prompt now runs
       /code-review MEDIUM scoped to the shipped scripts, skills and hooks, with the standing rulings handed over. -->

<!-- builder 2026-10-14 (F-528 fix round HANDED OFF — UNMERGED, riding feat/jo-dash-f528-withdraw-native (PR #52 to dev, open); F-528 (normal) FIXED on that branch: mode N withdrawn as an OFFER, the code kept; token hb-20261014-03; no number claimed; next free F-529):
     Kickoff: one open PR to dev, Dependabot #50 (actions/setup-node 7.0.0 -> 7.1.0), checks green (GitGuardian,
       changes, drift (full), manifests, validate) and CLEAN: merged to dev at 14a53f0 (merge commit, on Bradley's
       go-ahead for that one PR). No OPEN polish on the bus. The branch cut from dev at 14a53f0.
     Commits: 1f7593a (the withdrawal + the F-528 check), 92ef8ee (bus Fix / Judge / mutation copy-out / Sibling sweep,
       VALIDATION § F-528 W1–W3), 6c99601 (handoff: header + canary), then the placeholders keyed to the token; pushed,
       not skip-tagged, so PR #52's CI runs on the head. Plugin 0.54.0 unchanged (folded into its unreleased entry).
     Withdrawn: the skill's mode N (section, argument hint, mode list, description and ground-rule exceptions, router,
       Arguments routing → one "not offered in this release; say so and stop" sentence), the plugin README's native
       recipe and mutation exception, the repo README's native clause, the CHANGELOG's native bullets (one not-offered
       line). KEPT: dashboard-native.mjs, the three verbs, the stand-in, their suites, T-11's `native` (no contract change).
     Judge: the entry-command suite's F-528 check (beside F-526's); M1–M4 KILLED pred:KILL. Run: test/dashboard.mjs
       124/124, the three doc gates, plugin validate; /code-review low: 0 findings. No full battery (CI runs it).
     Ordering: nothing pending re-arranges what is verified; R12 (wait for the tail) follows F-528-V.
     Tester: /reload-plugins; VALIDATION § F-528 (W1 the skill walked asked for native reports, W2 the READMEs and the
       CHANGELOG read by Bradley, W3 the check's run). PR #52 merges on F-528-V. -->

<!-- tester 2026-10-14 (JO-dashboards S8 MERGED — PR #51 merged to dev (477a19e) after S8-V @ hb-20261014-02, on green CI, on Bradley's go-ahead at the sitting ("merge on green"); F-525, F-526, F-527 VERIFIED; the dataset-name prefix CLEARED; F-528 (normal) logged OPEN and ruled: withdraw mode N for now; next free F-529):
     Merged as a merge commit (as #36 to #49 were) at the verified head a3d7846 (S8-V's ruling commit, after the
       verdict commit 456d9b9; neither [skip ci]); feat/jo-dash-s8-native deleted local and remote. CI on the head
       a3d7846, per job: GitGuardian Security Checks pass; validate-plugin run 38682888297 — changes pass, manifests
       pass, validate (ubuntu-latest) pass; docs-drift run 38682888171 — drift (full) pass. Open PR to dev at close:
       #50 (Dependabot setup-node bump), folded into the F-528 fix round's kickoff on Bradley's word.
       Plugin 0.54.0 now on dev, unreleased.
     VALIDATION § S7-V batch CLEARED (B1–B4 PASSED). § NAT-2 CLEARED with one arm failed: N0, N2, N3, N5, N6 PASSED on
       the sandbox (nine creates and one update, each approved at the guard's ask; the reports deleted in the UI, a paged
       rp list shows none); N1 read and N4 FAILED, both F-528: the plan never states a report's definition, and its
       calculated-column steps cannot be built in Gainsight's report builder (no CASE logic; formula fields take only
       the object's numeric fields), so nothing past Sent, and no rate, can be finished in a report.
     Ruled (Bradley): mode N WITHDRAWN as an offer for now on F-526's pattern (the skill's mode, README recipe and
       CHANGELOG lines out; the code, verbs and T-11's native record kept: no contract change); native reports
       backlogged with the measured routes. The seven executor's choices KEPT. The S8 pointer note below (handed off)
       is retired by this one. Next: the F-528 fix round (with PR #50) and its short check, then the release
       ceremony (R12 to be re-asked once F-528 closes). -->

<!-- builder 2026-10-14 (JO-dashboards S8 HANDED OFF — UNMERGED, riding feat/jo-dash-s8-native (PR #51 to dev, open); NAT-1, NAT-2 built; S7-V's kickoff batch F-525 (normal), F-526 (normal), F-527 (polish) FIXED on that branch with the dataset-name prefix ruling; F-518 untouched (VERIFIED on dev at kickoff); token hb-20261014-02; no number claimed; next free F-528):
     Cut from dev at 6976b97 (S7 merged): 2268d66 (the feature), the handoff 89efb16 (bus header + canary) and the
       bus commit 5d74a44 (Fix / Judge notes, VALIDATION § S7-V batch B1–B4 and § NAT-2 N0–N6 banked), pushed; the head
       is not skip-tagged, so PR #51's CI runs on it. Plugin 0.54.0, unreleased, its own CHANGELOG entry.
     No design question was asked: S0 (e) and the CLI's report handler at the pin settle the payload (a GRID COUNT
       report on the delivery log; the CLI keeps no date literal, so the months are a dashboard filter in the UI).
     NAT-1: scripts/dashboard-native.mjs (pure) — each panel native, partial (figures left out with reasons) or not
       native; one COUNT column per report, every other count a calculated column and every rate a formula column the
       admin adds in the UI (conditions from the engine's registry); the tenant's schema read first; the rp create /
       rp update line printed as text. NAT-2: dashboard.mjs native-plan / native-record / native-verify through a gate
       of whoami, rp schema, rp describe and rp run-saved only; the skill's mode N issues each line as its own command
       (the guard asks); T-11 native.reports[].planHash additive (typedef, validator, pin); cleanup of unneeded reports
       listed for the UI. Executor's choices for S8-V: GRID only, no order-by / having / limit through the CLI (UI
       steps), two panels with one shape share one report, an update confirmed by the report's new name.
     Verified offline: dashboard-native 23 (new, in CI), dashboard 123, page 212, contract 318, spec 47, report 55,
       engagement 377; the verbatim battery 47 pass / 3 fail (two fixed and re-run green: the skill's --test renamed
       --test-prefix, a dashboards path literal; the third the known git-ignored file under tsc); plugin validate
       (both); plugin build reproduced. Mutations with predictions written first, every one as predicted: F-525 5,
       F-527 5, F-526 4, NAT-1 16, NAT-2 verbs 6, review fixes 5. /code-review: 7 findings, 6 fixed with a check each,
       1 skipped (an update that keeps its name is confirmed by name only; S8-V's N5 reads the real describe shape).
     Next: S8-V (its own session, sandbox only for § NAT-2; PR #51 merges on it). -->

<!-- tester 2026-10-14 (JO-dashboards S7 MERGED — PR #49 merged to dev (5fa4620) after S7-V @ hb-20261014-01, on green CI, on Bradley's go-ahead at the sitting ("Merge on green CI"); F-522, F-523, F-524 VERIFIED; F-525 (normal), F-526 (normal), F-527 (polish) logged OPEN and routed to S8's kickoff batch; next free F-528):
     Merged as a merge commit (as #36 to #48 were) at the verified head f2fb508 (S7-V's bus commit, not
       [skip ci]); feat/jo-dash-s7-publish deleted local and remote; no PR open to dev at close. CI on the head
       f2fb508, per job: GitGuardian Security Checks pass; validate-plugin run 38639182509 — changes success,
       manifests success, validate (ubuntu-latest) success; docs-drift run 38639182527 — drift (full) success.
       Plugin 0.53.0 now on dev, unreleased (R12 stands at WAIT FOR THE TAIL).
     VALIDATION § PUB-3 / PUB-4 CLEARED with one arm stopped: Setup, K0, P1, P2 PASSED; P4 ruled; P5 skipped;
       P3 STOPPED by a platform limit (the session's Artifact tool reads a whole file before publishing a file it did
       not write; the leaders' page is far past one turn's read) — Bradley ruled the artifact offer withdrawn at S8 and
       artifact support backlogged (F-526; the code, L2 and T-11's value kept: no contract change). The S7 pointer
       note below (handed off) is retired by this one.
     Carried to S8's kickoff batch: F-525 (the † mark unexplained at the tab foot and unhoverable in a chart name),
       F-526 (withdraw the artifact offer), F-527 (`published: true` on a partial copy), and the executor's-choice
       ruling that dataset CSVs are prefixed with the dashboard's name. Next: S8 (NAT-1, NAT-2 and that batch). -->

<!-- builder 2026-10-14 (JO-dashboards S7 HANDED OFF — UNMERGED, riding feat/jo-dash-s7-publish (PR #49 to dev, open); PUB-3, PUB-4 built; F-524 (normal), F-522 (polish, reopened once; Redesign line), F-523 (polish) FIXED on that branch; token hb-20261014-01; no number claimed; next free F-525):
     Cut from dev at e1589c9 (S6 merged): 57db8ad (the feature), the handoff 34dca83 (bus header + canary) and the
       bus commit cb73661 (Fix / Judge notes, VALIDATION § PUB-3 / PUB-4 banked: K0, P1–P5), pushed; the head is not
       skip-tagged, so PR #49's CI runs on it. Plugin 0.53.0, unreleased, its own CHANGELOG entry.
     Ruled at kickoff (Bradley, one question each): the shared folder's path lives in a per-machine workspace file
       (.gs-superadmin/publish-targets.json; the spec names only the target); the dataset emitter is a PUB-3 item with
       stable file names, the pull's time in a "Data pulled" column and the definitions file's first row.
     PUB-3: the leaders' page copied after every refresh and rebuild (and by a new publish verb) into the mapped
       folder, the same file each time; a stopped refresh copies nothing; a failed copy is said, the pages untouched;
       the CSV tables beside it. The artifact target: the page's content form for the skill's publish step, and the
       CSV save through the downloads capability inside an artifact. T-11 publish additive; the default spec's target
       is file-copy. PUB-4: the README recipes and the cost sentence; the skill's mode L.
     Verified offline: dashboard (every check, after the review fixes), dashboard-page 210, spec 47, contract 317, report 55, query 143, groups 42,
       theme 24; the verbatim battery 48 pass / 2 fail (both npm run typecheck, red only on the git-ignored handoffs
       tools file; the tracked tree type-checks clean); plugin validate; npm run build reproduced (stamps only);
       headless Chrome on the dense fixture (screenshots read); /code-review medium (run at the skill's high level):
       7 findings, 6 fixed, 1 skipped (an unquoted folder path; every documented line quotes it). Mutations with
       predictions written first: charts 11 of 11 killed, remedies 4 killed plus 1 predicted survivor, publish 9 of 9
       killed. Next: S7-V (its own session; PR #49 merges on it), then S8. -->

<!-- tester 2026-10-14 (JO-dashboards S6 MERGED — PR #48 merged to dev (5787456) after the S6-V re-check @ hb-20261013-03, on green CI, on Bradley's go-ahead at the re-check ("we go ahead and do the merge tonight/morning anyways"); F-520, F-521, F-518 VERIFIED; F-522 REOPENED (polish), F-523 (polish) and F-524 (normal) OPEN, carried as S7's kickoff fix batch; next free F-525):
     Merged as a merge commit (as #36 to #47 were) at the verified head 7fbce78 (the re-check's bus commit, not
       [skip ci]); feat/jo-dash-s6-account-timeline deleted local and remote (the remote by GitHub's auto-delete),
       with feat/jo-dash-s6-fix (local, already in it); no PR open to dev at close. CI on the head 7fbce78, per job:
       GitGuardian Security Checks pass; validate-plugin run 38528785035 — changes success, manifests success,
       validate (ubuntu-latest) success; docs-drift run 38528785055 — drift (full) success. Plugin 0.52.0 now on dev,
       unreleased (R12 stands at WAIT FOR THE TAIL).
     VALIDATION § ACC CLEARED with R3's bar half carried (R1, R2, R4, R5 PASSED; A0, A1, A3–A6 stood). The three S6
       pointer notes below (handed off, S6-V verdict, fix round) are retired by this one: nothing they name is
       unmerged now.
     Carried: F-522 (the bar chart's opened name painted under later ticks; the lanes hold), F-524 (a bar panel by
       program unreadable at real program counts) and F-523 (a stopped --full prints a remedy without the flag) are
       S7's kickoff fix batch on Bradley's ruling, judged first on a dense fixture and re-checked at S7-V with no pull.
     Next: S7 (PUB-3, PUB-4 and that batch) from dev, then S8. -->

<!-- builder 2026-10-13 (JO-dashboards S6 FIX ROUND HANDED OFF — UNMERGED, riding feat/jo-dash-s6-account-timeline (PR #48 to dev, still open); F-520, F-521 (normal), F-522, F-518 (polish; F-518 with a Redesign line) FIXED on that branch; token hb-20261013-03; no number claimed; next free F-523):
     Built in a worktree on feat/jo-dash-s6-fix (cut by the tester from 385b391), fast-forwarded into
       feat/jo-dash-s6-account-timeline: 814e966 (F-520, F-521, F-522), f9bb777 (F-518), bc6327e (the review's findings,
       CHANGELOG 0.52.0 amended), the handoff 991eba4 (bus header + canary) and the bus commit 6471f8c (Fix / Judge
       notes, VALIDATION § ACC re-banked R1–R5 for the S6-V re-check), pushed; the head is not [skip ci], so PR #48's
       CI runs on it. Plugin 0.52.0, unreleased (no bump: the round folds into its entry).
     F-520: "kept" read over the snapshot's window, a kept program with no send in the compared months named
       no-send-in-months-compared, every reason in words. F-521 (S5's code, so dev carries the defect until PR #48
       merges): a selective refresh carries the last full ranking of the customer lists (rankedAt, carriedFrom,
       notRanked: T-10 additive) — the builder's call, carry, not re-rank, reason in the Fix note. F-522: a shortened
       chart label opens whole on hover, focus, click or tap (one helper, svgLabel). F-518: the remainder priced from
       each planned unit's own price less the calls made in its split tree, never above the whole; the stop line reads it.
     Verified offline: engagement 377, dashboard-page 200, dashboard 98, engagement-report 55, engagement-query 143,
       contract 317, spec 47, groups 42; the verbatim battery on the committed tree 49 pass / 0 fail (7 skipped by
       design: the dev-only strip, the clean-tree diffs, the installs); typecheck; plugin validate; /code-review medium
       10 findings, 8 fixed, 1 half (one remainder function; the samples stay an upper bound), 1 dismissed with a
       comment (a stop before the plan point prices from the plan's remainder, which nothing has moved). Mutations with
       predictions written first: 5 killed, 1 recorded MISMATCH (F-518's first check, default fixture; moved to the
       mass-send day). Next: the S6-V re-check sitting (PR #48 merges on it), then S7 or S8. -->

<!-- tester 2026-10-13 (JO-dashboards S6-V VERDICT — ON AN UNMERGED BRANCH; feat/jo-dash-s6-account-timeline → PR #48, token hb-20261013-02; claims F-520, F-521, F-522; next free F-523):
     Branch commits 1652880 (F-520, F-521, F-522 logged; F-518 routed) and 385b391 (VALIDATION § ACC results, the Walk
       line), both [skip ci]: the S6 fix round's handoff pushes the next head CI runs on. Production tenant, reads only.
     Verdict against § ACC: A0, A1, A3, A4, A5, A6 PASSED; A2 PASSED on its figures and FAILED its notCompared clause
       (F-520, normal); A7 half measured (the reuse of an answered data call across a login unmeasured: owed at the
       re-check). Logged beside the arms: F-521 (normal, S5's code on dev too: a selective refresh records empty
       customer lists and the report says no account met any floor), F-522 (polish, Bradley's note: shortened program
       names with no reachable full text). No contract change implied.
     Ruled by Bradley at the close: ONE S6 fix round on PR #48's branch (worktree branch feat/jo-dash-s6-fix, merged
       back at the handoff) takes F-520, F-521, F-522 and F-518 before PR #48 merges; then an S6-V re-check sitting.
       F-518's S8 fail-safe applies only if that round leaves it OPEN. PR #48 stays OPEN and UNMERGED until then. -->

<!-- builder 2026-10-13 (JO-dashboards S6 HANDED OFF — UNMERGED; ACC-1 and ACC-2 built on feat/jo-dash-s6-account-timeline → PR #48 to dev; token hb-20261013-02; no bus section rode this session; VALIDATION § ACC banked for the tail's batched verdict round; F-518 (polish) carried; next free F-520):
     Branch feat/jo-dash-s6-account-timeline, cut from dev at 8cf4251 (gates: S5's PR #47 merged at f2895bb; SPIKE (m)
       go); the feature commit 82d51e0, the handoff commit 19a71a1 (bus header + canary, on the branch as S5's were),
       the validation commit 48bc85e (§ ACC keyed to the token). PR #48 is left open: its merge gate is S6-V, batched
       with S7-V and S8-V (R12: wait for the tail). Plugin 0.52.0 on the branch, unreleased (0.51.0 beneath it on dev).
     What shipped (the plan's As-shipped (S6) notes under ACC-1 and ACC-2 have the detail): ACC-1, the adapter's
       account-history path — `engagement.mjs account (--account-id | --account-name) [--last]`, one account's JO email
       by program, template and day (email_log_v2, GsCompanyId EQ, day grain) beside every recipient of the same
       programs over the same days; a NEW T-10 snapshot kind, account-timeline (typedef + contract pin, nothing existing
       changed); the account is the finest detail; a name is looked up EQ then CONTAINS and anything but one exact
       match is a pick list, exit 6, nothing pulled; reconciliation within the timeline and, with --against, against a
       dashboard snapshot's rows of the same account over whole months. ACC-2, `dashboard.mjs account [<slug>] …`: a
       self-contained timeline page (lanes, marks by state, the account against every recipient, table, CSV, data
       pulled) and on the admin preset an account panel (month grain, last in the preset) with View buttons in the
       customer lists and the copyable per-account line, said to need a gs-admin login; the static page never pulls.
     Verified offline: the verbatim battery on the staged tree (every suite and drift gate green; the reds local only:
       a workflow `defaults:` block the local runner misread, `npm i -g` blocked by the running claude.exe, and the
       known git-ignored handoffs run.mjs under tsc — the six type errors the battery found were fixed and re-run);
       plugin validate --strict (plugin and marketplace); `npm run build` reproduced committed output (stamps only);
       `/code-review` inline over eight angles: 5 findings, 3 fixed, 2 dismissed with reasons (in the PR body).
     Blind spots: on the header's line. The one to read first: EQ and CONTAINS on the company object's Name are
       unmeasured live, so § ACC's A0 measures them before anything rests on the name lookup (Bradley's rule:
       operators per object and field).
     Carried, not this session's: F-518 (polish, OPEN; the handoff warned of it, as expected) rides the tail's first fix
       round and the batched verdict round, per the S5-V fourth sitting's ruling. -->

<!-- builder 2026-10-13 (JO-dashboards S5 MERGED — PR #47 merged to dev (f2895bb) after S5-V's four sittings, on green CI, on Bradley's R12 ruling at the fourth sitting's close ("PR #47 can merge"); F-518 (polish, REOPENED) carried; next free F-520):
     Merged on Bradley's go-ahead, as a merge commit (as #36 to #46 were), at the verified head 7dca63c (the fourth
       sitting's bus commit, not [skip ci]); the branch deleted, local and remote (the remote by GitHub's
       auto-delete), with feat/jo-dash-s5-fix3 (local, already in the branch); no PR open to dev at close. CI on the
       head 7dca63c, per job: GitGuardian Security Checks pass; validate-plugin run 38465038466 — changes success,
       manifests success, validate (ubuntu-latest) success; docs-drift run 38465038458 — drift (full) success.
       Plugin 0.51.0 now on dev, unreleased (nothing above the v0.43.4 tag is released; the release is the maintainer's,
       and R12 stands at WAIT FOR THE TAIL).
     VALIDATION § PUB-1, § DSH-3, § UX-2 and § F-502 / F-503 / F-504 all read CLEARED (UX-2 on a proxy, the real
       brand input a blind spot; F-502's two-day case a blind spot). F-502..F-517 and F-519 VERIFIED, F-510 WONTFIX.
     Carried: F-518 (polish, REOPENED at the fourth sitting: the resume after a short first run prices the
       remainder above the whole) rides the tail's first fix round and the batched verdict round; its evidence, the
       fourth sitting's run directory in the workspace, stays until it is VERIFIED.
     Next: X1 (PUB-2, the exec-host exploration; reads the repo, no branch or PR), then the tail builds S6, S7, S8
       from dev.
-->

<!-- builder 2026-10-13 (JO-dashboards S5 FIX ROUND 3 HANDED OFF — UNMERGED, riding feat/jo-dash-s5-entry-command (PR #47 to dev, still open); F-519 (normal), F-518, F-511 (instance 27, second reopen: Redesign line), F-505, F-507, F-508, F-509 FIXED on that branch; token hb-20261013-01; next free F-520):
     Built in a worktree on feat/jo-dash-s5-fix3 (cut from 386f6a0) and merged (fast-forward) into feat/jo-dash-s5-entry-command
       in the main checkout: the batch e46a0da, the review's findings 8f4fe50, the house-rule-18 wording 3934148, the handoff
       fb47fc6 (bus header + canary), then this comment with the token filled into the Fix notes and the re-bank. Plugin stays
       0.51.0, unreleased; the round is folded into its CHANGELOG entry.
     Root cause first (F-519): the adapter's resume counted a prior "split" record as reused whatever the family; for a unit
       with nothing left to cut on (the whole survey family, the samples) that record WAS the failed attempt, so one server
       timeout was replayed as final by every later run. A split record is now reused only as the decision to cut a unit
       that can be cut (`cutsOf`, shared with the plan's remainder); a failed or unsplittable-split record is made afresh,
       with the runs it failed in carried (`runs`), and the partial stop names what failed and says the next run retries it.
       The tester's evidence was read in the workspace, never copied.
     F-518: the plan prices its remainder (`thisRun.remaining`, the units whose answers are not on disk, a cut unit by its
       unanswered halves) and the refresh's budget and resume line read it; the closing ask's login clause is one function,
       the edit's pull carries it. F-511 instance 27: the ruled wording verbatim, held ONCE as data (`HOW_TO_REFRESH` in the
       runtime beside `COPY_LINES`), drawn stepped on the About tab and as the paragraph the closing step and the save summary
       carry; `MANUAL_REFRESH_TEXT` is gone (the alias the review flagged). F-505: "N programs sent in this window, M
       selected", rows dimmed by status or no sends in the months (the months and statuses alone), the summary counting
       programs with rows (`scope.programsWithRows`). F-507: `token.withProposals` and `token.afterPullSeconds`, the skill's
       two asks pricing a budget against them. F-508: the direction in `describePanel` and the in-page ranking note. F-509:
       each caveat clause on its own count.
     Ordering decision: nothing re-arranges what the fourth sitting verifies; no ruling was owed (the DSH-3 block's wording
       applied verbatim). No open polish is left behind: F-505, F-507, F-508, F-509 ride this token.
     Verified offline: suites dashboard 91, dashboard-page 181 (goldens regenerated twice: the About tab's new section, then
       the review's runtime fixes), engagement 349, engagement-query 135 (its golden gained `programsWithRows`),
       dashboard-spec 46, engagement-report 55; typecheck clean (the checker devDependencies installed in the worktree);
       the verbatim battery on 8f4fe50: 47 green of 49 real steps, 7 skipped (the dev-only strip, the build diff, the
       no-dev-content check, npm ci, the bus-header fetch, the path decision), the one red the report suite's bare-word
       check on the F-507 prose, fixed at 3934148 and re-run green with the three doc gates; a second red was the runner
       misreading a YAML expression. `/code-review medium`: 9 findings, 6 applied (the dim reason ignoring group filters;
       the search lost on a status repaint; a cut unit priced whole; the `not-found` wording; the no-folder page warning;
       the alias), 3 recorded and skipped: the paragraph form's period after the command (the ruled wording verbatim; the
       About tab carries the Copy button), the top/lowest phrase in two modules (the runtime cannot import the spec writer;
       the spec suite pins both), the `<kb>` placeholder on a page built by hand with no folder (the builder's warning now
       says so). Mutation sweep: vacuity check, no predictions recorded.
     Owed: the fourth sitting (VALIDATION § DSH-3, re-banked under hb-20261013-01: I15's resume arm, the statement read by
       Bradley, F-518's two lines, F-505/F-507/F-508/F-509 on the real pages and a real plan); CI on the pushed head 6d42f19, per job: validate-plugin run 38441017569 changes, manifests, validate (ubuntu-latest) success; docs-drift run 38441017557 drift (full) success; the worktree removed at close.
-->

<!-- builder 2026-10-13 (PR #47 CI RED ON d364297, FIXED AFTER S5-V's THIRD SITTING CLOSED — UNMERGED, riding feat/jo-dash-s5-entry-command; next free F-520):
     validate (ubuntu-latest) failed on d364297: the F-512 walk's abandoned run and its replacement were named by the
       same second-stamp (`dash-<slug>-<yyyymmddThhmmss>`), so on a fast runner the fresh run landed in the abandoned
       run's directory. Timing-only; unreachable on a tenant, where the two events are minutes apart. Class: a run or
       snapshot name stamped to the second is not unique; fix: the first of `base`, `base-2`, ... that no directory or
       file holds (`freshName` in dashboard.mjs), and the walk forces the collision through `--now` so it is
       deterministic. Built on feat/jo-dash-s5-fix2b (d9d7bcf) while the third sitting ran, held off the branch until
       its close-out (9a7b5b9, 8422399) was pushed, merged as 6fb51c5. Not covered by the third sitting's verdict;
       pinned by the entry-command suite (85 checks). CI on the head 6fb51c5, per job: validate-plugin run
       38429444954 changes, manifests, validate (ubuntu-latest) success; docs-drift run 38429445059 drift (full) success.
-->

<!-- builder 2026-10-12 (JO-dashboards S5 FIX ROUND 2 HANDED OFF — UNMERGED, riding feat/jo-dash-s5-entry-command (PR #47 to dev, still open); F-503, F-506, F-511, F-512, F-513, F-514, F-515, F-516, F-517 FIXED on that branch; token hb-20261012-02; VALIDATION § DSH-3 re-banked for S5-V's third sitting keyed to it; F-505, F-507, F-508, F-509 (polish) carried; next free F-518):
     Built in a worktree on feat/jo-dash-s5-fix2 and merged (fast-forward) into feat/jo-dash-s5-entry-command in the main
       checkout: the batch f6e7095 (on the checkpoint 5a46626), the review's findings 8f0942e, the tester's second-sitting
       commits merged in on the way (0848d69, 959eb47), the handoff 1550a72 (bus header + canary), then this comment with the
       Fix notes and the re-bank. Plugin stays 0.51.0, unreleased; the round is folded into its CHANGELOG entry.
     Scope, as the kickoff and the tester's update named it: F-513 (the budget gate gone: the pull checkpoints across
       logins and says how many; the login dying under re-documentation is the same stop), F-512 (a pending run whose
       settings moved is abandoned and planned afresh), F-515 (the proposal from the plan's selection with the reducer's
       traits, the model code beside its name, ungrouped at both levels, the About tab by display name and once), F-516
       (an edit goes to the closing step with its consequence; a preview from the last pull with no call), F-514 (Bradley's
       ruling at kickoff: a numbered list in chat for any question over four options, never "Other"), F-503 (every copy
       line, the About tab's refresh line and the README's recipes carry --kb; dashboard-page takes --kb), F-517 (the
       scheduled recipe per OS), F-511 instances 21–26 with the two prose guesses, F-506 (one caveat entry per part).
       Builder's calls named: F-506 taken; the Groups part shown twice fixed here (trivial), not UX-3's; the `stale` word
       on the schedules panel's doc-age mark kept (not freshness; no ruling against it).
     Ordering decision: nothing re-arranges what the third sitting verifies; the one ruling owed (F-514) was taken at
       kickoff before any code. Work order was root cause first (F-513's gate, F-512's abandon rule, F-515's traits), then
       the edit, then prose.
     Verified offline: suites dashboard 85, dashboard-page 180 (goldens regenerated), dashboard-groups 42, dashboard-spec
       46, engagement 348, engagement-query 134, engagement-report 55, contract 300, theme 24; the verbatim battery on the
       committed tree 55 green of 55 (battery #1 on the mid-review tree 54 of 55, its red the git-diff step over the
       then-uncommitted review fixes); /code-review medium over the branch's diff: 10 findings, 9 applied (the
       group-level-only spec's ungrouped count, the login dying under re-documentation, the "1 more login" floor, the
       change pricing's scale order, the edit context and the model-name map computed once, --fast-path on an edit said,
       the edit's dry run from the last pull, dashboard-page --kb), 1 skipped and recorded (`show` says a model rule by
       its code: the spec holds no display names and T-11 is frozen). Mutation sweep: none this round (vacuity check, no
       predictions recorded).
     For the third sitting (SESSION-PROMPTS.md "S5-V, third sitting"): VALIDATION § DSH-3 I4, I8 (new flow), I10 (a pull
       above one login, F-512's change between stop and resume), I13 (the edit), I14 (the copy lines with --kb), I15 (the
       scheduled recipe from the README alone), and the re-verification of each FIXED section on its Fix line. Blind
       spots on the header's line. CI on the head 0aa1c85, per job: GitGuardian pass; validate-plugin run 38342118878
       changes, manifests, validate (ubuntu-latest) success; docs-drift run 38342118894 drift (full) success.
-->

<!-- builder 2026-10-12 (JO-dashboards S5 FIX ROUND HANDED OFF — UNMERGED, riding feat/jo-dash-s5-entry-command; F-511 and F-512 FIXED on that branch (PR #47 to dev, still open); token hb-20261012-01; S5-V's first sitting is on the branch at 6fcf7d3; next free F-513):
     Branch commits: the batch 73c85a0 (the questions table as Bradley ruled at S5-V's I0, the fast path through each
       question's own default, the four first-sitting notes), the handoff d4c2032 (bus + canary), the bus commit 1254525
       (the Fix notes, VALIDATION § DSH-3 I1–I10 re-banked on the new table, § UX-2 B1–B4 with the file and pasted-values
       paths, K4's bar moved to the tabs question) and ef381cd (battery #2 quoted). Plugin stays 0.51.0 on the branch,
       unreleased; the round is folded into its CHANGELOG entry.
     Statuses that ride the branch: F-511 FIXED, F-512 FIXED (both polish; their Fix and Judge lines are on the branch's
       bus). F-505..F-509 (polish) carried, not this round's scope. No new number claimed.
     Next: S5-V's second sitting from the workspace with --plugin-dir (SESSION-PROMPTS.md): I1–I10 on the new table,
       B1–B4, R8, the re-verification of F-511 and F-512, then the release-scope ruling. CI on ef381cd owed as a per-job
       quote on the branch's bus once it completes.
-->

<!-- builder 2026-10-12 (JO-dashboards S5 FIX ROUND HANDED OFF — UNMERGED; F-511 and F-512 FIXED on feat/jo-dash-s5-entry-command → PR #47 to dev; token hb-20261012-01; VALIDATION § DSH-3 and § UX-2 re-banked for S5-V's second sitting keyed to it; F-505..F-509 carried; next free F-513):
     Scope: F-511 (the questions table and the skill prose as Bradley ruled at I0: the tenant statement, four questions dropped with their fields left in T-11 unread, the window after the programs with one plan serving both, the leaders' names after the customer lists and skipped while the lists are off, one follow-up ask per placeholder value with the skill composing the id, the closing step, the stale banner and cadence gone with "Data pulled <time>, N days ago" and the not-live sentence in the header, the brand-skill path removed, K4's category-cost quote on the tabs question) and F-512 (the fast path through each question's own default, the characteristic group rules, no placeholder slug). The four first-sitting notes taken: the save continues the closing step's plan; a budget-refused stale-lock takeover is recorded; the lookback tie says derivedFrom; the unsubscribe rule reads the singular. Contract freeze held: T-10 and T-11 unchanged; no field removed (cadence and freshness stay, unread).
     Battery: battery #1 on the working tree, 50 green of 55 run (3 skipped): the reds are the known tsc error in the git-ignored handoffs tools/run.mjs, the full build's date stamps, and three clean-tree checks that are CI-only (red on any uncommitted tree; one of them, docs-drift's release-tree strip, git-rm'd dev/ and the canary from the checkout and was restored from HEAD before any bus edit); battery #2 on the committed tree: 48 green of 51 run (7 skipped: CI plumbing, the release-tree strip and the clean-tree diffs); the reds are the two known local ones only, the tsc error in the git-ignored handoffs tools/run.mjs and the full build re-stamping generatedAt (date stamps only, reverted). Suites: dashboard 70, dashboard-page 179, dashboard-spec 46, engagement 348, engagement-query 134, engagement-report 55, contract 300; two page goldens and the report golden regenerated (the link rule's text; the header and About). /code-review medium (inline, eight angles): 7 findings — 3 fixed before the commit (an unused binding and an unused import under the type gate; a bare renameSync the drift gate refused, replaced by reusing the plan directory under its own name), 4 recorded and skipped (orphaned plan directories accumulate per re-plan; the programs-with-failures count is the larger of the two sample parts, no union in the plan; a whoami per closing-step `next`; the loose plan key still moves for a window shorter than the silent threshold).
     For the second sitting: I1–I10 on the new table (I2 and I6 as re-banked: no purpose, no cadence; the closing step is I10), B1–B4 with the file and pasted-values paths only, R8, the re-verification of F-511 and F-512 on their Fix lines. Polish carried: F-505..F-509 (not this round's scope). CI on the head ef381cd, per job: GitGuardian pass; validate-plugin run 38316958569 changes, manifests, validate (ubuntu-latest) success; docs-drift run 38316958510 drift (full) success.
-->

<!-- tester 2026-10-12 (S5-V FIRST SITTING @ hb-20261011-02 — UNMERGED, riding feat/jo-dash-s5-entry-command; PR #47 stays open until the second sitting passes; next free F-513):
     Launch: the desktop-app session loaded the marketplace copy (no canary); resumed in a terminal from the workspace
       folder with --plugin-dir, the canary matched and the guard armed (the V2.5 resume from the repo had left it inert).
     The round split at I0 on Bradley's ruling: the as-built interview would re-find what his read of the 22 wordings
       already ruled (F-511), so I1–I10 and B1–B4 run once at a second sitting after the builder's fix round, and the
       mechanical arms ran today on a fast-path dashboard (one saved dashboard, four refreshes, one priced plan, one
       export/import into a KB copy since removed). I0, I11, I12; R1–R7, R9; K1–K5: all PASSED; R8 deferred.
     F-502, F-503, F-504 VERIFIED (the Verified: lines carry the live half). Logged: F-511 (polish, the interview
       wordings with every ruling), F-512 (polish, the fast path's defaults). Not logged, for the builder's call (and in
       the fix-round prompt): the save re-plans from scratch (about 3 minutes of cheap calls repeated); a stale-lock
       takeover by a run then refused on budget leaves no record; the lookback tie (longest period = silentDays) reads
       derivedFrom null; the "manage-preferences" link term wants the plural; --health-only still makes the whole health
       family's calls (1410 s here).
     Bus: 6edf411 (interim) and this close-out commit on the branch; CI on the pushed head owed as a per-job quote.
     Next: the builder's fix round on the same branch from the plan's DSH-3 rulings block (the prompt is in the
       maintainer's SESSION-PROMPTS.md beside the plan), a new token, then S5-V's second sitting (its prompt beside it):
       the interview and the brand step walked by Bradley, R8, the re-verification of F-511 and F-512, CLEANUP § S5 and
       the RELEASE-SCOPE ruling. The saved dashboard keeps kb.redocument.enabled false until then.
-->

<!-- builder 2026-10-11 (JO-dashboards S5 HANDED OFF — UNMERGED; PUB-1, DSH-3 and UX-2 built on feat/jo-dash-s5-entry-command → PR #47 to dev; token hb-20261011-02; no bus section rode this session; three VALIDATION sections banked for S5-V, where Bradley walks the interview himself; F-502..F-509 carried; next free F-511):
     Branch feat/jo-dash-s5-entry-command, cut from dev at 386dc36; the feature commit cddc02e (one squash), the handoff
       commit f78eda2 (bus + canary), the validation commit f9a64a1 (the three sections keyed to the token). PR #47 is
       left open: it merges after S5-V's verdict on green CI plus the session's /code-review round. Plugin 0.51.0 on the
       branch, unreleased (0.50.0, 0.49.0 and 0.48.0 unreleased beneath it; the release is the maintainer's).
     What shipped (the plan's As-shipped (S5) notes under PUB-1, DSH-3, UX-2, DSH-1, DSH-2, ENG-3 and ENG-2 have the
       detail): PUB-1, the ONE deterministic entry command scripts/dashboard.mjs — verbs new / next / answer / change /
       save / list / status / refresh / rebuild / report / export / import / health / costs / questions; it imports the
       five scripts (the spec writer's verbs became specStore() functions, the report's writeReport, the adapter's
       prepareRun; A-10 holds: dashboard.mjs never writes a spec file) and spawns only manifest.mjs and
       describe-batch.mjs for re-documentation; refresh = whoami pre-flight (exit 5 wrong-tenant before any tenant call,
       exit 3 token-expired, resumable), a workspace lock stale after two hours, the plan with the lookback derived
       from the longest schedule period, the budget against the token, re-documentation under kb.redocument.cap (50,
       off-switchable; ONE predicate, the adapter's kbGap; ONE re-documenter, the existing manifest/describe-batch
       scripts, so /gs-superadmin:refresh is untouched), the pull, applyGroups, retention 13, the delta to the exec
       strip, pages all-or-nothing (a partial or failed run leaves every last good page), exit 4 partial. DSH-3, the
       QUESTIONS table as data (22 rows; about 20 asked on the main path, the fast path answers all but the estimate
       and the save) with next / answer as the interview's two verbs and the skill as the thin front door (three
       judgment nodes the only deciding prose; house rule 18 holds). UX-2, the look question: brand input as data the
       prose reads, tokens through S4d's validator with replacements noted, a logo from a local PNG/JPEG only, skip the
       fast-path default and never asked twice. DSH-2 ruling 4 in the adapter (accounts.lists[] / fields[], the
       low-cadence rule, cross-program selection in reduce, R24 off by default) with the snapshot, query, report and
       page goldens regenerated; T-11 additive (window kind, quietDueDays / samplePrograms / expectedReasons,
       kb.redocument, the draft holder with --take-over, spec.json.previous); README recipes (on demand, --health-only,
       an OS scheduler or a Claude desktop local task — never a cloud routine — with the hour-long login stated, the
       hand-over export/import, the leaders' copy as a file copy with the SharePoint/OneDrive download note).
     Deviations, recorded in the plan: the grouping node's input comes from the cheap plan, not a dry-run snapshot;
       expected-QUIET programs not asked (nothing reads such a field; the expected failure reasons are); the question
       count is ~20, not the plan's "about 12" (every ruled addition is its own row); F-502..F-504 (normal) NOT taken
       (the kickoff scoped the session to the three items; the ledger's "ride S5" line is superseded for this session).
     Verified offline only, by the kickoff: the verbatim CI battery 48 of 51 on the checkpoint (the three reds: the
       tracer's enumeration of the new script, fixed with a rule-out row; the emitter, re-emitted; the known
       git-ignored handoffs tools file under tsc), re-run green where touched; suites dashboard 57 (new: the whole
       interview and refresh as a real process over the fictional tenant and the stand-in CLI), dashboard-spec 46,
       engagement 345, engagement-query 134, engagement-report 55, dashboard-page 177, contract 300; plugin validate
       clean; the build reproduces committed output (stamps only); typecheck clean but the known file.
     Review: /code-review medium, eight findings — seven FIXED with a check each where a check fits (the metrics
       "default" answer keeps the panels; the silent-threshold change cost refined by the longest period; the
       cross-program lists not status-filtered in the report; the preview snapshot read lazily; the change verb's
       JSON-quoting rule documented; a resume with other flags refused naming the run; lastPlan's ordering), one
       SKIPPED and recorded (the hand-listed boolean flags in the argv split).
     Noticed, not changed: the adapter writes KB-gap keys as journey/<id> whatever the domain folder is called
       (pre-existing); F-507 untouched in the adapter (the runner budgets the gap-fill itself); the page has no
       per-segment customer-list view yet (the selection is in the snapshot for one); on an edit the metrics question
       cannot restore a metric left off earlier (that is `change pages.N.panels=[]`).
     Carried: F-505..F-509 (polish) stay OPEN for the next builder round. AMENDED 2026-10-11, the same session: F-502, F-503
       and F-504 FIXED on the branch on Bradley's call (the kickoff prompt had scoped them out; the plan's ruling that they
       ride S5 stood), with a check each (the F-502 fixture programs p-oneday, p-twoday, p-rerun on the signals tenant;
       the T-10 program dimension gains schedule.oneRunWindow, additive), plus the metrics question restoring a metric
       left off earlier on a preset-derived page; the goldens regenerated; banked as VALIDATION § F-502 / F-503 / F-504
       K1–K5 for S5-V. The three sections carry Fix and Judge lines (on the branch's bus until the merge).
     CI on PR #47's head f9a64a1, per job: GitGuardian Security Checks pass; validate-plugin run 38205208768 — changes
       success, manifests success, validate (ubuntu-latest) success; docs-drift run 38205208777 — drift (full) success.
       The S4d-owed validate-plugin dispatch on the merged tip (run 38191969253): changes, manifests, validate
       (ubuntu-latest) all success.
     Next: S5-V (Bradley walks the interview: § DSH-3 I0–I12, § PUB-1 R1–R9, § UX-2 B1–B4), then PR #47 merges; UX-3
       waits for his confirmation in the plan.
-->

<!-- builder 2026-10-11 (JO-dashboards S4d MERGED — PR #46 merged to dev (c6bf65b) on green CI plus the session's review round plus Bradley's sign-off on the final screenshots; nothing logged; next free F-511):
     Merged on Bradley's go-ahead, as a merge commit (as #36 to #45 were); the branch deleted, local and remote; no PR
       open to dev at close. CI on the head 7ce1db3, per job: GitGuardian Security Checks pass; validate-plugin run
       38190646273 — changes success, manifests success, validate (ubuntu-latest) success; docs-drift run 38190646284 —
       drift (full) success. The /code-review medium round (five findings: one fixed, one recorded for UX-2, three
       dismissed in the PR body) is the review half of the gate. Plugin 0.50.0 now on dev, unreleased (0.49.0 and
       0.48.0 unreleased beneath it; the release is the maintainer's). A validate-plugin dispatch on the merged tip was
       started at close (run 38191969253); its per-job result is owed here by the next session.
     Carried to the next builder round, as the handoff comment said: F-502..F-504 (normal) and F-505..F-509 (polish).
     Next: S5 (PUB-1, DSH-3, UX-2) from dev; UX-2 reads the theme section of the plan's As-shipped (S4d) note. The
       proposed UX-3 slot waits for Bradley's confirmation in the plan.
-->

<!-- builder 2026-10-11 (JO-dashboards S4d HANDED OFF — UNMERGED; UX-1 built on feat/jo-dash-s4d-ux → PR #46 to dev; token hb-20261011-01; no bus section rode this session; Bradley signed off on the final screenshots in the session; next free F-511):
     Branch feat/jo-dash-s4d-ux, cut from dev at 7481c46; the feature commit 6269dae, the handoff commit 7ce1db3 (bus +
       canary). PR #46 merges on green CI plus the session's /code-review round plus the sign-off already given. Plugin
       0.50.0 on the branch, unreleased.
     What shipped (UX-1; the plan's As-shipped (S4d) note has the detail): presentation only, every visual value a token.
       Two design rounds with Bradley over the fictional fixtures in the browser pane. Round 1: tabs above a per-tab
       filter bar (the headline first), the program picker, lacks pointers in the bar with the notice where the data
       would be, the Health tab grouped by what the months reach, Show columns + Download current view (CSV), the
       Templates nesting folded with kind labels and the text drawer in place, charts tidied, About reordered, AA
       contrast in both schemes, print on light tokens. Round 2 (his second list): name-on-top filters, a status picker,
       switches for the binary filters, values on every point and bar, sortable scrolling tables with Default order,
       marks and info icons as hover/focus/click tips, cron in words. The T-11 `theme` section (additive; T-11 stays
       schemaVersion 1) and scripts/dashboard-theme.mjs: the default theme as data, the validator (AA text, 3:1 control
       border, distinguishable series under simulated colour-blind vision, a derived dark set, per-token fallback with
       notes), four theme fixtures, a 24-check suite. Golden pages re-baselined twice (once per round). CI steps:
       AGENTS.md and validate-plugin.yml list the new suite; a MAINTAINERS row.
     Review: /code-review medium inline, five findings — the picker popover off-screen under 600 px FIXED; a partial
       light palette with a dark background replaced token by token recorded for UX-2 (the interview collects full
       sets); three dismissed with reasons in the PR body.
     Carried, not this session's scope (UX-1 only, by the kickoff): the V2 polish F-505..F-509 stay OPEN for the next
       builder round; F-502..F-504 (normal) likewise. Proposed to Bradley at sign-off and recorded in the plan: a second
       UI/UX session (UX-3) on real data after S5-V's fix round, before the release scope is set.
     CI on PR #46's head 7ce1db3 was running at close (3 checks green, 2 pending): owed as a per-job quote here.
     Next: S5 (PUB-1, DSH-3, UX-2) from dev once PR #46 merges.
-->

<!-- tester 2026-10-11 (V2 SECOND SITTING "V2.5" @ hb-20261010-01 — X4, X7, X8, X9 PASSED; ENG-3 / ENG-4, DSH-4, TPL-1 / TPL-2 CLEARED; the owed T0 / D0 rulings recorded; F-510 WONTFIX by ruling; nothing logged; next free F-511):
     Under test: dev, clean and level with origin at 2a6ff17 (the first sitting's bus commit; no plugin file changed). Canary: the session
       resumed from the desktop app read no dev-canary (the app loads the marketplace's 0.43.4 copy), so it was resumed in a terminal with
       --plugin-dir; the gs-superadmin:dev-canary skill then reported hb-20261010-01, matching the Under test line. Its cwd is the repo.
     Tenant: production, whoami shown and confirmed by Bradley before the first call (R11); reads only, one call at a time; two re-logins
       at the tester's request ahead of X7 and X4 (no call reached the tenant on an expired token).
     Round type: the continuation of V2 (acceptance): nothing the first sitting did was redone.
     ENG-3 / ENG-4 (CLEARED): X9 PASSED on its bar (plan 195 programs / 299 calls / 2115 s; the skill stated it in one line and asked,
       offering the pull, --sent-since 90d or stop); deviation of record: Bradley chose the pull over the banked stop ("a more comprehensive
       view"): 315 made + 11 reused, 76 split, 0 retried, 2080 s wall, exit 0, four reconciliation checks ok, the pulled-at one second after
       the run began; 65 shown of 195, a watch list for 55 programs. X7 PASSED: estimate.mode selective; the header says selective and names
       the earlier pull's time; the caveat lists the eleven carried months; the closed carried month equal on every cell for the three
       picks across the two snapshots through runQuery, the new rows marked carried; the re-read month equal too. X8 PASSED in a fresh
       workspace session typed by Bradley: Skill(gs-superadmin:email-engagement) ran, report mode, 1 of 573 programs selected, "Plan: 1
       program, 25 calls, ~3 minutes. Pulling now." before the pull, the answer the Programs row's figures as written. X4 PASSED: the
       estimate before the pull (75 calls / 547 s); a watch list for all three programs with both tables; the minimum delivered stated (10)
       and every low-engagement row at 40 or more; no all-other or no-company row (the one hit is the glossary's sentence); the pick
       (the first row of P-busy's low-engagement table, fixed before reading) equal to three direct counts filtered on the company over
       the window; Emails by step present with step and variant names (10 rows); Participant records numbers; the workbook's seven
       sheets (openpyxl under the xlsx skill). Bar defect noted on X7: the report script takes no --from/--to.
     TPL-1 / TPL-2 (CLEARED): T0 choice (5) with the scratch text-less leaders' build open: the Templates tab KEPT on a text-less leaders'
       page, the notice REMOVED (names and figures only; naming an absent search invites a request for it); a later option, subjects shown
       but not searchable on a leaders' page, is backlog (LTR-16); Bradley's open question on how the email nesting reads parks for S4d.
     DSH-4 (CLEARED): D0 (2) three panels CONFIRMED, the parenthetical dropped from the three titles; (3) the one-time months knob CONFIRMED
       as a display width, with the layout ruling for UX-1 that the tab strip sits above a per-tab filter bar (the Health tab ignores the
       month filter by design and only one panel says so); (4) refresh-only notices CONFIRMED; (5) the generated How-to-use prose CONFIRMED
       as the mechanism, wording to UX-1 (its first sentence claims the filters narrow every panel, and "every table has Columns"
       overstates: the customer lists and health tables have none); (7) Sent locked beside a rate CONFIRMED, the Columns control's
       presentation a UX-1 discussion item; (8) 5% fixed CONFIRMED (the Other row is always counted; 5% only arms the notice). Backlog
       from (2): a confidence-adjusted engagement score column on the customer lists (LTR-17; the delivered floor of 10 holds).
     F-510: WONTFIX on Bradley's ruling; the category entry appended to the tenant's workspace file (56 bounce entries, the plugin's
       validator clean) with a dated copy beside it; from the next health pull the sample's exclusion filter drops those rows. The
       cross-tenant residue (the mask misses a domain written with a space) is backlog LTR-18. DSH-3 note: a hand-written definition is
       extra ceremony for an admin; the interview should default it from the label.
     Guard-wiring: see the Walk line. The hooks ARE registered here (/hooks lists the plugin's PreToolUse entry); the guard is inert
       outside a workspace by design, and this session's cwd is the repo. Backlog LTR-19: whether the guard should arm on any gs-admin
       invocation rather than only under a workspace.
     Blind spots: every gs-admin call this sitting made from this session ran unguarded (all reads); the approval prompts are invisible
       to the tester (Bradley pasted the fresh session's ask and reported none here); X8's estimate line is Bradley's report; the
       accounts-on full pull's 55 watch lists were not read beyond the summary; D3 stays a cursory read; the sort flip stays unmeasured.
     CLEANUP § V2: repo side done; validate-plugin run 38176231687 on 2a6ff17 (conclusion in the ledger); workspace deletions deferred to
       § S4d on Bradley's say-so (the real pages are wanted for UX-1); the 278 gap-filled template docs confirmed registered through the
       manifest (278 entries documented 2026-10-10 of 810). Rulings, addenda, backlog and notes recorded in the maintainer's plan. -->
<!-- tester 2026-10-10 (V2 FIRST SITTING @ hb-20261010-01 — the batched verdict after S4c, paused by Bradley to finish in a second sitting V2.5; ten FIXED findings VERIFIED; F-502..F-504 normal and F-505..F-510 polish logged; next free F-511):
     Under test: dev, clean and level with origin at c758021 (the S4c branch merged at a4c01a6 and deleted; no plugin file changed after the
       handoff commit); the gs-superadmin:dev-canary skill read hb-20261010-01 in session, matching the Under test line; plugin loaded from
       the working tree (the workspace's plugin link resolves to it).
     Tenant: production, `whoami` shown to Bradley and confirmed before the first call (R11); reads only, one call at a time. The token
       expired once mid-round (before an email-report sweep); Bradley logged in again; no call reached the tenant on an expired token.
       Bradley re-logged twice more ahead of long batches at the tester's request.
     Round type: ACCEPTANCE for the feature items (first verdicts) and RE-VERIFICATION for the ten FIXED findings (on Bradley's call at
       kickoff). T6 (the two-sitting completeness check) ran first, from the tree: every part present; six suites green in the tree;
       two bank proxies read differently than written (an identifier line count of 7 against "at least 12", all five names defined once
       each; the exec golden carries no Templates panel because the fixture's exec tab is off) — nothing absent, no finding.
     Contract rulings (T0, D0): TPL-1's six executor's choices confirmed (one with a backlog note; the gap-fill driver after three rounds of
       scenarios). Bradley then asked for visuals before ruling on the rest; those were put to him with the real pages: TPL-2 columns
       overruled (a state column yes/no/unclear/unknown beside a separate last-modified column, both sortable), the drawer wording kept,
       the Text button kept (open in place noted), names searched regardless of text (overruled); D0 host confirmed, the kpi "usual"
       confirmed with a backlog note. Owed to V2.5: TPL-2's text-less leaders' tab; D0's customer-list panels, one-time months, health
       notices, About prose, Sent-not-hideable, the 5% threshold. All recorded in the maintainer's plan.
     Calls: the skill walk over every program with sends (plan 35 / 267 s; gap-fill 278 templates in 556 s against 834 estimated, 0 failed;
       re-plan planned 0; pull 36 made + 10 reused, exit 0, reconciled); the adapter refresh with health, the KB, the tenant's category
       file and two test accounts (plan 449 / 3473 s with 95 s of token to spare; run 443 made + 19 reused, 0 split, 0 retried, exit 0,
       all eleven parts, 1757 s; health calls 404 against 408 planned); X2's one-program one-month pull; 12 direct reads through the
       spike's runner (X2, Y4, Y5, Y7, the (p1) arm); one email-report sweep (3 pages, reconciled); the KB writes were the gap-fill's
       (278 template docs through the plugin's own verbs, the manifest recording them) and the round's spec, snapshots and pages.
     Results (detail per check in the five VALIDATION sections):
       ENG-3 / ENG-4: X0 PASSED (deviation: the full set, not the three picks, on Bradley's call; the workbook written with openpyxl rather
         than the xlsx skill), X1, X2 (four direct counts equal the report row, open rate to one decimal), X3 (Bradley's UI read of the
         four email steps against the three template rows, one "(on 2 steps)"), X5 (548 / 67 / 36 equal the analytics page; the 2 internal
         test responses are the ones the rule leaves out), X6 PASSED (data-pulled inside the run step's wall clock; click cells equal the
         snapshot's state on 65 program and 119 template rows; the caveats present). X4, X7, X8, X9 NOT RUN: V2.5.
       HLT-1 / DSH-1 / DSH-5: Y4, Y5 (both-flags unexercised: 0 on the pick's month), Y7, Y9 (8 of 10 read right; the two disputed read
         by Bradley as hand-fed recurring / unsure — not a wrong assignment), Y10 (two labelled folders exact, an unlabelled one reads
         "Folder <id>", a startsWith name rule for the tenant's convention), Y11, Y12 (one wording polish, F-508) CLEARED; Y2 re-read
         clean on the snapshot (0 addresses / five-digit runs / IPv4 in 2740 texts), the payload shape logged F-510; Y8 CLEARED on its
         as-of and caveat clauses (its run-state clause moot since F-491: those fields are unset on this tenant). Spike arm (p1)
         ANSWERED (SPIKE-NOTES). The section is CLEARED.
       DSH-2: Z1 (both halves), Z3 (every filter, the engine equal on both recorded states), Z4, Z5 (offered tab, accounts-off in the
         three places and the filter, the recipients toggle), Z6 (Excel: 0 formula cells, rates as fractions, visible columns only;
         neutralisation unexercised, no name starts with an operator), Z7 (2.33 / 0.70 MB; 211 ms to load; sub-second redraws, by
         Bradley's feel too), Z8, Z9, Z10 CLEARED. The section is CLEARED; F-503 and F-505 logged from it.
       DSH-4: D1 (health 0.21 MB on the page, no sample table, every bounce row categorised), D2 (six panels; the chips move the lists;
         the Other signal; the expected toggle), D3 (dark: "seems ok"), D4 (0 domain values, 0 link values, 0 template text, no Health
         or Templates tab, definitions without source detail), D5 (5 of 5 rows equal the report; a tile equals the total row; the lists
         equal programHealth), D6 (lists read right; the Finished / Schedule ended split questioned: F-502), D7 (stale and lost-part
         banners on the admin pages, none on the leaders'), D8 (two health CSVs open clean) CLEARED. OPEN only on D0's remaining choices.
       TPL-1 / TPL-2: T1 (the gap-fill end to end; 278 docs with their link readings: 220 none-tracked, 24 tracked, 34 unreadable; the
         Subject column on 119 of 119 rows), T2 (two edited, two not, one recently sent, as Bradley knows them), T3 (three terms against
         email-report: 20 = 20 and 56 = 56 in scope; the token-label term 35 against 1, the 34 extra all merge-field labels — the
         documented divergence), T4 (Bradley recognised the text; a readability note to backlog), T5 (a tracked never-clicked template
         reads a real 0%, a links-none-tracked one "Not tracked", an unreadable one "(tracking unknown)"; the plan's unread 104 -> 0),
         T6 CLEARED. OPEN only on T0's one remaining choice.
       FIXED set: F-485, F-486, F-492, F-495, F-496, F-497, F-498, F-499, F-500, F-501 VERIFIED (verdict lines under each).
     Logged: F-502 normal (an ended one-run cron window with nothing in flight reads Schedule ended, not Finished; the grouping trait
       follows; Bradley's ruling after the two-day case was named); F-503 normal (copy lines for list-nested settings carry `[]`
       placeholders and miss the writer's dotted-path grammar); F-504 normal (refresh cost scales with categories x classes: 330 calls
       for 55 categories; the seconds estimate 2x high); F-505 polish (the program list and its count say neither what set they hold nor
       follow the month and status filters); F-506 polish (two caveats share one id; the page keeps one); F-507 polish (token.fits
       ignores the gap-fill it quotes); F-508 polish (a panel description reads "the top N" for a lowest-N sort); F-509 polish (the
       unclassified caveat fires with "0 ... of 0" when only the step part has unknowns); F-510 polish, proposed WONTFIX (an address
       whose domain the server wrote with a space reaches the terminal-only sample payloads; the ruled remedy is a tenant category).
     Rulings and notes in the maintainer's plan: R10's drill level answered (program and email suffice); the one-day-window shape under
       LTR-11 and as a DSH-3 trait hint; six "feels wrong" notes for UX-1 / DSH-3 (status quick-pick back to "sent in this window",
       the program list on click, the filter bar's layout and Reset placement, the two notices in the filter bar); backlog items for a
       day-grain edited flag, the tile basis, and a formatted plain-text drawer.
     Blind spots:
       - The mutating-command guard path was not probed this sitting (owed to V2.5), and the approval prompts are invisible to the
         tester (Bradley pasted none this sitting).
       - X4 (accounts and step detail), X7 (selective refresh), X8 (a plain question in a fresh session) and X9 (the ask before a long
         pull) are unmeasured; the account grain was pulled by no run this round.
       - D3 is Bradley's cursory read; the designer's pass is S4d.
       - The driver's name-sort second click hit a detached header (a probe fault); the sort flip is unmeasured by the driver.
       - The template gap-fill was measured on one tenant where every fetch succeeded; the failed-fetch path is the suite's only.
     Workspace (tenant data, never in the repo): the zz-test spec with its saved copy and export; the report snapshot and the dashboard
       snapshot in <slug>/reports-adhoc; the two pages and three scratch builds; the round notes, driver, direct reads and checks in the
       workspace's tmp folder; the 278 new template docs stay in the KB (CLEANUP-PLAN: kept). CLEANUP-PLAN section V2 NOT run.
     Owed by V2.5: X4, X7, X8, X9; the remaining T0 / D0 rulings; the guard-wiring line; Bradley's call on F-510's remedy; then
       CLEANUP-PLAN section V2 and the verdict addenda. -->
<!-- builder 2026-10-10 (JO-dashboards S4c MERGED — PR #45 merged to dev (a4c01a6) on green CI plus its review round, the plan's gate; no tester round before the merge; nothing logged; VALIDATION section TPL-1 / TPL-2 T0..T6 owed by V2 as banked; next free F-502):
     Merged on Bradley's go-ahead, as a merge commit (as #36 to #44 were); the branch deleted, local and remote. CI on the
       head 2a18433, per job: GitGuardian Security Checks pass; validate-plugin run 38091510476 — changes success,
       manifests success, validate (ubuntu-latest) success; docs-drift run 38091510563 — drift (full) success. The
       /code-review medium round (seven findings: three fixed, four dismissed in the PR body) is the review half of the
       gate. Plugin 0.49.0 now on dev, unreleased (0.48.0 unreleased beneath it; the release is the maintainer's).
     V2 runs next: T6 (the completeness check for the two-sitting build) first, from the tree, then T1..T5 on the tenant
       with the DSH-4 D0..D8, DSH-2, HLT-1 / DSH-1 / DSH-5 and ENG-3 / ENG-4 sections as banked. The local carry-over
       file the first sitting wrote is spent and removed.
-->
<!-- builder 2026-10-10 (JO-dashboards S4c HANDED OFF — UNMERGED; TPL-1 and TPL-2 built on feat/jo-dash-s4c-templates → PR #45 to dev; token hb-20261010-01; no bus section rode this session; verdict at V2; next free F-502):
     Branch feat/jo-dash-s4c-templates, cut from dev at 0b8f4b9 (S4b merged, 3de74e1); one WIP commit 761958c from the
       first sitting (stopped early on Bradley's request), the feature commit da34bdf, then the handoff commit f6a6081
       (bus + canary), then this comment. PR #45 to dev, open and UNMERGED: it merges on green CI plus its review
       round, before V2 (the batched verdict after S4c). Plugin 0.49.0 on the branch, unreleased.
     What shipped (TPL-1, TPL-2; the plan's As-shipped (S4c) notes have the detail): the adapter reads each referenced
       template's current text from the KB doc into dimensions.templates[].content (tokens rendered through
       jo-report's renderer; asOf, modified, the month-grain "edited after last send" flag; never HTML) and its
       link-tracking reading from the doc's new linkTracking bullet (doc-lib readLinkTracking with the engine's link
       rules; the --link-settings file still overrides); one new cheap base read (template-months) gives the plan the
       referenced set; the plan prices the template gap (missing, behind, unread) and writes the three files
       email-report's gap-fill commands take; the skill asks (fill at 50 or fewer without asking, else all / first 50
       / none) and runs register, mark, describe-batch within the budget, then re-issues the plan; the pull never
       fetches a template. T-10 additive (content, lastSendMonth, meta.templates, honesty.templates, four caveats);
       T-11 additive (the templates panel type with a snippet knob, pages[].templateContent, both presets' Templates
       panel, the F-486 refusal now covering the templates tab). The engine's templatesView, searchTemplateContent
       (mirroring email-report search; the A-6 differential over the fixture KB agrees on ten term sets with the two
       documented divergences: a term inside a raw token key, and a token's label) and templateContent; the runtime's
       Templates tab (sortable table, program and step drill, search form with marked snippets, the content drawer,
       CSV, the Emails and Steps tables' Text links; hash q/qa/qw/ts/td/tpl); a leaders' page carries no text unless
       the spec opts in; the size report counts the text's share; the ENG-3 report's Subject column.
     Verified offline: the verbatim battery, every suite green (engagement 338, query 134, page 159, spec 39, report
       54, contract 293, doc-lib 294, template-doc, describe-batch, jo-report, the tracer; data/reader-shapes.json
       moved as the renderer now observes the link maps), the four gates, plugin validate, npm run typecheck (the one
       red is the known git-ignored handoffs file), the plugin bundle rebuilt with no drift, npm run build at the
       pinned CLI reproducing the committed output (date stamps only, reverted). /code-review medium: seven findings,
       three fixed (an orphan template doc with no inventory entry routed to register-then-describe rather than to
       mark, which refuses such a key; the plan's referenced count carries designOnly beside it; a design-only
       template joined the fixture and the tests), four dismissed with reasons in the PR body.
     Banked for V2: dev/VALIDATION.md section TPL-1 / TPL-2, T0 to T5, keyed to hb-20261010-01 (the executor's choices
       for Bradley at T0 are listed in the As-shipped notes). Nothing logged on the bus; next free F-502.
-->
<!-- builder 2026-10-09 (JO-dashboards S4b MERGED — PR #44 merged to dev (3de74e1) on green CI plus its review round, the plan's gate; no tester round before the merge; F-486, F-492, F-495..F-501 stay FIXED for V2; VALIDATION section DSH-4 D0..D8 owed by V2 as banked; next free F-502):
     PR #44 (feat/jo-dash-s4b-views) was merged to dev on Bradley's go-ahead. The gate for S2 to S4c is green CI plus
       a completed /code-review round, with the one batched verdict at V2 after S4c (SESSION-PROMPTS header); Bradley
       asked whether a tester round was owed first, was told it was optional under that gate, and chose the gate as
       written. Merge commit, as #36 to #43 were; the branch is deleted, local and remote.
     CI on the PR head d48d863, QUOTED per job after completion: GitGuardian pass; validate-plugin 37998834674 changes
       success / manifests success / validate (ubuntu-latest) success; docs-drift 37998834652 drift (full) success
       (the push-triggered pair on 6caeaeb, 37998524693 and 37998524737, cancelled when the bus commit superseded them).
     CI on the merged tip 3de74e1, QUOTED per job after completion (re-stamped the same day): validate-plugin
       37999766315 changes success / manifests success / validate (ubuntu-latest) success — success; docs-drift
       37999766279 drift (full) cancelled (superseded by the bus commit bb4d205 pushed minutes later, whose docs-drift
       37999876437 drift (full) success — success; validate-plugin did not run on bb4d205, a bus-only change outside
       its paths). The dev tip bb4d205 therefore carries drift (full) success and the merged tip's validate suite.
     Statuses: unchanged from the handoff block below — the nine FIXED findings are verified at V2 by their Judge
       lines; F-495 (normal) gates the release, not the merge (the same ruling as the S3b close-out). The Under test
       line and canary keep hb-20261009-01 (a merged branch's last token, as after S4a's and S3b's merges); S4c's
       handoff re-stamps them.
     Plugin 0.48.0 on dev, unreleased (one release for the whole program). Open PRs to dev: none. Issues #11 and #12
       unchanged. Next: S4c (TPL-1 + TPL-2) from dev. -->

<!-- builder 2026-10-09 (JO-dashboards S4b HANDED OFF — UNMERGED; DSH-4 built on feat/jo-dash-s4b-views → PR #44 to dev; token hb-20261009-01; F-486, F-492 (third fix, with its Redesign line), F-495..F-501 FIXED; verdict at V2; next free F-502):
     Branch feat/jo-dash-s4b-views, cut from dev at 600326f; one feature commit 6caeaeb, then the handoff commit 729ab8c
       (bus + canary), then this comment and the flips. PR #44 to dev, open and UNMERGED: it merges on green CI plus
       its review round, before V2 (the batched verdict after S4c). Plugin 0.48.0 on the branch, unreleased.
     What shipped (DSH-4, the plan's As-shipped (S4b) note has the detail): the presets carry their panels (admin 16,
       exec 6; option A, Bradley's one design answer this session, from a rendered wireframe); five panel types (kpi,
       bar, line, table, watchlist) and four typed health views (health-silent {days}, health-reasons {showExpected},
       health-schedules {staleAfterDays}, health-one-time {months}) checked per type at change; T-11 additive
       (pages[].dateDefault, the health types, knobs optional); one engine function per view kind in
       engagement-query.mjs, the runtime laying out results only (PAGE_MODEL_VERSION 2); hand-drawn SVG from tokens
       with a table fallback; the About tab (R26); stale, health and caveats banners; the copy lines are the entry
       command's (change / refresh); the actions seam null on every page; a leaders' page without health or account
       names unless opted in, its recipients values withheld (keyed on the covers path).
     The kickoff batch, each with a Judge line: F-486 (presets cover every on tab; a listed set leaving one empty is
       refused; Templates draws its lack), F-492 (Redesign: the span suppressing the token and number rules only; the
       email, uuid and ipv4 rules over the whole text; the class test gained the URL-path address case), F-495 (bounce
       kind from the kind alone), F-496 (bounce samples labelled other; the caveat split by part), F-497
       (STEP_REMAINDER), F-498 (why on cannot-judge alone), F-499 (one pass), F-500 (comments), F-501 (kindOf with
       stored).
     Verified offline, the fictional acme fixtures and the signals KB variant only, no gs-admin call: dashboard-page
       148 checks (goldens page-golden-admin/exec.html), dashboard-spec 37, engagement-query 123, contract-conformance
       289, engagement 324, engagement-report 52, dashboard-groups 39, trace- and emit-reader-shapes; check-doc-drift,
       check-stale-facts, check-imports, check-instance-data green; npm run typecheck clean but for the git-ignored
       handoffs tool; claude plugin validate pass; the CI battery 43 pass with 4 known-cause reds (the date-stamp
       re-stamps of a full build and the same tsc line). /code-review medium on the tip: six findings, all fixed
       before the commit (knobs optional as the typedef says; the About redaction keyed on the covers path, not the
       label; one rate predicate in the engine; the caveats computed once per page; the threshold-over-window fallback
       pinned on a shortened fixture window; the cross-program watch list's CSV carrying its per-program rows, R27).
       Both presets looked at in a browser, light and dark.
     Banked: dev/VALIDATION.md section DSH-4, D0..D8, keyed to hb-20261009-01, owed by V2 (D0 is Bradley's reading of
       the As-shipped note: the executor's choices — the kpi usual as the closed months per month, the one-time months
       knob default 6, the 5% Other threshold, the chip set 14/30/60/90 beside the spec's own).
     Reload: /reload-plugins (scripts, tests and fixtures only; no skill, hook or MCP change, so no walk is owed).
     Blind spots (hb-20261009-01): on the header's line — no tenant pull; no mutation sweep over the new renderers;
       the kpi usual and the months knob are executor's choices; the About How-to prose is hand-written; light and
       dark judged by eye; the threshold fallback unmeasured on a short tenant pull.
     Noticed, not changed (for Bradley): a leaders' About describes the admin page's panels too (describeSpec lists
       every page's panels; the About reads the spec's own words); an admin Engagement tab over a pull with accounts
       off shows three accounts-off notices (one per customer list); the page suite's no-network check now allows a
       URL as TEXT (the About names vendor help links in prose, never as a request).
     CI on PR #44's head 6caeaeb: not quoted here — the runs were pending at close; quoted per job after completion in
       a re-stamp (F-340 rule). Open PRs to dev: #44 only. Issues #11 and #12 unchanged. -->

<!-- builder 2026-10-09 (JO-dashboards S3b CLOSED OUT — PR #43 merged (cb56423) after V4; F-484, F-491 VERIFIED; F-492 REOPENED (second), F-495 OPEN (normal), F-496..F-501 OPEN (polish) from the close-out review; F-486 still rides S4b; next free F-502):
     PR #43 (feat/jo-dash-s3b-health-batch) was merged to dev on Bradley's go-ahead, on green CI plus its review round.
       CI on the verified head f21733f (V4 at d52bebb, the pointer re-stamp after it) read per job: validate-plugin
       changes, manifests and validate (ubuntu-latest) pass; docs-drift drift (full) pass; GitGuardian pass (the tester's
       pointer comment above quotes the run ids). Merge commit, as #36 to #40 were; the branch is deleted, local and remote.
     The review round: the original batch (a5787bc) had its /code-review at the first handoff; the three fix rounds
       (30d69b9, f55d942, 3ee6d27 — about 1,400 lines in engagement.mjs and engagement-query.mjs) had none, so one ran
       today over a5787bc..f21733f at medium before the merge was recommended. Eight findings, none a merge blocker:
       the mask's protected URL span suppresses the email rule too (F-492 reopened, its second: polish, the samples are
       terminal-only and 0 addresses were measured on the tenant's texts at V2 and V3; rule 5 owes a Redesign: line);
       a bounce category written `expected: false` reads kind program-error (F-495, normal: a tenant's file is read
       wrong); the bounce samples are matched against an empty list, so every one reads unclassified and the
       unclassified-wordings caveat misdirects (F-496, the mechanism behind V4's two-labels residual); the overlap
       caveat's parts test (F-497); signals.why on judged programs (F-498, V4's residual); plan-time rescans of base
       (F-499); two stale "newest first" comments (F-500, V3's residual); rowKind duplicating kindOf (F-501).
       Bradley's call on the mask gap, asked before the merge: merge as verified now and fix at S4b's kickoff — the
       reach is his own workspace snapshots, nothing ships before S4b (0.47.0 unreleased), and an OPEN normal finding
       gates the release, not a feature merge.
     Backlog (the maintainer's plan, LTR-11 and LTR-12, from Bradley's V4 rulings): an admin's acknowledgement of a
       program the lists flag correctly on the data (the nine one-run cron windows on Schedule ended; a known false
       alarm for a time), and a way to propose invariant cores from novel wordings into the tenant's category file
       (ruling 12 stands: a wording no category knows is one explicit state, working as intended). Both are backlog,
       not findings, on his word; F-496 carries only the caveat and label defect that is fixable now.
     Statuses: F-484 VERIFIED, F-491 VERIFIED by ruling (both archived at the next release). F-485 FIXED (S4a's; V2).
       F-486 OPEN rides S4b. F-492 OPEN (reopened), F-495..F-501 OPEN: S4b's kickoff batch, named in its prompt.
     VALIDATION § HLT-1 / DSH-1 / DSH-5 stays OPEN for V2 (Y4, Y5, Y7 to Y12 owed; Y0 to Y3, Y6, Y13 to Y20 settled).
       The Under test line and canary still read the merged branch's last token (hb-20261008-02), as after S4a's merge;
       S4b's handoff re-stamps them.
     Plugin 0.47.0 on dev, unreleased (one release for the whole program).
     CI on the merged tip cb56423, QUOTED per job after completion:
         validate-plugin 37976806147 (dispatch): changes success / manifests success / validate (ubuntu-latest) success → success
         docs-drift 37976810200 (dispatch): drift (stripped) success / drift (full) success → success
         the push-triggered pair, superseded by the dispatches: validate-plugin 37976782145 changes success, manifests and
           validate cancelled → cancelled; docs-drift 37976781942 drift (full) cancelled → cancelled
         GitGuardian: no check run on cb56423 (it ran on the PR head f21733f, pass, quoted above); 9 check runs on the commit in all.
     Open PRs to dev: none. Issues #11 and #12 unchanged. -->

<!-- tester 2026-10-09 (S3b FIX ROUND 3 verdict @ hb-20261008-02, V4 — F-484 VERIFIED; F-491 VERIFIED by Bradley's ruling; Y2, Y20 CLEARED, Y6 CLEARED by ruling; PR #43 stays unmerged; next free F-495):
     Under test: feat/jo-dash-s3b-health-batch, clean and level with origin at ceca718; the gs-superadmin:dev-canary skill read
       hb-20261008-02 in session, matching the Under test line; plugin loaded from the working tree (the workspace's plugin link
       resolves to it).
     Tenant: production, `gs-admin whoami` shown to Bradley and confirmed before the first call (R11); reads only, one call at a
       time, each pull one sequential process with nothing beside it. The token expired twice (once before the first call, once
       before the refresh); Bradley logged in both times, and no call reached the tenant on an expired token.
     Round type: RE-VERIFICATION of F-484 and F-491 by their Judge lines plus VALIDATION Y2 (participant half), Y6, Y20 as
       re-banked for V4. The pass bars were told to Bradley before the first call. Calls:
         - the skill's plan and run without the refresh (plan 19 calls; run 196 made + 20 reused; exit 0);
         - Y2's direct grouped COUNT (a server timeout, retried once, exit 0);
         - one narrow count for the drifted program;
         - after the refresh, the re-plan (1 call) and run (1 made, 213 reused), exit 0.
       The only writes were the workspace KB, through the skill's three commands (20 programs, nothing else), plus the tenant's
       category file and the local ideas file, both on Bradley's word and outside the repo.
     Results (detail under each section and in VALIDATION section HLT-1 / DSH-1 / DSH-5):
       F-484 VERIFIED.
         - Every bar item holds.
         - The 28 unclassified wordings, all bounce text, were read by Bradley as bad-address variants.
         - He ruled novel wordings flagged as unknown to be working as intended (ruling 12).
         - My reopen recommendation, made on the typedef's narrower line, was withdrawn.
       F-491 VERIFIED by Bradley's ruling.
         - Items 1 to 5 PASS.
         - Item 6 ("one-offs read Finished again") held for 2 of 11; 9 read Schedule ended, because their documented
           schedule is a single-run cron window.
         - Bradley: correct on the data available; an admin acknowledgement is a future backlog item.
       VALIDATION: Y2, Y20 CLEARED; Y6 CLEARED by ruling.
     Noticed, not findings (in the report to Bradley):
       - the bounce remainder's two labels (`other` in the bounce table, `unclassified` in the samples), and the
         `unclassified-wordings` caveat's report-bug remedy, which cannot teach a shipped bounce list that is empty by design;
       - the skill's step-2 ask says the behind programs "would read Cannot judge yet", while they are judged from their doc
         and flagged;
       - a Finished or Schedule ended row can carry `signals.why` too-new, a cannot-judge reason, where no list uses it;
       - the guard asks on a non-invoking mention of the CLI's name (both asks carried the inert-operand caveat).
     Tester slip, workspace only: a dry run of the round's check script over the V3 snapshot overwrote V3's derived lists file.
       It was regenerated from the V3 head's own code over the V3 snapshot, and its counts match V3's record.
     Blind spots:
       - Step 4 (the report) was not run, so the caveats' rendered text was read from code, not a report.
       - The 3 Paused behind programs carry `docBehind` in `honesty.kb` only; no list judges them.
       - The 25 added bounce patterns were measured on order 10^3 sampled raw texts, not a tenant-wide census (the reason
         field takes no filter or group).
       - The mutating-command guard path was not probed this round.
       - The approval prompts are invisible to the tester: Bradley pasted both.
     Workspace (tenant data, never in the repo): the snapshots and their lists in <slug>/reports-adhoc
       (engagement-report-20261009-0817, -after); run directory report-20261009-0817; the round notes, direct reads and check
       scripts in the workspace's tmp folder; the tenant's category file (30 -> 55 bounce categories, backup beside it).
     PR #43 stays unmerged: no open normal finding remains on F-484 or F-491; the merge is Bradley's. -->

<!-- tester 2026-10-09 (S3b — POINTER RE-STAMPED after the fix-round-3 verdict @ hb-20261008-02 (V4): F-484 VERIFIED, F-491 VERIFIED by Bradley's ruling; PR #43 stays unmerged; next free F-495):
     Branch: feat/jo-dash-s3b-health-batch at d52bebb (the verdict commit). PR: #43 to dev, open, unmerged, MERGEABLE CLEAN.
     Status transitions riding the branch (re-stamps the builder's round-3 handoff block below, which says both REDESIGNED; their
       headers read OPEN at the handoff): F-484 OPEN -> VERIFIED; F-491 OPEN -> VERIFIED (by ruling). Nothing new logged; next free F-495.
     VALIDATION section HLT-1 / DSH-1 / DSH-5 (on the branch): Y2 (participant half), Y20 CLEARED; Y6 CLEARED by ruling.
     CI on d52bebb, QUOTED per job after completion:
         validate-plugin 37973628515: changes pass / manifests pass / validate (ubuntu-latest) pass
         docs-drift 37973628529: drift (full) pass
         GitGuardian Security Checks: pass
     Open PRs to dev: #43 only. The merge is Bradley's. Detail: the tester comment above and the Walk (hb-20261008-02) line. -->

<!-- tester 2026-10-08 (S3b FIX ROUND 2 verdict @ hb-20261008-01, V3 — F-492 VERIFIED; F-484 REOPENED (third), F-491 REOPENED (second since its Redesign); Bradley ruled NEITHER deferred; Y19 CLEARED, Y6 CLEARED on its bar, Y2 (participant half) FAILED; PR #43 stays unmerged; next free F-495):
     Under test: feat/jo-dash-s3b-health-batch, clean and level with origin at b434add; the gs-superadmin:dev-canary skill read
       hb-20261008-01 in session, matching the Under test line; plugin loaded from the working tree (the workspace's plugin link
       resolves to it).
     Tenant: production, `gs-admin whoami` shown to Bradley and confirmed before the first call (R11); reads only, one gs-admin
       call at a time, the pull one sequential process with nothing beside it; one re-login by Bradley when the token expired
       between calls (the refused call never reached the tenant).
     Round type: RE-VERIFICATION of F-484, F-491, F-492 by their Judge lines plus VALIDATION Y2 (participant half), Y6, Y19 as
       re-banked for V3; pass bars written down and told to Bradley before the first call. Calls: the full health pull with Y1's
       flags and the workspace category file, no --previous (plan 17, run 194 made + 18 reused, exit 0, nothing failed); one direct
       grouped COUNT of the refusals over the day window (Y2); on Bradley's request, one direct read of four Admitting-nobody
       programs' refusals and one live `jo programs describe` of an undocumented program (Y6); one declined guard probe.
     Results (detail under each section and in VALIDATION section HLT-1 / DSH-1 / DSH-5):
       F-484 REOPENED, third reopen: the redesign's window and order hold on every structural arm (withFailures = the direct
         count, 64 of 64 per program; one window object for the count and every page; no empty pick; OccurrenceCount DESC), and
         the dominant wording now reaches the sample; but `Custom field contains Invalid value {null} for EMAIL data type` matches
         no pattern (the shipped `no-email` spells the standard field's name), so it reads kind null in failureSamples and
         program-error in entrySamples. Bradley: unknown wordings flagged as needing investigation; the repo able to classify them.
       F-491 REOPENED, second since its Redesign: every list read true by Bradley (Schedule ended 19 and none of the 15 live
         syncs; Step errors 0; the quarterly program too-new; the doc-stale program and the four newly visible Admitting-nobody
         programs read true on his knowledge); but a program with no KB doc reads ingest `one-time` and counts as a one-off for
         Finished from a default (live: a daily cron); 12 programs on this pull have no doc. Bradley also: three closed months
         is long for a daily program.
       Disposition: Bradley ruled both NOT deferred ("reopen but not deffered"; "don't defer"); rule 5 and the valve leave a
         redesign as the only next FIXED for each.
       F-492 VERIFIED: 30 of 30 captured wordings are their own mask (one trims); 0 addresses, IPv4 or five-digit runs in the
         earlier rounds' texts; Bradley confirmed hosts unmasked (nothing reaches the repo or a page).
       VALIDATION: Y19 CLEARED; Y6 CLEARED on its bar (the lists; F-491 reopened on the Fix note's own claim); Y2's participant
         half FAILED (F-484).
     Noticed, not a finding (in the report to Bradley): his idea to dismiss an Admitting-nobody flag for a time when it is a
       known false alarm; engagement.mjs ~1092's comment still says a sample reads newest first (the code orders by
       OccurrenceCount).
     Blind spots: the four newly visible Admitting-nobody programs and the undocumented program were read beyond the 25 sampled
       only by the two extra calls; the digit-host masking was measured on earlier rounds' texts, not this pull's; the approval
       prompt is invisible to the tester: its text was pasted back by Bradley.
     Guard-wiring: `gs-admin jo p pause --help` drew the guard's ask ("Mutating Gainsight command: gs-admin journey programs pause",
       both tenants named, production flagged; Bradley pasted the rendered text); Bradley declined it.
     Workspace (tenant data, never in the repo): snapshot <slug>/reports-adhoc/hb1008-health.json with its lists; run directory
       hb1008-health; the direct reads, the live describe and the round notes in the workspace's tmp folder.
     PR #43 stays unmerged: open normal findings (F-484, F-491) gate the release, not this merge; the merge is Bradley's. -->

<!-- builder 2026-10-08 (S3b FIX ROUND 3 HANDED OFF — UNMERGED, riding the same branch; verdict at V4):
Branch feat/jo-dash-s3b-health-batch → PR #43 to dev (open, unmerged; merges on green CI plus its review round after V4, on Bradley's go-ahead). Token: hb-20261008-02.
F-484 REDESIGNED a second time (third reopen; the model replaced: literal whole-sentence matching with per-table defaults for a miss — now the invariant core of a product wording, and "unclassified" / kind "unknown" as one explicit state everywhere) and F-491 REDESIGNED (second reopen since its first Redesign; the model replaced: the schedule read from the KB doc only with a missing doc read as a one-off — now the KB is the ONE source, what it lacks is named and judged as unknown, and the email-engagement skill OFFERS a narrow refresh of exactly those programs). Both were taken from the problem statement up with Bradley in session; neither deferred (his ruling). Each carries Redesign:, Fix:, Judge:, a mutation copy-out (8 of 8 as predicted, predictions written first) and a Sibling sweep line. F-486 (polish) stays carried to S4b; F-485 (FIXED, S4a's) untouched.
Ordering: nothing pending re-arranges what V4 verifies. The SKILL.md of email-engagement changed (step 2: the ask and the narrow refresh), so V4 owes its walk (Y20); the skill is model-invocable, so the tester session invokes it.
Measured before building (production, reads only, six calls on Bradley's token; shapes in dev/S3B-FIX-ROUND-BRIEF.md § Round 3, nothing tenant-specific in the repo): the refusal reason field is a JSON-path field with no filter, group or sort (no census possible); the sources object and the program list carry no cron (the list carries modified_date); the null-address wording has three field labels live, one refused 49,467 times on the dominant program; every other wording on two 2000-row pages matched a shipped category.
Rulings applied: Bradley's of 2026-10-08 in this session, recorded under HLT-1 in the plan as rulings 11–13 (the invariant core; unclassified as one explicit, actionable state; the KB as the one source with the narrow refresh offered on a build or a refresh).
Verified offline: suites engagement 323, query 112, contract 284, page 103, groups 39, spec 31, report 52 green; goldens regenerated (snapshot, query, report); reader shapes regenerated (19 commands, 871 keys); typecheck clean but for the git-ignored handoffs tool (known); check-stale-facts and check-doc-drift green. Additive fields (kind "unknown", category "unclassified", occurrences on failureSamples and entrySamples, dimensions.programs[].modifiedAt, honesty.kb, estimate.kb, two caveats) moved typedef, pin and goldens together; schemaVersion stays 1. Renamed on this unreleased branch: the category id no-email → invalid-field-value.
Banked: dev/VALIDATION.md § HLT-1 / DSH-1 / DSH-5 re-banked for V4 (Y2's participant half and Y6 replaced again; Y20 new: the ask and the narrow refresh walked), keyed to this token. Reload: /reload-plugins (scripts and one skill changed; no hook). -->

<!-- builder 2026-10-08 (S3b FIX ROUND 2 HANDED OFF — UNMERGED, riding the same branch; verdict at V3):
Branch feat/jo-dash-s3b-health-batch → PR #43 to dev (open, unmerged; merges on green CI plus its review round after V3, on Bradley's go-ahead). Token: hb-20261008-01.
F-484 REDESIGNED under rule 5 (second reopen; a `Redesign:` line names the model replaced: picks ranked over one window and pages read over another, newest first — the per-program sample is a mechanism born this release, and this is its one redesign; what remains on it after V3 is deferred past the version being cut, never patched a third time), F-491 FIXED (a tune of the redesigned model after its first reopen: the live schedule, a stale doc, three kinds, a too-new program), F-492 FIXED (hosts unmasked on Bradley's lean; a URL's path protected). Each with Fix:, Judge:, a Sibling sweep line; F-484 and F-491 carry the mutation copy-out (8 of 8 as predicted, predictions written first). F-486 (polish) stays carried to S4b; F-485 (FIXED, S4a's) untouched.
Ordering: nothing pending re-arranges what V3 verifies; the F-492 fix was taken last because the F-484 samples it masks are what V3 reads.
Measured before building (production, reads only, three calls on Bradley's token, the rest offline over V2's snapshot in the consumer workspace; shapes in dev/S3B-FIX-ROUND-BRIEF.md § Round 2, nothing tenant-specific in the repo): 64 programs with refusals still happening in the day window; --order-by OccurrenceCount works; the newest page of the largest program hides its dominant wording, the most repeated page shows it on 75 of 100 rows; the 15 false Schedule ended reads each carry a live participant sync beside an ended job schedule; the 6 Step errors programs are all "other"; the false No recent sends has one month of history.
Rulings applied: Bradley's of 2026-10-08 as the tester recorded them under F-491 and F-492 (three kinds; hosts unmasked; a schedule over with the sync running is not over; a quarterly intake on a monthly cron is not silent), recorded under HLT-1 in the plan as rulings 7–10.
Verified offline: suites engagement 319, query 112, contract 284, page 103, report 52, groups 39, jo-report, audit-active, tenant-deps green; reader-shape trace green and data/reader-shapes.json regenerated (19 commands, 867 keys); typecheck clean; check-stale-facts and check-doc-drift green. The additive fields (`kind` on failureSamples, entrySamples and stepFailures rows; `meta.health.samples[part].window` and `.counts`) moved typedef, pin and goldens together; `schemaVersion` stays 1.
Banked: dev/VALIDATION.md § HLT-1 / DSH-1 / DSH-5 re-banked for V3 (Y2's participant half and Y6 replaced again; Y19 new), keyed to this token. Reload: /reload-plugins (scripts only; no skill or hook changed, so no walk is owed).
Blind spots: no tenant pull was made with the redesigned samples (the three reads were counts and two sample pages on the largest program); the lists are re-read true only by Bradley at V3 (Y6); hosts unmasked is his lean, not yet his verdict (Y19); a host carrying a digit still masks as an id (accepted, unmeasured on the tenant's wordings beyond the 30). Next free F-495.
-->

<!-- tester 2026-10-08 (S3b FIX ROUND verdict @ hb-20261007-03, V2 — F-488, F-489, F-490, F-493, F-494 VERIFIED; F-484 REOPENED (second), F-491 REOPENED (the model, after its Redesign), F-492 REOPENED; Y17, Y18 CLEARED; Y2 (participant half) and Y6 FAILED; PR #43 stays unmerged; next free F-495):
     Under test: feat/jo-dash-s3b-health-batch, clean and level with origin at 244b0dc; the gs-superadmin:dev-canary skill read
       hb-20261007-03 in session, matching the Under test line; plugin loaded from the working tree (the workspace's plugin link
       resolves to it).
     Tenant: production, `gs-admin whoami` confirmed the host before the first call; reads only, one gs-admin call at a time (each
       pull one sequential process, nothing beside it); one re-login by Bradley when the token expired between calls (no call
       reached the tenant on the expired token).
     Round type: RE-VERIFICATION of the eight FIXED findings by their Judge lines plus VALIDATION Y2 (participant half), Y6, Y17,
       Y18 as re-banked at this token; pass bars written down before the first call. Calls: the full health pull, plan 16 and run
       191 made + 16 reused against an estimate of 196, exit 0, nothing failed, every health part read; a three-program pull at
       --sample-programs 1, plan 15 and run 141 + 16 reused, exit 0; one live `jo p describe` (Y6, on Bradley's request to check
       the KB live); one direct `rp run` of one program's uncategorised step text; Y18's five direct counts (the tenant-wide total
       timed out server-side once; scoped to the selected programs as the adapter scopes it, all five answered); F-489's one
       describe on a scratch KB; one declined guard probe.
     Results (detail under each section and in VALIDATION section HLT-1 / DSH-1 / DSH-5):
       F-484 REOPENED, second reopen: every sample call names one program and the cap names the rest, but the picks are ranked
         over the month window and read over the day window — 10 of 25 participant picks and 17 of 25 bounce picks returned 0 rows,
         were counted as sampled, and named nowhere. Rule 5 and the born-this-release valve now apply (the builder's and Bradley's
         call).
       F-491 REOPENED (first since its Redesign: the model): admitting-nobody, finished, ok, and one of two no-recent-sends read
         true to Bradley; schedule-ended reads false for 15 of 35 (the reader picks an ended job schedule over the live participant
         sync), step-errors false for 6 of 6 (a two-valued expected flag over Bradley's three kinds: business rule, bad-address
         error, program error — ruled in session), and a quarterly-intake program reads no-recent-sends.
       F-492 REOPENED: nothing the bar named survives, but the widened mask takes product text — 11 of the 30 accepted bounce
         wordings can no longer be captured from a sample (host rule 7, token class 4). Bradley is open to hosts unmasked so long as
         nothing reaches the public repo, and asked that the builder be shown the impact (recorded in the section).
       F-493, F-494, F-488, F-489, F-490 VERIFIED (F-494 on a patched copy of a real KB shape; F-488 over the previous day's list
         pages; F-489 with refresh step 3b executed on a scratch KB, the round's walk of the changed prose).
       VALIDATION: Y17 CLEARED (5 of 5 to the time; the field is the run's finish, per Bradley); Y18 CLEARED (95 of 95 cells; the
         platform-error month matches an outage Bradley knows); Y2's participant half FAILED (F-484); Y6 FAILED (F-491).
     Blind spots: F-494 has no natural instance in the selection (a patched copy of the real shape); F-488's index read the previous
       day's program-list pages, not a fresh sweep; Y17's overdue arm has no instance (ingest-overdue 0); the 10-per-rule cap of
       F-488 is unexercised; neither changed skill was run end to end (both slash-only; the changed steps were executed); the
       approval prompt is invisible to the tester: its text was pasted back by Bradley.
     Guard-wiring: `gs-admin jo p pause --help` drew the guard's ask ("Mutating Gainsight command: gs-admin journey programs pause …",
       both tenants named, production flagged; Bradley pasted the rendered text); Bradley declined it.
     Workspace (tenant data, never in the repo): snapshots <slug>/reports-adhoc/v3-health.json and v3-cap1.json with their health
       reads; run directories v3-health and v3-cap1; the live describe, the step-text read and Y18's counts in the workspace's tmp
       folder; the scratch KB in the session scratchpad; the round notes beside them.
     PR #43 stays unmerged: open normal findings (F-484, F-491) gate the release, not this merge; the merge is Bradley's. -->

<!-- builder 2026-10-07 (S3b FIX ROUND HANDED OFF — UNMERGED, riding the same branch; verdict at V2):
Branch feat/jo-dash-s3b-health-batch → PR #43 to dev (open, unmerged; merges on green CI plus its review round after V2). Token: hb-20261007-03.
F-484 (reopened once) FIXED, F-491 FIXED with a Redesign: line (the cadence rules and the live describe reads replaced by signals from the program's own data — Bradley's four conditions, ruled in session 2026-10-07 and recorded under HLT-1 in the plan), F-492, F-493, F-494 FIXED; the polish batch F-488, F-489, F-490 FIXED (named at kickoff). Each with Fix:, Judge:, a Sibling sweep line; F-484 and F-491 carry the mutation copy-out (8 of 8 as predicted, predictions written first). F-486 (polish) is carried to S4b, as its Expected says. Not touched: F-485 (FIXED, S4a's).
Ordering: the redesign of F-491 was taken BEFORE the second fix of F-484 was written, since the per-program samples read the counts the redesign introduces (entry-month); nothing pending re-arranges what V2 verifies.
Measured before building (production, reads only, one call at a time, on Bradley's token; shapes in dev/S3B-FIX-ROUND-BRIEF.md, nothing tenant-specific in the repo): the sources object's heartbeat on every Active program, the dead schedule run-state fields, the participant object's timestamps and filterable step-failure reason, the refusal object's moving ModifiedAt and working IN + date + order-by, the eight refusal wordings (seven expected), CONTAINS case-insensitive.
Verified offline: suites engagement 313 (the signals fixture), query 112, contract 284, page 103, report 52, groups 39, jo-report, audit-active, tenant-deps green; reader-shape trace green and data/reader-shapes.json regenerated (19 commands, 867 keys); typecheck clean; check-stale-facts and check-doc-drift green. The additive tables (sources, admissions, entryFailures, stepFailures, entrySamples) moved typedef, pin and goldens together; schemaVersion stays 1.
Banked: dev/VALIDATION.md § HLT-1 / DSH-1 / DSH-5 re-banked for V2 (Y2's participant half, Y6 replaced by the signals; Y17 heartbeat vs UI, Y18 step categories new), keyed to this token. Reload: /reload-plugins (scripts and skills only; no hook changed).
Blind spots: no tenant pull was made with the new families (every read was a count, a schema read or a one-page sample on the maintainer's token); each health list is read true only by Bradley at V2 (Y6); the quiet-due-days default of 5 is his ruling, unmeasured against a tenant's cadence; --order-by on the participant object was not exercised (the samples read the refusal object only). Next free F-495.
Mint: `dev-utils handoff` (0.5.1) REFUSED the same-day token on 2026-10-07 — the 0.43.4 housekeeping block names hb-20261007-01, a token minted BY HAND on dev that day (no handoff commit carries it), so to the loop it is a stale draft. Bradley RULED (2026-10-07, in session) to mint by hand today rather than wait: hb-20261007-03 is written to the Under test line, its Blind spots line, the canary and this block in ONE commit with the loop's subject (`handoff hb-20261007-03 (feat/jo-dash-s3b-health-batch)`), so the loop's reader finds its provenance in the commit log. The -01 record stands unchanged.
-->

<!-- tester 2026-10-07 (S3b verdict round @ hb-20261007-02 — F-476, F-482, F-483 VERIFIED; F-484 REOPENED; F-491..F-494 logged; Y1, Y13, Y14, Y15, Y16 CLEARED; Y2 and Y6 FAILED; PR #43 stays unmerged; next free F-495):
     Under test: feat/jo-dash-s3b-health-batch, clean and level with origin at 1f85444; the gs-superadmin:dev-canary skill
       read hb-20261007-02 in session, matching the Under test line; plugin loaded from the working tree (the workspace's
       plugin link resolves to it). CI on 1f85444 before the round, per job: GitGuardian pass; validate-plugin 37697004142
       changes, manifests, validate (ubuntu-latest) success; docs-drift 37697004198 drift (full) success.
     Tenant: production, `gs-admin whoami` confirmed the host before the first call (R11); reads only, one gs-admin call
       at a time (each pull one sequential process, nothing else run beside it); one re-login by Bradley after the
       categories pull stopped on the token (exit 3) and resumed with the same command.
     Round type: RE-VERIFICATION of the four findings by their Judge lines, plus the V2 checks the re-bank named; pass
       bars written down before the first call. Calls: Y1 plan 14 and run 71; the no-health pull 45; a one-program
       day-change run 10 + 36 and one refused resume (no call); the test-account pull 92; the categories pull 43 + 132;
       two direct program x day reads (the first sent a malformed filter shape and came back unfiltered: the tester's
       spelling, the known silent-drop class, re-run correctly); two `rp schema` reads; one declined guard probe.
     Results (detail under each section and in VALIDATION section HLT-1 / DSH-1 / DSH-5):
       F-476 VERIFIED: health 36 calls against 40 (0.90x, was 7.8x); the run 71 / 556 s against 75 / 546 s.
       F-482 VERIFIED: one stamp in meta, run.json, every row, live schedule rows and the report line, between the
         plan's end and the first fact call; the plan alone stamped nothing.
       F-483 VERIFIED: the day-change resume ran with no --today and kept the plan's day; a deliberate --today was
         refused naming "today moved". Made by setting the plan's day with a flag; no real midnight was crossed.
       F-484 REOPENED (first reopen): Y1's part, the sum check, the masking and the bounce capture all pass; the
         participant-failure sample is the first page of a TENANT-WIDE read, held one program outside the selection,
         and gave Y2 nothing to read or capture; the bounce sample covers about a third of the programs with bounces.
       F-491 normal: the silent alarm lists read false to Bradley — "Schedule run failed" from a default (no run result
         is recorded on any live-read schedule), ended schedules read failed, daily ingest crons read as send cadence,
         finished one-off campaigns read "No recent sends".
       F-492 polish (mask gaps in the terminal-only samples), F-493 polish (the provisional line names one month;
         the previous month's flags moved between pulls), F-494 polish (a CRON-type schedule with no cron reads not
         recurring).
       VALIDATION: Y1, Y14, Y15, Y16 CLEARED; Y13 CLEARED for the arms this tenant can exercise (its longest period
         is monthly, which Bradley confirmed is the least frequent; nothing lies beyond the window); Y2 FAILED on the
         participant half (F-484); Y6 FAILED (F-491). Y4, Y5, Y7, Y8 not run this round: owed at V2 with Y9 to Y12.
     Blind spots: no real midnight was crossed (F-483 by the flag-set day); Y13's beyond-window arm has no instance on
       this tenant; Y15's "external recipients fell by those accounts' people and no further" is bounded by the sends
       that moved and the per-program totals, not by a direct distinct count of the accounts' people; the "Possible
       silent failure" list was judged on the settled picks and Bradley's two-program read, not read by him row by
       row; the One-time, no-sends-in-window and cannot-judge lists were empty (nothing to read); whether the server's
       CONTAINS is case-sensitive is unmeasured (the capture was checked overlap-free both ways offline, and no
       overlap caveat fired); the approval prompt is invisible to the tester: its text was pasted back by Bradley.
     Guard-wiring: `gs-admin jo p pause --help` drew the guard's ask ("Mutating Gainsight command: gs-admin journey
       programs pause …", both tenants named, production flagged); Bradley declined it.
     Workspace (tenant data, never in the repo), kept for V2: snapshots <slug>/reports-adhoc/v2-health.json,
       v2-nohealth.json, v2-midnight.json, v2-test.json, v2-cats.json; run directories v2-health, v2-nohealth,
       v2-midnight, v2-test, v2-cats; the scratch spec <slug>/dashboards/v2-y14-recurring; the captured categories
       file and the round notes in the workspace's tmp folder; the test-account ids in the workspace picks file.
     PR #43 stays unmerged: an OPEN normal finding gates the release, not this merge; the merge is Bradley's. -->

<!-- builder 2026-10-07 (S3b health batch HANDED OFF — UNMERGED, riding a branch; verdict at V2):
Branch feat/jo-dash-s3b-health-batch → PR #43 to dev (open, unmerged; merges on green CI plus its review round; the branch's bus at 1f85444). Token: hb-20261007-02.
F-476 (reopened) FIXED, F-482 FIXED, F-483 FIXED, F-484 FIXED — on the branch, each with Fix:, Judge:, a mutation copy-out and a Sibling sweep line (AGENTS review-gate rules). Not touched: F-485 (FIXED, S4a's); F-486, F-488, F-489, F-490 (OPEN polish) are carried to the next round, as they were in this round's scope at kickoff.
What the branch carries (HLT-1 R1 rulings 1-3 and the 2026-10-04 rulings 3-4; ENG-2 items 1-5; DSH-5): failure reasons counted server-side by category with the ruled additive row shape (the shipped list empty until V2 captures the wordings; a tenant's own list and expected reasons as inputs); count-first sizing and a row budget (too-large); the pull time stamped at the first fact call and a run that resumes across midnight; the cadence-aware silent rules with a built-in cron day calculator and a capped live read of flagged programs' last-run result; the derived-lookback report; the schedule on every pull with a KB (the grouping resolver reads it there); step names as-of; test accounts excluded server-side; every all-time figure with a renderable reason. Plugin 0.47.0 (unreleased): the batch is folded into its CHANGELOG entry.
Two gating reads were made at kickoff on Bradley's offered live token (reads only, through the spike's catalog-checked runner; nothing tenant-specific written): the failed-participant reason field takes NO filter (CONTAINS, DOES_NOT_CONTAINS and STARTS_WITH refused; its schema says filterable false), so that part is the ruled per-program fallback; CONTAINS works on the bounce reason in the grouped shape; NOT_IN on the company lookup keeps the no-company rows. Bradley's standing instruction from the session: operators are measured on the object and field they are used on, never carried over.
Verified offline: suites engagement 305, query 112, groups 38, contract 281, page 103, report 52, spec 31 green; reader-shape trace green and data/reader-shapes.json regenerated; sweep 18 of 18 as predicted (16 killed, 2 predicted survivors), predictions written first; /code-review medium medium effort: two defects found and fixed with a check each (the bounce count-first read was skipped with health off, so the cost of adding health was priced from sends; a categories file with a misspelled key was accepted and counted nothing), one named and left (a tenant-wide failed-participant total cannot split past a page of programs), one no-change; local battery 47 of 48 steps green; the red is the known tsc error in the git-ignored handoffs/jo-dashboards/tools/run.mjs; npm run build reproduces committed output (date stamps only); typecheck clean but for the known git-ignored file.
Banked: dev/VALIDATION.md § HLT-1 / DSH-1 / DSH-5, re-banked for V2 (Y1, Y2, Y6 replaced; Y13-Y16 new), keyed to hb-20261007-02.
Blind spots: no tenant pull was made with the new families (the two reads were counts and schema reads); the category wordings are unmeasured until Y2; DOES_NOT_CONTAINS on a null bounce reason is unmeasured (nothing depends on it); the describe payload's schedule start/end dates are V2's read. Next free F-491.
-->

<!-- tester 2026-10-08 (S3b — POINTER RE-STAMPED after the fix round 2 verdict @ hb-20261008-01 (V3): F-492 VERIFIED; F-484 REOPENED (third), F-491 REOPENED (second since its Redesign); Bradley ruled NEITHER deferred; PR #43 stays unmerged; next free F-495):
     Branch: feat/jo-dash-s3b-health-batch at 906745c (the verdict commit, a content commit without [skip ci], so the PR suite ran on
       the head). PR: #43 to dev, open, unmerged, MERGEABLE CLEAN.
     Status transitions riding the branch (re-stamps the builder pointer below, which says F-484 REDESIGNED and F-491, F-492 FIXED):
       F-492 FIXED -> VERIFIED (30 of 30 captured wordings are their own mask; hosts unmasked confirmed by Bradley). F-484 FIXED -> OPEN
       (REOPENED, third: the redesign's window and order hold; an entry refusal's kind is decided by a literal substring that includes
       text the platform varies per program, and an unmatched wording reads kind null in failureSamples and program-error in
       entrySamples instead of being flagged as unclassified). F-491 FIXED -> OPEN (REOPENED, second since its Redesign: every list read
       true by Bradley, but a signal whose input was not read, the schedule of a program the KB does not document, reports a default,
       one-time and a one-off, instead of cannot-tell). Bradley ruled neither deferred: under rule 5 and the valve each next FIXED owes a
       redesign. Nothing new logged; next free F-495.
     VALIDATION section HLT-1 / DSH-1 / DSH-5 (on the branch): Y19 CLEARED; Y6 CLEARED on its bar; Y2 (participant half) FAILED.
     CI on the final head 906745c, QUOTED per job after completion:
         validate-plugin 37886289793: changes pass / manifests pass / validate (ubuntu-latest) pass
         docs-drift 37886289881: drift (full) pass
         GitGuardian Security Checks: pass
     Open PRs to dev: #43 only. Open normal findings (F-484, F-491) gate the release, not this merge; the merge is Bradley's.
       Detail: the tester comment and the Walk (hb-20261008-01) line on the branch's bus. -->

<!-- builder 2026-10-08 (S3b — POINTER RE-STAMPED after the FIX ROUND 2: F-484 REDESIGNED (second reopen; the model replaced named — one window for the pick and the page, the most repeated refusals first), F-491 FIXED (a tune of the redesigned model: the live schedule, a stale doc, three kinds of failure, a too-new program), F-492 FIXED (hosts unmasked on Bradley's lean; a URL's path protected); F-486 (polish) carried to S4b; PR #43 stays unmerged; next free F-495):
     Branch: feat/jo-dash-s3b-health-batch at b434add → PR #43 to dev (open, unmerged; merges after V3 on Bradley's go-ahead; the tip is a
       content commit, so the PR suite runs on the head). The branch's bus carries the Redesign:, Fix:, Judge: and Sibling sweep lines, the
       two mutation copy-outs (8 of 8 as predicted, predictions written first) and the round's handoff block.
     Token: hb-20261008-01, minted by dev-utils handoff (7604a0e, one commit for the Under test line, its Blind spots line and the canary).
       V3 runs on it: dev/VALIDATION.md § HLT-1 re-banked (Y2's participant half, Y6 replaced again; Y19 new), on the branch.
     Measured before building (production, reads only, three calls on Bradley's token; the rest offline over V2's snapshot in the consumer
       workspace): shapes in dev/S3B-FIX-ROUND-BRIEF.md § Round 2 (on the branch); Bradley's 2026-10-08 rulings recorded under HLT-1 in
       the plan as rulings 7–10. -->

<!-- tester 2026-10-08 (S3b — POINTER RE-STAMPED after the fix-round verdict @ hb-20261007-03 (V2): F-488, F-489, F-490, F-493, F-494 VERIFIED; F-484 REOPENED (second), F-491 REOPENED (the model, after its Redesign), F-492 REOPENED; PR #43 stays unmerged; next free F-495):
     Branch: feat/jo-dash-s3b-health-batch at 4877abf (8214c50 the verdict commit; 4877abf dev merged in, clean). PR: #43 to dev,
       open, unmerged, MERGEABLE CLEAN.
     Status transitions riding the branch (re-stamps the builder pointer below, which says all eight FIXED):
       F-488, F-489, F-490, F-493, F-494 FIXED -> VERIFIED. F-484 FIXED -> OPEN (REOPENED, second reopen: the sample picks are
       ranked over the month window and read over the day window, so empty picks count as sampled and go unnamed; rule 5 and
       the born-this-release valve apply). F-491 FIXED -> OPEN (REOPENED, the model after its Redesign: an ended job schedule
       read over the live participant sync; a two-valued expected flag over the three kinds Bradley ruled in session; a
       quarterly intake read as silence). F-492 FIXED -> OPEN (REOPENED: the widened mask takes product text, 11 of 30 accepted
       wordings uncapturable; Bradley open to hosts unmasked). Nothing new logged; next free F-495.
     VALIDATION section HLT-1 / DSH-1 / DSH-5 (on the branch): Y17, Y18 CLEARED; Y2 (participant half) FAILED; Y6 FAILED.
     CI on the final head 4877abf, QUOTED per job after completion:
         validate-plugin 37864127361: changes success / manifests success / validate (ubuntu-latest) success
         docs-drift 37864127407: drift (full) success
         GitGuardian Security Checks: pass
     Open PRs to dev: #43 only. Open normal findings (F-484, F-491) gate the release, not this merge; the merge is Bradley's.
       Detail: the tester comment and the Walk (hb-20261007-03) line on the branch's bus. -->

<!-- builder 2026-10-07 (S3b — POINTER RE-STAMPED after the FIX ROUND: F-484 (second fix after one reopen), F-491 (REDESIGN — the cadence rules replaced by health signals from the program's own data, Bradley's four conditions ruled in session), F-492, F-493, F-494 FIXED on the branch; the polish batch F-488, F-489, F-490 FIXED there too; F-486 carried to S4b; PR #43 stays unmerged; next free F-495):
     Branch: feat/jo-dash-s3b-health-batch at 244b0dc → PR #43 to dev (open, unmerged; merges after V2 on Bradley's go-ahead; the tip is a
       content commit, so the PR suite runs on the head). The branch's bus carries every Fix:, Judge: and Sibling sweep line, the F-491
       Redesign: line, the two mutation copy-outs (8 of 8 as predicted, predictions written first) and the fix round's handoff block.
     Token: hb-20261007-03, minted BY HAND on Bradley's ruling (2026-10-07) after dev-utils refused the same-day mint (the 0.43.4
       block names the hand-minted hb-20261007-01); written in one commit with the loop's subject, 244b0dc on the branch. The branch's
       Under test line, Blind spots line and canary read hb-20261007-03. V2 runs on it.
     Rulings of record: the plan (handoffs/jo-dashboards/JO-DASHBOARDS-HANDOFF-PLAN.md) under HLT-1, "Rulings (Bradley, 2026-10-07)";
       the measurements as shapes in dev/S3B-FIX-ROUND-BRIEF.md (on the branch). VALIDATION § HLT-1 re-banked for V2 there (Y2, Y6, Y17, Y18). -->

<!-- tester 2026-10-07 (S3b — POINTER RE-STAMPED after the verdict round @ hb-20261007-02: F-476, F-482, F-483 VERIFIED; F-484 REOPENED; F-491, F-492, F-493, F-494 claimed and OPEN on the branch; PR #43 stays unmerged; next free F-495):
     Branch: feat/jo-dash-s3b-health-batch at 1d9bf6c (c4ec39d the verdict commit; 1d9bf6c dev merged in, the bus
       conflict resolved keeping both sides). PR: #43 to dev, open, unmerged, MERGEABLE CLEAN.
     Status transitions riding the branch (re-stamps the builder pointer above, which says all four FIXED):
       F-476 FIXED -> VERIFIED; F-482 FIXED -> VERIFIED; F-483 FIXED -> VERIFIED; F-484 FIXED -> OPEN (REOPENED,
       first reopen: the participant-failure sample is the first page of a tenant-wide read and held no selected
       program). New, claimed here at logging time: F-491 OPEN (normal: the cadence-aware silent lists read false),
       F-492 OPEN (polish), F-493 OPEN (polish), F-494 OPEN (polish). Next free F-495.
     VALIDATION section HLT-1 / DSH-1 / DSH-5 (on the branch): Y1, Y13 (the arms this tenant has), Y14, Y15, Y16
       CLEARED; Y2 FAILED on its participant half; Y6 FAILED; Y4, Y5, Y7, Y8 and Y9 to Y12 still owed at V2.
     CI on the final head 1d9bf6c, QUOTED per job after completion:
         validate-plugin 37707903994: changes success / manifests success / validate (ubuntu-latest) success
         docs-drift 37707903993: drift (full) success
         GitGuardian Security Checks: pass
     Open PRs to dev: #43 only. An OPEN normal finding (F-484, F-491) gates the release, not this merge; the merge
       is Bradley's. Detail: the tester comment and the Walk (hb-20261007-02) line on the branch's bus. -->

<!-- builder 2026-10-07 ([v]0.43.4 RELEASED — post-release housekeeping; a HOTFIX cut from main, not a release of dev):
     Payload: dependency answers now see Power List programs (F-487) — both deps surfaces resolve a QUERY_BUILDER source to the objects, connection and output fields its rule's tasks read; existing workspaces run /gs-superadmin:refresh once. Staged versions folded in: none (0.44.0–0.47.0, the dashboards work, stay staged on dev).
     Gate 1 (bus): scoped to the PAYLOAD — F-487 VERIFIED @ hb-20261006-03 (Bradley's ruling on P13); F-488 and F-489 OPEN polish on it by decision, riding the dashboards round. Step 0 ran on the payload only: nothing DEFERRED to re-open; the OPEN dashboards sections (F-476, F-484 normal; F-482, F-483, F-486 polish) are not in this release and were NOT auto-deferred (that would spend their one free pass on a release they are not in). Open PRs to dev: none (#41 merged, a5d8a0b).
     Gate 2 (review): /code-review medium over origin/dev...feat/f487-power-list-sources (the payload, on the source branch before its dev merge; #41 had no review round of its own) — 1 finding, low → F-489 (polish, not taken); /security-review — run, no findings; highest severity none. /code-review low over the conflict resolutions on the release branch — none.
     Cut: release/[v]0.43.4 from MAIN @ 5353b7f (not dev), FOUR commits beyond: the three F-487 code commits cherry-picked (1a2a910 ← c32da73, e26c6e3 ← 28ab1e3, 547af75 ← 663c035) and the release commit 4fce25b (version, the 0.43.4 retitles, reader-shapes regenerated on that tree: 16 commands, 720 keys); no strip commit (dev/ dropped from the picks, no dev-canary on the tree); release tree: both strict validates PASS; battery verbatim 43/45 — the two reds local-only (tsc over a git-ignored handoffs/ file; the no-dev-content step seeing an empty untracked dev/ directory on disk, since removed), absent from a clean checkout.
     CI on the release PR #42, QUOTED per job after completion:
         validate-plugin 37655735664: changes success / manifests success / validate (ubuntu-latest) success / validate (windows-latest) success / validate (macos-latest) success
         docs-drift 37655735894: drift (full) success
         pr-target-guard 37655736197: guard success
       (dev after the #41 merge, a5d8a0b: validate-plugin 37653856491 changes / manifests / validate (ubuntu-latest) success; docs-drift 37653856433 drift (full) success.)
     Merged by Bradley (main @ 736abda); tag [v]0.43.4 pushed; release branch deleted local+remote (GitHub removed the remote one at merge); checkout back on dev.
     Housekeeping: F-487 moved VERBATIM to the archive (live 21 → 20, archive 21 → 22, sum 42; block sha256 ef1d2acb5ed123aa8cb61bb5c6d9ced5db356dc276e6b1d283416fa26052f379); entry hint updated; Under test + canary → dev · hb-20261007-01. Next free number F-490. Released: 0.43.4; dev stages 0.44.0–0.47.0 (the consistency commit: plugin.json back to 0.47.0; the 0.43.4 entry sits below 0.44.0, retitled "(hotfix, released from main)"; the three "before 0.48.0" sentences → 0.43.4). dev/VALIDATION.md section F-487 heading marked CLEARED. Ledgers: one line in the JO-dashboards handoff plan's session ledger; no project-memory chronicle file exists in handoffs/ or the memory dir (recorded as none found).
     Now live from main: nothing (no .github change shipped).
     GitHub Release: https://github.com/BradleyDB/gs-admin-cli-docs/releases/tag/v0.43.4 (notes = the CHANGELOG entries since the previous tag — the 0.43.4 entry alone, behind .github/release-intro.md).
     Consumer refresh: claude plugin marketplace update gs-admin-cli-docs; claude plugin update gs-superadmin@gs-admin-cli-docs.
     Carried forward (not in this release): the JO-dashboards work 0.44.0–0.47.0 (R12: one release) with F-476 and F-484 (normal) open; polish F-482, F-483, F-486, F-488, F-489. The next dev→main release carries the three F-487 commits again (identical hunks; the CHANGELOG/version hunks are the ones to resolve). Procedure: the maintainer's hotfix plan; its "Hotfix from main" section is drafted into dev/RELEASE-CHECKLIST.md next (the GitHub Release and the § 6 housekeeping are explicit steps there — both were missing from the plan's first draft). -->
<!-- builder 2026-10-07 (F-487 CLOSED OUT on dev — PR #41 merged (a5d8a0b) after the third verdict (VERIFIED by Bradley's ruling @ hb-20261006-03) and the release-gate review; F-488 and F-489 OPEN polish, folded into the dashboards round; next free F-490):
     PR #41 (feat/f487-power-list-sources) was merged to dev on Bradley's go-ahead, on green CI plus its review round.
       Branch tip at merge: f7a65ef (c32da73 first batch, 28ab1e3 second batch, 663c035 third batch under the Redesign — the three CODE commits;
       the handoffs -01/-02/-03, the three verdicts, fcb16c8 the ruling, 9bdc02e the F-489 log, f7a65ef an empty non-skip commit that re-fired the
       PR suite after GitHub's 2026-10-07 outage dropped the pull_request events for 9bdc02e). CI on f7a65ef read per job: validate-plugin
       37648886984 changes, manifests and validate (ubuntu-latest) success; docs-drift 37648886924 drift (full) success; GitGuardian pass.
       The dev push runs on a5d8a0b (validate-plugin 37653856491, docs-drift 37653856433) were in progress at this stamp; their per-job
       conclusions are quoted in the 0.43.4 close-out note (F-340), never assumed here.
     Release-gate review (dev/RELEASE-CHECKLIST.md section 2, run on the SOURCE branch at fcb16c8 before the merge, since the payload ships
       as a hotfix cut from main, not a release of dev): /code-review medium over origin/dev...feat/f487-power-list-sources — 1 finding, low,
       logged as F-489 (polish; Bradley: not taken in the hotfix); /security-review over the same diff — no findings, highest severity none
       (filenames pass docBaseName, shell hints pass sq, the describe is spawned as an argv array). MEDIUM, not LOW, because #41 had no review
       round of its own before this one (PRs #38-#40 each had one).
     Status transitions: F-487 OPEN -> FIXED -> REOPENED @ -01 -> FIXED -> REOPENED @ -02 -> Redesign: + FIXED -> REOPENED @ -03 (P13) ->
       VERIFIED by Bradley's ruling 2026-10-06 (P13's tenant-wide clause ruled bar overreach; the measurements stand). Numbers consumed:
       F-488 (tester, polish — the tenant-wide caveat's program names), F-489 (builder, polish — refresh 3b-3's --command fallback).
       Live checks: dev/VALIDATION.md section F-487 — P0 to P13 CLEARED or ruled; nothing re-banked.
     Ships as HOTFIX 0.43.4 cut from main (Bradley, 2026-10-06): dev carries the UNRELEASED JO-dashboards work (0.44.0-0.47.0) which R12
       holds to ONE release with F-476 and F-484 open against it, so the three code commits above are cherry-picked onto release/v0.43.4
       from main; the version on dev stays the dashboards' staged 0.47.0 after a dev-side consistency commit (CHANGELOG entry retitled 0.43.4
       and moved below 0.44.0). Procedure: the maintainer's hotfix plan; its "Hotfix from main" section is drafted into RELEASE-CHECKLIST after.
     Polish carried, untouched (scheduled elsewhere): F-482, F-483, F-486 (S3b/S4b); normal F-476, F-484 (S3b); F-488, F-489 ride the
       dashboards round (Bradley, 2026-10-07).
     Dashboards work not touched: engagement*.mjs, dashboard-*.mjs, the email-engagement skill. -->
<!-- builder 2026-10-05 (JO-dashboards S4a CLOSED OUT — PR #40 merged (1eb993c) after R1; F-485 FIXED (verdict at V2); F-476, F-483, F-484 ride S3b with F-482, F-486 rides S4b; next free F-487):
     R1, the design review as something people use, ran today with Bradley in the session (no code, no PR, no tenant).
       Every finding was ruled; none asked for a change to PR #40's code, and none removes or re-types a T-10 or T-11
       field (F-484's categories are additive as ruled). The rulings live in the maintainer's plan under the items
       they govern; the S3b prompt was written and S4b and S5 regenerated there. Order from here: S3b, then S4b.
     PR #40 (feat/jo-dash-s4a-runtime) was merged to dev on Bradley's go-ahead, on green CI plus its review round.
       dev was first merged into the branch (79b9e27: the bus kept both sides, this pointer and the tester's spot-check
       block), and CI on 79b9e27 read per job: validate-plugin 37411566333 changes, manifests and validate (ubuntu-latest)
       pass; docs-drift 37411566246 drift (full) pass; GitGuardian pass. Its verdict is V2: dev/VALIDATION.md section
       DSH-2, Z0 to Z10, stays OPEN (Z0 ruled; Z2 CLEARED; Z1 and Z7 FAILED at the spot check, both carried by the
       findings below), keyed to hb-20261004-04.
     Contracts: nothing new frozen. The page runtime (DSH-2) is on dev for S3b and S4b to build on.
     Statuses: F-485 FIXED (polish; rides V2's one verdict). F-476 OPEN (reopened), F-482 OPEN, F-483 OPEN, F-484 OPEN:
       all four ride S3b, the health batch, whose prompt names them. F-486 OPEN rides S4b.
     Branch deleted, local and remote. Plugin 0.47.0 on dev, unreleased (one release for the whole program).
     CI on the merged tip 1eb993c: the push-triggered validate-plugin 37412212792 was cancelled (changes and manifests
       pass, validate cancelled), superseded by the dispatch 37412260347, which was in progress (changes and manifests
       pass, validate running) with docs-drift 37412212771 drift (full) running when this was written; a red one is a
       finding for the next session's kickoff, which reads the open PRs and the dev log.
     Open PRs to dev: none. Issues #11 and #12 unchanged. -->

<!-- builder 2026-10-05 (JO-dashboards S4a — POINTER re-stamped after processing the spot check's feedback; F-485 FIXED on the branch; F-476, F-483, F-484 scheduled for S3b and F-486 for S4b; next free F-487):
     Branch: feat/jo-dash-s4a-runtime at b9ed9fd. PR: #40 to dev, open, unmerged, HELD FOR R1 (CI on the head b9ed9fd, per job: validate-plugin changes, manifests and validate (ubuntu-latest) success; docs-drift drift (full) success — runs: validate-plugin 37398964876;docs-drift 37398964887).
     F-485 (polish) FIXED on the branch, with a check red with the fix reverted: the size report walks every embedded table (the health five included) and the warning names the largest tables and the remedy that follows from them. Verdict at V2 (polish rides the round's one verdict).
     Not taken, by design, before the architecture review: F-476 (reopened) and F-483 ride S3b with F-482 (the health families the estimate would price are the ones S3b replaces; the run clock is one mechanism); F-484 (normal) rides S3b as its Expected says, and raises two questions for R1 first: whether a category changes what a health message row means (T-10), and whether a page embeds health message tables at all or only their aggregates (the order-8 MB page of Z7); F-486 (polish) rides S4b, which decides what every tab shows. Each carries a dated Builder note on the branch.
     Open PRs to dev: #40 only. F-482 (polish) still OPEN, rides S3b. -->

<!-- tester 2026-10-05 (JO-dashboards SHORT SPOT CHECK @ hb-20261004-04 before R1 — Z0 RULED; Y3, Z2 CLEARED; Y1, Z1, Z7 FAILED; F-476 REOPENED; F-483..F-486 logged; PR #40 stays unmerged, held for R1; next free F-487):
     Under test: feat/jo-dash-s4a-runtime, clean and level with origin at ffdf08a; the gs-superadmin:dev-canary skill
       read hb-20261004-04 in session, matching the Under test line; plugin loaded from the working tree. CI on
       ffdf08a before the round, per job: GitGuardian pass; validate-plugin 37259978580 changes, manifests, validate
       (ubuntu-latest) pass; docs-drift 37259978568 drift (full) pass.
     Tenant: production, confirmed by Bradley after `gs-admin whoami`; reads only (R11), one call at a time. Scope as
       Bradley set it: VALIDATION section HLT-1 / DSH-1 / DSH-5, Y1 and Y3; section DSH-2, Z0, Z1, Z2 and Z7. Every
       other Y and Z check stays at V2, and both sections stay OPEN.
     Calls: the plan (11), two server-side counts and one five-row read through the spike's catalog-checked runner,
       the pull (226 made, 9 reused), and one declined guard probe. Z0, Z1, Z2 and Z7 made no gs-admin call.
     Results (detail in the two VALIDATION sections):
       Z0 ruled by Bradley, one question each; nothing changes what a page embeds, so nothing is owed before a page
         is built. Choice 2, the line to copy, is ruled a deterministic command that R1 names; the rest confirmed.
       Y1 FAILED: order 10^6 failed-participant rows, one program holding 89%, 9 programs over a page; the pull
         exit 0 and reconciled, the participant-failures part not read; health 187 calls / 1400 s against 24 / 204 s.
       Y3 CLEARED for the shape: plain text in `{v, fv}`, one sentence per cell.
       Z1 FAILED on its second half: the Health tab is a bare heading with the default panels (the notice mechanism
         holds once a panel lists the figure, checked offline). Z2 CLEARED (equal data; 5 of 5 programs equal).
       Z7 FAILED on size: the admin page with health is order 8 MB; it opens in about 0.15 s and redraws a status
         change in under 30 ms in a real browser engine.
     Findings: F-476 REOPENED (the estimate does not price the health families' splits; first reopen); F-483 polish
       (a plan before midnight cannot be run after it); F-484 normal (health failure text kept at the text's grain:
       participant failures unreadable, bounce reasons barely grouped, the page over budget; S3b's ruled categories are
       the remedy); F-485 polish (the size report omits the health tables; the warning names the wrong switch);
       F-486 polish (an on tab with nothing to draw is a bare pane). F-485 and F-486 are S4a's, for the builder on
       this branch; F-476, F-483 and F-484 are on merged code (ENG-2, HLT-1) and natural for S3b.
     Blind spots: Y3 saw five rows, none holding several reasons. Z7 ran in headless Chrome over the DevTools protocol
       on this machine, pages served on localhost, two runs each; no desktop browser was driven by hand, and the
       redraw was timed, not felt. The plan without `--health` was not re-run (arithmetic only). Z1 ran over a minimal
       saved spec with no group rules (Y9/Y10 not run), so its `ungrouped` line had nothing to match. Z2's five
       programs came from Bradley's settled picks, not a fresh choice. The approval prompt is invisible to the tester:
       its text was pasted back by Bradley, so it is measured by him. The masking (Y2) was not judged, only the
       distinct-message ratio recorded under F-484.
     Guard-wiring: `gs-admin jo p pause --help` drew the guard's ask ("Mutating Gainsight command: gs-admin journey
       programs pause …", both tenants named, production flagged); Bradley declined it.
     Workspace (tenant data, never in the repo): the snapshot at <slug>/reports-adhoc/spot-health.json, the run
       directory spot-health, the spot spec and its two page folders under <slug>/dashboards/spot/.
     PR #40 stays unmerged: it is held for R1, not for this round. -->

<!-- builder 2026-10-04 (JO-dashboards S4a — POINTER: plan item DSH-2 rides an UNMERGED branch; no finding logged; NO handoff token was minted; next free F-483):
     Branch: feat/jo-dash-s4a-runtime at 1275ba0. PR: #40 to dev, open, left unmerged. It is HELD OPEN until the
       architecture review (R1) has run (Bradley, 2026-10-04): green CI plus its review round do not merge it on
       their own. Its verdict is V2, after S4c. The review round ran on the branch: one /code-review at medium, four
       findings, each fixed with a check shown red with the fix reverted.
     Handoff: NOT DONE. `dev-utils handoff --branch feat/jo-dash-s4a-runtime --blind-spots "..."` refused to mint
       this round's token the way S3's did: this header names an earlier token of today in a pointer's text. By the
       standing precedent the refusal is recorded and not worked around: the Under test line, the Blind spots line
       and the canary are unchanged, here and on the branch, and still describe the S2 round. The handoff is owed on
       the branch on the next calendar day, with the blind spots below.
     Blind spots this round would have declared (for that handoff): built offline against the fictional tenant,
       the stand-in CLI and generated snapshots; no tenant read. Unmeasured, all banked in dev/VALIDATION.md section
       DSH-2 (Z0 to Z10, verdict at V2): (1) a page over a real snapshot: its size, a real browser on a real program
       list, what a spreadsheet makes of the CSV, whether real names render and export cleanly; (2) the three lacks
       on real data (accounts off in three places, an offered tab, the recipients toggle); the no-internal-domain
       case stays offline-only, no real pull without a domain exists; (3) the executor's choices under Z0. Owed
       elsewhere, not a blind spot: the page's line to copy names the `dashboard edit` and `refresh` modes S5
       builds, and nothing holds it to the skill's mode table until then. Offline: the full CI battery green (51
       steps; the two reds are CI-only plumbing and the known git-ignored file under tsc), the full build
       reproducing the tree except date stamps, plugin validate, typecheck; a vacuity sweep with predictions written
       first, 30 mutants, 29 as predicted, the mismatch and the predicted survivor pinned and re-run KILLED; the DOM
       wiring driven in a real browser on the fixture pages, a hostile-name page and a 400-program page, not under a
       committed test (the committed stand-in document covers storage, one filter change and the hash); the review
       was the builder's own single pass.
     On the branch (feature item DSH-2, tracked by plan ID, no bus section): scripts/dashboard-page.mjs (spec +
       snapshot → one self-contained latest-<page>.html per page: data embedded compactly, engagement-query.mjs and
       dashboard-runtime.mjs inlined byte for byte, the default view pre-rendered, a size report with the 5 MB
       warning and the 15 MB leaders'-page refusal, a tenant check), scripts/dashboard-runtime.mjs (import-free by
       gate: the filter bar, tabs in three states, the table panel that takes only the engine's result, column
       choices, the URL hash with ids only, one CSV builder, and the LACKS table with its one function and one
       renderer; NOT_LACKS and LACKS_LATER close the engine's REASONS both ways), four page-level ids added to the
       engine's REASONS, test/dashboard-page.mjs (102 checks), CI step, AGENTS.md battery line, the import gate's
       RESTRICTED row, the tracer's rule-outs (data/reader-shapes.json regenerated), MAINTAINERS.md, CHANGELOG,
       plugin 0.47.0 unreleased. T-10 and T-11 read, neither changed. dev/VALIDATION.md: Y0 marked ruled, Y1 / Y2 /
       Y6 extended and the spike arm added as the kickoff rulings ask; section DSH-2 banked for V2.
     CI on PR #40's head: changes success; drift (full), manifests and validate (ubuntu-latest) were running when
       this was written; quoted per job on the next re-stamp. F-482 (polish) still OPEN, not taken. Open PRs to dev:
       #40 only. -->

<!-- tester 2026-10-05 (JO-dashboards S4a — POINTER RE-STAMPED after the SHORT SPOT CHECK @ hb-20261004-04: Z0 ruled; Y3, Z2 CLEARED; Y1, Z1, Z7 FAILED; F-476 REOPENED and F-483, F-484, F-485, F-486 claimed by the branch; next free F-487; re-stamps the builder pointer above):
     Branch: feat/jo-dash-s4a-runtime at 548cc22 (the round's bus commit 611ec8c, then dev merged in with both sides of
       the bus kept, because the tester block and this pointer met at one spot and left PR #40 CONFLICTING). PR #40
       open, MERGEABLE / CLEAN, still HELD for R1; this round does not change that.
     Handoff: hb-20261004-04 was minted on the branch (ffdf08a) after the pointer above; the Under test line and the
       canary there read it, and the tester matched both in session.
     Statuses on the branch: F-476 OPEN again (first reopen: the estimate does not price the health families' splits);
       F-483 OPEN polish (a plan made before midnight cannot be run after it); F-484 OPEN normal (health failure text
       kept at the text's grain: participant failures unreadable at order 10^6 rows, bounce reasons barely grouped, the
       admin page with health order 8 MB); F-485 OPEN polish and F-486 OPEN polish, both S4a's (the size report omits the
       health tables; an on tab with nothing to draw is a bare pane). Detail in the branch's tester comment and Walk line.
     VALIDATION on the branch: section HLT-1 / DSH-1 / DSH-5, Y1 FAILED and Y3 CLEARED; section DSH-2, Z0 ruled and
       CLEARED, Z1 FAILED, Z2 CLEARED, Z7 FAILED; both sections OPEN, every other Y and Z check owed at V2.
     CI on PR #40's head 548cc22, per job: validate-plugin 37397625489 changes success, manifests success, validate
       (ubuntu-latest) success; docs-drift 37397625563 drift (full) success; GitGuardian pass. (On the round's own commit
       611ec8c only GitGuardian ran: the PR was conflicting.)
     Open PRs to dev: #40 only. F-482 (polish) still OPEN. -->

<!-- builder 2026-10-04 (JO-dashboards S3 CLOSED OUT — PR #39 merged (5910c24); T-11 FROZEN at schemaVersion 1; no finding logged; next free F-483):
     PR #39 (feat/jo-dash-s3-health-spec) was merged to dev on Bradley's go-ahead, on green CI plus its review round, as
       the plan's merge gate for this session has it. Its verdict is V2, after S4c: dev/VALIDATION.md section
       HLT-1 / DSH-1 / DSH-5, Y0 to Y12, is OPEN and carries no token.
     Contracts: T-11 (the dashboard spec, scripts/dashboard-spec.mjs) is frozen from this merge. T-10 gained its
       additive health fields (the failure count on every send row, facts.health, meta.health); schemaVersion 1.
     Handoff: still NOT minted. dev-utils handoff was tried again from dev after the merge and refused the same way
       (this header names an earlier token of today in another round's text). Recorded, not worked around. The
       Under test line still names the S2 round; the next build session's own handoff mints the next token.
     Owed: Bradley's rulings on S3's executor's choices (Y0), which the next build session asks for before any code.
     Branch deleted, local and remote. Plugin 0.46.0 on dev, unreleased (one release for the whole program).
     CI on the merged tip 5910c24: docs-drift 37243701141 and validate-plugin 37243701079 were running when this was
       written; a red one is a finding for the next session's kickoff, which reads the open PRs and the dev log.
     F-482 (polish) is still OPEN. Open PRs to dev: none. Issues #11 and #12 unchanged. -->

<!-- builder 2026-10-04 (JO-dashboards S3 — POINTER: plan items HLT-1, DSH-1 and DSH-5 ride an UNMERGED branch; no finding logged; NO handoff token was minted; next free F-483):
     Branch: feat/jo-dash-s3-health-spec at fa1d747. PR: #39 to dev, open, left unmerged. It merges on green CI plus its
       review round (done on the branch: one /code-review at medium, six findings, five fixed with a check each, one
       left to the refresh runner and recorded for it); its verdict is V2, after S4c.
     Handoff: NOT DONE. `dev-utils handoff --branch feat/jo-dash-s3-health-spec --blind-spots "..."` refused to mint
       this round's token: this header's S2 re-stamped pointer names an earlier token of today in its text, and that
       token's Blind spots line was replaced by the later same-day handoff. By the standing precedent the refusal is
       recorded and not worked around: the Under test line, the Blind spots line and the canary are unchanged, here
       and on the branch, and still describe the S2 round. The handoff is owed on the branch on the next calendar
       day, with the blind spots below.
     Blind spots this round would have declared (for that handoff): built offline against the fictional tenant and
       the stand-in CLI, no tenant read. Unmeasured, all banked: (1) the plain-row shape of a failed participant's
       FailureReasons is ASSUMED (the spike recorded it in words only); (2) what real bounce reasons hold beyond the
       five mask rules (address, UUID, IPv4 address, long id, digit run); (3) whether the participant object's
       group-by returns or times out at 50 programs a call, and so what the health pull costs; (4) the bounce-reason
       cell shape is reproduced from the spike's note, not from a captured payload; (5) no skill prose changed and
       none was walked; (6) the review was the builder's own single pass, not an independent frame; (7) the mutation
       sweep ran before the review fixes and was not repeated after them (each fix landed with its own check; the
       sweep's one mismatch got a pin and was re-run KILLED).
     On the branch (feature items, tracked by plan ID, no bus section):
       HLT-1: health facts in the engagement snapshot, additive on T-10 (typedef and pin moved together; schemaVersion
       stays 1). Every send row carries `failed` (bounced or rejected, once per attempt) and the registry gains the
       error rate (failed over sent). `engagement.mjs --health`, off unless passed, pulls bounce reasons, participant
       failures and states, each program's last send day and schedule last-run results (from the KB); error messages
       are masked when fetched and again in reduce; a health call that fails never fails the pull.
       DSH-1: scripts/dashboard-spec.mjs, the dashboard spec (T-11, typed and pinned; it freezes at the merge) and
       its one writer, with export and import (no machine path; another tenant refused).
       DSH-5: scripts/dashboard-groups.mjs, two-level program groups from rules, overrides first, Ungrouped last.
       No SKILL.md changed; the email-engagement report makes the same calls as before.
     A refresh that continues from a snapshot made before plugin 0.46.0 is a full one, once (its rows carry no
       failure count). V2's kept previous snapshot is such a snapshot.
     No F-number was claimed by the branch. F-482 (polish) is still OPEN on dev and was not taken by this round.
     dev/VALIDATION.md on the branch: a new section, HLT-1 / DSH-1 / DSH-5, Y0 to Y12, owed at V2. It carries no
       token yet and says why.
     Plugin 0.46.0 on the branch, unreleased (one release for the whole program).
     Local battery, 52 steps: 49 green on the first run; one real red fixed (a path literal in a test tripped
       check-instance-data), two known local reds (tsc on a git-ignored file; the full build's date stamp).
     sweep (source: the decision points of the functions added or changed, enumerated from the code; predictions
       written before the run): 36 of 37 as predicted, three predicted survivors (equivalent mutants), one MISMATCH
       (an unknown field holding an empty object or list was accepted by no check), pinned and re-run KILLED.
     CI on PR #39's head fa1d747, per job (re-stamped 2026-10-04 at close-out): validate-plugin 37241095032 changes /
       manifests / validate (ubuntu-latest) success; docs-drift 37241094937 drift (full) success. The PR reads
       MERGEABLE / CLEAN. The merge is Bradley's; the handoff is still owed (see above).
     Open PRs to dev: #39 only. Issues #11 and #12 unchanged. -->

<!-- builder 2026-10-04 (JO-dashboards S2 CLOSED OUT — PR #38 merged (bd27fed); F-479, F-480, F-481 VERIFIED; F-482 logged OPEN (polish); next free F-483):
     PR #38 (feat/jo-dash-s2-engine-report) was merged to dev by Bradley after the re-verification round passed R1 to
       R3. The branch is deleted, local and remote. The three S2 pointers below are history: nothing rides an unmerged
       branch now.
     On dev now (plan items ENG-4 and ENG-3): scripts/engagement-query.mjs (the one aggregation path over an engagement
       snapshot, import-free; the metric registry, the source facts the adapter builds its queries from, the T-10 read
       floor), scripts/engagement-report.mjs, and the email-engagement skill with its report mode. Plugin 0.45.0,
       unreleased (one release for the whole program). T-10 unchanged.
     Findings: F-479, F-480, F-481 VERIFIED at hb-20261004-03. F-482 OPEN, polish, logged in this commit: the tester's
       "noticed" item from that round (the snapshot's pull time is the plan's start), which an observation-only note
       would have lost. No normal or critical finding is open.
     dev/VALIDATION.md section ENG-3 / ENG-4: X0, X1 and R1 to R3 carry PASSED lines; X2 to X9 stay owed at V2. X6's
       pass bar is tightened in this commit: it compared the report's time with the field that carries F-482's defect.
     CI on PR #38's final head 9852e3c, per job: validate-plugin 37231151041 changes success / manifests success /
       validate (ubuntu-latest) success; docs-drift 37231151002 drift (full) success.
     CI on the merged dev tip bd27fed, per job: docs-drift 37231464344 (push) drift (full) success; validate-plugin 37231464332 (push) changes success / manifests success / validate (ubuntu-latest) success.
     Open PRs to dev: none. Issues #11 and #12 unchanged. Next build session: S3 (HLT-1, DSH-1, DSH-5), from dev. -->

<!-- tester 2026-10-04 (JO-dashboards S2 re-verification @ hb-20261004-03 — R1 TO R3 PASSED; F-479, F-480, F-481 VERIFIED; nothing logged; PR #38 ready to merge on Bradley's call; next free F-482):
     Provenance: the dev-canary skill read hb-20261004-03 in session, matching Under test; the workspace's plugin link
       resolves to this checkout's plugins/gs-superadmin; feat/jo-dash-s2-engine-report clean and level with origin at
       8c699d7. Production tenant, confirmed by `gs-admin whoami` and by Bradley; CLI 1.0.10; reads only, one call at a time.
     Round type: RE-VERIFICATION of three polish findings, R1 to R3 as written and nothing past them. Picks and inputs as
       settled; the walk passed both internal domains and both unsubscribe links.
     The walk: plan 8 calls / 43 s wall; estimate 35 calls / 327 s; pull 36 made, 7 reused, 0 retried, 269 s wall; exit 0
       and reconciled throughout. No step's prose made the walk stop or guess.
     R1 (F-479): live arm, the picks still reach a deleted program; no progress line says `failed`; both not-found lines
       word for word. PASS. R2 (F-480): the footer's code span, extracted by script and run through bash, exits 0 and
       writes a second report, no new pull working directory; explanation on the header's snapshot line. PASS.
       R3 (F-481): the Caveats line is caveatCount plus leadCaveats joined; a second step 4 over the same snapshot gives
       equal leadCaveats. PASS.
     Blind spots (this round's own): (1) whether any guard ask rendered is not visible to the tester; the session's own
       gs-admin calls were two `whoami`, and the scripts spawn the CLI outside the hook; Bradley's report of what he saw is
       the measurement, not taken here. (2) "Pulls nothing" for R2 is measured by the absence of a new pull working
       directory and the summary's snapshot path, not by a trace of CLI calls. (3) The step-3 summary was read filtered to
       its status keys, not whole. (4) R3's second run was step 4 alone over the snapshot, as R3 states, not a second
       full invocation of the skill with `--snapshot`. (5) Live, only the clean-pull branch of leadCaveats' order was
       reached; the unmatched-name, carried-month and failed-reconciliation arms rest on the builder's offline tests.
       (6) CI on this push's head is not quoted here.
     Noticed, not a finding (outside R1 to R3, already raised in the spot-check report): the report's "Data pulled" time
       is the plan's start, not the pull's; X6 at V2 judges it.
     Open PRs to dev: #38 (unmerged; the merge is Bradley's). -->

<!-- builder 2026-10-04 (JO-dashboards S2 — POINTER RE-STAMPED @ hb-20261004-03: F-479, F-480 and F-481 claimed by the branch and FIXED there; next free F-482; re-stamps the pointer below):
     Branch: feat/jo-dash-s2-engine-report at 8c699d7. PR: #38 to dev, open, unmerged.
     What moved since the pointer below: a tester's early spot check of X0 and X1 at hb-20261004-02 (production
       tenant, reads only) PASSED both and logged three polish findings on the branch: F-479 (progress lines said
       "failed" for a deleted program's describe beside a clean summary), F-480 (the report's Re-run code span held
       its explanation, so the copied command did not parse) and F-481 (the skill's final Caveats line was left to
       the reader's judgment). The builder fixed all three on the branch; each reads FIXED there, with Fix and Judge
       notes, and reads nothing in this file until PR #38 merges. The numbers F-479 to F-481 are taken.
     Handoff token: hb-20261004-03 (Under test line, Blind spots line and canary are on the branch).
     dev/VALIDATION.md on the branch, section ENG-3 / ENG-4: X0 and X1 carry the spot check's PASSED lines; R1 to R3
       are the three fixes' re-verification, owed by one tester round before the merge (Bradley's call); X2 to X9
       stay owed at V2.
     CI on PR #38's head 8c699d7: pending when this was written.
     Open PRs to dev: #38 only. Issues #11 and #12 unchanged. -->

<!-- builder 2026-10-04 (JO-dashboards S2 — POINTER: plan items ENG-4 and ENG-3 ride an UNMERGED branch; no finding logged; next free F-479):
     Branch: feat/jo-dash-s2-engine-report. PR: #38 to dev, open, left unmerged. It merges on green CI plus its review
       round (done on the branch: one /code-review at medium, three findings, all fixed); its verdict is V2, after S4c.
     Handoff token: hb-20261004-02 (the Under test line, the Blind spots line and the canary are on the branch, not here).
     On the branch (feature items, tracked by plan ID, no bus section): scripts/engagement-query.mjs, the one
       aggregation path over an engagement snapshot, import-free, holding the metric registry, the source facts the
       adapter now builds its queries from, and the T-10 read floor (moved out of engagement.mjs);
       scripts/engagement-report.mjs, the open-rate report; and a new skill, email-engagement, with one mode, report.
       T-10 is read, not changed. engagement.mjs --name also takes a program id.
     No F-number was claimed by the branch. No finding of any tier is OPEN.
     dev/VALIDATION.md on the branch: a new section, ENG-3 / ENG-4, X0 to X9, keyed to hb-20261004-02, owed at V2. The
       new skill was not walked live: X0, X4, X8 and X9 are its walk.
     Plugin 0.45.0 on the branch, unreleased (one release for the whole program).
     CI on PR #38's head: pending when this was written; quoted per job in a re-stamp of this pointer once it completes.
     Open PRs to dev: #38 only. Issues #11 and #12 unchanged. -->

<!-- builder 2026-10-04 (JO-dashboards S1b CLOSED OUT — PR #37 merged (3c967f1); F-478 VERIFIED; no finding open; next free F-479):
     Merged: feat/jo-dash-s1b-accounts-optional -> dev, PR #37, merge commit 3c967f1 (Bradley's go-ahead, 2026-10-04,
       after the verdict round passed every check). The branch is deleted, local and remote.
     On dev now: F-478's fix (one gate for every read of a previous snapshot) and the engagement adapter's optional
       account grain (off unless --accounts; meta.accounts, additive on T-10, typedef and pin together). Plugin 0.44.0
       stays unreleased (one release for the whole program).
     Findings: F-478 VERIFIED at hb-20261004-01. No finding of any tier is OPEN. dev/VALIDATION.md section
       ENG-2 / LTR-9 / F-478: CLEARED at hb-20261004-01.
     Under test stays feat/jo-dash-s1b-accounts-optional · hb-20261004-01 until the next handoff re-stamps it; that
       branch no longer exists, so a tester session loads dev.
     CI on dev after the merge (3c967f1), quoted per job after completion:
         docs-drift 37222462137 (push): drift (full) success
         validate-plugin 37222462068 (push): changes success / validate (ubuntu-latest) cancelled / manifests cancelled
           (cancelled, not failed: superseded by the dispatch below, started seconds later on the same commit)
         validate-plugin 37222472304 (workflow_dispatch): changes success / manifests success / validate (ubuntu-latest) success
     Open PRs to dev: none. Issues #11 and #12 unchanged. Released: nothing. -->

<!-- tester 2026-10-04 (JO-dashboards S1b verdict round @ hb-20261004-01 — W0 TO W5 ALL PASSED; F-478 VERIFIED; VALIDATION section ENG-2 / LTR-9 / F-478 CLEARED; nothing logged; PR #37 ready to merge; next free F-479):
     Provenance: the dev-canary skill read hb-20261004-01 in session, matching Under test; the workspace's plugin link
       resolves to this checkout's plugins/gs-superadmin; feat/jo-dash-s1b-accounts-optional clean and level with origin
       at 0cd7344. Production tenant, confirmed by `gs-admin whoami` and by Bradley; CLI 1.0.10; every tenant call a read,
       one at a time; one login, before W1.
     Round type: a RE-VERIFICATION of F-478 and of the six checks the section names, each against its stated pass bar and
       nothing past it. Picks and inputs as settled; every live line passed both internal domains and both unsubscribe links.
     W0 (offline): F-478's repro through the real process and the stand-in CLI, not the builder's suite. Other-host copy and
       drift-deleted copy each reduce equal to the no-previous reduce but for `why`; previousPulledAt null; the control
       (`--full`, host restored) reads the marked template `tracked`. F-478 FIXED -> VERIFIED.
     Live, estimate -> actual: W1 plans 35 calls / 327 s (accounts off; adds 264 / 1848 s) and 299 / 2175 s (on); W2 accounts
       off 35 / 327 s -> 36 / 313 s (5.2 minutes; LTR-9 guessed 5 to 8); W3 accounts switched on over W2's snapshot, full
       as designed, 299 / 2175 s -> 315 / 1962 s, of which 268 calls are the account grain's against 264 estimated. W4
       selective with no account family; W5 selective with --accounts over a pre-switch snapshot, full without.
     Guard-wiring: `gs-admin jo p pause --help` -> Bradley read the rendered ask: "Mutating Gainsight command: gs-admin
       journey programs pause. This workspace is read-only by default. Workspace manifests claim multiple tenants
       (<slug> (<host>); <slug> (<host>)) — confirm `gs-admin whoami` targets the intended one before approving. ⚠ At
       least one of these tenants is PRODUCTION (recorded at setup) — verify the target before approving." DECLINED.
     Walk: none owed. No SKILL.md changed this round; the round's Walk line is above.
     Blind spots: one tenant. Blind spot (4) of the handoff stands: whether the sandbox shares ids with production was not
       measured; F-478 is judged by construction and the offline differential. The internal-domain list is still the
       operator's knowledge.
     Session faults: none recorded; no gs-admin call ran while a run was in flight.
     PR #37: every owed check passed and nothing is open on the branch. Ready to merge; the merge is Bradley's. -->

<!-- tester 2026-10-04 (JO-dashboards S1b verdict round @ hb-20261004-01 — W0 TO W5 ALL PASSED; F-478 VERIFIED on the branch; PR #37 ready to merge; next free F-479; re-stamps the builder pointer below):
     Riding feat/jo-dash-s1b-accounts-optional -> PR #37, UNMERGED (ready to merge; the merge is Bradley's). Branch tip
       aade070, the verdict commit (bus statuses, Walk line, tester block; VALIDATION section ENG-2 / LTR-9 / F-478
       CLEARED), on the handoff at 0cd7344.
     Status on the branch: F-478 FIXED -> VERIFIED (W0: its repro through the real process and the stand-in CLI; the
       other-tenant and earlier-definitions snapshots each reduce equal to no previous at all, and the --full control
       still reads the history). It reads OPEN in this file until PR #37 merges. No finding logged; no number claimed.
     W1 to W5 (accounts optional, plan items ENG-2 and LTR-9): production tenant, reads only, every check passed; the
       accounts-off pull took 5.2 minutes. Guard-wiring ask rendered and declined. Detail in the tester comment on the branch.
     Open PRs to dev: #37 only.
     CI on PR #37's head aade070, quoted per job after completion:
         validate-plugin 37221387387 (pull_request): changes success / manifests success / validate (ubuntu-latest) success
         docs-drift 37221387383 (pull_request): drift (full) success -->

<!-- builder 2026-10-04 (JO-dashboards S1b — POINTER: F-478 FIXED and the accounts-optional switch ride an UNMERGED branch; next free F-479):
     Branch: feat/jo-dash-s1b-accounts-optional. PR: #37 to dev, open, left unmerged until its verdict round.
     Handoff token: hb-20261004-01 (the Under test line, the Blind spots line and the canary are on the branch, not here).
     F-478: FIXED on the branch (normal; Class consumer-parity), with its Fix, Judge and Sibling sweep notes there. It
       reads OPEN in this file until PR #37 merges. No new F-number was claimed by the branch.
     Also on the branch (plan items ENG-2 and LTR-9, no bus section): the engagement adapter's account grain is optional
       and off unless --accounts is passed; the snapshot gains meta.accounts (additive on T-10, typedef and pin together).
     dev/VALIDATION.md on the branch: a new section, W0 to W5, keyed to hb-20261004-01. W0 is F-478's verification
       (offline); W1 to W5 are live reads.
     Open polish findings: none. Plugin 0.44.0 stays unreleased; the batch is folded into its CHANGELOG entry.
     CI on PR #37's head 0cd7344, quoted per job after completion:
         validate-plugin 37216782425 (pull_request): changes success / manifests success / validate (ubuntu-latest) success
         docs-drift 37216782428 (pull_request): drift (full) success
     Open PRs to dev: #37 only (green, mergeable, held for the verdict round). Issues #11 and #12 unchanged. -->

<!-- builder 2026-10-04 (JO-dashboards S1 round CLOSED OUT — PR #36 merged (ecd928d); T-10 FROZEN at schemaVersion 1; F-478 OPEN; next free F-479):
     Merged: feat/jo-dash-s1-facts -> dev, PR #36, merge commit ecd928d (Bradley's go-ahead, 2026-10-04). Plan items ENG-1
       and ENG-2 are on dev: scripts/engagement.mjs, the T-10 typedef and its pin, the fixtures and the suites. The
       branch is deleted, local and remote. Plugin 0.44.0 stays unreleased (one release for the whole program).
     T-10, the engagement snapshot, is FROZEN from this merge: an additive field rides the change that needs it, typedef
       and pin together; removing or re-typing a field, or changing what a measure counts, bumps schemaVersion.
     Findings from the round: F-470 to F-476 VERIFIED; F-477 WONTFIX (Bradley's ruling); F-478 OPEN (normal): it gates the
       release, not this merge, and is the next builder batch's, with the accounts-optional switch (a fresh branch).
     dev/VALIDATION.md section ENG-2: CLEARED at hb-20261003-05.
     Under test stays feat/jo-dash-s1-facts · hb-20261003-05 until the next handoff re-stamps it; that branch no longer
       exists, so a tester session loads dev.
     CI on dev after the merge (ecd928d), quoted per job after completion:
         docs-drift 37184757257 (push): drift (full) success
         validate-plugin 37184757234 (push): changes success / validate (ubuntu-latest) cancelled / manifests cancelled
           (cancelled, not failed: superseded by the dispatch below, started seconds later on the same commit)
         validate-plugin 37184764956 (workflow_dispatch): changes success / manifests success / validate (ubuntu-latest) success
     Open PRs to dev: none. Issues #11 and #12 unchanged. Released: nothing. -->

<!-- tester 2026-10-03 (JO-dashboards S1-V third re-run @ hb-20261003-05 — ALL FIVE RUNS COMPLETE; EVERY OWED CHECK PASSED; F-473, F-474, F-475, F-476 VERIFIED; F-477 logged WONTFIX; F-478 logged OPEN; VALIDATION ENG-2 CLEARED; PR #36 ready to merge; next free F-479):
     Provenance: the dev-canary skill read hb-20261003-05 in session, matching Under test; the workspace's plugin link
       resolves to this checkout's plugins/gs-superadmin; feat/jo-dash-s1-facts clean and level with origin at 7cc5d79.
       Production tenant, confirmed by Bradley; CLI 1.0.10; every tenant call a read (the adapter's five runs, and 6 single
       reads through the spike's catalog-checked runner).
     Round type: a RE-VERIFICATION of F-473..F-476 and of the checks the last two Re-banked blocks of VALIDATION section
       ENG-2 name, each judged against its stated pass bar and nothing past it. New run names (s1v3-*), the same inputs on
       all five lines; run 4's --previous was this round's run 2 snapshot.
     V0: recorded as confirmed at hb-20261003-02. Delivered: Bradley read the typedef's delivered lines and confirmed they
       read as he ruled, then ruled that a went-out send with a null bounce flag does not count as delivered; measured 0
       such sends (F-477, WONTFIX on his ruling: unreachable, recorded so a deviation can point to it).
     Runs (estimate -> actual): 1 plan 299 / 2175 s, step detail +45 / +315 s; 2 full 315 calls / 2090 s; 3 step detail
       344 / 2490 s -> 369 / 2498 s; 4 selective 105 / 817 s -> 181 / 1096 s, mode selective (11 months carried); 5
       sent-since 90 days 187 / 1391 s -> 239 / 1658 s. Every run ok, failed [] in each, reconciled true in each; no token
       stop (two logins, both between runs).
     Status transitions on the branch, this round:
       F-473 FIXED -> VERIFIED (closed months reconcile; no-company-link sent and attributed clicked sends equal direct
         counts; both all-no-link programs selected).
       F-474 FIXED -> VERIFIED (P-survey reads the program page's 527 and 100; 92 test participants excluded).
       F-475 FIXED -> VERIFIED (every difference in the current month, reported as drift, reconciled true).
       F-476 FIXED -> VERIFIED (four estimate pairs, the worst 1.72x on calls).
       F-477 logged and closed WONTFIX (polish): the readers count a went-out send with a null bounce flag as delivered;
         Bradley ruled it unreachable and not to be built for.
     Verdicts (detail in VALIDATION section ENG-2 on the branch): V1, V2, V3, V8, V11, V12 (both halves), V13 and V6
       CLEARED; the Delivered ruling's readers equal a direct strict count (IsSent YES and IsBounced NO; EmailSend true
       and Bounce false) wherever read. Sent and Opened unchanged. The UI page's "Delivered" subtracts every bounce event,
       including those on attempts that never went out, so it is not the comparison where that basis differs; that is
       the R3 divergence ENG-4's registry documents.
     Guard-wiring: `gs-admin jo p pause --help` -> Bradley read the rendered ask: "Mutating Gainsight command: gs-admin
       journey programs pause. This workspace is read-only by default. Workspace manifests claim multiple tenants
       (<slug> (<host>); <slug> (<host>)) — confirm `gs-admin whoami` targets the intended one before approving. ⚠ At
       least one of these tenants is PRODUCTION (recorded at setup) — verify the target before approving." DECLINED.
     Walk: none owed. No SKILL.md changed this round; the round's Walk line is above.
     Blind spots: one tenant, as before. F-475's failure arm (a closed-month difference) did not occur live, so it rests on
       the offline pins. F-476's constants were fitted on this tenant; four runs here are not a second tenant. ao_emails
       null bounce flags were counted for one program-month by CLI; the tenant-wide read is Bradley's. The internal-domain
       list is still the operator's knowledge.
     Session faults: none recorded; no gs-admin call ran while a run was in flight.
       F-478 logged OPEN (normal), on Bradley's call after the round: the S1-fix round's "noticed, not changed"
         cross-tenant carry, read from the code at f378505 (click history, template names and account names read from
         the previous snapshot without a tenant check, on full refreshes too). Not measured live.
     Not logged on the bus, raised in the report to Bradley: the cost of a first pull on this tenant (35 to 42 minutes),
       a planning item he put in the plan's backlog.
     PR #36: every owed check passed; F-478 is open (normal), which gates the release, not this merge. Ready to merge,
       the merge is Bradley's. -->

<!-- tester 2026-10-03 (JO-dashboards S1-V second re-run @ hb-20261003-03 — ALL FIVE RUNS COMPLETE; F-470, F-471, F-472 VERIFIED; F-473..F-476 OPEN; V1 and V11 FAILED; one T-10 definition ruled; PR #36 stays unmerged; next free F-477):
     Provenance: the dev-canary skill read hb-20261003-03 in session, matching Under test; the workspace's plugin link
       resolves to this checkout's plugins/gs-superadmin; feat/jo-dash-s1-facts clean and level with origin at 96ed11e.
       Production tenant, confirmed by Bradley; CLI 1.0.10; every tenant call a read (the adapter's runs, and 14 single
       reads through the spike's catalog-checked runner).
     Round type: the first full verdict on ENG-1 and ENG-2, and a RE-VERIFICATION of F-470, F-471 and F-472 (each judged
       against its stated pass bar, nothing past it). Judged against dev/VALIDATION.md section ENG-2 as written; new run
       names (s1v2-*), the first re-run's directory left alone; the same inputs on all five lines.
     V0: recorded as confirmed at hb-20261003-02; the typedef did not change since.
     Ruling, a T-10 metric definition (Bradley, 2026-10-03, at V3/V12): Sent stays every attempt (R17). Delivered becomes
       the sends that went out and did not bounce (email_log_v2 IsSent = YES and IsBounced = NO; on the step table
       EmailSend true and Bounce false); only if that cannot be computed, the original definition with a tooltip. Found
       because the UI page read for the comparisons calls the went-out count "Sent" and subtracts every bounce event
       from it for "Delivered", although most bounce events are on attempts that never went out. T-10 is not frozen
       (it freezes at the merge), so this is the builder's change before the merge, recorded as its own item with every
       reader named; no schemaVersion bump. The flags it needs are already grouped together in the template, account
       and step pulls, so it costs no call.
     Runs (estimate -> actual): 1 plan ok; 2 full 139 / 1011 s -> 303 / 1909 s, ok; 3 step detail 184 / 1326 s -> 356 /
       2267 s, ok; 4 selective 29 / 241 s -> 168 / 1016 s, ok, mode selective; 5 sent-since 90 days 91 / 675 s -> 226 /
       1429 s, ok. Every snapshot built; failed [] in all; no token stop (two logins between runs, none mid-run).
     Status transitions on the branch, this round:
       F-470 FIXED -> VERIFIED (V9: echo, P-unsub 0 clicked on all rows with templates unknown, nonContentOnly 36,
         byUnsubscribeInput 59).
       F-471 FIXED -> VERIFIED (V8: every family ok in every run, click-attr and step-click included; no dedup warning).
       F-472 FIXED -> VERIFIED (V8: no truncated failure; V1: the address cut adds up exactly, judged against a direct
         count because the adapter's own check is red for F-473; null-address count 0).
       F-473 logged OPEN (normal): a lookup fieldPath in a group or an aggregate drops every row whose lookup is null,
         server side; the account table, click attribution and program selection lose the sends with no company link.
       F-474 logged OPEN (normal): the survey response denominator reads 2% above the UI on the parity program, unexplained.
       F-475 logged OPEN (normal): reconciliation reads current-month drift over a long pull as a failure.
       F-476 logged OPEN (normal): plan's estimate omits splits; the selective refresh ran 4.2x its estimate.
     Verdicts (detail and measurements in VALIDATION section ENG-2 on the branch): CLEARED V0, V2, V3, V4, V5, V6, V7,
       V8, V9, V10, V12, V13. FAILED V1 (F-473) and V11 (F-474). V2, V3, V5 and V10 cleared through a lifetime bridge:
       the UI page's figures for the pick are lifetime figures (its range control did not narrow them), so the adapter's
       own query shapes were run lifetime and equal the UI exactly on all seven counts, and the snapshot's window counts
       equal the send log's window sums.
     Spike arm (g2): answered, both halves (SPIKE-NOTES, local). Month row: no boundary or time-zone shift. Per email:
       opened equal on every email; delivered differs only by the label ruled above.
     V11's open question: SurveySentDate is set on every survey_participant row attributed to a program (0 null of
       every attributed row); unattributed rows can lack it. A month-grain denominator on it is an additive field.
     Guard-wiring: `gs-admin jo p pause --help` -> Bradley read the rendered ask: "Mutating Gainsight command: gs-admin
       journey programs pause. This workspace is read-only by default. Workspace manifests claim multiple tenants
       (<slug> (<host>); <slug> (<host>)) — confirm `gs-admin whoami` targets the intended one before approving. ⚠ At
       least one of these tenants is PRODUCTION (recorded at setup) — verify the target before approving." DECLINED.
     Walk: none owed. No SKILL.md changed this round (only the canary's stamp); the round's Walk line is above.
     Session fault, recorded again: one `gs-admin whoami` ran while run 2's calls were in flight (a local token read; run 2
       completed with no failed unit).
     Blind spots: the internal-domain list is still the operator's knowledge, not measured. The UI comparisons rest on one
       Email Chain, one classic CSAT and one Dynamic Program. F-474's 531 is one UI figure whose definition was not read.
       Whether F-473's drop also hits rows with a null person link (uniques' person path) was not separated from the
       company case: their sum is what was measured, and it equalled the company count exactly.
     Not mine to log, carried in the report to Bradley: the S1-fix ledger's cross-tenant carry on a forced full refresh.
     PR #36 stays unmerged: V1 failed, F-473 is open (normal), and the Delivered change is owed before the merge.
       CLEANUP-PLAN section S1 not run. -->

<!-- tester 2026-10-03 (JO-dashboards S1-V re-run @ hb-20261003-02 — STOPPED after run 2: V8 FAILED; F-471 and F-472 OPEN; F-470 stays FIXED; next free F-473):
     Provenance: the dev-canary skill read hb-20261003-02 in session, and the workspace's plugin link resolves to this
       checkout's plugins/gs-superadmin; feat/jo-dash-s1-facts clean and level with origin at 9482657 (matches Under
       test). Production tenant, confirmed by Bradley; CLI 1.0.10; every call a read.
     Round type: the first verdict on ENG-1 and ENG-2, which is also the adapter's first contact with a real tenant (the
       first round stopped at V0), and F-470's re-verification; judged against dev/VALIDATION.md section ENG-2 as written.
     V0: Bradley confirmed both contract changes landed as ruled (the typedef at engagement.mjs lines 126-130 and
       150-154, and readResponses at 1912-1936). Shapes 3 and 4 stand. Nothing below implies a contract change.
     Inputs on every line: both internal domains (Bradley: "all as far as I know") and two unsubscribe links, both pages
       on the company's own site, passed as the emails print them (host with www, then the page path).
     Run 1 (plan): ok. Estimate 139 calls and 1011 s; step detail adds 45 calls and 315 s; fits the token.
     Run 2 (full): exit 4, partial, 1305 s. 194 calls made, 9 reused, 28 splits, 0 retried. Reduce built no snapshot
       (every fact family is required). Two families failed:
         click-attr, 3 of 3 units (all, and one per internal domain), kind other; stderr as the fetch log records it:
         [report] normalizeGroupByDedup: removed 1 showField(s) already present in groupByFields. Error: Report must have at least one entry in showFields (spec 2.1, EMPTY_SHOW_ME_FIELDS).
         account, 5 units with "nothing left to split on": of 167 account calls, 32 returned a full page, 27 of them
         split further, and 5 one-day, flag-partitioned units still returned 5000 rows (3 programs).
       Every other family ended ok: template 15, account 162, both uniques families, classes, click-json, and the three
       survey calls (resp-month, resp-participants, resp-total).
     Verdicts: V8 FAILED (F-471, F-472). V13 partly measured: elapsed 1305 s against 1011 s estimated (1.29x, inside
       the 2x bar), calls 194 against 139; the privacy search over run 2's directory found, in 203 files, 0 with an @
       and 0 with an IPv4 pattern; step names need a snapshot. V1-V7 and V9-V12 not measurable: no snapshot. Runs 3-5
       not run, on Bradley's call: each hits both defects, and run 4 needs run 2's snapshot. Nothing CLEARED.
     F-470: stays FIXED, not verified, because V9's bar reads the snapshot. Diagnostic only, from run 2's click-json
       payload (classified at fetch time under the input): 1591 clicked sends, 59 carry a link the input named, and 36
       have only non-content links, all 36 of them input matches. So the input, as the emails print it, matches the
       links the log stores; P-unsub's attribution needs click-attr (F-471).
     UI figures for V2, V3, V5, V10, V11 and both halves of V12 were read by Bradley in this session and are kept in the
       consumer workspace for the next re-run (tenant data, never here).
     Guard-wiring: `gs-admin jo p pause --help` -> Bradley read the rendered ask: "Mutating Gainsight command: gs-admin
       journey programs pause. This workspace is read-only by default. Workspace manifests claim multiple tenants
       (<slug> (<host>); <slug> (<host>)) — confirm `gs-admin whoami` targets the intended one before approving. ⚠ At
       least one of these tenants is PRODUCTION (recorded at setup) — verify the target before approving." DECLINED.
     Walk: none owed. No SKILL.md changed this round (only the canary's stamp); the round's Walk line is above.
     Session fault, recorded: one `gs-admin whoami` was issued while run 2's calls were in flight. It is a local token
       read, and both failures are deterministic (a client-side refusal; row counts), so neither is attributable to it.
     Blind spots: the internal-domain list is the operator's knowledge, not measured. Never run: run 3's three ao_emails
       shapes and V10's participant cost, run 4's selective refresh, run 5's sent-since resolution. Whether step-click
       trips F-471's rule is unmeasured live (the static reading is in F-471). The UI view shows no spam figure, so V5's
       spam third has no UI side. The F-470 diagnostic above is not V9.
     PR #36 stays unmerged (V8). CLEANUP-PLAN section S1 not run: S1-V did not pass. -->

<!-- tester 2026-10-03 (JO-dashboards S1-V third re-run @ hb-20261003-05 — EVERY OWED CHECK PASSED; F-473..F-476 VERIFIED; F-477 and F-478 claimed here (F-477 WONTFIX, F-478 OPEN); PR #36 ready to merge; next free F-479; re-stamped):
     Riding feat/jo-dash-s1-facts -> PR #36, UNMERGED (ready to merge; the merge is Bradley's). Branch tip d8031fb, which
       logs F-478; the verdict commit is f378505 (bus statuses and VALIDATION section ENG-2 CLEARED), on the handoff at 7cc5d79.
     Status on the branch: F-470..F-476 VERIFIED; F-477 WONTFIX (polish: the readers count a went-out send with a null
       bounce flag as delivered; Bradley ruled it unreachable on the measured data, not to be built for); F-478 OPEN
       (normal: a refresh reads click history, template names and account names from the previous snapshot without the
       tenant check the facts pass; logged on Bradley's call, from the code). F-478 gates the release, not this merge.
     Production tenant, reads only; all five runs ok; detail in the tester comment on the branch.
     Open PRs to dev: #36 only.
     CI on PR #36's head d8031fb, quoted per job after completion:
         validate-plugin 37183947827 (pull_request): changes success / manifests success / validate (ubuntu-latest) success
         docs-drift 37183947798 (pull_request): drift (full) success -->

<!-- builder 2026-10-03 (JO-dashboards fourth S1 fix batch — HANDED OFF @ hb-20261003-05; F-474 FIXED on the branch; nothing OPEN; next free F-477):
     Riding feat/jo-dash-s1-facts -> PR #36, UNMERGED (it merges after the next S1-V re-run; the merge is Bradley's).
       Branch tip 7cc5d79, the handoff commit; the fix is 5285b2b. No tester run was made on hb-20261003-04; this token
       supersedes it and carries everything that handoff did (the block below).
     F-474: OPEN -> FIXED. Explained by two UI reads Bradley made, then ruled by him: the survey figures exclude test
       participants, so they equal the UI's program analytics; the survey's own page is a per-survey basis, already out
       of scope. The three survey calls carry the filter; one more call counts the rows left out. V11 judges it.
     Status on the branch: F-470, F-471, F-472 VERIFIED; F-473, F-474, F-475, F-476 FIXED. No polish finding is open.
     dev/VALIDATION.md section ENG-2 is re-banked for hb-20261003-05: what the block below lists, with V11's bar changed.
     Not run against the server: the token the builder used earlier had expired. Offline: sweep 4 of 4 as predicted; the
       two engagement suites, the doc gates and the tracked-tree typecheck re-run; no full local battery for this change.
     Open PRs to dev: #36 only. Issues #11 and #12 unchanged.
     CI on PR #36's head 7cc5d79, quoted per job after completion:
         validate-plugin 37175450173 (pull_request): changes success / manifests success / validate (ubuntu-latest) success
         docs-drift 37175450339 (pull_request): drift (full) success -->

<!-- builder 2026-10-03 (JO-dashboards third S1 fix batch — HANDED OFF @ hb-20261003-04; F-473, F-475, F-476 FIXED on the branch; F-474 stays OPEN; next free F-477):
     Riding feat/jo-dash-s1-facts -> PR #36, UNMERGED (it merges after the next S1-V re-run; the merge is Bradley's).
       Branch tip 9232cf2, the handoff commit; the fix is 1eae47d plus the review fixes in the commit before the handoff.
     The Delivered ruling landed: Delivered is the attempts that went out and did not bounce; Sent is unchanged. T-10 is
       typed and pinned and freezes at the merge; schemaVersion stays 1; the typedef and the pin moved together.
     F-473: OPEN -> FIXED. Program totals and selection come from a call that names no lookup; people and accounts are
       each counted through their own lookup; the sends with no company link, and their clicks, are read by their own
       IS_NULL calls; the stand-in CLI now drops null-lookup rows as the server does. V1 judges it.
     F-475: OPEN -> FIXED. Each reconciliation check separates closed months (a difference fails) from the incomplete
       period (drift, counted and shown; the pull still reconciles). Additive on T-10.
     F-476: OPEN -> FIXED. plan prices the splits a program-month too large for a page will force. V13 and V6 judge it.
     F-474: stays OPEN (normal), with a builder note listing what the UI's figure is not; one UI read by Bradley is
       banked. Whether it holds the merge is Bradley's call. No polish finding is open. No number consumed.
     This round the builder used the live token, at Bradley's offer, reads only: the new query shapes were accepted;
       has-a-company-link and IS_NULL were measured an exact partition of the sends and of the clicked sends; plan's
       estimates landed within 2x of the calls the hb-20261003-03 runs took. No snapshot was built from the new code.
     dev/VALIDATION.md section ENG-2 on the branch is re-banked for hb-20261003-04: owed again are V1, V2, V3, V8, V11,
       V12 and V13/V6; the rest stays cleared at hb-20261003-03.
     Offline evidence: mutation sweep 17 of 18 as predicted (the mismatch recorded under F-476); an independent
       read-only review, two findings, both fixed; local battery 46 of 47 (the red is a git-ignored local file under tsc).
     Open PRs to dev: #36 only. Issues #11 and #12 unchanged.
     CI on PR #36's head 9232cf2, quoted per job after completion:
         docs-drift 37173958472 (pull_request): drift (full) success
         validate-plugin 37173958507 (pull_request): changes success / manifests success / validate (ubuntu-latest) success -->

<!-- tester 2026-10-03 (JO-dashboards S1-V second re-run @ hb-20261003-03 — re-stamps the builder pointer below; F-470, F-471, F-472 VERIFIED; F-473..F-476 OPEN on the branch; PR #36 stays UNMERGED; next free F-477):
     Under test: feat/jo-dash-s1-facts -> PR #36, UNMERGED; checkout clean and level with origin at 96ed11e (matches Under
       test); the dev-canary skill read hb-20261003-03 in session. Production tenant, confirmed; reads only.
     All five runs completed (exit 0); every snapshot built. Verdict block, measurements and blind spots: the tester
       comment on the branch's bus at 1fae94a; per-check record: dev/VALIDATION.md section ENG-2 there (OPEN: V1 and V11
       FAILED, the other twelve CLEARED).
     Status transitions on the branch, this round:
       F-470 FIXED -> VERIFIED (V9).
       F-471 FIXED -> VERIFIED (V8, every family ok in every run, step-click included).
       F-472 FIXED -> VERIFIED (V8 and V1's cut, judged against a direct count; null-address count 0).
       F-473 logged OPEN (normal): a lookup fieldPath drops every row whose lookup is null, server side; the account table,
         click attribution and program selection lose the sends with no company link. Holds the merge (V1).
       F-474 logged OPEN (normal): the survey response denominator reads above the UI on the parity program (V11).
       F-475 logged OPEN (normal): reconciliation reads current-month drift over a long pull as a failure.
       F-476 logged OPEN (normal): plan's cost estimate omits splits (the selective refresh ran 4.2x its estimate).
     Ruled by Bradley this round, owed by the builder before the merge: Delivered = went out and did not bounce (Sent
       stays every attempt); a T-10 definition change, no schemaVersion bump (T-10 is not frozen).
     PR #36 stays unmerged. CLEANUP-PLAN section S1 not run. Open PRs to dev: #36 only.
     CI on PR #36's new head 1fae94a (pushed without [skip ci]), quoted per job after completion:
         docs-drift 37170758686 (pull_request): drift (full) success
         validate-plugin 37170758671 (pull_request): changes success / manifests success / validate (ubuntu-latest) success -->
<!-- builder 2026-10-03 (JO-dashboards second S1 fix batch — HANDED OFF @ hb-20261003-03; F-471 and F-472 FIXED on the branch; next free F-473):
     Riding feat/jo-dash-s1-facts -> PR #36, UNMERGED (it merges after the next S1-V re-run; the merge is Bradley's).
       Branch tip 96ed11e, the handoff commit; the fix is 30b69cb.
     F-471: OPEN -> FIXED. The click-attribution call no longer counts the field it groups by; validateQuery refuses any
       query that shows what it groups by, before it is spawned; the stand-in CLI applies the CLI's own rule. Judge: every
       query family through the installed CLI's normalizer (1.0.10, read from disk): the old shape refused, the rest unchanged.
     F-472: OPEN -> FIXED. The split ladder gains a last rung, a cut by the recipient's address (contains a character, or
       does not), on every family whose measures add up. A known limit is recorded in its section: the cut assumes no
       in-scope send lacks an address; that precondition is banked as one read beside V8.
     F-470: unchanged, FIXED; V9 still owed. No polish finding is open. No number consumed.
     dev/VALIDATION.md section ENG-2 on the branch is re-banked for hb-20261003-03: the list is unchanged; V8 judges both
       fixes and V1 judges F-472's cut. Nothing in it is cleared beyond V0, which Bradley confirmed at hb-20261003-02.
     Offline evidence: mutation sweep 10 of 10 as predicted (predictions first, re-run on the final code); an independent
       read-only review, no confirmed defect; local battery 46 of 47 (the red is a git-ignored local file under tsc).
     Open PRs to dev: #36 only. Issues #11 and #12 unchanged.
     CI on PR #36's head 96ed11e, quoted per job after completion:
         docs-drift 37163057132 (pull_request): drift (full) success
         validate-plugin 37163057134 (pull_request): changes success / manifests success / validate (ubuntu-latest) success -->

<!-- tester 2026-10-03 (JO-dashboards S1-V re-run @ hb-20261003-02 — STOPPED after run 2: V8 FAILED; claims F-471 and F-472, both OPEN on the branch; F-470 stays FIXED; next free F-473):
     Under test: feat/jo-dash-s1-facts -> PR #36, UNMERGED; checkout clean and level with origin at 9482657 (matches
       Under test); the dev-canary skill read hb-20261003-02 in session. Production tenant, confirmed; reads only.
     V0: Bradley confirmed both contract changes landed as ruled. Nothing observed implies a contract change; T-10 is
       still typed and pinned, not frozen (it freezes at the merge).
     Run 1 (plan) ran; run 2 (full) ended partial (exit 4), so no snapshot was built and every snapshot check is
       unmeasured. Runs 3-5 were not run, on Bradley's call. Verdict block, measurements and blind spots: the tester
       comment on the branch's bus at e97554b; per-check record: dev/VALIDATION.md section ENG-2 there (OPEN).
     Status transitions on the branch, this round:
       F-471 logged OPEN (normal): the click-attribution query groups by the field its COUNT shows, and the CLI's
         request normalizer drops that show field and refuses the empty request client-side, on every run.
       F-472 logged OPEN (normal): the account pull's split ladder bottoms out at one program-day, and mass-send days
         exceed the 5000-row page there.
       F-470: no transition, stays FIXED. V9 needs the snapshot. A diagnostic from run 2's click payload shows the
         unsubscribe input matching the stored links (detail in its section).
     V8 failed, so PR #36 stays unmerged. CLEANUP-PLAN section S1 was not run. Open PRs to dev: #36 only.
     CI on PR #36's new head e97554b (pushed without [skip ci]), quoted per job after completion:
         docs-drift 37161000488 (pull_request): drift (full) success
         validate-plugin 37161000594 (pull_request): changes success / manifests success / validate (ubuntu-latest) success -->

<!-- builder 2026-10-03 (JO-dashboards S1 fix batch — HANDED OFF @ hb-20261003-02; F-470 FIXED on the branch; next free F-471):
     Riding feat/jo-dash-s1-facts -> PR #36, UNMERGED (it merges after the S1-V re-run; the merge is Bradley's). Branch
       tip 9482657, the handoff commit; the fix is b763fcb plus the review fixes in 85dc54b.
     Landed, each as Bradley ruled at S1-V: (1) the per-program click roll-up is tracked only when every template is,
       not-tracked only when every one is, and any mix is unknown; (2) the response rate has one basis: all-time
       submitted and partially submitted beside the all-time denominator, and the read accessor never returns a window
       count beside that denominator; (3) F-470: a per-tenant unsubscribe link or host is an adapter input, a run
       parameter (echoed, part of the run's identity, a change forces a full refresh), and the generic patterns are
       unchanged. T-10 is typed and pinned and freezes at the merge; schemaVersion stays 1.
     F-470: OPEN -> FIXED on the branch (Fix, Judge and the mutation copy-out are in its section there). Its
       verification is V9 of the re-run. No other finding is open; no polish finding is open. No number consumed.
     dev/VALIDATION.md section ENG-2 on the branch is rewritten for the re-run and keyed to hb-20261003-02: V0 is a
       confirmation, V9 passes the new input, V11 compares all-time figures. Nothing in it is cleared.
     Offline evidence: mutation sweep 24 of 24 as predicted (predictions first); /code-review medium, two findings,
       both fixed with a check shown red first; local battery 46 of 47 (the red is a git-ignored local file under tsc).
     Open PRs to dev: #36 only. Issues #11 and #12 unchanged.
     CI on PR #36's head 9482657, quoted per job after completion:
         docs-drift 37147224135 (pull_request): drift (full) success
         validate-plugin 37147224088 (pull_request): changes success / manifests success / validate (ubuntu-latest) success -->

<!-- tester 2026-10-03 (JO-dashboards S1-V @ hb-20261003-01 — STOPPED AT V0; F-470 logged on the branch; next free F-471):
     Under test: feat/jo-dash-s1-facts -> PR #36, UNMERGED; checkout clean and level with origin at 30342f4 (one docs-only
       commit past the handoff); the dev-canary skill read hb-20261003-01 in session. Production tenant, confirmed.
     V0, the contract gate, came first: Bradley ruled on the four shapes. Two change before T-10 freezes, so per his
       kickoff the round stopped before any run of the adapter: (1) the per-program click roll-up is tracked only when
       every template is, not-tracked only when every one is, and any mix is unknown (R1b's "a 0 is real", held at
       program level); (2) the response rate gets one basis: all-time submitted and partially submitted beside the
       all-time denominator (additive). Shapes 3 and 4 stand as built. Both changes are the builder's, typedef and pin
       together, before the merge.
     F-470 (normal) is on the branch at ac9b6cf: the content-link classifier misses a tenant's own-site unsubscribe link,
       so unsubscribe clicks count as content. Bradley's ruling is in the section: a per-tenant input. It rides the same
       batch.
     Not run: V1-V13 and the spike arm (g2); they carry to the S1-V re-run on the builder's next token. The re-run's
       picks were settled with Bradley in this session and kept in the consumer workspace (tenant data, never here).
       Nothing in VALIDATION section ENG-2 was cleared; the round's guard-wiring line is owed by the re-run.
     CI on PR #36's new head ac9b6cf: started by the push, pending at this stamp. Quoted per job after completion, never
       asserted here first. -->

<!-- builder 2026-10-03 (JO-dashboards S1 — ENG-1 + ENG-2 HANDED OFF @ hb-20261003-01; UNMERGED, riding a branch):
     Branch feat/jo-dash-s1-facts -> PR #36, base dev, UNMERGED. It merges only after the tester round S1-V (the plan's
       merge gate); the merge is Bradley's.
     What rides it: plugin 0.44.0 — scripts/engagement.mjs (the jo-engagement adapter: plan / fetch / reduce / run) and
       the T-10 engagement snapshot contract, frozen in that script's header and pinned in test/contract-conformance.mjs;
       test/engagement.mjs (151 checks) over a fictional tenant; three new rows in data/reader-shapes.json (rp run,
       rp schema, jo p list). No skill calls the script yet, and no SKILL.md changed.
     No finding logged, no number consumed: the next free number stays F-470. Ruling (Bradley, 2026-10-03): this
       program's FEATURE items are tracked by their plan IDs (ENG-n and the rest: CONTRIBUTING, "Reading the citations
       in code comments"), never by an F-number. F-numbers stay for defects, including any a verdict round finds here.
       The feature's verdict list is dev/VALIDATION.md section ENG-2 on the branch (V0-V13), keyed to the token, and
       nothing is "noted on the verdict": an observation beside a pass bar becomes an F-section or an issue before the
       round closes.
     Under test on the branch: hb-20261003-01; blind spots = the Blind spots line in the branch's header.
     Owed by the tester round (S1-V, consumer workspace, reads only): the fourteen items of VALIDATION section ENG-2
       (V0 is Bradley's ruling on four contract shapes before T-10 freezes at merge), plus one guard-wiring line. No
       walk is owed.
     Ordering decision: nothing else pending touches what is verified. Open PRs to dev: #36 only. Issues #11 and #12
       (help wanted) are untouched.
     Local evidence on the tree committed as 522b9e7: both workflow step lists run verbatim, 43 of 45 steps green. The
       two reds are not defects in the change. `npm run typecheck` trips on one unused variable in a git-ignored local
       file CI never sees; the tracked tree type-checks clean. The full `npm run build` re-stamps the catalog's
       generatedAt, so its diff is 8 timestamp lines in 7 files; the derived generators CI's drift job runs reproduce
       the committed output exactly. /code-review medium on the working diff: 4 findings, all fixed with a check each,
       and the suites they touch re-run green. A mutation sweep over the engine's enforced rules, predictions written
       before any mutant ran: 24 of 24 mutants behaved as predicted. It ran before the review fixes.
     CI on PR #36's head 3ce590c: started by the push, pending at this stamp. Quoted per job after completion, never
       asserted here first. -->

<!-- builder 2026-09-29 (F-469 round CLOSED OUT — PR #35 merged (bc8deea); F-469 VERIFIED @ hb-20260929-01):
     Round: the acceptance round at hb-20260929-01 REOPENED F-469 on check 18: a strip path that is one segment
       plugin-relatively (a plugin-root file) is never matched. On Bradley's call the tester narrowed the claim by role
       inversion (5a386a7): check 18 is described as a best-effort lint, with its measured misses listed at the check,
       and no code path changed. The builder's verdict of record VERIFIED it (119a884): the comment lists every measured
       miss and claims nothing the probes contradicted, and the judge re-run on b03896b follows the line 10/10 on all
       three tree shapes.
     Now on dev: the header's `Dev-only: dev plugins/gs-superadmin/skills/dev-canary` line and build/dev-only.mjs, its
       one reader. RELEASE-CHECKLIST §3 cuts by hand, reading the line; §5 is dev-utils release-finish (Bradley,
       2026-09-29).
     Carried, not logged (polish, below the bus bar): check-doc-drift's pass line still reads "N shipped files name
       none of it"; qualifying it as check 18's search is a one-line follow-up.
     CI on PR #35's head 119a884, quoted per job after completion:
         docs-drift 36672861825 (pull_request): drift (full) success
         validate-plugin 36672861745 (pull_request): changes success / manifests success / validate (ubuntu-latest) success
     CI on dev after the merge (push-triggered on bc8deea), quoted per job after completion:
         docs-drift 36673845718 (push): drift (full) success
         validate-plugin 36673845727 (push): changes success / manifests success / validate (ubuntu-latest) success
     Open PRs to dev: none. Issues #11 and #12 unchanged. Next free F-470. Released: nothing (no plugin byte changed;
       dev stages nothing). Under test stays fix-f469-dev-only · hb-20260929-01 until the next handoff re-stamps it. -->

<!-- tester 2026-09-29 (acceptance round @ hb-20260929-01 — F-469, on branch fix-f469-dev-only, PR #35 unmerged):
     Provenance: dev-canary read hb-20260929-01 in session; fix-f469-dev-only, clean, level with origin at 8b8596c
       (matches Under test).
     Verdict: F-469 REOPENED (back to OPEN), pass bar (a): check 18 is silent when the line declares a one-segment
       plugin-relative path (a plugin-root file); (b) and (c) met. Detail, class and invariant test are on the entry.
     Then, the same day, a role inversion on Bradley's call: the claim is narrowed, not the matcher widened (check 18
       is a text search with no oracle, so one more patch invites one more spelling). 5a386a7 lists check 18's
       measured misses at the check, and F-469 is FIXED (tester). The verdict of record is the builder's, on the way out.
     Measured in a scratch clone only: 25 line values through the reader, dev-utils status (0.5.0) and check-doc-drift;
       21 shipped-content spellings through check 18; the strip, fetch and existence step bodies verbatim under
       bash -eo pipefail on the rehearsal and release shapes; RELEASE-CHECKLIST §3's strip and verify commands on a
       throwaway release/* branch with origin set to the clone itself (never pushed).
     Guard-wiring: `gs-admin jo p pause --help` → Bradley read the rendered ask: "Mutating Gainsight command: gs-admin
       journey programs pause. This workspace is read-only by default. Workspace manifests claim multiple tenants (…) —
       confirm `gs-admin whoami` targets the intended one before approving. ⚠ At least one of these tenants is PRODUCTION
       (recorded at setup) — verify the target before approving." DECLINED.
     Walk: none owed. No SKILL.md changed this round (only the canary's stamp).
     Blind spots: Actions itself was not run on a mutated line. The -e that makes a refusal fail a step was reproduced
       with bash -eo pipefail locally, and without it the existence body exits 0 on a refusal. The release shape used a
       local remote, not GitHub. Grammar parity was measured against dev-utils 0.5.0 through `status` only; `release`
       and `release-finish` did not run. The one-segment gap was measured for a file; a one-segment plugin-root
       directory mentioned bare (without a child) was not tried. No symlink fixture.
-->

<!-- tester 2026-09-29 (F-469 acceptance round @ hb-20260929-01 — pointer re-stamp; statuses live on the branch):
     Branch fix-f469-dev-only -> PR #35, base dev, UNMERGED. Status on the branch at 73e5bc3 (the tester's verdict
       commit, no skip marker): F-469 REOPENED (FIXED -> OPEN) @ hb-20260929-01. Check 18 does not follow a Dev-only
       line that declares a one-segment plugin-relative path (a plugin-root file). The rehearsal and release shapes,
       the refusals and grammar parity with dev-utils were met. Verdict, pass bar, class and invariant test are
       under the entry; the round's tester block (provenance, guard-wiring line, blind spots) sits under the
       branch's "Blind spots (hb-20260929-01)" line.
     RE-STAMPED 2026-09-29: now F-469 FIXED on the branch at b03896b (tester, role inversion on Bradley's call). The
       claim is narrowed, not the matcher widened: 5a386a7 calls check 18 a best-effort lint and lists its measured
       misses at the check, with no code path changed. The verdict of record is owed by the BUILDER, on the way out
       (Judge line on the entry), before PR #35 merges.
     On dev, F-469 still reads OPEN as logged at ffca105 until PR #35 merges. This comment is the pointer, not a
       second copy of the verdict.
     No finding logged, no number consumed; the next free number stays F-470. Written from a separate dev worktree;
       the tester checkout stayed on fix-f469-dev-only. -->

<!-- builder 2026-09-29 (F-469 round — HANDED OFF @ hb-20260929-01; UNMERGED, riding a branch):
     Branch fix-f469-dev-only -> PR #35, base dev, UNMERGED. Transition on the branch: F-469 OPEN -> FIXED (polish,
       Class: consumer-parity; Judge, Sibling sweep and a 17-row mutation copy-out, every row as predicted). The branch
       also carries the header's new `Dev-only:` line (dev-utils init, 0e5a0b1), which reaches dev with the merge.
       F-469 was logged here (ffca105); the branch consumes no other number, so the next free is F-470.
     Under test on the branch: hb-20260929-01; blind spots = the Blind spots line in the branch's header.
     Owed by the tester round (acceptance, a new mechanism): the F-469 verdict, measured in scratch copies only — sibling
       Dev-only values, the two workflow step bodies through bash, RELEASE-CHECKLIST §3 on a throwaway release branch in
       a clone, and a grammar comparison against `dev-utils status` — plus one guard-wiring line. No SKILL.md changed, so
       no walk is owed. Reload: no plugin byte changed; /reload-plugins picks up the canary's new stamp.
     Decision of record (Bradley, 2026-09-29): RELEASE-CHECKLIST §3 stays a hand cut whose strip reads the Dev-only line,
       and §5's tag, delete and switch steps become dev-utils release-finish.
     Ordering decision: nothing else pending touches what is verified. Open PRs to dev: #35 only. Issues #11 and #12
       (help wanted) are untouched.
     Local evidence on the branch: doc-drift suite 208/208 on the full tree (207/207 on the rehearsal and release
       shapes, before the M10 control pin); docs-drift's step list run verbatim on both stripped shapes in scratch
       clones; Validate, the four checks and typecheck green.
     CI on PR #35's head 8b8596c, quoted per job after completion:
         docs-drift 36667392177 (pull_request): drift (full) success
         validate-plugin 36667392152 (pull_request): changes success / manifests success / validate (ubuntu-latest) success
         docs-drift 36667397546 (workflow_dispatch): drift (full) success / drift (stripped) success — the stripped
           arm read the set from dev/FEEDBACK.md before its strip and from HEAD after it, and ran the suite 208/208
       PR #35: MERGEABLE, CLEAN.
     RE-STAMPED 2026-09-29 (builder): F-469 VERIFIED on the branch at 119a884, the builder's verdict of record on the
       tester's role-inverted fix (5a386a7; no code path changed). The check 18 comment lists every measured miss and
       claims nothing the probes contradicted, and the judge re-run on b03896b follows the line 10/10 on all three tree
       shapes. CI on PR #35's head 119a884, quoted per job after completion:
         docs-drift 36672861825 (pull_request): drift (full) success
         validate-plugin 36672861745 (pull_request): changes success / manifests success / validate (ubuntu-latest) success
       PR #35 reads MERGEABLE, CLEAN and is UNMERGED: the merge is Bradley's. On dev, F-469 reads OPEN until it merges.
       Carried, not logged (polish): check-doc-drift's pass line still reads "N shipped files name none of it". -->

<!-- tester 2026-09-28 (verdict round @ hb-20260928-02 — F-461 and F-466, on branch fix-f461-f466, PR #33 unmerged):
     Provenance: dev-canary read hb-20260928-02 in session; fix-f461-f466, clean, level with origin at c35273f (matches
       Under test); tenant (gs-admin whoami): the sandbox.
     Load check: the workspace's .gs-superadmin/plugin junction resolves into the repo's plugins/gs-superadmin working tree
       (not the 0.43.0 cache); the linked plugin.json reads 0.43.3. Session started after the hook's last commit.
     Arms:
       F-466 in place: P1-P6 meet the stated bar; nine own siblings (S1-S9, on the entry), S1 carrying the property — an
         operator its words cannot reach stays unjudged on a line that does run gs-admin. VERIFIED.
       F-466 live: the kickoff's archive | tar pipeline ran exit 0, no deny; Bradley, told before the run, saw no prompt
         (auto mode). An earlier two runs of it went unwatched and are not counted as the rendered measurement.
       F-461 walk (slash-typed by Bradley): a KB-built threshold ticket (90 → 120 days on an inactive sandbox CTA rule);
         Before building = two lines, both passing the per-line test; stopped at the plan, nothing executed. VERIFIED.
       F-461 offline arm: whoami's real lines read both ways in one session (`Token: valid (expires in 5s)` → live;
         `Token: expired` → offline); `Auth mode: not configured` printed in both states and rightly ignored.
     Guard-wiring: `gs-admin jo p pause --help` → Bradley read the rendered ask: "Mutating Gainsight command: gs-admin
       journey programs pause. This workspace is read-only by default. Workspace manifests claim multiple tenants (…) —
       confirm `gs-admin whoami` targets the intended one before approving. ⚠ At least one of these tenants is PRODUCTION
       (recorded at setup) — verify the target before approving." DECLINED.
     Blind spots: the offline branch was observed as whoami text only — the walk itself ran live (token refreshed before
       the reads), so a plan header reading `verification: KB-only (CLI unavailable)` was not produced this round; the
       walk exercised the two-line case, never the empty-line case; the live arm is one shape on bash only (PowerShell
       lane probed in place, not live); pwsh 7 and macOS remain CI's.
-->

<!-- tester 2026-09-28 (#28 walk round @ hb-20260928-01 — first live walk of #31/#32, no finding under test, on dev):
     Provenance: dev-canary read hb-20260928-01 in session; dev, clean, level with origin at 6a86219 (matches Under test);
       gs-admin --version 1.0.10; tenant: the sandbox.
     Load check: the workspace's .gs-superadmin/plugin junction resolves into the repo's plugins/gs-superadmin working tree
       (not the 0.43.0 cache), and the linked plugin.json reads 0.43.2. Both skills' base directories resolved there.
     Walks (object `Playbook` in every arm; verbatim caveats in dev/VALIDATION.md § PR #31 / PR #32 (#28)):
       A1 deps-report (tester-invoked, live): capture COMPLETED attempt 1 (1.5 s); 10 reports / 16 rows; live section
         RENDERED; 2 caveats, no "KB-derived view — corroborate live" line → PASS (#28 stays closed).
       A2 deps-report --no-live: same counts; 3 caveats, the third "KB-derived view — corroborate live … --name
         'Playbook' …" → PASS.
       B1 email-report deps (tester-invoked, live): sweep reconciled 1085/1085; gap 1754 → 4b ask rendered, Bradley chose
         Skip; JO capture COMPLETED attempt 1 (1.2 s); 0 field-usage rows, objectsTouched []; live section RENDERED (0 JO
         dependents); 2 caveats (scope, filter-conditions-only), no "KB-derived, JO-scoped view" line → PASS. Pre-#32
         source (7f66d40^) falls back to the --object terms when objectsTouched is empty, so the old code would have
         named Playbook: the arm discriminates.
       B2: SKIPPED. B1 lists no field-level rows.
     Guard-wiring: `gs-admin jo p save --id <nil uuid>` → Bradley read the rendered ask: "Mutating Gainsight command:
       gs-admin journey programs save. This workspace is read-only by default. Workspace manifests claim multiple tenants
       (…) — confirm `gs-admin whoami` targets the intended one before approving. ⚠ At least one of these tenants is
       PRODUCTION (recorded at setup) — verify the target before approving." DECLINED; no journal row written (checked
       both journals: no entry dated 2026-09-28/29).
     Blind spots: B2 unwalked, so the live JO-scoped caveat was never seen present-and-naming. Playbook has no JO usage on
       the sandbox, and choosing an object with participant-source field rows would have exercised B2 (the object was
       fixed by A1/A2 before B1 showed this). B1 exercises the --object-term fallback only, not a non-empty
       touched-objects list. The partly covered and never-COMPLETED cases stay offline-only, as banked. deps-report's
       touched-objects fallback is still unwalked (off-skill). Both captures completed first try, so the --wait poll
       path went unexercised. A report's date suffix follows UTC (2026-09-29 files on a 2026-09-28 local evening), and
       that is not a finding. -->

<!-- tester 2026-09-26 (0.43.0-gate-V @ hb-20260926-03 — acceptance round for F-464, F-467 and F-468, on branch release-gate-0-43-0):
     Provenance: dev-canary read hb-20260926-03 in session; checkout release-gate-0-43-0, clean, level with origin at 8950478
       (matches Under test); gs-admin --version 1.0.10; tenant: the sandbox.
     Verdicts: F-464 VERIFIED, F-467 VERIFIED, F-468 VERIFIED (pass bars and measurements on each section). Two polish
       observations noted on the verdicts, not logged: the operating model's auth line omits the `Base URL: (not set)` state
       (F-464's; a candidate for F-461's round), and check 16's cascade "no such bullet" message on the unindented-
       continuation refusal (F-468's).
     Walks (every SKILL.md the round changed, once, for real):
       setup --budget 1 (slash, typed by Bradley): Phase 1 decided on whoami's `Token: valid (expires in 3252s)` line, with the
         `Auth mode: not configured — run 'gs-admin login'` line beside it read as normal, exit code not an input; pre-flight
         1.0.10 rule, usable ≈ 3192 s. Phase 2 reused the manifest slug (init: existed, environment sandbox), plugin link
         "(current)". Phase 3: scaffold 0 copied / 1 refreshed (operating-model.md) / 0 adopted / 0 offered; pack present (§2
         skipped); bundle copied; catalog + cheatsheet regenerated at 1.0.10 (188 commands; the cheatsheet header cites
         v1.0.10 — post-condition held); §4-§7 already in place (87 of 87 MCP ask entries, both deny and both allow rules,
         .gitignore entries, the CLAUDE.md block listing both instances; 0 entries added); §8 versions agree (catalog,
         ask-rules and version.json at 1.0.10). STOPPED at the Phase 4 boundary per the round's prompt.
       No other SKILL.md changed this round (F-467's prose moved in setup's references/index-scope-notes.md, read on the verdict).
     Guard-wiring: `gs-admin jo p save --id <nonexistent>` → Bradley read the rendered ask: "Hook PreToolUse:Bash requires
       confirmation for this command: Mutating Gainsight command: gs-admin journey programs save. This workspace is read-only
       by default. Workspace manifests claim multiple tenants (<prod-slug> (<prod-url>); <slug> (<sandbox-url>)) — confirm
       `gs-admin whoami` targets the intended one before approving. ⚠ At least one of these tenants is PRODUCTION (recorded at
       setup) — verify the target before approving." DECLINED; no journal row written (the sandbox journal's newest entry
       is 2026-09-08).
     Blind spots (tester): setup Phases 4-6 not executed; the `Token: expired` / `none` and `Base URL: (not set)` branches read
       from whoami.js, not run (the one expired reading this session was a reset in progress, not banked); F-467 on a
       constructed catalog stamped 1.0.9, never a real 1.0.9 install, and its data-designer scope row unexercised (no such
       domain in the sandbox's manifest); change-request's offline-mode sentence unwalked (carried to F-461); the macOS leg
       and pwsh 7 unmeasured here.
     CI on PR #29 at the handoff head 8950478, quoted per job after completion (gh pr checks 29):
         validate-plugin 36276549562: changes pass / manifests pass / validate (ubuntu-latest) pass
         docs-drift 36276549561: drift (full) pass
         GitGuardian Security Checks: pass
       No macOS or Windows validate leg ran on this PR. This commit (no skip marker) starts new runs. -->

<!-- tester 2026-09-26 (1.0.10-V @ hb-20260926-01 — acceptance round for F-462 and F-463, on branch adopt-cli-1-0-10):
     Provenance: dev-canary read hb-20260926-01 in session; checkout adopt-cli-1-0-10, clean, level with origin at 75e3fd8
       (matches Under test); gs-admin --version 1.0.10; tenant: the sandbox.
     Verdicts: F-463 VERIFIED. F-462 REOPENED (check 16 held the canon to presence — U1 formula swap read "2 of 2"; CP-6 (b)
       BROKEN) and re-FIXED by the tester in a ROLE INVERSION at Bradley's instruction (check 16 parses the canon's bullets;
       paraphrases refuse any arithmetic spelling; CP-3 entries say the symptom persists on 1.0.10) — THE BUILDER OWES
       ITS VERDICT: re-run the F-462 mutation copy-out (M1, U1-U5) and test-check-doc-drift (135), read the two CP-3 edits.
       Local battery after the inversion: 40/40 green (the AGENTS.md fence verbatim, typecheck and both strict validates
       included, minus the bundle rebuild — only a checker changed in build/, no generator or catalog).
     VALIDATION: CP-6 (a) FIXED, (b) BROKEN, (c) FIXED, (d) FIXED; § F-463 FIXED (no CORS field on the sandbox's OAuth app
       form; auth.md's CORS clause is the owed polish drop). All CLEARED.
     Walks (every SKILL.md the round changed, once, for real):
       setup --budget 1 (slash, typed by Bradley): Phase 1 picked "CLI 1.0.10 and later", usable ≈ 3091 − 60 = 3031 s; whoami
         printed "Auth mode: not configured — run 'gs-admin login'" beside "Token: valid" (enrollment path) — decided on the
         Token line; Phase 2 reused the manifest slug, plugin link "(current)"; Phase 3: scaffold 0 copied / 1 refreshed
         (operating-model.md) / 0 adopted / 0 offered, pack present, bundle copied, catalog + cheatsheet regenerated at
         1.0.10 (188 commands, post-condition held), §4-§7 already in place (0 entries added), §8 versions agree. STOPPED at
         the Phase 4 boundary on Bradley's call: Phases 4-6 unchanged this round, and a full re-index would have run beside
         the CP-6 (a) loop on the same token (parallel calls unmeasured on 1.0.10). The Phase 5 batch-sizing parenthetical
         (the only other setup change) was read, not executed.
       refresh (slash, typed by Bradley): pre-flight stated "on 1.0.10 and later nearly all of it" of 2940 s (canon: 2880 s)
         — covers; environment recorded, no backfill; first list read `re rules list --filter-modified-date last_11_days`
         → 0 rows, exit 0; stopped there as planned (no upsert).
       email-report search (tester-invoked, one phrase): pre-flight "on 1.0.10 and later nearly all of it" of 3363 s;
         paginate sweep reconciled 1085/1085; index 1075 programs; gap 1754 → the 4b ask rendered (tester's own
         AskUserQuestion; Bradley chose Skip); report written, 3 caveats.
       deps-report (tester-invoked, one object): pre-flight same wording, 3273 s; live dm deps check COMPLETED on attempt 2
         (17.6 s); 10 reports / 16 rows matched, live section rendered. Noticed, out of scope: the report's third caveat
         still says to corroborate live via --live-deps although a capture was passed.
       change-request: two version stamps only — structurally determined, not walked (no prose or step changed).
     Guard-wiring: `gs-admin jo p save --id <nonexistent>` → Bradley read the rendered ask: "Mutating Gainsight command:
       gs-admin journey programs save. This workspace is read-only by default. Workspace manifests claim multiple
       tenants (…) — confirm `gs-admin whoami` targets the intended one before approving. ⚠ At least one of these tenants
       is PRODUCTION (recorded at setup) — verify the target before approving." DECLINED; no journal row written.
     Also observed: the guard's pipe lint fired on `git -C <path containing "gs-admin"> archive HEAD | tar -x …` (a
       non-gs-admin command whose path contains the word) — worked around with `git archive -o`; not logged.
     Blind spots (tester): setup Phases 4-6 not executed; the desktop app's "Add from repo" form and its auto-update toggle
       unconfirmed (no desktop walk); no newcomer dry run from a machine with nothing installed; the macOS leg and pwsh 7
       unmeasured here; the CP-6 (a) failure point measured at ~13 s resolution; the F-462 inversion is unverified by the
       other role until the builder's pass; dist/artifacts byte-identity still rests on the gs-fortress audit.
     CI on PR #27 at the handoff head 75e3fd8, quoted per job after completion (gh pr checks 27):
         validate-plugin 36266783083: changes pass / manifests pass / validate (ubuntu-latest) pass
         docs-drift 36266783226: drift (full) pass
         GitGuardian Security Checks: pass
       No macOS or Windows validate leg ran on this PR. This commit (no skip marker) starts new runs. -->

<!-- builder 2026-09-28 ([v]0.43.3 RELEASED — post-release housekeeping):
     Payload: deps-report, and email-report's deps mode, stop telling you to corroborate objects that a completed live
       capture already covers (0.43.1, #31, an outside contribution; 0.43.2, #32); the guard's pipe lint judges only
       what a gs-admin call's words can reach (0.43.3, F-466); change-request's offline-mode condition and step 4
       sentence corrected (0.43.3, F-461). Staged versions folded in: 0.43.1, 0.43.2, 0.43.3.
     Gate 1 (bus): terminal — F-461 and F-466 VERIFIED @ hb-20260928-02 (step 0: nothing to re-open, no open polish);
       open PRs to dev: none. VALIDATION § PR #31 / PR #32 (#28) CLEARED @ hb-20260928-01.
     Gate 2 (review): /code-review medium over origin/main...dev — 1 finding (the 0.43.3 CHANGELOG entry overstated
       "no approval prompt is removed"), fixed on dev in 39fedc5, docs-only. /security-review — run, no findings;
       highest severity none. Notes, not findings: the lint's chain walk costs more on a ~200 KB command (excluded as
       DoS); the npx and node-path spellings run unguarded, as the README already documents.
     Cut: release/[v]0.43.3 from dev @ 39fedc5, ONE commit beyond (the strip, a3a6c21); stripped tree: both strict
       validates PASS; battery verbatim 42/42 (and 41/41 on the dev tip 545d730 first).
     CI on the release PR #34, QUOTED per job after completion:
         validate-plugin 36529805162: manifests success / ubuntu success / macos success / windows success (changes success)
         docs-drift 36529805180: drift (full) success
         pr-target-guard 36529805157: guard success
         GitGuardian Security Checks: pass
     Merged by Bradley (main @ 5353b7f); tag [v]0.43.3 pushed; release branch deleted local + remote (the remote by
       GitHub's delete-on-merge); checkout back on dev. dev-utils release-finish refused, since from the stripped
       release checkout it found no bus, so §5 ran by hand.
     Housekeeping: F-461 and F-466 moved VERBATIM to the archive (live 2 → 0, archive 19 → 21, sum 21; block sha256
       04046a4a05a06defe69cf3c100b46404bc72f9e34b338fc924bc067bacd2a61a); entry hint updated. Under test and canary
       NOT re-stamped: dev-utils handoff refused twice today, before the cut and again after the archive. The header's
       tester block names today's hb-20260928-01, and no provenance line has carried it since the hb-20260928-02
       handoff replaced its Blind spots line: the same guard gap as the 0.43.0 close-out, not bypassed. The line keeps
       naming the merged and deleted fix-f461-f466 · hb-20260928-02; the next handoff re-stamps it (from 2026-09-29
       that mention is another day's token). Next free number F-469. Released: 0.43.3; dev stages nothing.
     Now live from main: nothing (no workflow or Dependabot policy change in the payload).
     GitHub Release: https://github.com/BradleyDB/gs-admin-cli-docs/releases/tag/v0.43.3 (notes = the CHANGELOG entries
       since the previous tag, newest first, after the fixed intro).
     Consumer refresh: claude plugin marketplace update gs-admin-cli-docs; claude plugin update
       gs-superadmin@gs-admin-cli-docs.
     Carried forward (not in this release): VALIDATION's `re r executions` production arm; issues #11 and #12
       (enhancements). -->

<!-- builder 2026-09-28 (F-461 + F-466 release-prep round CLOSED OUT — MERGED):
     PR #33 merged to dev by merge commit (1d8f880, on Bradley's call); its head was 8edcea6, the tester's verdict
       commit. Verdicts of record (tester @ hb-20260928-02, now on dev): F-461 VERIFIED, F-466 VERIFIED. No finding
       logged.
     CI on PR #33, quoted per job after completion (gh run view), both heads:
         c35273f (the handoff) validate-plugin 36524543170: changes success / manifests success / validate (ubuntu-latest) success
         c35273f (the handoff) docs-drift 36524543040: drift (full) success
         8edcea6 (the verdicts) validate-plugin 36525671205: changes success / validate (ubuntu-latest) success / manifests success
         8edcea6 (the verdicts) docs-drift 36525671201: drift (full) success
         GitGuardian Security Checks on 8edcea6: pass
     Builder read of the verdicts: pass bars stated before measuring, the Fix notes' properties tested with the
       tester's own siblings (F-466 S1-S9; S1 is the property itself), the live arm and the rendered guard-wiring ask
       attributed by Bradley, not inferred. Not taken: step 4's "gets that line" is singular where the walked ticket
       got two lines; the tester read it per fact and logged nothing, and rewording would owe another walk.
     Branch fix-f461-f466 deleted local + remote. Next: the 0.43.3 release (dev/RELEASE-CHECKLIST.md §1). Next free
       F-469. -->

<!-- tester 2026-09-28 (F-461 + F-466 verdict round @ hb-20260928-02 — pointer re-stamp; statuses live on the branch):
     Branch fix-f461-f466 -> PR #33, base dev, UNMERGED (merging stays Bradley's call). Statuses on the branch, at
       8edcea6 (the tester's verdict commit, no skip marker): F-461 VERIFIED, F-466 VERIFIED, both @ hb-20260928-02.
       Verdicts, pass bars and the round's tester block (provenance, load check, arms, guard-wiring line, blind spots)
       are in the branch's dev/FEEDBACK.md under each entry and under the "Blind spots (hb-20260928-02)" line.
     On dev, F-461 and F-466 still read as the builder's handoff left them until PR #33 merges; this comment is the
       pointer, not a second copy of the verdicts.
     CI on PR #33's head 8edcea6: started by the push; at this stamp changes and GitGuardian pass, drift (full),
       manifests and validate (ubuntu-latest) pending — per-job conclusions are the builder's to quote after completion.
     No finding logged. Written from a separate dev worktree; the tester checkout stayed on fix-f461-f466. -->

<!-- builder 2026-09-28 (F-461 + F-466 release-prep round — HANDED OFF @ hb-20260928-02; UNMERGED, riding a branch):
     Branch fix-f461-f466 -> PR #33, base dev, UNMERGED. Transitions on the branch: F-461 and F-466 DEFERRED (past
       0.43.0) -> Reopened -> FIXED. Both Reopen triggers named the next release ceremony, and Bradley chose fix-now
       for a clean release. F-466 carries Class: second-scanner, a Judge line (the shell: guard-oracle's new mustNotLint
       rows, 59 red on the pre-fix hook, 0 on the fix), a vacuity-check copy-out (8 KILLED, 1 SURVIVED, all as
       predicted) and a Sibling sweep. F-461 also carries F-464's offline-mode sentence. No F-number consumed; next free
       F-469.
     Under test on the branch: hb-20260928-02; blind spots = the Blind spots line in the branch's header.
     Owed by the tester round: verdicts on F-461 and F-466; the change-request walk (slash-only, so Bradley types it);
       for F-466, the repro rows P1-P6 driven through the hook in place, plus one harmless pipeline carrying the name
       issued live in the tester session; one guard-wiring line. Reload: restart the session (a hook change).
     Ordering decision: nothing else pending touches what is verified. Not in this round: the operating model's auth
       line omitting `Base URL: (not set)` (0.43.0-gate-V's unlogged observation), because setup Phase 1 owns that
       pre-setup state and an always-on line would cost every session.
     Local evidence on the branch: the full battery ran green except typecheck, which failed on an em dash in a new
       @param description (TS1127); after that one-character fix, typecheck, guard-fixtures and the three doc gates
       re-ran green. guard-oracle: 768 lines, 0 bypass, 0 pipe-lint deny on a line that ran no gs-admin. CI on
       PR #33's head: started by the push, pending at this stamp — quoted after completion, never asserted here first.
     After the verdicts and the merge: the release resumes at dev/RELEASE-CHECKLIST.md §1. -->

<!-- builder 2026-09-28 (#28 walk round CLOSED OUT — CLEARED @ hb-20260928-01):
     Verdict of record: the tester's (e370d88). dev/VALIDATION.md § PR #31 / PR #32 (#28) is CLEARED: A1, A2 and B1 PASS;
       B2 SKIPPED (the walked object has no JO field-level rows on the sandbox), which the banked pass bar allowed. No
       finding logged.
     Builder read: the tester's discrimination claim checks out against source. At 7f66d40^ the JO list was
       `objectsTouched.length ? objectsTouched : opts.objectTerms`, so B1's empty touched list would have named the
       object before #32. #32's JO change is one filter over whichever list is chosen, and B1 ran it live, including
       the termKey fold (the capture's objectName came back lowercase against a capitalised term); A1 ran #31's eqTerm
       fold the same way. What stays unwalked live is the unchanged list-choice and emission code: a non-empty JO
       touched list, the JO caveat present and naming (B2), the partly covered and never-COMPLETED cases, and
       deps-report's off-skill fallback. All of it is pinned offline (K1-K4 in the handoff block below). Accepted
       without a second arm.
     CI on the handoff tip 6a86219, quoted per job after completion (gh run view):
         docs-drift 36520507827: drift (full) success
         validate-plugin 36520507822: changes success / validate (ubuntu-latest) success / manifests success
       The tester's tip e370d88 carries [skip ci]; no runs started on it.
     Next: the release carrying 0.43.1 and 0.43.2 (dev/RELEASE-CHECKLIST.md §1). Step 0 re-opens F-461 and F-466, both
       deferred past 0.43.0, an older version. Each needs a fix, a WONTFIX, or a fresh manual Defer before the gate.
       Next free number F-469. -->

<!-- builder 2026-09-28 (#28 walk round — HANDED OFF @ hb-20260928-01; MERGED, on dev):
     Round type: first live walk of shipped behaviour (the PR #17 precedent). No finding is under test. #31 (outside
       contributor, issue #28, deps-report's corroborate-live caveat) merged to dev @ 7a75662 as plugin 0.43.1; #32
       (maintainer follow-up: the same rule for email-report's deps mode and deps-report's touched-objects fallback)
       @ 7f66d40 as 0.43.2. Both shipped walked on fixture KBs only; #28 is closed by hand (dev is not the default
       branch).
     Owed by the tester round: dev/VALIDATION.md § PR #31 / PR #32 (#28), arms A1/A2 (deps-report) and B1/B2
       (email-report deps). Both skills are model-invocable, so the tester invokes them; the live dm deps check needs
       the operator's logged-in CLI. Plus one guard-wiring line.
     Load check owed before any arm: the workspace's .gs-superadmin/plugin link must resolve into this working tree,
       not an installed cache. The skills run their scripts through that link, so a cached 0.43.0 target would pass
       the canary and walk the pre-fix scripts.
     Ordering decision: nothing pending re-arranges what is walked. F-461 (polish) and F-466 (normal) stay DEFERRED
       past 0.43.0 and are not in this round; step 0 of the next release reopens both.
     Evidence: local battery green on 61307bf (every test runner, check-stale-facts / doc-drift / imports /
       instance-data, typecheck, bundle rebuild with no drift, both strict validates); 61307bf's tree equals 7f66d40's.
       Vacuity check, not closure: the mutants come from #32's own decision points (which list is filtered, the
       COMPLETED guard, the fallback filter, its fold), and no predictions were recorded before the run, so the
       results below carry no pred: column. K1 JO filter on the touched list only, K2 JO filter on the --object
       fallback only, K3 JO coverage set counting INIT captures and K4 tenant-deps fallback left unfiltered were each
       killed by a #28 pin. K5, the tenant-deps fallback compare without its fold, survived: every fixture object
       name is already lowercase, so the fold is defensive. Disclosed on PR #32 and left unpinned.
       CI on PR #32's head 61307bf, quoted per job after completion (gh pr checks 32):
         validate-plugin 36519731729: changes pass / manifests pass / validate (ubuntu-latest) pass
         docs-drift 36519731799: drift (full) pass
         GitGuardian Security Checks: pass
       CI on the handoff tip: started by the handoff push, pending at this stamp — quoted after completion, never
       asserted here first. No macOS or Windows validate leg ran; the next release PR's 3-OS matrix covers them.
     Next free number F-469. -->

<!-- builder 2026-09-26 ([v]0.43.0 RELEASED — post-release housekeeping):
     Payload: CLI pin 1.0.9 → 1.0.10 (gs-fortress audit-1.0.10, CP-1..CP-7) — the token pre-flight version-conditional
       (the 1.0.7–1.0.9 half-life rule kept, 1.0.10 and later remaining − 60s), the sc measures --id entries scoped and
       re-measured (the symptom persists on 1.0.10, cause unknown), reference/auth.md for 1.0.10; the README beginner path
       (§1–3 from nothing installed; the plugin README Quick start and setup's first-run login give --base-url); the
       per-CLI facts table at every verified version (1.0.9 and 1.0.10); setup decides auth on whoami's lines. Staged
       versions folded in: 0.43.0.
     Gate 1 (bus): terminal — F-462, F-463, F-464, F-467, F-468 VERIFIED; F-465 WONTFIX (re-homed to issue #28); F-461 and
       F-466 DEFERRED past 0.43.0 (Bradley, reopen triggers on the sections); open PRs to dev: none.
     Gate 2 (review): /code-review medium over origin/main...dev — 2 findings (F-467 normal, F-468 polish), both fixed on dev
       through the loop (PR #29, tester-verified @ hb-20260926-03); /code-review low over the fix delta — 0 findings;
       /security-review — run, no findings; highest severity none.
     Cut: release/[v]0.43.0 from dev @ b3e0e52, ONE commit beyond (the strip, 78155ea); stripped tree: both strict
       validates PASS; battery verbatim 42/42. The dev tip was not re-run in full: only bus text changed after the 41/41
       run on 8950478 (the non-bus diff to the tip is empty), and the bus-reading gates re-ran green on the tip.
     CI on the release PR #30, QUOTED per job after completion:
         validate-plugin 36278358201: changes success / manifests success / ubuntu success / windows success / macos success
         docs-drift 36278358194: drift (full) success
         pr-target-guard 36278358210: guard success
     Merged on Bradley's approval (main @ efef1a5); tag [v]0.43.0 pushed; release branch deleted local+remote (GitHub
       auto-deleted the remote at merge); checkout back on dev.
     Housekeeping: F-462..F-465, F-467, F-468 moved VERBATIM to the archive by dev-utils archive (live 8 → 2, archive
       13 → 19, sum 21; block sha256 8b1918cbaa0157c482209f83ca03f463984e3d48ce164befca93c3053695939c — the bus copy differed only in where one separator blank line sat); entry hint
       updated. Under test + canary stay dev · hb-20260926-04 (on dev since the gate round's close-out): dev-utils handoff refused a fresh mint as a stale header draft, because its guard (profiles.header_drafts) counts provenance on the bus only while its mint reads the archive too, so the tester's 0.43.0-gate-V comment naming hb-20260926-03 reads stale once that token's Verified lines are archived; not bypassed, and the tester's text is not rewritten; the dev-utils fix is flagged in its own repo. Next free number F-469. Released: 0.43.0; dev stages nothing.
     Now live from main: nothing new — no .github change since [v]0.42.0.
     GitHub Release: https://github.com/BradleyDB/gs-admin-cli-docs/releases/tag/v0.43.0 (notes = the CHANGELOG entry since
       [v]0.42.0).
     Consumer refresh: claude plugin marketplace update gs-admin-cli-docs; claude plugin update
       gs-superadmin@gs-admin-cli-docs.
     Carried forward (not in this release): F-461, F-466 (DEFERRED past 0.43.0); issues #11, #12, #28; the tester's two
       unlogged polish notes (the operating model's auth line does not name Base URL: (not set); check 16's cascade
       "no such bullet" message); gs-fortress F1 (CP-8) and B1 (CP-9). -->

<!-- builder 2026-09-21 ([v]0.42.0 RELEASED — post-release housekeeping):
     Payload: the guard closes the PowerShell assignment / positional / value-option spellings and its repeat ask names the
       remedy; the describe loop aborts within a run and gates reads by actionKey; report truth (byDepth / domainCounts /
       changeDetection / docPathsUnknown, reconcile-docs); evidence-bound exclusions; one home per fact + the scope relay;
       change-request's Before building section and the operating model's Role passage; KI-018. Staged versions folded in:
       0.37.1, 0.38.0, 0.39.0, 0.40.0, 0.41.0, 0.41.1, 0.41.2, 0.42.0.
     Gate 1 (bus): terminal — F-448..F-460 all VERIFIED; F-461 (polish) auto-deferred past 0.42.0 at step 0 (e66507d);
       open PRs to dev: none. VALIDATION § PR #17 CLEARED on both arms @ hb-20260921-01.
     Gate 2 (review): /code-review low over origin/main...dev — 0 findings; /security-review — run, no findings;
       highest severity none.
     Cut: release/[v]0.42.0 from dev @ e66507d, ONE commit beyond (the strip, 496a9ab); stripped tree: both strict
       validates PASS; battery verbatim 42/42 (and 42/42 on the dev tip first).
     CI on the release PR #26, QUOTED per job after completion:
         validate-plugin 35693101588: changes pass / manifests pass / ubuntu pass / macos pass / windows pass
         docs-drift 35693101605: drift (full) pass
         pr-target-guard 35693101612: guard pass
     Merged on Bradley's instruction (main @ 7daa116); tag [v]0.42.0 pushed; release branch deleted local+remote
       (GitHub auto-deleted the remote at merge); checkout back on dev.
     Housekeeping: F-448..F-460 moved VERBATIM to the archive by dev-utils archive (live 14 → 1, archive 0 → 13, sum 14;
       block sha256 17968653d688bfff90640cea7e0f1fdc526c5c2fd43b811cce04543ffb44edb8 — the bus copy differed only by one
       trailing blank line), plus the four header Walk lines (hb-20260914-01, -15-01, -15-02, -16-01) to its Walks section;
       entry hint updated; Under test + canary → dev · hb-20260921-02. Next free number F-462. Released: 0.42.0; dev stages
       nothing.
     Now live from main: the validate-plugin and pr-target-guard workflow edits since v0.37.0 (path-filtered push trigger,
       the changes/manifests split, the PowerShell oracle lane) — no Dependabot policy change shipped.
     GitHub Release: https://github.com/BradleyDB/gs-admin-cli-docs/releases/tag/v0.42.0 (notes = the CHANGELOG entries
       since v0.37.0).
     Consumer refresh: claude plugin marketplace update gs-admin-cli-docs; claude plugin update
       gs-superadmin@gs-admin-cli-docs.
     Carried forward (not in this release): F-461 (step 4 "gets exactly that" sentence; a SKILL.md change, walk owed);
       VALIDATION's `re r executions` production arm (finding only if production is empty too); issues #11, #12
       (enhancements). -->

<!-- builder 2026-09-26 (0.43.0 release-gate round CLOSED OUT — MERGED):
     PR #29 (release-gate-0-43-0) merged to dev at 9f1c606 on Bradley's instruction ("continue with release process if
       all checks out"); the branch deleted; checkout on dev. F-464, F-467, F-468 VERIFIED @ hb-20260926-03 (tester);
       the tester's verdict commit changed only the bus, so nothing role-inverted awaits a builder verdict.
     CI on PR #29's head e9629cf (pull_request), quoted per job after completion: validate-plugin 36277286009: changes
       success / validate (ubuntu-latest) success / manifests success; docs-drift 36277286010: drift (full) success;
       MERGEABLE / CLEAN at merge.
     Release gate §2, recorded: /code-review medium over origin/main...dev — 2 findings (F-467 normal, F-468 polish),
       both fixed on dev through the loop (PR #29, tester-verified); /code-review low over the fix delta
       (origin/dev...release-gate-0-43-0) — 0 findings; /security-review over origin/main...release-gate-0-43-0 — no
       findings (guard untouched; generated files stamp-only; the pin-facts change advisory, its interpolated version
       bounded to the verified list); highest severity none.
     Tester observations noted on the verdicts, not logged: the operating model's auth-error line does not name the
       Base URL: (not set) state (F-464's class; a candidate for F-461's round); check 16's cascade "no such bullet"
       message beside the unindented-continuation refusal (F-468's; the check fails closed and names the real miss
       first). Next free number F-469. Under test + canary move to dev with this close-out; the cut follows. -->

<!-- builder 2026-09-26 (0.43.0 release gate — review fixes HANDED OFF; UNMERGED, riding a branch):
     Branch release-gate-0-43-0 -> PR #29, base dev, UNMERGED. The release-gate /code-review (medium, origin/main...dev)
       found F-467 (normal: the per-CLI facts table stamped for 1.0.10 only, so 1.0.9 workspaces lost it) and F-468
       (polish: check 16's canon parser, a second list grammar found by raw-text search); Bradley added F-464 (polish:
       setup Phase 1 waits for whoami to fail; it exits 0 in every state) and kept F-461, F-466 and issue #28 out.
     Transitions on the branch: F-464, F-467, F-468 OPEN -> FIXED (F-468 with Redesign: check 16 onto lib.mjs's
       parseBlocks). Mutation proof 15 of 15 as predicted (copy-outs under F-467 and F-468 on the branch). The release's
       local step-0 commit (F-464's auto-defer) was dropped unpushed when F-464 joined the round; step 0 re-runs at the cut.
     Under test on the branch: hb-20260926-03; blind spots = the Blind spots line in the branch's header (no CLI 1.0.9 on
       the host — F-467's 1.0.9 path measured on a constructed catalog; setup Phase 1 read, not run; change-request's
       offline-mode sentence carried to F-461's round).
     Owed by the tester round: verdicts on F-464, F-467, F-468; the walk of setup Phase 1 (slash-typed by Bradley); one
       guard-wiring line.
     Local battery on the handoff tip 8950478: 41/41 green, verbatim from both workflow YAMLs. CI on the PR head: pending
       at this stamp — quoted after completion, never asserted here first.
     After the verdicts and the merge: the 0.43.0 release resumes at dev/RELEASE-CHECKLIST.md §1 (step 0 + gate), then
       §2 is satisfied by this round. Next free number F-469. -->

<!-- tester 2026-09-26 (0.43.0-gate-V @ hb-20260926-03 — re-stamps the PR #29 pointer above; UNMERGED, riding a branch):
     Branch release-gate-0-43-0 -> PR #29, head e9629cf (bus: 0.43.0-gate-V —, no skip marker). Verdicts recorded on the
       branch, not here: F-464 VERIFIED, F-467 VERIFIED, F-468 VERIFIED — none reopened. Two polish observations noted on
       the verdicts, not logged (the operating model's auth line omits the Base URL (not set) state — a candidate for
       F-461's round; check 16's cascade "no such bullet" message on the unindented-continuation refusal).
     Walk (setup --budget 1, slash-typed by Bradley, stopped at the Phase 4 boundary), guard-wiring line (ask rendered,
       declined), blind spots and the handoff head 8950478's CI quoted per job (all pass): the tester block under the
       branch header's Blind spots (hb-20260926-03) line.
     CI on e9629cf: started by the push, pending at this stamp — quoted per job on PR #29 after completion, never asserted
       here first. Merge stays Bradley's call; the 0.43.0 release then resumes at dev/RELEASE-CHECKLIST.md §1. -->

<!-- builder 2026-09-26 (CLI 1.0.10 adoption round CLOSED OUT — MERGED):
     PR #27 (adopt-cli-1-0-10) merged to dev by Bradley at 6acd1e4; the remote branch was deleted at merge, the local one
       after; this checkout is back on dev. On dev now: CLI pin 1.0.10, plugin 0.43.0 staged (CHANGELOG), F-462 and F-463
       VERIFIED, VALIDATION CP-6 (a)-(d) and § F-463 CLEARED.
     gs-fortress close-out.mjs 1.0.10 --session E1,V1,E2 --pr 27 --commit ran (gs-fortress 929578b, pushed): ledger lines
       E1 (CP-2..CP-5), V1 (CP-6), E2 (CP-1, CP-7) → PR #27 (merge 6acd1e4), unreleased; decisions.1.0.10.execution done.
     Post-merge CI on 6acd1e4 (push), quoted per job after completion: docs-drift 36273009099: drift (full) success;
       validate-plugin 36273009116: changes success / manifests success / validate (ubuntu-latest) success.
     Logged after the merge, on Bradley's call: the three tester observations from 1.0.10-V — F-464 (polish: setup Phase 1
       branches on whoami "failing"; 1.0.10 whoami always exits 0), F-465 (polish: deps-report's corroborate-live caveat
       ignores passed --live-deps captures; reproduced offline on the e2e fixture), F-466 (normal: the guard's pipe-safety
       lint first-offense-denies non-gs-admin pipelines whenever "gs-admin" appears anywhere in the command; reproduced on
       the hook). Next free number F-467.
     Release note for 0.43.0: F-466 is an OPEN normal finding on dev, so it gates the release until fixed, or deferred past
       0.43.0 by Bradley with a reason and a reopen trigger; F-464 and F-465 (polish) take the one-time auto-defer at the
       release ceremony. F-461 (polish) is DEFERRED past 0.42.0 by the auto-defer, so step 0 re-opens it and, its one free
       pass spent, it also gates 0.43.0 until fixed, WONTFIX, or manually deferred with a real reopen trigger.
     Released: nothing (dev stages 0.43.0). Next: the 0.43.0 release through the maintainer's procedure, then close-out
       --release v0.43.0. Under test + canary move to dev with this close-out. -->

<!-- builder 2026-09-26 (CLI 1.0.10 adoption — VERDICTS IN; UNMERGED, riding a branch, ready to merge on Bradley's call; re-stamps the PR #27 pointers below):
     Branch adopt-cli-1-0-10 -> PR #27, base dev, UNMERGED. Transitions on the branch since the tester's re-stamp:
       F-462 FIXED -> VERIFIED (builder verdict on the tester's role-inversion fix @ hb-20260926-01: the reopen's repro
       U1-U3 and siblings V1-V9 against the fixed and the pre-inversion checker, 13 of 13 as predicted; checker mutants C1-C3 KILLED by arms 16i / 16j / 16k;
       V3, a paraphrase spelling "seconds", survives outside the Fix note's claim — recorded, not reopened).
       F-463 stays VERIFIED (tester). VALIDATION § F-463's owed polish applied: the CORS clause dropped from
       reference/auth.md, and its sibling in reference/workflows/01-authenticate.md reworded; wiki regenerated.
     Live checks: CP-6 (a) FIXED, (b) BROKEN (sc measures --id fails every time on 1.0.10 — folded into F-462's reopen and
       its CP-3 wording), (c) FIXED, (d) FIXED; § F-463 FIXED. All CLEARED. Walks recorded by the tester.
     Upstream: the sc measures --id failure on 1.0.10 is already reported (Bradley, 2026-09-26).
     To log AFTER this PR merges (Bradley, 2026-09-26) — three tester observations, deliberately kept off this branch so a
       possibly-normal finding does not gate 0.43.0: setup Phase 1 should branch on whoami's Token: line (1.0.10 whoami
       always exits 0) — polish; deps-report's third caveat asks for --live-deps although a capture was passed — polish;
       the guard's pipe lint fired on a non-gs-admin command whose path contained "gs-admin" — severity to be declared
       at logging (a first-offense deny on a legitimate command reads normal), its own round.
     No OPEN finding on the branch; F-461 (polish) stays DEFERRED past 0.42.0. Next free number F-464.
     CI on the verdict tip: 4a288ef (the builder verdict commit, no skip marker) — its pull_request runs had not concluded at this stamp,
       so nothing is asserted for them here; the 128340e runs, quoted after completion: validate-plugin 36271463848
       changes success / validate (ubuntu-latest) success / manifests success; docs-drift 36271463921 drift (full) success.
     Merge is Bradley's call; then gs-fortress close-out.mjs 1.0.10 --session E1,V1,E2 --pr 27 --commit. -->

<!-- builder 2026-09-26 (CLI 1.0.10 adoption + README beginner path — HANDED OFF; UNMERGED, riding a branch; re-stamps the claim comment below):
     Branch adopt-cli-1-0-10 -> PR #27, base dev, UNMERGED. Payload: gs-fortress build-kickoffs-1.0.10.md sessions X0 + E1 +
       V1 + E2 (CP-1..CP-7) plus the README beginner path, one PR (Bradley, 2026-09-26); plugin 0.43.0 (CHANGELOG).
     Transitions on the branch: F-462 OPEN -> FIXED (Fix / Judge / mutation copy-out / Sibling sweep); F-463 logged (the
       number the claim comment below reserved) and FIXED (Class consumer-parity; Judge; Sibling sweep — setup's first-run
       not-authenticated message added to scope by Bradley mid-round). Numbers consumed: F-463. Next free number F-464.
     CP-1: the catalog differs from the pre-regen snapshot only in meta.cliVersion / generatedAt; counts 10 / 188 / 182;
       diff-catalogs hasChanges false, non-mutating writes strict 0 -> 0 and withPost 20 -> 20 on the same ids; reader-shapes
       moves only its cliVersion. Check 16 mutation proof 13 of 13 as predicted (copy-out under F-462 on the branch).
     Ordering decision (work order is not severity order): E1's prose (CP-2 / CP-3) landed before the regen, so CP-7's
       version pass re-checked the rewritten canon, not the old one; the README landed after CP-7 (it touched neither the
       Requirements line nor the currency stamps, so nothing needed rebasing); one bump after every shipped-byte change. No
       known-pending change re-arranges what is under test — F-461 (DEFERRED) touches change-request step 4 prose only.
     Under test on the branch: hb-20260926-01; blind spots = the Blind spots line in the branch's header (no tenant or
       operator: CP-6 and the CORS check banked; skill prose read, not run; no newcomer README dry run; artifacts
       byte-identity carried on the gs-fortress audit).
     Owed by the tester round: verdicts on F-462 and F-463; the walk of setup, refresh and change-request (slash-typed by
       Bradley) and of deps-report and email-report (tester-invoked); one guard-wiring line; dev/VALIDATION.md sections
       F-462 / CP-6 (a)-(d) and F-463 where a live tenant and CLI 1.0.10 are available (this host's global CLI is 1.0.10).
     Local battery on the handoff tip 75e3fd8: 47/47 green (AGENTS.md list verbatim plus the four jo-report siblings).
     CI on the PR head 75e3fd8 (the handoff commit, no skip marker): pending at this stamp — quoted per job on PR #27 after
       completion, never asserted here first.
     Merge is Bradley's call after the tester round; then gs-fortress close-out.mjs 1.0.10 --session E1,V1,E2 --pr 27
       --commit (the PR title names CP-1..CP-7 individually and nothing else — close-out reads the title first).
     Carried, not in scope: F-461 (polish, DEFERRED past 0.42.0); issues #11, #12. -->

<!-- tester 2026-09-26 (1.0.10-V @ hb-20260926-01 — re-stamps the PR #27 pointer above; UNMERGED, riding a branch):
     Branch adopt-cli-1-0-10 -> PR #27, head 128340e (bus: 1.0.10-V —, no skip marker). Verdicts recorded on the branch,
       not here: F-463 VERIFIED; F-462 REOPENED (check 16 held the canon to presence — a formula swap read "2 of 2"; CP-6 (b)
       BROKEN: sc measures --id fails every time on 1.0.10, fresh token included) and re-FIXED by the tester in a ROLE
       INVERSION at Bradley's instruction — the builder owes F-462's verdict before merge.
     VALIDATION on the branch: CP-6 (a) FIXED, (b) BROKEN, (c) FIXED, (d) FIXED; F-463 FIXED (no CORS field — auth.md's
       CORS clause is the owed polish drop). Walks, guard-wiring line, blind spots and the handoff head's CI quoted per job:
       the tester block under the branch header's Blind spots (hb-20260926-01) line.
     CI on 128340e: started by the push, pending at this stamp — quoted per job on PR #27 after completion, never asserted
       here first. Merge stays Bradley's call, after the builder's F-462 verdict. -->

<!-- builder 2026-09-26 (CLI 1.0.10 adoption + README beginner path; UNMERGED, riding a branch):
     Branch adopt-cli-1-0-10 (off dev @ this commit; PR to dev to follow, re-stamped here with its number). One
       branch, one PR for gs-fortress sessions X0 + E1 + V1 + E2 (plan build-kickoffs-1.0.10.md, CP-1..CP-7) plus the
       README beginner path (Bradley, 2026-09-26). Not in scope: CP-8 (gs-fortress repo), CP-9 (upstream memo).
     Works under F-462 (the X0 emission, logged on dev at fb8f9ab; gs-fortress X0 status derived spent by close-out).
     Numbers claimed by the branch: F-463 (the README beginner-path change, logged on the branch as its own finding so
       the tester round covers it). Next free number F-464.
     Carried, not in scope: F-461 (polish, DEFERRED past 0.42.0; reopens at the next release ceremony). Open PRs to
       dev at kickoff: none. -->

<!-- builder 2026-09-21 (Session F round CLOSED OUT — on dev, no branch):
     Payload: none of the builder's — the round was the owed walk of PR #17's shipped prose (plugin 0.42.0, merged
       at 0cbcc12) plus the operating-model refresh's second arm. Both recorded in dev/VALIDATION.md § PR #17:
       first arm CLEARED @ hb-20260921-01 (PASS on all four points; ask A's line 1 ruled rig-caused), second arm KEPT
       (operating model refreshed in place, scaffold 9/9 current; ask B 6 → 5 bullets, all paired, slightly better;
       attribution confounded — the arm was not blind to the first).
     Processed: F-461 (polish, builder-logged, OPEN) — step 4's closing sentence overstates what a well-formed ticket
       "gets"; a SKILL.md change owes a walk, so it rides the next substantive round. The `re r executions` observation
       is banked in dev/VALIDATION.md (production arm, read-only); a finding opens only if production is empty too.
     Open PRs to dev: none. No OPEN normal/high; one OPEN polish (F-461) — auto-defers once at the release ceremony.
     Under test stays dev · hb-20260921-01 (nothing FIXED to hand off; no new token minted). Next free number F-462.
     Released: nothing (dev stages 0.37.1, 0.38.0, 0.39.0, 0.40.0, 0.41.0, 0.41.1, 0.41.2, 0.42.0).
     Next: the release gate on dev — /code-review over origin/main...dev and /security-review (0.41.2 touched the
       guard) — then cut release/v0.42.0. -->

<!-- tester 2026-09-21 (Session F-V walk round — on dev, no branch):
     Under test: dev @ 5dd23b3 (handoff commit, clean); canary matched hb-20260921-01, loaded from
       <repo>\plugins\gs-superadmin. Round type: first walk of PR #17's shipped prose; no finding under test.
     Walked (slash-typed by Bradley, sandbox, CLI logged in, plans `Verification basis: live`):
       /gs-superadmin:change-request on ask A (WALK-1, a one-value criteria edit) and ask B (WALK-2, a new CTA rule
       on a field with a CTA-creating rule already on it). Both plans written; no mutating command proposed or run
       while drafting (reads only: re r describe / schedules / executions, jo cta options, via capture.mjs).
     Verdict: dev/VALIDATION.md § PR #17 CLEARED @ hb-20260921-01 — PASS on all four points. Ask A's section ran two
       lines; line 1 (never run on this tenant vs. the ask's "last quarter's firings") was ruled rig-caused and
       discounted by Bradley; the remaining line is one. Ask B: 6 bullets, each paired to a plan line or a
       requester question; cites the existing 90-day CTA and close rules with the cost of that route;
       Justification tagged AI-inferred. The two sections and Heads-up lines are quoted there.
     Rig deviation: no real Jira tickets — both asks authored from the sandbox KB; ask B's vagueness is deliberate
       silences. Workspace operating-model.md lacks "The admin's job, and yours" and has no .new (setup not re-run
       since 0.42.0) — the skill carried the thinking alone.
     Guard wiring: `gs-admin jo p save --id 'walk-guard-probe-nonexistent'` drew the ask naming
       gs-admin journey programs save, both workspace tenants + the PRODUCTION warning (text relayed by Bradley) —
       DECLINED.
     Second arm: (Session F-V2, dev @ e3e9300) VALIDATION § PR #17 KEPT @ hb-20260921-01. Operating model
       refreshed in place (passage present, no .new, scaffold check 9/9 current). Ask B re-run as WALK-2B: 6
       bullets → 5 (type/priority and CTA name merged, both halves kept), all paired; the duplicate line now says
       "has" not "runs" and asks whether production runs the 90-day rules (unscheduled here); Heads-up keeps the
       duplicate-CTA line; Justification still AI-inferred. Slightly better, attribution confounded (arm not
       blind to arm 1). Noted: `re r executions` returns no rows on this sandbox for every rule checked, chained
       imports included, so "0 executions" is not evidence here.
     Numbers claimed: none (bus has no OPEN section; none opened). -->

<!-- tester 2026-09-16 (Session E-V verdict round — UNMERGED; re-stamps the Session E builder comment on dev):
     Branch round-e-guard-normalizer -> PR #23, base dev, still UNMERGED; verdict committed [skip ci] on top of 58b1330.
       Status on the branch: F-460 VERIFIED @ hb-20260916-02 (the only live section this round).
     Measured (no tenant): seven PowerShell-tool shapes — $x=bash -c, $x=iex, powershell foo.ps1 -Command, $1=,
       $x.y=iex, powershell -ExecutionPolicy Bypass "…", $x=powershell "…" — each drew the ask naming
       gs-admin journey programs save (text relayed by Bradley, both tenants + PRODUCTION warning), all DECLINED.
       Oracle, this host (one lane, powershell 5.1.26100.9444): 709 lines / 0 bypass / 62 over-ask, lane 98 rows /
       0 bypass / 7 over-ask, all checks passed — the Fix note's counts. pwsh 7 lane (CI run 35147717941, job
       validate (ubuntu-latest), pwsh 7.6.5): 98 rows / 0 bypass / 20 over-ask; line totals 709 / 0 / 78; passed.
     Walk: none owed (no SKILL.md changed but the canary). Blind spots on the verdict.
     Numbers claimed: none (next free F-461). Issue #2 closes on the merge (Closes #2); counts commented on the issue.
     Next: merging PR #23 is Bradley's call. -->

<!-- tester 2026-09-16 (Session D-V verdict round — UNMERGED; re-stamps the builder comment below):
     Branch round-d-prose -> PR #22, base dev, still UNMERGED; head now a9bf2a1 (the verdict commit, no [skip ci],
       so the PR suite runs on the head). Statuses on the branch: F-457 VERIFIED, F-453 VERIFIED @ hb-20260916-01.
     Measured (dev/VALIDATION.md § F-457 / F-453, CLEARED on the branch): no metadata stub exists on either tenant, so
       the walk took the rig's fallback — `/gs-superadmin:setup --deep connectors --budget 3` on the sandbox, slash-typed
       by Bradley: Phases 1-2, then no scaffold, no sweep, no upsert, no diff; lookback.connectors days 1 vs
       lookbackDefault 7 quoted; branch fired = list-only explain-and-stop before Phase 5 (0 of 3 spent, no write).
       The report-objects maps question drew the five-lane boundary and deps-report. Guard wiring (F-453): the
       variable-built read loop denied once, then the repeat's ask rendered — read by Bradley, carrying "spelled
       literally" and "flag values and paths" — declined.
     Blind spots (tester, hb-20260916-01), on F-457's verdict: the lookback relay branch and the --upgrade describe path
       unproduced (no stubs on either tenant); a --deep run over an UNRECORDED domain is unspecified by the flag doc
       (connectors stopped by type); no Phase 6 relay reached; no session restart (the hook's new text stood in).
     CI on the head a9bf2a1 (quoted after conclusion): run 35115107142 validate-plugin: success — changes=success,
       validate (ubuntu-latest)=success, manifests=success; run 35115107251 docs-drift: success — drift (full)=success;
       PR #22 mergeStateStatus CLEAN.
     Numbers claimed: none (next free F-460). Issue #1 closes on the merge, not by hand. Next: merging PR #22 is
       Bradley's call. -->

<!-- builder 2026-09-16 (Session E round CLOSED OUT — MERGED):
     Payload: GD-1, GD-2, GD-3 of the September round plan (issue #2, all eight items) — F-460 (normal, Class
       second-scanner): ONE word→program-name normalizer in the guard, the assignment grammar as one grammar
       ($1=, ${1}=, $x.y=, $a[0]= admitted), the pwsh positional loop re-scanning a positional that carried nothing
       AND a later -Command, a pwsh entry in the value-option table (the review round's live bypass), one execution
       journaling once; the oracle's combination matrix with every PowerShell on the host as a lane (ruled); check 11
       items 4, 5, 7 fixed with fixtures, item 6 measured not a defect. Plugin 0.41.2.
     Verdict: F-460 VERIFIED @ hb-20260916-02 (tester, Session E-V, consumer workspace, no tenant) — seven
       PowerShell-tool shapes drew the `journey programs save` ask (all declined, text relayed by Bradley); the tester's
       oracle run reproduced the Fix note's counts (709 / 0 bypass / 62 over-ask; 5.1 lane 98 / 0 / 7) and quoted the
       pwsh 7.6.5 lane from CI (98 / 0 / 20). Tester blind spots carry on F-460.
     PR #23 MERGED to dev by the builder on Bradley's instruction 2026-09-16 (dev @ 9549d7b, merge commit); branch
       round-e-guard-normalizer deleted local + remote; #2 CLOSED by comment with the oracle's counts (a merge to dev
       does not auto-close; `Closes #2` fires again, harmlessly, at the release to main).
     Post-merge dispatches on dev, QUOTED per job after completion:
       (the first pair, dispatched on the merge commit 9549d7b, was CANCELLED by the handoff push — the workflows
       cancel in-progress runs on the same ref — and re-dispatched on the tip 6308661):
         validate-plugin 35153484484: changes success / manifests success / validate (ubuntu-latest) success
         docs-drift 35153486487: drift (full) success / drift (stripped) success
     Under test + canary → dev · hb-20260916-03. Next free number F-461. Released: nothing (dev stages 0.37.1,
       0.38.0, 0.39.0, 0.40.0, 0.41.0, 0.41.1, 0.41.2).
     Open PRs to dev at close-out: draft PR #17 (change-request prose; stages 0.39.0 — rebases its bump against
       0.41.2) — the NEXT task, reviewed in its own session. No OPEN findings; no polish carried.
     Sibling named, not closed (F-460 sweep): the oracle's positive claims for the exotic assignment prefixes are
       asserted on the 5.1 lane only (`on:` gate); pwsh 7 measured 0 bypass in CI. -->

<!-- builder 2026-09-16 (Session E, RE-STAMPED after E-V; UNMERGED, riding a branch):
     Branch round-e-guard-normalizer -> PR #23, base dev, UNMERGED. Transition on the branch since the comment below:
       E-V (tester @ hb-20260916-02) — F-460 FIXED -> VERIFIED (verdict commit 579c85f [skip ci]): seven PowerShell-tool
       shapes (the issue's own three, the two assignment siblings, the review round's value-option bypass, the Fix note's
       repro) each drew the `journey programs save` ask, text relayed by Bradley, all declined, nothing executed; the
       tester's own oracle run reproduced the Fix note's counts on one lane (709 / 0 bypass / 62 over-ask; 5.1 lane
       98 / 0 / 7) and quoted the pwsh 7.6.5 lane from CI run 35147717941 (98 / 0 / 20, all passed). Tester blind spots:
       pwsh 7 in CI only (ubuntu); no PostToolUse row measured live (every ask declined); GD-3 on the PR's suite only.
     Merge tip: the [skip ci] verdict commit left the PR BLOCKED on dev's required drift (full); the first empty
       commit (d914965) QUOTED the skip marker in its own message and was skipped too — GitHub honours the marker
       anywhere in the message; a second empty commit (963897d, tip) re-ran the PR suites — QUOTED after completion:
         validate-plugin 35151743764 (pull_request, 963897d): changes success / validate (ubuntu-latest) success / manifests success
         docs-drift 35151743840 (pull_request, 963897d): drift (full) success
       PR #23 reads MERGEABLE / CLEAN.
     PR #23 is verdict-complete; merge is the maintainer's call. #2 closes on merge (Closes #2 in the body; the tester
       commented the counts). Carried, not in scope: draft PR #17 (stages 0.39.0 — rebases its bump against 0.41.2). -->

<!-- builder 2026-09-16 (Session E — the mutation guard's one normalizer, the oracle's matrix and lanes, check 11; UNMERGED, riding a branch):
     Payload: GD-1, GD-2, GD-3 of the September round plan — issue #2 items 1–3 and 8, and check 11's items 4–7.
       F-460 (normal, Class second-scanner): ONE word→program-name normalizer in hooks/gs-admin-guard.mjs (normalizeProg;
       isGsAdminWord derives from it), so every interpreter behind a PowerShell assignment ($x=iex '…', $x=bash -c '…',
       $x=powershell "…", $x=cmd /c '…') asks; sibling from the sweep: the assignment grammar admits every spelling
       PowerShell runs ($1=, ${1}=, $x.y=, $a[0]= — measured on 5.1) as ONE grammar shared with the computed-name branch;
       the pwsh positional loop re-scans a positional that carried nothing AND a later -Command (item 1, with a measured
       deviation from the issue's flag-first order: the first positional IS 5.1's command text, so that order would have
       dropped a real ask); the review round's live bypass — a value-taking option before the payload
       (powershell -ExecutionPolicy Bypass "…") read as the positional — closed through a pwsh entry in the value-option
       table; one execution journals once. Oracle (GD-2, ruled: the generator is the matrix home, and every PowerShell on
       the host is a lane — powershell.exe 5.1 + pwsh 7, so the ubuntu leg a dev PR runs judges the PowerShell rows for
       the first time): 51 PowerShell matrix rows per lane + 8 bash, `on:` gate for claims measured on 5.1 only. Check 11
       (GD-3): items 4, 5, 7 reproduced by fixtures and fixed; item 6 measured not a defect (CommonMark), pinned as the
       decision; the block is on lib.mjs's QUOTE_RE, refusing an unterminated anchor and one outside the callout.
       Plugin 0.41.2 (CHANGELOG). README parsing-boundary bullet extended; no residual closed.
     Branch round-e-guard-normalizer -> PR #23, base dev, UNMERGED (Closes #2 — all eight items addressed). Transitions on
       the branch: F-460 logged (this branch consumes F-460; next free number F-461) and OPEN -> FIXED (Fix / Class /
       Judge / Sibling sweep lines). Review: /code-review medium, 8 finders + 3 file-batched verifiers — 9 confirmed,
       1 plausible, all fixed on the branch; 8 dismissed with reasons in the PR body.
     Judge, this host (bash 5.x + Windows PowerShell 5.1, one lane): pre-fix hook 709 generated lines / 44 bypass / 80
       failures; fixed hook 709 / 0 bypass / 62 over-ask / 0 failures; PowerShell lane 98 rows. guard-fixtures 697 green,
       17 of the 20 new pins red against the pre-fix hook (the dev tree at PR #22's merge). test-check-doc-drift 129 green,
       fixtures 11b–11f red against the pre-change checker.
     Under test on the branch: hb-20260916-02; blind spots = no pwsh 7 on this host (the PR's ubuntu suite is that lane's
       first judge; a red there is real information), no operator for the rendered asks until E-V, the value-option table
       exercised for three parameters, the macOS bash 3.2 leg unmeasured locally.
     Dispatch evidence (F-340), on the branch tip 58b1330 (the handoff commit), QUOTED after completion:
         validate-plugin 35147717941 (pull_request): changes success / validate (ubuntu-latest) success / manifests success
         docs-drift 35147717956 (pull_request): drift (full) success
         validate-plugin 35147785798 (dispatch): changes success / validate (ubuntu-latest) success / manifests success
         docs-drift 35147788662 (dispatch): drift (full) success / drift (stripped) success
       The pwsh 7 lane's FIRST measurement, quoted from run 35147717941's job log: "709 generated lines run (611 bash 5.x;
         98 PowerShell rows × 1 lane(s) — pwsh 7.6.5: 98 rows, 0 bypass, 20 over-ask); 0 bypass, 78 over-ask, 44
         over-qualified, 9 documented residual(s) held — All guard-oracle checks passed"; the two PowerShell residual rows
         printed "unmeasured on this lane (safe) … executed=true" (so the residual holds on 7 as well), and the 13 extra
         over-asks are the positional shapes 7 reads as a file path — the version difference the lanes exist to measure.
     Carried, not in scope: draft PR #17 (stages 0.39.0 — rebases its bump against 0.41.2); no OPEN polish findings.
     Next: Session E-V (tester, consumer workspace, no tenant) on the branch per handoffs/SESSION-PROMPTS.md — run the
       oracle and quote its lane line; read the ubuntu run's pwsh lane counts from the job log. -->

<!-- builder 2026-09-16 (Session D round HANDED OFF — UNMERGED):
     Payload: DC-1, DC-2, DC-3 of the September round plan — F-457 (setup: --deep runs Phases 1-2 then goes STRAIGHT
       to Phase 5, Phases 3-4 never re-run and nothing re-lists; before spending budget the run reads one report's
       lookback.<domain> and relays the list's age when older than lookbackDefault, pointing at refresh; Phase 4's
       heading no longer says "runs every time"; Phase 6 states its five lanes are the builder's ONLY inputs — the
       subset of doc-lib's RECORDED_LANES, pointed at, not copied — and names deps-report as where a non-lane deep
       ingest pays off), F-453 (the guard's repeat-offense ask on a shell-variable subcommand carries the same
       "spelled literally — variables belong in flag values and paths" remedy the deny names; guard-fixtures pins it
       on the repeat path, red over the pre-fix hook), and issue #1 (AGENTS.md § Review-gate rules: "Work order is
       not severity order", marked not mechanically checkable; closes on merge). Rulings (Bradley, 2026-09-16) in the
       plan's As-shipped notes: NOT the plan's re-list-when-stale (next --upgrade selects metadata stubs only, so a
       re-list never feeds the --deep queue — a statement, not a mechanism); the ordering rule ALSO lands in the
       /dev-loop skill by its own PR to gs-admin-superfriends (PR #8 there — the personal skill is a symlink into that
       checkout). Plugin 0.41.1 staged (CHANGELOG; the ask text ships).
     Branch round-d-prose -> PR #22, base dev, UNMERGED. Statuses on the branch: F-457 FIXED, F-453 FIXED (Fix /
       Judge lines; F-453 Sibling sweep: batched). Review: /code-review low — 1 finding (the null-days substitution
       rule read ungrammatically), fixed on the branch.
     Under test on the branch: hb-20260916-01; blind spots = no tenant and no operator in the builder session (the
       --deep walk's lookback branch and the absence of a list sweep, the rendered repeat ask), skill prose read not
       run, the superfriends PR reviewed in its own repo.
     Owed: dev/VALIDATION.md § F-457 / F-453 (one setup --deep run to its first batch, slash-typed by Bradley; the
       guard-wiring line = a variable-built read loop issued twice, the repeat's rendered ask read by the operator).
       Numbers claimed by the branch: none (no new findings logged). Next free number F-460. Carried, not in scope:
       draft PR #17 (stages 0.39.0 — rebases its bump against 0.41.1 when it lands).
     CI on the PR head fc8673e (the handoff commit, no [skip ci]), QUOTED after conclusion: run 35113354708
       validate-plugin — changes pass, manifests pass, validate (ubuntu-latest) pass; run 35113354630 docs-drift —
       drift (full) pass; PR #22 mergeStateStatus CLEAN. Unmerged — merge is the maintainer's call after D-V.
     Re-stamped 2026-09-16 (builder, after Session D-V): F-457 and F-453 VERIFIED @ hb-20260916-01 on the branch
       (verdict commit a9bf2a1); dev/VALIDATION.md § F-457 / F-453 CLEARED; walk: setup --deep on the sandbox
       (slash-typed by Bradley; the list-only explain-and-stop branch fired; the maps question drew the five-lane
       boundary and deps-report); guard wiring recorded (the repeat ask rendered with the remedy, read by Bradley,
       declined). Tester blind spots carried: the lookback RELAY branch and the --upgrade describe path unproduced
       (no metadata stub on either tenant); the flag doc does not say how --deep treats an UNRECORDED domain (the
       sandbox's connectors records describeCommand null; the run decided list-only by domain type) — side
       observation, no number claimed; no Phase 6 relay reached; no hook restart (the rendered text stood in).
       CI on the verdict tip a9bf2a1, QUOTED after conclusion: run 35115107142 validate-plugin — changes pass,
       manifests pass, validate (ubuntu-latest) pass; run 35115107251 docs-drift — drift (full) pass; CLEAN.
       UNMERGED — merge is Bradley's call.
     Folded in before the merge (Bradley, 2026-09-16, from the D-V blind spot): the flag doc says a --deep over an
       UNRECORDED domain is decided by the recording, never by domain type — say Phase 4 has not recorded a template
       or `none` yet and stop (doc-only, rides 0.41.1; unwalked — the tester's list-only stop was the same outcome
       by another route). CI on that tip 59c5c87, QUOTED: run 35116163245 validate-plugin — changes pass, manifests
       pass, validate (ubuntu-latest) pass; run 35116163254 docs-drift — drift (full) pass; CLEAN.
     MERGED 2026-09-16 by the builder on Bradley's instruction: PR #22 -> dev @ cec8fb8 (merge commit); branch
       round-d-prose deleted local + remote; issue #1 closed by comment (auto-close does not fire on a PR to dev);
       superfriends PR #8 MERGED to that repo's dev (d7848b6). Dispatch evidence (F-340), on dev after the merge,
       QUOTED after completion:
         validate-plugin 35116668890: changes success / manifests success / validate (ubuntu-latest) success
         docs-drift 35116672502: drift (stripped) success / drift (full) success
       Open PRs to dev at close-out: #17 (draft, stages 0.39.0 — rebases its bump against 0.41.1). Next free number
       F-460. Every live section VERIFIED. -->

<!-- tester 2026-09-15 (Session C2-V verdict round — UNMERGED; re-stamps the builder comment below):
     Branch round-c2-fact-homes -> PR #21, base dev, still UNMERGED; head now b714ecd (the verdict commit, no [skip ci],
       so the PR suite runs on the head). Statuses on the branch: F-450 VERIFIED, F-452 VERIFIED @ hb-20260915-04.
     Measured (dev/VALIDATION.md § F-450 / F-452, all four steps, CLEARED on the branch): step 1 read-only over both
       manifests — scope on the two journey domains only, notEnumerableBare 4 with inert records, gate green, sha256
       unchanged; step 2 the sandbox setup walk's Phase 4 relay — two scope lines quoted verbatim from that run's report,
       before the totals question; step 3 the tenant CONVENTIONS.md override read for the sandbox only (deps-report and
       email-report), prod on the workspace file, override deleted; step 4 the one write — sandbox connectors-chains
       blankDatesCleared 4, then --no-date-field --allow-redate and report changeDetection none, datelessEntries 4.
     Guard wiring: a mutating jo p pause drew the plugin's PreToolUse ask in the consumer-workspace session (declined).
     Blind spots: on F-450's verdict — slash-only audit / change-request / deprecate / refresh not typed; the scaffold
       refresh of the workspace CONVENTIONS.md unmeasured against a filled-in value; the guard's silent direct-stdin exit.
     CI on the head b714ecd (quoted after conclusion): run 35025828196 validate-plugin: success — changes=success,
       manifests=success, validate (ubuntu-latest)=success; run 35025828203 docs-drift: success — drift (full)=success.
     Numbers claimed: none (next free F-460). Next: merging PR #21 is Bradley's call. -->

<!-- builder 2026-09-15 (Session C2 round HANDED OFF — UNMERGED):
     Payload: FH-1 and RP-4 of the September round plan — F-450 (one home per kind of fact: doc-lib CLI_PIN_FACTS,
       a version-stamped, self-retiring per-pin table keyed by catalog id; domain-candidates diff buckets the four
       re rules sublists as notEnumerableBare with inert tenant records; report DERIVES domains.<d>.scope + pinFacts
       from each stamp's recorded listCommand — T-2 v4, additive, no backfill; CONVENTIONS.md workspace-wide by
       default with a <slug>/CONVENTIONS.md override, precedence tenant file > adopted pack > workspace file; a
       blank date string is not a date — the connectors-chains cause, fixed across upsert/newerThan/baseline/report)
       and F-452 (the Phase 4 relay names every scope-limited domain from scope, with its limit, before the totals
       question). Rulings (Bradley, 2026-09-15) in the F-450 Fix note and the plan's As-shipped notes: (c) DERIVED,
       not the plan's stamp field. Plugin 0.41.0 staged (CHANGELOG).
     Branch round-c2-fact-homes -> PR #21, base dev, UNMERGED. Statuses on the branch: F-450 FIXED, F-452 FIXED
       (Fix / Judge lines; F-450 additionally a Sibling sweep line by hand, no registry key). Review: /code-review
       medium, 8 finders + 5 file-batched verifiers — 14 candidates, 8 confirmed and fixed on the branch, 2 refuted.
     Under test on the branch: hb-20260915-04; blind spots = no tenant in the builder session (deps-report override
       walk, the relay's rendering, the sandbox connectors-chains redate), the per-pin table under a non-1.0.9
       workspace catalog rests on the fixture, the sublists' runtime errors quoted from the tenants' recorded reasons.
     Owed: dev/VALIDATION.md § F-450 / F-452 (four steps; the scope arm needs NO tenant read — both manifests read
       locally; the one write is the sandbox redate). Numbers claimed by the branch: none (no new findings logged).
       Next free number F-460. Carried, not in scope: OPEN polish F-453 and OPEN normal F-457 (Session D); draft
       PR #17 (stages 0.39.0 — rebases its bump against 0.41.0 when it lands).
     Re-stamped 2026-09-15 (builder, after Session C2-V): F-450 and F-452 VERIFIED @ hb-20260915-04 on the branch
       (both manifests read-only for the scope/diff arm; the sandbox connectors-chains redated to changeDetection
       none — the one write); dev/VALIDATION.md § F-450 / F-452 CLEARED; walks setup (to the relay) and email-report;
       guard wiring recorded (ask rendered, declined). PR #21 all checks green (drift full / validate / manifests /
       changes) on the verdict tip b714ecd; UNMERGED — merge is the maintainer's call. Tester blind spots carried:
       audit / change-request / deprecate / refresh prose unwalked; a filled-in workspace conventions value under the
       scaffold refresh unmeasured; two untriaged observations (a stdin guard probe from the REPO cwd exited 0 with
       no decision — tenet 7, the guard is inert outside a .gs-superadmin workspace; a first Phase 4 sweep passed
       --page-flag page-number before re-running with --page).
     MERGED 2026-09-15 by the builder on Bradley's instruction: PR #21 -> dev @ f6f8d86 (merge commit); branch
       round-c2-fact-homes deleted local + remote. Dispatch evidence (F-340), on dev after the merge, QUOTED after
       completion:
         validate-plugin 35028354676: changes success / manifests success / validate (ubuntu-latest) success
         docs-drift 35028356629: drift (full) success / drift (stripped) success
     Released: nothing (dev stages 0.37.1, 0.38.0, 0.39.0, 0.40.0, 0.41.0). Next free number F-460.
     Next: Session D (DC-1, DC-2, DC-3; carries OPEN polish F-453 and OPEN normal F-457; walks the four skills C2-V
       left unwalked — audit, change-request, deprecate, refresh). -->

<!-- builder 2026-09-15 (Session C1 round CLOSED OUT — MERGED):
     Payload: RP-1, RP-2, RP-3, RP-5 of the September round plan — F-455 (report carries byDepth in total and per
       domain; every setup completeness statement quotes ONE quiescent report), F-454 (domainCounts; the Phase 4
       relay quotes indexed and names emptyDomains), F-451 (per-domain changeDetection + datelessEntries; refresh's
       Not-checked block, derived from a fresh post-step-3 report), F-459 (mark refuses a pathless documented mark;
       docPathsUnknown over ever-documented entries in report and remove; reconcile-docs backfills doc_path through
       doc-lib's docNameMatcher on the one resolveStem core, recording only the counted set). T-2 v3 GsReport
       pinned. Plugin 0.40.0 staged (CHANGELOG). Rulings (Bradley, 2026-09-15) in the Fix notes.
     Branch round-c1-report-truth -> PR #20, base dev, MERGED by the builder on Bradley's instruction 2026-09-15
       (dev @ 9d52e9f, merge commit); branch deleted local + remote. Review: /code-review medium, 8 finders + 5
       file-batched verifiers — 16 findings, all fixed on the branch (F-459 Fix note).
     Verdicts: F-454 and F-455 VERIFIED @ hb-20260915-01; F-451 and F-459 REOPENED there (one invariant each) and
       VERIFIED @ hb-20260915-02 after the second round — all four VERIFIED; both dev/VALIDATION.md Session C1
       sections CLEARED. Walks (both tokens' Walk lines): setup (Phases 1-5, first ask = the Phase 4 totals relay),
       refresh (twice); guard wiring recorded both rounds (ask rendered and DECLINED). Tester blind spots, all
       fixture-only now: the positive stale-with-doc direction, remove's count, a non-zero docsForUndocumented, the
       three legacy-stamp block lines, setup's Depth / Not-complete lines and the --deep relay (no metadata stubs on
       either tenant).
     Merge mechanics learned (recorded on the ledger and in the builder's memory; the /dev-loop skill is the home for
       the rule): dev requires drift (full) from the PULL-REQUEST suite on the head, so a [skip ci] verdict commit at
       the tip reads BLOCKED; dispatch runs do not join the rollup, and neither an empty commit nor a close/reopen
       created a suite — a one-line dev-only content commit did. End a verdict commit without [skip ci] when it will
       be the merge tip.
     Dispatch evidence (F-340), on dev after the merge, tip 9d52e9f, QUOTED after completion:
         validate-plugin 35006314368: changes success / manifests success / validate (ubuntu-latest) success
         docs-drift 35006314462: drift (full) success
     Under test + canary -> dev · hb-20260915-03. Next free number F-460. Released: nothing (dev stages 0.37.1, 0.38.0,
       0.39.0, 0.40.0). Carried, not in scope: PR #17 (draft; stages 0.39.0 against a dev now at 0.40.0— rebases its
       bump and CHANGELOG entry); OPEN polish F-453 (Session D); OPEN normal F-450, F-452 (Session C2), F-457
       (Session D). Named, not closed: upsert-batch's `unchanged` folds dateless rows in (F-451 sweep); a manifest
       quiescence sequence for F-455's "quoted at a quiescent point".
     Next: Session C2 (FH-1, RP-4) per handoffs/SESSION-PROMPTS.md (local-only, untracked). -->

<!-- builder 2026-09-15 (Session C1 — merge-tip evidence addendum; UNMERGED):
     PR #20 tip is now 6d6e1a6 (two CI-only commits after the verdicts: an empty commit that fired nothing, then a
       one-line dev/VALIDATION.md CI note — dev's ruleset requires drift (full) from the PULL-REQUEST suite on the
       head, and the tester's [skip ci] verdict commit carried none; dispatch runs do not join the PR rollup, and
       neither an empty commit nor a close/reopen created a suite). No plugin or doc byte changed after 2c42de8.
     PR-suite evidence on 6d6e1a6, QUOTED after completion: docs-drift 35005417091 drift (full) success;
       validate-plugin 35005417133 changes success / manifests success / validate (ubuntu-latest) success.
       mergeStateStatus CLEAN. Lesson for the next verdict round: end a verdict commit WITHOUT [skip ci] when it
       will be the merge tip (the /dev-loop skill's ceremony is the home for that rule — outside this repo). -->

<!-- builder 2026-09-15 (Session C1 — VERDICTS IN; UNMERGED, riding a branch, ready to merge on Bradley's call):
     Branch round-c1-report-truth -> PR #20, base dev, UNMERGED; tip 2c42de8 (the tester's second verdict commit).
       Transitions on the branch since the re-stamp below: F-451 FIXED -> VERIFIED and F-459 FIXED -> VERIFIED
       (tester, Session C1-V second round @ hb-20260915-02); F-454 and F-455 VERIFIED @ hb-20260915-01 stand.
       All four of the round's findings are VERIFIED; both dev/VALIDATION.md Session C1 sections CLEARED.
     Measured by the tester: F-459's invariant (dry-run recorded <= docPathsUnknown) held on all 36 domains of both
       manifests at 0 <= 0, both files byte-identical, and an independent raw-inventory tally read every remaining
       pathless entry as never documented; F-451's refresh walk held every Not-checked line to its domain's fresh
       changeDetection, report-objects on the first line. Tester blind spots (fixture-only now): the positive
       stale-with-doc direction, remove's count, a non-zero docsForUndocumented, the three legacy-stamp block lines.
     PR #20 is MERGEABLE / CLEAN, every check green. Merge is the maintainer's call; nothing else is owed by C1.
     Carried, not in scope: unchanged (PR #17; F-453 -> Session D; F-450, F-452 -> C2; F-457 -> D). -->

<!-- builder 2026-09-15 (Session C1, RE-STAMPED after C1-V — second round; UNMERGED, riding a branch):
     Branch round-c1-report-truth -> PR #20, base dev, UNMERGED; tip 75b5633. Transitions on the branch since the
       comment below: C1-V (tester @ hb-20260915-01) — F-454 FIXED -> VERIFIED, F-455 FIXED -> VERIFIED, F-451 and
       F-459 FIXED -> REOPENED, each on one named invariant; second round (builder) — F-451 and F-459 back to FIXED.
     F-459 reopen: docPathsUnknown gated on status, so a stale entry with its July doc on disk and no doc_path was
       invisible (the sandbox scorecard domain reconciled 4 paths against a count of 3). Fixed: one predicate,
       everDocumented (documented now, or last_verified / depth present), decides the count in report and remove, and
       reconcile-docs records a path only for that set — so per domain dry-run recorded <= docPathsUnknown by
       construction; a never-documented entry's stray file is reported as docsForUndocumented, claimed, not recorded.
       Measured read-only over both real manifests from the workspace root: 36 domains, 0 violations, files untouched.
     F-451 reopen: the refresh block's legacy-stamp line said "detection starts next refresh" for a domain the run had
       just recorded as having NO date field. Fixed (prose): the block is derived from a FRESH report after step 3,
       compared with step 1's, one literal line per transition (explicit-none now reads "outside change detection
       from now on"), with the tester's check as an instruction — each line's state word must equal the domain's
       fresh changeDetection.
     Arms: manifest-ops "c1 reopen" (+6; 4 red against the pre-fix script). Second arm banked: dev/VALIDATION.md
       (F-459 / F-451, read-only — the invariant over both manifests + the refresh walk held to a fresh report).
     Under test on the branch: hb-20260915-02; blind spots = the live stale-with-doc case can no longer be produced
       on the sandbox (C1-V's reconcile recorded it — fixture-only now), the fresh-report block is unwalked, the win32
       folder-case and CWD-mismatch refusals are fixture-only, setup's Depth / Not-complete lines and the --deep relay
       are unwalked (no metadata stubs on either tenant).
     Dispatch evidence (F-340), on the branch tip 75b5633, QUOTED after completion:
         validate-plugin 35002383860: changes success / manifests success / validate (ubuntu-latest) success
         docs-drift 35002384483: drift (full) success
     Carried, not in scope: unchanged from the comment below (PR #17; F-453; F-450, F-452, F-457).
     Next: C1-V second verdict round (tester, consumer workspace, no tenant call) on the branch. -->

<!-- builder 2026-09-15 (Session C1 — the report is the account of KB state; UNMERGED, riding a branch):
     Payload: RP-1, RP-2, RP-3, RP-5 of the September round plan — F-455 (manifest.mjs report carries byDepth
       { full, metadata, listOnly, unrecorded } over documented entries, in total and per domain under a new
       domains.<d> row; describeStateOf shared by the stub banner and the report; setup's Phase 5 close, --deep relay,
       Phase 6 precondition, final report and the §4 shapes quote ONE report at a quiescent point), F-454
       (domainCounts { indexed, withAssets, empty }; the Phase 4 relay quotes indexed and names emptyDomains and a
       stamped:false domain), F-451 (per-domain changeDetection date|none|unrecorded + datelessEntries; refresh's
       report ends with a Not-checked-for-change block, never silence), F-459 (mark refuses a pathless documented
       mark and a blank --doc-path; report and remove carry docPathsUnknown; new verb reconcile-docs backfills
       doc_path through doc-lib's docNameMatcher — the claimer's read-side twin on ONE resolveStem core; docPathFor
       is the one doc_path spelling). Report's output is T-2 v3 (GsReport, additive), pinned by contract-conformance.
       Plugin 0.40.0 staged (CHANGELOG). Rulings (Bradley, 2026-09-15) recorded in the Fix notes and the plan's
       As-shipped notes: four-state byDepth in a per-domain block; refuse in mark, count in report/remove, backfill
       as its own verb (report stays read-only).
     Branch round-c1-report-truth -> PR #20, base dev, UNMERGED. Transitions on the branch: F-455 OPEN -> FIXED,
       F-454 OPEN -> FIXED, F-451 OPEN -> FIXED, F-459 OPEN -> FIXED (all Class: outcome-from-proxy, with Judge and
       Sibling sweep lines). Claims no new F-number. Review: /code-review medium, 8 finders + 5 file-batched
       verifiers — 16 findings, all fixed on the branch (F-459 Fix note lists them; the one real bug: the matcher
       skipped its claim on a null read, orphaning a deleted doc's collision partner).
     Measured locally, read-only, over both real manifests: prod 6 list-only domains read listOnly (722), none
       metadata, report 1754 dateless under none; sandbox domainCounts 18/17/1, five legacy stamps unrecorded,
       templates 557 dateless under date, docPathsUnknown 20 (3 + 14 + 3; the B-V #13 arm re-marked five since 25).
     Under test on the branch: hb-20260915-01; blind spots = the one manifest write (the tester's reconcile over the
       sandbox's three legacy domains, dev/VALIDATION.md F-459 section), the setup and refresh walks (slash-only),
       the mark refusal and the CWD-mismatch refusal (fixture-only), the win32 folder-case arm (this host only).
     Dispatch evidence (F-340), on the branch tip 4598121 (the [skip ci] handoff/bank commits suppress the PR suite),
       QUOTED after completion:
         validate-plugin 34994813724: changes success / manifests success / validate (ubuntu-latest) success
         docs-drift 34994817096: drift (full) success / drift (stripped) success
       PR-event runs on 3d556ba (the review-round tip): validate-plugin 34994653331 success (all three jobs);
       docs-drift 34994653222 drift (full) success.
     Carried, not in scope: PR #17 (draft, stages 0.39.0 — rebases its bump on merge); OPEN polish F-453 (Session D);
       OPEN normal F-450, F-452 (Session C2), F-457 (Session D). Sibling named, not closed: upsert-batch's `unchanged`
       folds dateless rows in (F-451 sweep line). Carried design: a manifest quiescence sequence for F-455.
     Next: Session C1-V (tester, consumer workspace, no tenant call) on the branch per handoffs/SESSION-PROMPTS.md. -->

<!-- builder 2026-09-14 (Session B round CLOSED OUT — MERGED):
     Payload: DB-1..DB-4 of the September round plan — #10 ({page} quoted in every paginate fence; capture's refusal names
       the shell cause; check-doc-drift check 14 holds the quoting, mutant 14j), F-456 (one exported read-shape predicate,
       doc-lib isDescribeRead, composed by describe-batch and capture; cn chain and the unlisted sibling re r execution
       admitted; catalog sweep pins the admitted set at the pin), #13 + F-458 (describe-batch aborts after 5 consecutive
       failed marks, and on the FIRST auth death with nothing marked — doc-lib isAuthDeath, version-stamped; one additive
       summary field aborted { reason, after, lastError }); KI-017's exit code corrected to the raw Windows status
       0xC0000409 beside the shell-displayed codes (tester side observation, folded in before the merge). Plugin 0.39.0
       staged (CHANGELOG). Rulings (Bradley, 2026-09-14) recorded in the Fix notes.
     Branch round-b-describe-loop -> PR #19, base dev, MERGED by the builder on Bradley's instruction 2026-09-14
       (dev @ d23f890); branch deleted local + remote. Review: /code-review medium, 8 finders + 3 file-batched verifiers
       — 8 findings, all fixed on the branch (F-458 Fix note).
     Verdict: F-456 VERIFIED and F-458 VERIFIED @ hb-20260914-01 (tester, Session B-V, sandbox) — both banked
       dev/VALIDATION.md sections CLEARED (F-456: the recorded cn chain describe admitted by both scripts, no fallback;
       F-458: a token death past the half-life aborted with reason auth, failures empty, zero auth-failed marks, resume
       after login; #13 confirmed live — a mismatched describe stopped at exactly 5 spawns). Walk (hb-20260914-01) on
       the header line: setup (Phases 1-4; Phase 5 prose exercised through the arms, not walked in setup), audit,
       deprecate, refresh, email-report; guard wiring recorded (ask rendered and DECLINED). Tester blind spots (fixture-
       only): F-456's --upgrade selection and refuse direction; F-458's designer mid-drilldown death, the three sibling
       literals, an oversized-batch rig — carried on the hb-20260914-02 Blind spots line.
     Issues: #10 and #13 CLOSED by comment (a Closes keyword fires only on a merge into main; the fix is on dev).
     Bus repair: F-459 (documented entries with no doc_path) logged today as OPEN — the A-V round claimed the number in
       its close-out comment but never appended the section; Session C1 (RP-5) expects it.
     Dispatch evidence (F-340), on dev after the merge, tip d8a4c5f, QUOTED after completion:
         validate-plugin 34938967980: changes success / manifests success / validate (ubuntu-latest) success
         docs-drift 34938970568: drift (full) success / drift (stripped) success
     Under test + canary -> dev · hb-20260914-02. Next free number F-460. Released: nothing (dev stages 0.37.1, 0.38.0,
       0.39.0). Carried, not in scope: PR #17 (draft, also stages 0.39.0 — rebases its bump); OPEN polish F-453 (Session D)
       and F-454 (Session C1); OPEN normal F-450, F-451, F-452, F-455, F-457, F-459 with their scheduled rounds.
     Next: Session C1 per handoffs/SESSION-PROMPTS.md (local-only, untracked). -->

<!-- tester 2026-09-14 (Session B-V — verdict round @ hb-20260914-01; UNMERGED, riding a branch):
     Branch round-b-describe-loop -> PR #19, base dev, UNMERGED; verdicts pushed on the branch at 7779664.
       Transitions on the branch: F-456 FIXED -> VERIFIED, F-458 FIXED -> VERIFIED (#13 confirmed live in the same arm).
       Both Session B sections of dev/VALIDATION.md CLEARED @ hb-20260914-01 on the branch. Claims no new F-number.
     Load: consumer workspace, --plugin-dir on the working tree (measured by process path), canary hb-20260914-01 matched,
       checkout clean at 2686ae5 before the verdict commit. Tenant: sandbox, CLI 1.0.9.
     Measured: F-456 — the recorded cn chain describe admitted by describe-batch (documented 3, commandSource recorded) and
       by capture (exit 0, no BOM). F-458 — a token death past the half-life aborted with reason auth, failures [], zero
       auth-failed marks, the in-flight entry unmarked and documented on the resume after login; #13 — a mismatched describe
       stopped after exactly 5 spawns (five distinct request ids), marks restored.
     Rig deviations (Bradley, before the runs): F-456 used --statuses documented (no metadata-depth chain on either tenant);
       F-458 used a timed start (no domain holds ~600 eligible entries); step 6 used rules-engine-chains (scorecard has 4).
     Walks + guard wiring: the branch bus's Walk (hb-20260914-01) line — email-report, audit, deprecate, refresh fences ran
       verbatim on Windows PowerShell 5.1; setup walked to Phase 4's first refusal (scorecard-schemes generated date,
       declined), Phase 5 not walked in setup; guard ask rendered on a delete-schedule probe and was declined.
     Blind spots (tester): no refusal exercised live on the read-shape gate (fixtures only); the designer lane's auth death
       and the three sibling auth literals not produced live; one auth death on one domain; deprecate step 4's schedule
       fence unwalked (declined at approval); prod not run.
     Noticed, not logged (not in this round's scope): the live auth sentence reads "re-authenticate" with backticks, not the
       Fix note's "(re-)authenticate" literal, and matched anyway; the libuv abort exits 3221226505 here, not the 127 the
       operating model's KI-017 text states; the candidate diff holds 4 undecided sources-fields/objects commands. -->

<!-- builder 2026-09-14 (Session B — describe loop and its fences; UNMERGED, riding a branch):
     Payload: DB-1..DB-4 of the September round plan — #10 ({page} quoted in every paginate fence, capture's refusal names
       the shell cause, check-doc-drift check 14 holds the quoting), F-456 (one exported read-shape predicate, doc-lib
       isDescribeRead, admitting a describe-shaped actionKey — cn chain and the unlisted sibling re r execution — composed
       by describe-batch AND capture; catalog sweep test pins the admitted set at the pin), #13 + F-458 (describe-batch
       aborts after 5 consecutive failed marks, and on the FIRST auth death with nothing marked — doc-lib isAuthDeath on the
       CLI's re-login sentence, version-stamped; one additive summary field aborted { reason, after, lastError }). Plugin
       0.39.0 staged (CHANGELOG). Rulings recorded in the Fix notes (Bradley, 2026-09-14).
     Branch round-b-describe-loop -> PR #19, base dev, UNMERGED. Transitions on the branch: F-456 OPEN -> FIXED,
       F-458 OPEN -> FIXED (both with Class/Judge/Sibling sweep). Claims no new F-number. #10 and #13 close on merge.
     Review: /code-review medium, 8 finders + 3 file-batched verifiers — 8 findings, all fixed on the branch (F-458 Fix note).
     Under test on the branch: hb-20260914-01; blind spots = the two live arms banked in dev/VALIDATION.md (Session B
       sections) plus the skill walks (setup slash-only; fence-only edits in audit, deprecate, email-report, refresh).
     Carried, not in scope: PR #17 (draft, also stages 0.39.0 — the second to merge rebases its bump); OPEN polish F-453
       (Session D) and F-454 (Session C1) stay with their scheduled rounds.
     Next: Session B-V (tester, consumer workspace) on the branch; then C1/C2 per handoffs/ (local-only). -->

<!-- builder 2026-09-14 (bus pointer fix — no handoff; nothing under test changed):
     Payload: the four pointers to the rounds B-E handoff set (Blind spots line above, 09-11 block below) named a
       tracked-looking dev/handoff/ that a fresh clone does not have — the set was untracked on 2026-09-11. They now name
       handoffs/, where the set was moved on the owner's machine: the public-repo home under the handoff-plan skill's
       convention (ignored in public repos, tracked under dev/handoff/ in private ones). The set is working notes, never
       repo content. Token hb-20260911-04 unchanged; the ignore rules for both paths stay.
     Carried, not in scope: PR #17 (admin-as-strategic-partner, checks green, awaiting merge); OPEN polish F-453
       (Session D) and F-454 (Session C1) stay with their scheduled rounds. -->

<!-- builder 2026-09-11 (F-449 round CLOSED OUT — MERGED):
     Payload: F-449 (high) — the Phase 4 exclusion verdict bound to the overlap check's numbers (manifest.mjs exclude
       --check/--no-check/--covered-by/--recheck-after; domain-candidates.mjs check --command --out; diff kinds), plugin 0.38.0
       staged (CHANGELOG), the rounds B-E handoff set (round plan, session prompts, cleanup plan — untracked 2026-09-11,
       local-only in handoffs/), dev/VALIDATION.md.
     Branch f449-evidence-bound-exclusions -> PR #16, base dev, MERGED by Bradley 2026-09-11 (dev @ e919333); branch deleted
       local + remote. Review: /code-review medium, 8 finders — 7 CONFIRMED fixed on the branch, 1 PLAUSIBLE skipped with
       mitigation (--no-check stays free text, now its own kind).
     Verdict: F-449 VERIFIED @ hb-20260911-03 (tester, Session A-V, sandbox) — both banked arms PASS (refuse path 253 of 588
       refused then adopted as report-objects; accept path 69 of 69 excluded as coverage); both dev/VALIDATION.md sections
       CLEARED; setup and refresh walked; guard wiring recorded (ask rendered, accepted by the user). Ruling recorded on the
       Sibling sweep line: the journey-side dataset list is a duplicate view of data-management (prod was right).
     Logged by the round: F-459 (normal) — documented entries with no doc_path; scheduled as RP-5 in Session C1 (handoffs/, local-only).
     Carried, OPEN polish in this round's scope at kickoff: F-453 (Session D), F-454 (Session C1).
     Dispatch evidence (F-340), on dev after the merge, tip 2130d59, QUOTED after completion:
         validate-plugin 34655779573: changes success / manifests success / validate (ubuntu-latest) success
         docs-drift 34655781022: drift (stripped) success / drift (full) success
       (two earlier dispatches on e919333 and the push-event runs on 2130d59 were cancelled by concurrency as later
       pushes landed; the pair above is the evidence that was read.)
     Under test + canary -> dev · hb-20260911-04. Next free number F-460. Released: nothing (dev stages 0.37.1, 0.38.0).
     Next: Session B per handoffs/SESSION-PROMPTS.md (local-only, untracked). -->

<!-- builder 2026-09-09 (docs-only promotion to main RELEASED — post-release housekeeping):
     Payload: the contributor-onboarding surfaces (#6: compare link, guard message, PR template,
       linguist-generated, CODEOWNERS), the GP-14 CONTRIBUTING bullet (#4), and the F-448 CI fix (#8).
       No plugin bytes changed: no version bump, no tag, no GitHub Release (AGENTS.md docs-only rule);
       plugin stays 0.37.0. Staged versions folded in: none.
     Gate 1 (bus): zero live sections before the cut (seeded empty); F-448 logged and FIXED during the
       cut; open PRs to dev: none.
     Gate 2 (review): /code-review low over origin/main...dev — 0 findings; /security-review skipped:
       no hook, spawn, or tenant-reading path touched, the workflow change is a literal inside an
       existing echo. Tie-break applied: the first cut (032d645) was BLOCKED on main's required
       validate-plugin contexts; the full_matrix dispatch was tried and refuted; root cause fixed on
       dev (#8, F-448) and the branch recut rather than the ruleset loosened for one merge.
     Cut: release/2026-09-09-contributor-surfaces from dev @ 198f40e, ONE commit beyond (the strip,
       19349c9); stripped tree: both strict validates PASS; battery verbatim 52/52 on the first strip
       (032d645), and on the recut 7/7 for the gates that read the only files that changed since
       (validate-plugin.yml, the stripped bus) plus both validates.
     CI on the release PR #7, QUOTED per job after completion:
         validate-plugin 34402673242: changes success / manifests success / validate ubuntu success /
           windows success / macos success
         docs-drift 34402673243: drift (full) success
         pr-target-guard 34402673241: guard success
     Merged by Bradley (main @ 756579e); no tag (docs-only); release branch deleted local+remote;
       checkout back on dev.
     Housekeeping: nothing archived (F-448 stays live, FIXED, awaiting the other role's verdict);
       Under test + canary → dev · hb-20260909-01. Next free number F-449. Released: nothing versioned;
       dev stages nothing.
     Now live from main: validate-plugin.yml's pull_request trigger without its paths filter (the
       changes job gate, F-448); .github/CODEOWNERS for PRs targeting main; the PR template callouts;
       the guard's rewritten message; README/CONTRIBUTING compare link. Dependabot policy: unchanged.
     GitHub Release: none (docs-only; the release rule applies to plugin versions).
     Consumer refresh: nothing to refresh — plugin bytes identical to 0.37.0.
     Carried forward (not in this release): F-448 verdict by the other role; the skipped-path arm
       (Blind spots above). -->

## F-640 — DEFERRED (past 0.63.5)
Reported: 2026-12-14 (builder)
Severity: polish — the guard asks, which is the control; one sentence of the prompt says the call may be inert when it is a real call at the start of a command. Ruled polish by the owner on 2026-12-14 in session R2-V
Source: Noticed (hb-20261214-01) item 1 (VALIDATION, F-636 second round, tester round at hb-20261214-01); new in the F-636 second-round fix, the builder's own slip
What: the guard's ask for a brace in a gs-admin call's first word carries the operand-position caveat, which is false there
Repro: Send the hook gs-admin {j..j}o p save (or gs-admin {jo,} p save) in a workspace: it asks, and the reason ends with the caveat that the flagged text stands in operand position, not at the start of a command segment, so it may be inert. Cause, read in hooks/gs-admin-guard.mjs: the branch for a call with no words in hand adds its text to operandOnly unconditionally, which was right while only a call in operand position reached it; the second-round fix lets a braced call at command position reach it too
Expected: The operand caveat only when the call is not at command position: guard that one line with the same test the other branches use, and a fixture row holding that the reason for gs-admin {j..j}o p save does not carry it. One line of code; a prompt's wording changes, so it takes a version bump and its tester row when fixed. Owner: the next change to the guard; the release ceremony auto-defers it once
Defer: 2026-12-14 (auto, release ceremony) - past 0.63.5. Why not now: OPEN polish at release. Reopen: next release ceremony.

## F-639 — DEFERRED (past 0.63.5)
Reported: 2026-12-14 (builder)
Severity: polish — tooling only; what ships is correct. It cost one red docs-drift run on dev in session C and a warning carried by hand in two ledger entries
Source: Noticed (hb-20261213-02) item 5; the bus header's Version literals note (F-389) already states the convention (write another version bare); logged at session R2's kickoff
What: check-stale-facts fails a bare v-prefixed PLUGIN version in bus or VALIDATION prose as a CLI version claim
Repro: Write the letter v joined to a released plugin version (the 0.62.0 release tag's spelling) in a dev/VALIDATION.md or dev/FEEDBACK.md prose line and run node build/check-stale-facts.mjs: it fails the line as a CLI version that is not the pin
Expected: Either the checker passes a v-prefixed version it can prove is the plugin's own (a heading in plugins/gs-superadmin/CHANGELOG.md), or WONTFIX on F-389's convention as written. Owner: the next builder round that touches build/check-stale-facts.mjs; the release ceremony auto-defers it once
Defer: 2026-12-14 (auto, release ceremony) - past 0.63.5. Why not now: OPEN polish at release. Reopen: next release ceremony.

## F-638 — DEFERRED (past 0.63.5)
Reported: 2026-12-14 (builder)
Severity: normal — the dependency and email reports go on naming rules and programs that no longer exist, and a describe batch over them aborts; nothing is lost and the same holds in the released 0.62.0
Source: Noticed (hb-20261213-02) item 1, session C's production refresh and setup walk (VALIDATION, F-636 and F-630, tester round at hb-20261213-02); logged at session R2's kickoff, tier the builder's call
What: a knowledge base keeps assets the tenant has deleted, and no path removes them
Repro: On a knowledge base last listed weeks ago, delete a rule in the tenant, then run /gs-superadmin:refresh: the rules list it reads is recency-filtered, so the deleted rule is absent from a list that proves nothing and its entry stays. Setup Phase 4 lists a domain whole but never prunes. manifest.mjs remove path needs a complete list plus the operator's confirmation, which no skill step supplies for rules. Measured on one tenant: the rules list taken whole reconciled short of the knowledge base by about one rule in six. Then run /gs-superadmin:deps-report over a field a deleted rule used: the report names it
Expected: One path marks or removes an asset the tenant no longer has: for a domain whose refresh list is recency-filtered, a whole-list read on a stated cadence (or on request) reconciled against the manifest, the operator confirming before anything is removed; until then the reports say an entry was last seen on its list date. Needs a design conversation (what a missing asset means per domain, and the cost of a whole list). Proposed owner: session S (refresh and setup are its files next); F-637 is the abort's reading of the same state
Defer: 2026-12-14 (builder) - past 0.63.5. Why not now: Owner ruling 2026-12-14 (Bradley): defer it past 0.63.5 to session S. Not new in this release (the released 0.62.0 behaves the same) and it needs a design conversation first: what a missing asset means per domain, and what a whole-list read costs. Reopen: session S, after the release (refresh and setup are its files next).

## F-637 — DEFERRED (past 0.63.5)
Reported: 2026-12-13 (tester)
Severity: polish — nothing wrong is written; a session on a knowledge base gone weeks without a refresh is pointed at the wrong cause and stops documenting early
Source: B-V's Noticed 6 (VALIDATION, tester round at hb-20261210-01, second sitting); ruled a polish finding by the owner on 2026-12-13 in session C
What: setup reads describe-batch's five-in-a-row abort as a dead describe command when the failures are assets deleted from the tenant
Repro: On a knowledge base that still lists assets the tenant has deleted (production's, before a refresh, answered HTTP 500 on both routes for about one rule in six; a nonexistent rule id answers HTTP 500 on the sandbox too), run describe-batch over a domain where five deleted entries come in a row: the summary carries aborted.reason consecutive-failures. Then read setup SKILL.md Phase 5, the paragraph on aborted.reason consecutive-failures: re-invoke once, and a second abort on the same keys is the stop rule firing, with the advice to check the recorded describeCommand and id field before anything else
Expected: The paragraph names deleted assets as a cause of the abort (every failed key answers HTTP 500 or not found while other keys of the same command document), and says to run /gs-superadmin:refresh first so the vanished assets are marked, then re-invoke; the describeCommand check stays for the case where every key fails. Owner: session S (in refresh and setup prose next), or the release ceremony's one auto-deferral
Defer: 2026-12-14 (auto, release ceremony) - past 0.63.5. Why not now: OPEN polish at release. Reopen: next release ceremony.

## F-636 — VERIFIED
Reported: 2026-12-13 (builder)
Severity: normal — a command that changes Gainsight can run with no prompt; nobody types the line by accident, and the released 0.62.0 is silent on it too (by reading)
Source: the security review before the cut (session R, 2026-12-13); held off this bus until fixed on the owner's ruling of that day, as F-609 and F-610 were; the same class as F-610, which reads VERIFIED and is terminal here, so it takes its own number
What: The guard is silent on a command whose first word bash makes by brace expansion, after a global flag's value of several words
Repro: Send the hook, in a workspace: v=save; gs-admin --fields 'a b' {jo,} p $v. Silent before the fix, and bash runs gs-admin --fields a b jo p save. Take away any one of the three (the value of several words, the braces on the first word, the word in a variable or behind a redirection) and it asks. Also silent before the fix: {,jo}, a nested {{jo,},}, {--json,jo}, {jo,p} and {jo,} {p,}
Expected: The guard asks: past a value it cannot step over, a word that bash makes by brace expansion begins a command like any other
Fix: 2026-12-13 (builder) — The class: past a flag value it cannot step over, the net read a word as beginning a command only after whitespace, a quote or an operator, while bash also begins a word after a brace or a comma (brace expansion), and the scans before the net stop at a brace that opens a word. Fix: the net's candidate pass counts a brace and a comma as a word start too (one character class in hooks/gs-admin-guard.mjs); the two readings are untouched, so the change only adds asks (tenet 3). Siblings run against it that were not in the report: {,jo}, a nested brace, a flag inside the braces before the word, the braces over two words, on each word, and inside a word; an empty substitution, an empty variable or a backslash joined to the first word were already asked about by the scans before the net. Cost, stated in the README parsing boundary and held by a fixture: a read-only line whose value of several words has a command word right after a comma inside it now asks. Not done: the tokenizer still opens a group at a brace that starts a word mid-command; the net is where the class is closed. No mutation sweep: the proof each new check can fail is the 89 red rows before the fix. Pick-up: restart the session (hooks)
Judge: test/guard-oracle.mjs, the shell-as-oracle differential: it generates the braced first word (four spellings, eight value shapes, two hidden verbs, bare and inside quotes) and the braces over two words, runs each line through real bash with a stand-in CLI that records its arguments, and fails on any line the shell runs and the guard passes in silence. On the unfixed hook 89 of its 1,565 lines ran unasked, every one a new row; after the fix: 0 of 1,577. The value shapes and brace spellings are the builder's list; the tester's own shapes through a real shell are the second judge
Reopened: 2026-12-13 (tester, fix/f-630-and-guard-net @ hb-20261213-02) — arm 2 (VALIDATION, F-636 and F-630, tester round at hb-20261213-02): 92 of 2,844 tester-written lines ran a mutating argv through real Git Bash with the guard silent. Literal line: gs-admin --fields 'a b' {j..j}o p save -- bash runs gs-admin with --fields, a b, jo, p, save. The class is not closed: a brace SEQUENCE expression at the start of the first word ({j..j}o, {r..r}e, {d..d}m) passes under six of eight value spellings, and also with no flag value at all (gs-admin {j..j}o p save is silent on dev's hook); a sequence inside the word under x="$(...)" with --base-url "$(cat u)" passes too (x="$(gs-admin --base-url "$(cat u)" r{e..e} r run-now --id x1)"). Every comma-form brace line asked or denied, so the fix holds for the comma form only. The released plugin 0.62.0's hook is silent on the same lines (not new in the range). Arm 1 PASS 11 of 11
Fix: 2026-12-14 (builder) — Second round. The class: a word of the command that bash makes by brace expansion, whatever the expansion's form (alternatives or a sequence), wherever the brace sits in the word, on any word of the command or as a flag's value, with or without a flag before it. Why round one missed it: the lexer reads an opening brace as a group opener and ends the word in hand, so no reader ever held the built word; round one taught the net one more place a word starts (after a brace or a comma), which finds a word spelled inside the braces and nothing the braces build. What changed: the guard still does not expand braces (a second expander is a second way to disagree with the shell); an opening brace among a call's words is read as text the shell rewrites, and asks. One rule, two homes in hooks/gs-admin-guard.mjs: the argument walk of a real call (any opening brace among its words: an argument, a flag's value, a redirection's target), and the plain-text net (a brace before the command's words are settled, or anywhere past a flag value it cannot step over). Not a brace expression and not asked: a parameter (dollar-brace) and a redirection's descriptor. Which of the two valves: this is the brace handling's second round and it was REBUILT, not tuned: round one's rule (a brace or a comma starts a word) stays in the net but no longer carries the class; a line that survives this round is not patched, it is DEFERRED past the cut with the trigger next change to the guard's brace handling, or redesigned once under a Redesign line (the owner's ruling, asked by the verdict round). Siblings the tester did not list, run against it: a sequence making the second and the third word; a sequence of two words whose first a value flag takes (--fields {i..j}o p save); a read-only command the braces may carry on (rp list{,-x}); a brace as a redirection's target; a value too long or too broken for the readings to count words through. Two siblings are NOT closed and are stated in the README parsing boundary, each held silent by an oracle row: the binary's own name built by braces (no reader runs on a line that does not spell the name; the same family as the quote-mangled name), and in quoted text a first word a glob makes from a file in the folder (an unlisted word there, the unread-text residual; spelled bare it asks). Cost (tenet 3, the hook only adds asks), in the README under Braces and held by fixtures: a read-only line with a brace among its words now asks, including gs-admin --fields 'id name' {rp,} list, which round one left silent and banked silent in its arm 1; text that puts a brace where a command would begin; a brace anywhere after a flag value of several words. Silent, by fixture: a group or script block around a call, a brace past the command's own words, prose past a settled command. No mutation sweep: the proof each new check can fail is the 228 red rows. Pick-up: restart the session (hooks)
Judge: test/guard-oracle.mjs, the shell-as-oracle differential, extended BEFORE the fix: eight spellings of a braced word (a sequence at the start, the end, both, with an increment, inside alternatives, joined to a quoted or escaped piece; alternatives) on the first, second and third word, under eight flag prefixes from none to a substituted value, verb spelled or in a variable, bare and in quotes, plus every word braced, a two-word sequence behind a value flag, and the tester's literal lines as controls that must execute and must ask. Real bash decides what runs. On the unfixed hook 228 of 2,040 lines ran unasked, every one a new row; on the fixed hook 0 of 2,040. The spellings are the builder's list again: the tester's own shapes through a real shell (VALIDATION, F-636 second round, arm 2) are the second judge
Verified: 2026-12-14 (tester, fix/f-636-brace-sequence @ hb-20261214-01) — R2-V re-verification on dev at 6abe92c (PR #90 merged), VALIDATION F-636 second round, tester round. Arm 1 PASS 23 of 23: the eight new lines ask with the reason 'a brace expression: the shell builds words from it, and they are not read here'; round one's seven ask; the five read-only lines silent; the three stated-cost lines ask. Arm 2 PASS: 12,074 tester-written lines (22 brace spellings on every word of six mutating commands, 11 value spellings, 7 verb forms, 8 wrappers, braces making several words or a flag's value and the next word) run by real Git Bash 5.3 with an argv-recording stand-in; 11,590 recorded a mutating argv: 10,795 ask, 794 deny, 0 silent outside the README's stated states (gs-admi{n..n} jo p save is the stated brace-built name and is silent). Arm 3 PASS: the owner read the rendered card for gs-admin {j..j}o p save (Unrecognized gs-admin command ... a brace expression ... not read here) and declined it. Noticed, ruled polish by the owner: the card's operand-position caveat is false on a brace in the call's first word (new in this round; see the Noticed line).

## F-635 — DEFERRED (past 0.63.5)
Reported: 2026-12-13 (builder)
Severity: polish — resumable and nothing wrong is written: a cut-off invocation loses no doc; these fences predate the release
Source: release-wide code review before the cut (session R, 2026-12-13; range [v]0.62.0...refs/heads/dev at c967b1f); verifier verdict CONFIRMED. The same class as F-617, which reads VERIFIED and is terminal on this bus, so the sibling takes its own number
What: The email-engagement skill's template fill passes its whole budget to one describe-batch invocation, the shape F-617 fixed in email-report
Repro: Read plugins/gs-superadmin/skills/email-engagement/SKILL.md, the re-documentation step: the template fence runs describe-batch with --limit set to the whole budget, with no cliRoute reading and no rule for an invocation cut off with no summary; the program fence keeps --limit 25 where setup, refresh and email-report use 100. On fill all, past about 170 templates on the process route or about 75 after a fallback, one invocation outruns the two-minute shell timeout
Expected: email-report step 4c's chunk rule applied to both fences (100 an invocation or what is left of the budget, 25 after a fallback, a cut-off invocation run again at 25). Owner: session S
Defer: 2026-12-14 (auto, release ceremony) - past 0.63.5. Why not now: OPEN polish at release. Reopen: next release ceremony.

## F-634 — DEFERRED (past 0.63.5)
Reported: 2026-12-13 (builder)
Severity: polish — robustness and wording only
Source: release-wide code review before the cut (session R, 2026-12-13; range [v]0.62.0...refs/heads/dev at c967b1f; requested medium, ran high as cold finders on opus with batched verifiers); verifier verdict (1) CONFIRMED, (2) PLAUSIBLE and latent, (3) to (5) by the finders' reading, not separately verified
What: Release review, small items on the transport and the pull (five, none changes a result)
Repro: (1) engagement.mjs: a CLI warning beside a good answer is recorded on the call (record.warning) on the spawn route and never on the process route, where a successful call's stderr is always empty; its test uses an injected transport. (2) doc-lib.mjs startClient: a stdout line with a matching numeric id settles a pending call without a check that it is a response (no method, a result or an error); nothing in CLI 1.0.14 sends such a line. (3) A --timeout-ms above 2147483647 makes every process-route call time out at once (the timer overflows) and the run falls back with a misleading reason. (4) engagement.mjs main's comment still says the account timeline makes one call at a time. (5) The read-only gate's admission set is one per process, not per policy: an entry one gate admitted is runnable by every transport in that process; every caller gates its own argv today, so nothing reaches it
Expected: Each is fixed, or dropped with a reason, at the next change to the file it names. Owner: session L
Defer: 2026-12-14 (auto, release ceremony) - past 0.63.5. Why not now: OPEN polish at release. Reopen: next release ceremony.

## F-633 — DEFERRED (past 0.63.5)
Reported: 2026-12-13 (builder)
Severity: polish — a misleading or missing sentence to the user and a smaller chunk size; no doc or figure is wrong
Source: release-wide code review before the cut (session R, 2026-12-13; range [v]0.62.0...refs/heads/dev at c967b1f; requested medium, ran high as cold finders on opus with batched verifiers); verifier verdict CONFIRMED (the refresh sizing case PLAUSIBLE: no recorded recipe is spawn-only today)
What: The skills read the describe summary's cliRoute by three different rules, and two engagement paths never relay a fallback
Repro: cliRoute.ran is null whenever no call settled the route (every describe selected failed its spawn, a login stop at the first entry, a command that can only be spawned) and reads spawn from the start when the switch is set to spawn, which describe-batch's header does not say. email-report step 4c: any ran other than process is told to the user as a fallback and sizes at 25 from then on, so a chunk whose only describes fail again announces a fallback that did not happen. refresh step 3b sizes down only on ran spawn. setup Phase 5 has a third rule (fellBack, requested spawn, or null after calls). In email-engagement only the dashboard refresh's exit-0 text reads pull.cliRoute.fellBack; the one-off pull and the account timeline carry cliRoute in their summaries (the CHANGELOG says so) and the skill never relays it
Expected: One rule, stated once and referenced: tell the user only when fellBack is true; size at 25 when ran is spawn, or when ran is null with spawn calls and no process calls. The one-off pull's and the account timeline's exit-0 text relay fellBack and fallbackWhy. describe-batch's header names the requested-spawn case. Owner: session S (skill wording), else the next round that edits these skills
Defer: 2026-12-14 (auto, release ceremony) - past 0.63.5. Why not now: OPEN polish at release. Reopen: next release ceremony.

## F-632 — DEFERRED (past 0.63.5)
Reported: 2026-12-13 (builder)
Severity: polish — the process route gives the answer the flag asks for; the spawn route's reading is a CLI 1.0.14 fault that predates this release, and it needs a program with a local cache left behind
Source: release-wide code review before the cut (session R, 2026-12-13; range [v]0.62.0...refs/heads/dev at c967b1f; requested medium, ran high as cold finders on opus with batched verifiers); verifier verdict CONFIRMED
What: jo p describe --no-cache documents the backend on the process route and the local working copy on a spawn
Repro: Read the installed CLI 1.0.14: journey.json declares property cache with the flag --no-cache; oclif-flags.js names the flag no-cache, and oclifProjectInput then looks the value up under cache, finds nothing and passes no cache, so describeProgram's default (cache true) applies: on a command line the flag does nothing. doc-lib.mjs makeCliCallPlanner (the boolean branch) sends cache false on the process route, so the handler reads the backend. email-report's describe-batch line passes --no-cache. The answers differ only for a program with a local cache (an unsaved jo edit, a failed save). If that program is a run's first call the comparison differs and the run falls back with a reason that hides the cause; the planner's comment assumes the spawn honours the flag. jo p validate has the same flag; no skill passes it
Expected: The difference is stated where the planner decides and in MAINTAINERS, an arm pins what the real flag layer does with a --no- flag, and the CLI fault is reported upstream (the owner's call); or route such a flag to spawn so both routes agree. Owner: session L
Defer: 2026-12-14 (auto, release ceremony) - past 0.63.5. Why not now: OPEN polish at release. Reopen: next release ceremony.

## F-631 — DEFERRED (past 0.63.5)
Reported: 2026-12-13 (builder)
Severity: polish — speed only: every figure is right on the route it falls back to; the trigger was not seen in three production refreshes
Source: release-wide code review before the cut (session R, 2026-12-13; range [v]0.62.0...refs/heads/dev at c967b1f; requested medium, ran high as cold finders on opus with batched verifiers); verifier verdict PLAUSIBLE (every code step traced; no live trigger observed)
What: A resumed pull decides its route on a report count that can move, so a refresh can fall back to one CLI start per call with nothing wrong
Repro: Read doc-lib.mjs makeCliTransport runOne (the first-call branch) with dashboard.mjs runAdapter: a refresh's pull resumes its plan's run directory on a fresh transport, the token read has no tool and cannot decide, everything else up to the facts is reused from disk, so the deciding call is the first fact unit (distinct recipients per program and month over a window that holds the month still being written). It is read by spawn, then on the long-lived process about 15 to 30 s later, and the two answers are compared whole; one difference, or one failure of the process half (the server's own query timeout of F-629 included), is a fallback for the whole pull with no second look. The summary then reads fellBack true, the pull runs several times its priced minutes, and fallbackWhy says the process answered differently
Expected: A resumed run decides on an answer that cannot move (a schema or program-list read), or carries its plan's decided route, or reads the spawn side once more before falling back; or an owner WONTFIX with the trigger named in MAINTAINERS. Owner: session L (it changes the lanes and measures on production next)
Defer: 2026-12-14 (auto, release ceremony) - past 0.63.5. Why not now: OPEN polish at release. Reopen: next release ceremony.

## F-630 — VERIFIED
Reported: 2026-12-13 (builder)
Severity: normal — new since 0.62.0: on the spawn route (the rollback, or a pull that fell back) a refresh makes one extra npm process per call, minutes slower than the released version, and the pace it saves reads long
Source: release-wide code review before the cut (session R, 2026-12-13; range [v]0.62.0...refs/heads/dev at c967b1f; requested medium, ran high as cold finders on opus with batched verifiers); verifier verdict CONFIRMED
What: A dashboard refresh or account timeline looks up the CLI's install path again before every CLI start
Repro: Read plugins/gs-superadmin/scripts/dashboard.mjs pulling(): it hands pullTransportFromEnv a thunk that calls resolveCliArgv with no cache; makeCliTransport calls that thunk in every spawnCall and every startClient; with no --bin resolveCliArgv runs npm root -g each time. Before this range ctx.live() resolved once. spawnCall starts its timer before the lookup, so the lookup's time is inside the call's ms, the measured pace, the pace files and the next plan's minutes and fits. describe-batch and the engine's own main resolve once. To see it: GS_SUPERADMIN_CLI_ROUTE=spawn, a refresh with no --bin, count npm processes or compare the pull's seconds with the same pull given --bin. On the default route it is about three extra lookups per plan and per pull. Also: a lookup that fails mid-batch throws a refusal out of the transport instead of one failed call, so that attempt writes no status
Expected: The path is resolved once per transport (memoized as describe-batch does, or inside makeCliTransport), outside the call's timer; an arm fails when a pull resolves it more than once. Owner: a builder round on dev before the release cut (the cut waits for it; an OPEN normal finding gates a release)
Fix: 2026-12-13 (builder) — The class: a caller hands the transport a way to find the CLI and the transport asks it again before every CLI start. Fix: makeCliTransport keeps the first answer (lazy as before; a thunk that throws has resolved nothing), spawnCall resolves before it starts its clock, and dashboard.mjs finds the path once for the whole command and hands that to its single reads and to every plan and pull transport. With the path found at the first call (the token read, made alone), a lookup can no longer throw out of a batch mid-pull. Sibling checked: describe-batch and the engine's own main already resolved once and are unchanged. Pick-up: /reload-plugins is not needed for scripts; the next command runs the new code
Judge: test/cli-transport.mjs, three checks that count the thunk's calls and time one, red on the unfixed code (3 of 3) and green after: three spawn-route calls resolve once; the first call's own length leaves out a 400 ms resolution; on the process route the first call's spawn, the process start and a later call resolve once. They hold the transport; the dashboard's own once-per-command memo is two lines read, not counted by a test (no suite runs the dashboard without --bin)
Verified: 2026-12-13 (tester, fix/f-630-and-guard-net @ hb-20261213-02) — arm 4 (VALIDATION, F-636 and F-630, tester round at hb-20261213-02) PASS on dev at e4a77cc: the suite's three F-630 checks pass; the tester's own sibling counts the CLI-path thunk across a process restart in three shapes (a timeout, an exit, a timeout with three calls in flight): resolved 1 with processStarts 2 in each, and resolved 3 on the unfixed tree, so it can fail; dashboard.mjs read: one cliArgv memo in the command context, used by live() and handed to every plan and pull transport, no second resolveCliArgv call. Not measured, as the Blind spots line says: a dashboard command with no --bin against a counting stand-in for npm

## F-629 — DEFERRED (past 0.63.5)
Reported: 2026-12-13 (builder)
Severity: polish — each timed-out read is sent once more and answers; no figure is wrong, a refresh runs about 36 s longer
Source: P-V verdict report (PR 88 comment), Noticed 4, hb-20261213-01; owner ruling 2026-12-13: Keep 4, measure later
What: At 4 calls in flight the server can time out the first tenant-wide reads of a refresh; the default stays 4 and is measured again
Repro: Production, a refresh of a saved dashboard at the default (4 calls in flight): in one of three refreshes on 2026-12-13 five report runs answered with the server's own The query has timed out at 35.8 to 37.7 s, the plan's four tenant-wide reads sent together (totals, count-clicks, count-bounces, uniques-month) and one pull uniques-month; each was tried once more and answered, no process ended, the figures reconciled. The two earlier refreshes drew none
Expected: Ruled by the owner 2026-12-13: keep the default of 4, no change in 0.63.3. Session L measures again on production over several refreshes: how often a timeout is drawn at 4, at 3 and with the four first reads one at a time, then proposes keep, the first reads one at a time, or a lower default. Check: a recorded ruling on that measurement. Owner: session L
Defer: 2026-12-14 (auto, release ceremony) - past 0.63.5. Why not now: OPEN polish at release. Reopen: next release ceremony.

## F-628 — DEFERRED (past 0.63.5)
Reported: 2026-12-13 (builder)
Severity: polish — clutter only: no call is made and the timestamped run id is never reused
Source: P-V verdict report (PR 88 comment), Noticed 3, hb-20261213-01
What: A plan or run refused for a bad overlap or route setting leaves an empty run directory behind
Repro: In a workspace: GS_SUPERADMIN_CLI_OVERLAP=5, then an engagement plan. It exits 1 naming the variable and the range, and .gs-superadmin/tmp/engagement/<timestamp>/ now holds run.json alone, because prepareRun runs before pullTransportFromEnv reads the settings
Expected: The settings are read before the run directory is made, so a refused value leaves the tmp folder as it was; or an owner WONTFIX. Owner: session L
Instance: 2026-12-13 (builder, release-wide code review, session R; verifier CONFIRMED) — two more paths than the repro names: the engine's account mode, and the dashboard (runAdapter and the account timeline), where prepareRun also runs before the settings are read; in a dashboard refresh that is after its locks are taken (released by the catch) and, on save, after the dashboard is saved, so the message reads saved, first refresh stopped. The fix reads both settings before prepareRun on every path.
Defer: 2026-12-14 (auto, release ceremony) - past 0.63.5. Why not now: OPEN polish at release. Reopen: next release ceremony.

## F-627 — DEFERRED (past 0.63.5)
Reported: 2026-12-13 (builder)
Severity: polish — the progress line is a little off on a first pull and on its last lines; the error on the minutes is on the long side and no figure in a report is touched
Source: P-V verdict report (PR 88 comment), Noticed 2 and 5, hb-20261213-01
What: What a plan prices before a pull is off from what the pull then makes: the call count reads low and, with no pace file, the minutes read long
Repro: Sandbox, no knowledge base, the judge's pull (--from 2025-12 --to 2026-11 --health): (a) the progress lines read of about 64 calls where 80 are made, so a late line read about 4 s left with about 25 s to go; a saved dashboard's production lines read of about 440 with 418 made; (b) the first line's left, priced from the fitted constants divided by the calls in flight, read about 1.3 times what the pass took at 4 in flight, about 2 times at 2 and about 2.4 times at 1
Expected: At the next change to the pull's pricing (sharedSecondsTable, the planned count given to progressLine): find which calls the planned count leaves out and count them, and re-fit or re-divide the constants so a first line is within about 1.5 times at every setting from 1 to 4; or an owner WONTFIX. Check: the judge's first and last progress lines against the seconds the pass took. Owner: session L
Instance: 2026-12-13 (builder, release-wide code review, session R) — three more of the same pricing change, for the same round: (1) a plan made while the route is undecided records estimate.atATime as the overlap asked for; if the pull then falls back, repriceEstimate keeps dividing later quotes by it (finder's reading). (2) A pace kept from pulls at 4 in flight holds each call's own length, which the server stretches under overlap; a later plan at 1 in flight is not divided and reads about 1.2 to 1.7 times long (finder's reading, from the measured table). (3) Verifier CONFIRMED: the plan's secondsEach and secondsBeyondCap for a health sample come from the divided table, while the snapshot's capped-samples caveat still quotes the serial constant, about 12 and 8 seconds each against about 3 and 2 at 4 in flight, for the same reads.
Defer: 2026-12-14 (auto, release ceremony) - past 0.63.5. Why not now: OPEN polish at release. Reopen: next release ceremony.

## F-626 — DEFERRED (past 0.63.5)
Reported: 2026-12-13 (builder)
Severity: polish — an instrument a recipe runs, never a gate; what ships is right
Source: P-V verdict report (PR 88 comment), Noticed 1, hb-20261213-01: arm 1 as banked read FAIL, its re-run PASS
What: The pull route judge counts a run's own retry as a difference between routes
Repro: node build/pull-route-judge.mjs --from 2025-12 --to 2026-11 --passes spawn,1,2,4 -- --health on a tenant where one call of the reference pass is retried once (a transient timeout): every later pass reads DIFFERS under honesty.calls.retried and the last line reads FAIL, with no fact differing; without --keep the retry's kind cannot be read afterwards
Expected: judged() sets a run's own conduct (honesty.calls.retried and whatever else counts attempts, not facts) beside the samples and reports it on its own line; a pass whose reference retried one call reads equal, a real fact difference still fails, and the retry's failure kind is printed without --keep. Owner: session L
Defer: 2026-12-14 (auto, release ceremony) - past 0.63.5. Why not now: OPEN polish at release. Reopen: next release ceremony.

## F-625 — DEFERRED (past 0.63.5)
Reported: 2026-12-13 (builder)
Severity: polish — the shipped behaviour is right as read and as run live; what is missing is a test that would notice it change
Source: session P's mutation sweep over scripts/engagement.mjs, 2026-12-13: three mutants predicted to survive, and did
What: Three behaviours of the engagement pull with calls in flight have no arm that can fail on them
Repro: Run node build/mutate.mjs over plugins/gs-superadmin/test/engagement.mjs with a mutant for each: (1) in fetchEngagement's account-timeline calls, drop the oneFailed test so the comparison reads go on after one failed; (2) in execute, take a call's share of the clock even when the transport holds one call at a time (the case of a run that falls back inside a batch); (3) in execute, drop the stop test at the top of the attempt loop (a call on its second attempt while another call has stopped the run). Each survives
Expected: An arm for each in the session that next changes the pull's lanes (the one that lets describes and Data Designs overlap, bus F-624), or an owner WONTFIX: (1) fail one comparison read of an account timeline and count the reads made after it; (2) a transport that drops to one call at a time inside a batch, and the progress line's price for a call made after the drop; (3) a timeout retried while a token death stops the run
Defer: 2026-12-14 (auto, release ceremony) - past 0.63.5. Why not now: OPEN polish at release. Reopen: next release ceremony.

## F-624 — DEFERRED (past 0.63.5)
Reported: 2026-12-12 (builder)
Severity: polish — nothing wrong is written; an ingest, a refresh and above all a Data Designs pass take longer than they need to
Source: session E of the one-process-describe program, 2026-12-12: the measurements of that plan's open items 5, 6 and 7 and the owner's rulings on each (the plan's R16, R17, R18); GitHub issue 12 is the public home of the first part
What: Describes and Data Design drilldowns still run one call at a time, a merge task's fields are each asked again, and repeat CLI starts on the old route pay the version check
Repro: Measured on one sandbox at CLI 1.0.14, one long-lived CLI process, every answer equal by fingerprint to its one-at-a-time answer, no failed call and no rate limit: eighty describes over five domains took 10.9 s one at a time, 5.6 s at two at once, 2.9 s at four and 1.5 s at eight; the recorded calls of three Data Designs took 120.7 s one at a time, 59.5 s at two, 29.5 s at four and 17.9 s at eight. Of those recorded calls nine in ten were one field's detail; in a seven-task design about two thirds of the field calls were on merge tasks, each naming a source task and repeating that task's field (a renamed display name is in the merge task's own answer; a changed output alias is not). A CLI start spends about 0.35 s on its version check
Expected: Owner rulings 2026-12-12, one session after the release that ships the one-process route, ideally the following release: (1) describe-batch lets its describes and designer drilldowns overlap on the one process, keeping doc and mark order and restating the designer mode's rewrite-after-every-call guarantee, with a rule for a timeout while other calls are in flight; (2) the designer mode skips the per-field calls of a merge task by default and says so where a user reads it (a merge's fields lose the detail only the per-field call gives, measured: the output alias when a merge changes it), with an option to document a design in full and its time cost named; fetch, union, transform and pivot tasks keep asking field by field (a merge adds no field, a union or transform can); first record a design with a union and a transform, and ask the owner at kickoff how a merge's fields appear in the dependency report; (3) --skip-version-check on repeat CLI starts only, the first start of a run keeping the check, which is the one thing that stops an outdated CLI
Defer: 2026-12-12 (builder) - past 0.63.2. Why not now: Owner rulings 2026-12-12 (Bradley): overlap is built before the cut for the engagement pull only, where its gain is; overlap for describes and Data Designs, the merge shortcut and the version-check flag come after this release, so the release is not held for the larger change to the describe loop the last verdict round passed. Reopen: the session after the release that ships the one-process route (its kickoff is written in the program's session prompts; ideally the following release, the owner's words); the release ceremony re-opens it if a later version is cut first, and a session that bumps the version before the cut re-stamps this deferral to its own version on the owner's standing ruling.
Reopened: 2026-12-13 (builder) — Opened for one step only, to move the deferral from 0.63.2 to 0.63.3 (session P bumped the version before the cut): nothing about the finding or its ruling changed, and it is deferred again in the same commit
Defer: 2026-12-13 (builder) - past 0.63.3. Why not now: re-stamped at the bump on the owner's standing ruling of 2026-12-12 (R14; R16, R17, R18). The engagement pull's overlap, the first part of what this finding once covered, shipped in 0.63.3 (session P): what stays deferred is overlap for describes and Data Designs, the merge-task shortcut and the version-check flag. Reopen: the session after the release that ships the one-process route (its kickoff is written in the program's session prompts; ideally the following release, the owner's words); the release ceremony re-opens it if a later version is cut first, and a session that bumps the version before the cut re-stamps this deferral to its own version on the owner's standing ruling.
Reopened: 2026-12-13 (builder) — Re-stamp only: the fix round for F-630 and F-636 moved the plugin to 0.63.4, so the deferral is written again past that version; nothing about the finding changed
Defer: 2026-12-13 (builder) - past 0.63.4. Why not now: Deferred past 0.63.4, as it was past 0.63.3: overlap for describes and Data Designs, the merge-task shortcut and the version-check flag are one later round (owner rulings R16 to R18, 2026-12-12). Reopen: session L, after the release.
Reopened: 2026-12-14 (builder) — Re-stamp only: the second round on F-636 moved the plugin to 0.63.5, so the deferral is written again past that version; nothing about the finding changed
Defer: 2026-12-14 (builder) - past 0.63.5. Why not now: Deferred past 0.63.5, as it was past 0.63.4: the run-date snapshot and the schedule capture are one later round (owner ruling R14, 2026-12-12). Reopen: session S, after the release.

## F-623 — DEFERRED (past 0.63.5)
Reported: 2026-12-12 (builder)
Severity: polish — nothing written is wrong; a doc's last-run and next-run values are a past read with no label, as they have always been, and a session may quote them as current
Source: F-614 requirement 2 (owner ruling 2026-12-11), split off by the owner's ruling of 2026-12-12 in session E of the one-process-describe program
What: A rule doc's run dates carry no label saying when they were read, and the knowledge base captures no schedule, so a session cannot say when a rule was due to run
Repro: Open a rules-engine doc of a workspace: the describe payload holds lastRunDate, lastRunResult and nextScheduledRun as raw values with no read date beside them and no frequency or cron anywhere. The CLI has a read-only command for a rule's schedules (re r schedules --id; kind, cron, time zone, start and end, whether the rule is part of a chain) that no plugin script calls: the deprecate skill records that it returned an empty list for every rule tested at CLI 1.0.9; at CLI 1.0.14 it returned a full time-based schedule for a scheduled sandbox rule (2026-12-12, one rule, one sandbox; not tried on a production tenant)
Expected: Owner ruling 2026-12-12, one enhancement, built once: (1) capture each rule's schedule into the knowledge base with the schedules read, first step one production read to see what it returns there; (2) a structured snapshot in the doc: the run dates in readable form with the day they were read; (3) the operating model: asked when a rule last ran or runs next, a session says what is on file with its read date, says when the rule was due from the schedule, then offers a tenant read because the recorded dates are almost certainly out of date; (4) a change in a rule's schedule counts as an edit once the schedule is captured, tracked beside the rule's fingerprint and not inside it, so adding it does not re-document every rule again. A rule that runs only through a chain may have no schedule of its own: the chain's schedule needs the same treatment
Defer: 2026-12-12 (builder) - past 0.63.2. Why not now: Owner ruling 2026-12-12 (Bradley): the fingerprint half of F-614 is built now and this half is deferred as a later enhancement, built once together with the schedule capture, because labelling the run dates alone would be reworked as soon as the schedule is on file. Until then a rule doc's run dates read as they always have; the refresh skill says they are as old as the doc. Reopen: the schedule-capture round (its kickoff is written in the program's session prompts), which starts with one production read of the rule schedules command; the release ceremony re-opens it if that round has not run, and a session that bumps the version before the cut re-stamps this deferral to its own version on the owner's standing ruling.
Noted: 2026-12-12 (builder) — From the code review of F-614's fix (two cold finders, independently): a rule that only ran is now skipped, and the skip re-marks the entry documented, so the manifest's last_verified moves to today while the doc keeps the run dates it was written with. Three places tell a session to trust or cite a doc by last_verified and say nothing of run dates: the operating-model template's Freshness passage and its Cite sources rule, the change-request skill's "KB as of" label, and the audit skill. The refresh skill now says the run dates date from the doc's own captured line and never from last_verified; the other three are this finding's to change, with the snapshot.
Reopened: 2026-12-13 (builder) — Opened for one step only, to move the deferral from 0.63.2 to 0.63.3 (session P bumped the version before the cut): nothing about the finding or its ruling changed, and it is deferred again in the same commit
Defer: 2026-12-13 (builder) - past 0.63.3. Why not now: re-stamped at the bump on the owner's standing ruling of 2026-12-12 (R14; R16, R17, R18). Reopen: the schedule-capture round (its kickoff is written in the program's session prompts), which starts with one production read of the rule schedules command; the release ceremony re-opens it if that round has not run, and a session that bumps the version before the cut re-stamps this deferral to its own version on the owner's standing ruling.
Reopened: 2026-12-13 (builder) — Re-stamp only: the fix round for F-630 and F-636 moved the plugin to 0.63.4, so the deferral is written again past that version; nothing about the finding changed
Defer: 2026-12-13 (builder) - past 0.63.4. Why not now: Deferred past 0.63.4, as it was past 0.63.3: the run-date snapshot and the schedule capture are one later round (owner rulings R14, 2026-12-12). Reopen: session S, after the release.
Reopened: 2026-12-14 (builder) — Re-stamp only: the second round on F-636 moved the plugin to 0.63.5, so the deferral is written again past that version; nothing about the finding changed
Defer: 2026-12-14 (builder) - past 0.63.5. Why not now: Deferred past 0.63.5, as it was past 0.63.4: overlap for describes and Data Designs, the merge-task shortcut and the version-check flag are one later round (owner rulings R16 to R18, 2026-12-12). Reopen: session L, after the release.

## F-622 — DEFERRED (past 0.63.5)
Reported: 2026-12-12 (builder)
Severity: polish — no wrong data; one field name is derived again per refresh, a few seconds of session work
Source: G-V Noticed item 1 @ hb-20261212-01; F-613's stated limit (an empty list records nothing). Owner, 2026-12-12: log it as polish, not ruled yet, he may WONTFIX it later
What: A refresh whose list for a domain is empty records no name field, so the next refresh derives it again (rules-engine on a tenant with no rule edited in the 2-day window; an empty journey-surveys list)
Repro: On a workspace whose rules-engine stamp carries no nameField, run refresh while no rule was edited in the last 2 days, then manifest.mjs report: the rules-engine entry of domains_indexed still has no nameField, and the next refresh derives ruleName again
Expected: Refresh records the name field for an empty list in some checked way (for example from the last full list or a one-row read), never unchecked as the round's code review refused; or an owner WONTFIX as a stated limit. No ruling yet: the owner asked not to decide now
Defer: 2026-12-14 (auto, release ceremony) - past 0.63.5. Why not now: OPEN polish at release. Reopen: next release ceremony.

## F-621 — WONTFIX
Reported: 2026-12-12 (builder)
Severity: polish — the guard asks where it could stay silent, and never the other way; the same on dev's hook, so not from this round
Source: G-V Noticed item 4 @ hb-20261212-01 (the tester's verdict report on PR 86)
What: The guard's variable-subcommand coaching fires on a heredoc body that is only data for cat, and the excerpt it quotes is cut mid-token
Repro: In a workspace, send the hook a Bash payload whose command is cat with a heredoc, the body holding a line that names gs-admin with the subcommand in a variable (for example a JSON probe payload). The ask quotes an excerpt that ends inside a token
Expected: Either the quoted excerpt is a whole command as the guard read it, or an owner WONTFIX: a heredoc body can be a script, so asking is the safe side and silence is not the goal
Ruling: 2026-12-12 (builder) — Owner ruling 2026-12-12 (Bradley), asked by session E because the finding had a trigger for an owner and no guard round is planned; of three options (WONTFIX, fix the excerpt in the pre-cut pull session, defer to the after-release session) he chose WONTFIX: asking on a heredoc body is the safe side (a body can be a script), the case is rare, the released hook already behaves this way, and the guard is not touched again before the cut. Known and accepted: in that case the prompt quotes an excerpt cut mid-word

## F-620 — VERIFIED
Reported: 2026-12-12 (builder)
Severity: polish — no shipped skill line repeats a flag; a caller who does is told it worked, as F-608 was for manifest.mjs
Source: F-608 fix, session G (2026-12-12): the class remainder outside manifest.mjs
What: The shared option reader takes a flag first occurrence and drops a repeat in silence, in every plugin script that reads its flags through makeCliHelpers
Repro: Read doc-lib.mjs makeCliHelpers opt: argv.indexOf(name). Then run any script that uses it with one valued flag given twice, for example describe-batch.mjs with --limit 1 --limit 5 and --limit 0 semantics in mind: the first value is used and nothing says so
Expected: One home for the rule: the refusal moves into makeCliHelpers (with the free-text exemption manifest.mjs has), manifest.mjs drops its own copy, and every script inherits it; or an owner WONTFIX. Not built in session G because doc-lib.mjs was session E file that round
Found: 2026-12-12 (tester, session G-V, role inversion on the owner's instruction; left OPEN under its kickoff's stop rule: not small, a script needs a redesign to accept it). No code changed. Census, read before any edit: makeCliHelpers is called by 18 plugin scripts (capture, dashboard, dashboard-groups, dashboard-page, dashboard-spec, describe-batch, domain-candidates, engagement, engagement-report, er-count, er-gaps, jo-report, journal, manifest, power-list-gaps, relationships-build, scaffold, tenant-deps) and build/defect-classes.mjs. (1) The blocker: jo-report.mjs builds its bag at MODULE TOP LEVEL (export const { fail } = makeCliHelpers("jo-report.mjs", process.argv.slice(2))) and 8 scripts import it (engagement, engagement-report, power-list-gaps, tenant-deps, jo-report-audit-active, -deps, -program, -search). A refusal at construction runs in every importer process, over the importer argv, with jo-report exemptions: engagement --internal-domain a --internal-domain b would be refused by jo-report bag. Accepting the rule needs that shared fail made argv-free (or built lazily): a redesign of an export eight scripts use. (2) The rule already has a second home: parseFlags (jo-report.mjs, the report family and tenant-deps) refuses a non-repeatable flag given twice with its own wording (given twice (not repeatable)); doc-lib T-8 (FROZEN, B5 P1) records the two argv families as deliberately parallel (DS-34 deferred consolidation), and makeCliHelpers signature is that frozen typedef, so exemption options change it. (3) Flags MEANT to repeat, each read by the script own reader, each needing its name exempted in that script call: dashboard all() --account-field --internal-domain --test-account; dashboard-spec all() --set --answered; engagement all() --account-field --account-list --expected-reason --internal-domain --name --test-account --unsubscribe-link; journal optAll() --asset; jo-report parseFlags repeatable (query name object field live-list; index mode live-list; deps mode its own list); tenant-deps parseFlags repeatable (object field connection live-deps). capture cuts its argv at the bare -- before the call, so the child command is never scanned. (4) The light alternative, the refusal inside opt() alone, needs no exemption list but drops a behaviour manifest-ops holds (a repeated boolean, --partial --partial, is refused: booleans never pass through opt()). Proposed for the builder: one design decision first, then the move: (a) jo-report shared fail without argv, (b) makeCliHelpers gains the exemptions (repeatable, free text, a per-flag hint such as manifest --key to --keys-file) as a T-8 change, (c) whether parseFlags refusal folds into the same home (DS-34). doc-lib.mjs is session E file on fix/f-614-run-dates, so this lands after E or with it. F-608 unaffected: its mechanism did not move, so arm 5 stands as measured.
Corrected: 2026-12-12 (tester, same session) — the Found note above was wrong to stop. Its blocker (1) is one line: jo-report.mjs's top-level bag takes fail alone, which reads no argv, so it is built with none; (2) and (3) are what the Expected line and the kickoff asked for (the exemptions in each script's call, the T-8 change). Bradley asked why it was not fixed and ruled it fixed; the fix and its Fix note follow. The census in (3) and the capture finding stand and are the fix's input.
Fix: 2026-12-12 (tester) — Role inversion (Bradley, 2026-12-12: fix it in G-V, LAST; the builder session G gives the verdict). The class: a flag read through the shared option reader and given twice kept its first value in silence, in every script that reads its flags through makeCliHelpers. One home: the refusal moved into makeCliHelpers (doc-lib.mjs, that function and its T-8 doc comment only), made when the bag is made, before the script does anything, booleans included; makeCliHelpers takes an optional third argument, repeatable, freeText and repeatHints. manifest.mjs dropped its copy and declares --error and --reason as free text and the --key hint (count of hand-written copies of the rule: one shared, none in scripts; parseFlags keeps the report family own refusal, DS-34). Census before any edit: 18 scripts call it. Flags meant to repeat, exempted by name in each call, never by weakening the rule: dashboard --internal-domain --test-account --account-field; dashboard-spec --set --answered; engagement --account-field --account-list --expected-reason --internal-domain --name --test-account --unsubscribe-link; journal --asset; tenant-deps its parseFlags list, named once for both readers. jo-report.mjs bag is built with no argv: it carries fail alone and is built at import in eight importers. capture cuts its argv at the bare -- before the call. Judge: the census arm in test/doc-lib-fixtures.mjs, through each of the 17 callers REAL process: each refuses a control repeat under its own name, and none refuses a flag its own usage text marks repeatable (the usage text, not the declarations, is the source). Tests: direct arms for every clause in doc-lib-fixtures; describe-batch refuses the F-620 repro (--limit 1 --limit 5) through its process before any selection; manifest-ops unchanged and green. Mutation, predictions written first (node build/mutate.mjs): 15 of 15 as predicted against doc-lib-fixtures (9 on the rule, 6 on the declarations including the argv-free jo-report bag) and 4 of 4 against manifest-ops (one predicted SURVIVE: no arm hands --reason a flag-like value). npm run typecheck green; bundle rebuilt, no drift; node build/run-battery.mjs PASS 58/58 on 7c591cf, 34m42s. F-608 arm 5 re-run on the final tree: PASS. Session E: doc-lib.mjs is its file on fix/f-614-run-dates; this hunk is makeCliHelpers and its T-8 comment alone, and E meets it at its catch-up. Pick-up: none (scripts run through the workspace link).
Verified: 2026-12-12 (builder, fix/f-610-guard-and-polish @ hb-20261212-01) — Verdict by the other role (builder, session G; the tester fixed it by role inversion). Pass bar, stated first: the bus repro is refused before any work; a repeat is refused in callers the fixer's control did not have to name, booleans and a repeat standing last included; no flag a script reads more than once is refused, in the bag's own callers and in the eight importers of jo-report's bag; manifest's free-text and one-value-to-two-flags behaviours hold. Measured with 22 rows of the builder's own through each script's real process in an empty folder: 11 refused with exit 1 and the wording '--limit is given more than once' (describe-batch --limit 1 --limit 5, --dry-run twice, er-count repeat last, scaffold, relationships-build, domain-candidates, dashboard, engagement, journal, capture's own --out, manifest --key with the --keys-file hint); 11 not refused (engagement --internal-domain and --name twice, dashboard account --test-account twice, dashboard-spec --set and --answered twice, journal --asset twice, tenant-deps --object and --field twice, jo-report search --query twice and deps --object twice, capture's child command repeating a flag after the bare --, manifest --error --status, one value to two flags, single flags). Read of the diff: one copy of the rule, in makeCliHelpers; manifest.mjs holds none; the hunk in doc-lib.mjs is that function and its comment alone. Suites on 1f2a28b: doc-lib-fixtures 351 pass, manifest-ops pass, describe-batch pass. Not re-run by the builder: the battery (the tester's 58/58 on 7c591cf stands; CI on the head was pending at this verdict)

## F-619 — VERIFIED
Reported: 2026-12-12 (builder)
Severity: polish — nothing wrong is written; the cost is a slower refresh nobody can explain, and a VALIDATION arm that cannot see the route
Source: session B3 of the one-process-describe program, after its handoff commit (2026-12-10); logged by session G
What: dashboard.mjs refresh keeps only the counts from its describe-batch child, so a refresh whose re-documentation fell back to one CLI start per describe reads the same as one that did not, only slower
Repro: Run dashboard.mjs refresh on a dashboard with programs behind, once with GS_SUPERADMIN_CLI_ROUTE=spawn and once without; compare the refresh summary's re-documentation block: both show the same counts and neither names the route
Expected: The refresh summary's re-documentation block carries cliRoute (asked, ran) and the fallback's reason when there was one, and VALIDATION arm 6 reads the route from it instead of calling it blind
Fix: 2026-12-12 (builder) — dashboard.mjs refresh hands on each describe-batch child cliRoute, as the child printed it, in the summary re-documentation block: redocumented.cliRoute.programs and .templates (a step that ran no child has no key). The email-engagement skill says once, after the report block, when either fell back, with the reason. test/dashboard.mjs holds it on the one case a user could not tell from the counts: the suite stand-in CLI has no stdio server, so both children ask for the process, fall back and say why. VALIDATION arm 6 (One-process describe route) reads the route from the summary where it said Blind. Pick-up: /reload-plugins for the skill; scripts through the workspace link.
Verified: 2026-12-12 (tester, fix/f-610-guard-and-polish @ hb-20261212-01) — Verified from the suite and the reworded arm, no live arm (a refresh needs production). scripts/dashboard.mjs hands each describe-batch child cliRoute on verbatim under redocumented.cliRoute.programs and .templates; node test/dashboard.mjs on this tree: all 198 checks passed, among them PASS F-619 (asked for the process, ran one CLI start per describe, and says why, programs and templates). VALIDATION One-process describe route arm 6 now reads the route from redocumented.cliRoute (ran process, fellBack false; or fellBack true with fallbackWhy). The default-route value stays session C live arm. @ hb-20261212-01

## F-618 — VERIFIED
Reported: 2026-12-11 (builder)
Severity: polish — a build-lane instrument, never a gate; the route is in each describe-batch summary, so the cost is a second read
Source: tester Noticed line hb-20261210-01 (VALIDATION, tester round @ hb-20261210-01, second sitting) item 4
What: route-judge --full prints no column for the route each row ran, so a rollback or fallback run reads the same as a process run in its table
Repro: GS_SUPERADMIN_CLI_ROUTE=spawn node build/route-judge.mjs --manifest <a workspace manifest> --full --domains <one small domain>: the table shows pace and Fell back, not ran
Expected: The --full table prints cliRoute.ran per row
Fix: 2026-12-12 (builder) — route-judge --full prints a Ran column: every cliRoute.ran the domain summaries reported, in first-seen order (none for a run that made no call), and the row JSON carries it as ran. Not run live by the builder (no tenant this round): banked as arm 7 of this round in VALIDATION. Pick-up: none (a build-lane instrument).
Verified: 2026-12-12 (tester, fix/f-610-guard-and-polish @ hb-20261212-01) — Arm 7 on the sandbox from the worktree: route-judge --full --domains scorecard with GS_SUPERADMIN_CLI_ROUTE=spawn, then without it. Both tables carry a Ran column; the first row reads spawn (0 process starts, row JSON ran spawn), the second reads process (1 process start, row JSON ran process); Fell back 0, complete, pass on both. @ hb-20261212-01

## F-617 — VERIFIED
Reported: 2026-12-11 (builder)
Severity: polish — the run is resumable and nothing wrong is written; a foreground run is killed mid-way and the session has to notice and re-invoke
Source: tester Noticed line hb-20261210-01 (VALIDATION, tester round @ hb-20261210-01, second sitting) item 3
What: email-report step 4c item 3 runs one describe-batch invocation for the whole program budget, which can run past the two-minute shell timeout
Repro: Walk /gs-superadmin:email-report to step 4c item 3 on a knowledge base with a few hundred programs to gap-fill and time the one invocation. Measured: 251 s
Expected: Item 3 sizes its invocations as setup's batch execution does (about 100 describes each, read cliRoute, smaller after a fallback), or says to run it in the background
Fix: 2026-12-12 (builder) — email-report step 4c states one chunk rule for every describe-batch line of items 3 to 6: 100 describes an invocation, or what is left of that item budget; the line is run again until the item budget is spent or the summary says there is no more; cliRoute is read in each summary and 25 replaces 100 after a fallback or on the spawn route; a cut-off invocation is run again at 25. The fences of items 3, 5 and 6 carry the chunk placeholder (the review found 5 and 6 still carrying the whole budget). Sizing canon: setup Phase 5, Batch execution; this is a paraphrase with a pointer. Pick-up: /reload-plugins.
Verified: 2026-12-12 (tester, fix/f-610-guard-and-polish @ hb-20261212-01) — Walk of email-report on the sandbox (reads only), invoked by the tester with --budget 150. At the workspace 14-day TTL step 4a reported total 0, so 4a was re-run with a 1-day TTL (owner rule: production only if no good measurement otherwise; the TTL picks which programs 4a lists, 4c runs unchanged): 1086 stale, program budget 150. Item 3 by the chunk rule: two invocations, --limit 100 (26 s, documented 100, moreRemaining true) then --limit 50 (14 s, documented 50, moreRemaining false); cliRoute read in each summary, ran process, fellBack false; no line above 100, nothing cut off by the shell timeout. @ hb-20261212-01

## F-616 — VERIFIED
Reported: 2026-12-11 (builder)
Severity: polish — the guard asks as designed and the desktop card shows the reason; the gap is the app's card, and the cost is an approval given from a phone without seeing the tenant
Source: tester Noticed line hb-20261210-01 (VALIDATION, tester round @ hb-20261210-01, second sitting) item 1
What: The guard's reason text (the mutating command, read-only by default, the tenant and its production flag) is not shown in the mobile app's approval card, and nothing the user reads about the guard says so
Repro: Drive a desktop session from the Claude mobile app, run a mutating gs-admin command in a workspace, read the approval card on the phone: it shows the tool description and the raw command only
Expected: The operating model's Read-only by default passage and the plugin README's guard account say that a remote approval card may not show the reason, and to read the command and the active tenant before approving; or an owner WONTFIX
Fix: 2026-12-12 (builder) — One sentence in the operating model Read-only by default passage (before a write, say which command will run and which tenant is active, because an approval card shown somewhere other than the desktop session may show the command without the guard reason) and one in the plugin README guard account (read the command and check the active tenant before approving there). The card itself is the app; nothing in the plugin can put the reason on it. Pick-up: the operating model is a template: a workspace takes the new text at its next /gs-superadmin:setup or scaffold refresh.
Verified: 2026-12-12 (tester, fix/f-610-guard-and-polish @ hb-20261212-01) — Read, not run. plugins/gs-superadmin/README.md 591-594 (How the plugin protects your tenant): An approval card shown somewhere other than the desktop session (the mobile app driving it, for one) may show the command without this reason, so read the command and check the active tenant before approving there. templates/operating-model.md 127-131 under Read-only by default: the same card sentence, without the guard reason, so before a write say which command will run and which tenant is active, and the user reads both before approving. @ hb-20261212-01

## F-615 — VERIFIED
Reported: 2026-12-10 (builder)
Severity: polish — not reachable at the pinned CLI as far as measured: the server reports an expired token as a tool error and was not seen printing the re-login sentence while still answering; if it did, the run would stop and ask for a login that is not needed, and nothing wrong would be written
Source: code review of the one-process branch, 2026-12-10 (cold finder, line scan; plausible, not reproduced)
What: On the process route a failed call from a process that DIED carries the process's whole stderr tail, so a re-login sentence it printed earlier could make a later unrelated crash read as a dead token (abort reason auth)
Repro: Read doc-lib.mjs processCall: a dead process's failed result takes stderr from the client's errTail, the last 2,000 characters since the process started; describe-batch's isAuthDeath reads that field. Against the fake: a server that writes the re-login sentence to stderr on an answered call and exits on a later one (the fake does not write stderr for answered tool calls today).
Expected: The classifiers see only what the process wrote for the failing call, or a dead process's stderr is not classified as an auth death at all. A per-call reset alone is racy (a warning written with one answer can arrive after the next call began), so decide the model first. Proposed: DEFERRED past the release this branch ships in, reopened by the next change to the transport's process handling, unless a CLI release starts printing that sentence as a warning in server mode.
Defer: 2026-12-11 (builder) - past 0.63.0. Why not now: not reachable at the pinned CLI as far as measured (an expired token arrives as a tool error, and the server was not seen printing the re-login sentence while still answering); the fix needs a model decision first (a per-call reset of the stderr tail is racy) and nothing wrong is written meanwhile. Decided by the landing builder as proposed in the section's Expected line. Reopen: the next change to the transport's process route, or session F's fortress checks reading the abort reasons.
Reopened: 2026-12-12 (builder) — Reopened by session E (2026-12-12): the release will be cut above 0.63.0, so the gate would re-open it. Owner ruling 2026-12-12 (Bradley), of three options (fix in this round, fix in the pull session, defer past the release): it is fixed in the pre-cut session that moves the engagement pull to the long-lived process and lets its calls overlap, because that session changes the transport's process handling (this section's own reopen trigger) and overlapping calls force the rule this fix needs first: which error text belongs to which call. Not fixed in session E's round; carried OPEN to that session by name
Fix: 2026-12-13 (builder) — Fixed in session P's round, as the owner ruled (2026-12-12), with the engagement pull's move to the long-lived process (plugin 0.63.3). The class: text a CLI process wrote about no call in particular reaching the field every classifier reads. The model, in doc-lib.mjs's transport header: a result's stderr carries only text about THAT call: a CLI start's stderr; a tool error's message; and, for a process that has answered nothing yet (a failed handshake, or a death before its first tool answer), what it wrote, since only its start and the calls that met it can be meant. A process that dies after it has answered a tool call fails its calls with an empty stderr and its last words in a new result field, processStderr, for a person; the reason line (why) still ends with the last 300 characters. So the bus repro holds: the re-login sentence written beside an answered call, then an exit on a later call, is a crash and not an auth death. The line between the two cases moved once in the round: the first build kept every death after the handshake apart, and the code review (two cold finders, independently) showed that a server which exits on its first call with the re-login sentence would then never abort a describe-batch run as auth; such a process has answered nothing and its words stay classified. Sibling the bus did not list, run against the fix without another line of code: the same crash through the engagement pull's own adapter and classifier (classifyFailure reads other, never auth-expired), and a tool error that IS the re-login sentence still reads auth-expired on both routes. With calls in flight side by side the rule needs no per-call bookkeeping, which is why it was decided before the overlap was built. Rules counted: one statement, in the transport header; no classifier changed; describe-batch records why, as before. Tests: test/cli-transport.mjs, the F-615 arms (the bus repro; the fresh process that exits on its first call; the pull's adapter; the process that never finishes starting). Mutation, predictions written before each run (node build/mutate.mjs on an exported tree): the transport's decision points 20 of 20 as predicted on the first build (18 killed, 2 predicted survivors: an equivalent type test, and a gap no arm reaches), then 6 of 6 killed as predicted on the review fixes, the first file re-run on the final code with 19 as predicted and 1 not applied (its line was rewritten by a review fix and is covered by two of the six); the pull's, 24 run with 23 as predicted and one predicted KILL that survived (the one-after-another family list, which the plan arm could not see: an arm over the price table was added and the mutant re-run, killed); the dashboard's, 5 run with 4 as predicted and one predicted KILL that survived (a plan's record of its calls in flight, read through the same missing field by the suite's own oracle: an assertion was added and the mutant re-run, killed). The rest of the round is not this finding's: VALIDATION, the section on the engagement pull on the long-lived process, holds its measurements and arms. Pick-up: scripts run through the workspace link; /reload-plugins for the two skills.
Judge: the stand-in CLI's own switch for the bus repro (the re-login sentence on stderr beside an answered call, an exit on a later one), read through the shared classifier isAuthDeath and through the pull's classifyFailure, neither of which the fix touches; and the mutation sweep over the rule's own lines, predictions first, with every mismatch reported and closed by an arm
Verified: 2026-12-13 (tester, feat/pull-on-process @ hb-20261213-01) — re-verification, no tenant: node plugins/gs-superadmin/test/cli-transport.mjs exit 0, 107 PASS 0 FAIL, its seven F-615 checks read (the bus repro WARN_ON=2 EXIT_ON=3: crashed stderr empty, isAuthDeath false, processStderr holds the sentence; the fresh process exiting on its first call with the sentence still isAuthDeath true; the pull adapter classifyFailure other, a tool-error sentence auth-expired). Tester-built sibling against the same stand-in, not in the builder's list: the sentence beside TWO answered calls (WARN_ON=2,3), two clean answers, exit on call 6: call 6 ok false, why 'the CLI process exited (3)', stderr empty, isAuthDeath false, processStderr holds the sentence twice and the crash line; call 7 restarted clean; resent 0; no product code changed (git status clean). Full record: VALIDATION, Tester round at hb-20261213-01, arm 3

## F-614 — VERIFIED
Reported: 2026-12-10 (builder)
Severity: polish — the rewritten doc is correct (it shows the new run date); the cost is doc churn on every refresh for every scheduled rule, which is what --if-changed exists to avoid
Source: builder first light of the one-process route, 2026-12-10 (VALIDATION, One-process describe route)
What: describe-batch --if-changed re-documents a rule whose only change is that it ran: the rule describe carries lastRunDate and nextScheduledRun, and the fingerprint counts them
Repro: Describe 100 rules of a sandbox twice an hour apart through describe-batch into two scratch copies and compare fingerprints. Measured: 99 of 100 equal; the one that differed differed in two doc lines only, lastRunDate and nextScheduledRun. Not measured: how many rules of a tenant run between two refreshes, and whether other domains carry run clocks (one of 100 objects also differed over the hour; its lines were not read).
Expected: An owner ruling first: either run clocks are content (the doc shows them, so a rewrite is right, and this is WONTFIX), or they join the fields the fingerprint leaves out, at their exact paths. The second changes a frozen fingerprint definition and re-documents every rule once, so it ships with a CHANGELOG line. Until ruled, nothing is wrong in what is written.
Defer: 2026-12-11 (builder) - past 0.63.0. Why not now: Owner ruling 2026-12-11 (Bradley), two requirements. (1) A rule whose only difference is its run dates is NOT changed: it is not reported as changed and does not count toward the changed list. (2) A run date is never presented as more current than it is: the dates stay in the doc because they are pertinent, a refresh still brings them up to date, and between refreshes they read as a snapshot with the date they were read, so a session asked when a rule last ran quotes that date or reads it live. Why not now: this touches the fingerprint, the change report, the doc layout and the operating model's wording, more than two excluded paths, and the branch has just passed its verdict; it gets its own build and tester round. Reopen: the round that builds the fix: after the cleanup round's production refresh has measured how many rules a refresh rewrites only because they ran.
Reopened: 2026-12-12 (builder) — Reopened by session E on R13 (2026-12-12): built before the release cut so its one-time re-document ships with F-611's. Owner ruling 2026-12-12 (Bradley) splits it: this round builds requirement 1 only (a rule whose only difference is its run dates is not changed); requirement 2 (how run dates read in a doc and in the operating model) is not built here and moves to a new finding with the capture of each rule's schedule, logged this round. The production measurement the Defer line waited for is replaced by a sandbox measurement in this round (R13).
Fix: 2026-12-12 (builder) — Requirement 1 only, on the owner's ruling of 2026-12-12 (requirement 2 is F-623). The class: a value in a describe that moves when the asset RUNS, not when it is edited, read by the fingerprint as a change. The fix: doc-lib's canonicalFingerprint leaves out a rule's lastRunDate and nextScheduledRun at their exact measured path under data.ruleDetails, in a third table beside the per-call ones (RUN_DATE_IGNORED), under the same path-scoped rule F-611 set: the same names at any other depth, in a list, under another parent, or directly under data (where a rule chain carries them) still count, and so does lastRunResult beside them (a rule whose runs start failing is re-documented: a result is not a date; delegated reading of the ruling's run dates). describe-batch needed no change: a rule that only ran now takes the existing skip, so it is not re-documented and is named in unchangedKeys. This changes the frozen fingerprint definition: every rule re-documents once on its first --if-changed run; no other domain's fingerprint moves (the five earlier golden digests are unchanged, two are added for the rule shape). Where the fact lives: one table, read by the one fingerprint function; no second copy. Measured on a sandbox at CLI 1.0.14, replacing the production measurement the Defer line waited for: of the several hundred rules documented two days earlier, exactly one differed in content, and it differed in those two values and nothing else; under the new definition it reads unchanged, and over every captured rule payload the definition moves each rule's fingerprint and no other domain's. Thin on volume, by the tenant's nature: only a handful of that sandbox's rules have ever run and one is scheduled, so how many rules a production refresh rewrites for run dates alone is not measured (the production docs on file show a next scheduled run on about one rule in twenty). Other domains: two snapshots of every describable domain a few minutes apart differed nowhere, which says nothing about run clocks; a rule chain, a connector chain and a connector job carry run-flavoured fields by name and none was seen differing, so none is left out (a stated limit, measured only when an asset of that kind runs between two reads). Sibling case the fix was run against beyond the repro: a rule that never ran, then ran once (it re-documents, through lastRunResult, and from then on run dates alone do not). Tests: test/doc-lib-fixtures.mjs (the ignore, the result, an edit, eight off-path look-alikes, the other keys of ruleDetails, the goldens) and test/describe-batch.mjs on both routes through the fake's new FAKE_RULE_RUNS switch, which answers in the captured rule shape (not re-documented, listed unchanged, doc untouched, fingerprint kept; a changed result and an edit each re-document). Mutation, predictions written before each run (node build/mutate.mjs): 10 of 10 as predicted against doc-lib-fixtures (9 killed, 1 survived as predicted: the table read as a set) and 6 of 6 killed against describe-batch. The F-611 judge on the fixed tree, exported, same sandbox: exit 0, every sampled domain n/n, n/n. Docs: CHANGELOG 0.63.2 (every rule re-documents once), the refresh skill's --if-changed passage, MAINTAINERS (what the judge cannot see and how a run date is measured). Pick-up: /reload-plugins for the skill; scripts through the workspace link
Judge: Independent of the builder's list: (1) the tenant: an old and a new describe of the same rule, captured from a sandbox and compared path by path by a scratch differ that does not import the table, named the two paths; (2) build/fingerprint-judge.mjs on a live sandbox, every domain n/n, n/n on the fixed tree; (3) the tester's live arm: a rule that ran between two describe-batch --if-changed passes is skipped and listed unchanged, and an edited rule is not
Verified: 2026-12-13 (tester, fix/f-614-run-dates @ hb-20261212-02) — requirement 1 measured live on the sandbox, CLI 1.0.14: arm 1, a rule whose only difference from its doc was its two run dates, was skipped by this tree (documented 0, skippedUnchanged 1, key in unchangedKeys, doc sha256 unchanged) and rewritten by dev's tree (documented 1); arm 2, rules-engine first run documented 20 and skipped 0, second skipped the same 20; journey skipped 20 of 20 both runs; arm 3, fingerprint-judge rules-engine and rules-engine-chains exit 0, 5/5 and 5/5 each; refresh walk passed. Full record: VALIDATION, Tester round @ hb-20261212-02 @ hb-20261212-02

## F-613 — VERIFIED
Reported: 2026-12-09 (tester)
Severity: polish — each session re-derives up to 19 name fields; a wrong one is refused (F-421) or backfills a wrong label; what ships is correct when the session guesses right
Source: tester Noticed line hb-20261209-01 item 2 (VALIDATION, F-611 tester round)
What: refresh step 3's upserts take --name-field, but domains_indexed records no name field and the step does not say where to read it, so each refresh session re-derives every domain's name field
Repro: node -e over <slug>/_manifest.json: no domains_indexed entry carries a nameField key; refresh/SKILL.md step 3 reads idField and dateField back but names no source for --name-field
Expected: upsert-batch records nameField beside idField and dateField and step 3 reads it back, or step 3 names where to read it
Fix: 2026-12-12 (builder) — A full upsert-batch that passes --name-field records it in the domain stamp as nameField, beside idField and dateField, once some row carried the field (an empty list records nothing: nothing vouches for a guess there, the code review finding); a full upsert that omits the flag keeps the recording; a partial upsert never changes it; the summary carries nameField. Recording only: an upsert without the flag still writes no names. refresh step 3 reads nameField back from report and passes it; a stamp with no key (written before this, or from an empty list) derives the field once from a row; a refusal of a RECORDED field means the list rows changed shape, the one case where it is derived again. setup Phase 4 says five recordings. T-2 typedef and contract-conformance carry the key (absent, never null). Pick-up: /reload-plugins.
Verified: 2026-12-12 (tester, fix/f-610-guard-and-polish @ hb-20261212-01) — Arm 6 on the sandbox (reads only), scratch copy of the manifest, the scorecard domain, its list captured with capture.mjs; every captured row carries name, the field passed. Before: the stamp had no nameField key. Upsert as refresh step 3 writes it (no --date-field, --name-field name, --list-command): exit 0, summary nameField name, dateFieldSource recorded; report domains_indexed carries nameField name beside idField and dateField. The same upsert without --name-field: summary nameField name, report still nameField name. @ hb-20261212-01

## F-612 — VERIFIED
Reported: 2026-12-09 (tester)
Severity: polish — shipped refresh still works but either stalls in 3b or the operator skips it by hand, and the deps reports stay blind to those programs; nothing wrong is written
Source: tester Noticed line hb-20261209-01 item 1 (VALIDATION, F-611 tester round)
What: refresh step 3b prices the Power List gap-fill as a few hundred calls at most, but runs on every refresh: on a KB with hundreds of queued Power List rules it owes more describes than one token's hour before step 4
Repro: on a KB whose power-list-gaps run reports hundreds unreadable/queued: node .gs-superadmin/plugin/scripts/power-list-gaps.mjs <slug>/_manifest.json, then read refresh/SKILL.md step 3b's first paragraph
Expected: 3b states its real cost from the queued count and runs under a budget with a carry-over to the next refresh, so step 4 is always reached
Fix: 2026-12-11 (builder) — refresh step 3b now prices its cost from 3b-1's unreadable count (about 0.3 s per rule on the process route, about 1.6 s when cliRoute.ran reads spawn), runs under a budget of 1,000 rules per refresh (200 on spawn) in invocations of 100 (25 on spawn), and carries the rest over to the next refresh with a report line naming the carry-over, so step 4 is always reached. Landed with feat/one-process-describe (PR 85, merge d201ac3; the text is the branch's S-1). Evidence already on record from the other role: the tester's refresh walk @ hb-20261210-01 cleared the queue in nine invocations of 100 and reached step 4 (VALIDATION, tester round @ hb-20261210-01); the carry-over and the 200 budget were read, not walked (its Noticed item 5, with the cleanup round). Pick-up: /reload-plugins
Verified: 2026-12-13 (tester, fix/f-630-and-guard-net @ hb-20261213-02) — evidence from the other role on record: the refresh walk at hb-20261210-01 (VALIDATION, tester round at hb-20261210-01, Walk refresh) priced 3b from 3b-1's unreadable count before describing, ran 3b-3 in invocations of 100 on the process route inside the 1,000-rule budget, emptied the queue (3b-1 re-run: unreadable 0) and reached step 4 with the Power Lists report line. Session C read the shipped refresh SKILL.md 3b on dev at e4a77cc against that walk: the cost paragraph (0.3 s process, 1.6 s spawn), the 1,000 budget (200 when the first cliRoute.ran reads spawn), --limit 100 (25 on spawn), the carry-over through 3b-1's queued count and step 4 always reached are all as the Fix note says. The carry-over and the 200 budget were read, not walked; whether an arm for them can exist is the cleanup round's Noticed 5, recorded in VALIDATION

## F-611 — VERIFIED
Reported: 2026-12-09 (builder)
Severity: normal — refresh --document rewrites and re-stamps every doc it touches, so the change detection users rely on reports nothing as unchanged
Class: reader-shape
Source: issue 12 validation session, 2026-12-09; measured on a sandbox and a production tenant
What: describe-batch --if-changed never skips on CLI 1.0.14: the content fingerprint changes on every describe of an unchanged asset, so every re-document run rewrites every doc
Repro: In a workspace with documented entries that carry a fingerprint and a doc on disk: write three such keys of one domain to keys.json, then run describe-batch.mjs --manifest <slug>/_manifest.json --domain journey-email-templates --out-dir <slug>/journey-email-templates --limit 3 --statuses documented --if-changed --keys-file keys.json. Measured: selected 3, documented 3, skippedUnchanged 0. Two back-to-back runs over the same 15 assets in three domains recorded 15 of 15 different fingerprints. Cause, measured by fingerprinting two CLI describes of one asset with doc-lib canonicalFingerprint: the fingerprint is taken over the whole CLI JSON envelope (describe-batch.mjs, the canonicalFingerprint(payload) call) and VOLATILE_KEY (doc-lib.mjs) drops only keys matching modified or updated. (1) The envelope carries a per-call top-level requestId: dropping it alone makes the fingerprint stable for email templates and rules. (2) The report envelope also carries a top-level duration: reports need both dropped. (3) Two domains vary INSIDE data between identical calls: data-management (the order of the objectStatsDto stats lists) and journey (participantSourceConfigurations nextRowId), so they stay unstable even over data alone. The suite fixtures carry none of these fields, which is why the five if-changed checks in test/describe-batch.mjs pass. Not measured: which CLI version first put requestId in the envelope, and the other domains.
Expected: An asset whose tenant content did not change fingerprints the same on every describe, in every domain, and --if-changed skips it. The fix is judged on the class (any field that differs between two describes of an unchanged asset), not on the three fields listed: a differential that describes each domain twice against a live tenant and compares fingerprints is the independent judge, and the fixtures should carry an envelope shaped like the real one.
Judge: build/fingerprint-judge.mjs, a live differential the fixer's list does not feed: for every domain that records a describe command it first lets describe-batch's read-only gate judge the recorded command (--limit 0, nothing spawned), then describes a sample of assets (documented or stale entries, else pending ones, never failed ones) back to back, names every JSON path that differed (paths only), and runs the SHIPPED describe-batch.mjs --if-changed twice on a scratch copy; the verdict is describe-batch's own counts against the sample (run 1 documents every sampled entry, run 2 selects and skips every one). Banked as VALIDATION arm 1 (F-611 section) and in MAINTAINERS "Regenerating after a CLI upgrade", to re-run at every CLI adoption. Measured on a sandbox, 13 domains (12 with inventory), 5 assets each, 3 describes per asset: before the fix run 2 skipped 0 in 7 of the 12 (journey, journey-email-templates, rules-engine, data-management, data-management-dropdowns, scorecard, report) and all in the other five; after it, all in every domain. Final run, the banked command as banked on b34371a: exit 0, 491 s, all 12 domains with inventory measured (Data Designs from their pending entries, 5/5 documented and 5/5 skipped); 17c948a after it changes only the empty-sample message, which no sandbox domain reaches (measured offline in its four cases).
Fix: 2026-12-09 (builder, fix/f-611-fingerprint) — the class: any field that differs between two describes of an UNCHANGED asset makes the fingerprint useless for that domain. The judge found four on CLI 1.0.14: the top-level requestId (every enveloped describe), the top-level duration (report), nextRowId on each participant source of a journey program (data.advancedOutreach.participantSourceConfigurations[]) and the ORDER of data-management's three stats lists (data.objectStatsDto.allStats / activeStats / disabledStats). doc-lib canonicalFingerprint now holds them as two tables of full paths from the payload root (PER_CALL_IGNORED: three values ignored; PER_CALL_UNORDERED: three lists compared without order, nothing dropped), and each rule holds at its path and nowhere else: the same names at any other depth or in any other shape still count (Bradley's ruling R9 in the program plan: path-scoped Option 1). Everything else counts, including content beside data in an envelope (dropdowns' _category/_values, report's alerts: the reason "fingerprint data only" was rejected, a false DROP). A payload that carries none of those paths fingerprints exactly as before (pinned against a copy of the old definition), so the five domains that were already stable, the Data Designer composites included, keep their fingerprints and nothing re-drills; every other domain re-documents once on the first --if-changed run after the update (CHANGELOG 0.62.1, the refresh skill). Canonical objects now have a null prototype, so a key spelled __proto__ is data (the old definition lost it; review round). The table is frozen contract C-4, pinned byte for byte by golden digests in doc-lib-fixtures. Fixtures: test/fixtures/describe-envelopes.mjs carries the envelope key sets captured at the pin (values fictional); the describe-batch suite's fake CLI answers in the captured rules envelope with a fresh requestId per spawn, and a rig check proves two describes differ. Review (/code-review requested medium, ran high; four cold finders on opus, 10 findings reported, all fixed): the judge's raw describes ran before any read-only gate (now the --limit 0 gate probe first, measured offline: a recorded delete command refused with zero spawns), its designer detection missed long spellings (now --doc-mode raw for every domain), its verdict ignored the sample size and run 1's failures, it exited 0 with nothing measured, it sampled failed entries (now documented or stale entries, else pending ones, never failed: a first "documented or stale only" fix left the sandbox's Data Designs, all pending, unmeasured, the banked run showed it, and a cold review of the next delta found that taking pending entries everywhere would sample assets no describe had ever read; its next review: a metadata stub is "documented" unread too, so the row now names its pool and the skip message its cause, and an asset the describe refuses fails loudly, never as a pass), it split quoted templates (now refused loudly) and it hard-coded the CLI entry (now the package's bin field); the fingerprint rules first matched a parent NAME at any depth (now full paths); the skill note named undefined "chain domains" and a warning nothing could time (now names the commands and reads the batch summary); a VALIDATION count disagreed with this section. Mutation proof of the shipped shape (sweep source: the decision points of the path-table canonicalFingerprint read from the code; predictions written before the run): against doc-lib-fixtures and describe-batch, on copies:
    R1 the pre-F-611 definition: KILLED pred:KILL (doc-lib's envelope checks; describe-batch's six if-changed checks, measured alone on the first shape; its designer arms green, as a design carries no per-call field)
    R2 requestId row removed: KILLED pred:KILL · R3 duration row removed: KILLED pred:KILL · R4 nextRowId row removed: KILLED pred:KILL · R5 activeStats row removed: KILLED pred:KILL
    R6 ignore matched on the last segment (bare name): KILLED pred:KILL · R7 unordered matched on the last segment: KILLED pred:KILL · R8 no element segment for array items: KILLED pred:KILL
    R9 sorted items left as strings: KILLED pred:KILL (golden) · R10 plain-object prototype back: KILLED pred:KILL · R11 every list unordered: KILLED pred:KILL
    R12 sort before canonicalising the items: SURVIVED pred:SURVIVE (equivalent while a server returns one key order per item; the judge would see it otherwise)
    R13 ignore test before the volatile test: SURVIVED pred:SURVIVE (equivalent: no ignored path matches the volatile pattern)
  Reload: none for the skills; scripts run through the workspace link, repointed at session start.
Sibling sweep: git grep 'canonicalFingerprint(' over plugins/ and build/: 8 hits, 1 production caller (describe-batch.mjs, the documented-mark fingerprint, which also keys the designer composite's templateFingerprint), the definition, a historical CHANGELOG line and the tests. Readers of a recorded fingerprint, git grep -E 'entry\.fingerprint|kb\.templateFingerprint' over scripts/: 4 (describe-batch's if-changed gate and designer resume, doc-lib's composite reader) — all compare the same function's output, none re-derives it. Wording, git grep -i 'modified/updated|only modified' over plugins/, the READMEs, reference/, AGENTS.md and CLAUDE.md: 4 hits; MAINTAINERS' describe-batch row, the describe-batch header and skip comment, and tenant-deps' designer note now name the per-call fields; the CHANGELOG line is history. User-facing wording, git grep -i 'if-changed|fingerprint' over the skills and READMEs: 17 hits read; the refresh skill's --document paragraph gained the one-time re-document note, the rest stay true. node build/sweep-twins.mjs: no pair touches the fingerprint.
Verified: 2026-12-09 (tester, fix/f-611-fingerprint @ hb-20261209-01) — re-verification round. Arm 1, build/fingerprint-judge.mjs --per-domain 5 --runs 3 on the sandbox: exit 0, every sampled domain n/n, n/n across 12 domains (journey-surveys has no inventory, not measured; one extra raw path, data-management objectStatsDto.lastUpdatedTime, is held by the old VOLATILE_KEY). Arm 2, on the workspace through the junction to this checkout, 10 journey-email-templates keys run twice with --if-changed: run 1 documented 10, run 2 skippedUnchanged 10 documented 0, 10 of 10 doc mtimes and fingerprints unchanged. Walk of refresh/SKILL.md (owner typed /gs-superadmin:refresh --document --budget 10): 4 stale data-management objects documented 4 skippedUnchanged 0, the new paragraph's case reached and its sentence relayed; the same 4 re-run skipped 4; step 3b not run (828 queued Power Lists, Noticed). Guard wiring: re r run-now on a zero id drew the plugin ask naming the sandbox, declined, no journal row. Detail: VALIDATION, F-611 tester round @ hb-20261209-01

## F-610 — VERIFIED
Reported: 2026-12-07 (tester)
Severity: normal — a command that changes Gainsight can run with no prompt, on lines that hide or split the command itself; none is likely, and all are silent on 0.61.0 too
Source: F-609's second verdict round, arm 2's generated lines (VALIDATION, tester round @ hb-20261207-02); private until 0.62.0 is released, as F-609
What: the guard's plain-text net is silent when the command's words are not in a row on the line AND the text after the name does not lead it to them. Two causes of the second: the name is in a variable, or a global flag's value has more than one word in it, so the net takes part of the value for the command (--base-url "$(cat u)", PowerShell's --base-url (Get-Content u), --fields a,b). The first is a verb in a variable, or a redirection between the words
Repro: send the hook v=save; GS=gs-admin; x="$($GS jo p $v)" — x="$(gs-admin --fields a,b jo p $(echo save))" — x="$(gs-admin --base-url "$(cat u)" jo p >f save)" — and, not in quotes at all, PowerShell: $v='save'; gs-admin --base-url (Get-Content u) jo p $v. Each is silent; each runs, measured with a stand-in CLI
Expected: the flag-value cause is one fault with one fix (read a flag's whole value, or ask when it cannot be read). The name-in-a-variable cause has no end of spellings: list it in the README's parsing boundary, which calls itself complete and does not name it
Defer: 2026-12-07 (tester, on the round's kickoff rule: a mechanism born this release gets two rounds) - past 0.62.0. Why not now: not a catalog command spelled out in a row, nor a round 1 sample. Reopen: the next change to the plain-text net.
Reopened: 2026-12-12 (builder) — Reopened for the 0.63.1 round (session G; owner ruling R12 of the one-process-describe plan, 2026-12-12: fixed before the next cut, not deferred again). Two treatments as the Expected line says: the flag-value cause is fixed in the net, the name-in-a-variable cause is held by the README's parsing boundary.
Fix: 2026-12-12 (builder) — The class: the plain-text net tried to step over a global flag value and took part of a value of more than one word for the command, so what followed was never read as a command. Fix (owner ruling 2026-12-12, session G kickoff: no parser for the value; Bradley chose it over reading the whole value, which adds a second way to disagree with the shell): the net no longer looks for where such a value ends. Two readings run and either may ask. The first is the reading as it stood, kept to the letter (tenet 3: only adds). The second steps over a PLAIN value whole (one run of plain characters, a simple variable or a placeholder, bare or in one pair of quotes, followed by whitespace, an operator or the end; nothing can stand inside it and nothing is joined onto it) and reads the command after it over 4,000 characters; past a value that is NOT plain it reads every word that begins a command as a command standing there, and one that is no read-only command spelled out asks. Cost, stated in the README and held by fixtures: a prompt on a read-only line with a value of several words and a bare command word later on the line. The other cause in the report (the name itself in a variable, with the verb) has no end of spellings: it stays in the README parsing boundary under A command in pieces, reworded, and guard-oracle now holds that line as a documented residual so the README cannot claim a gap that closed. Sibling case the tester did not list, run against the fix: a read-only command spelled out INSIDE the value before a mutating one after it (asks), and a value longer than the first reading window (asks). Code review (requested medium, ran high; four cold finders on opus, Read and Grep only; 8 findings, all fixed): three were holes in the first version of this fix, found by reading and now in the judge: a quote or a backtick joined onto a plain value, a plain value or plain flags past 400 characters, and the first reading having been replaced where it was meant to be kept. Pick-up: restart the session (hooks).
Judge: test/guard-oracle.mjs, the shell-as-oracle differential, which the fixers list does not feed: it generates the flag-value block (every way that block knows to spell a value of more than one word, times six hidden or split verbs, bare and inside quotes, in bash and in PowerShell), runs each line through the real shell with a stand-in CLI that records its arguments, and fails on any line the shell runs and the guard passes in silence. Before the fix 61 of its 1,340 lines ran unasked; after the fix and the review, 0 of 1,436. The tester arm 2 (VALIDATION, F-610 and the polish batch) is the second judge, by another hand.
Judge's limit (builder, same day): the shells decide what runs, but the value SHAPES the block generates are the builder's own list, and the cold review found three it lacked (now added). So the block proves no listed shape runs unasked, not that the list is whole; arm 2 is where another hand writes the shapes.
Mutation proof of the shipped shape (sweep source: the decision points of the net's two readings, read from the code; predictions written to a file before each run, node build/mutate.mjs over test/guard-fixtures.mjs; this is the second sweep, on the code as the review left it, and the first sweep of 9 mutants on the pre-review code also matched its predictions 9 of 9):
    H1 the past-the-flag candidate pass removed: KILLED pred:KILL · H2 the first (legacy) reading removed: KILLED pred:KILL · H3 no value ever plain: KILLED pred:KILL
    H4 a quote or backtick accepted after a plain value: KILLED pred:KILL · H5 the second reading's own words not judged: KILLED pred:KILL · H6 the 4,000-character text cut to 400: KILLED pred:KILL
    H7 the first candidate decides, read or not: KILLED pred:KILL · H8 a candidate anywhere in a word, not at its start: KILLED pred:KILL · H9 the legacy reading skips no value: KILLED pred:KILL
    H10 the domain shortcut before notARead removed: SURVIVED pred:SURVIVE (equivalent: notARead tests the first word again)
    H11 a glued value that is not plain also skips the next token: SURVIVED pred:SURVIVE (no fixture holds it: the candidate pass asks either way)
    H12 the LAST value that is not plain arms the pass, not the first: SURVIVED pred:SURVIVE (no fixture carries two such values with a command between them)
  Not swept: test/guard-oracle.mjs as a suite (five minutes a run); its proof that it can fail is the 61 red rows on the unfixed hook.
Verified: 2026-12-12 (tester, fix/f-610-guard-and-polish @ hb-20261212-01) — Re-verification round, VALIDATION F-610 and the polish batch, tester round @ hb-20261212-01. Arm 1, hook alone: the three flag-value lines ask with Unrecognized gs-admin command naming gs-admin jo p and the caveat could not be read with certainty; the name-in-a-variable line is silent, as README A command in pieces says. Arm 2, the class by the tester own shapes through real Git Bash and Windows PowerShell 5.1 with an argv-recording stand-in: 1,195 lines (27 bash and 22 PowerShell value shapes, hidden or split verbs, bare and in quotes), every one ran the mutating words, 1,182 ask and 9 deny, 0 silent; silent only the 4 README-state lines (first word hidden; a command 4,100 characters after the name). Arm 3, the owner read the rendered card: Unrecognized gs-admin command (not in catalog v1.0.14): gs-admin re r $ with the caveat, and declined. Arm 4: 17 read-only lines silent; the stated cost line asks. @ hb-20261212-01

## F-608 — VERIFIED
Reported: 2026-12-07 (builder)
Severity: polish — no shipped skill line passes two keys; a caller who does is told it worked
Source: tester Noticed line hb-20261206-01 item 2 (PR #81's verdict comment)
What: manifest.mjs mark with --key given more than once marks one entry, drops the rest without saying so, and exits 0
Repro: in a scratch workspace with two documented entries A and B: manifest.mjs mark --manifest <m> --key A --key B --status stale; read both entries' status and the exit code
Expected: a repeated --key is refused with a non-zero exit, or every key is marked; check the other verbs that take --key (remove) for the same fault
Defer: 2026-12-07 (auto, release ceremony) - past 0.62.0. Why not now: OPEN polish at release. Reopen: next release ceremony.
Reopened: 2026-12-12 (builder) — Reopened for the 0.63.1 round (session G; its one automatic deferral is used, so the next release stops on it).
Fix: 2026-12-12 (builder) — manifest.mjs refuses any flag given twice, on every verb, before anything is loaded or written (exit 1, the flag named; for --key the message points at --keys-file). The class is wider than mark and remove: the shared option reader takes a flag first occurrence, so every flag on every verb dropped a repeat in silence; the refusal is one check at the top of the script. The value of a free-text flag (--error, --reason) is never counted, since describe-batch hands a CLI message there. Choice recorded as delegated (kickoff: refuse or mark every key): refuse, because every flag here means one thing once and --keys-file already is the way to pass several keys. Limit, stated in the code: any other VALUE spelled exactly like a flag already given reads as a repeat. Mutation sweep of test/manifest-ops.mjs, predictions written first: 11 mutant runs over four prediction files (six on the first code, the one that survived run twice more, three on the review fixes); one MISMATCH on the first run (a mutant that counts every token survived: no arm passed one value to two flags), then a second on the arm added for it (the repeated value stood last, where the check then did not look); the arm was reordered and the mutant died. Not fixed here, logged as F-620: the same reader serves the other scripts, and its home (doc-lib.mjs) is session E file this round. Pick-up: none (scripts run through the workspace link).
Verified: 2026-12-12 (tester, fix/f-610-guard-and-polish @ hb-20261212-01) — Re-verification round, arm 5 (VALIDATION F-610 and the polish batch, tester round). Scratch manifest with widgets/A and widgets/B: mark --key widgets/A --key widgets/B --status failed and remove --key widgets/A --key widgets/B each exit 1 with stderr: --key is given more than once ... For several keys, write them to a JSON array and pass --keys-file (file). Manifest byte-equal before and after both, both entries still pending. @ hb-20261212-01
Re-run: 2026-12-12 (tester) — F-620 moved this mechanism into doc-lib makeCliHelpers (7c591cf); arm 5 re-run on that final tree: mark and remove each exit 1 with the same stderr (--key is given more than once ... pass --keys-file (file)), the manifest byte-equal, both entries pending. The verdict stands. @ hb-20261212-01
