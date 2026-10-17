TASK  M51za-T3 — keep two existing red-gate "undefined" tests reaching the red gate

Routing: tier Cheap, model haiku, reason_code BOUNDED_LOW_RISK, detail "test fixture change behind a settled interface; assertions untouched".

Goal:
Task M51za-T2 (uncommitted in the working tree; do not change its production code) added a pre-red-gate "step matching check" (`unmatchedNewSteps` in server/src/jobs/stepDefinitions.ts, wired in server/src/jobs/jobs.ts) that catches a new feature step whose wording no written definition matches, before the red gate. Two existing tests use a reply fixture `leavesUndefined` that defines "something unrelated", so the new check now catches it and the red gate never runs, and these tests fail:
- server/src/http/jobsRedGate.test.ts: "a retry succeeds: the second request carries the first attempt's gate failure" (~line 192-210; expects a red_gate event and "undefined" in the retry message; line ~202 also expects the assistant message to equal the first reply).
- server/src/http/jobsRedGatePython.test.ts: "M39-AC2: an undefined step is rejected, then a good reply is accepted" (~line 174-182; expects gate events matching /dry_run|undefined/).
These tests exist to prove the RED GATE's own undefined detection and its feedback; that path still exists for definitions the pre-gate check cannot model (its conservative fallback stays silent for: a TS pattern containing `(`, `)`, `/` or a backslash, a TS regex-literal first argument; a Python file using `use_step_matcher` or a decorator argument the extractor cannot read). Read `unmatchedNewSteps` to confirm the exact fallback conditions.

Do: add a NEW fixture in each file (e.g. `reachesGateUndefined`) — a reply whose step file still leaves the feature's new step undefined to cucumber-js / behave, but falls under the check's conservative fallback so the check stays silent and the red gate runs and reports "undefined". It must still pass the step-file checks (tidy: lint + typecheck) that run before the gate, exactly as `leavesUndefined` did. Suggested: TS `Then("something (unrelated)", ...)`; Python: whatever fallback form passes ruff/pyright (e.g. `use_step_matcher("re")` before a non-matching pattern), verify by running the test. Use the new fixture ONLY in those two failing tests (in place of `leavesUndefined` for their first reply, and update line ~202's expected assistant content to the new fixture variable accordingly, since it compares to the reply actually sent). Leave `leavesUndefined` and every other test using it unchanged. Add a one-line comment on each new fixture saying why it uses the fallback form. Do not change any other assertion.

Relevant Requirements: FR69/FR70 (red gate feedback). Milestone M51za, AC3/AC4.

Acceptance Criteria:
- Both named tests pass with their assertions unchanged (other than the line-~202 variable name swap), and still exercise a real red_gate "undefined" failure fed back to the writer.
- M51za-AC4 part: `cd server && bun test` for these files passes; typecheck passes.

Relevant Files:
- server/src/http/jobsRedGate.test.ts, server/src/http/jobsRedGatePython.test.ts
- server/src/jobs/stepDefinitions.ts (read only: unmatchedNewSteps fallback rules)

Files Allowed To Change:
- server/src/http/jobsRedGate.test.ts
- server/src/http/jobsRedGatePython.test.ts

Constraints:
- Follow existing repository patterns. Do not weaken, skip or delete tests. Do not edit production code. No new dependencies. No Mac model, no server restart, no live run.

Tests:
cd /Users/ryankenny/Projects/CodingHarnessv2/server && bun test src/http/jobsRedGate.test.ts src/http/jobsRedGatePython.test.ts src/jobs/stepDefinitions.test.ts && bun run typecheck

Return:
- Summary
- Files changed
- Tests run
- Test result
- Unresolved issues
