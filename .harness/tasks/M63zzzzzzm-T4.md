TASK (M63zzzzzzm T4, Mid / sonnet, reason_code ORDINARY_IMPLEMENTATION: new conditional second run inside the existing unit check plus a job-level route test)

Goal:
Whole-suite safety net at green (FR250 (3)): when a task's test file imports @testing-library/react (or another screen library needsDomTestPreload recognises) and the worktree holds more than one unit test file, the green-stage "unit" check, after the task's own unit command passes, also runs the plain whole-project unit command (`bun test`, i.e. the project's commands.unit); a failure there fails the same "unit" check and goes back to the worker in the task.

Relevant Requirements:
.harness/requirements.md FR250 lines 5365-5410, part (3) and the route-test sentence of (4); AC249 line 7369. Milestone: .harness/milestones.md "## M63zzzzzzm" (line ~4354) criterion AC4:
"Green safety net: a task whose screen-drawing test file passes alone but fails only in the whole-project run is sent back at green within the same unit check with the whole-suite output (no new check name); after its fix the job's final_unit passes; a task whose test draws no screen, or a worktree with one test file, keeps the single run."

Design:
- server/src/jobs/taskChecks.ts runTaskChecks (~178-210): for check === "unit" that passed, when language is typescript (bun), the task's test file (PlannedTask test file field; read the type) exists and imports a screen library (reuse needsDomTestPreload or its library list from server/src/jobs/domTestPreload.ts — read it; export a small helper there ONLY if no exported one fits, and say so), and the worktree has more than one unit test file (count *.test.ts/tsx/js/jsx and *.spec.* outside node_modules; bun's own discovery rules), run words(commands.unit) in the worktree through the same allow-list check (checkCommandInWorktree) and run(). Record it with record() using check "unit" (same CheckName, command = the whole-suite command) — a second unit record. On failure return { ok:false, check:"unit", output } whose output begins "The unit check failed (<cmd>, exit N)." as now and states plainly that the task's own tests passed alone and the failure appeared only when all the project's tests ran together, followed by failureOutputForModel output. Exact wording is yours but no existing string changes.
- Skip when input.only is set to a check other than "unit". If runTaskChecks is also used for the red stage, make sure the extra run only happens at green (the stage where the unit check must pass); read the callers in jobs.ts to confirm and say how.
- Do not add a CheckName, do not change planChecks's output (existing tests assert it), do not change any prompt text.
- If wiring needs a change in server/src/jobs/jobs.ts, STOP and return BLOCKED naming what and why (another worker is editing jobs.ts now).

Acceptance Criteria:
- Unit test server/src/jobs/taskChecksWholeSuite.test.ts: real temp project (node_modules symlinked to server/node_modules as server/src/jobs/rtlCleanupFixture.test.ts does) with happydom preload only (no rtl-cleanup), files src/A.test.tsx, src/B.test.tsx, src/C.test.tsx as in rtlCleanupFixture.test.ts so that the task's own file (C) passes alone but the whole run fails: runTaskChecks with task test C returns ok:false, check "unit", output mentions the whole-suite failure and "multiple elements"; records contain two "unit" records. Then with setRtlCleanupPreload applied the same call returns ok:true. A task whose test file draws no screen -> exactly one unit record. A worktree with one test file -> one unit record.
- Route test server/src/http/jobsGreenWholeSuite.test.ts (follow server/src/http/jobsRedGreen.test.ts / jobsDomTestPreload.test.ts harness): a job where the worker's first green leaves the whole suite failing (a test that passes alone, fails together) is sent back at green with the whole-suite output in the worker's next message and no new check name in job.checks; after the worker's fix the task passes and the job's final_unit check passes (exit 0). If the http harness makes a real-bun-test whole-suite failure impractical, explain and use the closest faithful fake, keeping the "sent back at green" and "final_unit passes" assertions.
- Red first: write tests, run, save failing output to .harness/evidence/M63zzzzzzm-T4-red.log.

Relevant Files:
- server/src/jobs/taskChecks.ts, server/src/jobs/domTestPreload.ts (needsDomTestPreload), server/src/jobs/rtlCleanupFixture.test.ts (fixture pattern), server/src/jobs/jobs.ts (read only: callers of runTaskChecks)
- Existing tests that must pass unchanged: server/src/jobs/taskChecks*.test.ts (grep), server/src/http/jobsRedGreen.test.ts

Files Allowed To Change:
- server/src/jobs/taskChecks.ts
- server/src/jobs/domTestPreload.ts (only to export an existing screen-library helper/list, if needed)
- server/src/jobs/taskChecksWholeSuite.test.ts (new)
- server/src/http/jobsGreenWholeSuite.test.ts (new)
- .harness/evidence/M63zzzzzzm-T4-red.log (new)

Constraints:
- Read /Users/ryankenny/Projects/CodingHarnessv2/.harness/tasks/_M63zzzzzzm-rules.txt and follow every line.
- Another worker is editing server/src/jobs/jobs.ts at the same time (T3). Do not touch it.

Tests:
cd server && bun test src/jobs/taskChecksWholeSuite.test.ts src/http/jobsGreenWholeSuite.test.ts src/jobs/taskChecks.test.ts src/http/jobsRedGreen.test.ts src/jobs/domTestPreload.test.ts && bun run typecheck

Return:
- Result (PASS/FAIL/BLOCKED), Summary, Files changed, Tests run, Test result (pass/fail counts), Red evidence, planReplay/redReplay counts, Unresolved issues
