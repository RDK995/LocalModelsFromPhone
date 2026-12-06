## M51zzn — A split task always gets a piece it can pass: a test file a failed attempt left uncommitted counts as new, so it must sit in the same sub-task as its code

Status: DONE

### Outcome

Fix within the agreed requirements (FR71 split checked as a plan under FR66/AC55; FR71 retries start from the last commit), found by M51zzi try 4's diagnosis (T16, .harness/evidence/M51zzi/try4/diagnosis.md, GAP_WITHIN_REQUIREMENTS). In tries 3 and 4 and M51zzf, job 04-py-farewell's FR71 split gave sub-task 1 only src/kit/farewell.py while its unit command ran tests/test_farewell.py, which existed only as an earlier attempt's uncommitted leftover: validatePlan treats a file on disk as existing (server/src/jobs/taskPlan.ts:132,:141), the split prompt lacks NEW_TEST_SAME_TASK_RULE (jobs.ts:1963-1966; first plan has it at :1788), and the FR69 guard reverts the untracked test (taskGuards.ts:61-62,:89-91), so 0 of 6 post-split attempts could pass. Now the plan check counts a test file as existing only when it is tracked at the job branch's last commit, and the split prompt carries the same new-test-same-task rule as the first plan, so such a split is sent back with how to fix it. Proved offline with a scripted fake Ollama through the server API, including a replay of try 4 job 04's record. Focused tests only; the batch (M51zzn + M51zzo) ends with the full server suite in M51zzo. No live action, no server restart. After M51zzo is DONE, M51zzi try 5 runs under M51zzi-AC1's existing owner OK (AC3 fix-then-retry; AC72 unchanged). Signals: none named (one subsystem server/src/jobs, ~2 production files, ~3 worker tasks, one outcome, no live proof); first of two fix milestones from the T16 diagnosis, cut on MULTIPLE_OUTCOMES at planning time (split fix and lint-output fix are each independently demonstrable).

Owns: none owned. Traces to: FR66, FR71, AC55.

### Architecture

C16 (jobs and projects, D-M36-1)

### As-Built

- .harness/as-built/M51zzn.md - RECORDED: C16 observed, 4 edges, 5/5 files attributed, 2 claim mismatches (no ### C16 entry under ## Components; C16 -> git ls-tree edge not in D-M36-1 dependencies)

### Acceptance Criteria

- [x] **M51zzn-AC1**: Through the server API with a scripted fake Ollama, run without the live Mac: when a task's failed attempt leaves an uncommitted new test file and the planner's FR71 split gives that test's code to a sub-task whose unit command runs the test file but whose files do not include it, the split is refused by the plan check (the file counts as new because it is not tracked at the job branch's last commit) with a reason that says how to fix it, and the planner is asked again.
- [x] **M51zzn-AC2**: Through the server API with a scripted fake Ollama: the split planning request contains the same new-test-same-task rule as the first planning request; a split whose sub-task holds both the code and its new test passes the plan check and the job carries on; a test file tracked at the last commit is still treated as existing; and first-plan checking (AC55) is unchanged.
- [x] **M51zzn-AC3**: An offline replay of M51zzi try 4's job 04 record (`.harness/evidence/M51zzi/try4/records/04-py-farewell.json`) through the server API, with the fake model replying as recorded up to the split, shows the recorded split refused by the plan check and the planner asked again.

### Baseline

411a71891d98d065b7128fb002c77322c3fbe216 on m51zzn-split-new-test-tracked

### Evidence

- T0 (Cheap haiku, BOUNDED_LOW_RISK) attempt 1 PASS: archived M51zzl detail to .harness/archive/M51zzl.md, byte-identical (95c325f).
- T1 (Mid sonnet, ORDINARY_IMPLEMENTATION) attempt 3 PASS (1318703): validatePlan gains optional trackedFiles (server/src/jobs/taskPlan.ts); splitTask builds it from `git ls-tree -r --name-only HEAD` and adds NEW_TEST_SAME_TASK_RULE to the split prompt (server/src/jobs/jobs.ts); planTasks unchanged. Verifier: .harness/evidence/M51zzn-T1-verifier.log, 51 pass / 0 fail, typecheck exit 0.
  - M51zzn-AC1: server/src/http/jobsSplitNewTest.test.ts "M51zzn-AC1: ..." (refusal reason `Add "src/shout.test.ts" to task 1's files`, third planning request carries "Your previous split was rejected"); unit tests in server/src/jobs/taskPlan.test.ts "M51zzn: trackedFiles decides which test files exist".
  - M51zzn-AC2: jobsSplitNewTest.test.ts — rule in split and first-plan requests; code+test split passes and job carries on; tracked src/greet.test.ts still existing; first-plan unchanged (jobsLadder, jobsPlanReplay01 and existing taskPlan tests pass untouched).
- T2 (Mid sonnet, ORDINARY_IMPLEMENTATION) attempt 3 PASS (8a41684): server/src/http/jobsSplitReplay04.test.ts replays records/04-py-farewell.json to the split (call 49); the recorded split is "invalid" and a second split request follows with the rejection. Red on 411a718 production files in a scratch copy (worker-reported). Verifier: .harness/evidence/M51zzn-T2-verifier.log, 2 pass / 0 fail, typecheck exit 0.
  - M51zzn-AC3: that test.

### Validation

- Focused: bun test (from server/) over the new tests and the existing plan-check/split tests the change touches, plus bun run typecheck. No full suite here; it runs at the end of the batch in M51zzo.
- Reviewer command: cd server && bun test src/http/jobsSplitNewTest.test.ts src/http/jobsSplitReplay04.test.ts src/jobs/taskPlan.test.ts src/http/jobsLadder.test.ts src/http/jobsPlanReplay01.test.ts && bun run typecheck (foreground).

### Review

- Cycle 1 (2026-10-22): PASS, tier Mid (sonnet, HIGHEST_TASK_TIER_MID), whole milestone 411a718..25559bb, every criterion graded: AC1-AC3 PASS; findings 0/0/0; reviewer re-ran 5 focused files 53/0 + typecheck clean; full suite not run (M51zzo AC3).

### Review Cycles

0

### Follow-ups

- Planning note: Planned 2026-10-22 (M51zzi implementation phase, continuation 2). Size/shape: 3 criteria (run it); shape OK (server API with a scripted fake Ollama). No owner OK needed: AC3 allows a fix within the agreed requirements between tries without waiting.
- Ordering: inserted after M51zzi try 4 and before M51zzi try 5 under M51zzi-AC3 (fix within the agreed requirements through a planned, checked and reviewed milestone) on the T16 diagnosis: M51zzn (split) -> M51zzo (lint output + batch full suite) -> M51zzi try 5 -> M52.
- OPTIONAL (T2 verifier): jobsSplitReplay04 matches tests/test_farewell.py over the whole second split request rather than only the rejection note, and does not align each request with its recorded step; the "invalid" outcome on the recorded reply is the discriminating assertion.
- As-built mismatch (architecture record, not fixed here): the new C16 -> git (`git ls-tree`) edge in splitTask is not in D-M36-1 dependency list (C7, C11), and C16 has no ### entry under ## Components; record under architecture ## Deviations or amend D-M36-1.
