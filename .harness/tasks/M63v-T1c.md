TASK M63v-T1c — finish T1: change only the scripted model answers of the fifth owner-OK'd test so it again produces three bad checks answers

Tier: Cheap (haiku). Routing: reason_code BOUNDED_LOW_RISK — one existing test's scripted replies changed; every assertion stays as it is; one file; settled by running the focused tests.

Context:
T1 (packets .harness/tasks/M63v-T1.md and .harness/tasks/M63v-T1b.md describe it) is implemented and UNCOMMITTED in the working tree. New rule (FR119): after each checks attempt, valid checks for any job are saved at once; the next attempt asks ONLY for the jobs still without checks (a check for a job not asked about is refused); once every job has saved checks the plan is made from them straight away.

Problem: in server/src/http/featurePlanChecks.test.ts the test
"M63h-AC3: three bad checks answers lead to a fix-up, and three bad fix-up answers pause the feature at the fix-up; the plan is not stored"
scripts [ENOUGH, PLAN, NO_CHECK_FOR_2, THREE_FOR_1, SAME_NAME, NO_CHECK_FOR_2 x3]. Attempt 1 (NO_CHECK_FOR_2) saves job 1's check; attempt 2 asks only for job 2, and THREE_FOR_1 contains a valid check "d" for job 2, which is now saved, so every job has checks and the feature never pauses (the test times out waiting for "paused"). M63h-AC4 and M63h-AC5 in the same file then fail with 409 only because this test left a feature running.

Owner OK (2026-10-29, recorded in .harness/milestones.md M63v "Owner decision (2026-10-29, second ...)"): change ONLY the scripted (made-up) model answers of that one test, so that none of them contains a valid check for the missing job (job 2); keep every assertion the test makes exactly the same (pause at the fix-up, the pause choices, no plan stored, 8 model requests, 6 checks proposals, fix-up flags, and anything else it asserts).

What to do:
- Replace the scripted replies for checks attempts 2 and 3 (and, if needed, the three fix-up replies) with answers that are each refused and supply no valid check for job 2. Prefer test-local constants declared inside that test (as T1b did for "each bad checks answer is asked again..."), and do NOT change shared constants used by other tests (NO_CHECK_FOR_2, THREE_FOR_1, SAME_NAME, etc.) if any other test uses them. Example bad answers for job 2: no check at all for job 2 (empty checks list or a check for job 1 only), or three checks for job 2 if a single job's limit of 3 is exceeded only above 3 — read featurePlan.ts validation to pick answers that are genuinely refused AND save nothing for job 2.
- Keep the total number of scripted replies at 8 so the "8 model requests" assertion still holds.
- Do not edit any other test. Do not edit production code.

Relevant Requirements:
- .harness/requirements.md FR119 *Progress saved*, *Retries start clean* (lines ~1340-1367); AC122, AC123 (lines ~2290-2299)

Acceptance Criteria:
- M63v-AC1/AC2 (T1 part): the named test passes with every assertion unchanged; M63h-AC4 and M63h-AC5 pass without edits; every file in the Tests command passes with 0 fail.
- The only change in server/src/http/featurePlanChecks.test.ts relative to the current working tree is within the named test's scripted replies (plus any test-local constants it declares).

Relevant Files:
- server/src/http/featurePlanChecks.test.ts (the named test; shared constants near lines 42-46 and 236-250)
- server/src/jobs/featurePlan.ts (read only; runChecksCall validation and retry)

Files Allowed To Change:
- server/src/http/featurePlanChecks.test.ts (only the named test's scripted replies / test-local constants)

Constraints:
- Do not weaken tests: do not remove, loosen or change any assertion. If the test cannot pass with only its scripted replies changed, stop and return BLOCKED with the failing assertion and why.
- If any OTHER existing test fails, do not edit it: return BLOCKED naming it.
- Red step: the recorded failing run in .harness/evidence/M63v-T1b-orchestrator-check.log (this test timed out); no new production behaviour.
- Do not run the full server suite (`bun test` with no file args takes ~16 min). Do not run typecheck. Run tests in the foreground only, never in the background.
- Do not touch the untracked files under reports/ and research_notes/. Do not git stash, commit, or push. Do not touch .harness/ except your log file.

Tests (run from /Users/ryankenny/Projects/CodingHarnessv2/server):
bun test src/http/featureChecksProgress.test.ts src/http/featurePlanChecks.test.ts src/http/featureReplanChecks.test.ts src/http/featureChecksFixUp.test.ts src/http/featureChecksFixUpPause.test.ts src/http/featureJobListSaved.test.ts src/http/featureChecksFreshWriter.test.ts src/http/featureChecksRoom.test.ts src/http/featureChecksRun.test.ts src/http/featureRestart.test.ts src/http/featureRecord.test.ts src/http/featureAlreadyPaused.test.ts src/http/featurePauseWayOn.test.ts src/http/featurePauseSteps.test.ts src/http/featurePause.test.ts src/http/featurePlanApproval.test.ts src/http/featureReplan.test.ts src/jobs/featureChecksFixUp.test.ts src/jobs/featureChecksCall.test.ts src/jobs/featurePlan.test.ts src/jobs/featureStore.test.ts src/jobs/featureLegacyPause.test.ts src/jobs/featureCommentary.test.ts

Return:
- Summary
- Files changed
- Tests run
- Test result
- Existing-test edit (file, test name, old -> new scripted replies; confirm no assertion changed)
- Unresolved issues
(Use the full return contract from your instructions; write your validation log to .harness/evidence/M63v-T1c-worker.log.)
