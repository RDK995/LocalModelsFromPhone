TASK M51zzt-T2 — known-trap check, trap (4): module-level state a step changes and nothing resets per scenario

Routing: tier Mid, model sonnet, reason_code ORDINARY_IMPLEMENTATION, detail: extends T1's pure module with source reading of two languages without a parser; conservative-by-default (no false refusal) is the main risk.

Goal:
Add FR88 trap (4) to server/src/jobs/stepTraps.ts (created in M51zzt-T1; read it first and extend `findStepTraps` / `stepTrapReason`, do not restructure the T1 call site in jobs.ts): state kept at module level in a new step-definition file that a step function changes and that is not reset for each scenario. Prove through the server API with a scripted fake Ollama.

Relevant Requirements:
- .harness/requirements.md FR88 (lines 886-901), FR67 (606-674), AC79 (1524-1528).

Acceptance Criteria:
- M51zzt-AC3 (this task's part, trap (4) only): in both behave and cucumber-js, trap (4), state kept at module level that a step changes and that no `Before` hook or `before_scenario` resets for each scenario, goes back to the model with a plain-words reason naming the file, step and trap and uses one FR67 attempt; a correct step file of the same shape (state reset per scenario) passes untouched.

Design:
- TypeScript: a top-level `let`/`var` binding (not `const`) in the step file that is assigned (`x = `, `x += `, `x++`, etc.) inside a Given/When/Then callback and is not reassigned inside a `Before(...)` hook in the same file (a `BeforeAll` reset runs once, not per scenario, so it does not count). Also a top-level `const` array/Map/Set/object literal mutated in a step (`.push(`, `.set(`, `.add(`, `[k] =`, `.x =`) and not cleared/reassigned in a `Before`. Keep it to these shapes; anything else is left alone.
- Python behave: a module-level name assigned at top level (`result = None`, `items = []`, `state = {}`) and changed in a step function via `global name` + assignment, or mutated (`.append(`, `.update(`, `[k] =`, `.add(`) in a step function, while no `before_scenario` in the same file resets it and — since behave hooks live in features/environment.py — no reset of that name appears in the project's features/environment.py if the caller can provide it (accept an optional `environmentText?: string` input; when absent, a Python trap (4) needs certainty that no reset exists, so only flag when environmentText is provided OR the step file itself defines no hooks and the name is local to it… choose the conservative option and document it in a comment). Writes to `context.*` are never trap (4).
- Reason line: "trap (4): <name> is kept at module level and changed by this step, but nothing resets it before each scenario, so one scenario's value leaks into the next; keep it on context/this, or reset it in a Before hook / before_scenario".
- The step reported is the first step function that changes it.

Relevant Files:
- server/src/jobs/stepTraps.ts, server/src/jobs/stepTraps.test.ts, server/src/http/jobsStepTraps.test.ts (from T1; follow their patterns)
- server/src/jobs/jobs.ts (T1's `step_trap_check` branch; you may only change the arguments passed to findStepTraps, e.g. environmentText)
- server/src/jobs/stepDefinitions.ts (~:470-520, the server's own example step files: the TypeScript example now resets its state per scenario (M51zzr) — it must NOT be flagged)

Files Allowed To Change:
- server/src/jobs/stepTraps.ts
- server/src/jobs/stepTraps.test.ts (append)
- server/src/http/jobsStepTrapsState.test.ts (new, API tests for trap (4))
- server/src/jobs/jobs.ts (only the arguments to findStepTraps)
- server/src/http/jobsStepDefinitionReview.test.ts (ONLY the M51x-AC3 test's `bareSteps` fixture, see Amendment)

Constraints:
- Red -> Green -> Refactor; write the tests first and see them fail.
- Unit tests include: the server's own example step files from stepDefinitions.ts are not flagged; a reset in Before / before_scenario clears the trap; context/this attributes are never flagged; a dynamic/unreadable shape is left alone.
- No existing test may be edited. If an existing test fails because of this change, stop and return FAIL naming it.
- Never run the full server suite. Never run anything in the background. No live Mac job, no server restart. Do not touch .harness/evidence/.
- Commit nothing; do not stash/reset/checkout.

Tests:
cd /Users/ryankenny/Projects/CodingHarnessv2/server && bun test src/jobs/stepTraps.test.ts src/http/jobsStepTrapsState.test.ts src/http/jobsStepTraps.test.ts && bun run typecheck
No-false-refusal check (separately, foreground, each under 10 minutes): bun test src/http/jobsRedGate.test.ts src/http/jobsRedGateLabels.test.ts src/http/jobsStepGuidance.test.ts src/http/jobsStepFileChecks.test.ts ; then bun test src/http/jobsRedGatePython.test.ts src/http/jobsStepDefinitionReview.test.ts src/http/jobsStepDefinitionReviewPython.test.ts

Return:
- Summary
- Files changed
- Tests run
- Test result
- Unresolved issues

Amendment (orchestrator, 2026-10-24, after attempt 3):
Attempt 3 implemented trap (4) (work left in the tree, uncommitted) and stopped because the existing test src/http/jobsStepDefinitionReview.test.ts "M51x-AC3: a project with no existing step-definition files still gets its review..." fails: its `bareSteps` fixture keeps `let greeting = ""` at module level, assigned in the Given and When, with no Before reset - trap (4). That test asserts this step file reaches the step-definition review and passes on attempt 1, which is behaviour FR88 replaces, so the standing OK (requirements Decisions, "Owner-approved edits to existing tests") covers one minimal edit: in that fixture only, add a per-scenario reset (import `Before` alongside Given/Then/When and add `Before(() => {\n  greeting = "";\n});` after the `let greeting` line). Change nothing else in that file; keep every assertion. The fixture's step file then still contains the THEN_LINE marker the test checks. Re-run the packet Tests and all no-false-refusal groups. Describe the edit exactly in your return.
