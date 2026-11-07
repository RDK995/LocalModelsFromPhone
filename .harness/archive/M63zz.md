## M63zz — The early step-matching check stops counting a step written with a slash as a match for every line, so missing or slash-copied lines are sent back with the reason, and a red-gate dry run's undefined steps are explained the same way

Status: DONE

### Outcome

FR146 (AC144 test part). Fix loop round 4's fix (FR137 step 4). Diagnosis `.harness/evidence/e2e/2026-11-07T19-36-53-905Z-0yexq1/diagnosis.md`, its proposed fix (both parts). Agreement: FR137 standing OK (owner 2026-11-06: "Fully on its own (Recommended)"); plus, for the one existing-test assertion change, owner in chat 2026-11-07 after the loop's 20:09 test-change stop: "Yes, let it change that one line" (question in round-log.md under Run 7). App code. Signals: none (one subsystem, the server jobs module C16: unmatchedNewSteps in server/src/jobs/stepDefinitions.ts around lines 415-458 and slashOnlyUnmodelled; the red-gate failure feedback in server/src/jobs/jobs.ts around lines 2003-2030, beside the step-matching feedback at ~1950; tests beside the existing unmatchedNewSteps tests in server/src/jobs/stepDefinitions.test.ts and the red-gate feedback tests; 2 production files, 1-2 test files; 1-2 worker tasks; one outcome). Part 1: a TypeScript slash-only expression (FR140) whose literal reading fits the line stays slashCopied/no match; otherwise it is matched as Cucumber alternation (each / splits the two words beside it), and if that reading cannot be built it does NOT match; it is never a wildcard. Part 2: when the red gate's dry run reports undefined steps on an attempt, the next attempt's feedback also holds the "Unmatched feature steps" list and, when a written definition holds a slash-only expression, LITERAL_SLASH_HINT. The ONLY changed existing-test assertion is stepDefinitions.test.ts ~line 228 `expect(run(step, "typescript", [ts("a/b")])).toEqual([]);` flipping to expect `["Then something odd"]` (owner OK, FR146 (3)); any other existing expect line changing (including any red-gate message assertion) is a FR137 stop. Built red, green, refactor. Focused tests and server typecheck only (owner 2026-10-18); no full suite. The owner's real server (127.0.0.1:7789) is not touched. The live re-run of feature (a) follows per routine (5), after this run's leftovers (feature d6385b59, job 0785f607) are moved aside and the test server is restarted on this code.

Owns: FR146. Traces to: FR146, AC144, FR140, AC138, FR131, FR137.

### Architecture

C16

### As-Built

.harness/as-built/M63zz.md — RECORDED: C16 and C9 observed, 5 of 8 files attributed, 1 edge; 1 claim mismatch (C9 observed not claimed: untracked server/scripts/e2e-runner-package.test.ts, header cites M63zx)

### Acceptance Criteria

- [x] **M63zz-AC1**: A unit test beside the existing unmatchedNewSteps tests shows (a): a TypeScript reply with two slash expressions plus one new feature line that no definition covers reports that line unmatched (AC144, FR146 (1)).
- [x] **M63zz-AC2**: A unit test shows (b): a reply with two slash-copied expressions (each copying the slash from its own feature line, as in the run's `the file "src/routes/+page.svelte" exists`) reports both lines unmatched and in literalSlash, and the "Unmatched feature steps" feedback holds LITERAL_SLASH_HINT; the existing M63zr-AC2 test (a real 'or' `I have a cucumber/cuke` matching `I have a cuke`) passes unchanged (AC144, FR146 (1), (3)).
- [x] **M63zz-AC3**: A test shows that when the red gate's dry run reports undefined steps on an attempt, the next attempt's feedback holds the "Unmatched feature steps" list of those lines and, when a written definition holds a slash-only expression, LITERAL_SLASH_HINT; the 4 attempts and FR131's send-back are unchanged (AC144, FR146 (2), (4)).
- [x] **M63zz-AC4**: The only changed existing-test assertion is the one line in `server/src/jobs/stepDefinitions.test.ts` (~228, test "falls back to silence for a regex literal, optional text, alternation or a computed pattern") `expect(run(step, "typescript", [ts("a/b")])).toEqual([]);` now expecting `["Then something odd"]` (git diff of existing test files from Baseline shows no other changed expect line); server typecheck (`cd server && bun run typecheck`) and the milestone's focused tests pass with counts recorded (AC144, FR146 (3), FR137 as amended).

### Baseline

a4204e485d4ef655a18e304bc75fd554a3bf7aa1 on m63zz-slash-step-matching

### Evidence

- M63zz-AC1: server/src/jobs/stepDefinitions.test.ts describe "unmatchedNewSteps slash alternation (M63zz, FR146)", "M63zz-AC1: slash expressions match only lines their alternation reading covers; an uncovered line is unmatched" (unmatched = ["Then the page loads"], literalSlash = []); verifier .harness/evidence/M63zz-T1-verifier.log.
- M63zz-AC2: stepDefinitions.test.ts "M63zz-AC2: two expressions that each copy a slash ..." (both lines in unmatched and literalSlash); server/src/http/jobsRedGate.test.ts "M63zz-AC2: two definitions that each copy a slash ..." (step_match_check detail and next request hold "Unmatched feature steps", both lines, LITERAL_SLASH_HINT; attempt 2 passed); existing M63zr-AC2 cucumber/cuke test unchanged and passing; plus empty-alternative (`a//b`) and brace-in-alternative (`{string}/x`) non-match tests.
- M63zz-AC3: jobsRedGate.test.ts two "M63zz-AC3" tests: (i) parens + slash-only definition reach the gate, gate reports undefined, next request holds "Unmatched feature steps", `the greeting shouts "HELLO, ANN!"` and LITERAL_SLASH_HINT, attempt 2 passed; (ii) reachesGateUndefined: list present, hint absent. Existing 4-attempt stuck and "a retry succeeds" tests unchanged and passing; writtenSlashOnly unit tests. Verifier .harness/evidence/M63zz-T2-verifier.log (Red not observed by the worker; verifier judged by reading that the positive assertions fail at 9c686d58).
- M63zz-AC4: git diff of existing test files from a4204e48: the only removed expect line is stepDefinitions.test.ts `expect(run(step, "typescript", [ts("a/b")])).toEqual([]);`, now `.toEqual(["Then something odd"])`; T2 removed only the stepDefinitions import line (re-added with writtenSlashOnly). Tests Weakened NO (both verifiers). Focused 67 pass 0 fail; typecheck exit 0.
- Tasks: T1 slash alternation matcher + AC1/AC2/AC4 tests (Mid/sonnet, ORDINARY_IMPLEMENTATION), attempt 3 PASS, verifier PASS, 9c686d58. T2 red-gate undefined feedback + AC3 tests (Mid/sonnet, ORDINARY_IMPLEMENTATION), attempt 3 PASS, verifier PASS, ac94d0c4.

### Validation

- `cd server && bun test src/jobs/stepDefinitions.test.ts src/http/jobsRedGate.test.ts` -> 67 pass, 0 fail (T2 verifier run).
- `cd server && bun run typecheck` -> exit 0.

### Review

- Cycle 1: PASS (tier Mid, model sonnet, reason HIGHEST_TASK_MID; diff a4204e48..67f7d35b). AC1-AC4 PASS; 0 BLOCKER, 0 IMPORTANT, 0 OPTIONAL. Reviewer re-ran focused tests 67 pass 0 fail, typecheck exit 0; log .harness/evidence/M63zz-review.log.

### Review Cycles

0

### Follow-ups

- Planned 2026-11-07 in a planning session after the FR141 driver's plan-fix session stopped at FR137's test-assertion stop (run 2026-11-07T19-36-53-905Z-0yexq1, fix loop round 4, driver counter round 3 -> 4 under the owner's 2026-11-07 FR137 amendment of 2 more rounds); owner OK in chat for the one assertion line (FR146). 4 criteria; shape OK (behaviour reached through the step-definition attempt loop's feedback, as M63zr); signals none; one outcome, not split.
- Seen in the diagnosis, not this milestone's work: the attempt-4 reply wrote its step file to a mistyped path (`job-0785f607-ddc3-4e75-a054-5c98c02b.ts`) and the server accepted it; it did not cause this failure.
- Next after DONE (routine (5)): no runner running; test server stopped; move-aside --project e2e-front-end-screen (this run's leftovers: feature d6385b59, job 0785f607); test server started on HEAD; re-run feature (a) live as round 4.
- milestones.md is ~3400 lines, well past the 400-line archiving threshold; archiving deferred at this planning-only step. Implementation phase: 234 settled milestones are already stubs with Detail: pointers; no further archiving done.
- T2 verifier note: jobs.ts `mislabelled.output = previous.slice(0, 4000)` now also carries the appended Unmatched list when a mislabel repeat coincides with an undefined step (feedback only; for the reviewer).
- T2 verifier note: the dry_run filter `/undefined/i` on the failure detail also catches Python's "is undefined or pending" wording and any step text holding "undefined".

