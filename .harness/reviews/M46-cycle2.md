# M46 review - cycle 2

Verdict: CHANGES REQUIRED
Scope: widened to the whole milestone, git diff aa6dd07..2f04868 (correction diff d51a29b..2f04868 read in full)
Validation re-run at 2f04868: server 951 pass / 0 fail, tsc exit 0; mobile 850 pass / 0 fail, tsc exit 0 (.harness/evidence/M46-cycle2-review.log)

| Criterion | Result |
|---|---|
| M46-AC1 | PASS |
| M46-AC2 | PASS |
| M46-AC3 | FAIL |
| M46-AC4 | PASS |

Findings: 0 BLOCKER, 1 IMPORTANT (F1), 1 OPTIONAL (F2)

Cycle-1 findings: F1 (send-back / throw-away start without FR6) RESOLVED - jobs.ts sendBack `wouldStartAdded()` + confirm, throwAway `wouldStartAfterRelease(id)` + `confirm_reply`, routes map ReplyInProgressError to 409; tests (f), (g), (h) in jobsJobModel.test.ts. F3 (stopped job loads model) RESOLVED - `ensureJobModel(id)` throws before the port; JobService-level test. F2 (commit-taken-back path untested, OPTIONAL) NOT addressed - carried as F2 below.

## Acceptance criteria

Acceptance Criterion: M46-AC1 (chat plain/web/deep research and model load/unload refused with the exact FR73 sentence while running; allowed while waiting for you)
Implementation Evidence: server/src/http/server.ts jobRunningResponse and gates in load, unload, chat pre-check and same-tick re-check; jobRoutes.ts `jobRunning` -> JobService.isRunning. Not touched by the correction.
Test Evidence: server/src/http/jobsChatWaits.test.ts:116, :130, :140; jobsStop.test.ts:181 (chat 409 before / 200 after Stop)
Result: PASS

Acceptance Criterion: M46-AC2 (Stop discards uncommitted work, keeps commits, stopped; resume from last commit; confirmed throw away deletes worktree and branch)
Implementation Evidence: jobs.ts stop(), commitUnlessStopped, save() stopped guard, resume() idle + reset, throwAway() holding branch; worktree.ts undoLastCommit; jobRoutes.ts POST /v1/jobs/{id}/stop
Test Evidence: server/src/http/jobsStop.test.ts:181, :237, :248, :261, :295; jobsJobModel.test.ts (g), (h) throw away an interrupted job with confirm
Result: PASS

Acceptance Criterion: M46-AC3 (starting or resuming loads the job model through the model manager under FR3, with FR6's warning when a reply is in progress; reload after another model was loaded meanwhile)
Implementation Evidence: manager.ts loadAndWait; jobs.ts ensureJobModel before every running-stage model call; confirmPastReply on approve, run-queue, package answer, task answer, resume, and now send-back and holding throw-away. But in resume() and throwAway() the FR6 check is taken before `await this.idle(id)`, which for a stopped job can wait up to CHECK_TIMEOUT_MS (120 s) for the aborted step's check command; a reply started in that window is stopped without warning (F1).
Test Evidence: jobsJobModel.test.ts (a)-(h) and the JobService-level stopped-run test; manager.test.ts +9 tests. No test of a reply that starts while a resume/throw-away is waiting for the stopped step.
Result: FAIL (F1)

Acceptance Criterion: M46-AC4 (all tests and typechecks pass; existing chat, web and deep research tests unchanged)
Implementation Evidence: git diff --numstat aa6dd07..HEAD on test files: 4 new/extended files, 0 deletions; no mobile changes
Test Evidence: re-run at 2f04868: server 951/0, tsc 0; mobile 850/0, tsc 0 (.harness/evidence/M46-cycle2-review.log)
Result: PASS

## Findings

### F1

Severity:
IMPORTANT

Problem:
resume() and throwAway() decide FR6 (is a reply being written?) before waiting for the stopped job's step to settle, and act on that decision afterwards. For a stopped job, `await this.idle(job.id)` waits for the aborted step; Stop aborts model calls but not a check or command the step is running (workerActions.ts runAllowed / runFileChecks take only a timeout, CHECK_TIMEOUT_MS = DEFAULT_GATE_TIMEOUT_MS = 120 000 ms). Throughout that wait the job is "stopped", not "running", so chat is allowed (server.ts jobRunning gate). A reply that starts in that window is then stopped with no FR6 warning: resume -> startJob -> ensureJobModel -> ModelManager.loadAndWait(..., { confirm: true }); throw-away -> scheduler.kick() starts the queued job, same load. The same applies, more narrowly, to the git work (resetJobWorktree, removeJobWorktree, deleteJobBranch) for an interrupted job, and to wouldStartAfterRelease, which can be false at the check (nothing queued) and true at kick (a job approved during the wait queues behind the held job without a confirm, because approve's wouldStartAdded sees the held job).

Evidence:
server/src/jobs/jobs.ts resume() (~466 `this.confirmPastReply(confirm)` then ~470 `await this.idle(job.id)`, ~471 resetJobWorktree, ~475 startJob); throwAway() (~424 `wouldStartAfterRelease` check, ~428 `await this.idle(job.id)`, worktree/branch removal, ~450 `this.scheduler.kick()`); server/src/http/server.ts createServer comment "while a job runs no chat can start, so this load is confirmed" - the job is not yet running in this window; server/src/jobs/workerActions.ts runAllowed (timeout only, no abort signal).

Why it matters:
FR73 / M46-AC3 require FR6's warning whenever starting or resuming a job stops a reply. Stop followed by Resume or Throw away is the normal Stop flow, and a stopped step that was mid-check makes the window up to two minutes, long enough for the owner (or a second device) to start a chat. The reply is then lost without the confirmation FR6 promises - the same defect cycle-1 F1 fixed on other paths, now on a timing path. This milestone's signal is CONCURRENCY_LIFECYCLE.

Suggested correction:
Take the FR6 decision at the point of no return, after the waits. In resume(): move `confirmPastReply(confirm)` to after `await this.idle(job.id)` and before resetJobWorktree/startJob (releasing the claim on throw so nothing has changed). In throwAway(): after `await this.idle(job.id)` and before removing the worktree, evaluate `holding && wouldStartAfterRelease(job.id)` and `confirmPastReply(confirmReply)`. To close the remaining short git-op window, alternatively (or additionally) make `jobRunning()` also true while a resume/throw-away that will start a job is in flight (e.g. JobService.isRunning() also returns true when `changing` holds a job whose release or resume will start one), so chat is refused with the FR73 sentence instead of being cut. Add an API test in jobsStop.test.ts or jobsJobModel.test.ts: stop a job whose step is held in a check (gated fake check), POST resume without a reply in progress, start a chat reply while resume waits, release the check, and assert either 409 confirmation_required from resume with the reply untouched, or the chat being refused with job_running.

### F2

Severity:
OPTIONAL

Problem:
Carried from cycle 1 (not addressed): the commit-taken-back path of commitUnlessStopped (Stop lands while commitPaths runs -> undoLastCommit `git reset --soft HEAD~1`, then the stop's reset) has no test.

Evidence:
server/src/jobs/jobs.ts commitUnlessStopped (~621-629); server/src/jobs/worktree.ts undoLastCommit; server/src/http/jobsStop.test.ts:237 exercises only the save guard and the refused-before-commit path.

Why it matters:
This path rewrites the job branch; undoing the wrong commit would drop a committed task, which FR73 promises to keep.

Suggested correction:
Add a JobService-level test that makes Stop land between commitPaths starting and returning (gate the commit, or abort the run's controller from a commit hook), then asserts after idle() that HEAD is the previous task commit and the worktree is clean.
