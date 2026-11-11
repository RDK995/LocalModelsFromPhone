TASK

Tier: Mid (sonnet). Routing: tier Mid, model sonnet, reason_code ORDINARY_IMPLEMENTATION, detail "a pure source detector/rewrite wired into the red content check like the existing path/ending corrections, proven by unit tests and the red replay".

Goal:
FR207 (2) "A synchronous React root read is wrapped in act at red": a new pure detector/rewrite, called from `redContentCheck` (server/src/jobs/redContent.ts) so the red stage and the red replay judge alike, wraps each bare React 18 root render in a JS/TS test file in `act(() => { ... });`, imports `act` from "react" once when it is not imported, records the correction on the red result like `pathsCorrected` / `endingsCorrected`, and turns the test down at red when a match cannot be rewritten with certainty.

Relevant Requirements:
- /Users/ryankenny/Projects/CodingHarnessv2/.harness/requirements.md lines 3984-4024 (FR207; read (2), (3), (4)) and lines 5711-5718 (AC206 (b), (c)).
- Behaviour, precisely:
  - New module server/src/jobs/redRootRender.ts (pure; no file system), exported e.g. `wrapRootRenders(source: string): { source: string; wrapped: string[]; uncertain: string | null }` (names up to you; follow redEndings.ts / redPaths.ts style).
  - Matches, only in a test file whose name ends .ts/.tsx/.js/.jsx/.mjs/.cjs: (i) a statement `<name>.render(<expr>);` where `<name>` was assigned from `createRoot(...)` (`const|let|var <name> = createRoot(...)`, also `ReactDOM.createRoot(...)` / `<ns>.createRoot(...)`), and (ii) a direct `createRoot(...).render(<expr>);` (same namespace forms). `<expr>` may span lines (e.g. multi-line JSX) — find the matching closing parenthesis by bracket counting that respects string/template literals; the statement ends at that `)` followed by optional whitespace and `;` (a missing `;` at end of line is also acceptable).
  - Not a match (left alone): a render already inside an `act(` call (any enclosing `act(` / `React.act(` / `await act(` whose parentheses contain the statement); a `render(` from Testing Library (not a member call on a createRoot name); a file with no `createRoot`; a non-JS/TS file.
  - Rewrite each match to `act(() => { <statement> });` preserving the statement text exactly and its leading indentation.
  - Import: when at least one match was rewritten and `act` is not already imported (any existing `import { ..., act, ... } from "react"` or `'react'`, or `import React` with uses of `React.act` — keep it simple: check for a named `act` import from react), add one line `import { act } from "react";` after the last top-level import line (or at the top when there are no imports). Never duplicate an existing act import; add it once regardless of how many renders were wrapped.
  - Uncertain: when a candidate is found but cannot be rewritten with certainty (unbalanced brackets, the statement does not end where expected, the render is part of a larger expression such as `x = root.render(...)` or `return root.render(...)`), do not rewrite anything; return a reason so redContentCheck turns the test down.
  - Fixed texts (exact):
    - feedback line: "`root.render` in React 18 is asynchronous; it was wrapped in `act(() => ...)` imported from `react`"
    - turn-down reason (interpretation of "the same fixed reason"; it must not claim a wrap happened): `Red stage: ${testFile}: \`root.render\` in React 18 is asynchronous; wrap it in \`act(() => ...)\` imported from \`react\`.`
  - Wiring in redContentCheck: run it on JS/TS test files after the file-ending correction and before the shape checks (so the shape checks see the wrapped source), set `result.source` to the wrapped source, and record `result.rootRendersWrapped = <list of wrapped statement texts or "line N" descriptors>` (new optional field on RedContentResult, absent when none). On uncertain: return `{ ...result, reason }`. It must run even when `taskFiles` is given (as at red); decide whether it also runs when taskFiles is undefined and say which in your return (keep today's behaviour for the import-repair-only path if that is simpler).
  - Wiring in taskRedGreen.ts (~102-115): include `rootRendersWrapped` in the "write the corrected source back" condition and pass it through on the result like `endingsCorrected` (add the field to the result type ~57-59).
  - Wiring in jobs.ts: (a) where the red check result's corrections are recorded (~4386-4391), push exactly one event `{ kind: "red_test_paths_corrected", detail: <task N: test file: wrapped K root render(s) in act> }` when rootRendersWrapped is non-empty (reuse the existing event kind; no new kind); (b) in the red-passed feedback (~3643) append the fixed feedback line when rootRendersWrapped is non-empty, the same way pathsCorrectedFeedback / endingsCorrectedFeedback are appended. Put helper functions (detail, feedback) in redRootRender.ts like redEndings.ts does.
  - The red replay (server/src/jobs/redReplay.ts) already calls redContentCheck; it should need no change. It must still get none wrong outside known-wrong.json.
  - Unchanged: every prompt (the feedback line is a server reply), every schema, the happy-dom/jest-dom files, everything else in redContentCheck's order and reasons.

Acceptance Criteria:
- New unit test file server/src/jobs/redRootRender.test.ts showing: (1) `const root = createRoot(div); root.render(<App />);` followed by an `innerHTML` read is wrapped to `act(() => { root.render(<App />); });` and `import { act } from "react";` added exactly once (two renders in one file -> still one import); (2) a chained `createRoot(div).render(<App />);` is wrapped; (3) a render already inside `act(() => { ... })` is unchanged; (4) a file with no createRoot is unchanged; (5) an existing `import { act } from "react"` is not duplicated; (6) a non-JS/TS test file name is unchanged (through redContentCheck); (7) an uncertain match (e.g. `const x = root.render(<App />);` or unbalanced parens) is turned down by redContentCheck with the exact fixed reason; (8) through redContentCheck: rootRendersWrapped is set, source is the wrapped source, and the reason is null for an otherwise valid test; (9) the run r61via red test — read `text` from server/fixtures/red-tests/tests/2026-11-11T12-22-07-557Z-r61via__1c44f603__t0-a2-2.json — is wrapped (the createRoot render inside act, act imported once), and the Testing Library `render(<App />)` in the same file is not touched; (10) the feedback helper returns the exact fixed feedback line.
  Red first: write the test before the implementation, run it, keep the failing output in .harness/evidence/M63zzzzk-T2-worker-red.log.
- Existing tests pass with assertions unchanged, foreground groups of at most 8 files:
  (group 1) src/jobs/redRootRender.test.ts src/jobs/redContent.test.ts src/jobs/redContentBareName.test.ts src/jobs/redEndings.test.ts src/jobs/domTestPreload.test.ts src/jobs/redPathsDetail.test.ts src/jobs/taskRedGreen.test.ts src/jobs/redTestShape.test.ts
  (group 2) src/jobs/planReplay.test.ts src/jobs/redReplay.test.ts src/jobs/redReplayCertain.test.ts
  (group 3) src/http/jobsRedGreen.test.ts src/http/jobsRedSendBack.test.ts src/http/jobsRedTestShape.test.ts src/http/jobsFreshRetryTestSetup.test.ts
  If an existing test's made-up model answers must change (assertions unchanged), that is allowed — list each edit (file:line, old/new). If any existing expect line would have to change, or the red replay reports a wrong verdict outside known-wrong.json, stop and return BLOCKED with the file:line / fixture id and why.
- `cd server && bun run typecheck` exits 0.

Relevant Files:
- server/src/jobs/redContent.ts (redContentCheck, RedContentResult)
- server/src/jobs/redEndings.ts, server/src/jobs/redPaths.ts, server/src/jobs/redCrash.ts (patterns: correction + detail + feedback helpers)
- server/src/jobs/taskRedGreen.ts (~57-59 result type, ~100-115 write-back)
- server/src/jobs/jobs.ts (~3643 red-passed feedback; ~4383-4392 correction events)
- server/src/jobs/redReplay.ts, server/fixtures/red-tests/ (read only)

Files Allowed To Change:
- server/src/jobs/redRootRender.ts (new)
- server/src/jobs/redRootRender.test.ts (new)
- server/src/jobs/redContent.ts
- server/src/jobs/taskRedGreen.ts
- server/src/jobs/jobs.ts (only the two red-correction places above)
- existing test files only for made-up model answer edits with assertions unchanged (list each)

Constraints:
- Follow existing repository patterns. Do not change unrelated behaviour. Do not introduce dependencies (no parser library; a small bracket-counting scanner is expected). Do not weaken tests.
- Built red, green, refactor.
- Hard rules (no exception): never push; make no git commits, branch switches or worktree changes in the main tree (the orchestrator commits); never commit on or switch to main/master. Never run git stash, git reset --hard, git checkout -- <path>, git restore, git clean, or anything that discards uncommitted work; the tree has others' uncommitted files under .harness/evidence/, reports/, research_notes/, server/fixtures/, server/src/jobs/orkerTurn.ts and server/scripts/e2e-runner-package.test.ts — leave them alone (do not edit or add fixtures). Never restart the owner's server com.harness.server, never use launchctl; only GET requests to 127.0.0.1:7789 (you have no reason to make any); 127.0.0.1:7799 is a test server, leave it alone. No shell polling: no while/until loops, no sleep-and-check; run each command once in the foreground with a timeout (up to 10 minutes); never background a test run. Never copy tokens into any file, log or message. Do not run the full server suite; at most ~8 test files per bun test run. Write your validation output to .harness/evidence/M63zzzzk-T2-worker.log, recording each command's exit status explicitly (e.g. `; echo "exit=$?"`, not PIPESTATUS).

Tests:
cd /Users/ryankenny/Projects/CodingHarnessv2/server && bun test src/jobs/redRootRender.test.ts src/jobs/redContent.test.ts src/jobs/redContentBareName.test.ts src/jobs/redEndings.test.ts src/jobs/domTestPreload.test.ts src/jobs/redPathsDetail.test.ts src/jobs/taskRedGreen.test.ts src/jobs/redTestShape.test.ts && bun test src/jobs/planReplay.test.ts src/jobs/redReplay.test.ts src/jobs/redReplayCertain.test.ts && bun run typecheck

Return:
- Summary
- Files changed
- Tests run
- Test result
- Unresolved issues
