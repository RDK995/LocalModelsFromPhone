TASK M63v-T1d — finish T1: change only the second scripted model answer of featurePlanChecks "M63h-AC5" so it fits FR119

Tier: Cheap (haiku). Routing: reason_code BOUNDED_LOW_RISK — one scripted reply in one existing test; every assertion stays; settled by running the focused tests.

Context:
T1 (packets .harness/tasks/M63v-T1.md, M63v-T1b.md, M63v-T1c.md) is implemented and UNCOMMITTED in the working tree. FR119: after each checks attempt, valid checks are saved at once; the next attempt asks ONLY for the jobs still without checks, and an answer naming a job that was not asked for is refused ("names job N, which is not one of the jobs asked for").

Problem: server/src/http/featurePlanChecks.test.ts test
"M63h-AC5: the record holds every checks call and every set of checks proposed, kept after a rejection"
scripts [ENOUGH, PLAN, NO_CHECK_FOR_2, GOOD, PLAN2, GOOD3]. Attempt 1 (NO_CHECK_FOR_2) saves job 1's check; attempt 2 asks only for job 2, but GOOD also names job 1, so it is refused and the assertion at ~line 281 ([[false,1],[true,2],[true,1]]) fails.

Owner OK (2026-10-29, standing class OK, recorded in .harness/milestones.md M63v "Owner decision (2026-10-29, third ..."): change ONLY scripted (made-up) model answers; every assertion stays exactly the same.

What to do:
- In that one test only, replace the 4th scripted reply GOOD with a test-local constant declared inside the test, e.g. `const JOB_2_ONLY = checksOf([["Greeting shouts", 2]]);`, so the list becomes [ENOUGH, PLAN, NO_CHECK_FOR_2, JOB_2_ONLY, PLAN2, GOOD3].
- Do not change the shared GOOD constant or any other test. Do not edit production code. Do not change any assertion.

Relevant Requirements:
- .harness/requirements.md FR119 *Progress saved*, *Retries start clean*; AC122, AC123

Acceptance Criteria:
- M63v-AC1/AC2 (T1 part): the named test passes with every assertion unchanged; every file in the Tests command passes with 0 fail.
- The only change to server/src/http/featurePlanChecks.test.ts relative to the current working tree is inside the named test (the scripted reply and the test-local constant).

Relevant Files:
- server/src/http/featurePlanChecks.test.ts (the named test, ~lines 273-288; shared constants ~lines 36-46)

Files Allowed To Change:
- server/src/http/featurePlanChecks.test.ts (only inside the named test)

Constraints:
- Do not weaken tests. If the test cannot pass with only its scripted replies changed, stop and return BLOCKED with the failing assertion and why.
- If any OTHER existing test fails, do not edit it: return BLOCKED naming it and the failing assertion.
- Red step: the recorded failing run in .harness/evidence/M63v-T1c-orchestrator-check.log; no new production behaviour.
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
(Use the full return contract from your instructions; write your validation log to .harness/evidence/M63v-T1d-worker.log.)
