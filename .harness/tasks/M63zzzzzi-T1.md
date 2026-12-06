TASK M63zzzzzi-T1

Tier: Cheap (haiku). Routing: BOUNDED_LOW_RISK — two small isolated additions to one helper module (an optional field written as one extra line, and a pure parser with stated input and output), oracle is new unit tests.

Goal:
In the e2e round-log helper, (1) a run entry can be marked as a re-check run (FR226), written as one extra line in its entry, and (2) a new exported function lists the test features that have a fresh, unhelped pass in a round log.

Relevant Requirements:
- FR226 (.harness/requirements.md lines 4584-4588): "The driver counts loop fixes built since the last re-check; at 5 it runs, for real and fresh, each feature that has passed at least once (e2e-front-end-screen on 2026-11-12), before going on."
- AC225 (lines 6406-6408): "... the round log recording it".
- FR225 (lines 4574-4583): a helped run (written "fail (helped N)") is never a pass.

Acceptance Criteria (this task's part):
- M63zzzzzi-AC3 (part): Round log tests show each re-check run and its result recorded.

Design (decided; follow it):
1. server/scripts/e2e-round-log.ts, `RunEntry` (line ~23): add `recheck?: boolean` with a doc comment ("A re-check run (FR226): a fresh run of a feature that passed before, made after 5 loop fixes."). In `appendRun` (line ~66), when `entry.recheck === true`, add the line `- Re-check: yes (FR226: fresh run of a feature that passed before, after 5 loop fixes)` as the LAST line of the entry (after `- Date: ...`). With recheck absent or false the entry is byte-for-byte as today.
2. Add and export `passedFeatures(path: string): string[]`: reads the round log at `path` (returns [] when the file does not exist), and returns, in first-seen order without duplicates, the `- Feature:` value of every `## Run <n>` entry whose `- Result:` value is exactly `pass` AND whose `- Runner's reason:` value does not start with `passed from checkpoint` (a pass resumed from a checkpoint is not a fresh pass). Results such as `fail` or `fail (helped 2)` are never passes. Only lines inside a `## Run <n>` entry count (a later `## ` heading ends the entry), the first occurrence of a field in an entry wins.

Relevant Files:
- server/scripts/e2e-round-log.ts (225 lines; RunEntry ~23-35; appendRun ~66-92)
- server/scripts/e2e-round-log.test.ts (185 lines; patterns for temp-dir round-log tests)
- server/scripts/e2e-run-table.ts lines 40-57 (read only: an existing round-log parser, for style)

Files Allowed To Change:
- server/scripts/e2e-round-log.ts
- server/scripts/e2e-round-log-recheck.test.ts (new; put the new tests here)

Constraints:
- Follow existing repository patterns. No new dependencies. Do not change or remove any existing test or assertion.
- Red -> Green -> Refactor: write the new tests first, see them fail, then implement.
- Run tests from server/, in the foreground; never background a command. No full suite.
- Do not commit; do not git stash; do not touch .harness/ or any untracked files under reports/, research_notes/, server/fixtures/, server/scripts/e2e-runner-package.test.ts, server/src/jobs/orkerTurn.ts. No change under server/src.

Tests:
- `cd server && bun test scripts/e2e-round-log-recheck.test.ts scripts/e2e-round-log.test.ts scripts/e2e-round-log-standing-ok.test.ts scripts/e2e-run-table.test.ts`
- `cd server && bun run typecheck`

The new tests must show:
(a) appendRun with `recheck: true` writes the `- Re-check: yes (...)` line as the entry's last line, with the entry's `- Result:` line also present (one test with result pass, one with fail); appendRun without recheck writes no `Re-check` line.
(b) passedFeatures on a log with: feature A pass; feature B `fail (helped 1)`; feature C pass whose reason starts `passed from checkpoint:`; feature A pass again; feature D fail -> returns ["A"]. A log with B pass then A pass returns ["B","A"]. A missing file returns [].

Return:
- Summary
- Files changed
- Tests run (each command, exit status, pass/fail/expect counts)
- Test result
- Unresolved issues
