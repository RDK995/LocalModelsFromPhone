TASK (M63zzzzzzg T3, Mid / sonnet, reason_code ORDINARY_IMPLEMENTATION: real driver step wiring a child command, its result file and the round log)

Goal:
Wire the real driver (server/scripts/e2e-driver.ts createSteps + makeRoundLogSink) to the core's new replay step, and add a round-log "## Replay <n>" entry writer in server/scripts/e2e-round-log.ts, so every replay result (feature, pass or refusals, duration) is in the round log.

Already built (commits on this branch; read them, do not change their behaviour):
- server/scripts/e2e-driver-core.ts: StepName "replay"; ReplayRefusal {gate, step, reason}; ReplayStepResult {finished, result?: "pass"|"refused", runId?, refusals?, reason?, durationMs?, codeCommit?}; optional DriverSteps.replay(feature); diagnose opts.replay {refusals, reason}; optional RoundLogSink.addReplay({round, feature, runId?, codeCommit?, result, refusals, reason?, durationMs?, recheck?}). After a refusal the core calls diagnose(replayRunId, {replay}), roundLog.set(replayRunId, {diagnosis}/{milestone}), planFix(replayRunId, round+1), and roundLog.step(replayRunId, ...).
- server/scripts/e2e-driver-sessions.ts: SessionContext.replay?: {refusals, reason}; the diagnose and plan-fix prompts use it.
- server/scripts/e2e-replay.ts: `bun scripts/e2e-replay.ts --feature <name> [--out-dir <folder>]` (run from server/) writes <out-dir>/replay.json (ReplayResult: feature, pass, reason, durationMs, port, refusals[{gate, step, reason,...}], modelFailures, remaining, runner) and replay.md; exit 0 on pass, 1 otherwise. A crash before a verdict has reason starting "the replay stopped:". It uses its own temporary test home and a free port; it never touches the live test server or 127.0.0.1:7789.

Required changes:
1. e2e-driver.ts StepsConfig gains `knownGoodReplayCmd?: string[]` (doc: the known-good replay command run from serverDir (FR244); absent: ["bun", "scripts/e2e-replay.ts"]).
2. createSteps adds `async replay(feature)`: beginStep("replay", {feature}); runId = `replay-${newRunId()}`; out folder = join(cfg.evidenceDir, runId) (so runFolderFor(cfg, runId) is the replay folder and the diagnose/plan-fix sessions write diagnosis/fix-plan files there); runs `plain("replay", cmd, ["--feature", feature, "--out-dir", <out folder>], 30 * 60 * 1000)`; codeCommit from git rev-parse HEAD as the run step does. Then read <out folder>/replay.json:
   - missing/unreadable JSON, a timeout, a start error, or a reason starting "the replay stopped:" → { finished: false, reason: <plain reason>, runId, codeCommit } (the core retries once then "failed-twice").
   - pass true → { finished: true, result: "pass", runId, refusals: [], reason, durationMs, codeCommit }.
   - pass false otherwise (gate refusals and/or scripted-model failures, i.e. a saved reply the server refused or that no longer fits) → { finished: true, result: "refused", runId, refusals: refusals mapped to {gate, step, reason}, reason, durationMs, codeCommit }.
3. createSteps diagnose passes opts.replay into the session context (sessionContext("diagnose", {..., replay: opts.replay})) when present; planFix accepts an optional opts.replay too only if the core passes one (check the core; if the core does not pass replay to planFix, leave planFix alone).
   Fix the existing wrapper near the end of createSteps: `steps.diagnose = async (runId) => diagnoseOnly(runId)` drops opts; make it `async (runId, opts) => diagnoseOnly(runId, opts)` (keeps behaviour for every existing caller, and lets helped/replay reach the session).
4. e2e-round-log.ts: export interface ReplayEntry { round; feature; runId; runFolder; codeCommit; result: "pass" | "refused"; refusals: Array<{gate; step; reason}>; reason: string; durationMs: number; recheck?: boolean; date: string } and export function appendReplay(path, entry): number writing, after a blank line:
     ## Replay <n>          (n counts "## Replay \d+" headings; "## Run" numbering untouched)
     - Round: <round>
     - Feature: <feature>
     - Run id: <runId>
     - Run folder: <runFolder>
     - Code commit: <codeCommit>
     - Result: pass | refused (<k> refusals)
     - Duration: <seconds with one decimal> s
     - Refusal: gate <gate> | step <step> | reason <reason one-lined>     (one line per refusal; none on a pass)
     - Replay's reason: <reason one-lined>
     - Diagnosis: -
     - Fix milestone: -
     - Date: <date>
     - Re-check: yes (...)   only when recheck (reuse RECHECK_LINE)
   (the "- Run id:" line lets setLaterFields, appendStepNote and appendUpdateNote work on the replay entry unchanged; passedFeatures and the run table only read "## Run" entries, so a replay never counts as a run or a pass — add a test proving passedFeatures ignores a replay pass.)
   setStandingOkFields must also work on a replay entry (the plan-fix session records agreement and note on it): check it and make it work if it looks for a line a replay entry lacks, without changing its behaviour on Run entries.
5. makeRoundLogSink gains addReplay(entry) → appendReplay(path, {...entry, runId (skip if missing), runFolder: runFolder(runId), codeCommit ?? "-", reason ?? "-", durationMs ?? 0, date: iso()}) through the same guard.
6. main(): nothing new is needed if the default command is used; do not add CLI options unless trivial. Do not start the driver.

Acceptance Criteria (M63zzzzzzg-AC1, AC2, AC3 at driver level):
- New tests (new describe blocks; put the round-log ones in server/scripts/e2e-round-log.test.ts and the driver ones in server/scripts/e2e-driver-replay.test.ts, appended) show: createSteps(...).steps.replay with knownGoodReplayCmd set to a small fake script (written into a temp dir by the test, the pattern other driver tests use for runnerCmd/testServerCmd) that writes a replay.json: pass → result "pass"; refusals → result "refused" with gate/step/reason; no replay.json → finished false; the fake receives --feature and --out-dir under evidenceDir. diagnose with opts.replay builds a session prompt containing the refusal lines (assert through whatever seam existing helped-diagnose tests in e2e-driver-helped.test.ts use; if none exists, test the wrapper passes opts by a stubbed session). appendReplay writes the entry format above; setLaterFields/appendStepNote/setStandingOkFields work on it; passedFeatures ignores a replay pass; makeRoundLogSink.addReplay writes one entry.
- All existing tests in the validation groups pass with no expect line changed.

Relevant Files:
- server/scripts/e2e-driver.ts (lines 78-135, 175-230, 231-420, 500-615)
- server/scripts/e2e-round-log.ts (full)
- server/scripts/e2e-driver-helped.test.ts, e2e-driver-leftover.test.ts (createSteps test patterns), e2e-round-log.test.ts

Files Allowed To Change:
- server/scripts/e2e-driver.ts
- server/scripts/e2e-round-log.ts
- server/scripts/e2e-round-log.test.ts (append only)
- server/scripts/e2e-driver-replay.test.ts (append only)

Constraints:
- Read /Users/ryankenny/Projects/CodingHarnessv2/.harness/tasks/_M63zzzzzzg-rules.txt and follow every line.
- Do not change e2e-driver-core.ts, e2e-driver-sessions.ts or e2e-replay.ts. If something there blocks you, return BLOCKED and say what.
- Tests never run the real e2e-replay.ts or start any server; use a fake command.

Tests (run as two foreground groups):
cd server && bun test scripts/e2e-driver-replay.test.ts scripts/e2e-driver.test.ts scripts/e2e-driver-core.test.ts scripts/e2e-driver-max-rounds.test.ts scripts/e2e-driver-recheck.test.ts
cd server && bun test scripts/e2e-round-log.test.ts scripts/e2e-round-log-recheck.test.ts scripts/e2e-round-log-standing-ok.test.ts scripts/e2e-driver-sessions.test.ts scripts/e2e-run-table.test.ts scripts/e2e-driver-helped.test.ts && bun run typecheck

Return:
- Summary, Files changed, Tests run, Test result (pass/fail counts per group), Unresolved issues
