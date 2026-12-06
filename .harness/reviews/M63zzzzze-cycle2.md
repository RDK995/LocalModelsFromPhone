# M63zzzzze review, cycle 2

Verdict: CHANGES REQUIRED

Scope reviewed: whole milestone, `git diff 2c41649686c0e8d3c4d386806be4a6abce58b676 HEAD` (branch m63zzzzze-job-wide-files). The correction diff `5e269b9b..HEAD` got particular attention.
Validation log: `.harness/evidence/M63zzzzze-cycle2-review.log`

## Validation run by reviewer (from server/, each group its own foreground call)

| Group | Result |
|---|---|
| src/http/jobsJobWideFiles.test.ts + src/jobs/earlierTasksChanged.test.ts | 10 pass, 0 fail, 39 expect, 2 files |
| G1 (includes FR221 gateCorpus) | 206 / 0 / 491. The 15 gate count and replay score lines match `.harness/evidence/M63zzzzza-review.log` exactly (`diff` empty). |
| G2 | 118 / 0 / 253 |
| G3 | 109 / 0 / 260 |
| G4 | 174 pass, 7 fail (the known redTaskFileImport seven, all with the same added `import { test, expect } from "bun:test";` line), 273 expect |
| G5a | 68 / 0 / 2243 |
| G5b | 11 / 0 / 130 |
| G6 | 33 / 0 / 251 |
| G7 | 30 / 0 / 210 |
| G8a | 20 / 0 / 125 |
| G8b | 21 / 0 / 96 |
| G9 | 14 / 0 / 460 |
| G10 | 36 / 0 / 255 |
| G11 | 40 / 0 / 212 |
| R | 23 / 0 / 2019 |
| TC | `bun run typecheck` exit 0 |

G1-G8 total: 790 pass and 7 known failures, the same as before the milestone. The new files were run on their own.

## Cycle 1 findings

- F1 (IMPORTANT): resolved within a single round. `earlierTasksChangedFile` (server/src/jobs/redRules.ts:1057-1064) is used at server/src/jobs/jobs.ts:4808-4813. "M63zzzzze-AC2 (a)" now asserts `task_already_done` and no green stage for task 2. "M63zzzzze-AC2 (c)" proves red-first with a test that passes without any work. The diff range the correction chose introduces a new problem in fix rounds (finding F3 below).
- F2 (OPTIONAL): resolved. The refactor prompt lists `jobFiles(job, task)` and says "in one of this job's files" (jobs.ts:4168-4191). Test: "M63zzzzze-C1 F2".

## Acceptance criteria

Acceptance Criterion:
M63zzzzze-AC1: Tests driving a job over the job HTTP routes show a later task's edit of a file an earlier task of the same job owns allowed and its read of it treated as its own, and an edit of a file outside the job's allowed files refused as today.

Implementation Evidence:
server/src/jobs/jobs.ts `jobFiles` (~255). Used at: the green/single edit gate `allowed`/`editable` (~3695), the refactor gate (~4224), the refactor guard (~4294), guardAndCommit (~4899), and redEditHandled/checkRed `taskFiles: jobFiles(job, task)` (~4743, ~4775).

Test Evidence:
server/src/http/jobsJobWideFiles.test.ts "M63zzzzze-AC1 (a, b)" and "M63zzzzze-AC1 (a)". Reviewer run: pass.

Result:
PASS

Acceptance Criterion:
M63zzzzze-AC2: A task's own red test still has to fail before its work begins; a task whose work an earlier task already did ends on the existing already-done path (FR216, FR220).

Implementation Evidence:
jobs.ts:4805-4816 (listed-file trigger OR earlier committed change, then `checkOnlyTaskPasses` and `guardAndCommit`); redRules.ts:1057-1064.

Test Evidence:
jobsJobWideFiles.test.ts "M63zzzzze-AC2 (a)" (unlisted earlier change leads to already-done), "(b)" (listed file leads to already-done), "(c)" (red-first kept within one round); earlierTasksChanged.test.ts. All pass.

Result:
FAIL. The criterion holds within one round. In a send-back fix round, though, the widened trigger lets a red test that passes at once skip red-first for any task after the first (F3). No test covers this case.

Acceptance Criterion:
M63zzzzze-AC3: Changed existing assertions and relabelled corpus cases are only ones that check exactly per-task ownership, each listed in Evidence; the FR221 gate corpus test passes; server typecheck and the focused tests pass with counts recorded.

Implementation Evidence:
`git diff --stat 2c416496 HEAD -- 'server/src/**/*.test.ts' server/scripts/ server/fixtures/` shows exactly two rewritten existing tests, both listed in Evidence and both checking per-task ownership. server/src/http/jobsRedOutOfTaskWarning.test.ts AC196 (b) concerns config/owned.json, which task 2 of the same plan lists. server/src/http/jobsRedTestShape.test.ts FR182 concerns vite.config.ts and src/main.tsx, which tasks 2 and 3 of the same plan list. The other two test files are new. Nothing changed under fixtures/ or scripts/.

Test Evidence:
gateCorpus (G1) passes with identical gate lines. TC exit 0. All focused groups pass except the 7 known failures.

Result:
PASS

## Findings

### F3

Severity:
IMPORTANT

Problem:
The F1 correction treats "files changed by earlier tasks' commits" as `git diff --name-only job.worktree.base_commit HEAD` (server/src/jobs/jobs.ts:4810-4812). `base_commit` is the commit the whole job started from, not the commit the current round started from. A send-back with a note (jobs.ts:1230-1234) keeps the branch at the head the owner reviewed (or the stuck head), saves the old plan and starts a new round on top of it. No reset to `base_commit` happens. So in a fix round this diff contains every file the earlier round or rounds changed, including the current task's own work from the earlier round. Take any task after the first in a fix round. If its new red test passes at once, it does not capture the owner's requested change. Today it is turned down ("Red stage: the new test passed before any code was written"). With this change it ends on `task_already_done`, with the false text "after an earlier task's commit", whenever its checks pass. Task 1 of the same round is still turned down, because of the `taskIndex > 0` guard. The same situation therefore gets two different answers.

Evidence:
server/src/jobs/jobs.ts:4808-4813 (diff measured from `job.worktree.base_commit`); server/src/jobs/jobs.ts:1230-1234 (the round begins at the sign-off or current head; the plan is kept in earlier_plans); server/src/jobs/jobs.ts:363-370 (`fixRoundBase(job)`, the existing helper for the round's starting commit). No test in jobsJobWideFiles.test.ts or earlierTasksChanged.test.ts covers a fix round.

Why it matters:
FR224 and M63zzzzze-AC2 say each task's own red test must still fail before its work begins. The widening was meant to cover work that an earlier task of this job's current plan already did. In a fix round it would mark the owner's requested change as done without any code written for it. This is a red-first regression that nobody agreed to, on the path the owner uses to ask for fixes.

Suggested correction:
Measure the diff from the commit the current round's tasks started on: `fixRoundBase(job) ?? job.worktree.base_commit` (or record the round's starting commit when the task loop begins). Add a focused HTTP test. A job reaches sign-off, the owner sends it back with a note, and in the new plan task 2's red test passes at once against code from round 1, with no earlier task of this round touching its file. Assert a "passed before any code was written" turn-down and no `task_already_done`. Keep "M63zzzzze-AC2 (a)/(b)/(c)" as they are.
