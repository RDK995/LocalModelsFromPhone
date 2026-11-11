TASK M63zzzzm-T2 — Tier: Mid (sonnet). Routing: tier=Mid model=sonnet reason_code=ORDINARY_IMPLEMENTATION detail="wire an existing helper into four call sites of the job runner plus one job-API test"

Goal:
Wire `setPlaywrightSpecsIgnored` (already in server/src/jobs/domTestPreload.ts, committed in T1) into server/src/jobs/jobs.ts so a TypeScript job's Playwright specs are kept out of `bun test` before each unit check and after an allowed package install, and add a NEW job-API test server/src/http/jobsPlaywrightSpecs.test.ts.

Relevant Requirements:
FR209 (1), (2), (3), (4)(e) and AC208 (a) event/feedback part, (e), (f) in /Users/ryankenny/Projects/CodingHarnessv2/.harness/requirements.md — read FR209 at lines 4054-4086 and AC208 at lines 5788-5795 yourself.

Design (decided; follow it):
1. New private method in the job runner class in jobs.ts, next to setUpDomTestPreload (~line 4312):
   `private ignorePlaywrightSpecs(job: Job, index: number, worktree: string): { files: string[]; feedback: string }`
   - Python project (`this.resolveProject(job.project)?.language === "python"`) -> `{ files: [], feedback: "" }`.
   - result = setPlaywrightSpecsIgnored(worktree). `none` -> `{ files: [], feedback: "" }`, no event.
   - `unchanged` -> `{ files: ["bunfig.toml"], feedback: "" }`, no event (bunfig.toml is the task's file, like setUpDomTestPreload pushes it on unchanged).
   - `set` -> push event `{ at: now(), kind: "playwright_specs_ignored", detail: \`task ${n}: kept ${paths.join(", ")} out of bun test; set bunfig.toml\` }` (n = index + 1), this.save(job), return `{ files: ["bunfig.toml"], feedback: \`The server kept ${paths.join(", ")} out of bun test (pathIgnorePatterns in bunfig.toml), because it imports @playwright/test and only runs under Playwright's own runner.\` }` — this exact text.
   - `not_set` -> push `{ kind: "playwright_specs_not_ignored", detail: \`task ${n}: ${reason}\` }` only if no event with that kind and detail exists yet on the job (same dedupe pattern as jest_dom_matchers_not_set at ~line 4273), save, return `{ files: [], feedback: "" }`. Never blocks.
2. Call sites:
   a. `domPreloadForTest` (~line 4205): it runs before the attempt's first prompt after a reset/when a red test exists, before the red check, before the green/single finish checks and before the turn-cap finish. Call ignorePlaywrightSpecs at its start (after the Python early return, BEFORE the `!testFile` early return and the source read, so it runs even when the task has no test file or the test file does not draw a screen), and merge its files and feedback into every return value (files de-duplicated; feedback lines joined with "\n", empty parts dropped). When there is no Playwright spec, every return value must be exactly what it is today.
   b. The worker's in-turn `check` action branch (~line 3537, `parsed.action.action === "check"`): for a TypeScript project, before running the check, call ignorePlaywrightSpecs, push its files into `manifestFiles`, and when its feedback is non-empty append `\n${feedback}` to the check's feedback text. When there is no spec nothing changes.
   c. `setUpAfterInstall` (~line 4071): for language "typescript", at the end (after the existing tsconfig/happy-dom handling) call ignorePlaywrightSpecs, push its files and append `\n${feedback}` to feedback when non-empty.
   Nothing else changes: prompts, schemas, the happy-dom and jest-dom set-up and their events/texts, the unit check command, the ladder, the split, task-question handling.
3. Import `setPlaywrightSpecsIgnored` in the existing import line from "./domTestPreload" (line 20).

Acceptance Criteria:
- New job-API test server/src/http/jobsPlaywrightSpecs.test.ts, modelled on server/src/http/jobsDomTestPreload.test.ts (same harness for a scripted worker model, project registry, worktree, job API): a TypeScript job whose task writes (or whose worktree contains) `tests/e2e.spec.ts` importing `@playwright/test` (with a stub `node_modules/@playwright/test` whose import makes bun test fail, so without the fix the task's unit check fails) and the task's real code + ordinary test: the task passes its checks and is committed; the job's events include exactly one `playwright_specs_ignored` with detail `task 1: kept tests/e2e.spec.ts out of bun test; set bunfig.toml`; the committed bunfig.toml lists `tests/e2e.spec.ts` in [test] pathIgnorePatterns; and the fixed feedback line appears in a later request to the worker model (the next user message after the set-up point). If the existing harness runs unit checks with a stub runner instead of real bun, make the test exercise the real `bun test` command the project's unit check uses, or otherwise prove the check would fail without the ignore — say in Unresolved Issues how you proved it.
- A second test: a TypeScript job with no Playwright spec records neither playwright event and its bunfig.toml is not created/changed by this code.
- Existing tests pass with their assertions unchanged: src/http/jobsDomTestPreload.test.ts, jobsJestDomMatchers.test.ts, jobsJestDomTypes.test.ts, jobsFreshRetryTestSetup.test.ts, jobsPackagesRestore.test.ts, src/jobs/domTestPreload.test.ts, src/jobs/playwrightSpecs.test.ts.

Relevant Files:
- /Users/ryankenny/Projects/CodingHarnessv2/server/src/jobs/jobs.ts (call sites above; read the surrounding code in full)
- /Users/ryankenny/Projects/CodingHarnessv2/server/src/jobs/domTestPreload.ts (setPlaywrightSpecsIgnored, PlaywrightIgnoreResult at the end of the file)
- /Users/ryankenny/Projects/CodingHarnessv2/server/src/http/jobsDomTestPreload.test.ts (pattern for the new job-API test; do NOT edit)

Files Allowed To Change:
- server/src/jobs/jobs.ts
- server/src/http/jobsPlaywrightSpecs.test.ts (new)

Constraints:
- Follow existing repository patterns (FR209 comments like the FR184/FR203 ones).
- Do not change unrelated behaviour. Do not introduce dependencies.
- Do not weaken tests; do not edit any existing test file.
- Session hard rules: read /Users/ryankenny/Projects/CodingHarnessv2/.harness/tasks/_M63zzzzm-rules.txt and obey every line.

Tests:
cd /Users/ryankenny/Projects/CodingHarnessv2/server && bun test src/http/jobsPlaywrightSpecs.test.ts src/http/jobsDomTestPreload.test.ts src/http/jobsJestDomMatchers.test.ts src/http/jobsJestDomTypes.test.ts && bun test src/http/jobsFreshRetryTestSetup.test.ts src/http/jobsPackagesRestore.test.ts src/jobs/domTestPreload.test.ts src/jobs/playwrightSpecs.test.ts && bun run typecheck

Return:
- Summary
- Files changed
- Tests run
- Test result
- Unresolved issues
