TASK — M51zo T3

Routing: tier Top, model opus, reason_code AMBIGUOUS, detail "unclear bug: two server tests time out at 240 s in the end-of-batch full suite, reproduced in isolation; cause unknown (regression in M51zi-M51zo or pre-existing slowness)".

Goal:
Find why two server tests time out and fix the cause so both pass, without weakening, skipping, or raising the timeout of any test unless the diagnosis shows the test legitimately needs more time (then say exactly why, with measured timings at 97111b1 and HEAD).

Failing tests (from .harness/evidence/M51zo/server-suite.log, T2 of this milestone, HEAD 74d15c1):
1. server/src/http/jobsRecord.test.ts — "the job record (FR76) > a second job left at sign-off, then bodies from a new server match" — timed out after 240000 ms, also when the file runs alone (246 s; 2 pass, 1 fail).
2. server/src/http/jobsSignOffApprove.test.ts — "approve at sign-off > M41-AC2: approve removes the worktree, keeps the branch, merges and pushes nothing, and the new steps join the library, frozen" — timed out after 240000 ms, also alone (241 s; 1 pass, 1 fail).

Background:
- 97111b1 is the start of this batch (M51zi-M51zo). Since then the server gained FR84 (library-step replacement: M51zk pause/answer in server/src/jobs/jobs.ts, jobStore.ts, server/src/http/jobRoutes.ts; M51zl allowed replacement kept, checked as new code, red gate runs existing project scenarios that use the step, frozen, becomes library definition on approve — stepDefinitions.ts, redGate*.ts, sign-off approve), M51zi plan check (taskPlan.ts), M51zj proposal check (scenarios.ts), M51zm live-run tooling (scripts, jobModel.ts). Both failing tests drive a job to sign-off; approve and the red gate are the most likely suspects (e.g. a scripted fake Ollama now missing a response the new code waits for, a red gate re-running scenarios that hangs, a poll never seeing a state).
- Step 1 (diagnose first): check out 97111b1 in a temporary git worktree OUTSIDE the repo (e.g. under $TMPDIR; `git worktree add <tmp> 97111b1`; run `bun install` there if needed), run each of the two test files alone in the foreground and record pass/fail and time. Then bisect if useful (`git log --oneline 97111b1..HEAD -- server/src`). Remove the worktree afterwards (`git worktree remove`). Record findings in your worker log.
- Step 2: fix the cause in the code that caused it (or, if it is a test fixture that no longer matches deliberately changed behaviour, update the fixture's scripted inputs — not its assertions — and explain). Red = the timing-out test as it stands; Green = it passes within its normal time.

Acceptance Criteria (task):
- Both tests above pass when their files run alone, each well under the 240 s limit, with no assertion removed or weakened and no skip/only added.
- The server test files for the code you change also pass (run them explicitly, foreground), and `cd server && bun run typecheck` exits 0.
- Your log states the root cause, with evidence (timings at 97111b1 vs HEAD, and the bisected commit if found).

Relevant Files:
- server/src/http/jobsRecord.test.ts, server/src/http/jobsSignOffApprove.test.ts
- server/src/jobs/ (jobs.ts, stepDefinitions.ts, redGate*.ts, signOff-related files), server/src/http/jobRoutes.ts
- .harness/evidence/M51zo/server-suite.log

Files Allowed To Change:
- server/src/** (source, and the two failing test files only for scripted fixture inputs, never assertions)
- .harness/evidence/M51zo-T3-worker.log

Constraints:
- Follow existing repository patterns. Do not change unrelated behaviour. No new dependencies.
- Do not weaken, remove, or skip any test; do not raise a test timeout unless justified as above.
- Never run the plain full `bun test`; run explicit files in the foreground with a Bash timeout under 600000 ms; never in the background.
- Shell hook rejects any command text containing the word "while" and a standalone `sleep`.
- Do not touch ~/Projects/ken-code, the live server, or restart anything. No git stash, no commits, no changes to branches (a temporary worktree outside the repo is allowed and must be removed).

Tests:
cd /Users/ryankenny/Projects/CodingHarnessv2/server && bun test src/http/jobsRecord.test.ts src/http/jobsSignOffApprove.test.ts && bun run typecheck

Return:
- Summary (root cause)
- Files changed
- Tests run
- Test result (with Red evidence and timings)
- Unresolved issues
