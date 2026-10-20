# M51zza review, cycle 1

Verdict: CHANGES REQUIRED
Diff: git diff 45832e2 41e1232 (branch m51zza-mislabel-send-back)
Validation (reviewer run at 41e1232, foreground): .harness/evidence/M51zza-review.log

- New tests (Replay02, Replay05, MislabelSendBack): 9/0, exit 0
- Red check: Replay02 + Replay05 with baseline 45832e2 jobs.ts/jobStore.ts: both fail (job stuck after 4 attempts); files restored
- AC5 subsets: proposals+redGate* 56/0; scenarioReview+stepDefinitionReview*+stuckReason 41/0; src/jobs redGate*+scenarios 99/0; typecheck exit 0
- Extra (startJob change): jobsRestart+jobsStop+jobsThrowAway+jobsQueue 22/0
- Architecture: change stays inside C16 (server/src/jobs); no drift

## Findings (1 IMPORTANT, 1 OPTIONAL) and criteria


Severity:
IMPORTANT

Problem:
A job sent back for mislabelled scenarios goes to "clarifying"/"waiting_for_you" while keeping its worktree and branch (sendBackMislabelled leaves job.worktree set; startJob relies on it). Neither exit path handles that new combination: cancel() refuses any job with a worktree, throwAway() refuses clarifying/waiting_for_you/not_agreed. The owner therefore cannot cancel a sent-back job, and if they reject the re-offered proposals until MAX_REJECTIONS the job becomes not_agreed with its worktree and ken-code/<id> branch left in the project for good, with no API to remove them.

Evidence:
server/src/jobs/jobs.ts:1491-1508 (send-back keeps job.worktree, state clarifying); jobs.ts:928 (cancel: `|| job.worktree` -> wrong_state); jobs.ts:657 (throwAway only for ready_for_sign_off/stuck with worktree, or interrupted/stopped/start_refused); jobs.ts:1102-1106 (reject -> not_agreed, no worktree cleanup). No test in jobsMislabelSendBack.test.ts covers cancel, throw-away or not_agreed after a send-back.

Why it matters:
Before this milestone a waiting_for_you/clarifying/not_agreed job never had a worktree, so these guards were sound; the new lifecycle transition (red gate back to the proposer) breaks that invariant. The owner loses the ability to stop a sent-back job before approving, and a rejected-out job leaks a git worktree and branch in the owner's project (FR73/FR74 throw-away promises the work can be deleted).

Suggested correction:
Either (a) on a send-back remove the worktree and branch (removeJobWorktree + deleteJobBranch) and set job.worktree = null, so the re-approved job takes the normal createWorktree path and cancel/reject behave as before; or (b) keep the worktree but let cancel() accept a sent-back job with no frozen_checks (removing its worktree and branch), and clean up the worktree/branch when reject() makes such a job not_agreed. Add API tests: cancel while waiting for approval after a send-back, and 3 rejections after a send-back leave no worktree/branch. (a) is simpler and matches "nothing in the project has changed by then".

## Acceptance criteria

Acceptance Criterion: M51zza-AC1 (job 02 replay, new scenario passes twice -> sent back on 2nd red-gate run, event + reason + trimmed output; red on c1a14fa)
Implementation Evidence: server/src/jobs/jobs.ts mislabelSigns (:155), streak in writeAndProveChecks (:1404-1410), sendBackMislabelled (:1470-1509), proposal note (:2439-2449), proposer prompt (:2707-2721)
Test Evidence: server/src/http/jobsMislabelReplay02.test.ts - passes at 41e1232 (reviewer run, 9/0 with the other new files); fails with baseline 45832e2 jobs.ts/jobStore.ts (job stuck after 4 attempts) - .harness/evidence/M51zza-review.log
Result: PASS

Acceptance Criterion: M51zza-AC2 (job 05 replay, keeps-working scenario fails twice -> same send-back; red on c1a14fa)
Implementation Evidence: as AC1 (sign keeps_working_failed)
Test Evidence: server/src/http/jobsMislabelReplay05.test.ts - passes at 41e1232; fails on baseline production files (stuck after 4 attempts) - reviewer log
Result: PASS

Acceptance Criterion: M51zza-AC3 (rewrite through FR78(A) review, sent_back note in API, not an owner rejection, fresh 4 attempts, no commit before red gate passes)
Implementation Evidence: jobs.ts sendBackMislabelled (decision stays approved, checks_sent_back marker), startJob :1053 (re-uses worktree), proposeScenarios :2439-2449, jobStore.ts JobProposal.sent_back/checks_sent_back
Test Evidence: jobsMislabelSendBack.test.ts "M51zza-AC3: ..." - review fail then pass, sent_back note, 0 rejected and 2 later rejections leave waiting_for_you (would be not_agreed if counted), 6 step_definitions calls (2+4), HEAD==base_commit before approval, frozen commit after - pass
Result: PASS

Acceptance Criterion: M51zza-AC4 (third sign after 2 send-backs -> stuck naming send-backs; single sign then different result -> no send-back)
Implementation Evidence: jobs.ts sendBackMislabelled :1480-1489; streak reset via lastSigns = new Set(signs) :1408
Test Evidence: jobsMislabelSendBack.test.ts two "M51zza-AC4" tests plus "neither breaks nor extends a streak" - pass
Result: PASS

Acceptance Criterion: M51zza-AC5 (focused subsets pass, typecheck 0)
Implementation Evidence: n/a (regression)
Test Evidence: reviewer run at 41e1232: proposals+redGate* 56/0; scenarioReview+stepDefinitionReview*+stuckReason 41/0; src/jobs redGate*+scenarios 99/0; typecheck exit 0; also jobsRestart/Stop/ThrowAway/Queue 22/0 (startJob change)
Result: PASS

Severity:
OPTIONAL

Problem:
The mislabel send-back records its job event with kind "sent_back", the same kind FR72's owner sign-off send-back uses (jobs.ts:598 vs :1506).

Evidence:
server/src/jobs/jobs.ts:598, :1506; jobQueue.ts:52 comment treats "sent_back" as the owner's send-back that queued the job.

Why it matters:
No code counts these events today (FR72's limit uses job.decisions), but a timeline or later reader cannot tell an owner send-back from an automatic checks send-back by kind alone.

Suggested correction:
Use a distinct event kind (e.g. "checks_sent_back") and update the tests' filters, or document the shared kind in the JobEvent type.
