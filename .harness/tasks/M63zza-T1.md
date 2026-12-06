TASK

Tier: Mid (sonnet). Routing: reason_code ORDINARY_IMPLEMENTATION - change inside the task attempt loop of server/src/jobs/jobs.ts with job-level tests; not mechanical.

Goal:
In the task attempt loop of server/src/jobs/jobs.ts (red/green stages, ~lines 2820-3050):
1. Red-stage opening message (~line 2848, the `stage === "red"` branch): after the sentence "The test must fail because the code is not written yet; a test that passes now is rejected." add the sentence `When your test fails because the code is missing, send finish.` (exact text).
2. Check action (~lines 2938-2953): while `stage === "red"`, when the worker's check action runs the unit tests - either the check form with check "unit" (`parsed.action.check === "unit"`), or the command form whose command is the task's `task.unit_test_command` (compare after trimming and collapsing whitespace; also accept the command when it starts with the unit test command followed by a space, e.g. extra file arguments) - AND the run failed (`result.failed`, i.e. the command ran and exited non-zero), then:
   - the feedback keeps the command's output unchanged and has this sentence appended on a new line, exact text:
     `This is the red stage: the test failing now is what is wanted. Send {"action":"finish","summary"} to have the red stage checked and move on to the green stage, where you write the code.`
   - that turn is NOT an error turn for the loop guards: the `history.push({ action, result: feedback, error: isError })` entry for it has `error: false` (note the later line `if (outcome !== "ok") isError = true;` - make sure it does not turn it back on for this case; keep the model_calls/outcome record otherwise as today unless changing it is needed for error:false - prefer the narrowest change, e.g. a `redUnitFailure` flag that exempts the turn from isError).
   - red is still checked only on finish (do not run the red check on the check action).
3. In the green stage (or any non-red stage) a failing unit check behaves exactly as today: no red-stage note, still an error turn.
Add a short comment naming M63zza / FR147.

Relevant Requirements:
FR147 (1) and (3) in .harness/requirements.md lines ~1837-1860; AC145 (a) lines ~2995-3005. Diagnosis: .harness/evidence/e2e/2026-11-07T20-44-47-033Z-1ouptl/diagnosis.md (proposed fix part 1).

Acceptance Criteria:
- M63zza-AC1: new job test(s) in server/src/http/jobsRedGreen.test.ts (new describe or it-blocks; name each with "M63zza-AC1"), modelled on the existing red/green tests in that file (same fake Ollama replies queue, requests capture): in a red-stage attempt the worker writes a failing test, then runs the unit check - cover BOTH the `{"action":"check","check":"unit"}` form and the `{"action":"check","command":"<the task's unit_test_command>"}` form - and the next model request's last user message (the feedback) holds the red-stage "send finish" sentence above plus the test output; the turn is not counted as an error turn (show it: e.g. the job record / loop guard does not stop the job, and/or by the history/turn record the code exposes - pick something observable, e.g. three such failing unit checks in a row do not trigger the same_error guard where they would today); then a `finish` passes red and the job moves to the green stage (green opening message seen in the next request, or the red check recorded as passed). Also assert the red-stage opening message (the first worker request's user message) holds "When your test fails because the code is missing, send finish.".
- M63zza-AC2: new job test in the same file, named "M63zza-AC2": a failing unit check in the green stage gets feedback WITHOUT the red-stage sentence, and is still an error turn (e.g. three identical failing green unit checks trigger same_error / stop as today, or whatever observable the existing tests use for error turns).
- M63zza-AC4 (part): no existing expect line in any existing test file is changed or removed.

Relevant Files:
- server/src/jobs/jobs.ts (~2820-3050: opening message ~2847-2851, check action ~2938-2953, isError ~2987, history push ~3043, red finish ~3001)
- server/src/jobs/loopGuards.ts (read only; LOOP_* thresholds, TurnRecord)
- server/src/http/jobsRedGreen.test.ts (285 lines; fixtures and existing red/green tests)
- functions runCheckAction / runCommandAction (find with grep; read only)

Files Allowed To Change:
- server/src/jobs/jobs.ts
- server/src/http/jobsRedGreen.test.ts (additions only)

Tests:
cd /Users/ryankenny/Projects/CodingHarnessv2/server && bun test src/http/jobsRedGreen.test.ts && bun run typecheck

Constraints:
- Follow existing repository patterns; Red -> Green -> Refactor (write the new tests first, see them fail, then implement).
- Do not change unrelated behaviour. Do not introduce dependencies.
- Do not weaken tests. No existing expect line may change. If an existing assertion would need to change, STOP and return BLOCKED naming it.
- Another worker is concurrently editing server/src/jobs/loopGuards.ts and loopGuards.test.ts (timing-blind comparison). Do not edit those files.
- Do not touch .harness/, do not commit, never git stash/reset/restore/checkout/clean. Do not start or restart any server; never touch 127.0.0.1:7789.
- Do not run the full test suite. Run tests in the foreground only.
