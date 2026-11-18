## M63zzzzzzn — A task whose work an earlier task already did is counted done even when its new tests go into a test file an earlier task locked, and a turn-down blocked only by the file guard names that blocker

Status: DONE

### Outcome

FR251 (AC250). Fix loop round 7's fix (FR137 steps 3 and 4). Run 2026-11-18T02-00-42-465Z-0kjla4, diagnosis `.harness/evidence/e2e/2026-11-18T02-00-42-465Z-0kjla4/diagnosis.md`, both proposed fixes as this one milestone (fix_kind "code"; no prompt change). Agreement: FR137 standing OK (owner, 2026-11-06: "Fully on its own (Recommended)"). FR150's standing rule applies. What failed: feature e2e-list-screen, job 3 "Remove item logic" (827a5a4c): its task was split after 3 attempts into task 1 (add the button) and task 2 (click removes the item), both with test file src/ListScreen.test.tsx. Task 1 was committed (2746a0f, 02:54) already holding the removal code. Task 2's five attempts (02:58-03:07) added removal tests that passed at once; the FR205 (1) already-done run passed every check (lint, typecheck, `bun test src/ListScreen.test.tsx`, whole `bun test`, scenario "Verify clicking delete removes the item"), then the file guard refused "Protected test file src/ListScreen.test.tsx was changed; it was restored.", the task fell back to the plain passed-at-once turn-down and hit the attempt cap. Helped answer at 03:02 ("rewrite the test so it fails on the original code") could not work. Real server idle (not a busy-server stall). Cause in code: checkRed's already-done branch (server/src/jobs/jobs.ts ~5864, `if (run?.ok)`) calls guardAndCommit(job, taskIndex, serverFiles, testFile); guardAndCommit (~5979) adds testFile to the task files but passes the whole job.protected_tests to runGuard (server/src/jobs/taskGuards.ts ~87), which still holds task 1's red lock on the same path and checks every protected hash. The red-held path re-locks with lockRedTest first; the already-done path does not. Fix: (1) before guardAndCommit on the already-done path, when task.test_file is in job.protected_tests, replace only that entry with the current hash (lockRedTest(job.protected_tests, testFile, sha256Of(...))); every other protected and frozen file still checked; on any guard refusal put the old lock back. (2) when the already-done run passed and only the guard refused, add the guard's violation text as one more line on the passed-at-once turn-down reason (like FR233 (2) alreadyDoneCheckFailedLine). (3) route test next to jobsRedAlreadyDone.test.ts: shared protected test file, task_already_done, commit, lock moved to new hash, no protected-test refusal; plus a refused case (another protected file changed) whose reason names the violation and whose old lock is kept. Existing test assertions: none to change (jobsRedAlreadyDone / jobsRedAlreadyDoneServerFiles / jobsRedPartlyDone use separate test files per task; jobsRedPartlyDone (c) has no earlier task's file; jobsRedGreen, jobsFailFirst, jobsSplitReset, taskGuards test the green path or runGuard, unchanged). No known-good reply is out of date.

Owns: FR251. Traces to: FR251, AC250, FR205, FR224, FR233, FR137, FR150. Depends on: M63zzzzzzm.

### Architecture

C16

### As-Built

.harness/as-built/M63zzzzzzn.md - RECORDED: C16 observed; 3 claim mismatches, all from pre-existing uncommitted files outside the commit range (C9 server/scripts/e2e-runner-package.test.ts, untracked server/fixtures/).

### Acceptance Criteria

- [x] **M63zzzzzzn-AC1**: Shared locked test file: a two-task job whose task 2's test_file is task 1's protected test file, where task 2 adds a passing test and every check passes (lint, typecheck, unit, whole suite, scenarios), records task_already_done, commits task 2 with the test file, leaves exactly one lock on that path holding the new file's hash with every other lock kept, and records no "Protected test file ... was changed" check or event (AC250, FR251 (1), (3)).
- [x] **M63zzzzzzn-AC2**: Refusal keeps the lock and names the blocker: the same job where task 2 also changes another protected or frozen file is turned down; the shared file's lock keeps task 1's hash; the turn-down reason (and the next red message) carries the guard's violation line after the passed-at-once reason; no commit is made (AC250, FR251 (1), (2), (3)).
- [x] **M63zzzzzzn-AC3**: Git diff of existing test files from Baseline changes no expect line; no prompt, reply schema, menu phrase, check name or cap changed, runGuard unchanged and no known-good reply changed; this run's plan-replay and red-test fixtures are committed; server typecheck and the focused test groups pass with counts recorded (AC250).

### Baseline

8d3287698d4ad586b91f5e0c2ec80f287a6728b2 on m63zzzzzzn-already-done-shared-lock

### Evidence

Tasks (routing: tier, model, reason_code):
- T1 FR251 (1) re-lock + (2) guard line + route/unit tests: Mid/sonnet ORDINARY_IMPLEMENTATION, attempt 3 (entry rung), worker PASS; verifier FAIL on coverage only (AC2 trigger was a skipped test, not another protected/frozen file; red-stage edit cannot touch another file: jobs.ts ~4210, workerTurn.ts ~131-134); code accepted, AC2 trigger gap carried to T1b. Commit 5d5f1471. Red: case (a) failed before the fix (task_already_done Expected 1, Received 0, per worker). Verifier: 30 pass 0 fail (5 files), typecheck 0, planReplay+redReplay 16 pass - `.harness/evidence/M63zzzzzzn-T1-verifier.log`.
- T1b AC2 case (c) (frozen step file changed while the checks ran -> guard refusal "Frozen check file features/steps/shout.steps.ts was changed; it was restored.") + case (a) other-locks-kept assertions, test-only: Mid/sonnet ORDINARY_IMPLEMENTATION, attempt 3, PASS; verifier PASS 8 pass 0 fail, typecheck 0, replay 16 pass - `.harness/evidence/M63zzzzzzn-T1b-verifier.log`. Commit 3d3d60ce.
- Handoff (turn budget): remaining work is T2 only (run packet `.harness/tasks/M63zzzzzzn-T2.md` Cheap/haiku, verify, record AC3), then set REVIEW.
- T2 AC3 evidence (read-only, no commit of source): Cheap/haiku BOUNDED_LOW_RISK, attempt 1, PASS. Worker log `.harness/evidence/M63zzzzzzn-T2-ac3.log`: existing test files' diff has no '-' expect line (only one '+' in redRules.test.ts; the one '-' line there is the extended import); server diff = jobs.ts, redRules.ts, redRules.test.ts, jobsRedAlreadyDoneSharedLock.test.ts; taskGuards.ts / known-good / prompts / schema stat empty; no cap/check/menu hit; six 0kjla4 fixtures tracked and clean; typecheck 0; groups 20/29/177/19/5/11 pass, 0 fail. Verifier PASS (re-ran git checks, typecheck 0, packet Tests 19 pass 0 fail, planReplay+redReplay 16 pass 0 fail) - `.harness/evidence/M63zzzzzzn-T2-verifier.log`.

Criteria:
- M63zzzzzzn-AC1: server/src/http/jobsRedAlreadyDoneSharedLock.test.ts case "M63zzzzzzn-AC1" (T1/T1b verifier logs).
- M63zzzzzzn-AC2: same file, case (c) "another frozen file changed while the checks ran" and case (b) "a newly skipped test" (T1b verifier log).
- M63zzzzzzn-AC3: `.harness/evidence/M63zzzzzzn-T2-ac3.log` and `.harness/evidence/M63zzzzzzn-T2-verifier.log`.

### Validation

- `cd server && bun test src/http/jobsRedAlreadyDone.test.ts src/http/jobsRedAlreadyDoneServerFiles.test.ts src/http/jobsRedPartlyDone.test.ts src/http/jobsJobWideFiles.test.ts`
- `cd server && bun test src/http/jobsRedGreen.test.ts src/http/jobsFailFirst.test.ts src/http/jobsSplitReset.test.ts src/jobs/taskGuards.test.ts`
- `cd server && bun test src/jobs/gateCorpus.test.ts src/jobs/planReplay.test.ts src/jobs/redReplay.test.ts`
- `cd server && bun run typecheck`

### Review

- Cycle 1 (2026-11-18): PASS. Tier Mid (sonnet), reason MID_TASK_IN_DIFF (T1, T1b Mid/sonnet; T2 Cheap/haiku), diff 8d328769..dc5600c9, whole milestone. Per-criterion AC1-AC3 all PASS. Findings 0 BLOCKER, 0 IMPORTANT, 0 OPTIONAL. Reviewer re-ran groups 20/0, 29/0, 177/0 (gateCorpus+planReplay+redReplay), shared-lock+redRules 19/0, typecheck 0. Log .harness/evidence/M63zzzzzzn-review.log.

### Review Cycles

0

### Follow-ups

- Planned 2026-11-18 from fix loop round 7 (FR137 steps 3 and 4), run 2026-11-18T02-00-42-465Z-0kjla4, diagnosis fix_kind "code"; agreement: FR137 standing OK (owner, 2026-11-06: "Fully on its own (Recommended)"); both proposed fixes (re-lock the shared test file on the already-done path, name the guard blocker on the turn-down) plus regression tests as one milestone. 3 criteria; no complexity signals.
- Existing test assertions: none to change (checked at planning; see Outcome). Any existing expect line changing is a stop for the owner.
- Interpretation (recorded): the diagnosis's first form is taken (re-lock before the guard, old lock restored on refusal) rather than dropping the entry from the guard list, so a refused attempt leaves job.protected_tests exactly as before. No known-good reply is out of date.
- Fixtures: only this run's red and plan-replay fixtures committed at planning; other untracked fixtures and pre-existing untracked/modified files left alone (ownership unclear).
