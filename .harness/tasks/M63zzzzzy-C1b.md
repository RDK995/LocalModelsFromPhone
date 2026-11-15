TASK M63zzzzzy-C1b  (cycle 1 correction for F1, after the owner's decision; tier: Top, model opus, reason_code AMBIGUOUS, detail: the owner's constraint "sample has no TS2322 of its own" must be reconciled with the unchanged expect line 169 `toContain("TS2322")`; whether a sample-only change can satisfy both needs careful reasoning about the red typecheck gate vs the already-done check's typecheck)

Read first: /Users/ryankenny/Projects/CodingHarnessv2/.harness/tasks/_M63zzzzzy-rules.txt (session rules; follow exactly).

Background (read, do not redo):
- Finding: cycle 1 review F1 (IMPORTANT), /Users/ryankenny/Projects/CodingHarnessv2/.harness/reviews/M63zzzzzy-cycle1.md.
- Previous Attempt (C1, Top/opus, attempt 4, BLOCKED, packet .harness/tasks/M63zzzzzy-C1.md, log .harness/evidence/M63zzzzzy-C1-worker.log):
  diagnosis: since ded842ef (M63zzzzzw T2, FR239 (1)) checkRedStage typechecks the red test after the lint. The test
  'M63zzzzzq-AC2 (b)' in server/src/http/jobsRedPartlyDone.test.ts (lines 154-170) uses TYPE_ERROR_TEST (lines 102-104),
  whose own `const out: number = greet("Bob", true);` is a TS2322, so task 2 gets check_failed "Red stage: the typecheck of
  src/loud2.test.ts failed ..." x3, then stuck; FR233 (2)'s passed-at-once turn-down (expected at lines 158, 161, 163-169) is
  never reached. FR233 (2) at requirements.md ~4774-4777, FR239 at ~4955-4996.
- Owner decision 2026-11-15 ~22:25Z (milestones.md M63zzzzzy ### Follow-ups, first bullet), word for word: "Fix the sample
  (Recommended)" - "Remove the typing mistake from the old test's sample, so it again checks what it was written for. None of its
  expected results change, and we keep both rules tested." Recorded scope: change only the TYPE_ERROR_TEST red-test sample so it
  has no TS2322 of its own (type-correct, still passing at once over code an earlier task wrote), so FR233 (2)'s passed-at-once
  turn-down is reached again. No expect line changes.

The tension you must resolve first (do not ignore it):
Line 169 `expect(after.split("\n")[1]).toContain("TS2322");` stays unchanged, so the line FR233 (2) adds after AT_ONCE_TEXT must
still name a TS2322. The test title says the already-done check "fails at typecheck". So after the change: the red test file must
pass the FR239 red typecheck gate (bunx tsc --noEmit on the test file, however the gate actually invokes it - read the code), the
test must pass at once in the unit run, and the already-done check's typecheck (read how checkRed's already-done path typechecks:
whole project? tsconfig? which files?) must still fail with a TS2322 as its first failing line - located somewhere other than in a
type error the test file itself has.
Work out from the code (jobs.ts checkRed / checkRedStage, the red typecheck gate source M63zzzzzw added, the test's set-up turns
and fixtures in this test file) whether a change to the TYPE_ERROR_TEST string ALONE can achieve that. Examples of things to check:
is there already a TS2322 elsewhere in the scenario's project that the already-done typecheck sees but the per-file gate does not;
does the gate filter diagnostics to the test file; do the gate and the already-done check use different compiler options.
- If a sample-only change exists that leaves the test file itself free of any TS2322 under BOTH the gate's and the project's
  compiler options, make it, keep the doc comment at line 102 accurate (you may reword that comment), and run the tests.
- If the only samples that work still carry a TS2322 in the test file under some compiler options (e.g. a strict-only error that
  the gate's options miss), or if no sample-only change works, CHANGE NOTHING and return BLOCKED, with evidence (the commands you
  ran, the diagnostics the gate and the already-done typecheck each produced) and the concrete options you found, so the owner can
  choose. Do not change an expect line, do not change set-up turns, fixtures or production code.

Red -> Green: run `bun test src/http/jobsRedPartlyDone.test.ts` once first to see it fail (1 fail expected), then change.

Acceptance Criteria:
- `bun test src/http/jobsRedPartlyDone.test.ts`: all pass.
- `git diff 3f792b246abc504db44c1e299a96c44d0a9064b8 -- server/` touches only server/src/http/jobsRedPartlyDone.test.ts, and only
  the TYPE_ERROR_TEST string (lines 103-104) and its doc comment (line 102); no expect line, no other line.
- The new sample has no TS2322 (or any type error) of its own under the gate's options and under the project tsconfig; say how you
  checked that.
- V1 passes in full; the M63zzzzzw red tests below pass; GR and TC pass.

Files Allowed To Change:
- server/src/http/jobsRedPartlyDone.test.ts (lines 102-104 only)
No other file.

Constraints: no production code change; no new dependencies; do not weaken tests; no prompt/schema change. Scratch copies outside
the repo are fine; delete them after.

Tests (cd /Users/ryankenny/Projects/CodingHarnessv2/server, each its own foreground call):
- bun test src/http/jobsRedPartlyDone.test.ts
- V1 (rules file)
- bun test src/http/jobsRedTypecheckGate.test.ts src/http/jobsRedMatcherMessage.test.ts src/http/jobsRedEditCheck.test.ts
- GR, TC (rules file)
(If a named test file does not exist, say so and skip it.)

Return: Summary (how the tension was resolved, with evidence); Files changed (with the exact old and new sample lines);
Tests run (command, pass/fail counts); Test result (PASS/FAIL/BLOCKED); Unresolved issues.
