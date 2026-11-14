TASK M63zzzzzh-T1

Tier: Mid (sonnet). Routing: ORDINARY_IMPLEMENTATION — two small writer/reader changes in the e2e round log and run table with unit tests as the oracle; ordinary implementation, not mechanical (format compatibility with existing readers must be checked).

Goal:
A run that had stand-in ("helped") answers is recorded as "FAIL (helped N)" in the e2e round log (server/scripts/e2e-round-log.ts) and in the run table (server/scripts/e2e-run-table.ts). Runs with no helped answers are recorded exactly as today.

Relevant Requirements:
- FR225 (.harness/requirements.md lines 4574-4583): "A run with any helped answer is never a pass: its result is "FAIL (helped N)" in the report, round log and run table, and it does not count toward FR138's end condition."
- The runner half is already built (M63zzzzzg): server/scripts/e2e-runner.ts:611 writes the run report line `- Result: FAIL (helped N)` (N = number of helped answers) and a `## Helped answers` section (e2e-runner.ts:630-632). Do not change the runner.
- The driver (e2e-driver.ts / e2e-driver-core.ts) is a LATER task (T2): it will pass `helped: N` into the round log's addRun. Do not change the driver here.

Acceptance Criteria:
- M63zzzzzh-AC1: Round log and run table tests record a helped run as "FAIL (helped N)".

Design (decided; follow it):
1. Round log: add an optional `helped?: number` to `RunEntry` (e2e-round-log.ts:23-34). In `appendRun` (line ~75) write `- Result: fail (helped N)` when `entry.result === "fail"` and `helped` is a positive integer; otherwise the line is exactly as today (`- Result: pass` / `- Result: fail`). Keep the lowercase `fail` prefix so existing readers such as server/scripts/e2e-driver-practice.ts:149 and :201 (`/^- Result: (pass|fail)/`) keep working — do not edit those readers. If the round log has a CLI `add` subcommand that builds a RunEntry, add an optional `--helped N` flag there in the same style (only if such a subcommand exists). Also check every other reader of the round log's `Result` field in server/scripts (grep for `Result`) and confirm none breaks; report what you found.
2. If `helped` > 0 and `result` is "pass" (should never happen), still write `fail (helped N)` — a helped run is never a pass.
3. Run table: the result cell (e2e-run-table.ts:131 and :153) today accepts only PASS or FAIL from the report's `- Result:` field. Make it also accept `FAIL (helped N)` from the report and render the cell as `FAIL (helped N)` (keep "helped" lowercase in the cell, N the number). Anything else still renders empty, as today.

Relevant Files:
- server/scripts/e2e-round-log.ts (221 lines) and server/scripts/e2e-round-log.test.ts (164 lines)
- server/scripts/e2e-run-table.ts (217 lines) and server/scripts/e2e-run-table.test.ts (232 lines)
- server/scripts/e2e-runner.ts:600-635 (read only: the report format)
- server/scripts/e2e-driver-practice.ts (read only: round-log readers)

Files Allowed To Change:
- server/scripts/e2e-round-log.ts
- server/scripts/e2e-run-table.ts
- server/scripts/e2e-round-log.test.ts (add new tests only; no existing assertion changed)
- server/scripts/e2e-run-table.test.ts (add new tests only; no existing assertion changed)

Constraints:
- Follow existing repository patterns. Do not change unrelated behaviour. No new dependencies. Do not weaken tests; do not change or remove any existing test assertion.
- Red -> Green -> Refactor: write the new tests first, see them fail, then implement.
- Tests never touch the owner's real server (127.0.0.1:7789). Do not start the e2e driver.
- Run tests from server/, in the foreground, at most ~8 files per bun test invocation; never background a command. No full suite.
- Do not commit; do not git stash; do not touch .harness/ or the untracked files under reports/, research_notes/, server/fixtures/, server/scripts/e2e-runner-package.test.ts, server/src/jobs/orkerTurn.ts.

Tests:
- `cd server && bun test scripts/e2e-round-log.test.ts scripts/e2e-round-log-standing-ok.test.ts scripts/e2e-run-table.test.ts`
- `cd server && bun run typecheck`

New tests must show: (a) appendRun with `result: "fail", helped: 2` writes `- Result: fail (helped 2)`; (b) appendRun without helped (or helped 0) writes `- Result: fail` / `- Result: pass` unchanged; (c) a run table built from a run folder whose report.md says `- Result: FAIL (helped 1)` has `FAIL (helped 1)` in the Result cell, while PASS and FAIL rows are unchanged.

Return:
- Summary
- Files changed
- Tests run (each command, exit status, pass/fail/expect counts)
- Test result
- Unresolved issues
