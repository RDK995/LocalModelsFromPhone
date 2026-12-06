TASK  M51za-T4 — keep the remaining existing red-gate-failure tests reaching the red gate

Routing: tier Cheap, model haiku, reason_code BOUNDED_LOW_RISK, detail "same fixture change as M51za-T3 in further test files; assertions untouched".

Goal:
M51za-T2 (uncommitted in the working tree; do not change its production code) added a pre-red-gate "step matching check" (`unmatchedNewSteps` in server/src/jobs/stepDefinitions.ts, wired in server/src/jobs/jobs.ts, event kind `step_match_check`). A step-definition reply whose definitions do not match a new feature step's wording is now caught before the red gate, so the red gate does not run for that attempt. M51za-T3 already handled this in server/src/http/jobsRedGate.test.ts and jobsRedGatePython.test.ts by adding a `reachesGateUndefined` fixture that falls under the check's conservative fallback (TS: a pattern containing parentheses, e.g. `Then("something (unrelated)", ...)`; Python: a decorator whose argument is a variable, e.g. `UNRELATED = "something unrelated"` then `@then(UNRELATED)` — `use_step_matcher` does NOT work, pyright rejects it). Read those two fixtures and `unmatchedNewSteps` first.

Known failing now (pass at HEAD 780b059):
- server/src/http/jobsStepFileChecks.test.ts: "M51o-AC3: lint/typecheck and red-gate failures share one budget; the fourth failure in total makes the job stuck, with the reason recorded" and "M51o-AC3: three mixed failures and a pass on the fourth attempt locks the checks" (assertion ~line 182 expects red_gate events ["attempt 2: failed","attempt 4: failed"], gets []).

Do:
1. In jobsStepFileChecks.test.ts, give the replies these tests use to provoke a red-gate failure the same fallback form (add a new fixture rather than altering one other passing tests share, unless only these tests use it), so the red gate runs and fails as before. Assertions unchanged except a variable-name swap where a test compares to the exact reply sent.
2. Search every other test file under server/src for tests that need a step-definition reply to reach the red gate and fail there as undefined (look for red_gate event assertions, "is undefined", "undefined", `leavesUndefined`-like fixtures whose definitions do not match the feature step wording). Run each such file. Fix any that now fail in the same way, under the same rules. List every file you ran and its result.
Add a one-line comment on each new fixture saying why it uses the fallback form.

Relevant Requirements: FR69/FR70, FR79 (shared budget). Milestone M51za, AC3/AC4.

Acceptance Criteria:
- The two named M51o-AC3 tests and any others found pass with assertions unchanged (bar the reply-variable swap), still exercising a real red-gate failure.
- Supports M51za-AC4 (`cd server && bun test && bun run typecheck` pass with no test removed or weakened).

Relevant Files:
- server/src/http/jobsStepFileChecks.test.ts
- server/src/http/jobsRedGate.test.ts, server/src/http/jobsRedGatePython.test.ts (reference fixtures `reachesGateUndefined`)
- server/src/jobs/stepDefinitions.ts (read only)

Files Allowed To Change:
- server/src/http/jobsStepFileChecks.test.ts
- other test files under server/src/http/ or server/src/jobs/ ONLY where a test fails in the working tree, passes at HEAD, and the cause is the new check catching a reply meant to reach the red gate — list each with the failing test name.

Constraints:
- Do not edit production code. Do not weaken, skip or delete tests. No new dependencies. No Mac model, server restart or live run.
- Do not run the whole suite in one command (it exceeds 10 minutes); run files individually or in small groups.

Tests:
cd /Users/ryankenny/Projects/CodingHarnessv2/server && bun test src/http/jobsStepFileChecks.test.ts && bun run typecheck   (plus each other file you touched or checked)

Return:
- Summary
- Files changed
- Tests run
- Test result
- Unresolved issues
