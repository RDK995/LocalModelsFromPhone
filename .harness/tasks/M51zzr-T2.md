TASK M51zzr-T2 — trimmed failure output keeps the assertion's actual and expected values

Routing: tier Mid, model sonnet, reason_code ORDINARY_IMPLEMENTATION, detail: regex/line-selection change in a pure function used by every check, plus fixture tests and one API test; must not disturb existing trim behaviour.

Goal:
Make trimFailureOutput (server/src/jobs/trimOutput.ts) keep an assertion's actual and expected value lines (node's assert diff and pytest's assertion values) within the existing MAX_TRIMMED_CHARS = 2000 cap, and prove it with trimOutput tests over M51zzi try 7 job 02's recorded failure and an API test of the next worker message.

Background (why):
FR69 says the trimmed output keeps "the failing assertion, including its actual and expected values". In M51zzi try 7 job 02 the trim kept node's header lines but dropped the value lines, because a bare `+ 'Hello, Dr Ada!'` line matches none of the FAILURE keywords (trimOutput.ts:27-28). What the record kept (trimmed, .harness/evidence/M51zzi/try7/records/02-ts-greet-title.json, checks[] entry at 2026-10-23T05:39:08.290Z, check "scenarios", command `bun run scenarios --name ^new$ --name ^keeps working without title$`, exit 1):

```
Failed scenarios:
  1) keeps working without title # features/job-2d30bae4-9939-493c-9b6f-487f9ad21cbf.feature:10
       Then greet returns "Hello, Ada!" # features/steps/job-2d30bae4-9939-493c-9b6f-487f9ad21cbf.steps.ts:46
           AssertionError [ERR_ASSERTION]: Expected values to be strictly equal:
           + actual - expected
               + expected - actual
2 scenarios (1 passed, 1 failed)
7 steps (6 passed, 1 failed)
error: "cucumber-js" exited with code 1
error: script "scenarios" exited with code 1
```
The raw output is not stored (only the trimmed form). The dropped lines were node's value lines `+ 'Hello, Dr Ada!'` and `- 'Hello, Ada!'` (diagnosis.md:45-53), plus cucumber-js's indented stack frames and blank lines.

Relevant Requirements:
- .harness/requirements.md FR69 (line 694 onward) and AC78 (lines 1468-1476).

Acceptance Criteria (M51zzr-AC2):
- A trimOutput test reconstructs the RAW cucumber-js output of that failure as the fixture: the recorded lines above, with node's real assertion-diff block in its real shape. Get the real shape by running, e.g., `cd server && bun -e 'import assert from "node:assert/strict"; try { assert.equal("Hello, Dr Ada!", "Hello, Ada!") } catch (e) { console.log(e.message) }'` (and with node if available) and indent it as cucumber does under the step line, including blank lines and some `at ...` frames (node_modules / internal frames and one in the steps file). Note the double header seen in the record ("+ actual - expected" then "+ expected - actual") and keep it in the fixture. Write in a comment where each part came from.
- trimFailureOutput on that fixture keeps the lines `+ 'Hello, Dr Ada!'` and `- 'Hello, Ada!'` (as they appear, indented), still keeps the scenario header, the failing step line and the AssertionError line, still drops node_modules/internal frames, and the result is <= MAX_TRIMMED_CHARS.
- A pytest equivalent: a realistic pytest failure (e.g. `assert shout("Ada") == "HELLO, ADA!"` failing with its `E       AssertionError: assert 'Hello, Ada!' == 'HELLO, ADA!'` and `E         - HELLO, ADA!` / `E         + Hello, Ada!` lines, generate the real shape with `uv run --with pytest pytest` in a temp dir under the scratch area if practical, otherwise copy pytest's documented format) keeps the actual and expected value lines; and a behave assertion failure (`Assertion Failed: expected 'X', got 'Y'`) keeps its values. If these are already kept today, the tests still go in (they pin the behaviour).
- Within the cap: a test where a long output (well over 2000 chars of kept lines before the value lines, e.g. many passing-scenario noise lines matching the old keywords, or a long diff) still yields <= MAX_TRIMMED_CHARS; and value lines that directly follow the assertion header are not pushed out by later noise — prefer keeping the assertion block intact (choose a simple, documented rule; e.g. keep the `+ ` / `- ` / ` ` diff lines that follow a node "Expected values ..." / "+ actual - expected" header until the next blank-then-non-diff line or frame, capped in count). Update the doc comment at the top of trimOutput.ts to describe the new rule (M51zzr).
- Do not let the new rule keep arbitrary `- ` / `+ ` lines elsewhere (e.g. ruff/gherkin/markdown list lines, cucumber "- Given ..." skipped-step lines must still be dropped as today) — an existing-tests run proves this.
- Through the server API with a scripted fake Ollama: after a task's scenario check fails with output containing such a node assertion diff, the next worker message (the retry request the fake Ollama receives) carries the `+ 'Hello, Dr Ada!'` / `- 'Hello, Ada!'` lines. Find the precedent for "a failed scenario check is sent back to the worker" (M51zf; grep server/src/http/*.test.ts for 'M51zf' or 'scenario check' / trimFailureOutput users: jobs.ts:2045-2315, taskChecks.ts:214,249) and follow how those tests make the scenarios command produce chosen output.
- All existing tests in server/src/jobs/trimOutput.test.ts pass UNCHANGED (add new tests in the same file or a new file; do not modify existing ones).

Relevant Files:
- server/src/jobs/trimOutput.ts (94 lines), server/src/jobs/trimOutput.test.ts (344 lines)
- server/src/jobs/taskChecks.ts, server/src/jobs/jobs.ts (callers)
- .harness/evidence/M51zzi/try7/records/02-ts-greet-title.json (read-only), .harness/evidence/M51zzi/try7/diagnosis.md lines 38-56 (read-only)

Files Allowed To Change:
- server/src/jobs/trimOutput.ts
- server/src/jobs/trimOutput.test.ts (additions only)
- server/src/http/jobsTrimValues.test.ts (new)
- .harness/evidence/M51zzr-T2-worker.log

Constraints:
- Follow existing repository patterns. Do not change unrelated behaviour. Keep trimFailureOutput's signature and MAX_TRIMMED_CHARS = 2000.
- Do not introduce dependencies (no new package.json entries). Do not weaken or edit existing tests.
- Red -> Green -> Refactor (read /Users/ryankenny/Tools/AgenticCodingHarness/skills/implement/references/engineering-practices.md).
- Another worker is concurrently editing server/src/jobs/stepDefinitions.ts in the same tree: do not touch it.
- Never run the full server suite (~16 min, over the shell cap). Never run anything in the background. No live Mac job, no server restart, do not modify .harness/evidence/M51zzi/.
- Commit nothing; do not stash/reset/checkout. The orchestrator commits.

Tests:
cd /Users/ryankenny/Projects/CodingHarnessv2/server && bun test src/jobs/trimOutput.test.ts src/http/jobsTrimValues.test.ts src/jobs/stepFileChecks.test.ts src/jobs/taskChecks.test.ts && bun run typecheck

Return:
- Summary
- Files changed
- Tests run
- Test result
- Unresolved issues
