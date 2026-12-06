TASK

Tier: Mid (sonnet). Routing: reason_code ORDINARY_IMPLEMENTATION - one new decision rule inside the existing step-definition attempt loop of jobs.ts, with job-API tests in the existing scripted-model style.

Goal:
FR156 part 1 (milestone M63zzj, criteria AC1, AC2), in server/src/jobs/jobs.ts.
When the red-gate run of the FINAL step-definition attempt (attempt === MAX_STEP_DEFINITION_ATTEMPTS, and not a rewrite round) has mislabel signs that are ALL new_passed (one or more new scenarios passed before the work), with NO keeps_working_failed sign, NO non-crash given_when_error (the M63zzi classifier; crash errors are already treated as code errors), NO no-assertion finding, and every other new scenario failed properly, then the job takes the EXISTING FR67 mislabel send-back (sendBackMislabelled, ~line 2186) for the new_passed scenarios, instead of the FR131 untestable send-back and instead of going stuck. The reason recorded/sent must say the scenario passed before the work on the last red-gate run (e.g. `"<scenario name>" passed before the work on the last red-gate run, so it is not new`; wording may follow the existing mislabel reason style but must contain "passed before the work" and "last red-gate run"). This send-back counts toward MAX_MISLABEL_SEND_BACKS exactly as today's mislabel send-back does; when the cap is already used, the job goes stuck exactly as today. Earlier attempts keep the existing two-red-gate-runs-in-a-row rule (`lastSigns` streak, ~line 1747-2185, beside the M63zzi repeated-Given stop). The next proposal after the send-back carries the scenario as keeps_working with the settled-label note (settledKeepsWorking / applySettledLabels / SETTLED_LABEL_WHY, ~line 224-246) - that is existing behaviour of the send-back path; reuse it, do not duplicate it.
Unchanged: the two-in-a-row rule for earlier attempts, the attempt count, every check and hint, the reply formats, the runner, the FR131 single send-back limit, the mislabel cap. No prompt changes.

Relevant Requirements:
.harness/requirements.md line 2128 (FR156) and lines 3379-3387 (AC154 (a), (c)). Milestone entry .harness/milestones.md `## M63zzj` Outcome "Part 1" and "Unchanged". Diagnosis: .harness/evidence/e2e/2026-11-08T02-16-06-446Z-xf39d4/diagnosis.md (job 450a6b80: attempts 1-3 failed before the red gate, attempt 4 was the only red-gate run; one new scenario failed properly, one passed).
Planning recon: no existing test ends its last attempt with only a new_passed sign (jobsMislabelSendBack.test.ts 'a mislabel sign followed by a different result' ends on a keeps_working_failed sign; jobsStepFileChecks.test.ts gate failures are unmatched steps), so no existing expect line should change. If building finds an existing test whose assertions would have to change, STOP and return FAIL naming the test and assertion.

Acceptance Criteria:
- M63zzj-AC1: Through the job API with a scripted model (as the existing server/src/http/jobsMislabelSendBack.test.ts tests), step-definition attempts 1-3 failing before the red gate (e.g. typecheck/file-check failures or a review fail) and attempt 4's red-gate run failing one new scenario properly while another new scenario passes lead to a mislabel send-back naming the passing scenario with a reason saying it passed before the work on the last red-gate run (not stuck, not the untestable send-back), and the next proposal is offered with that scenario as keeps_working and the settled-label note. Name it "M63zzj-AC1 ...".
- M63zzj-AC2: Through the job API, (i) a last-attempt new_passed sign when the job has already used MAX_MISLABEL_SEND_BACKS makes the job stuck as today; (ii) a last-attempt run that also has a keeps_working_failed sign keeps today's outcome; (iii) a last-attempt run that also has a non-crash given_when_error keeps today's outcome; (iv) a new_passed sign on an earlier attempt alone (followed by a different result) still needs two red-gate runs in a row. Name tests "M63zzj-AC2 ...".
Put the new tests in a NEW file server/src/http/jobsLastAttemptMislabel.test.ts reusing the fixtures/helpers style of jobsMislabelSendBack.test.ts / jobsImpossibleGiven.test.ts.

Red-Green-Refactor: write the tests first and show them failing (record the red counts), then implement.

Relevant Files:
- server/src/jobs/jobs.ts
- server/src/http/jobsMislabelSendBack.test.ts, server/src/http/jobsImpossibleGiven.test.ts, server/src/http/jobsSettledLabels.test.ts (patterns to copy)

Files Allowed To Change:
- server/src/jobs/jobs.ts
- server/src/http/jobsLastAttemptMislabel.test.ts (new)

Constraints:
- Existing tests' assertions unchanged. Do not commit. Do not touch .harness.
- Obey every rule in /Users/ryankenny/Projects/CodingHarnessv2/.harness/tasks/M63zzj-HARD-RULES.txt.
- A later task (T2) will add an up-front relabel before the first step_definitions request; do not build that here.

Tests:
cd /Users/ryankenny/Projects/CodingHarnessv2/server && bun test src/http/jobsLastAttemptMislabel.test.ts && bun test src/http/jobsMislabelSendBack.test.ts src/http/jobsSettledLabels.test.ts src/http/jobsUntestableSendBack.test.ts src/http/jobsImpossibleGiven.test.ts src/http/jobsStepFileChecks.test.ts && bun run typecheck
(Foreground, generous timeout.)

Return:
- Summary (where the rule sits in the loop and how "final attempt", "not a rewrite" and "every other new scenario failed properly" are decided)
- Files changed
- Tests run (with pass/fail counts)
- Test result
- Red evidence
- Unresolved issues
