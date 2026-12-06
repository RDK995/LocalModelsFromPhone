TASK

Tier: Mid (sonnet). Routing: tier Mid, model sonnet, reason_code ORDINARY_IMPLEMENTATION, detail "new pure red-content step with fixture tests, plus event/feedback wiring through taskRedGreen.ts and jobs.ts".

Goal:
At the red stage, a test that names a task file with the wrong JS/TS file ending (e.g. `./src/app.js` when the task file is `src/app.ts`) is rewritten to the task file by a new pure step in `redContentCheck`, reported in a new `endingsCorrected` result field, recorded as a `red_test_paths_corrected` event with its own detail and told to the worker in a feedback line. Two or more candidate task files turn the test down with a plain reason.

Relevant Requirements:
- FR200 (1), (3), (4) and AC199 (a), (b): /Users/ryankenny/Projects/CodingHarnessv2/.harness/requirements.md lines 3713-3754 (FR200) and 5383-5392 (AC199). Read them.

Acceptance Criteria:
- (AC1) The fixture server/fixtures/red-tests/tests/2026-11-10T22-54-57-027Z-xpsbb1__920e21e8__t0-a1.json (fields `text`, `test_file`, `task_files`, `files`) run through `redContentCheck` with testFile "index.test.ts", task files index.html, src/styles.css, src/app.ts and `exists` true only for the fixture's `files` list gives `reason === null`, a `source` containing `src="./src/app.ts"` (and no longer `src="./src/app.js"`), `endingsCorrected` equal to `[{ before: "./src/app.js", after: "./src/app.ts" }]`, and `pathsCorrected` undefined.
- (AC2) The ending step leaves alone: a path that exists (exists() true), a path that is itself a task file, and a path that appears only in a comment (use the existing `codeOnly` helper - find it with `grep -rn "function codeOnly\|function projectPath" server/src/jobs`). It matches only when both endings are in `.ts .tsx .js .jsx .mjs .cjs` and the folder and base name are identical (e.g. `./src/app.css` vs task `src/app.ts` is NOT rewritten; `./lib/app.js` vs `src/app.ts` is NOT rewritten). With task files `src/app.ts` and `src/app.tsx` and a test naming `./src/app.js`, nothing is rewritten and `reason` is a plain sentence naming the path `./src/app.js` and both candidates. The rewrite keeps the literal's own `./` prefix (or its absence) and the surrounding text (inside `src="..."` etc.). Paths are compared through the existing `projectPath` tidier.
- `endingsCorrected` is absent (undefined) when nothing was rewritten. The step runs after `correctClimbingPaths` and before the other content checks. `pathsCorrected`, `correctClimbingPaths`, `pathsCorrectedDetail` and `pathsCorrectedFeedback` (server/src/jobs/redCrash.ts) are unchanged.
- (AC2, red stage) `endingsCorrected` is carried through `server/src/jobs/taskRedGreen.ts` (beside `pathsCorrected`, ~lines 57, 98-105) and jobs.ts's red result; jobs.ts `checkRed` (~line 4008) pushes a separate `red_test_paths_corrected` event whose detail is exactly e.g. `task 1: index.test.ts: ./src/app.js -> ./src/app.ts (the file ending did not match the task file src/app.ts)` (several corrections joined with "; " in the same style as pathsCorrectedDetail); the red-passed feedback (~jobs.ts line 3549) gets an extra line, e.g. `The server changed index.test.ts: ./src/app.js now reads ./src/app.ts, because the task's file is src/app.ts.` Put the two new text functions (e.g. `endingsCorrectedDetail`, `endingsCorrectedFeedback`) in the new module, not in redCrash.ts.
- New tests: server/src/jobs/redEndings.test.ts (unit: AC1 fixture case and every AC2 case above, including that the climbing texts from redCrash.ts are unchanged for a known input), and a job-API test server/src/http/jobsRedEndings.test.ts modelled on server/src/http/jobsRedClimbingPaths.test.ts (fake model writes a red test naming `./src/app.js` for task file `src/app.ts`; assert one red_test_paths_corrected event with the ending detail, the worker's next message carries the feedback line, and the test file in the worktree reads `./src/app.ts`).
- Write the tests first and see them fail (red), then implement (green).

Relevant Files:
- server/src/jobs/redContent.ts (68 lines; the pure function)
- server/src/jobs/redPaths.ts (correctClimbingPaths - pattern for literal scanning and rewriting)
- server/src/jobs/redTestShape.ts, server/src/jobs/redCrash.ts (helpers; texts must stay)
- server/src/jobs/taskRedGreen.ts (~57, ~98-105)
- server/src/jobs/jobs.ts (~3549 red feedback, ~3971-4027 checkRed, the RedResult type)
- server/src/jobs/redClimbingPaths.test.ts, server/src/http/jobsRedClimbingPaths.test.ts (test patterns)
- server/fixtures/red-tests/tests/2026-11-10T22-54-57-027Z-xpsbb1__920e21e8__t0-a1.json

Files Allowed To Change:
- server/src/jobs/redEndings.ts (new)
- server/src/jobs/redEndings.test.ts (new)
- server/src/http/jobsRedEndings.test.ts (new)
- server/src/jobs/redContent.ts
- server/src/jobs/taskRedGreen.ts
- server/src/jobs/jobs.ts (only the red result type, checkRed's event push, and the red-passed feedback line)

Constraints:
- Follow existing repository patterns. Do not change unrelated behaviour. No new dependencies.
- Do not weaken tests: do not change or remove any existing expect line in any existing test file. Do not edit existing test files at all.
- No prompt or schema text changes.
- No git commands that change anything (no add, commit, stash, checkout, reset, restore, clean). Never discard uncommitted work; untracked files you did not create (e.g. server/src/jobs/orkerTurn.ts, server/scripts/e2e-runner-package.test.ts) and changes under .harness/ are not yours - leave them.
- Never push; never contact 127.0.0.1:7789 (the owner's real server); never use launchctl; never copy tokens anywhere.
- Run tests only in the foreground, at most ~8 files per bun test run; never the full suite; never background a command; no sleep/poll loops.
- Another worker may edit .harness/milestones.md at the same time; do not touch .harness/.

Tests:
cd /Users/ryankenny/Projects/CodingHarnessv2/server && bun test src/jobs/redEndings.test.ts src/http/jobsRedEndings.test.ts src/jobs/redContent.test.ts src/jobs/redContentBareName.test.ts src/jobs/redClimbingPaths.test.ts src/jobs/redPathsDetail.test.ts src/jobs/redOutOfTaskCertain.test.ts src/jobs/redTestShapeRootSlash.test.ts && bun test src/jobs/taskRedGreenClimbing.test.ts src/http/jobsRedClimbingPaths.test.ts src/http/jobsRedGreen.test.ts src/jobs/redReplay.test.ts src/jobs/redReplayCertain.test.ts src/jobs/planReplay.test.ts && bun run typecheck

Return:
- Summary
- Files changed
- Tests run
- Test result (pass/fail counts per run)
- Unresolved issues
