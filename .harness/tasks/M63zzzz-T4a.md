TASK M63zzzz-T4a — the driver's resume decision (pure), the diagnose fault_stage line, and the run table's "Resumed from" column

Tier: Mid (sonnet). Routing: reason_code ORDINARY_IMPLEMENTATION — ordinary implementation of a pure decision function plus one table column and one prompt line; settled by new unit tests.

Goal:
Three pure, separately testable parts of FR198 (5). No wiring into the driver loop (that is task T4b, later).

(i) server/scripts/e2e-driver-sessions.ts: the diagnose session prompt has lines telling the session what to write in diagnosis.json (around lines 172-173). Add ONE new line directly after them asking the session to also write `"fault_stage"`: one of `questions`, `scenarios`, `feature_plan`, `job_plan`, `task`, `final_checks`, `other` — the stage of the run where the fault that stopped it lives. Existing prompt lines unchanged (byte-identical). Export the list of allowed values as a constant (e.g. `FAULT_STAGES`) if it helps the next part.

(ii) New file server/scripts/e2e-driver-resume.ts exporting:
  - `EARLIER_STAGE_FILES`: a fixed list of basename patterns: `featureQuestions.ts`, `featurePlan.ts`, `featureChecks*.ts`, `featureJobChecks.ts`, `checkMenu.ts`, `scenarios.ts`, `settledCommandScenarios.ts`. First confirm by search which of these exist under server/src (report missing ones under Unresolved issues; keep the list as given anyway).
  - `PLAN_FILES`: `planAccept.ts`, `taskPlan*.ts` — counted as earlier-stage only when the stuck job is past its planning stage.
  - Matching is on the path's basename, `*` matching any run of characters; a path's test file (`*.test.ts`) does NOT count as an earlier-stage file.
  - `parseFaultStage(value: unknown): FaultStage | null` — null for anything not exactly one of the seven values.
  - pure `decideResume(input) -> { resume_ok: boolean; reason: string }`, input = { faultStage: FaultStage | null; checkpointFound: boolean; resumable: boolean; resumableReason?: string; stuckStage: string | null /* the stuck job's stage, e.g. "planning" */; changedFiles: string[] }.
    resume_ok is true ONLY when all hold: checkpointFound; resumable; faultStage is `task` or `final_checks`, or faultStage is `job_plan` AND stuckStage is the planning stage; and no changedFiles path is an earlier-stage file (PLAN_FILES included when stuckStage is not the planning stage). Otherwise false. The reason is one plain sentence naming the first failing condition in that order (e.g. "no checkpoint for this run", "<resumableReason>", "fault_stage missing", "fault is in questions, before the resume point", "the fix changed featurePlan.ts, an earlier-stage file"); when true, a plain sentence such as "fault in task; fix touches no earlier-stage file". Check the planning stage's exact string from the job record type (server/src/jobs/jobStore.ts or jobs.ts stage values) and from server/scripts/e2e-checkpoint.ts (planRewind / previewable stages) — use the same string.

(iii) server/scripts/e2e-run-table.ts: add a "Resumed from" column to the main run table, inserted immediately BEFORE the fix_kind column (so existing cell indexes before it, e.g. cellsOf(...)[7], and `.at(-1)` still mean what they did). Its value per run is read from that run's report.md line `- Resumed from: <run id> at job N task M` (written by e2e-runner.ts, see T3) — show the run id and position (e.g. `9hursh j1 t2`, or the full text after "Resumed from: "; choose one, keep it short, document it in a comment), and an empty/"-" cell for a fresh run, consistent with how other empty cells are shown. Then change server/scripts/e2e-run-table.test.ts:111 from `expect(width).toBe(12);` to `expect(width).toBe(13);` — this is the ONE existing-assertion change the owner agreed (recorded 2026-11-10). No other existing expect line in any test file may change; if another existing assertion breaks, stop and report it under Unresolved issues instead of editing it.

Relevant Requirements:
FR198 (5) in /Users/ryankenny/Projects/CodingHarnessv2/.harness/requirements.md (lines 3646-3657). Criterion M63zzzz-AC4 and the owner's OK (bold line under "Needs owner OK") in .harness/milestones.md section "## M63zzzz".

Acceptance Criteria:
- New tests in a NEW file server/scripts/e2e-driver-resume.test.ts: decideResume true for task / final_checks with a clean diff; true for job_plan with stuck stage planning; false (with the matching reason) for: no checkpoint; not resumable (reason passed through); fault_stage null; questions / scenarios / feature_plan / other; job_plan when stuck past planning; a changed featureChecksX.ts or scenarios.ts; a changed taskPlanFoo.ts when stuck past planning; but a changed taskPlanFoo.ts when stuck in planning with fault job_plan is still true; a changed featurePlan.test.ts does not block. parseFaultStage accepts the seven and rejects others. The diagnose prompt contains the fault_stage line with all seven values. The run table shows the Resumed from value for a run whose report has the line and the empty marker for one that does not, and the column sits directly before fix_kind.
- e2e-run-table.test.ts:111 reads `expect(width).toBe(13);`; no other existing expect line changed anywhere.
- Existing tests in the groups below pass.

Relevant Files:
- server/scripts/e2e-driver-sessions.ts, server/scripts/e2e-driver-sessions.test.ts (read)
- server/scripts/e2e-run-table.ts, server/scripts/e2e-run-table.test.ts
- server/scripts/e2e-runner.ts (the "- Resumed from:" line format; read only)
- server/scripts/e2e-checkpoint.ts (stage strings; read only)
- server/src/jobs/** (read only, for file names and stage strings)

Files Allowed To Change:
- server/scripts/e2e-driver-sessions.ts (one added prompt line; optionally one exported constant)
- server/scripts/e2e-driver-resume.ts (new)
- server/scripts/e2e-driver-resume.test.ts (new)
- server/scripts/e2e-run-table.ts
- server/scripts/e2e-run-table.test.ts (ONLY line 111: 12 -> 13)

Constraints:
- Follow existing patterns. No new dependencies. Do not weaken or edit any existing test's assertions beyond the one agreed line.
- Do not change anything under server/src/**. Do not touch ~/.phone-models-test, ~/.phone-models, .harness/evidence/**, reports/**, research_notes/**, server/fixtures/**, server/scripts/e2e-runner-package.test.ts (others' uncommitted work).
- Never push, never commit, never switch branches; never git stash / reset --hard / checkout -- <path> / restore / clean. No shell polling loops (no while/until, no sleep-and-check); run commands once in the foreground. Never copy tokens anywhere. Only GET requests to 127.0.0.1:7789; never restart com.harness.server or use launchctl. Do not start the e2e fix-loop driver.

Tests:
cd /Users/ryankenny/Projects/CodingHarnessv2/server && bun test scripts/e2e-driver-resume.test.ts scripts/e2e-driver-sessions.test.ts scripts/e2e-run-table.test.ts scripts/e2e-driver.test.ts scripts/e2e-driver-core.test.ts && bun run typecheck

Return:
- Summary (which EARLIER_STAGE_FILES exist; the planning stage string used; the Resumed from cell format)
- Files changed
- Tests run
- Test result
- Unresolved issues

SCOPE CHANGE (orchestrator, after attempt 3): part (iii) is DEFERRED pending an owner decision. Attempt 3 found that the new column also breaks e2e-run-table.test.ts:134 `expect(c.length).toBe(12);` (and, by position, :136 `expect(c[11])...`), which the owner's OK does not cover. For this task, parts (i) and (ii) only: server/scripts/e2e-run-table.ts and server/scripts/e2e-run-table.test.ts must end byte-identical to HEAD, and the e2e-driver-resume tests must not test the run-table column. Files Allowed To Change for the remainder: server/scripts/e2e-driver-sessions.ts, server/scripts/e2e-driver-resume.ts, server/scripts/e2e-driver-resume.test.ts, and reverting the two run-table files to HEAD content.
Tests (revised): cd /Users/ryankenny/Projects/CodingHarnessv2/server && bun test scripts/e2e-driver-resume.test.ts scripts/e2e-driver-sessions.test.ts scripts/e2e-run-table.test.ts scripts/e2e-driver.test.ts scripts/e2e-driver-core.test.ts && bun run typecheck
