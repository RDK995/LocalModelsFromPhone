# M63zzzzzc — cycle 1 review

Verdict: CHANGES REQUIRED (1 IMPORTANT, 2 OPTIONAL)

Diff reviewed: `git diff 677416ca HEAD` (server/src/jobs/jobs.ts, redRules.ts, new redDispute.ts, new tests jobsRedDispute.test.ts and redDispute.test.ts, plus .harness records).

## Validation (re-run by the reviewer at HEAD 0a2c8b11, full output in `.harness/evidence/M63zzzzzc-review.log`)

| Group | pass | fail | expect | BEFORE |
|---|---|---|---|---|
| jobsRedDispute + redDispute | 22 | 0 | 154 | new |
| G1 | 206 | 0 | 491 | same; every gate count line and the red replay score line match the BEFORE log exactly |
| G2 | 118 | 0 | 253 | same |
| G3 | 109 | 0 | 260 | same |
| G4 | 174 | 7 | 273 | same; the 7 failures are the known redTaskFileImport ones (4 FR212 (1) "corrected first", 3 "not when not certain") |
| G5 | 79 | 0 | 2373 | same |
| G6 | 33 | 0 | 251 | same |
| G7 | 30 | 0 | 210 | same |
| G8a | 20 | 0 | 125 | same |
| G8b | 21 | 0 | 96 | same |
| G1-G8 total | 790 | 7 | 4332 | = BEFORE |
| G9 redRules.test.ts | 10 | 0 | 446 | file unchanged by this diff |
| TC typecheck | exit 0 | | | |

Test-assertion check: `git diff --stat 677416ca HEAD -- 'server/src/**/*.test.ts'` lists only the two new files. No existing test file changed.

Per the caller's instruction and the owner's standing rule (focused tests per milestone), the full suite was not run.

Architecture: the change stays inside C16 (`server/src/jobs/`) and is read through the existing C4 job route. No drift.

## Acceptance criteria

Acceptance Criterion:
M63zzzzzc-AC1: a dispute opens after 2 green attempts in a row with the same failure against the locked red test, and none opens when the failure differs.

Implementation Evidence:
server/src/jobs/jobs.ts `disputeRedTest` (Ladder.greenFailure, same lock sha256, attempt n-1, `sameDisputedFailure`); server/src/jobs/redDispute.ts `failureSignature`.

Test Evidence:
server/src/http/jobsRedDispute.test.ts "AC1, AC3, AC4: two green attempts with the same failure open one dispute..." and "AC1: no dispute when the failure differs between the two attempts"; redDispute.test.ts failureSignature block.

Result:
PASS

Acceptance Criterion:
M63zzzzzc-AC2: for each fixed rule, the wrong test is unlocked and a new red test for the same scenario is written, which must fail first and pass the red-stage gate before it is locked.

Implementation Evidence:
redRules.ts rows dispute-reads-outside / -needs-missing-file / -crash-before-assertion / -contradicts-locked-check and `decideDispute`; redDispute.ts detectors; jobs.ts `returnTestToRed`.

Test Evidence:
jobsRedDispute.test.ts has one "AC2 (...)" test per rule, all checked by `expectWrongAndRewritten`. Two of them also cover a rewrite that is not locked: the needs-missing-file test, where the rewrite passes at once, and the crash-before-assertion test, where the rewrite fails the gate. The detectors' positive and negative cases are in redDispute.test.ts.

Result:
PASS

Acceptance Criterion:
M63zzzzzc-AC3: a second qualifying failure on the same task opens no second dispute and the task goes stuck/asks as today; the worker cannot open a dispute or change the locked test; an undecided dispute leaves the test locked.

Implementation Evidence:
jobs.ts `disputeRedTest` (`disputeOpenedFor`), placed after the refused-edit send-back in `climbLadder`; undecided returns false with the lock untouched.

Test Evidence:
jobsRedDispute.test.ts "AC3: a refused edit to the locked test is sent back as today and opens no dispute", "AC3: after a dispute, a further same failure opens no second dispute and the task goes stuck at its cap as today", and the undecided path's sha256 checks in the AC1 test.

Result:
PASS

Acceptance Criterion:
M63zzzzzc-AC4: dispute, decider and outcome are job events readable from GET /v1/jobs/{id}; gate corpus passes; existing assertions unchanged; typecheck and focused tests pass with counts recorded.

Implementation Evidence:
events `red_test_dispute` and `red_test_dispute_decided` (decider = rule id or "none", outcome text) pushed in jobs.ts `disputeRedTest`.

Test Evidence:
jobsRedDispute.test.ts reads every job through `GET /v1/jobs/{id}` (`waitUntil`) and checks both events' details. gateCorpus.test.ts output matches BEFORE. Typecheck exits 0, and the counts are in the table above.

Result:
PASS

## Findings

Severity:
IMPORTANT

Problem:
The "at most one dispute per task" limit is applied across the whole job, keyed on the test file's path. `disputeOpenedFor(job.events, red.path)` matches any earlier `red_test_dispute` event for the same path, whichever task opened it. Two tasks of one job often share a test file, so once task 1 has had a dispute on that file (even an undecided one), task 2 never gets one. FR223 promises each task one dispute.

Evidence:
server/src/jobs/jobs.ts `disputeRedTest` (`disputeOpenedFor(job.events, red.path)`, and its docstring "keyed on the job's persisted events"); server/src/jobs/redRules.ts `disputeOpenedFor` (matches only on ` against the locked test ${testFile}: `). Shared test files are the normal case: .harness/milestones.md:3535 (FR201 / ipthuz) describes task 2's locked src/App.test.tsx keeping test 2 from task 1, and `src/App.test.tsx` is the most common `test_file` in server/fixtures/red-tests/tests (36 fixtures). No test covers two tasks with the same test file.

Why it matters:
That shared-file case is the very kind of trap FR223 was written to clear: a later task's locked test in a shared file that the worker can never pass. With this key, that task silently gets no dispute and goes stuck or asks, as before the change. The recorded T2 interpretation only considered split sub-tasks with a different file. It did not consider separate tasks that share one.

Suggested correction:
Key the limit on the task, not only on the path. One option is to match the `task N:` prefix together with the path, keeping the job-events lookup so resumed runs still open no second dispute. Another is to keep a per-task record (`ctx`/Ladder flag) and persist it. Split sub-tasks need a decision: either they inherit the parent's dispute, as the current docstring intends, or they are counted per sub-task. Record that choice in the milestone. Add a job-API test: a two-task job sharing one test file, where task 1 has an undecided dispute and task 2 still opens its own.

Severity:
OPTIONAL

Problem:
The red-stage feedback after a decided dispute has a doubled full stop. The row reasons end with "." and `disputeFeedback` adds ". Write a new red test...", so the model reads "...so it can never pass.. Write a new red test for the same scenario...".

Evidence:
server/src/jobs/redRules.ts `disputeFeedback`, and the reason builders of the four `dispute-*` rows.

Why it matters:
This is model-facing text and is cosmetic only.

Suggested correction:
Strip the trailing "." from `reason` in `disputeFeedback`, or drop the full stops from the row reasons.

Severity:
OPTIONAL

Problem:
`dispute-reads-outside` fires on a test that writes a scratch file outside the project (for example a literal `/tmp/x`) and then reads it back. The writes-files exemption (`WRITES_FILES`) applies only to `missingUncreatableFile`, not to `outsideProjectRead`.

Evidence:
server/src/jobs/redDispute.ts `outsideProjectRead` and `missingUncreatableFile`.

Why it matters:
A sound test could be judged wrong and rewritten. This needs two identical failures first and only costs a rewrite, so the impact is low.

Suggested correction:
Skip `read` references that the test also writes (the same literal path given to a write call), or apply the same `WRITES_FILES` exemption to reads. Add a unit case.
