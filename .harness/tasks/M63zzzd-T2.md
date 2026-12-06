TASK

Tier: Mid (sonnet). Routing: reason_code ORDINARY_IMPLEMENTATION — wiring two already-tested pure helpers into the red-stage check and one job path, plus a checkRedStage worktree test and a job-API test that must fake a red/green job.

Goal:
Wire the FR174 helpers from `server/src/jobs/redCrash.ts` (already committed in T1, do not change their behaviour) into `checkRedStage` (`server/src/jobs/taskRedGreen.ts`) and `checkRed` (`server/src/jobs/jobs.ts`, ~line 3795), so that (1) a red test file that crashed while loading before any test ran is rejected instead of accepted and protected, and (2) a JS/TS test file missing bun:test names gets them added before the lint/unit run, with one `red_test_imports_added` job event. Built red -> green -> refactor.

Relevant Requirements:
FR174 (1)-(3) in /Users/ryankenny/Projects/CodingHarnessv2/.harness/requirements.md (lines 2706-2747); AC173 (b), (c), (d), (e) (lines 4126-4137).

Helpers available (server/src/jobs/redCrash.ts):
- `crashBeforeTests(output: string): string | null` — the error line when the output shows a load crash, else null.
- `crashReason(testFile, errorLine): string` — `Red stage: <file> crashed before any test ran (<error>). Fix the test file so its tests run and fail on the missing code.`
- `addMissingBunTestImports(file, source): { source: string; added: string[] }` — returns identical source and [] when nothing to do.
- `importsAddedDetail(taskNumber /*1-based*/, testFile, names): string`.

Exact changes:
1. `RedResult` (taskRedGreen.ts) gains an optional field `importsAdded?: string[]` (doc comment: the bun:test names the server added to the test file's import, FR174 (2)).
2. In `checkRedStage`, AFTER the two changed-file checks (others / no test change) and BEFORE the lint: if `<worktree>/<testFile>` exists, read it as utf8, call `addMissingBunTestImports(testFile, src)`; when `added.length > 0`, write the new source back to that file and remember `added`. Every result returned from that point on (ok or not) carries `importsAdded: added` when non-empty (omit the field when nothing was added, so existing results are unchanged in shape).
3. In `checkRedStage`, after the unit run exits non-zero (the current final branch that pushes the run then returns `{ ok: true ... }`): push the run exactly as now; then `const crash = crashBeforeTests(r.output)` on the RAW run output; if non-null return `{ ok: false, runs, output: <the same failureOutputForModel(r.output, [testFile]) string pushed in the run>, reason: crashReason(testFile, crash), ...importsAdded }`. Otherwise return ok true as now (plus importsAdded when non-empty).
4. In `checkRed` (jobs.ts), after the `for (const r of result.runs) job.checks.push(...)` loop and before the `if (!result.ok)` reset block: if `result.importsAdded?.length`, push ONE event `{ at: now(), kind: "red_test_imports_added", detail: importsAddedDetail(taskIndex + 1, task.test_file ?? "", result.importsAdded) }`. The existing rejection path (reset worktree + check_failed) is then used unchanged for the crash, so the file is never added to job.protected_tests.
5. Unchanged (FR174 (3)): every prompt, the green stage, the ladder, the split, protection after a good red, lint and typecheck rules. Do not change any existing test's assertions; do not edit existing test cases at all.

Tests to add (new tests only):
- In `server/src/jobs/taskRedGreen.test.ts`, a NEW describe block (keep the existing block exactly as is; you may extend the import lines) exercising `checkRedStage` on a real temporary git worktree (mkdtemp under os tmpdir, `git init`, set user.name/email locally, commit a baseline, then write/modify the test file so it is the only changed path). Use `lintFile: ""` (no lint) and the TypeScript project commands/defaults the code already uses (find `TYPESCRIPT_COMMANDS` / the allow-list language "typescript"; check what `checkCommandInWorktree` needs for `bun test <file>`). Cases:
  (b1) a test file `a.test.ts` that imports `{ test, expect }` from "bun:test" and at TOP LEVEL calls an undefined name (e.g. `notDefinedAnywhere();` then a test) → `ok: false`, `reason` equals `crashReason("a.test.ts", "ReferenceError: notDefinedAnywhere is not defined")` (or at least contains the file and that error line — assert the exact string if bun's message matches), `runs` has the unit run with non-zero `exit_status`, `output` set.
  (b2) a test file that imports a missing module (`import { shout } from "./shout.ts";` used inside a test) → `ok: true`.
  (c) a test file `b.test.ts` with `import { test, expect } from 'bun:test';` that calls `describe("x", () => { test("y", () => { expect(shout("a")).toBe("A"); }); });` with `shout` imported from a missing module → the file on disk now has `import { test, expect, describe } from 'bun:test';`, `importsAdded` equals `["describe"]`, and `ok` is true. Also a file with nothing missing → `importsAdded` undefined and file bytes unchanged.
- A NEW job-API test file `server/src/http/jobsRedCrash.test.ts`, modelled on `server/src/http/jobsRedGreen.test.ts` (copy its fake-Ollama/server/project setup pattern; do not import from that test file and do not modify it). Cases:
  (d1) a red attempt whose test file crashes on load (e.g. top-level call of an undefined name) → the job records a `check_failed` event whose detail contains `crashed before any test ran`, and `job.protected_tests` has no entry for that test file at that point (e.g. after the next attempt is requested, or after the job ends — choose a deterministic observation point, e.g. let the next red attempt write a proper failing test and assert that before it the crash produced no protected entry; at minimum assert no protected_tests entry with the crashing file's sha256).
  (d2) a red attempt whose test only lacks the `describe` import (imports `{ test, expect }`, calls `describe`, and fails on an assertion or a missing module) → exactly one `red_test_imports_added` event whose detail names the task number, the file and `describe`, followed by a `red_passed` event (red accepted).

Relevant Files:
- server/src/jobs/taskRedGreen.ts (checkRedStage, RedResult)
- server/src/jobs/redCrash.ts, server/src/jobs/redCrash.test.ts (T1 helpers; read only)
- server/src/jobs/jobs.ts (checkRed ~line 3795; red handling ~line 3470-3485 for context; read only except checkRed)
- server/src/jobs/jobStore.ts (job event shape, kind: string)
- server/src/http/jobsRedGreen.test.ts (pattern for job-API red/green tests; read only)

Files Allowed To Change:
- server/src/jobs/taskRedGreen.ts
- server/src/jobs/jobs.ts (checkRed only, plus the import line)
- server/src/jobs/taskRedGreen.test.ts (new cases only; existing cases byte-for-byte unchanged)
- server/src/http/jobsRedCrash.test.ts (new)

Constraints:
- Follow existing repository patterns.
- Do not change unrelated behaviour.
- Do not introduce dependencies.
- Do not weaken tests; no existing `expect` line may change or be removed. If making this work seems to need an existing test's assertion changed, STOP and return BLOCKED naming the test.
- No git commits, no git stash/reset/restore/checkout/clean. The orchestrator commits.
- Run every command in the FOREGROUND with a timeout. Never background a command, never sleep-and-poll: the shell backgrounds calls that run over ~180s, so run test files in groups of about 8 files at most.
- Do not touch the owner's server (127.0.0.1:7789) or launchctl; do not start the fix-loop driver.

Tests:
cd /Users/ryankenny/Projects/CodingHarnessv2/server && bun test src/jobs/redCrash.test.ts src/jobs/taskRedGreen.test.ts src/http/jobsRedCrash.test.ts src/http/jobsRedGreen.test.ts src/http/jobsRefactor.test.ts src/http/jobsStages.test.ts src/http/jobsFailFirst.test.ts src/http/jobsSplitReset.test.ts && bun test src/http/jobsRedGreenOldJob.test.ts && bun run typecheck

Return:
- Summary
- Files changed
- Tests run
- Test result
- Unresolved issues
