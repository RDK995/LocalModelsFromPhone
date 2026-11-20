TASK  M63zzzzzzw T1b — finish and prove T1 (write-time refusal of impossible checks) after the owner's decision
Tier: Mid (sonnet). Routing: reason_code ORDINARY_IMPLEMENTATION — finishing an already-built rule pass, tidying two owner-approved test samples and one new test's set-up; clear unit-test oracle. Enters at attempt 3 (Mid). T1's earlier Mid attempt stopped BLOCKED on an owner matter (now decided), not on a coding failure.

Standing rules: read and obey /Users/ryankenny/Projects/CodingHarnessv2/.harness/tasks/_M63zzzzzzw-rules.txt first. T2 and T3 are committed; no other worker runs at the same time as you, so ignore that file's line about parallel workers.

The full task (goal, exact refusal reasons, move rule, movedStepsDetail format, required new test cases) is in /Users/ryankenny/Projects/CodingHarnessv2/.harness/tasks/M63zzzzzzw-T1.md. Read it; everything there still applies, except as changed below.

Previous Attempt (T1, Mid/sonnet attempt 3, BLOCKED):
- Built and left UNCOMMITTED in the tree (keep and build on it; do not discard): server/src/jobs/checkMenu.ts (new last rule pass in checkMenuProposal, MenuStepMove optional kind "open-first", movedStepsDetail split), new untracked server/src/jobs/checkMenuImpossibleOrder.test.ts (13 cases), server/src/http/scenarioReviewMenuInteraction.test.ts (test (4): lookScenario gains `then: [pick("the file {string} exists", "package.json")]` — the owner-approved swap).
- Failing then: checkMenuMoveGroup.test.ts tests 1 and 2 (samples not yet tidied), server/src/http/jobsImpossibleCheck.test.ts case (a).
- Red step was skipped. This attempt MUST show the new tests failing against the pre-T1 code (see "Red proof").

What changed — owner decision 2026-11-20 ("Allow the one-line change (Recommended)"), this milestone only:
1. server/src/jobs/checkMenuMoveGroup.test.ts test 1 (lines ~19-31): the sample's `when` becomes
   [step("I read the project's package.json"), step("I run the project command {string}", "bun run typecheck"), step("the command succeeded")]
   and line 27's expected list becomes ["I read the project's package.json", "I run the project command {string}"].
   Lines 28-30 and every other expect line in the file UNCHANGED.
2. checkMenuMoveGroup.test.ts test 2 (lines ~33-46): sample only — give that scenario a `when` that includes a run step, e.g.
   when: [step("I read the project's package.json"), step("I run the project command {string}", "bun run typecheck")]. No expect line changes.
3. server/src/http/jobsImpossibleCheck.test.ts (this milestone's own new file from T3): case (a)'s scenario is now refused at write time. Change ONLY its set-up so it still reaches the same locked failure output (e.g. a scenario that passes the write-time rules — such as one with a run step — while the stubbed scenarios-check output still prints this run's "no project command was run before this step" failure; or freeze the scenario directly). Keep every assertion of that file exactly as it is.
No other existing test file may change. If any other existing test fails because of the new rules, or any other expect line would need to change: STOP and return BLOCKED with file:line and the assertion.

Red proof (required, non-destructive; never stash/reset/checkout/restore in the main tree):
- Create a throwaway worktree at commit 39391151: `git -C /Users/ryankenny/Projects/CodingHarnessv2 worktree add --detach /tmp/m63w-red 39391151`
- Symlink deps: `ln -s /Users/ryankenny/Projects/CodingHarnessv2/server/node_modules /tmp/m63w-red/server/node_modules`
- Copy your new test into it: `cp /Users/ryankenny/Projects/CodingHarnessv2/server/src/jobs/checkMenuImpossibleOrder.test.ts /tmp/m63w-red/server/src/jobs/`
- Run `cd /tmp/m63w-red/server && bun test src/jobs/checkMenuImpossibleOrder.test.ts 2>&1 | tee /Users/ryankenny/Projects/CodingHarnessv2/.harness/evidence/M63zzzzzzw-T1b-red.log` — it must show the refusal/move cases FAILING (cases that assert today's behaviour, e.g. a group move alone, may pass).
- Remove it: `git -C /Users/ryankenny/Projects/CodingHarnessv2 worktree remove --force /tmp/m63w-red`
Report the red pass/fail counts.

Also check while you are there (review the uncommitted checkMenu.ts code, fix if wrong):
- The refusal reason for (a) uses the step's real group keyword (Given/When/Then) as T1.md specifies.
- movedStepsDetail with only group moves is byte-identical to the pre-T1 string (checkMenuImpossibleOrder.test.ts must assert this against the literal old format).
- An open-first move alone still produces the checks_menu_steps_moved event (callers in jobs.ts / featurePlan.ts emit when `moved` is non-empty); state in your return where you checked this.

Files Allowed To Change:
- server/src/jobs/checkMenu.ts (checkMenuProposal, MenuStepMove, movedStepsDetail, small helpers; menu entries NOT changed)
- server/src/jobs/jobs.ts and server/src/jobs/featurePlan.ts (only if an open-first move alone would not produce the moved event; minimal)
- server/src/jobs/checkMenuImpossibleOrder.test.ts (new)
- server/src/http/jobsImpossibleCheck.test.ts (set-up only, assertions kept)
- server/src/jobs/checkMenuMoveGroup.test.ts (only items 1 and 2 above)
- server/src/http/scenarioReviewMenuInteraction.test.ts (the existing test (4) swap only; already done)
- .harness/evidence/M63zzzzzzw-T1b-*.log (your logs)

Tests (each in the foreground, separate runs):
- cd server && bun test src/jobs/checkMenuImpossibleOrder.test.ts src/jobs/checkMenu.test.ts src/jobs/checkMenuMoveGroup.test.ts src/jobs/checkMenuSelectorBlank.test.ts src/jobs/checkMenuTestRunnerOutput.test.ts src/jobs/checkMenuProposal.test.ts src/jobs/checkMenuPythonProposal.test.ts src/jobs/checkMenuPython.test.ts
- cd server && bun test src/http/scenarioReviewMenuInteraction.test.ts src/http/jobsImpossibleCheck.test.ts src/http/jobsLockedSameFailure.test.ts src/http/jobsCheckMenu.test.ts src/http/jobsCheckMenuGate.test.ts src/http/jobsPythonCheckMenu.test.ts src/http/featurePlanEmptyCheck.test.ts
- cd server && bun test src/jobs/gateCorpus.test.ts src/jobs/planReplay.test.ts src/jobs/redReplay.test.ts
- cd server && bun run typecheck

Acceptance (for this task):
- New test file covers T1.md's cases (a), (b), (c), shown failing at 39391151 and passing now.
- All four test commands above exit 0.
- `git diff d8ee9f2f -- server/src/jobs/checkMenuMoveGroup.test.ts` changes only the samples of tests 1 and 2 plus line 27's expected list; `git diff d8ee9f2f -- server/src/http/scenarioReviewMenuInteraction.test.ts` is the one-line test (4) swap; checkMenuSelectorBlank.test.ts unchanged.

Return:
- Summary
- Files changed
- Red proof counts
- Tests run (each command, pass/fail counts, exit status)
- Test result (PASS / FAIL / BLOCKED)
- Unresolved issues
