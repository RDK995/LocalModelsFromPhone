TASK — M51zzv T1

Tier: Mid (model sonnet). Routing: reason_code ORDINARY_IMPLEMENTATION — shared job-loop code in server/src/jobs/jobs.ts plus an API-level test; not mechanical.

Goal:
One shared failing-scenario parser reads both behave's and cucumber-js's failure output, and every rule that needs "which scenario failed" uses it: FR71's same-scenario-across-tasks stop, FR67's locked-check send-back, and the task failure record. Proven by parser unit tests over recorded outputs and by an API test showing FR71's same-scenario stop fires for a TypeScript job whose tasks have several scenarios each.

Relevant Requirements:
- FR71 (amended 2026-10-24, audit finding 4): .harness/requirements.md lines 727-743. Key text: '"Which scenario failed" is read by one shared parser for every rule that uses it (FR71's same-scenario-across-tasks stop, FR67's locked-check send-back, the task failure record), and it reads both behave's and cucumber-js's failure formats, so the same-scenario stop works for TypeScript jobs too.'
- FR67 locked-check send-back: .harness/requirements.md lines 606-684 (read only if needed).
- AC80 (b): .harness/requirements.md lines 1529-1536.

Acceptance Criteria:
- M51zzv-AC1: automated tests show the one shared failing-scenario parser returns the failing scenario names from recorded cucumber-js output (including multi-scenario TypeScript failures) and from behave output, and every rule that uses it (FR71's same-scenario-across-tasks stop, FR67's locked-check send-back, the task failure record) uses that parser.
- M51zzv-AC2: Through the server API with a scripted fake Ollama, run without the live Mac: FR71's same-scenario-across-tasks stop fires for a TypeScript job whose tasks fail on the same approved scenario, as it already does for a Python job.

What is there now (verified by the orchestrator at baseline 27e8b99):
- server/src/jobs/taskChecks.ts:88-105 `failingScenarios(output, names)`. Its cucumber-js regex expects `1) Scenario: <name> # file:line`, but real cucumber-js prints `1) <name> # features/x.feature:3` (no "Scenario:" keyword) under "Failed scenarios:". So for a TypeScript task with more than one scenario it returns [] (the single-scenario fallback hides the bug when a task has exactly one scenario). Called at taskChecks.ts:217, producing `failing_scenarios`, which jobs.ts maps to `AttemptFailure.scenarios` (jobs.ts:228-235, ~2642) — that is the task failure record.
- server/src/jobs/jobs.ts:276-290: `sameLockedScenario` (FR67 locked-check send-back rung) uses a second, private parser `failedScenarioNames` with its own cucumber-js regex. That duplicate must go: the send-back must use the shared parser.
- FR71 same-scenario stop: jobs.ts:2044-2082 (SAME_SCENARIO_TASKS = 3 at jobs.ts:137-138); it reads the failure's scenario names (the record field above).
- Recorded outputs to use as fixtures: cucumber-js samples in server/src/jobs/trimOutput.test.ts (~46-57 and CUCUMBER_REAL ~150-160); real records with cucumber-js "N) <name> # file:line" lines in .harness/evidence/M51zzi/try7/diagnosis.md, .harness/evidence/M51/run6/record-findings.md, .harness/evidence/M51/run8-diagnosis/b-step-definitions.md; behave "Failing scenarios:" in .harness/evidence/M51-T6-verifier.log, .harness/evidence/M51zr/try2/records/06-py-greet-default.json. Copy excerpts verbatim into the test (do not reference .harness files from tests).
- Existing API test pattern: server/src/http/jobsLadder.test.ts (describe at ~135, TypeScript project setup at ~136, "the same scenario failing in three different tasks makes the job stuck at once" at ~309). Its tasks each have one scenario, so the fallback makes it pass; your new test must use tasks with at least two scenarios each so it fails at baseline.

Required design:
- Keep one exported parser (you may keep it in taskChecks.ts or move it to a new server/src/jobs/failingScenarios.ts; keep the export name `failingScenarios` either way). It reads: cucumber-js `N) <name> # <file>:<line>` lines (with or without a `Scenario:` / `Scenario Outline:` keyword), and behave's `Failing scenarios:` block. Same contract as now: only names among `names` count; single-scenario fallback kept.
- Delete `failedScenarioNames` in jobs.ts; `sameLockedScenario` uses the stored `failure.scenarios`, falling back to the shared `failingScenarios(failure.output, names)` when empty. No other copy of a scenario-name regex may remain in jobs.ts.
- Update the doc comment to the true cucumber-js format.

Relevant Files:
- server/src/jobs/taskChecks.ts, server/src/jobs/jobs.ts, server/src/jobs/taskChecks.test.ts, server/src/http/jobsLadder.test.ts (pattern only), server/src/jobs/trimOutput.test.ts (fixtures only)

Files Allowed To Change:
- server/src/jobs/taskChecks.ts
- server/src/jobs/jobs.ts (only the parser wiring described above)
- server/src/jobs/failingScenarios.ts (new, optional)
- server/src/jobs/failingScenarios.test.ts (new: parser unit tests)
- server/src/http/jobsSameScenarioTs.test.ts (new: AC2 API test)

Constraints:
- Red first: write the new unit tests and the API test, run them and see them fail at baseline for the right reason, then fix.
- Follow existing repository patterns (copy the jobsLadder.test.ts server/fake-Ollama harness).
- Do not change unrelated behaviour. Do not introduce dependencies. Do not weaken or edit any existing test (none should need editing; if one does, stop and report it under Unresolved issues instead).
- The full server suite takes ~16 min, over the shell's 10-min cap: never run plain `bun test` with no files, never run anything in the background.
- Do not touch reports/ or research_notes/ (owner's untracked files). Do not commit; do not git stash.

Tests (from server/, foreground):
cd /Users/ryankenny/Projects/CodingHarnessv2/server && bun test src/jobs/failingScenarios.test.ts src/jobs/taskChecks.test.ts src/http/jobsSameScenarioTs.test.ts src/http/jobsLadder.test.ts src/http/jobsLockedCheckSendBack.test.ts src/http/jobsLockedCheckReplay02.test.ts src/http/jobsLockedCheckReplay05.test.ts && bun run typecheck

Return:
- Summary (include the red-run evidence: which new tests failed at baseline and with what message)
- Files changed
- Tests run
- Test result
- Unresolved issues
