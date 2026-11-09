TASK

Tier: Cheap (haiku). Routing: reason_code BOUNDED_LOW_RISK — small isolated pure functions with stated inputs and outputs, new files only, unit-tested.

Goal:
Add pure helpers in a NEW file `server/src/jobs/redCrash.ts`, with unit tests in a NEW file `server/src/jobs/redCrash.test.ts`, built red -> green -> refactor. Nothing calls them yet (wiring into checkRedStage/jobs.ts is a later task — do not touch any other file).

Relevant Requirements:
FR174 (1) and (2) in /Users/ryankenny/Projects/CodingHarnessv2/.harness/requirements.md (lines 2706-2747); AC173 (a), (c) (lines 4126-4137).

Exact specification:

```ts
/** FR174 (1): the error line when a test run's output shows the test file crashed while loading, before any test ran; otherwise null. */
export function crashBeforeTests(output: string): string | null;
```
Bun rule — the output contains one or more blocks that start at a line `# Unhandled error between tests`; a block runs until the next line consisting only of dashes that FOLLOWS the block's own dashed underline (bun prints the header, a dashed underline, the source excerpt, the error, the stack, then a closing dashed line), or to the end of output. In each block take the FIRST line whose trimmed text matches `/^([A-Z][A-Za-z]*Error)(:|$)/`. The block is a crash when that error name is `ReferenceError`, `TypeError` or `SyntaxError` AND the trimmed line does NOT match `/Export named '.*' not found in module/`. The output is flagged only when some block is a crash AND the output has a summary line matching `/^\s*0 pass\b/m`. Return the trimmed error line of the first crashing block (e.g. `ReferenceError: describe is not defined`).
Pytest rule — the output contains `ERROR collecting` or `error during collection`. Take the FIRST line (anywhere after the first such marker) whose text, after removing a leading `E` followed by whitespace and then trimming, matches `/^([A-Z][A-Za-z]*Error)(:|$)/`. Flag when that name is `NameError`, `SyntaxError` or `IndentationError`; return that cleaned line (e.g. `NameError: name 'foo' is not defined`). `ModuleNotFoundError` / `ImportError` (or anything else) → null.
Anything else → null. In particular bun's `error: Cannot find module ...`, bun's `SyntaxError: Export named 'x' not found in module '...'`, and an ordinary failing test (a `(fail)` line, including a TypeError thrown inside a test) must return null.

```ts
/** The plain red-stage rejection reason. */
export function crashReason(testFile: string, errorLine: string): string;
// exactly: `Red stage: ${testFile} crashed before any test ran (${errorLine}). Fix the test file so its tests run and fail on the missing code.`

export const BUN_TEST_NAMES: readonly string[]; // ["describe","it","test","expect","beforeEach","afterEach","beforeAll","afterAll","mock","spyOn"] in that order

/** FR174 (2): add bun:test names the file calls but does not import or declare. */
export function addMissingBunTestImports(file: string, source: string): { source: string; added: string[] };
```
- Only when `file` ends with `.ts`, `.tsx`, `.js`, `.jsx`, `.mjs` or `.cjs`; otherwise return `{ source, added: [] }` with the identical string.
- Find named import statements from bun:test: `import { ... } from "bun:test"` or `'bun:test'` (braces may span lines; optional `;`). `import type { ... }` does not count. If there is not EXACTLY ONE such statement → unchanged, `added: []`.
- Local names already bound: each comma-separated entry in those braces, trimmed, with `X as Y` meaning local `Y` (ignore empty entries / trailing comma). Also treat a name as bound if it appears as a word in any OTHER import statement's binding clause (between `import` and `from`) or is declared in the file via `/\b(const|let|var|function|class)\s+NAME\b/`.
- A name from BUN_TEST_NAMES is "called" when the source matches `(?<![.\w$])NAME\s*\(` or `(?<![.\w$])NAME\.[A-Za-z_$][\w$]*\s*\(` (so `describe(`, `test.skip(` count; `foo.it(`, `submit(` do not). The import statement itself must not be counted (its names are not followed by `(`, so this falls out naturally).
- `added` = called-but-unbound names in BUN_TEST_NAMES order. If empty → return the identical source. Otherwise replace ONLY the braces of that import with `{ ${[...existingEntriesAsWrittenTrimmed, ...added].join(", ")} }`; every other byte of the file stays the same (quotes, semicolon, other lines).

```ts
/** Event detail for red_test_imports_added. taskNumber is 1-based. */
export function importsAddedDetail(taskNumber: number, testFile: string, names: string[]): string;
// exactly: `task ${taskNumber}: ${testFile}: added ${names.join(", ")} to its bun:test import`
```

The real run's bun output (bun 1.4.0) — use it VERBATIM as a test fixture (template literal; it must be flagged and return `ReferenceError: describe is not defined`):
```
bun test v1.4.0 (1381054db)

index.test.ts:

# Unhandled error between tests
-------------------------------
1 | import { test, expect } from 'bun:test';
2 | import { readFileSync } from 'fs';
3 | 
4 | describe('index.html', () => {
    ^
ReferenceError: describe is not defined
      at /Users/ryankenny/.phone-models-test/worktrees/4f8ed6f5-03a8-43c2-a815-13c7f957f46a/index.test.ts:4:1
-------------------------------

 0 pass
 1 fail
 1 error
Ran 1 test across 1 file. [23.00ms]
```
For the negative bun fixtures (Cannot find module, Export named ... not found in module, an ordinary `(fail)` expect failure, a TypeError thrown inside a test) produce REAL outputs by probing bun in a scratch directory under /tmp (e.g. `mkdir -p /tmp/redcrash-probe && cd /tmp/redcrash-probe && bun test x.test.ts`), and paste them into the test as fixtures. Pytest fixtures may be written by hand in pytest's usual shape if pytest is not installed, e.g.:
```
==================================== ERRORS ====================================
_______________________ ERROR collecting test_greet.py ________________________
test_greet.py:3: in <module>
    greet_all()
E   NameError: name 'greet_all' is not defined
=========================== short test summary info ============================
ERROR test_greet.py - NameError: name 'greet_all' is not defined
!!!!!!!!!!!!!!!!!!!! Interrupted: 1 error during collection !!!!!!!!!!!!!!!!!!!!
```
and the same shape with `E   ModuleNotFoundError: No module named 'greet'` (must be null).

Acceptance Criteria (tests must show each):
- crashBeforeTests flags the real run output above (returns the ReferenceError line) and a pytest collection NameError; returns null for bun Cannot find module, bun Export named '...' not found in module, an ordinary (fail) assertion, a TypeError inside a test, pytest ModuleNotFoundError, and an empty string. Also: a `# Unhandled error between tests` ReferenceError block where the summary is ` 1 pass` returns null.
- crashReason gives the exact text above for ("index.test.ts", "ReferenceError: describe is not defined").
- addMissingBunTestImports: `import { test, expect } from 'bun:test';` plus a `describe(` call → added ["describe"], import becomes `import { test, expect, describe } from 'bun:test';`, rest of file identical; a file with nothing missing → identical string, added []; a file with no named bun:test import (e.g. no import at all, or `import * as b from "bun:test"`) → identical; a non-TS/JS file (e.g. `test_a.py`) → identical; a locally declared `function it(` is not added; `foo.it(` is not counted; `test.each(` style counts for `test`; double quotes preserved; two bun:test named imports → unchanged.
- importsAddedDetail gives the exact format.

Relevant Files:
- server/src/jobs/taskRedGreen.ts (the red-stage check these helpers will later be wired into; read only)
- server/src/jobs/taskPlanPlaceholder.test.ts (an example of a pure-helper test file in this folder, for style)

Files Allowed To Change:
- server/src/jobs/redCrash.ts (new)
- server/src/jobs/redCrash.test.ts (new)

Constraints:
- Follow existing repository patterns (bun:test, `import { describe, it, expect } from "bun:test"`).
- Do not change unrelated behaviour; touch no other file.
- Do not introduce dependencies.
- Do not weaken tests.
- No git commits, no git stash/reset/restore/checkout/clean. The orchestrator commits.
- Run commands in the foreground with a timeout; never background a command, never sleep-and-poll (the shell backgrounds calls over ~180s).
- Do not touch the owner's server (127.0.0.1:7789) or launchctl.

Tests:
cd /Users/ryankenny/Projects/CodingHarnessv2/server && bun test src/jobs/redCrash.test.ts && bun run typecheck

Return:
- Summary
- Files changed
- Tests run
- Test result
- Unresolved issues
