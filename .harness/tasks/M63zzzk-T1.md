TASK M63zzzk-T1 — pure red-test shape helpers, wrong-package bun:test import move, broken-runner-name check

Routing: tier Cheap, model haiku, reason_code BOUNDED_LOW_RISK, detail "pure helpers with stated inputs/outputs and unit tests; nothing calls the new ones yet (T2 wires them)".

Goal:
Add (a) a new pure module server/src/jobs/redTestShape.ts with `testUsesTaskFiles` and `onlyFixedValueChecks`, (b) extend `addMissingBunTestImports` in server/src/jobs/redCrash.ts to move bun:test names imported from the wrong package, and (c) add a pure `brokenRunnerNameOnly(output)` beside `crashBeforeTests` in redCrash.ts. Unit tests in a new server/src/jobs/redTestShape.test.ts and NEW `describe` blocks appended to server/src/jobs/redCrash.test.ts. Do not touch taskRedGreen.ts or jobs.ts (that is T2). Built red, green, refactor: write the tests first, see them fail, then implement.

Relevant Requirements:
FR181 (1)-(5) in /Users/ryankenny/Projects/CodingHarnessv2/.harness/requirements.md lines 2946-2984; AC180 (a)-(d) lines 4439-4450. Milestone M63zzzk in .harness/milestones.md (section "## M63zzzk", Outcome and AC1/AC2). Real failure: .harness/evidence/e2e/2026-11-09T17-29-38-313Z-faso38/diagnosis.md lines 7-12.

Specification:
1. redTestShape.ts exports:
   - `testUsesTaskFiles(testFile: string, source: string, files: readonly string[]): boolean`.
     Candidate files = `files` minus `testFile` itself, minus any f for which `isConfigOnlyTask([f])` (server/src/jobs/taskPlan.ts line 97) is true, minus test files (`isTestFile` from server/src/jobs/taskGuards.ts). If there are no candidates, return true (nothing to require).
     Collect specifiers: `import ... from "<s>"`, side-effect `import "<s>"`, `export ... from "<s>"`, `require("<s>")`, `import("<s>")` (single, double or backtick quotes without `${`). A specifier starting with `./` or `../` is resolved against the test file's folder (posix path join/normalize, e.g. `path.posix`); the result matches a candidate when equal to it, or equal to it with the candidate's extension removed (e.g. `../src/greet` for `src/greet.ts`, but the test of the extension rule: `./+page` matches `src/routes/+page.svelte` only through removing `.svelte`). Leading `./` on both sides ignored. Also: any string literal (single/double quote) in the source equal to a candidate path, or a relative literal that resolves (as above) to it, counts.
     Returns true if any candidate matches, false otherwise. Pure; never mutates inputs.
   - `onlyFixedValueChecks(source: string): boolean` — true when the source has at least one `expect(` call (word boundary: not `.expect(` or `xexpect(`) and EVERY `expect(<arg>)` argument, trimmed, is exactly a literal: `true`, `false`, `null`, `undefined`, a number (e.g. `1`, `-2`, `3.5`), or a quoted string ('..', "..", or `..` without `${`). Parse the argument up to its matching close paren (handle nested parens and quotes reasonably). `expect(greet("a"))` is not a literal so → false. No `expect(` → false.
   - The two reason builders, exported, exact text:
     `usesNoTaskFileReason(testFile, files)` → `Red stage: ${testFile} does not use ${files.join(", ")}, so it cannot fail because that code is missing. Import the code under test in the test file.` (files = the candidate files as in testUsesTaskFiles, in input order)
     `fixedValuesReason(testFile)` → `Red stage: every check in ${testFile} compares fixed values, so it can never pass. Check what the task's code does.`
     (If simpler, also export a helper returning the candidate list, e.g. `taskCodeFiles(testFile, files)`.)
2. redCrash.ts `addMissingBunTestImports(file, source)` extension (FR181 (3)). Today's behaviour must stay byte-for-byte identical for every input that has no named import from 'expect', 'vitest' or '@jest/globals' (every existing redCrash.test.ts test must pass unchanged). New step, JS/TS files only, run FIRST, before today's logic:
   - Find named imports `import { a, b as c, ... } from 'expect' | "vitest" | '@jest/globals'` (not `import type`, not default `import x from`, not namespace `import * as x from`, not mixed `import x, { ... }` — leave those alone). For each, names (the imported name, before any `as`) in BUN_TEST_NAMES are moved; others stay.
   - Removed from that import: if nothing is left, the whole import statement (and its trailing `;` and the line's newline) is removed; otherwise the braces keep the remaining entries.
   - Added to the file's single non-type named `bun:test` import (append entries to its braces, keeping `x as y` entries in moved form `x as y`); if the file has no such import, a new line `import { <names joined ", "> } from "bun:test";` is put where the (first) removed import statement was (if that import was not fully removed, put the new line immediately before it). If the file has 2+ named bun:test imports, do not move anything (unchanged).
   - Moved names appear in `added` (in source order), before any names today's logic then adds. After the move, today's logic runs on the moved source as usual (so a name the file calls but never imports is still added) and its additions are appended to `added`.
   - faso38 fixture (use exactly): 
     ```
     import { describe, it } from 'bun:test';
     import { expect } from 'expect';
     describe('Welcome page', () => { it('displays a Welcome heading', () => { expect(false).toBe(true); }); });
     ```
     → source has `import { describe, it, expect } from 'bun:test';`, no `from 'expect'` line, added `["expect"]`.
3. redCrash.ts `brokenRunnerNameOnly(output: string): string | null` (FR181 (4)). Returns the first matching error line (trimmed) when the bun output has at least one failure (a line matching `/^\(fail\)/` after trim, or a ` N fail` summary with N > 0) and every error line in the output that matches ERROR_LINE (`/^([A-Z][A-Za-z]*Error)(:|$)/`, trimmed) is `TypeError: <name> is not a function` or `ReferenceError: <name> is not defined` (trailing text allowed after, e.g. `TypeError: expect is not a function. (In 'expect(!1)', 'expect' is undefined)`) with `<name>` in BUN_TEST_NAMES. Otherwise null (no error lines → null; any other error, e.g. `ReferenceError: shout is not defined` or `ReferenceError: document is not defined`, → null). `crashBeforeTests` and `crashReason` unchanged. Real output fixture (use verbatim, from the faso38 job record):
     ```
     bun test v1.4.0 (1381054db)

     src/routes/+page.test.ts:
     3 | 
     4 | // Placeholder test that fails because +page.svelte doesn't exist yet.
     5 | describe('Welcome page', () => {
     6 |   it('displays a Welcome heading', () => {
     7 |     // This will fail when the file is missing or incomplete.
     8 |     expect(false).toBe(true);
             ^
     TypeError: expect is not a function. (In 'expect(!1)', 'expect' is undefined)
           at <anonymous> (/tmp/wt/src/routes/+page.test.ts:8:5)
     (fail) Welcome page > displays a Welcome heading [0.14ms]

      0 pass
      1 fail
     Ran 1 test across 1 file. [80.00ms]
     ```
     → returns `TypeError: expect is not a function. (In 'expect(!1)', 'expect' is undefined)`. The same output with `shout` in place of `expect` in the error line → null.
4. Update the redCrash.ts top doc comment to mention FR181 (3), (4).
5. Unit tests (AC1, AC2), at least:
   redTestShape.test.ts: task files ["src/routes/+page.svelte"], faso38 fixture source (above) with testFile "src/routes/+page.test.ts" → testUsesTaskFiles false and onlyFixedValueChecks true; an attempt-2/3 style test (`import { render } from '@testing-library/svelte'; import Page from './+page.svelte'; ... expect(getByText('Welcome')).toBeTruthy();`) → uses true, fixed false; `../src/greet.ts` and `../src/greet` imported from `tests/greet.test.ts` for files ["src/greet.ts"] → true; `./greet` from `src/greet.test.ts` → true; require("./greet") and import("./greet.ts") → true; a string literal "src/greet.ts" → true; a test importing only an unrelated `./other` → false; config-only file only (e.g. ["package.json"]) → true (no candidates); `expect(1).toBe(2)` alone → fixed true; `expect(false).toBe(true)` → true; `expect(greet("a")).toBe("A")` → false; mixed literal and non-literal checks → false; no expect → false; `expect("a")` → true; reason strings exact; inputs not mutated (files array deep-equal to a copy after the call).
   redCrash.test.ts (append new describe blocks only; do not edit existing tests): faso38 import fixture moved as in 2; `import { describe, it, expect } from 'vitest';` with no bun:test import and calls to all three → replaced in place by `import { describe, it, expect } from "bun:test";` and the vitest line gone, added [describe, it, expect]; `import { describe, vi } from '@jest/globals';` plus `import { it } from "bun:test";` → jest line keeps `{ vi }`, bun:test gets describe, added ["describe"]; `import expect from 'expect'` (default) and `import * as e from 'vitest'` unchanged; a .py file unchanged; brokenRunnerNameOnly real fixture → the TypeError line; shout variant → null; `ReferenceError: describe is not defined` with a `(fail)` line → that line; output with an expect TypeError AND a `ReferenceError: greet is not defined` → null; passing output (no fail) → null.

Relevant Files:
- server/src/jobs/redCrash.ts (BUN_TEST_NAMES line 25, crashBeforeTests 100, addMissingBunTestImports 110)
- server/src/jobs/redCrash.test.ts (existing style; append only)
- server/src/jobs/taskPlan.ts (isConfigOnlyTask line 97)
- server/src/jobs/taskGuards.ts (isTestFile)

Files Allowed To Change:
- server/src/jobs/redTestShape.ts (new)
- server/src/jobs/redTestShape.test.ts (new)
- server/src/jobs/redCrash.ts
- server/src/jobs/redCrash.test.ts (append new tests only; no existing line changed or removed)

Constraints:
- Follow existing repository patterns (TypeScript, bun:test, comments citing FR181).
- Do not change unrelated behaviour. Do not introduce dependencies.
- Do not weaken tests; no existing test line changed or removed.
- Hard rules: never push; never commit, merge into or switch to main/master (do not commit at all — the orchestrator commits); never restart com.harness.server, never use launchctl; only GET requests to 127.0.0.1:7789 (127.0.0.1:7799 is a test server); never git stash, git reset --hard, git checkout -- <path>, git restore, git clean; leave other uncommitted files (e.g. .harness/evidence/e2e/**, reports/, research_notes/, server/scripts/e2e-runner-package.test.ts) untouched; no shell polling loops (no while/until, no sleep-and-check); run tests once in the foreground with a timeout, never backgrounded; never copy tokens into any file, log or message; packages may be downloaded from the normal registry if needed.

Tests:
cd /Users/ryankenny/Projects/CodingHarnessv2/server && bun test src/jobs/redTestShape.test.ts src/jobs/redCrash.test.ts src/jobs/taskRedGreen.test.ts src/jobs/planReplay.test.ts && bun run typecheck

Return:
- Summary
- Files changed
- Tests run (with pass/fail counts)
- Test result
- Unresolved issues
