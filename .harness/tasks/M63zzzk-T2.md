TASK M63zzzk-T2 — wire the red test shape checks and broken-runner-name crash into checkRedStage and jobs.ts checkRed; direct and job-API tests

Routing: tier Mid, model sonnet, reason_code ORDINARY_IMPLEMENTATION, detail "wiring into the red gate plus a new job-API test, and possibly made-up-answer edits in existing job-API tests under the owner's class-level OK".

Goal:
Make the red stage on the job path turn down a red test that does not use the task's code or whose checks only compare fixed values (before lint and unit run), and turn down a red run whose only failures are a broken bun:test name (as a crash). The pure helpers already exist (T1, commit b7450e05): server/src/jobs/redTestShape.ts (`taskCodeFiles`, `testUsesTaskFiles`, `onlyFixedValueChecks`, `usesNoTaskFileReason`, `fixedValuesReason`) and server/src/jobs/redCrash.ts (`addMissingBunTestImports` now moves wrong-package imports; `brokenRunnerNameOnly(output)`). Built red, green, refactor: tests first, see them fail, then implement.

Relevant Requirements:
FR181 (1)-(6) in /Users/ryankenny/Projects/CodingHarnessv2/.harness/requirements.md lines 2946-2984; AC180 (a), (e), (f) lines 4439-4450. Milestone M63zzzk in .harness/milestones.md (section "## M63zzzk": Outcome, AC3, AC4).

Specification:
1. server/src/jobs/taskRedGreen.ts `checkRedStage` input gains optional `taskFiles?: readonly string[]` (doc comment citing FR181 (1)). Order inside checkRedStage:
   a. existing changed-file checks (unchanged);
   b. existing import fix (addMissingBunTestImports, write-back, importsAdded) — unchanged code, it now also moves wrong-package imports;
   c. NEW, only when `input.taskFiles` is given AND testFile is JS/TS (`/\.(ts|tsx|js|jsx|mjs|cjs)$/`) AND the test file exists: read the (possibly fixed) source; if `!testUsesTaskFiles(testFile, source, taskFiles)` return `{ ok: false, runs, ...added, reason: usesNoTaskFileReason(testFile, taskCodeFiles(testFile, taskFiles)) }`; else if `onlyFixedValueChecks(source)` return `{ ok: false, runs, ...added, reason: fixedValuesReason(testFile) }`. No lint and no unit command run in these cases (runs stays empty).
   d. existing lint, command checks, unit run (unchanged);
   e. after the existing `crashBeforeTests` check: `const broken = brokenRunnerNameOnly(r.output); if (broken !== null) return { ok: false, runs, output: shown, reason: crashReason(testFile, broken), ...added };`. This applies with or without taskFiles (FR181 (4) does not depend on files). Then `ok: true` as today.
   Without taskFiles, steps c are skipped and everything else behaves as today. Python test files are never affected by c.
2. server/src/jobs/jobs.ts `checkRed` (~line 3828): pass `taskFiles: task.files` to checkRedStage. Nothing else in jobs.ts changes (the existing check_failed and red_test_imports_added events already record the new outcomes).
3. Direct tests: append a new describe block to server/src/jobs/taskRedGreen.test.ts (no existing line changed or removed; follow the FR174 block's temp-git-worktree style at line 27): with taskFiles ["src/routes/+page.svelte"], the faso38 attempt-4 test at src/routes/+page.test.ts
   ```
   import { describe, it } from 'bun:test';
   import { expect } from 'expect';
   describe('Welcome page', () => { it('displays a Welcome heading', () => { expect(false).toBe(true); }); });
   ```
   → ok false, reason is the "does not use" reason (it is checked first), runs is [] (no unit command ran), importsAdded ["expect"]; a test that imports the task file but only has expect(false).toBe(true) → fixed-values reason, runs []; a test of `src/greet.ts` that imports `./greet` and does `expect(greet("a")).toBe("A")` where greet does not exist yet → ok true; the same faso38 test without taskFiles → behaves as today (the unit command runs; with the move fixed it now fails on expect(false).toBe(true) → ok true, as today's rule accepts any failing test); a test importing the task file whose run output fails only with a broken bun:test name (e.g. `const expect = undefined as any;` is NOT allowed since that binds it — instead use a test calling `test.each` wrongly or a test with `import { describe, it } from "bun:test"; import { greet } from "./greet"; describe("g", () => { it("x", () => { (globalThis as any).expect = undefined; expect(greet("a")).toBe("A"); }); });` — or any construction you verify really produces `TypeError: expect is not a function` / `ReferenceError: expect is not defined` from bun) → ok false with crashReason. If no construction reliably produces the broken-runner output in a real bun run, cover (e) by a unit test of a small exported helper or by injecting the run, and say so in Unresolved issues.
4. New job-API test file server/src/http/jobsRedTestShape.test.ts following the closest existing red/green job-API test (start from server/src/http/jobsRedCrash.test.ts — same harness, fake models and scripted replies): (i) a red/green job whose red worker writes the faso38-style placeholder into the task's test file (task files include the page/source file) records a `check_failed` event whose detail contains `does not use` (or the fixed-values reason), and the test is not locked (assert whatever existing tests use to show the lock did not happen, e.g. no red-passed/locked event or the task did not advance to green on that attempt); (ii) a red worker whose test imports `expect` from 'expect' (and otherwise uses the task's code with a real check) gets a `red_test_imports_added` event naming expect.
5. Existing job-API tests: run the focused groups below. If an existing job-API test now fails only because its made-up red test file (the scripted model/worker answer) does not import the task's file or checks only fixed values, you may edit that made-up answer text only (e.g. add an import of the task's file, or change `expect(1).toBe(2)` to a check of the task's code), with every assertion (`expect(...)` line in the test itself) unchanged — owner's standing class-level OK. List every such edit (file:line, before -> after) in your return. Any other existing assertion change is forbidden: stop and report instead.

Relevant Files:
- server/src/jobs/taskRedGreen.ts (checkRedStage line 45)
- server/src/jobs/jobs.ts (checkRed ~3815-3850)
- server/src/jobs/redTestShape.ts, server/src/jobs/redCrash.ts (T1 helpers)
- server/src/jobs/taskRedGreen.test.ts (FR174 block at line 27 for style)
- server/src/http/jobsRedCrash.test.ts (template for the job-API test), server/src/http/jobsRedGreen.test.ts, jobsRedGate*.test.ts

Files Allowed To Change:
- server/src/jobs/taskRedGreen.ts
- server/src/jobs/jobs.ts (the one checkRed argument only)
- server/src/jobs/taskRedGreen.test.ts (append only)
- server/src/http/jobsRedTestShape.test.ts (new)
- existing server/src/http/jobs*.test.ts and server/src/jobs/*.test.ts files, ONLY for made-up answer edits as in 5, each listed

Constraints:
- Follow existing repository patterns (TypeScript, bun:test, comments citing FR181).
- Unchanged: prompts, plan checks, the green stage, the loop guard, the Python red path, crashBeforeTests.
- Do not change unrelated behaviour. Do not introduce dependencies. Do not weaken tests; no existing expect line changed or removed.
- Hard rules: never push; never commit, merge into or switch to main/master (do not commit at all — the orchestrator commits); never restart com.harness.server, never use launchctl; only GET requests to 127.0.0.1:7789 (127.0.0.1:7799 is a test server); never git stash, git reset --hard, git checkout -- <path>, git restore, git clean; leave other uncommitted files (e.g. .harness/evidence/e2e/**, reports/, research_notes/, server/scripts/e2e-runner-package.test.ts) untouched; no shell polling loops (no while/until, no sleep-and-check); run each test group once in the foreground with a timeout, never backgrounded; never copy tokens into any file, log or message; packages may be downloaded from the normal registry if needed.

Tests (from /Users/ryankenny/Projects/CodingHarnessv2/server, each group in the foreground):
1. bun test src/jobs/redTestShape.test.ts src/jobs/redCrash.test.ts src/jobs/taskRedGreen.test.ts
2. bun test src/http/jobsRedTestShape.test.ts src/http/jobsRedCrash.test.ts src/http/jobsRedGreen.test.ts src/http/jobsRedGreenOldJob.test.ts src/http/jobsRedGate.test.ts
3. bun test src/http/jobsRedGateLabels.test.ts src/http/jobsRedGatePython.test.ts src/http/jobsPlanRedGreen.test.ts src/jobs/planReplay.test.ts
4. bun run typecheck

Return:
- Summary
- Files changed
- Made-up answer edits (file:line, before -> after), or "none"
- Tests run (with pass/fail counts per group)
- Test result
- Unresolved issues
