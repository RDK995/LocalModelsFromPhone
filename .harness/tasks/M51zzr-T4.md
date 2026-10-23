TASK M51zzr-T4 — diagnose the 5 end-of-batch suite failures (read-only)

Routing: tier Top, model opus, reason_code AMBIGUOUS, detail: unclear regressions across shared job code (M51zzq ladder/send-back rung and M51zzr guidance); must decide per failure whether new code is wrong or an old test conflicts with agreed FR67/FR71/AC77/AC78 text — that decision has no test oracle and decides whether an owner OK is needed.

Goal:
For each failing test below, find which commit in 529160287d8c3fd6f469744d4c6508f21ea7c9cb..05a1b47 (the M51zzq + M51zzr batch) first makes it fail, explain the mechanism from the code, and classify it. Change no source or test file.

Failing tests (T3 end-of-batch run at 05a1b47, each fails alone too; logs .harness/evidence/M51zzr/suite/alone-*.log, summary .harness/evidence/M51zzr/suite/full-suite-summary.md):
1. server/scripts/m51-live-jobs.test.ts "M51 live-jobs driver > answers every task question with the spec's choice, not just the first" (line 255: expected ready_for_sign_off, got stuck)
2. server/scripts/m51-live-jobs.test.ts "a job waiting for a task question with no scripted answer is a driver failure at once, and the rest are not run" (line 273: results[0].error not a string)
3. server/src/http/jobsModelReplies.test.ts M51g-AC1 "split and task_question calls also record their replies" (line 203: waiting_for null, expected task_question)
4. server/src/http/jobsThinkingOff.test.ts FR81 "M51r-AC1, M51r-AC2: every job request carries think:false, and attempt 3 starts clean and fresh" (line 139: waiting_for null, expected task_question)
5. server/src/http/jobsRedGatePython.test.ts M51c-AC1 "the step-definition request says the code is not written yet, pyright is strict..." (line 360: request does not contain the Python FAREWELL_STEPS constant). Expected cause: M51zzr T1 (05a1b47) changed the Python example in server/src/jobs/stepDefinitions.ts per AC78, and this old test's FAREWELL_STEPS is a verbatim copy of the old Python example — the Python twin of the TypeScript constant the owner already allowed to be updated in jobsRedGate.test.ts. Confirm or refute.

Classify each as exactly one of:
- OLD_TEST_CONFLICTS_WITH_AGREED_RULE: the new behaviour is what the agreed text (requirements FR67, FR71, AC77, AC78; .harness/requirements.md) requires for that test's fixture; the old test's fixture/expectation encodes the pre-amendment behaviour. State the smallest test edit that would keep the test checking what it was written to check (as M51zzq did for the M45 ladder test: make a fixture's failure a different kind so the new rung does not step in), quoting the agreed text that makes the new behaviour correct.
- CODE_BUG: the new code does something the agreed text does not require (e.g. the send-back rung fires when the agreed conditions are not met). Quote the agreed condition and show the fixture does not meet it; name the code location.
- OTHER (explain; e.g. environment, flakiness — only if shown, e.g. it passes at the commit before and fails at the first bad commit for an unrelated reason).

Method:
- Do NOT modify the main working tree at /Users/ryankenny/Projects/CodingHarnessv2 (no checkout, stash, reset). For older commits, use `git worktree add <scratchpad dir>/wt-<sha> <sha>` (scratchpad: /private/tmp/claude-501/-Users-ryankenny-Projects-CodingHarnessv2/eca4f372-2c2a-4a3e-b29a-ad595c8d2839/scratchpad), symlink server/node_modules (and mobile/kits/shared deps as needed) from the main tree, run only the failing files there, then `git worktree remove` it. Commits of interest: `git log --oneline 529160287d..05a1b47` (M51zzq T1 dee35a4, T5 722bda2, cycle-1 fixes, M51zzr T2 90aeeb2, T1 05a1b47).
- Run each test file in the FOREGROUND with `perl -e 'alarm shift; exec @ARGV' 570 bun test <file>`; never in the background, never the whole suite.
- Read the failing tests, their fixtures, and the relevant code in server/src/jobs/jobs.ts (the locked-check send-back rung, sameLockedScenario, failedScenarioNames) in full.

Files Allowed To Change:
- .harness/evidence/M51zzr/T4-diagnosis.md (new)
- .harness/evidence/M51zzr-T4-worker.log (new)

Constraints:
- No source or test edits. No live action (do not contact 127.0.0.1:7789), no server restart. Do not touch .harness/evidence/M51zzi/. Never commit, stash, reset, or checkout in the main tree. Remove any worktree you add.

Tests:
cd /Users/ryankenny/Projects/CodingHarnessv2/server && perl -e 'alarm shift; exec @ARGV' 570 bun test scripts/m51-live-jobs.test.ts src/http/jobsModelReplies.test.ts src/http/jobsThinkingOff.test.ts src/http/jobsRedGatePython.test.ts   (expected to FAIL at HEAD with the 5 failures above; the diagnosis explains them)

Return:
- Summary
- Per failure: first bad commit (with the passing parent shown), mechanism (file:line), classification, quoted agreed text, smallest fix (test edit or code change)
- Files changed
- Tests run
- Unresolved issues
