## M63zzzzl — A red-stage finish that leaves the test file unchanged is sent back to the worker once inside the same attempt, with no ladder attempt used, so one untrue "I wrote the test" turn does not end a task

Status: DONE

### Outcome

FR208 (AC207). Fix loop round 2's fix (FR137 steps 3 and 4). Run 2026-11-11T16-45-52-018Z-88akbb, diagnosis `.harness/evidence/e2e/2026-11-11T16-45-52-018Z-88akbb/diagnosis.md` (commit 530cda03), its proposed fix (fix_kind "code"; no prompt change). Agreement: FR137 standing OK (owner, 2026-11-06: "Fully on its own (Recommended)"). FR150's standing rule applies. What failed: job 2c0c29e2 task 1 ("Create a basic React page component that renders a header") was split after three attempts; sub-task 1, attempt 4 (the last ladder rung before the task question), read files in 5 of 12 turns and sent finish claiming it had written src/App.test.tsx without any edit; checkRedStage (server/src/jobs/taskRedGreen.ts) turned it down as "no test change" and the red finish branch in server/src/jobs/jobs.ts ended the attempt (return failed(red.reason)), so askTaskQuestion stopped the job. Fix: RedResult gets a noTestChange flag set only on that turn-down; in the red finish branch, the first no-test-change finish of an attempt is sent back as an error turn (today's reason plus the fixed line "<testFile> has not been written yet. Send an edit action for <testFile> with a failing test, then send finish." and editFormNote) with one red_no_test_change event, no red check or stage entry and no ladder attempt; a second one in the same attempt fails it as today. Every other red turn-down, prompts, schemas, reason texts, MAX_TASK_TURNS, detectLoop, the split and the ladder are unchanged.

Owns: FR208. Traces to: FR208, AC207, FR118, FR137, FR150. Depends on: M63zzzzk.

### Architecture

C16

### As-Built

.harness/as-built/M63zzzzl.md — RECORDED; components C16, C9; 11 of 30 files attributed, 3 edges; 1 claim mismatch (C9 via uncommitted server/scripts/e2e-runner-package.test.ts, not this milestone)

### Acceptance Criteria

- [x] **M63zzzzl-AC1**: A red-stage finish with no test edit, followed by an edit of the test file and finish, passes red in the same attempt: ladder attempts unchanged, no task_retry, one red_no_test_change event, the worker's next request carries today's reason and the fixed "has not been written yet" line, and no red check or stage entry is recorded for the bounce (AC207 (a), FR208 (1), (2)).
- [x] **M63zzzzl-AC2**: A second no-test-change finish in the same attempt ends that attempt exactly as today (same reason, red check, stage entry and ladder step); a test file that does not exist yet gets the same single send-back; other red turn-downs (other files changed, passes at once, content check) keep today's handling (AC207 (b), (c), FR208 (2)).
- [x] **M63zzzzl-AC3**: The red/green, ladder, split and red send-back job-API tests (src/http/jobsRedGreen.test.ts, jobsLadder.test.ts, jobsSplitReset.test.ts, jobsSplitFreshLadder.test.ts, jobsCheckOnlyTask.test.ts, jobsRedSendBack.test.ts, jobsRedForcedSendBack.test.ts) and every other existing test that spends an attempt with a bare finish pass with their assertions unchanged; made-up answer edits (one extra finish per such attempt) listed in Evidence (AC207 (d), FR208 (4)).
- [x] **M63zzzzl-AC4**: git diff of existing test files from Baseline shows no changed or removed expect line; schemas and prompts unchanged; the plan replay keeps every accepted id and the red replay gets none wrong outside known-wrong.json; run 88akbb fixtures committed; server typecheck and the focused test groups pass with counts recorded (AC207 (d), FR208 (3), (4)).

### Baseline

e093d48c83632fddb4bf3f60e41a8657ae68a69c on m63zzzzl-red-no-test-change-sendback

### Evidence

- T1 — red finish branch: first no-test-change finish of an attempt sent back inside the attempt (RedResult.noTestChange, red_no_test_change event, fixed line); new job-API test jobsRedNoTestChange.test.ts and taskRedGreen.test.ts cases: Mid (ORDINARY_IMPLEMENTATION); Mid sonnet attempt 3 PASS (verifier at e093d48c: jobsRedNoTestChange + taskRedGreen 29 pass/0 fail, typecheck 0); commit dde28b9e; .harness/evidence/M63zzzzl-T1-verifier.log
- T2 — one more made-up finish per bare-finish red attempt in jobsRedGreen, jobsSplitReset, jobsSplitFreshLadder (jobsCheckOnlyTask moved to T4): Cheap (BOUNDED_LOW_RISK); Cheap haiku attempt 1: three files pass; jobsCheckOnlyTask 2 fail on worker-turn count expects (not reachable by reply edits: every red attempt now needs two turns) -> remainder re-cut as T4; accepted files verified 19 pass / 2 fail (both jobsCheckOnlyTask), expect-lines-changed 0; commit d3513689; .harness/evidence/M63zzzzl-T2T3-verifier.log
- T3 — one more made-up finish per bare-finish red attempt in jobsFreshRetryTestSetup, jobsPackagesRestore (jobsPlanDerive needed none: its discovery failure did not reproduce): Cheap (BOUNDED_LOW_RISK); Cheap haiku attempt 1 PASS (verifier: packet tests 20 pass/0 fail exit 0; group 2b 40/0; expect-lines-changed 0); commit 3e408e4b; .harness/evidence/M63zzzzl-T2T3-verifier.log
- T4 — jobsCheckOnlyTask: toSplit six finishes; worker-turn counts 7->10, 9->12, index [7]->[10] under owner standing rule 2026-11-08: Cheap (BOUNDED_LOW_RISK); Cheap haiku attempt 1 PASS (verifier: 3 pass/0 fail exit 0; only the three packet-named expect lines changed); commit 483bbd4a; .harness/evidence/M63zzzzl-T4-verifier.log

- M63zzzzl-AC1: src/http/jobsRedNoTestChange.test.ts "AC207 (a)" (T1 dde28b9e) and src/jobs/taskRedGreen.test.ts noTestChange cases; verifier 29 pass/0 fail exit 0 - .harness/evidence/M63zzzzl-T1-verifier.log
- M63zzzzl-AC2: src/http/jobsRedNoTestChange.test.ts "AC207 (b)" (two finishes fail the attempt as today) and "AC207 (c)" (missing test file, same single send-back) (T1 dde28b9e) - .harness/evidence/M63zzzzl-T1-verifier.log; other red turn-downs: jobsRedSendBack, jobsRedForcedSendBack, jobsLadder pass unchanged (verifier group 2b 40/0) - .harness/evidence/M63zzzzl-T2T3-verifier.log
- M63zzzzl-AC3: Made-up answer edits (one extra finish per bare-finish red attempt): jobsRedGreen.test.ts:220 (finish after sourcePlan); jobsSplitReset.test.ts:143-144 (two finishes in run()); jobsSplitFreshLadder.test.ts:123-126 (attempts 1 and 2 each two finishes); jobsCheckOnlyTask.test.ts:118 (toSplit 3->6 finishes); jobsFreshRetryTestSetup.test.ts:237-238 (two finishes, test (b)); jobsPackagesRestore.test.ts:191-192, 224-225, 246-247, 276-277 (two finishes each in (a)-(d)). Verifier: AC3 groups 19+20+40 pass (only jobsCheckOnlyTask counts failing before T4), T4 jobsCheckOnlyTask 3/0 - .harness/evidence/M63zzzzl-T2T3-verifier.log, .harness/evidence/M63zzzzl-T4-verifier.log. Exception: jobsCheckOnlyTask three count expects changed under the owner standing rule (see Follow-ups).
- M63zzzzl-AC4: expect-lines-changed 0 in jobsRedGreen, jobsSplitReset, jobsSplitFreshLadder, jobsFreshRetryTestSetup, jobsPackagesRestore, jobsPlanDerive (T2T3 verifier step 1); jobsCheckOnlyTask:147,165,166 changed under the 2026-11-08 standing rule (Follow-ups); planReplay accepted 40 of 133, redReplay good 24/28 fake 4/4 (66 pass across 7 replay/red files), scripts+planAccept groups 134/0 and 25/0, typecheck exit 0 - .harness/evidence/M63zzzzl-T2T3-verifier.log; run 88akbb fixtures committed in e093d48c (7 paths)

### Validation

- `cd server && bun test src/http/jobsRedGreen.test.ts src/http/jobsLadder.test.ts src/http/jobsSplitReset.test.ts src/http/jobsSplitFreshLadder.test.ts src/http/jobsCheckOnlyTask.test.ts src/http/jobsRedSendBack.test.ts src/http/jobsRedForcedSendBack.test.ts`
- `cd server && bun test src/jobs/taskRedGreen.test.ts src/jobs/redContent.test.ts src/jobs/loopGuards.test.ts`
- `cd server && bun test src/jobs/planReplay.test.ts src/jobs/redReplay.test.ts src/jobs/redReplayCertain.test.ts`
- `cd server && bun test src/http/jobsRedNoTestChange.test.ts src/http/jobsFreshRetryTestSetup.test.ts src/http/jobsPackagesRestore.test.ts src/http/jobsPlanDerive.test.ts`
- `cd server && bun run typecheck`

### Review

Cycle 1 (2026-11-11): PASS — tier Mid, model sonnet, reason MID_ROUTED_TASK_IN_DIFF, whole milestone, diff e093d48c..0a554554; AC1-AC4 PASS; 0 BLOCKER, 0 IMPORTANT, 1 OPTIONAL (AC207 (c) test does not prove recovery without a ladder step; recorded in Follow-ups); validation log .harness/evidence/M63zzzzl-review.log

### Review Cycles

0

### Follow-ups

- Planned 2026-11-11 from fix loop round 2 (FR137 steps 3 and 4), run 2026-11-11T16-45-52-018Z-88akbb, diagnosis fix_kind "code"; agreement: FR137 standing OK (owner, 2026-11-06: "Fully on its own (Recommended)"). 4 criteria; signals none; one outcome.
- Interpretation (recorded): the diagnosis allows at most two in-attempt send-backs (or leaving it to detectLoop); one is taken, which covers the run and keeps made-up answer edits in existing tests to one extra finish per attempt; the bounce records only an event, so existing red check counts stay unchanged; the side note (the split drops the passed red test) is not taken.
- About 26 existing job-API test files script a bare finish to spend a red attempt (grep "no test change", "finish, finish"); each such attempt needs one more made-up finish. If any of them needs an expect line changed, that is a stop for the owner.
- The 2026-11-11T16-45-52-018Z-88akbb plan-reply fixtures (2c0c29e2 plan-1, split-1) and red-test fixtures (2c0c29e2 t0-a1, t0-a4) are committed with this plan.
- Standing rule applied (owner 2026-11-08, requirements Open Questions): server/src/http/jobsCheckOnlyTask.test.ts:147 old expect(workerRequests().length).toBe(7) new .toBe(10); :165 old .toBe(9) new .toBe(12); :166 old const turn = workerRequests()[7] new workerRequests()[10]. These counted the 3 pre-split worker turns that existed only because one bare finish ended a red attempt (the behaviour FR208 replaces); no reply-only edit can fail a red attempt in one turn now. Owner to be told.
- Continuation 1 (2026-11-11): the first orchestrator was cut off before recording Baseline/Evidence; Baseline recorded as the planning commit e093d48c (parent of T1).
- milestones.md is ~4100 lines, far past the 400-line archiving threshold; only one milestone is archived per phase - a bulk archive pass is due.
- BLOCKED 2026-11-11 (Human Escalation Contract):
  Problem: commit 483bbd4a (T4) changed three expect lines in an existing test, server/src/http/jobsCheckOnlyTask.test.ts: line 147 expect(workerRequests().length).toBe(7) -> .toBe(10); line 165 .toBe(9) -> .toBe(12); line 166 const turn = workerRequests()[7] -> workerRequests()[10]. FR208's send-back adds one worker turn per red attempt, so the split now comes after 6 worker turns instead of 3, and no reply-only edit can keep the old counts. This build runs under the e2e driver's session prompt, which says without exception: "Keep existing tests' assertions unchanged. A test edit that keeps the assertions unchanged is fine; a fix that needs an existing test's assertions changed is BLOCKED." The requirements note for the owner's 2026-11-08 standing rule says it is "Not yet applied to the e2e driver's own session prompt", so the standing rule did not cover this build; the coordinating session wrongly passed it into the implementation phase and T4 was routed under it. M63zzzzl-AC4 also literally requires "no changed or removed expect line" in existing test files, which the T4 diff does not meet.
  Requirement/milestone affected: M63zzzzl (FR208, AC207 (d)); criteria M63zzzzl-AC3 (assertions unchanged) and M63zzzzl-AC4 (no changed or removed expect line).
  Attempts made: 1. T1 dde28b9e: the send-back itself (RedResult.noTestChange, red_no_test_change event, fixed line) plus jobsRedNoTestChange.test.ts and taskRedGreen.test.ts cases; verifier 29 pass/0 fail, typecheck 0 (.harness/evidence/M63zzzzl-T1-verifier.log). 2. T2 d3513689 and T3 3e408e4b: one more made-up finish per bare-finish red attempt in jobsRedGreen, jobsSplitReset, jobsSplitFreshLadder, jobsFreshRetryTestSetup, jobsPackagesRestore, assertions unchanged (expect-lines-changed 0); jobsCheckOnlyTask still failed 2 tests on its worker-turn counts, which reply edits cannot reach (.harness/evidence/M63zzzzl-T2T3-verifier.log). 3. T4 483bbd4a: the three count expects in jobsCheckOnlyTask changed under the standing rule; verifier 3 pass/0 fail, only those three lines changed (.harness/evidence/M63zzzzl-T4-verifier.log). Implementation phase closed at 927eff7f with Status REVIEW; no review has run (Review Cycles 0). Nothing reverted.
  Remaining issue: only the three changed count expects in jobsCheckOnlyTask.test.ts. All code, the other test edits, replays and typecheck are done and verified.
  Recommended decision: accept the three changed counts in that one test (the test still checks the same thing; only the number of worker turns before the split moved from 3 to 6). Alternative: revert T4 and redesign the fix so the old counts hold (for example, the send-back not counting as a worker turn), which means a new plan and new work. Resume after an OK: record the owner's answer verbatim here, set Status back to REVIEW, and run the milestone review (AC4's wording is then read with the owner's exception recorded). Plain question for the owner: "The fix for the 'said it wrote the test but did not' problem is built and checked. It gives the worker one second chance, which adds one extra turn. One older test counts turns, so three numbers in it had to go up (7 to 10, 9 to 12, and one position 7 to 10). The rules for this automatic run say no existing test check may be changed without your OK. Do you want to keep those three new numbers, so the work can go to its final review now? Or undo that one change and have the fix redesigned so the old numbers still hold, which means more build time and a new plan?"
- Owner decision 2026-11-11 (asked in the top session, answer word for word: "Keep them (Recommended)"): keep the three changed expect lines in server/src/http/jobsCheckOnlyTask.test.ts (147: 7->10, 165: 9->12, 166: [7]->[10]) as committed in 483bbd4a. Status set back to REVIEW; M63zzzzl-AC3/AC4 are read with this owner exception for those three lines only. One-off OK, not a standing rule for the driver.
- Review cycle 1 OPTIONAL (not implemented): the AC207 (c) test in server/src/http/jobsRedNoTestChange.test.ts scripts a second bare finish in the same attempt, so it does not prove the missing-file case recovers without a ladder step.

