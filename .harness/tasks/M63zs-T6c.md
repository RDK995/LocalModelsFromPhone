TASK M63zs-T6c — Correction to T6: take the driver's "Step:" line out of the round-log entry field list

Routing: tier Cheap, model haiku, reason_code BOUNDED_LOW_RISK, detail: one-line move in a doc; a fixed failing test is the oracle.

Goal:
T6 added the line
`- Step: <step> attempt <n>: finished | not finished: <reason>               (written after each step attempt)`
to the "Entry (one per run):" code block of .harness/e2e/routine.md (currently line 332). server/scripts/e2e-round-log.ts reads the entry field labels from that block, so the extra label breaks 4 existing tests in server/scripts/e2e-round-log.test.ts (labels list gains "Step"; setLaterFields/command-line write the question under the wrong label). The packet for T6 said the Round log format stays unchanged. The driver does write these lines (appendStepNote in e2e-round-log.ts appends them at the end of the run's entry), so they should be described, but outside the field list.

Acceptance Criteria:
- The `- Step: ...` line is removed from the "Entry (one per run):" code block, which then is byte-identical to its version at commit ea2d9697 (`git show ea2d9697:.harness/e2e/routine.md`).
- Directly after that code block's closing ``` (before "Lines added to a fail's entry when a fix is taken under the standing OK"), a short plain paragraph is added, e.g.: "The driver also appends one line to the run's entry after each step attempt, `- Step: <step> attempt <n>: finished | not finished: <reason>` (server/scripts/e2e-round-log.ts, appendStepNote). It is a note, not one of the entry's fields." followed by a blank line.
- `cd /Users/ryankenny/Projects/CodingHarnessv2/server && bun test scripts/e2e-round-log.test.ts scripts/e2e-round-log-standing-ok.test.ts` exits 0 with 0 fail. Do NOT change any test or code to achieve this.
- No other line in routine.md changes.

Files Allowed To Change:
- .harness/e2e/routine.md

Constraints:
- Use the Edit tool. Do not change code or tests. Do not commit. Never push; never `git stash`.
- The project's PreToolUse hook rejects Bash commands containing the words `while` or `until`.

Tests:
cd /Users/ryankenny/Projects/CodingHarnessv2/server && bun test scripts/e2e-round-log.test.ts scripts/e2e-round-log-standing-ok.test.ts

Return:
- Summary
- Files changed
- Tests run
- Test result
- Unresolved issues
