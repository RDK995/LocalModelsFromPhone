TASK M63zzzzzo-T2   (tier: Mid, model sonnet, reason ORDINARY_IMPLEMENTATION)

Read first: .harness/tasks/_M63zzzzzo-rules.txt (session rules, test groups).

Goal:
FR231 (2). In server/scripts/e2e-driver.ts steps.run (~436-525), the one not-cleared retry (FR230 (3)) also covers a run that was asked to resume (resumeFrom set) but fell back to a fresh run. Built red -> green -> refactor with a new test file.

Relevant Requirements:
FR231 (2) and AC230 in .harness/requirements.md (grep -n 'FR231' / 'AC230').

Exact behaviour:
Today: `const first = await runOnce(); if (resumeFrom || !first.out.finished) return first.out;` then the not-cleared regex, say(...), restartServer([held[2]]), `return (await runOnce()).out;`.
Change:
- Skip the retry only when the run really resumed: i.e. return first.out when !first.out.finished, or when resumeFrom is set and first.out.resumed === true (runOnce already sets resumed = !/^fresh run:/m.test(r.output) when resumeFrom is set). When resumeFrom is not set, behaviour is exactly as today.
- When resumeFrom was set and resumed is false (the runner printed a "fresh run:" line) and the output/report says "the test server was not cleared: job <id> of project <other> is ..." with <other> !== feature: same say line, same restartServer([other]) (stop, status, move-aside --project <other>, start, status), and ONE more runner call that passes NO --resume-from (give runOnce a parameter, e.g. runOnce(resumeFrom) / runOnce(undefined), so runnerArgs gets resumeFrom undefined and therefore the ordinary fresh-run args incl. its queue check). Its result is what the step returns.
- At most one retry per run step (a second not-cleared fail is returned as the fail; never a third runner call). A really resumed run (no "fresh run:" line) is never retried. The feature's own project is never retried.
- Everything else in steps.run unchanged (the resumeFrom branch still does no driver queue-holder check or clean-up before the first call).

Acceptance Criteria (M63zzzzzo-AC2):
- a driver run with resumeFrom whose first runner call prints a "fresh run:" line and fails with "the test server was not cleared: job <id> of project <other> is ..." runs move-aside --project <other> and one more runner call without --resume-from, whose result is returned;
- a second such fail is returned as the fail (runner called exactly twice);
- a run with no "fresh run:" line (really resumed) is not retried (runner called once, no move-aside).

Tests (new file server/scripts/e2e-driver-resume-fallback-retry.test.ts):
Copy the setup style of server/scripts/e2e-driver-queue-retry.test.ts (fake runner and fake test-server commands recording their arguments). Cases: (1) resumeFrom set, fake runner's first call prints "fresh run: <reason>" and a not-cleared fail for project other -> recorded test-server calls include stop, status, move-aside --project other, start, status; runner called twice; first call's args contain --resume-from, second call's args do not; returned runId is the second run's. (2) both calls not-cleared -> second returned as fail, runner called exactly 2 times. (3) resumeFrom set, no "fresh run:" line, not-cleared output -> runner called once, no move-aside. (4) fresh fallback but the not-cleared project is the feature itself -> not retried.

Relevant Files:
- server/scripts/e2e-driver.ts (steps.run, runOnce, runnerArgs ~126-135, restartServer)
- server/scripts/e2e-driver-queue-retry.test.ts (setup pattern; its (c) and (j) cases must keep passing unchanged)
- server/scripts/e2e-driver-resume-loop.test.ts, e2e-driver-resume-run.test.ts (must keep passing)

Files Allowed To Change:
- server/scripts/e2e-driver.ts
- server/scripts/e2e-driver-resume-fallback-retry.test.ts (new)

Constraints:
- Task T1 (already committed) moved the queue-holder scan into e2e-runner.ts as queueHoldersIn; leave that alone. Follow existing repository patterns. Prompts, schemas, queue rules, move-aside, the runner script, round log unchanged. No new dependencies. Do not weaken tests. All session rules apply.

Tests:
cd /Users/ryankenny/Projects/CodingHarnessv2/server && bun test scripts/e2e-driver-resume-fallback-retry.test.ts scripts/e2e-driver-queue-retry.test.ts scripts/e2e-driver-queue-holders.test.ts scripts/e2e-driver-resume-loop.test.ts scripts/e2e-driver-resume-run.test.ts scripts/e2e-driver-resume.test.ts
cd /Users/ryankenny/Projects/CodingHarnessv2/server && bun run typecheck

Return:
- Summary
- Files changed
- Tests run (commands, verbatim bun summary lines)
- Test result
- Red evidence (the new tests failing before the change: the failing test names)
- Unresolved issues
