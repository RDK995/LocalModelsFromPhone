TASK M51zzq-T4 — close the test gaps for the locked-check send-back (AC2 chain, AC4 non-firing)

Tier: Mid (sonnet). Routing: ORDINARY_IMPLEMENTATION — new API tests with the existing scripted fake-Ollama fixtures; behaviour is already built (T1, commit dee35a4).

Goal:
Add tests to server/src/http/jobsLockedCheckSendBack.test.ts that prove the parts of M51zzq-AC2 and M51zzq-AC4 the current tests do not exercise.

Relevant Requirements:
- .harness/requirements.md FR67 "A locked check that keeps failing goes back" (~lines 647-665), FR71 (~710-720), AC77 (~1443-1459).
- M51zzq-AC2: "the rewrite passes the full FR67 chain again (FR79 lint and typecheck, FR78 step-definition review, the TypeScript extra-parameter refusal, the red gate running against the job's starting commit) with a fresh 4 attempts ..."
- M51zzq-AC4: "... the send-back does not fire on a lint, typecheck or unit-test failure, or when the retry and the fresh retry fail on different scenarios."

What is already covered (do not duplicate): server/src/http/jobsLockedCheckSendBack.test.ts — AC1..AC3 main test (fixture sets stepDefinitionReview: false), budget test, typecheck-on-attempt-2 non-firing, different-scenarios non-firing, cap spent after 2, shared cap. Read the file in full first.

Acceptance Criteria (add tests; each through the server API with the scripted fake Ollama):
1. FR78 step-definition review runs during the rewrite: with step-definition review ON for the job, a rewrite reply that the review rejects uses one of the rewrite's 4 attempts (the review request is seen, the rejection reason appears in the next writer request), and an accepted rewrite then freezes. Follow how existing FR78 tests drive the review (find them, e.g. grep stepDefinitionReview / step_definition_review in server/src/http/*.test.ts).
2. The TypeScript extra-parameter refusal applies during the rewrite: a rewrite reply whose Then step function has an extra parameter (the cucumber callback case; see the existing tests for that refusal, AC67 / M51zzd, e.g. grep "extra param" or "callback" in server/src/http/*.test.ts) is refused, using one attempt, with the refusal reason in the next writer request.
3. Non-firing on lint: attempt 2 (or 3) failing the lint check instead of the scenario check -> no step_definitions_sent_back; the ladder goes on as before (split or split skipped).
4. Non-firing on unit test: attempt 2 (or 3) failing the unit-test check instead of the scenario check -> no step_definitions_sent_back.
5. Non-firing when attempt 3 (not attempt 2) is the non-scenario failure (e.g. typecheck on attempt 3 while attempt 2 failed the scenario) -> no step_definitions_sent_back.
Tests 3-5 may be one parametrised test or separate tests. Technique tip from T1: a reply can be a function that writes a file into the job worktree before returning a finish (see the M45 test in server/src/http/jobsLadder.test.ts around lines 140-160) when the per-attempt turn cap is 1.

If a test reveals that production behaviour does not meet the requirement, do NOT change production code: keep the failing test out, describe the evidence under Unresolved issues and return FAIL.

Files Allowed To Change:
- server/src/http/jobsLockedCheckSendBack.test.ts (add tests only; do not change or remove existing tests in it)
- .harness/evidence/M51zzq-T4-worker.log

Constraints:
- Follow existing patterns. No dependencies. Do not edit any other test or production file.
- Never run the full server suite; never background anything. No live Mac job, no server restart. Do not touch .harness/evidence/M51zzi/. Commit nothing.
- Another worker is concurrently adding server/src/http/jobsLockedCheckReplay02.test.ts and jobsLockedCheckReplay05.test.ts; do not touch them.

Tests:
cd /Users/ryankenny/Projects/CodingHarnessv2/server && bun test src/http/jobsLockedCheckSendBack.test.ts && bun run typecheck

Return:
- Summary
- Files changed
- Tests run
- Test result
- Unresolved issues
