TASK M63v-T1b — finish T1: update the four existing tests the owner OK'd to FR119's retry rule, so T1's focused tests all pass

Tier: Mid (sonnet). Routing: reason_code ORDINARY_IMPLEMENTATION — test edits that must track new behaviour exactly without weakening what each test proves; judgment needed per assertion.

Context:
T1 (packet .harness/tasks/M63v-T1.md — read it first, it describes the behaviour) is implemented and UNCOMMITTED in the working tree: server/src/jobs/featurePlan.ts, server/src/jobs/featureStore.ts, new server/src/http/featureChecksProgress.test.ts, and two already-permitted edits in featurePlanChecks.test.ts and featureReplanChecks.test.ts (`toContain("That answer did not fit the form")` -> `toContain("The last answer was turned down:")`). Do NOT change T1's production code or its new test file unless a test below shows a real bug in it; if so, say so in your return.
New rule (FR119): a checks retry asks ONLY for the jobs still without saved checks (validation refuses a check for a job not asked for), retry forms are sized to those jobs, and once every job has saved checks nothing is left to ask, so the plan is made from the saved checks straight away.

Owner OK (2026-10-29, recorded in .harness/milestones.md M63v "Owner decision"): update exactly these four existing tests to the new rule:
1. server/src/http/featurePlanChecks.test.ts "M63h-AC3: each bad checks answer is asked again with the corrective note; a valid answer on attempt 2 is served" — today its attempt-2 scripted reply re-sends checks for job 1 (already saved from attempt 1) and is refused; expects accepted [false, true]. Update: make the attempt-2 reply answer only the job(s) still missing, keep asserting attempt 2 is accepted and served, and assert attempt 2 asks only for the missing job(s).
2. server/src/http/featureReplanChecks.test.ts "M63i-AC1: the checks call gets the whole list and the kept checks, refuses kept jobs and kept names, and the approved plan keeps job 1's check unchanged" — same cause: scripted retries re-send the whole new list. Update the scripted retries to answer only the new jobs still missing; keep every other assertion (kept jobs/kept names refused, job 1's check unchanged in the approved plan).
3. server/src/http/featureChecksRoom.test.ts "M63u-AC2: the fix-up form is sized to the jobs it asks about" — expects form sizes [6, 6, 6, 2]; checks retries are now sized to the 1 missing job: update to the sizes the new rule gives ([6, 2, 2, 2] per the earlier run — confirm), keeping the fix-up form assertion.
4. server/src/http/featureChecksFixUp.test.ts "M63n-AC1: when every job had valid checks but the answer was refused for another reason, the plan is stored with no fix-up call" — expects 5 model requests; now 3. Update the count to what the new rule gives and keep the assertions that the plan is stored, the same plan result, and no fix-up call.
Cascade failures in the same files (featurePlanChecks M63h-AC3 "three bad checks answers ...", M63h-AC4, M63h-AC5; featureReplanChecks M63i-AC2; featureChecksRoom "M63u-AC2: the re-plan checks form is sized to the new jobs") failed only because an earlier test left a feature running (409); they must pass after the four edits WITHOUT being edited.

Relevant Requirements:
- .harness/requirements.md lines 1340-1367 (FR119 *Progress saved*, *Retries start clean*)
- .harness/requirements.md lines 2290-2299 (AC122), and AC123 (existing-test rule)

Acceptance Criteria:
- M63v-AC1 and M63v-AC2 (checks call and re-plan checks call parts, as in .harness/tasks/M63v-T1.md): the T1 tests in server/src/http/featureChecksProgress.test.ts pass, and every file in the Tests command passes with 0 fail.
- Only the four tests named above are edited among existing tests (plus T1's two already-made permitted edits). No assertion is removed or loosened beyond what the new rule forces; each edit keeps what the test was proving.

Relevant Files:
- server/src/http/featurePlanChecks.test.ts, featureReplanChecks.test.ts, featureChecksRoom.test.ts, featureChecksFixUp.test.ts
- server/src/jobs/featurePlan.ts (read; T1's runChecksCall)
- .harness/evidence/M63v-T1-orchestrator-check.log (the 10 failures before this task)

Files Allowed To Change:
- server/src/http/featurePlanChecks.test.ts (only the test named in 1, plus T1's existing edit)
- server/src/http/featureReplanChecks.test.ts (only the test named in 2, plus T1's existing edit)
- server/src/http/featureChecksRoom.test.ts (only the test named in 3)
- server/src/http/featureChecksFixUp.test.ts (only the test named in 4)
- server/src/jobs/featurePlan.ts, server/src/jobs/featureStore.ts, server/src/http/featureChecksProgress.test.ts (T1's files; already changed; change further only for a real bug, and say so)

Constraints:
- Follow existing repository patterns (bun:test, scripted fake Ollama through the real /v1/features HTTP routes).
- Do not weaken tests. If any OTHER existing test fails, or if one of the four cannot be updated without dropping what it proves, do NOT edit it: stop and return BLOCKED naming the file, test name, failing assertion and why.
- This is a test-update task for already-implemented behaviour: the red step is the recorded failing run in .harness/evidence/M63v-T1-orchestrator-check.log; no new production behaviour is added.
- Do not run the full server suite (`bun test` with no file args takes ~16 min). Do not run typecheck. Run tests in the foreground only, never in the background.
- Do not touch the untracked files under reports/ and research_notes/. Do not git stash, commit, or push.

Tests (run from /Users/ryankenny/Projects/CodingHarnessv2/server):
bun test src/http/featureChecksProgress.test.ts src/http/featurePlanChecks.test.ts src/http/featureReplanChecks.test.ts src/http/featureChecksFixUp.test.ts src/http/featureChecksFixUpPause.test.ts src/http/featureJobListSaved.test.ts src/http/featureChecksFreshWriter.test.ts src/http/featureChecksRoom.test.ts src/http/featureChecksRun.test.ts src/http/featureRestart.test.ts src/http/featureRecord.test.ts src/http/featureAlreadyPaused.test.ts src/http/featurePauseWayOn.test.ts src/http/featurePauseSteps.test.ts src/http/featurePause.test.ts src/http/featurePlanApproval.test.ts src/http/featureReplan.test.ts src/jobs/featureChecksFixUp.test.ts src/jobs/featureChecksCall.test.ts src/jobs/featurePlan.test.ts src/jobs/featureStore.test.ts src/jobs/featureLegacyPause.test.ts src/jobs/featureCommentary.test.ts

Return:
- Summary
- Files changed
- Tests run
- Test result
- Existing-test edits (file, test name, old -> new assertion) — include T1's two earlier ones
- Unresolved issues
(Use the full return contract from your instructions; write your validation log to .harness/evidence/M63v-T1b-worker.log.)
