TASK M63zzn-T1 — Run table "Stage reached" comes from the report's "Where it stopped" line

Tier: Cheap (haiku). Routing: reason_code BOUNDED_LOW_RISK — one small pure function in one file with stated inputs/outputs, settled by a focused test.

Common rules: read .harness/tasks/M63zzn-common.txt first and obey it. Current branch: m63zzn-stop-stage-from-report. Do not commit.

Goal:
In server/scripts/e2e-run-table.ts, the row's stage (used for the "Stage reached" column AND for the "Most common stop stage" summary line) currently comes from lastStage(report), the last non-"total" entry of the report's "## How long each stage took" list. That list holds only finished stages, so every real row says "plan". Change it so the stage comes from the report's "- Where it stopped: <text>" line (read with the existing reportField(report, "Where it stopped")), as server/scripts/e2e-runner.ts line ~474 writes it:
  - text starts with "it did not stop early"            -> "done"
  - text starts with "while the jobs were running"      -> "jobs"
  - text starts with "in the <name> stage"              -> "<name>"  (e.g. "in the plan stage, with the feature in state ..." -> "plan"; "in the verify stage, at job j2, ..." -> "verify"; <name> is one word of [A-Za-z0-9_-])
  - any other text, or no "Where it stopped" line       -> today's value, lastStage(report) (unchanged fallback)
The summary "Most common stop stage" must count this same value (it already counts row.stage — keep it that way, so just make row.stage the new value). Keep lastStage as the fallback; do not change anything else in the file (columns, clipping, ordering, other fields).

Red -> Green -> Refactor:
1. RED: add NEW tests to server/scripts/e2e-run-table.test.ts (new `test(...)` blocks, named with "M63zzn-AC1:"), using the file's existing fixture helpers/style (read the whole test file first). Over small fixture run folders (each with a report.md whose "How long each stage took" list ends in a finished stage such as "plan", so the fallback is distinguishable), assert the "Stage reached" cell is:
   a. "jobs" for "- Where it stopped: while the jobs were running, at job j1, with the feature in state \"jobs\""
   b. "verify" for "- Where it stopped: in the verify stage, with the feature in state \"verify\"" (stage list ending in "plan")
   c. "done" for "- Where it stopped: it did not stop early; the feature reached done"
   d. the last finished stage (e.g. "plan") for other text (e.g. "at job j1") and for a report with no "Where it stopped" line
   and that "- Most common stop stage: <value> (<n>)" counts the new values (e.g. two runs stopping "while the jobs were running" with stage lists ending in "plan" and one other -> "jobs (2)").
   Also add one test that runs the script's command line: `bun run scripts/e2e-run-table.ts --evidence-dir <tmpdir> --out <tmpdir>/table.md` with cwd = the server/ directory (use Bun.spawnSync or node:child_process spawnSync; absolute tmp paths), asserting exit status 0 and that the written file's row shows "jobs" for a "while the jobs were running" run and the "Most common stop stage" line counts it. Use a temp round-log path if needed (--round-log); a missing round log already yields empty cells.
   Run the focused test and confirm the new tests FAIL before the code change (record that output).
2. GREEN: implement the change in e2e-run-table.ts (e.g. a small `stopStage(report)` helper that maps the "Where it stopped" text and falls back to lastStage(report)); run the focused test until green.
3. REFACTOR if useful; keep it small.

Constraints:
- No existing `expect(` line in server/scripts/e2e-run-table.test.ts may be changed or removed (existing fixtures write "Where it stopped: at job j1", which must hit the fallback, so they keep passing unchanged). If an existing assertion seems to need changing, STOP and return BLOCKED naming file:line.
- Do not touch server/scripts/e2e-runner.ts, .harness/evidence/**, or any other file.

Acceptance Criteria:
- New M63zzn-AC1 tests cover cases a-d, the summary count, and the CLI run; they failed before the change and pass after.
- `cd server && bun test scripts/e2e-run-table.test.ts` passes (report pass/fail counts).
- `cd server && bun run typecheck` exits 0.
- `git diff 5f1d31202ac9637423de53f694de60a7c65b1bf2 -- server/scripts/e2e-run-table.test.ts | grep '^-' | grep expect` prints nothing.

Relevant Files:
- server/scripts/e2e-run-table.ts (lastStage ~line 71, buildRow ~line 107)
- server/scripts/e2e-run-table.test.ts
- server/scripts/e2e-runner.ts ~line 474 (read only; the exact "Where it stopped" wording)

Files Allowed To Change:
- server/scripts/e2e-run-table.ts
- server/scripts/e2e-run-table.test.ts

Tests:
cd server && bun test scripts/e2e-run-table.test.ts && bun run typecheck

Return:
- Summary
- Files changed
- Red evidence (failing output before the change), Green evidence (passing output, counts)
- Tests run, exit status
- Unresolved issues
