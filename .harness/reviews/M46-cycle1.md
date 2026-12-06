# M46 review - cycle 1

Verdict: CHANGES REQUIRED
Scope: full milestone, git diff aa6dd07..249ce61
Validation re-run at 249ce61: server 947 pass/0 fail, tsc exit 0; mobile 850 pass/0 fail, tsc exit 0 (.harness/evidence/M46-review.log)

| Criterion | Result |
|---|---|
| M46-AC1 | PASS |
| M46-AC2 | PASS |
| M46-AC3 | FAIL |
| M46-AC4 | PASS |

Findings: 0 BLOCKER, 1 IMPORTANT (F1), 2 OPTIONAL


Acceptance Criterion: M46-AC4 (all tests pass; existing chat/web/deep research tests unchanged)
Implementation Evidence: test files insertion-only (git diff --numstat: 4 files, 0 deletions)
Test Evidence: re-run at 249ce61: server 947 pass / 0 fail, tsc exit 0; mobile 850 pass / 0 fail, tsc exit 0 (.harness/evidence/M46-review.log)
Result: PASS

Acceptance Criterion: M46-AC1 (chat plain/web/deep research and model load/unload refused with exact FR73 sentence while running; allowed while waiting for you)
Implementation Evidence: server/src/http/server.ts jobRunningResponse + gates in load (~547), unload (~579), chat pre-check (~619) and same-tick re-check (~671); jobRoutes.ts returns jobRunning -> JobService.isRunning (jobs.ts ~282)
Test Evidence: server/src/http/jobsChatWaits.test.ts:140 (running refuses plain/web/deep/load/unload 409 job_running + sentence), :130 (waiting_for_you approval allows chat + load); jobsJobModel.test.ts (c) load allowed while waiting for package; jobsStop.test.ts chat 409 before / 200 after Stop
Result: PASS

Acceptance Criterion: M46-AC2 (Stop discards uncommitted work, keeps commits, stopped; resume from last commit; confirmed throw away deletes worktree+branch)
Implementation Evidence: jobs.ts stop() (~475), commitUnlessStopped, save() stopped guard, resume() idle+reset, throwAway() holding; jobRoutes.ts POST /v1/jobs/{id}/stop; worktree.ts undoLastCommit
Test Evidence: server/src/http/jobsStop.test.ts:181 (tracked edit + untracked file discarded, HEAD = task-1 commit, branch kept), :261 (resume from task 2, no re-plan), :295 (throw away 400 without confirm, deletes worktree and branch with confirm)
Result: PASS

Acceptance Criterion: M46-AC3 (starting or resuming loads the job model through the model manager under FR3, with FR6's warning when a reply is in progress; reload after another model loaded meanwhile)
Implementation Evidence: manager.ts loadAndWait; jobs.ts ensureJobModel before each running-stage model call; confirmPastReply on approve/run-queue/package answer/task answer/resume. NOT on send-back (jobs.ts sendBack ~340-366) nor on throw-away of a holding job that kicks the queue (jobs.ts ~443) - both can start a job at once without FR6 confirmation (see finding F1).
Test Evidence: jobsJobModel.test.ts (a),(d),(b) approve,(c) package answer reload,(e) load failure,(b) resume interrupted; manager.test.ts +9 tests. No test for send-back or throw-away-kick starts.
Result: FAIL (FR6 warning missing on two start paths)

Severity:
IMPORTANT

Problem:
Two owner actions start a job running at once without the FR6 confirmation, and the job's model load is then issued with confirm:true, so an in-progress chat reply is silently stopped and the model swapped. (1) POST /v1/jobs/{id}/send-back: JobService.sendBack calls scheduler.add + scheduler.kick with no confirmPastReply check; a ready_for_sign_off or stuck job is not running, so chat is allowed while the owner reviews it, and send-back can start the job immediately (start_at_once, nothing holding the queue). (2) POST /v1/jobs/{id}/throw-away on a stopped or interrupted job: chat is allowed while it holds the queue; throwing it away calls scheduler.kick(), which starts the next queued job at once. In both cases ensureJobModel -> ModelManager.loadAndWait(..., {confirm: true}) stops the owner's reply.

Evidence:
server/src/jobs/jobs.ts sendBack (~340-366, no confirm param, kick at ~364); throwAway (~407-445, kick at ~443, its `confirm` is the throw-away confirmation, not FR6); server/src/http/server.ts ~750-754 comment "The owner already confirmed at the job route (FR6), and while a job runs no chat can start, so this load is confirmed" - this assumption does not hold for these two routes; jobRoutes.ts send-back (~240) and throw-away (~260) handlers.

Why it matters:
FR73 requires that starting a job loads the job model under FR3 "with FR6's warning when a reply is in progress"; FR6 forbids a swap that stops a reply without explicit confirmation. The owner loses a reply mid-stream with no warning, on exactly the paths where chat is legitimately allowed beside a job (sign-off review, stopped job). M46-AC3 is therefore not met on these start paths.

Suggested correction:
Apply the same rule as approve/run-queue: in sendBack, `if (this.scheduler.wouldStartAdded()) this.confirmPastReply(confirm)` before mutating (reading `confirm` from the send-back body alongside `note`); in throwAway for a holding job, check whether the kick would start a queued job (e.g. a scheduler `wouldStartAfterRelease(id)` that ignores the job being thrown away) and require FR6 confirm then - a distinct field or the documented reuse of `confirm`, with the route mapping ReplyInProgressError to 409 confirmation_required. Add API tests for both paths in jobsJobModel.test.ts (409 confirmation_required without confirm and nothing changed; with confirm the reply ends and the job model loads before the first job call).

Severity:
OPTIONAL

Problem:
The commit-taken-back path of commitUnlessStopped (Stop arriving while commitPaths runs -> undoLastCommit `git reset --soft HEAD~1`, then the stop's reset) has no test; the "step that finishes after Stop" test releases a model call that was already aborted, so it exercises the save guard and the pre-commit refusal path only.

Evidence:
server/src/jobs/jobs.ts commitUnlessStopped (~378-386); server/src/jobs/worktree.ts undoLastCommit; server/src/http/jobsStop.test.ts:237

Why it matters:
This path rewrites the job branch; a mistake (e.g. undoing the wrong commit) would drop a committed task, which is what FR73 promises to keep.

Suggested correction:
Add a unit test at JobService level with a commit hook/gate that lets Stop land between commitPaths starting and returning, asserting HEAD stays at the previous task commit and the worktree is clean after idle().

Severity:
OPTIONAL

Problem:
ensureJobModel does not check whether the job's run was stopped, so a step loop that swallows the aborted-call error and retries before its next save (e.g. askTaskQuestion attempt 2) calls loadAndWait(..., {confirm: true}) for a job that is already stopped.

Evidence:
server/src/jobs/jobs.ts ensureJobModel (~1808) and askTaskQuestion loop (~1199-1240)

Why it matters:
A stopped job should never stop a reply or swap the model; today it is only prevented by timing, not by a check.

Suggested correction:
Pass the job id to ensureJobModel and throw "The job was stopped." when this.stopped(id) is true before calling the port.
