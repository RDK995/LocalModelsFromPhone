TASK (M63zzzzzzg T1, Mid / sonnet, reason_code ORDINARY_IMPLEMENTATION: loop state-machine change in the driver core)

Goal:
The fix-loop driver core (server/scripts/e2e-driver-core.ts, runLoop) runs a "replay" step for the feature before EVERY run step (fresh runs, resumed runs, and FR226 re-check runs). On a pass the run step goes ahead as today. On a refusal no run step happens; the refusal is an ordinary loop failure: diagnose (given the refusal list), plan fix, build, review, restart, then the same feature is replayed again and run. Each replay result goes to the round-log sink.

Relevant Requirements:
.harness/requirements.md FR244 (lines 5117-5131, esp. part (3)) and AC243 (7055-7058); FR138 end condition (1677-1686); FR226 re-checks (4593-4597); FR225 helped runs (4583-4592).

Interface to add (exact; later tasks depend on these names):
- StepName gains "replay" (and STEP_WORDS gets `replay: "replaying the saved good answers"`).
- export interface ReplayRefusal { gate: string; step: string; reason: string }
- export interface ReplayStepResult extends StepResult { result?: "pass" | "refused"; runId?: string; refusals?: ReplayRefusal[]; reason?: string; durationMs?: number; codeCommit?: string }
  (runId is the replay's own evidence folder id, e.g. "replay-<id>"; reason is the replay's one-line verdict.)
- DriverSteps gains OPTIONAL `replay?(feature: string): Promise<ReplayStepResult>`. When absent, the loop behaves exactly as today (this is what keeps every existing driver test unchanged).
- DriverSteps.diagnose opts gains `replay?: { refusals: ReplayRefusal[]; reason: string }`.
- RoundLogSink gains OPTIONAL `addReplay?(entry: { round: number; feature: string; runId?: string; codeCommit?: string; result: "pass" | "refused"; refusals: ReplayRefusal[]; reason?: string; durationMs?: number; recheck?: boolean }): Promise<void>`.

Behaviour (when steps.replay is present):
1. Immediately before each `attempt("run", ...)` in the main loop — after the forceFresh restart and the codeChanged check — run `attempt("replay", () => steps.replay!(feature))`. A replay result with finished true but no `result` counts as not finished (same pattern as the run step). A replay that does not finish follows the existing attempt() rule: retried once, then StopSignal "failed-twice" with step "replay".
2. Set currentRunId to the replay's runId (or null) while the replay step runs so roundLog.step notes attach to the replay entry; call roundLog.addReplay?.({...}) once per finished replay (pass or refused) with round, feature, runId, codeCommit, result, refusals ([] on a pass), reason, durationMs, and recheck: true for re-check runs.
3. result "pass": continue to the run step exactly as today (including resume: a pending resumeFrom is used by the run step, not consumed by the replay).
4. result "refused": NO run step. streak = 0. If this was a re-check, drop the rest of the re-check queue and set idx to this feature (as a failing re-check does today). Then follow the same path as a failed run: diagnose(replayRunId, { replay: { refusals, reason } }) with the diagnosis path set on the round log via roundLog.set(replayRunId, ...), the "problem" update, no-fix / real-server-busy stops, the round-limit check (`round >= maxRounds` → "round-limit"), plan-fix(replayRunId, round + 1), fix-needs-test-change stop, roundLog.set milestone, "fix" update, buildAndReview, round += 1, then `attempt("restart", () => steps.restart(feature, true))` (fresh: never decideResume for a refusal), then fixBuilt(feature, replayRunId). Any pending resumeFrom is dropped on a refusal (the run that follows the fix is fresh) with one deps.log line saying so. Then the loop goes round: the same feature is replayed again before its run.
   Reuse code: factor the shared failed-run tail (diagnose → ... → fixBuilt) into one helper used by both the run-failure path and the refusal path rather than duplicating it; the existing run-failure behaviour must stay identical (existing tests prove it).
5. A refused replay never counts toward FR138's streak/end condition and never adds to `passed`.

Acceptance Criteria (M63zzzzzzg-AC1, AC2 at core level):
- New test file server/scripts/e2e-driver-replay.test.ts, using stub steps in the style of server/scripts/e2e-driver-core.test.ts, shows: (a) with a passing replay, the step order per run is replay then run for the same feature, for fresh runs, a resumed run (start {at:"run", resumeFrom}) and a re-check run (recheckEvery reached with passedBefore); (b) a refused replay: no run step called, diagnose called with the replay runId and opts.replay.refusals (gate, step, reason) equal to the stub's list, then plan-fix, build, review, restart(feature, true), then replay again and run; (c) a refusal at round >= maxRounds stops with kind "round-limit" and no run; (d) refusals never count toward the end condition (e.g. features [a,b,c] where a replay refusal between passes resets the streak); (e) a replay that does not finish twice stops "failed-twice" with step "replay" and no run step; (f) addReplay gets one entry per replay with feature, result, refusals and durationMs; (g) with no steps.replay the loop is unchanged (one existing-style scenario).
- All existing tests in e2e-driver-core.test.ts, e2e-driver-recheck.test.ts, e2e-driver-resume-loop.test.ts, e2e-driver-code-changed.test.ts, e2e-driver-helped.test.ts pass with no expect line changed.

Relevant Files:
- server/scripts/e2e-driver-core.ts (read in full)
- server/scripts/e2e-driver-core.test.ts, e2e-driver-recheck.test.ts (stub-step patterns)

Files Allowed To Change:
- server/scripts/e2e-driver-core.ts
- server/scripts/e2e-driver-replay.test.ts (new)

Constraints:
- Read /Users/ryankenny/Projects/CodingHarnessv2/.harness/tasks/_M63zzzzzzg-rules.txt and follow every line.
- Do not touch e2e-driver.ts, e2e-driver-sessions.ts or e2e-round-log.ts (later tasks wire them).

Tests:
cd server && bun test scripts/e2e-driver-replay.test.ts scripts/e2e-driver-core.test.ts scripts/e2e-driver-recheck.test.ts scripts/e2e-driver-resume-loop.test.ts scripts/e2e-driver-code-changed.test.ts scripts/e2e-driver-helped.test.ts && bun run typecheck

Return:
- Summary, Files changed, Tests run, Test result (pass/fail counts), Unresolved issues
