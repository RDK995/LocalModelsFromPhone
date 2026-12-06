# M63zzzzzw review, cycle 1 (whole milestone)

Baseline db1309f278d0c5ba0aa635bfe850f33ebd5fd30e, HEAD 18fda33d, branch m63zzzzzw-red-typecheck-gate.

Verdict: CHANGES REQUIRED (1 IMPORTANT, 1 OPTIONAL; all four criteria PASS)

## Validation (re-run by the reviewer, from server/, each group as one foreground call)

Full log: `.harness/evidence/M63zzzzzw-review.log`

| Group | Result |
|---|---|
| G1 redRules/redContent/redEditCheck/redEndings/redClimbingPaths/redMissingImport/redTaskFileImport | 86 pass / 7 fail. All 7 failures are in redTaskFileImport.test.ts. The same 7 fail at baseline db1309f2 (checked in a temporary detached worktree: 8 pass / 7 fail, same test names), so they existed before this milestone |
| G2 jobsRedGreen/EditCheck/Endings/MissingImport/ForcedSendBack/NoTestChange/Crash | 30 / 0 |
| G3 jobsRedGatePython/AlreadyDone/ClimbingPaths/BareName/GreenOldJob/IsolationClash | 38 / 0 |
| planReplay + redReplay | 16 / 0 |
| redMatcherMessage + redTypecheckGate + redTypecheckGateTimeout | 19 / 0 |
| jobsRedGreenLockedTypecheck + jobsRedTypecheckGate + jobsRedMatcherMessage | 8 / 0 |
| `bun run typecheck` | exit 0 |

Full suite: not run. The owner's standing instruction (2026-10-18) is focused tests per milestone and the full suite once at batch end, and the caller's brief repeats it. So a regression in a file outside these groups would not have been caught by this review.

Note: in the log, the first runs of the replay group and the new-unit-test group exit 1 with "filters did not match". That was a shell word-splitting mistake in the reviewer's own command, not a test failure. Both groups were re-run correctly and the results are lower in the log.

## Acceptance criteria

Acceptance Criterion:
M63zzzzzw-AC1: Message argument dropped. redContentCheck on the fixture drops the second string argument of all five toBe calls (kept as a trailing comment) and reports matcher-message-dropped with the five lines. toHaveProperty(key, value) and toBe(x, someVariable) are left as is. redEditRepairs reports the repair. The event is recorded through the route.

Implementation Evidence:
server/src/jobs/redRules.ts `dropMatcherMessages`, `codeMaskOf`, the `redContentCheck` call, and the `matcher-message-dropped` row; server/src/jobs/redEditCheck.ts `messagesDropped` and the TS2554 handling in `filterRedTypecheck`; server/src/jobs/taskRedGreen.ts writes the corrected file; server/src/jobs/jobs.ts checkRed `red_test_paths_corrected` event and the red-held feedback.

Test Evidence:
server/src/jobs/redMatcherMessage.test.ts (a) five lines [7,14,19,24,29] with trailing comments, (b) toHaveProperty, a variable, a number and an interpolated template are untouched, (c) edge cases, (d) redEditRepairs and filterRedTypecheck, (e) the rules row; server/src/http/jobsRedMatcherMessage.test.ts (the route event detail, the corrected file on disk, the protected sha and the worker feedback).

Result:
PASS. The edge case where line numbers go wrong is outside the AC's fixture; see Finding 1.

Acceptance Criterion:
M63zzzzzw-AC2: Typecheck gate. With a typecheck command in a TypeScript worktree with a tsconfig, checkRedStage accepts the corrected run test; turns down an own type error with typecheck-failed (plain reason, remaining lines shown), and the test is not protected (route: stage stays red); passes a test whose only errors are a missing import of a task code file; never rejects when the checker names no line of the test file; keeps today's checks when no typecheck command is given.

Implementation Evidence:
server/src/jobs/taskRedGreen.ts gate block (after the lint, before the unit run; handled = union of the repairs on the test as written and as corrected; `missingTaskExport`, `runnerUnresolved`, timeout branch); server/src/jobs/jobs.ts checkRed passes `typecheckFile: project?.commands?.typecheck_file ?? defaults.typecheck_file`; server/src/jobs/redRules.ts `typecheck-failed` row and `typecheckFailedReason`.

Test Evidence:
server/src/jobs/redTypecheckGate.test.ts (a)-(i) with a real `tsc --noEmit` and a tsconfig; server/src/jobs/redTypecheckGateTimeout.test.ts; server/src/http/jobsRedTypecheckGate.test.ts (the route rejects, the reason goes to the worker with TS2345, not protected, red_passed only after the corrected test).

Result:
PASS

Acceptance Criterion:
M63zzzzzw-AC3: Locked test back to red. Through the route, a green finish whose only failing typecheck lines name the protected red test sends it back to red at once with the plain reason, using no ladder attempt and no task_question. A second such failure in the same task keeps today's ladder.

Implementation Evidence:
server/src/jobs/jobs.ts green finish branch (`lockedTypecheckSendBack`, `typecheckNamesOnly`, `ctx.typecheckGoBacks`; mirrors the existing isolation-clash send-back); server/src/jobs/redRules.ts `locked-typecheck-send-back` row.

Test Evidence:
server/src/http/jobsRedGreenLockedTypecheck.test.ts (a) one send-back with the exact detail, the file removed, TS2345 in the feedback, every stage on attempt 1, no task_retry or task_question; (b) the second failure gives no second send-back and a task_retry; (c) a code-file line in the output gives no send-back.

Result:
PASS

Acceptance Criterion:
M63zzzzzw-AC4: The diff of existing test files since Baseline changes no expect line; no prompt or schema changed; server typecheck and the focused test groups pass with counts recorded.

Implementation Evidence:
`git diff --stat db1309f2 HEAD`: the only existing test file changed is server/src/http/jobsRedCrash.test.ts, with 8 added setup lines and no expect line touched. The production files changed are jobs.ts, redEditCheck.ts, redRules.ts and taskRedGreen.ts. No prompt, schema or validatePlan file is in the diff.

Test Evidence:
The reviewer's re-run above, all recorded in the review log.

Result:
PASS

## Findings

### Finding 1

Severity:
IMPORTANT

Problem:
The line numbers in `MatcherMessageChange` (`line`/`endLine`) come from the source after the content stage's earlier corrections, not from the source as the model wrote it. `dropMatcherMessages` runs on `roots.source`, which already has an added `import { ... } from "bun:test"` line at the top. So when the model's test leaves out the bun:test import and uses `toBe(x, "msg")`, `redEditRepairs` reports the call one line lower than it really is. `filterRedTypecheck` matches TS2554 by line number, so it does not count the per-edit tsc line (run on the file as written) as handled. The per-edit typecheck then tells the model to fix an error that the red check would correct itself.

Evidence:
server/src/jobs/redRules.ts, `redContentCheck`: `const messages = dropMatcherMessages(roots.source)`. server/src/jobs/redEditCheck.ts: the `TOO_MANY_ARGS` line match against `red.messagesDropped`. The interface comment in redRules.ts says "`line`..`endLine` are the original source lines", which is not true in this case. Reviewer probe: a source with no bun:test import, `expect(a).toBe(1, "msg");` on line 4. `redEditRepairs(...).messagesDropped` gives `line: 5`. `filterRedTypecheck("src/a.test.ts(4,13): error TS2554: Expected 1 arguments, but got 2.", red)` gives `remaining: [that line]`, `handledLine: null`.

Why it matters:
FR239 (2) requires that "redEditRepairs reports the same repair, so the per-edit typecheck says the red check will make it". That fails whenever another correction adds lines above the call. Missing bun:test imports are a known common model habit (FR174/FR218 exist because of it). The red gate itself is not affected, because tsc runs there on the already-corrected file. The visible harm is a wrong hint to the model plus an interface contract that is false.

Suggested correction:
Report `line`/`endLine` against the source as the model wrote it. For example, compute the changes from `dropMatcherMessages(input.source)` for the line numbers only, or shift each change by the number of lines the earlier corrections inserted above it. Keep the event and feedback text right for the file the model will see, either by stating which numbering they use or by reporting both. Add a unit test in redMatcherMessage.test.ts with no bun:test import, asserting that `filterRedTypecheck` handles the as-written TS2554 line.

### Finding 2

Severity:
OPTIONAL

Problem:
The AC173 test in jobsRedCrash.test.ts switches the project's typecheck_file to a passing stub. It restores the projects file only after `waitUntil` succeeds, not in a `finally`.

Evidence:
server/src/http/jobsRedCrash.test.ts, test "AC173 (b),(e)", the added setup lines around 180-189.

Why it matters:
If that test times out, the stub stays in place for later tests in the same file. Those tests would then skip the new red typecheck gate without anyone noticing.

Suggested correction:
Wrap the `approved(...)`/`waitUntil(...)` calls in `try { ... } finally { writeFileSync(configFile, projects); }`. This changes setup only; no expect line changes.

## Architecture

All changes stay inside C16 (server/src/jobs and its route tests). No boundary, ownership or technology change, so no drift.
