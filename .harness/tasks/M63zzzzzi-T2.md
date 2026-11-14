TASK M63zzzzzi-T2

Tier: Mid (sonnet). Routing: ORDINARY_IMPLEMENTATION — adds a counter and a re-check queue to the fix-loop driver's state machine and wires two inputs and one persisted count through the driver; stub-step core tests are the oracle.

Goal:
The e2e fix-loop driver counts loop fixes built since the last re-check. When a build brings that count to 5, the count restarts at 0 and, before the loop goes on, the driver runs fresh each test feature that has passed at least once (helped runs and passes resumed from a checkpoint do not count). A failing (or helped) re-check run is an ordinary loop failure: diagnose, plan the fix, build, review, restart, then re-run that feature. Each re-check run is recorded in the round log marked as a re-check.

Relevant Requirements:
- FR226 (.harness/requirements.md lines 4584-4588): "The driver counts loop fixes built since the last re-check; at 5 it runs, for real and fresh, each feature that has passed at least once (e2e-front-end-screen on 2026-11-12), before going on. A failure there is an ordinary loop failure (diagnose, fix)."
- AC225 (lines 6406-6408): "driver tests show, after the 5th built fix, a fresh run of each previously passed feature before the loop goes on, a failure there treated as a loop failure, and the round log recording it".
- FR225 (lines 4574-4583): a run with any helped answer is never a pass.
- FR137/FR138 (lines 1572-1677): the loop and its end condition (three features passing one after another on the same code commit).
- Already built in T1 of this milestone (accepted; do not change): in server/scripts/e2e-round-log.ts, `RunEntry.recheck?: boolean` (appendRun writes `- Re-check: yes (...)` as the entry's last line) and `export function passedFeatures(path: string): string[]` (features with a fresh, unhelped `pass` in a round log, first-seen order).

Acceptance Criteria:
- M63zzzzzi-AC1: Driver tests show, after the 5th built fix since the last re-check, a fresh run of each feature that has passed at least once (helped runs not counted) before the loop goes on, the count restarting after it, and no re-check after fewer than 5.
- M63zzzzzi-AC2: Driver tests show a failing re-check run treated as an ordinary loop failure (diagnose, fix).
- M63zzzzzi-AC3 (part): the round log records each re-check run and its result; focused driver tests and the FR221 gate corpus test pass.

Design (decided; follow it):
1. server/scripts/e2e-driver-core.ts
   a. `DriverDeps` gains, all optional so every existing caller and stub keeps working:
      - `passedBefore?: string[]` — features that passed at least once before this loop started (from the round log).
      - `fixesSinceRecheck?: number` — the count carried over from an earlier driver run (default 0).
      - `recheckEvery?: number` — default 5.
      - `onFixCount?(count: number): void | Promise<void>` — called with the new count every time it changes (after each built fix, and with 0 when a re-check starts), so the driver can persist it.
   b. `RoundLogSink.addRun` entry gains `recheck?: boolean`.
   c. In `runLoop`: keep a `passed` set seeded from `deps.passedBefore` (only names in `features` matter); add a feature to it on every fresh pass (`isPass && !run.resumed`, which already excludes helped runs). Keep `fixes = deps.fixesSinceRecheck ?? 0`.
   d. A "fix built" is every completed `buildAndReview(...)` — both in the main failure path and the `start.at === "build"` path. After each, `fixes += 1` and call `onFixCount(fixes)`.
   e. Re-check due: right after a built fix's `resumeOrRestart(...)` (or the start-at-build restart), when `fixes >= recheckEvery`: set `fixes = 0`, call `onFixCount(0)`, `deps.log(...)` a line naming the features to re-check, and set a queue `recheckQueue` = the features in `features` order that are in `passed`. If the queue is empty, just log that there is nothing to re-check (the count still restarts). If the resume decision had chosen to resume (`resumeFrom` set), the re-check needs fresh runs: drop the resume (`resumeFrom = undefined`), log it, and `attempt("restart", () => steps.restart(feature, true, runId || undefined))` so the test server is clean before the re-check.
   f. At the top of the main `for` loop: if `recheckQueue` is non-empty, take `feature = recheckQueue.shift()` as a re-check run (always fresh: `steps.run(feature)` with no `resumeFrom`); otherwise as today `feature = features[idx]`. Pass `recheck: true` to `roundLog.addRun` for a re-check run.
   g. A re-check run that passes (fresh, unhelped): add to `passed`, leave `idx` and `streak` unchanged, `continue` (the next queued re-check runs, then the loop goes on with `features[idx]`, the feature it was on).
   h. A re-check run that fails (or is helped): clear the rest of the queue, set `idx = features.indexOf(feature)` and go down the existing ordinary failure path unchanged (streak = 0, diagnose, problem update, no-fix / busy / round-limit stops, plan-fix, build/review, round += 1, resumeOrRestart, fix counting as in d/e). The loop then re-runs that feature as for any failure.
   i. Everything else (streak, end condition, forceFresh after a checkpoint pass, stops, alerts) is unchanged. With `fixes` never reaching `recheckEvery`, behaviour is exactly as today.
2. server/scripts/e2e-driver.ts
   a. Round-log sink `addRun` (~line 160): pass `recheck: true` into `appendRun` when `entry.recheck`.
   b. Before `runLoop` (~line 802): `passedBefore: passedFeatures(cfg.roundLogPath)` (import from ./e2e-round-log); `fixesSinceRecheck` read from `<cfg.stateDir>/recheck.json` (`{ "fixes_since_recheck": <n> }`; missing or unreadable or not a non-negative integer -> 0); `onFixCount: (n) => writeFileSync(join(cfg.stateDir, "recheck.json"), JSON.stringify({ fixes_since_recheck: n }, null, 2) + "\n")`. Put the read/write in small exported helpers (e.g. `readRecheckCount(stateDir)`, `writeRecheckCount(stateDir, n)`) so they can be unit-tested.
   c. Update the file's header usage comment with one line about the FR226 re-check and recheck.json.

Relevant Files:
- server/scripts/e2e-driver-core.ts (406 lines; DriverDeps ~108-122; RoundLogSink ~69-87; runLoop ~205; buildAndReview ~260; resumeOrRestart ~282; body ~293-386)
- server/scripts/e2e-driver.ts (903 lines; round-log sink ~150-190; main ~764-815)
- server/scripts/e2e-round-log.ts (read only; T1's additions)
- Tests for patterns: server/scripts/e2e-driver-core.test.ts (stub steps), server/scripts/e2e-driver-helped.test.ts (recent stub-step tests), server/scripts/e2e-driver-resume-loop.test.ts (resume decisions), server/scripts/e2e-driver.test.ts (driver with stub children)

Files Allowed To Change:
- server/scripts/e2e-driver-core.ts
- server/scripts/e2e-driver.ts
- server/scripts/e2e-driver-recheck.test.ts (new; put the new tests here)

Constraints:
- Follow existing repository patterns. Do not change unrelated behaviour. No new dependencies. Do not weaken tests; do not change or remove any existing test assertion (the new deps are optional so existing stubs compile and pass unchanged).
- Red -> Green -> Refactor: write the new tests first, see them fail, then implement.
- Tests never spawn a real claude, never touch the owner's real server (127.0.0.1:7789), and never start the real e2e driver.
- Run tests from server/, in the foreground, at most ~8 files per bun test invocation; never background a command. No full suite.
- Do not commit; do not git stash; do not touch .harness/ or the untracked files under reports/, research_notes/, server/fixtures/, server/scripts/e2e-runner-package.test.ts, server/src/jobs/orkerTurn.ts. No change under server/src.

Tests:
- `cd server && bun test scripts/e2e-driver-recheck.test.ts scripts/e2e-driver-core.test.ts scripts/e2e-driver-helped.test.ts scripts/e2e-driver-resume-loop.test.ts scripts/e2e-driver-leftover.test.ts scripts/e2e-driver-max-rounds.test.ts`
- `cd server && bun test scripts/e2e-driver.test.ts scripts/e2e-driver-resume.test.ts scripts/e2e-driver-resume-run.test.ts scripts/e2e-round-log-recheck.test.ts scripts/e2e-round-log.test.ts scripts/e2e-run-table.test.ts`
- `cd server && bun test src/jobs/gateCorpus.test.ts` (FR221 gate corpus, must pass unchanged)
- `cd server && bun run typecheck`

The new tests (stub steps, a recording round-log sink, maxRounds high enough) must show:
(a) AC1: features [A, B, C], passedBefore [A]; feature B keeps failing so fixes are built. After fixes 1-4 there is no re-check run (only B runs). After the 5th built fix, the next runs are: A as a re-check (addRun got recheck: true, steps.run called with no resumeFrom), then B again; onFixCount saw 1,2,3,4,5,0. Then 4 more fixes give no re-check, and the 5th after that re-checks again (the count restarted).
(b) AC1: a feature whose only pass was helped (`result: "pass", helped: 1` or `result: "fail", helped: 1`) is not re-checked; a feature that passed during the loop (fresh) is re-checked; with passedBefore [A, C] both are re-checked, in features order.
(c) AC1: `fixesSinceRecheck: 4` -> the re-check comes after the very next built fix; with nothing ever passed, the 5th fix runs no re-check but onFixCount still goes to 0.
(d) AC2: a failing re-check run of A (result fail) is followed by diagnose(A's run id), planFix, build, review (until DONE), restart, then A is run again; the remaining queued re-checks are dropped.
(e) AC1: when decideResume says resume_ok at the 5th fix, the re-check still runs fresh: a restart happens, the re-check run has no resumeFrom, and the resume is dropped.
(f) AC3: in a driver-level test using the real round-log sink (makeRoundLogSink on a temp file), a re-check run's entry has `- Result: <result>` and the `- Re-check: yes` line; readRecheckCount / writeRecheckCount round-trip, and a missing or bad recheck.json reads as 0.

Return:
- Summary
- Files changed
- Tests run (each command, exit status, pass/fail/expect counts)
- Test result
- Unresolved issues
