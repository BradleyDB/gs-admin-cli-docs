---
name: dev-canary
description: DEV CANARY — under test guard-local · hb-20261207-02 · 2026-12-07. Visible only when this plugin is loaded from a dev working tree; removed before merge to main. If invoked, report this token and stop.
---

Load-provenance marker for the /dev-loop workflow. The token above is
rewritten by the builder at each handoff and must match the `Under test:`
line in the repo's dev/FEEDBACK.md. If invoked as a skill: state the
token from the description, then stop.
