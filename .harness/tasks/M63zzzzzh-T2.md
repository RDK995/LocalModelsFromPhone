TASK M63zzzzzh-T2

Tier: Mid (sonnet). Routing: ORDINARY_IMPLEMENTATION — threads one new field (helped count) through the fix-loop driver's run, round-log, diagnose and plan-fix steps, with stub-step driver tests and prompt unit tests as the oracle.

Goal:
In the e2e fix-loop driver, a run that had stand-in ("helped") answers is a fail that never counts toward FR138's end condition (even when every job was approved), is written to the round log as "fail (helped N)", and goes to the diagnosis step told to cover every trap in the run (the failure that ended it, if any, and each helped answer's question), with all the diagnosis's proposed fixes then planned as one round (one fix milestone).

Relevant Requirements:
- FR225 (.harness/requirements.md lines 4574-4583): "A run with any helped answer is never a pass: its result is "FAIL (helped N)" in the report, round log and run table, and it does not count toward FR138's end condition. ... The diagnosis covers every trap in the run and its proposed fixes are planned as one round."
- FR138 (lines 1668-1677): end condition = all three features passing one after another on the same code commit.
- Already built, do not change: the runner (M63zzzzzg) writes `- Result: FAIL (helped N)` and a `## Helped answers` section (one `- job <id>, task <n>, question "<q>", options [...]: chose <i> "<label>" — <reason>` line per helped answer) to the run folder's report.md (server/scripts/e2e-runner.ts:611, :630-632), and exits 1 for a helped run.
- Already built in T1 of this milestone (accepted; do not change): `RunEntry.helped?: number` in server/scripts/e2e-round-log.ts — `appendRun` writes `- Result: fail (helped N)` when helped > 0; the run table renders `FAIL (helped N)`.

Acceptance Criteria:
- M63zzzzzh-AC2: Driver tests show a helped run with every job approved not counted as a pass toward FR138's end condition.
- M63zzzzzh-AC3: Driver tests show the diagnosis step for a helped run given every trap in the run (each helped answer's question included) and its proposed fixes planned as one round.

Design (decided; follow it):
1. server/scripts/e2e-driver-core.ts: add `helped?: number` to `RunResult` (line ~16) and to the `RoundLogSink.addRun` entry (line ~66). In `runLoop` (~line 317) pass `helped` to `roundLog.addRun` when > 0. A run with `helped > 0` is never treated as a pass: guard the pass branches (~lines 326 and 332) so a run whose `result` is "pass" but `helped > 0` is handled as a fail (defence in depth; the run step should already give "fail"). The streak resets to 0 as for any fail.
2. Give the helped count to the later steps through optional trailing arguments (existing callers and stubs keep working): `diagnose(runId, opts?: { helped?: number })` and `planFix(runId, round, opts?: { helped?: number })` in `DriverSteps`; the core passes `{ helped }` when the run had helped > 0.
3. server/scripts/e2e-driver.ts `run` step (~lines 418-446): after reading report.md, parse `^- Result: FAIL \(helped (\d+)\)` (multiline). When N > 0, return `result: "fail"` (even if the runner's exit code was 0) and `helped: N`. Otherwise unchanged. The round-log adapter `addRun` (~line 160) passes `helped: entry.helped` into `appendRun`. `diagnose` and `planFix` put `helped` into their `sessionContext(...)`.
4. server/scripts/e2e-driver-sessions.ts: add `helped?: number` to `SessionContext` (line ~43). In `diagnosePrompt` (~line 151), when `ctx.helped` > 0, add a paragraph saying: this run had N helped answers — a stand-in answered N task questions for the owner (listed under `## Helped answers` in report.md); a helped run is never a pass; every helped question is a trap to diagnose; diagnosis.md must cover every trap in the run — the failure that ended the run (if any) and each helped answer's question, naming each one — with a proposed fix for each trap under `## Proposed fix`; set fix_proposed true when any trap has a proposed fix. In `planFixPrompt` (~line 183), when `ctx.helped` > 0, add: the diagnosis covers several traps from one helped run; plan every proposed fix in it together as the ONE milestone of this round (do not leave any trap's fix for a later round). With helped absent or 0, both prompts are byte-for-byte as today.

Relevant Files:
- server/scripts/e2e-driver-core.ts (396 lines; runLoop from ~199; run/addRun ~311-325; pass/streak ~326-341; diagnose ~345; plan-fix ~356-362)
- server/scripts/e2e-driver.ts (898 lines; round-log adapter ~155-185; sessionContext ~261; run step ~400-446; diagnose ~448-470; planFix ~472-485)
- server/scripts/e2e-driver-sessions.ts (SessionContext ~43-52; diagnosePrompt ~151-181; planFixPrompt ~183-211)
- server/scripts/e2e-round-log.ts (read only: RunEntry.helped from T1)
- Tests for patterns: server/scripts/e2e-driver-core.test.ts (551 lines, stub steps), server/scripts/e2e-driver-sessions.test.ts (580 lines, prompt tests), server/scripts/e2e-driver.test.ts (1079 lines, driver with stub children)

Files Allowed To Change:
- server/scripts/e2e-driver-core.ts
- server/scripts/e2e-driver.ts
- server/scripts/e2e-driver-sessions.ts
- server/scripts/e2e-driver-helped.test.ts (new; put the new tests here)
- server/scripts/e2e-driver-sessions.test.ts and server/scripts/e2e-driver-core.test.ts (add new tests only, if you prefer them there; no existing assertion changed)

Constraints:
- Follow existing repository patterns. Do not change unrelated behaviour. No new dependencies. Do not weaken tests; do not change or remove any existing test assertion (existing stubs must still compile and pass — that is why the new step arguments are optional).
- Red -> Green -> Refactor: write the new tests first, see them fail, then implement.
- Tests never spawn a real claude, never touch the owner's real server (127.0.0.1:7789), and never start the real e2e driver.
- Run tests from server/, in the foreground, at most ~8 files per bun test invocation; never background a command. No full suite.
- Do not commit; do not git stash; do not touch .harness/ or the untracked files under reports/, research_notes/, server/fixtures/, server/scripts/e2e-runner-package.test.ts, server/src/jobs/orkerTurn.ts. No change under server/src.

Tests:
- `cd server && bun test scripts/e2e-driver-helped.test.ts scripts/e2e-driver-core.test.ts scripts/e2e-driver-sessions.test.ts scripts/e2e-driver.test.ts scripts/e2e-round-log.test.ts scripts/e2e-run-table.test.ts`
- `cd server && bun test src/jobs/gateCorpus.test.ts` (FR221 gate corpus, must pass unchanged)
- `cd server && bun run typecheck`

The new tests must show:
(a) core, stub steps: every run of every feature returns `{ finished: true, result: "fail", helped: 1, ... }` with a runnerReason saying all jobs were approved — the loop never finishes with "end-condition"; the round log stub's addRun received `helped: 1`; and a mixed sequence (feature A pass, feature B helped, feature C pass, ...) does not reach the end condition on the helped run (streak reset).
(b) core: a run with `result: "pass"` but `helped: 2` is handled as a fail (diagnose called, no streak).
(c) core: diagnose and planFix stubs receive `{ helped: N }` for a helped run, and exactly one planFix call (one milestone) is made for that run's round.
(d) driver run step (stubbed runner child writing a report.md with `- Result: FAIL (helped 2)` and exit code 0 or 1): result "fail", helped 2; the round log file gets `- Result: fail (helped 2)`.
(e) sessions: `sessionPrompt("diagnose", { ..., helped: 2 })` names the 2 helped answers, says each helped question is a trap and that diagnosis.md must cover every trap; `sessionPrompt("plan-fix", { ..., helped: 2 })` says to plan every proposed fix together as the one milestone of this round; with helped absent the prompts equal today's (assert the new text is absent).

Return:
- Summary
- Files changed
- Tests run (each command, exit status, pass/fail/expect counts)
- Test result
- Unresolved issues
