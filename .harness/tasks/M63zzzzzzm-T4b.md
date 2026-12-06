TASK (M63zzzzzzm T4b, Mid / sonnet, reason_code ORDINARY_IMPLEMENTATION: one guarded branch in the green send-back path plus a job-level route test)

Goal:
Close the AC4 own-file gap. Today (after T4, commit 56196917) the green-stage "unit" check also runs the whole-project `bun test` for a screen-drawing task test in a multi-file worktree (server/src/jobs/taskChecks.ts runTaskChecks ~249-251, runWholeSuite ~257-277). When the failure in that whole run is in the task's OWN locked test file (it passes alone, fails only when all tests run together — exactly the real failure: src/ListItem.test.tsx), the green failure path in server/src/jobs/jobs.ts (~4618-4631, the FR201 `isolationClash` branch; isolationClash itself at ~4874) detects an isolation clash, unlocks the test, deletes it and sends the task back to RED. AC4 requires instead that it is "sent back at green within the same unit check with the whole-suite output". Make a failure that came only from the whole-suite run skip the isolation-clash branch, so the task stays at green, the locked test stays locked and unchanged, and the worker's next message carries the whole-suite output.

Relevant Requirements:
.harness/requirements.md FR250 (line 5365 onward), part (3): "a failure fails the same unit check and goes back to the worker"; AC249 line 7369. Milestone criterion M63zzzzzzm-AC4 (.harness/milestones.md, "## M63zzzzzzm", line ~4375):
"Green safety net: a task whose screen-drawing test file passes alone but fails only in the whole-project run is sent back at green within the same unit check with the whole-suite output (no new check name); after its fix the job's final_unit passes; a task whose test draws no screen, or a worktree with one test file, keeps the single run."

Design (decision taken by the orchestrator):
- Mark the whole-suite failure with a typed field on runTaskChecks's failure result (for example `whole_suite: true` on the `{ ok: false, output, check: "unit", failing_scenarios }` object returned at taskChecks.ts ~251), not by matching the output text. Thread it through the result type(s) as needed (read the type of `check` at the jobs.ts call site).
- In jobs.ts, in the green failure path, do not call isolationClash (do not unlock / delete / reset to red) when the failure is marked whole_suite. Everything else in that path (isError = true, the FR118 rewrite of the locked test, the normal green feedback built from check.output) stays as it is. Do not change isolationClash's behaviour for ordinary (non-whole-suite) unit failures — FR201 tests must still pass unchanged.
- No new CheckName, no new event kind, no prompt text change, no change to planChecks output.

Acceptance Criteria:
- New route test server/src/http/jobsGreenWholeSuiteOwnFile.test.ts, built like server/src/http/jobsGreenWholeSuite.test.ts (read it; reuse its harness pattern): the task's own locked screen test file passes when run alone but fails only in the whole-project run (e.g. another earlier test file leaves rendered output on the page with no cleanup preload, so the task's getByRole("button") finds multiple elements — see server/src/jobs/rtlCleanupFixture.test.ts / taskChecksWholeSuite.test.ts for a real fixture that does this; or the closest faithful construction, explained). Assert: after the first green, job.events has no "red_test_isolation_clash" event; the task was not sent back to red (no red re-run of that task, locked test still in job.protected_tests with the same content); the worker's next green message contains the whole-suite text ("the failure appeared only when all the project's tests ran together"); job.checks has no new check name (only names that existed before); after the worker's fix the task passes and the job's final_unit check has exit_status 0.
- Red first: run the new test before the jobs.ts change and save the failing output to .harness/evidence/M63zzzzzzm-T4b-red.log.
- Existing tests pass unchanged, including the FR201 isolation-clash route tests (grep server/src/http for "isolation" / "red_test_isolation_clash" and include them in your run, max ~8 files per run).

Relevant Files:
- server/src/jobs/taskChecks.ts, server/src/jobs/jobs.ts (~4560-4640 green failure path, ~4874 isolationClash)
- server/src/http/jobsGreenWholeSuite.test.ts, server/src/jobs/taskChecksWholeSuite.test.ts (T4's tests, must still pass)

Files Allowed To Change:
- server/src/jobs/taskChecks.ts
- server/src/jobs/jobs.ts
- server/src/http/jobsGreenWholeSuiteOwnFile.test.ts (new)
- .harness/evidence/M63zzzzzzm-T4b-red.log (new)
- .harness/evidence/M63zzzzzzm-T4b-worker.log (new, your command outputs)

Constraints:
- Read /Users/ryankenny/Projects/CodingHarnessv2/.harness/tasks/_M63zzzzzzm-rules.txt and follow every line (no other worker is editing jobs.ts now).

Tests:
cd server && bun test src/http/jobsGreenWholeSuiteOwnFile.test.ts src/http/jobsGreenWholeSuite.test.ts src/jobs/taskChecksWholeSuite.test.ts <the FR201 isolation-clash route test file(s) you found> && bun run typecheck
(and, once at the end: cd server && bun test src/jobs/planReplay.test.ts src/jobs/redReplay.test.ts)

Return:
- Result (PASS/FAIL/BLOCKED), Summary, Files changed, Tests run (exact commands), Test result (pass/fail counts), Red evidence, planReplay/redReplay counts, Unresolved issues
