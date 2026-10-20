TASK — M51zza cycle 1 correction C1 (finding F1, IMPORTANT)

Routing: tier Mid, model sonnet, reason_code ORDINARY_IMPLEMENTATION, detail: bounded correction in one function using existing worktree/branch helpers, with a clear API-test oracle.

Goal:
A job sent back for mislabelled scenarios (red gate -> proposer, server/src/jobs/jobs.ts sendBackMislabelled, ~:1470-1509) no longer keeps its git worktree and ken-code/<job id> branch. On a send-back (the non-stuck path, NOT the "sent back too many times -> stuck" path), remove the job's worktree and delete its branch with the existing helpers (removeJobWorktree / deleteJobBranch, or whatever jobs.ts already uses to discard a job's worktree and branch, e.g. in throwAway/cancel), and set job.worktree = null (and clear any other per-worktree field the normal createWorktree path sets, such as base_commit, only if leaving it would make the re-approved job behave differently from a first approval — check createWorktree). The re-approved job then takes the normal createWorktree path, and cancel() / reject() behave exactly as for a job that has never started. Read the finding in full: .harness/reviews/M51zza-cycle1.md, first "Severity: IMPORTANT" block (reviewer's suggested option (a)).

Because the worktree is removed, the existing lines in sendBackMislabelled that delete this stage's feature file / step files / restore library steps inside the worktree become unnecessary; remove them if they are now dead, keeping the code minimal. In startJob (~:1053) the fresh-start branch `step = job.worktree ? () => this.writeAndProveChecks(job.id) : () => this.createWorktree(job.id)` was changed in this milestone from `resumed && job.worktree`; restore the baseline condition (see `git show 45832e2:server/src/jobs/jobs.ts`, startJob) if no remaining path needs the new one, and correct its comment. Do not change FR75 resume behaviour.

Relevant Requirements:
.harness/requirements.md FR67 (amended), AC65 (b)-(d); FR65 (cancel a job that has not started), FR73/FR74 (throw-away deletes the work), FR66 MAX_REJECTIONS -> not_agreed. Milestone criteria M51zza-AC1..AC5 in .harness/milestones.md (section "## M51zza").

Acceptance Criteria:
- After a mislabel send-back, while the job is clarifying / waiting_for_you, the job's worktree directory does not exist, the ken-code/<id> branch does not exist in the project, and job.worktree is null in the job API.
- New API test: after a send-back, cancel while waiting for approval succeeds (job thrown_away / cancelled as for any unstarted job), and leaves no worktree or branch.
- New API test: after a send-back, 3 owner rejections (MAX_REJECTIONS) make the job not_agreed and leave no worktree or branch in the project. If the existing AC3 test already performs 2 rejections, the third may be added there or in a new test; the existing assertion that a send-back is not counted as a rejection must still hold (i.e. not_agreed only after the owner's 3rd rejection, not the 2nd).
- After re-approval the red gate runs again in a fresh worktree from the project's base, the step-definition attempts restart with a fresh 4, and nothing is committed in the project before the red gate passes (existing AC3/AC4 tests and the AC1/AC2 replays still pass unchanged in what they assert; if a test asserted something about the kept worktree, change only that assertion to the new behaviour and say exactly which lines in your return).
- The stuck path after 2 send-backs is unchanged (existing AC4 test passes).

Relevant Files:
- server/src/jobs/jobs.ts (sendBackMislabelled ~:1470-1509; startJob ~:1045-1060; cancel ~:920-940; throwAway ~:650-700; reject ~:1095-1110; createWorktree)
- server/src/http/jobsMislabelSendBack.test.ts (AC3/AC4 tests; add the two new tests here)
- server/src/http/jobsMislabelReplay02.test.ts, server/src/http/jobsMislabelReplay05.test.ts (must keep passing)
- .harness/reviews/M51zza-cycle1.md (finding F1)

Files Allowed To Change:
- server/src/jobs/jobs.ts
- server/src/http/jobsMislabelSendBack.test.ts

Constraints:
- Follow existing repository patterns. Do not change unrelated behaviour. Do not introduce dependencies. Do not weaken tests.
- Do NOT change the event kind "sent_back" in this task (that is a separate correction, C2).
- Red -> Green: write the two new API tests first and confirm they fail on the current code (a hang/timeout counts as red), then fix.
- Run focused tests only, never the full suite. Every test command runs in the FOREGROUND, from server/, wrapped with a time limit: `perl -e 'alarm shift; exec @ARGV' <secs> bun test <files>` (`timeout` is not installed). Never run anything in the background and never poll.
- No live action: do not touch the running com.harness.server, launchd, Ollama or the owner's real projects.
- Do not commit; do not use git stash; leave .harness/ alone except reading.

Tests:
cd /Users/ryankenny/Projects/CodingHarnessv2/server && perl -e 'alarm shift; exec @ARGV' 300 bun test src/http/jobsMislabelSendBack.test.ts src/http/jobsMislabelReplay02.test.ts src/http/jobsMislabelReplay05.test.ts
cd /Users/ryankenny/Projects/CodingHarnessv2/server && perl -e 'alarm shift; exec @ARGV' 400 bun test src/http/jobsRestart.test.ts src/http/jobsStop.test.ts src/http/jobsThrowAway.test.ts src/http/jobsQueue.test.ts src/http/jobsProposals.test.ts
cd /Users/ryankenny/Projects/CodingHarnessv2/server && perl -e 'alarm shift; exec @ARGV' 300 bun run typecheck

Return:
- Summary
- Files changed
- Tests run (each command, pass/fail counts, exit status)
- Test result
- Red evidence for the two new tests (command and failure seen before the fix)
- Any existing assertion changed, with file:line and why
- Unresolved issues
