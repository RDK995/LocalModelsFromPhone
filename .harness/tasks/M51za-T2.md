TASK  M51za-T2 — an unmatched new feature step is named to the step-definition writer before the red gate

Routing: tier Mid, model sonnet, reason_code ORDINARY_IMPLEMENTATION, detail "new check in the step-definition attempt loop for TS and Python, keyword-aware matching, API tests for both languages".

Goal:
In the step-definition attempt loop (server/src/jobs/jobs.ts, loop starts ~line 1060 `for (let attempt = 1; attempt <= MAX_STEP_DEFINITION_ATTEMPTS; ...)`, cap at jobs.ts:56 = 4), after the written step files pass `tidyAndCheckStepFiles` and BEFORE the step-definition review and the red gate (`runRedGate` ~1156), check that every NEW feature step (the ones the writer is told are "[new]", computed in server/src/jobs/stepDefinitions.ts ~452-468) is matched by a step definition in the written step files (or the pre-job library). If any is unmatched: do not run the review or the red gate for this attempt; set `previous` to a message naming each unmatched feature line exactly (keyword + text, as it appears in the feature) and listing the step expressions it was compared against (the patterns, with keyword for Python, from the files the writer just wrote); set `lastFailure = { failing_check: "red_gate", name: "step matching check" }`; push a `stepsTried` line and a job event (kind e.g. "step_match_check", detail starting `attempt <n>: failed`); then fall through to the existing cleanup so the attempt is spent exactly like a red-gate "undefined" failure. No extra attempt, no cap changed. When all new steps match, behaviour is exactly as before (review, then red gate).

Background: run 6 job 01's red gate failed 4/4 "Step ... is undefined" because the frozen feature line did not match the writer's expression; the writer never got a pointed explanation. Another task (M51za-T1) now stops `{`/`}` in new steps at proposal time; this check is the general safety net. Feedback only: NEVER escape braces or rewrite anything into the step library or feature, never suggest escaping to the writer (FR72 unchanged).

Matching rules (must never reject something cucumber-js / behave would accept — a false "unmatched" wastes an attempt):
- Put the matcher in server/src/jobs/stepDefinitions.ts next to `patternRegex` (~334), `stepIsDefined` (~357), `stepIsDefinedAs` (~363); reuse `extractStepDefinitions`/`extractStepPatterns` for the written files. Do not change the behaviour of the existing exported functions (other callers, e.g. the proposal check, rely on them).
- TypeScript (cucumber-js): any keyword's definition matches any feature step. Python (behave): a definition matches only under the step's effective keyword (And/But inherit the previous step's keyword; `@step` matches all) — follow the existing M51e handling (`stepIsDefinedAs`, comment at stepDefinitions.ts:240).
- Conservative fallback: if a written definition's pattern uses syntax the regex conversion does not model (a regex-literal definition in TS, Cucumber optional text `(...)`, alternation `a/b`, or anything unparsable), treat it as possibly matching every step, so the check stays silent and the red gate decides.
- A literal `{string}` in a feature line must NOT be matched by the expression `{string}` (cucumber does not match it either; patternRegex already requires quotes).

Relevant Requirements:
FR69/FR70 (red gate and feedback), FR71 (stuck record), FR72 (step library unchanged). Milestone M51za in .harness/milestones.md (~1300-1340).

Acceptance Criteria:
- M51za-AC3: Through the server API with a scripted fake Ollama, for a TypeScript job and for a Python job whose step-definition reply leaves a new feature step with no matching definition, the job finds this before the red gate runs, and the writer's next request names the unmatched feature line and the step expressions it was compared against; the attempt counts against the same cap as the red-gate "undefined" failure it replaces (no added attempts, no cap changed), and a reply whose definitions match all new steps goes on to the red gate as before. Nothing containing a literal brace is escaped into the step library.

Tests to add (Red first): in server/src/http/jobsRedGate.test.ts (TS) and server/src/http/jobsRedGatePython.test.ts (Python), following their existing fake-Ollama pattern (e.g. TS ~173 and Python ~174 "M39-AC2: an undefined step is rejected, then a good reply is accepted"):
- reply 1 defines a new step with different wording than the feature line -> assert the red gate did not run for attempt 1 (e.g. no `red_gate` event for attempt 1, a `step_match_check` event instead), the next step_definitions request sent to the fake Ollama contains the unmatched feature line and the written expression(s), and attempt 2 with matching definitions passes the red gate and freezes checks.
- a job whose every reply is unmatched ends stuck after exactly MAX_STEP_DEFINITION_ATTEMPTS step_definitions model calls, failing_check "red_gate".
- assert no frozen step file contains a backslash-escaped brace.
- for Python include a keyword case: a definition under @when for a feature `Then` step is reported unmatched.
Existing tests must keep passing unchanged; if an existing test's reply would now be caught by this check, report it under Unresolved issues rather than editing that test's assertions.

Relevant Files:
- server/src/jobs/jobs.ts (~1055-1210 loop; ~56 cap)
- server/src/jobs/stepDefinitions.ts (~225-370 matching helpers; ~452-506 marked steps and writer request/retry text at ~484)
- server/src/jobs/redGateTypescript.ts, server/src/jobs/redGatePython.ts (read only: how "undefined" is detected)
- server/src/http/jobsRedGate.test.ts, server/src/http/jobsRedGatePython.test.ts

Files Allowed To Change:
- server/src/jobs/jobs.ts
- server/src/jobs/stepDefinitions.ts
- server/src/jobs/stepDefinitions.test.ts (if it exists, for unit tests of the matcher)
- server/src/http/jobsRedGate.test.ts
- server/src/http/jobsRedGatePython.test.ts

Constraints:
- Follow existing repository patterns. Do not change unrelated behaviour. No new dependencies (no @cucumber/cucumber-expressions). Do not weaken or delete tests.
- Do not touch server/src/jobs/scenarios.ts or its tests (another task is changing them concurrently).
- No caps changed. No Mac model, no server restart, no live run.

Tests:
cd /Users/ryankenny/Projects/CodingHarnessv2/server && bun test src/http/jobsRedGate.test.ts src/http/jobsRedGatePython.test.ts src/jobs/stepDefinitions.test.ts && bun run typecheck
(If stepDefinitions.test.ts does not exist and you do not create it, drop it from the command.)

Return:
- Summary
- Files changed
- Tests run
- Test result
- Unresolved issues
