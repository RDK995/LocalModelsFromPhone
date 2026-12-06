TASK M63zzzm-T1 — pure helpers hasNoChecks and alwaysThrowingTests and their reasons in redTestShape.ts

Routing: tier Cheap, model haiku, reason_code BOUNDED_LOW_RISK, detail "pure source-scanning helpers with stated inputs/outputs and unit tests; nothing calls them yet (T2 wires them)".

Goal:
Add to server/src/jobs/redTestShape.ts four exported pure functions — hasNoChecks, alwaysThrowingTests, noChecksReason, alwaysThrowsReason — with unit tests appended (new describe blocks) to server/src/jobs/redTestShape.test.ts. Do not touch taskRedGreen.ts or jobs.ts (another task). Built red, green, refactor: write the tests first, see them fail, then implement.

Relevant Requirements:
FR183 (1), (2), (4) in /Users/ryankenny/Projects/CodingHarnessv2/.harness/requirements.md lines 3018-3052; AC182 (a), (b) lines 4531-4541. Milestone M63zzzm-AC1 in .harness/milestones.md section "## M63zzzm".

Specification:
0. Comments and string literals do not count anywhere below. Build a "code only" view of the source first: replace the contents of // line comments, /* block comments */ and string literals ('...', "...", `...` — for template literals keep ${...} expression text as code if you can, otherwise blank the whole literal) with spaces, keeping every index and newline so positions match the original. Use this view for every scan; read test names from the original source at the same positions.
1. `hasNoChecks(source: string): boolean` — true when the code-only view has none of:
   a. an `expect(` call as the module's EXPECT_CALL regex finds it (not `obj.expect(`), or `expect.` used the same way (e.g. `expect.assertions(1)`) — note `import { expect } from "bun:test"` is NOT a call;
   b. an assert call: `assert(`, `assert.<name>(`, or `expectTypeOf(` (same not-preceded-by-.-or-identifier rule);
   c. a matcher call: `.toBe`, `.toEqual`, `.toThrow`, `.toContain`, `.rejects`, `.resolves`, or any `.to<Upper letter>` identifier followed by `(` (i.e. /\.to[A-Z]\w*\s*\(/, plus /\.(rejects|resolves)\b/);
   d. a conditional throw: a `throw` keyword (word boundary) that is inside the braces of an `if (...) { }`, `else { }` or `catch (...) { }` / `catch { }` block at any depth, or is the braceless body of `if (...)` or `else` (e.g. `if (!x) throw new Error("no")`).
   Otherwise false. onlyFixedValueChecks is NOT changed (its "is false when there is no expect call" test stays as it is).
2. `alwaysThrowingTests(source: string): string[]` — in source order, the names of test calls `it(`, `test(`, `it.only(`, `test.only(` (identifier not preceded by `.` or another identifier character; so `describe(`, `obj.it(` and `fit(` are not test calls) whose callback body has a `throw` statement at the callback's own top level. The callback is the function argument after the name: `() => { ... }`, `async () => { ... }`, `(done) => { ... }`, `function () { ... }`, `async function () { ... }`; only callbacks with a `{` body count. A `throw` is at top level when the innermost `{` enclosing it is the callback body's own `{`, AND it is not the braceless body of `if (...)`, `else`, `for (...)`, `while (...)` or `do`. So a throw inside a nested block (if, else, loop, try, catch, switch/case, a bare `{ }`), or inside a nested function or arrow function, is not at top level. The name is the first argument when it is a string literal (contents without quotes, from the original source); otherwise the trimmed raw text of the first argument. A test with several top-level throws is named once. Never returns a name for a throw that appears only in a comment or string.
3. `noChecksReason(testFile: string): string` returns exactly
   `Red stage: ${testFile} has no checks, so it can never pass. Check what the task's code does with expect(...).`
4. `alwaysThrowsReason(testFile: string, names: readonly string[]): string` returns exactly
   `Red stage: ${testFile} always throws in ${names.map((n) => \`"${n}"\`).join(", ")}, so it can never pass. Check what the task's code does with expect(...).`
   e.g. for ["a", "b"]: `Red stage: x.test.ts always throws in "a", "b", so it can never pass. Check what the task's code does with expect(...).`
5. Update the module's top doc comment to mention FR183 (1), (2). Doc comments on the new functions cite FR183.
6. Unit tests (AC1), at least:
   - Fixture: the real red test from run 2026-11-09T19-44-39-431Z-rbu9pd, job 30a7f91b task 3, src/main.test.tsx, verbatim in /Users/ryankenny/Projects/CodingHarnessv2/.harness/tasks/M63zzzm-rbu9pd-main.test.tsx.txt (sha256 673afa10...811c, equal to the job's protected_tests hash). Embed it as an exported-or-local string constant RBU9PD_MAIN_TEST (copy it exactly, e.g. String.raw`...` if it has no backticks/${; comment the run, job and task). Add a test that the constant's sha256 is 673afa108165fab717b68c08a270d9f3e012dc1f20843643514855ddf697811c (bun has crypto / Bun.CryptoHasher) so drift is caught.
   - hasNoChecks(RBU9PD_MAIN_TEST) is true; alwaysThrowingTests(RBU9PD_MAIN_TEST) deep-equals ["should import the App component and render it into #root"].
   - The fixture with its body line `throw new Error("src/main.tsx should not exist yet in the red stage");` replaced by `expect(await import("./main")).toBeDefined();` → hasNoChecks false, alwaysThrowingTests [].
   - hasNoChecks true for a test whose only mentions of expect / assert / .toBe / throw are in // and /* */ comments and in string literals (e.g. `it("expect(x).toBe(1)", () => { const s = "throw new Error()"; })`).
   - hasNoChecks false for each of: an `expect(1 + f()).toBe(2)` call; `assert(ok)`; `assert.equal(a, b)`; `expectTypeOf(x)`; a matcher alone like `p.rejects` or `x.toStrictEqual(y)`; `if (f() !== 2) { throw new Error("bad"); }`; braceless `if (!ok) throw new Error("bad");`; a throw inside `else { }`; a throw inside `catch (e) { }`.
   - hasNoChecks true for `obj.expect(1)` only, and for a top-level unconditional throw only.
   - alwaysThrowingTests names nothing for: a throw inside an if block; inside a braceless if; inside a catch; inside a try block; inside a for loop; inside a switch case; inside a nested arrow function (`const f = () => { throw new Error("x"); };`); a throw only in a comment or string.
   - alwaysThrowingTests with two tests both throwing at top level (one `it`, one `test.only`, with a non-throwing test between) returns both names in order; function () {} callbacks count; a test throwing twice is named once.
   - Inputs not mutated (strings are immutable; still assert the source equals a copy after both calls).
   - noChecksReason / alwaysThrowsReason exact strings (one name, two names).
   - Every existing test in redTestShape.test.ts still passes unchanged.

Relevant Files:
- server/src/jobs/redTestShape.ts (STRING_LITERAL, EXPECT_CALL near the top; onlyFixedValueChecks ~line 183; callArgument helper)
- server/src/jobs/redTestShape.test.ts (existing style; append only)
- .harness/tasks/M63zzzm-rbu9pd-main.test.tsx.txt (fixture, read only)

Files Allowed To Change:
- server/src/jobs/redTestShape.ts
- server/src/jobs/redTestShape.test.ts (append new tests and imports only; no existing line changed or removed — adding names to the existing import list from "./redTestShape" is fine)

Constraints:
- Follow existing repository patterns (TypeScript, bun:test, comments citing FR183).
- Do not change the behaviour of existing exports (onlyFixedValueChecks, outOfTaskPaths, testUsesTaskFiles ...). Do not introduce dependencies.
- Do not weaken tests; no existing test line changed or removed.
- Hard rules: never push; never commit, merge into or switch to main/master (do not commit at all, and do not switch branches; the orchestrator commits); never restart com.harness.server, never use launchctl; only GET requests to 127.0.0.1:7789 (127.0.0.1:7799 is a test server); never git stash, git reset --hard, git checkout -- <path>, git restore, git clean; leave other uncommitted files (e.g. .harness/evidence/e2e/**, round-log.md, untracked evidence, server/fixtures/plan-replies/replies/*, server/scripts/e2e-runner-package.test.ts, reports/, research_notes/) untouched; no shell polling loops (no while/until, no sleep-and-check); run tests once in the foreground with a timeout, never backgrounded; never copy tokens into any file, log or message; packages may be downloaded from the normal registry if needed.
- Other tasks of this milestone may be running at the same time in the same tree and may have uncommitted changes in files not on your list. Do not touch them and do not undo them.

Tests:
cd /Users/ryankenny/Projects/CodingHarnessv2/server && bun test src/jobs/redTestShape.test.ts && bun run typecheck

Return:
- Summary
- Files changed
- Tests run (pass/fail counts)
- Test result
- Unresolved issues
