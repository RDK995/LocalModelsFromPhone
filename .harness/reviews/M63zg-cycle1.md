# M63zg review - cycle 1 (full milestone)

Verdict: CHANGES REQUIRED

Diff: `git diff 4bbf65ed cc9a0a5c` on m63zg-retry-keeps-checks.

Validation (re-run by reviewer, foreground): `bun run typecheck` clean; focused command from the milestone's Validation section, 7 files, **39 pass / 0 fail**, 699 expect() calls, 99.6s. Full log: `.harness/evidence/M63zg-review.log`. Full suite not run: the owner ruled it runs once, at batch end (M63zh, AC131).

Reviewer probe (a temporary test copy of `featureRetryKeepsChecks.test.ts` with one added case, deleted after the run; output appended to the evidence log): after re-plan the rest, cancelling the replanned job 1 while it waited for check approval and then choosing try again produced a job that was `queued` with a `checks_carried` event naming the **pre-replan** job 1. It carried the old checks ("Shout at Ann"), not the replanned job's fresh check. See finding 1.

Existing-test edit (AC131): `featureRetrySkip.test.ts` "M60-AC2 ..." is listed in Evidence. It falls in the owner-OK'd category "a retry proposing its checks again and waiting for approval", and its other assertions are unchanged. No other existing test was edited. OK.

## Acceptance criteria

Acceptance Criterion:
M63zg-AC1 - try again carries the most recently approved set exactly (with labels), no proposal, no approval wait, fresh 4 attempts and fresh FR131 send-back, with and without a note.

Implementation Evidence:
`server/src/jobs/featureJobs.ts` approvedChecksOfEarlierTry / retryFeatureJob -> makeJobOf -> featureRewrite.ts -> startFeatureJob -> JobService.create (`carried_checks`); `server/src/jobs/jobs.ts` proposeScenarios carried branch (queues with `approved_scenarios`, `checks_carried` event); sendBackUntestable sets `carried_checks_sent_back`, read by openUntestableSendBack / usedUntestableSendBack.

Test Evidence:
`server/src/http/featureRetryKeepsChecks.test.ts`, the three tests named 'M63zg-AC1: ...' (carried set toEqual approved with label "new", proposals [], waiting_for null, queued; note reaches every call and the checks stay carried; a third try carries the most recent set; 4 fresh step_definitions calls, its own single send-back, stuck after 8 calls with steps_tried 4). All pass.

Result:
PASS

Acceptance Criterion:
M63zg-AC2 - request still rewritten (FR105), questions still asked (FR66); with no earlier approved checks the new try proposes as before.

Implementation Evidence:
The carried branch is inside proposeScenarios, so it runs after the rewrite and the questions. When nothing is carried the normal proposal path is unchanged.

Test Evidence:
'M63zg-AC2: with no earlier try approved, the new try proposes as before and waits for approval'; 'M63zg-AC2: a carried new try is rewritten and asks its questions first; ...'. Both pass.

Result:
PASS

Acceptance Criterion:
M63zg-AC3 - re-plan the rest still rewrites the checks of the jobs it replans rather than carrying an earlier try's approved checks.

Implementation Evidence:
The re-plan approval calls `makeJobOf(...)` without `getJob` or carried checks (`server/src/http/featureRoutes.ts:432`), so the job a re-plan makes proposes fresh checks.

Test Evidence:
'M63zg-AC3: re-plan the rest on a paused job with approved checks makes a fresh proposal for its new job and carries no checks'. Passes.

Result:
PASS (as worded: the job the re-plan makes proposes fresh checks). The criterion's intent breaks one step later, on a try again of that replanned job. That is recorded as finding 1 rather than failing this criterion.

## Findings

### 1

Severity:
IMPORTANT

Problem:
After re-plan the rest, try again on a replanned job carries the approved checks of the job that was replaced, which is a different planned job. `approvedChecksOfEarlierTry` matches `feature.jobs` entries by plan number only (`entryIndex(...) !== index`) and walks back past any re-plan. So if the replanned job N has no approved checks of its own (for example it was cancelled, stuck or not agreed while waiting for check approval), the scan reaches the pre-replan job N's `approved_scenarios` and carries them. They are queued with no proposal and no owner approval.

Evidence:
`server/src/jobs/featureJobs.ts` approvedChecksOfEarlierTry (the loop over `feature.jobs` using `entryIndex`). The reviewer probe in `.harness/evidence/M63zg-review.log` reproduced it: the new try was `queued`, its `checks_carried` event named the pre-replan job, and its approved scenarios were ["Shout at Ann"] (the old checks), not the re-plan's "Shout freshly at Ann".

Why it matters:
FR132 carries checks only from "an earlier try of the same planned job". FR106 says re-plan the rest "rewrites the checks of the jobs it replans". Here, checks the owner never approved for this planned job (written for a request the re-plan replaced) skip both the proposal and the approval and go straight to the step definitions and the work.

Suggested correction:
Limit the scan to tries of the current plan's job N. One way: find the latest `feature.replans` entry with `from_index <= index` and skip `feature.jobs` entries made before its `approved_at`. Take the job's `created_at` from `getJob`, or record the re-plan round on each `feature.jobs` entry. Add a server test through POST /v1/features/{id}/replan, plan/approve, cancel of the replanned job while it waits for approval, then POST try-again. It should assert the new try proposes and waits for approval, has no `checks_carried` event and no `carried_checks`.

### 2

Severity:
IMPORTANT

Problem:
A carried try's FR67 mislabel send-back is not recorded. T1 fixed this for the FR131 untestable send-back, but not for the mislabel one. `sendBackMislabelled` marks `approved.checks_sent_back` only when an approved proposal exists, and a carried try has none. So the send-back reasons and the red-gate output are dropped, and the send-back is not counted.

Evidence:
`server/src/jobs/jobs.ts` sendBackMislabelled (`const approved = ...find(p => p.decision?.kind === "approved" && !p.checks_sent_back)`, then `if (approved) approved.checks_sent_back = ...`). The places that read it all use `job.proposals[*].checks_sent_back` only:
- sendBacksUsed (~line 282)
- settledKeepsWorking (~line 219)
- the scenario-review request's sent-back block (~line 3870)
- the proposal request's sent-back block (~line 3927)

Why it matters:
When a carried try's red gate sees mislabelled scenarios, the job goes back to the proposer without telling it why. The new proposal and its review get no "labels did not match" feedback and no settled keeps-working names, so the same mislabel is likely again. The carried try also gets one more mislabel send-back than MAX_MISLABEL_SEND_BACKS allows (the first is not counted). FR132 says the carried try "goes on to its step definitions" like an approved try, and FR67's send-back rules belong to that stage.

Suggested correction:
Record the note on the job when there is no approved proposal, mirroring `carried_checks_sent_back`. For example, add `Job.carried_checks_mislabel_sent_back?: MislabelSendBack & { at: string }`. Include it in sendBacksUsed, settledKeepsWorking and both prompt builders. Add a test where a carried try's red gate reports a mislabel streak. It should assert the re-proposal request carries the mislabel reasons and that the send-back counts toward the cap.
