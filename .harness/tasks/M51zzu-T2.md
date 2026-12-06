TASK M51zzu-T2 — a locked-check send-back during a sign-off fix round (or after a stuck send-back with a note) starts over from that round's starting commit (AC80 (c))

Routing: tier Top, model opus, reason_code CROSS_CUTTING, detail: the reset point couples FR72/FR71 send-back, the job's branch lifecycle, the frozen-file snapshot used by the step-definition rewrite, the discarded-commit record and the restart (resumeRewrite) path; a wrong reset silently discards work the owner already reviewed, which no single existing test would notice.

Goal:
Today FR67's locked-check send-back (server/src/jobs/jobs.ts `sendBackLockedChecks` ~2101-2157) always resets the job branch to the job's starting commit (`job.worktree.base_commit`, ~2114, `resetJobBranchTo(worktree, base)` ~2133). Change it so that when it fires while the job is in an FR72 fix round (the owner sent the job back from sign-off with a note: `sendBack` ~758-786 pushes `{ kind: "send_back", note }` onto `job.decisions`) — or after an FR71 *stuck* send-back with a note (same `sendBack` path, from state `stuck`) — the branch and worktree are reset to the commit at which THAT round began (the latest round, if there were two), not to the job's starting commit, so the commits the owner already reviewed stay on the branch. Then the step definitions are rewritten as today and the work starts over; planning then plans the owner's asked-for changes as before (planning already adds the send-back notes, ~1912-1915 — keep that).
Outside any fix round, behaviour is unchanged (reset to the job's starting commit).

Design notes (decide the details yourself, but these are the traps):
- No field records a round's starting commit today (nearest: `job.sign_off.base_commit/head_commit`, jobStore.ts ~233-239, cleared by sendBack). Record it durably in the job record (FR76) when the round begins — e.g. on the send_back decision or a new optional field — keeping old job records loadable. It must be the branch HEAD that the owner reviewed / that the round starts from. Make sure it is recorded in both the sign-off and the stuck send-back cases, and that the restart path (resumeRewrite, ~2163-2190, and anything that relies on "the worktree is already at the starting commit") uses the same reset point.
- `discarded_commits` in the send-back record must list only commits after the round's starting commit (the reviewed commits are kept, not discarded).
- The files to rewrite (`replaced_files`, ~2122) are still the job's step-definition files as frozen; computing them as changed paths between the round base and the frozen commit would be wrong (the frozen commit predates the round). Note M51zzu-T1 (already committed before you start) changed this area so an owner-allowed FR84 library-step replacement is re-applied and excluded from that list — keep that working.
- After resetting to the round base, the job's own earlier step-definition files ARE on disk and committed. Check how writeAndProveChecks snapshots the library (`libraryAtStart`, built by snapshotStepFiles, and `readPreJobStepFiles(..., job.worktree.base_commit)` ~3096) so that the rewrite is not refused for "changing a frozen library file" when it rewrites the job's own step files, and so that the job's own step files are not treated as the project's library. The library is what existed before the job, i.e. at the job's starting commit.
- The shared cap on send-backs (`sendBacksUsed`, MAX_MISLABEL_SEND_BACKS) is unchanged.

Relevant Requirements:
- .harness/requirements.md FR67 (606-684; the 2026-10-24 amendment at 675-684 is this task's rule), FR71 (727-743), FR72 (744-752), FR76 (job record), AC80 (1529-1536, part (c)).

Acceptance Criteria:
- M51zzu-AC2: Through the server API with a scripted fake Ollama (AC80 (c)): a locked-check send-back that fires while the job is in an FR72 fix round (the owner sent it back with a note) resets the job branch to the commit at which that round began, not to the job's starting commit, so the commits the owner already reviewed stay on the branch; planning then plans the owner's asked-for changes as before. The same holds after an FR71 *stuck* send-back with a note.
- M51zzu-AC3 (regression part): a locked-check send-back outside any fix round, with no allowed replacement, still behaves as M51zzq proved (reset to the job's starting commit, fresh planning and ladders); the existing locked-check send-back tests pass unedited.
- Also cover the restart case: a job interrupted mid-rewrite during a fix round resumes from the round's starting commit.

Relevant Files:
- server/src/jobs/jobs.ts: sendBack (~758), sendBackLockedChecks (~2101), resumeRewrite (~2163), writeAndProveChecks (~1344), planning (~1900-1930), sign-off capture (~1866 captureSignOff), readPreJobStepFiles call (~3096), the run/restart entry that decides a fix round
- server/src/jobs/jobStore.ts (Job type, decisions ~241, sign_off ~233, worktree ~215, locked_check_send_backs record type)
- Git helpers used there (resetJobBranchTo, resetJobWorktree, commitsSince, changedPathsBetween, fileAtCommit)
- Test patterns: server/src/http/jobsLockedCheckSendBack.test.ts, server/src/http/jobsLockedCheckResume.test.ts, server/src/http/jobsSendBack.test.ts (FR72 send-back with a note), server/src/http/jobsStuckExits.test.ts / jobsStuckReason.test.ts (stuck send-back), server/src/http/jobsLockedCheckLibraryStep.test.ts (T1)

Files Allowed To Change:
- server/src/jobs/jobs.ts
- server/src/jobs/jobStore.ts (keep old records loadable)
- server/src/jobs/ git helper module(s) only if a needed helper is missing
- server/src/http/jobsLockedCheckFixRound.test.ts (new: AC2 tests — sign-off fix round, stuck send-back with note, restart mid-rewrite in a fix round)

Constraints:
- Follow existing repository patterns. Do not change unrelated behaviour. No new dependencies. Do not weaken tests.
- Red -> Green -> Refactor: write the new tests first and see them fail for the right reason.
- Do NOT edit any existing test file. If an existing test fails because of your change, stop and return FAIL naming the test and why (the orchestrator decides whether the owner's standing OK covers it).
- Never run the full server suite (it exceeds the 10-minute shell cap). Run only the commands below, each in the foreground; never background anything. No live Mac job, no server restart. Do not modify anything under .harness/.
- Commit nothing; do not stash/reset/checkout.

Tests:
cd /Users/ryankenny/Projects/CodingHarnessv2/server && bun test src/http/jobsLockedCheckFixRound.test.ts src/http/jobsLockedCheckLibraryStep.test.ts src/http/jobsLockedCheckSendBack.test.ts src/http/jobsLockedCheckResume.test.ts src/http/jobsLockedCheckReplay02.test.ts src/http/jobsLockedCheckReplay05.test.ts && bun run typecheck
Regression (separately, foreground): bun test src/http/jobsSendBack.test.ts src/http/jobsSignOff.test.ts src/http/jobsSignOffApprove.test.ts src/http/jobsStuckExits.test.ts src/http/jobsStuckReason.test.ts src/http/jobsLadder.test.ts src/http/jobsLibraryStepReplacement.test.ts

Return:
- Summary
- Files changed
- Tests run
- Test result
- Unresolved issues
