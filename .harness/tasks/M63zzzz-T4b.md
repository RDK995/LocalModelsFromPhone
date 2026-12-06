TASK M63zzzz-T4b — the fix-loop driver resumes from the last run's checkpoint when the decision says so, gates it on the replay tests, and confirms a resumed pass with a fresh run

Tier: Mid (sonnet). Routing: reason_code ORDINARY_IMPLEMENTATION — wiring existing pure parts (decideResume, planRewind, resolveCheckpoint, runner --resume-from) into the driver behind optional step methods; settled by a new driver test with fake steps.

Goal:
Wire FR198 (5) and (6) into the e2e fix-loop driver (server/scripts/e2e-driver.ts and server/scripts/e2e-driver-core.ts; read both first, plus server/scripts/e2e-driver-resume.ts, server/scripts/e2e-checkpoint.ts and the `--resume-from` path in server/scripts/e2e-runner.ts).
1. Read-only `previewResume(...)` in server/scripts/e2e-checkpoint.ts: for a run id, find where its state is (live in the test home, or a snapshot via resolveCheckpoint) and run planRewind on the saved records WITHOUT copying, moving, or any git reset/clean (git reads such as rev-parse/log to resolve commits are fine). Returns { checkpointFound, resumable, reason, stuckStage, point? }. Reuse the existing functions; do not duplicate their logic.
2. The diagnose step reads `fault_stage` from diagnosis.json via parseFaultStage; missing or invalid -> null, which makes resume_ok false; it never makes diagnosis.json invalid (existing validity rules unchanged).
3. After the build-and-review step for a fix, the driver computes the decision: changed files = `git diff --name-only <fix milestone baseline>..HEAD` (baseline sha from .harness/state.json's milestone `baseline` field, first token), previewResume for the run that just failed, then decideResume. It merge-writes `resume_ok` and `resume_reason` (and `fault_stage`) into that run's fix-plan.json, keeping every existing field.
4. When resume_ok is true: first the replay gate, `bun test src/jobs/planReplay.test.ts src/jobs/redReplay.test.ts` run from server/ once in the foreground; on non-zero exit the driver stops with a NEW FR137 StopKind (e.g. `replay_failed`) and one plain alert line, e.g. "Stopped: the saved plan or red-test replays fail on the new code, so the resumed run would not be trusted." On success the run step calls the runner with `--resume-from <run id>` instead of restart + fresh run. When resume_ok is false the run step is exactly today's fresh run.
5. A resumed run that passes is recorded as "passed from checkpoint" (in the driver's round log / outcome, the same places a pass is recorded today), does NOT count toward the pass streak, and the next run is forced to be a fresh full run (restart with move-aside); only a fresh run's pass counts.
6. Every move-aside the driver triggers passes `--run-id <the run whose state is being moved aside>` (FR198 (1)).
7. Add new behaviour through OPTIONAL new DriverSteps methods (or optional fields) with defaults equal to today's behaviour, so every existing driver test passes unchanged. Do NOT touch the run table (server/scripts/e2e-run-table.ts) — its "Resumed from" column is deferred to an owner decision.

Relevant Requirements:
FR198 (5), (6) in /Users/ryankenny/Projects/CodingHarnessv2/.harness/requirements.md lines 3646-3659; FR137 stops (search "- [FR137]"). Criterion M63zzzz-AC4 in .harness/milestones.md section "## M63zzzz".

Acceptance Criteria (new tests in a NEW file server/scripts/e2e-driver-resume-loop.test.ts, or added to the new server/scripts/e2e-driver-resume.test.ts; fake steps, no real model, no real server):
- fix-plan.json after a fix gets resume_ok/resume_reason/fault_stage merged in, other fields kept.
- resume_ok true -> replay gate runs, then the runner is invoked with --resume-from <run id>; false (e.g. fault_stage questions, or a changed featurePlan.ts) -> fresh run, no --resume-from.
- replay gate failing -> driver stops with the new StopKind and one plain alert; no run is started.
- a resumed pass is "passed from checkpoint", the streak does not move, and the next run is fresh; a following fresh pass counts.
- the driver's move-aside passes --run-id.
- previewResume on a temp home leaves every file and the worktree HEAD unchanged (fingerprint before/after).
- Missing fault_stage in diagnosis.json -> resume_ok false, diagnosis still valid.
- All existing tests in the Tests command pass with no existing expect line changed.

Relevant Files:
- server/scripts/e2e-driver.ts, server/scripts/e2e-driver-core.ts, server/scripts/e2e-driver-sessions.ts
- server/scripts/e2e-driver-resume.ts, server/scripts/e2e-checkpoint.ts, server/scripts/e2e-runner.ts, server/scripts/test-server.ts
- existing driver tests (read only): server/scripts/e2e-driver*.test.ts, server/scripts/e2e-checkpoint.test.ts

Files Allowed To Change:
- server/scripts/e2e-driver.ts
- server/scripts/e2e-driver-core.ts
- server/scripts/e2e-driver-sessions.ts (only to read fault_stage; no prompt line changes)
- server/scripts/e2e-driver-resume.ts
- server/scripts/e2e-checkpoint.ts (add previewResume; existing behaviour unchanged)
- server/scripts/e2e-driver-resume.test.ts (add tests only), server/scripts/e2e-driver-resume-loop.test.ts (new), server/scripts/e2e-checkpoint.test.ts (add tests only)

Constraints:
- Follow existing patterns. No new dependencies. Do not change or remove any existing expect line in any test file. If an existing test breaks, stop and report it under Unresolved issues.
- Nothing under server/src/** changes. Do not touch ~/.phone-models-test, ~/.phone-models, .harness/evidence/**, reports/**, research_notes/**, server/fixtures/**, server/scripts/e2e-runner-package.test.ts.
- Never start the real driver or a real run; tests use fakes and temp dirs only. Never push, never commit, never switch branches; never git stash / reset --hard / checkout -- <path> / restore / clean in the repository (temp repos are fine). No shell polling loops; run commands once in the foreground. Never copy tokens anywhere. Only GET to 127.0.0.1:7789; never restart com.harness.server or use launchctl.

Tests:
cd /Users/ryankenny/Projects/CodingHarnessv2/server && bun test scripts/e2e-driver-resume.test.ts scripts/e2e-driver-resume-loop.test.ts scripts/e2e-driver.test.ts scripts/e2e-driver-core.test.ts scripts/e2e-driver-sessions.test.ts scripts/e2e-driver-leftover.test.ts scripts/e2e-checkpoint.test.ts && bun test src/jobs/planReplay.test.ts src/jobs/redReplay.test.ts && bun run typecheck

Return:
- Summary (StopKind name; where "passed from checkpoint" is recorded; how the baseline is read)
- Files changed
- Tests run
- Test result
- Unresolved issues
