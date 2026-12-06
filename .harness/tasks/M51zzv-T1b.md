TASK — M51zzv T1b

Tier: Cheap (model haiku). Routing: reason_code BOUNDED_LOW_RISK — tests added from stated recorded inputs to an existing parser; one test file.

Goal:
Add parser unit tests in server/src/jobs/failingScenarios.test.ts whose inputs are copied VERBATIM from output recorded in the repository (real cucumber-js and behave runs), so M51zzv-AC1's "from recorded cucumber-js output (including multi-scenario TypeScript failures) and from behave output" is met by recorded text, not hand-written text. Keep the existing 6 tests unchanged.

Relevant Requirements:
- FR71 (amended 2026-10-24): .harness/requirements.md lines 727-743 — the shared parser reads behave's and cucumber-js's failure formats.

Acceptance Criteria:
- M51zzv-AC1: automated tests show the one shared failing-scenario parser returns the failing scenario names from recorded cucumber-js output (including multi-scenario TypeScript failures) and from behave output, and every rule that uses it (...) uses that parser.

Where the recorded outputs are (found by the verifier of T1):
- cucumber-js: .harness/evidence/M51zzi/try7/diagnosis.md (~line 42: "1) keeps working without title # features/job-2d30bae4-....feature:10"); .harness/evidence/M51/run6/record-findings.md (~line 94); also search .harness/evidence/** (grep -rn 'Failed scenarios:' and '^ *2) ' near it) for a recorded cucumber-js run listing two or more failed scenarios — that is the multi-scenario TypeScript case. Records in .json files are JSON-escaped: decode the string (\n, \") before copying, so the test input is the text the runner printed.
- behave: .harness/evidence/M51zzi/try8/jobs-before.json (a "Failing scenarios:\n  features/job-5fccc618-....feature:3  new_loud_greeting\n  features/...:15 ..." block) and .harness/evidence/M51zzi/try7/records/05-py-greet-shout.json.
- Also a recorded behave form with "Failing scenarios:" followed directly by the summary and no entry lines (.harness/evidence/M51-T6-verifier.log ~line 32): add a test showing the parser returns [] for it when the task has two or more scenarios (it names none).

Rules for each new test:
- Copy a contiguous excerpt (at least the "Failed scenarios:"/"Failing scenarios:" block and its summary lines) verbatim, as a string constant, with a comment naming the source file and line. Do not read .harness files at test runtime.
- `names` = the scenario names of that job's task as they appear in the record (at least two names per test, so the single-scenario fallback cannot make it pass); expect exactly the failing ones, in `names` order.
- If no recorded cucumber-js output with two or more failed scenarios exists anywhere in the repo, say so under Unresolved issues (do not invent one), and use a recorded one-failure excerpt with two task names instead.

Relevant Files:
- server/src/jobs/failingScenarios.ts (read only), server/src/jobs/failingScenarios.test.ts

Files Allowed To Change:
- server/src/jobs/failingScenarios.test.ts

Constraints:
- Follow the existing test style in that file. Do not change failingScenarios.ts. If a recorded excerpt is not parsed correctly by the parser, do NOT change the parser or the expectation to make it pass — report the excerpt, the expected and actual result under Unresolved issues and return FAIL.
- Do not weaken tests. Never run `bun test` with no files; foreground only. Do not touch reports/ or research_notes/. Do not commit; do not git stash.

Tests (from server/, foreground):
cd /Users/ryankenny/Projects/CodingHarnessv2/server && bun test src/jobs/failingScenarios.test.ts

Return:
- Summary (each new test: source file:line of its excerpt, names, expected result)
- Files changed
- Tests run
- Test result
- Unresolved issues
