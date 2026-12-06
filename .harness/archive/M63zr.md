## M63zr — A TypeScript step expression that copies a slash from the feature line is caught by the early step-matching check, which tells the model a slash means "or" and how to write it instead

Status: DONE

### Outcome

FR140 (AC138 test part). Fix loop round 3's fix (FR137 step 4; taken under FR137's standing OK, owner 2026-11-06: "Fully on its own (Recommended)"; no question asked; diagnosis `.harness/evidence/e2e/2026-11-06T21-31-36-405Z-lk68ew/diagnosis.md`, its recommended fix). App code. Signals: none (one subsystem, the server jobs module C16: unmatchedNewSteps in server/src/jobs/stepDefinitions.ts around lines 415-447 and the "Unmatched feature steps" message in server/src/jobs/jobs.ts around lines 1949-1955; patternUnmodelled in server/src/jobs/scenarios.ts:110 is read, not loosened for other callers; about 2 production files and one test file; 1-2 worker tasks; one outcome). For a TypeScript expression patternUnmodelled skips only because of `/` (no `\`, `(`, `)`, braces balanced), the check reads `/` literally: if that reading fits a new feature line exactly, the line is reported unmatched unless another definition matches it; otherwise the expression is treated as today (matches everything, red gate decides). When a line is reported for this reason the message adds FR140 (2)'s sentence. Python, expressions with `\` or `( )`, the red gate and its message, the 4 attempts and FR131's send-back are unchanged. No existing test's assertions may change (FR137 as amended stops for that): existing M51za tests in server/src/jobs/stepDefinitions.test.ts and any jobs test pinning the unmatched message text are checked at task planning; new tests are added beside them. Built red, green, refactor. Focused tests and server typecheck only (owner 2026-10-18); no full suite per milestone. The owner's real server (127.0.0.1:7789) is not touched. The live re-run of feature (a) as Run 4 (Round 3) follows per routine (5), after Run 3's leftovers are moved aside and the test server is restarted on this code.

Owns: FR140. Traces to: FR140, AC138, FR130, FR131, FR137, M51za.

### Architecture

C16

### As-Built

.harness/as-built/M63zr.md: RECORDED, C16 observed (stepDefinitions.ts, jobs.ts and their tests), edges inside C16 only, 0 claim mismatches.

### Acceptance Criteria

- [x] **M63zr-AC1**: Unit tests of unmatchedNewSteps show: a new TypeScript feature step `When I read the files index.html, vite.config.ts, and "src/main.tsx"` with the written definition `When("I read the files index.html, vite.config.ts, and \"src/main.tsx\"", ...)` comes back unmatched; the same step with a `{string}` definition comes back matched (AC138, FR140 (1)).
- [x] **M63zr-AC2**: Unit tests show a real "or" expression whose literal reading fits no new line (for example `I have a cucumber/cuke` against `I have a cuke`) still counts as matched, and an expression holding `(` or `\` is treated as today (AC138, FR140 (1), (3)).
- [x] **M63zr-AC3**: A test through the job's step-definition loop with a stubbed model shows the step-matching message for the literal-slash case carries FR140 (2)'s sentence, and a message for an unmatched step without a slash does not (AC138, FR140 (2)).
- [x] **M63zr-AC4**: No existing test's assertions changed (git diff of existing test files shows no changed expect lines); server typecheck and the milestone's focused tests pass with counts recorded (AC138, FR137 as amended).

### Baseline

8eb3a5f82d4589e691615738f732daac77141f8d on m63zr-slash-step-check (branched from m63zt-driver-rerun; others' uncommitted driver logs and the owner's untracked reports/ and research_notes/ files left alone and not committed)

### Evidence

Phase 1 (implementation), 2026-11-07, run by the FR141 driver's build session. /harness:implement was not installed in that session, so the session followed the pattern of M63zu/M63zv itself (baseline, task packet, red-green, focused tests, REVIEW); one task, T1 (.harness/tasks/M63zr-T1.md), done in the session (no worker sub-session). unmatchedNewSteps reads a slash-only TypeScript expression's `/` literally per line and lists such lines in `literalSlash`; jobs.ts adds LITERAL_SLASH_HINT (FR140 (2)'s sentence) to the "Unmatched feature steps" message when that list is non-empty. Red: 7 new unit tests failed before the fix; the AC3 literal-slash job test failed with the message line removed. Green: focused 6 files 161 pass 0 fail; typecheck exit 0; 0 removed lines in test files. Detail: .harness/evidence/M63zr/implementation.md.

### Validation

Reviewer re-ran (cycle 1): `cd server && bun test src/jobs/stepDefinitions.test.ts src/jobs/scenarios.test.ts src/http/jobsRedGate.test.ts` 124 pass 0 fail (exit 0); `bun test src/http/jobsStepFileChecks.test.ts src/http/jobsStepTraps.test.ts src/http/jobsRedGatePython.test.ts` 37 pass 0 fail (exit 0); `bun run typecheck` exit 0. Log: .harness/evidence/M63zr-review.log. Full suite not run (owner 2026-10-18).

### Review

Cycle 1: PASS (tier Top, model opus; T1 accepted at Strong/opus; diff 8eb3a5f8..d3c6d29c). AC1-AC4 PASS; findings 0 blocker / 0 important / 2 optional (.harness/reviews/M63zr-cycle1.md). O1: an expression with an open `{}` on both sides of the slash can be reported for a line Cucumber would match; this is FR140 (1)'s rule as written. O2: FR140 (2)'s sentence says write the slash as `\/`, which inside a TypeScript string literal is still a plain slash at run time (needs `\\/` in source); a model following it literally would be sent back again. Neither corrected (both are the requirement's own wording/rule).

### Review Cycles

1

### Follow-ups

- Planned 2026-11-07 from Run 3's diagnosis under FR137's standing OK (requirements FR140/AC138). 4 criteria; shape OK (AC3 through the job's step-definition loop). One outcome, not split.
- Built by the FR141 driver (M63zs, started in M63zt), not by a hand-run session. Next after DONE (routine (5)): no runner running; test server stopped; move-aside --project e2e-front-end-screen (Run 3's leftovers: feature 79478229, job f80c1dc1); test server started on HEAD; re-run feature (a) live as Run 4 (Round 3), planned as its own proof-only milestone as M63zq was.
- Owner 2026-11-07: the loop must be fully automatic (FR141); this milestone waits for the driver (M63zs, M63zt) and is its first job.
- Review cycle 1 O2: if Run 4 shows a model following FR140 (2)'s `\/` advice and being sent back, amend FR140 (2)'s wording (requirements round, not this milestone).
