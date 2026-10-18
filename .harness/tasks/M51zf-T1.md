TASK  M51zf-T1 — trimmed failure output keeps the failing scenario's `Scenario:` line and the failing step line (plus behave's captured output for that step) for behave and cucumber-js

Routing: tier Mid, model sonnet, reason_code ORDINARY_IMPLEMENTATION, detail "change to a pure trimming function with a lookback/lookahead rule over two runners' real output formats, plus unit tests and one API test through the scripted fake Ollama; real behave/cucumber output has to be captured to build faithful fixtures".

Goal:
1. server/src/jobs/trimOutput.ts `trimFailureOutput(raw, taskFiles)`: extend the line-by-line rule so that, in addition to what is kept today, it keeps:
   a. the failing scenario's header line: a line matching (after optional leading whitespace and an optional cucumber-js failure index like `1) `) `Scenario:` or `Scenario Outline:` (also behave's `Scenario Template:` / `Example:` keyword is fine to include) — kept only when the scenario it opens contains a failure (a line the existing FAILURE rule keeps, or a step marked failed as in b). A passing scenario's header is still dropped.
   b. the failing step line: a step line (after optional whitespace and an optional status marker such as cucumber-js `✖`/`✔`/`-`/`?`, the keyword `Given`, `When`, `Then`, `And`, `But` or `*`) that is the failing step — for behave, the last step line before the scenario's first failure line (behave prints the error block indented directly under the failing step); for cucumber-js, the step line marked `✖` (and, if no marker is present, the last step line before the failure line). Passing steps (`✔`, or step lines not followed by the failure) and skipped steps are still dropped.
   c. behave's captured output for that failing step: a `Captured stdout:` / `Captured stderr:` / `Captured logging:` header that follows the failing step inside the same scenario, and its following non-empty lines up to the next blank line or next step/scenario/feature line.
   Keep all kept lines in their original order, each line at most once. Everything else is unchanged: the stack-frame rule (frames kept only when they name a task file), the FAILURE rule, dropping banners/progress/passing lines, the MAX_TRIMMED_CHARS cap (head kept), and the fallback to the first FALLBACK_LINES non-frame lines when nothing matched. Update the file's header comment to describe the added rule. Keep the function pure and its signature unchanged (it has 8 call sites: taskChecks.ts l.214 and l.249, workerActions.ts l.160/163/228, jobs.ts l.1482/1501, packageInstall.ts, stepFileChecks.ts, taskFailFirst.ts — do not change any of them).
2. Fixtures must be REAL runner output, not invented. Produce raw failing output by actually running the tools (no model, no Mac service): behave in a scratch copy of the Python starter kit (find how the server runs the scenarios check for a Python task — taskChecks.ts around l.200-250 and the `uv run behave --name ^...$` form recorded in .harness/evidence/M51/run4/records/06-py-greet-default.json — and use the same invocation/formatter flags), with a feature whose `Then` step does `assert context.greeting == "Hello, friend!"` with NO message so behave prints `ASSERT FAILED:` with nothing after it, plus a passing scenario in the same run; and cucumber-js in a scratch copy of the TypeScript starter kit with the server's cucumber invocation, one failing and one passing scenario. Paste the captured raw output into the tests as fixture strings (trim nothing that matters). Do the scratch runs under /private/tmp or the session scratchpad, never inside the repo's fixture/kit directories.
   Run-7 job 06 context: the frozen steps set `context.name = None`, frozen `When I greet them` calls `greet(context.name)`, the worker's `greet(name='friend')` returned "Hello, None!", and trimming left the worker only "ASSERT FAILED:" lines (see the run-4 record above for the same shape: `      ASSERT FAILED:\n...Failing scenarios:\n0 features passed, 1 failed...`).

Relevant Requirements:
FR69 (.harness/requirements.md — search "Failure output is trimmed"): "Failure output is trimmed (the failing assertion, plus stack frames in the task's files)". Read for this milestone as: the failing scenario and step are part of the failing assertion's report. Milestone M51zf in .harness/milestones.md.

Acceptance Criteria:
- M51zf-AC1: Through the server API with a scripted fake Ollama, a Python job whose task's scenarios check fails at a `Then` step whose assert has no message (run 7 job 06 form, behave printing `ASSERT FAILED:` with nothing after it) sends the next worker turn a failure message that contains the failing scenario's `Scenario:` line and the failing `Then` step line as well as the assertion line.
- M51zf-AC2: In tests, trimFailureOutput keeps the failing scenario and failing step lines from behave output and from cucumber-js output, still drops stack frames that name none of the task's files and banner/progress/passing lines, still caps at MAX_TRIMMED_CHARS and still falls back to the first non-frame lines when nothing matches; the existing trimOutput tests pass unchanged.
- M51zf-AC3: `cd server && bun test && bun run typecheck` pass with no test removed or weakened.

Relevant Files:
- server/src/jobs/trimOutput.ts (35 lines; the whole rule)
- server/src/jobs/trimOutput.test.ts (116 lines; existing tests, must stay unchanged and passing)
- server/src/jobs/taskChecks.ts (l.200-250: where the scenarios/unit check output is trimmed before going back to the worker)
- server/src/http/jobsChecks.test.ts, server/src/http/jobsLadder.test.ts, server/src/http/jobsRedGatePython.test.ts, server/src/http/jobsPlanTestFile.test.ts (M51ze, a recent Python job API test with a scripted fake Ollama: fake Ollama shape, `createProject(configFile, { name: "pydemo", language: "python" })`, how a job is driven past planning into tasks). Find an existing API test in which a task's scenarios check fails and the following worker request is inspected, and copy its shape for AC1.

Files Allowed To Change:
- server/src/jobs/trimOutput.ts
- server/src/jobs/trimOutput.test.ts (ADD new tests only; existing tests unchanged)
- server/src/http/jobsFailureScenarioLines.test.ts (new)

Constraints:
- Follow existing patterns. No new dependencies. Do not weaken, delete or loosen any existing test or assertion; if an EXISTING test fails because of the new rule, do not edit it — report it under Unresolved issues (file, test name, what it expected) and return FAIL.
- Do not change MAX_TRIMMED_CHARS, FALLBACK_LINES, the FRAME or FAILURE patterns' current matches, any call site, or the starter kits (kit Then steps asserting with a message is a separate follow-up, not this task).
- No Mac model, no server restart, no live run.
- Do not use git stash; do not commit (the orchestrator commits).
- Red -> Green -> Refactor: write the failing tests first and see them fail, then implement.
- Tests to add, named with their AC ids:
  (AC2, server/src/jobs/trimOutput.test.ts) `it("M51zf-AC2: ...")` cases: real behave output (one failing scenario with message-less assert, one passing scenario) -> result contains the failing `Scenario:` line, the failing `Then` line and the `ASSERT FAILED:` line, and does NOT contain the passing scenario's header or its step lines or the passing steps of the failing scenario; behave captured stdout for the failing step is kept; real cucumber-js output -> the failing scenario line and the `✖` step line and the assertion line are kept, `✔` passing step lines and the passing scenario dropped; a stack frame naming no task file is still dropped and one naming a task file kept within this output; output longer than MAX_TRIMMED_CHARS is still capped to exactly MAX_TRIMMED_CHARS; input with no matching line still falls back to the first non-frame lines.
  (AC1, new server/src/http/jobsFailureScenarioLines.test.ts) `it("M51zf-AC1: ...")`: Python job through the server API, scripted fake Ollama; the approved/frozen scenario's `Then` step asserts with no message and the worker's scripted edit makes the scenarios check fail at that `Then` step (run 7 job 06 form — e.g. frozen step sets `context.name = None`, worker's greet returns "Hello, None!" vs expected "Hello, friend!"); assert the NEXT worker request the fake Ollama receives contains the failing scenario's `Scenario:` line, the failing `Then` step text, and `ASSERT FAILED`. The scenarios check must really run behave (as the existing Python API tests do); do not stub trimFailureOutput.

Tests:
cd /Users/ryankenny/Projects/CodingHarnessv2/server && bun test src/jobs/trimOutput.test.ts src/http/jobsFailureScenarioLines.test.ts && bun run typecheck && bun test

The full `bun test` takes about 16 minutes, over the 10-minute per-command limit. Run the focused files and typecheck first. Then run the full suite as FOREGROUND groups of explicit test files (enumerate with `cd server && find . -path ./node_modules -prune -o \( -name '*.test.ts' -o -name '*.test.tsx' -o -name '*.test.js' \) -print | sort`, split into about 7 groups of ~16 files, each `bun test <files...>` run in the foreground with a timeout under 10 minutes), never in the background. Append each group's output and exit status to .harness/evidence/M51zf-T1-worker.log, and confirm the groups together cover every enumerated file exactly once.

Return:
- Summary
- Files changed
- Tests run
- Test result
- Unresolved issues
