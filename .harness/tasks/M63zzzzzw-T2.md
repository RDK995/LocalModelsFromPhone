TASK M63zzzzzw-T2  (tier: Mid, model sonnet, reason_code ORDINARY_IMPLEMENTATION, detail: new optional gate in checkRedStage plus jobs.ts wiring and a real-tsc test worktree)

Read first: /Users/ryankenny/Projects/CodingHarnessv2/.harness/tasks/_M63zzzzzw-rules.txt (session rules; follow exactly).
Already done (T1, commit 454e946b): the matcher-message repair (rule matcher-message-dropped) in redContentCheck/redEditRepairs/checkRedStage/jobs.ts.

Goal:
FR239 (1) "Typecheck gate" in checkRedStage (server/src/jobs/taskRedGreen.ts 100-~215).
- New OPTIONAL input `typecheckFile?: string` (the project's one-file typecheck template, `{file}` replaced by the test file as lint
  does). When absent or empty, today's checks run unchanged.
- jobs.ts checkRed (~5058, where `lintFile: project?.commands?.lint_file ?? defaults.lint_file` is passed) also passes
  `typecheckFile: project?.commands?.typecheck_file ?? defaults.typecheck_file` (same source as fileCommands at ~3938).
- After the lint and before the unit run: run the command (argv built like lintArgv) in the worktree with the same timeout.
  * Exit 0, or no output line names the test file (with or without `{file}` in the command) -> pass (so a checker that cannot start,
    e.g. no tsconfig / no pyright, never turns a test down).
  * Timeout -> recorded as a red run (exit_status 1, output saying it did not finish), does NOT reject; continue to the unit run.
  * Otherwise run the output through filterRedTypecheck (server/src/jobs/redEditCheck.ts) with redEditRepairs computed on the test as
    written after the content-stage corrections (read redEditRepairs' inputs and supply them as runFileChecks/workerActions.ts ~217
    does), so lines it already handles do not count (bun:test names it adds, bun globals, rewritten specifiers, imports of task code
    files the green stage will write, and T1's dropped messages). If any remaining line names the test file -> reject with new
    RED_RULES row `typecheck-failed` (redRules.ts, beside `lint-failed`, module taskRedGreen, decision reject) whose plain reason
    (helper like lintFailedReason) names the test file and the command and tells the model to fix the type errors in the test file;
    `output` = the remaining lines via failureOutputForModel(…, [testFile]). Return {ok:false} like lint-failed does (with `...added`),
    so the test is not protected and the stage stays red.
  * Every run is pushed to `runs` (it is recorded as a "red" check like the lint; check how jobs.ts records lint runs as red checks and
    make sure the typecheck run is recorded the same way).

Red -> Green -> Refactor: write the new tests first, see them fail, then implement.

Relevant Requirements: FR239 (1), (4); AC238. Milestone criterion M63zzzzzw-AC2.

Acceptance Criteria (new test files only):
- server/src/jobs/redTypecheckGate.test.ts — checkRedStage with typecheckFile "bunx tsc --noEmit" (or the TS default typecheck_file;
  check defaults) in a temp TypeScript git worktree that HAS a tsconfig.json (see how existing checkRedStage tests set up worktrees,
  e.g. src/jobs/redContent.test.ts / redMissingImport.test.ts; tsc must really run — if bunx tsc needs the server's typescript, point
  to it the way other tests do or use the server's node_modules/.bin/tsc; a real typecheck is required):
  (a) this run's red test from fixture server/fixtures/red-tests/tests/2026-11-15T16-47-03-452Z-yf1yca__e5d423bb__t0-a2.json is
      corrected (five toBe messages dropped) and then ACCEPTED as red (ok true, typecheck run recorded);
  (b) a red test with another type error of its own (e.g. a number passed to a string parameter of a local function) -> ok false,
      reason from `typecheck-failed` naming the test file and command, output shows the remaining line(s);
  (c) a red test whose only type errors are a missing import of a task code file (task file not yet written) passes red;
  (d) a typecheck command whose output names no line of the test file (e.g. a command that prints an unrelated error and exits 1)
      never turns the test down;
  (e) without typecheckFile, the same (b) input is not turned down by a typecheck (today's checks unchanged);
  (f) RED_RULES has `typecheck-failed` with decision "reject".
- server/src/http/jobsRedTypecheckGate.test.ts — through the route (copy an existing red route test harness, e.g.
  src/http/jobsRedGreen.test.ts or jobsRedEditCheck.test.ts): a red finish whose test has an own type error, with the project's
  typecheck_file set to a command that really reports it on that file (a tsconfig in the worktree, or a small stub script that prints a
  `<testFile>(3,5): error TS2345: ...` line and exits 1 if that is how route tests stub checkers), is turned down with the typecheck
  reason, the test is not protected and the stage stays red (the worker gets the reason; next finish still in red).
- U1 (note: 7 failures in src/jobs/redTaskFileImport.test.ts are pre-existing at baseline, identical names; any OTHER failure counts),
  R1, R2, GR, TC pass; the two new files pass. Existing tests' expect lines unchanged — if an existing route test now fails because the
  default typecheck rejects its red test, STOP and report which (do not edit it).

Relevant Files:
- server/src/jobs/taskRedGreen.ts (checkRedStage), server/src/jobs/redRules.ts (RED_RULES, lintFailedReason ~400),
  server/src/jobs/redEditCheck.ts (redEditRepairs, filterRedTypecheck), server/src/jobs/workerActions.ts (~217 runFileChecks — how it
  builds redEditRepairs inputs; read only), server/src/jobs/jobs.ts (checkRed ~5040-5100, fileCommands ~3938), defaults for
  typecheck_file (grep typecheck_file in server/src/jobs/allowList.ts / createProject.ts).

Files Allowed To Change:
- server/src/jobs/taskRedGreen.ts
- server/src/jobs/redRules.ts
- server/src/jobs/redEditCheck.ts (only if an export is needed)
- server/src/jobs/jobs.ts
- server/src/jobs/redTypecheckGate.test.ts (new)
- server/src/http/jobsRedTypecheckGate.test.ts (new)

Constraints:
- Follow existing patterns (comment naming FR239 (1)). Do not change filterRedTypecheck's rules, runFileChecks, the lint or unit-run
  checks or their texts. No dependencies, no prompt/schema change. Do not build the green send-back (T3).

Tests:
cd /Users/ryankenny/Projects/CodingHarnessv2/server && bun test src/jobs/redTypecheckGate.test.ts src/http/jobsRedTypecheckGate.test.ts
then U1, R1, R2, GR, TC.

Return:
- Summary
- Files changed
- Tests run (each command, pass/fail counts)
- Test result
- Unresolved issues

Previous Attempt(s):
- Attempt 3 (Mid, sonnet): gate implemented in the working tree (taskRedGreen.ts +24, redRules.ts +11, jobs.ts +1 wiring; new files
  redTypecheckGate.test.ts and jobsRedTypecheckGate.test.ts, 8/8 pass; U1 only the 7 pre-existing redTaskFileImport failures; R2 38/0;
  GR 16/0; TC 0). That work IS still on disk, uncommitted — start from it, re-read it, do not redo it blindly. Returned BLOCKED (as this
  packet then required) because R1 had 4 new failures with the wiring on (confirmed by commenting the jobs.ts wiring out):
    jobsRedEditCheck.test.ts AC4 (attempt-2 draft with no bun:test import), jobsRedEditCheck.test.ts AC5,
    jobsRedGreen.test.ts "M63p-AC2: ...only a typecheck error from a missing import is accepted as red",
    jobsRedCrash.test.ts "AC173 (b),(e): a red test file that crashes on load is sent back and never protected".
  Worker's diagnosis (a claim; verify it): AC173 and M63p-AC2 run the default `bunx tsc --noEmit` in worktrees with no bun:test types, so
  tsc reports errors on the test file nothing handles; AC4/AC5's stub prints TS2582/TS2593/TS2304 lines for describe/it/expect even after
  the red check added the bun:test import, and the repairs computed on the corrected source no longer count them as handled.

Escalated: tier (Top, opus; reason: attempt 3 non-PASS)

Amended guidance for this attempt (orchestrator decisions, in scope of FR239 (1)):
1. Handled lines = repairs computed on the test as the model wrote it UNION the repairs on the corrected source. FR239 (1) lists
   "bun:test names it adds" as handled, so names the content stage added stay handled even when a checker still reports them.
2. A checker that cannot judge the test never turns it down (FR239 (1) "a checker that cannot start ... never turns a test down"): if
   the remaining test-file lines are only the environment failing to resolve the runner itself (e.g. TS2307 "Cannot find module
   'bun:test'" or its type declarations), the gate passes. Implement this generically in taskRedGreen.ts (not by editing
   filterRedTypecheck's existing rules) and add a unit case for it in redTypecheckGate.test.ts.
3. Diagnose each of the four failures from its actual typecheck output first. If after 1 and 2 an existing test still fails only
   because the gate now — correctly per FR239 — turns down its red test for a genuine type error of the test's own before the later
   check the test asserts, you MAY edit that test's setup (e.g. its project typecheck_file set to a passing stub, or a tsconfig/stub
   change) keeping every expect line byte-identical; list each such edit and why under Summary. Never change, remove or add an expect
   line in an existing test; if that would be needed, return BLOCKED naming it.
Files Allowed To Change (added for this attempt): server/src/http/jobsRedEditCheck.test.ts, server/src/http/jobsRedGreen.test.ts,
server/src/http/jobsRedCrash.test.ts — setup only, expect lines unchanged.
