TASK M63zzzs-T2 — red stage writes the corrected test back; out-of-worktree-ENOENT-only failure is not a valid red (FR189 (3) server half, (4))

Routing: tier Mid, model sonnet, reason_code ORDINARY_IMPLEMENTATION, detail "red-stage gate change parsing real bun test output; ordinary implementation with fixture-run test oracle".

Context (already built in T1, commit on this branch): `redContentCheck` (server/src/jobs/redContent.ts) now returns an optional `pathsCorrected?: { before: string; after: string }[]` and a rewritten `source` when a test path climbing above the project was corrected.

Build, in server/src/jobs/taskRedGreen.ts `checkRedStage` (line ~48; content check at ~82-89; unit run ~117-134):
1. Write the corrected source back to the test file when `content.pathsCorrected` is present (as is done today when `content.importsAdded.length > 0`; one write covering both), BEFORE lint and the unit run. Return `pathsCorrected` on the result (add optional `pathsCorrected?: { before: string; after: string }[]` to the RedResult type, absent when none), carried on every return path after the content check like `importsAdded` (the `...added` spread).
2. Safety net: after the unit run fails (non-zero) and after the existing crash checks, if EVERY failure in the run is an ENOENT on an absolute path OUTSIDE the worktree, it is NOT a valid red: return ok:false with a plain reason starting "Red stage:" that names the test file and the missing path(s) and says they are outside the job's project folder, so the test can never pass (tell it to read files from the test's own folder inside the project). If any failure is something else, or any ENOENT path is inside the worktree, it stays a valid red (ok:true) exactly as today. Compare paths realpath-aware (macOS /var vs /private/var) — resolve the worktree with realpathSync and also accept the raw path. Look at real `bun test` output for an ENOENT (write a throwaway fixture and run it) to choose the parsing; keep the parser a small pure exported function with its own unit tests.
Do not change any other behaviour of checkRedStage.

Relevant Requirements:
.harness/requirements.md FR189 (line 3253 onward, parts (3), (4), (6)) and AC188 (lines 4831-4840, (c), (e)).

Acceptance Criteria:
- A worktree fixture whose root-level red test climbs (`resolve(import.meta.dir, '..', 'x.ts')`, x.ts a task file) is corrected on disk before the unit run; the result carries pathsCorrected; the run then fails for the right reason (x.ts missing inside the worktree) and is a valid red.
- A red test whose only failures are ENOENT on an absolute path outside the worktree (e.g. reads a file via an absolute path under a different tmp dir, or via a non-literal path the T1 correction does not touch) returns ok:false with the plain reason.
- A red test failing with ENOENT on a path inside the worktree is still a valid red; a test with an ENOENT outside plus an ordinary assertion failure is still a valid red.
- Existing taskRedGreen tests pass with assertions unchanged.

Relevant Files:
- server/src/jobs/taskRedGreen.ts
- server/src/jobs/taskRedGreen.test.ts (fixture/worktree patterns to follow)
- server/src/jobs/redCrash.ts (crashBeforeTests, brokenRunnerNameOnly — model for the pure parser; you may put the new parser there or in taskRedGreen.ts)

Files Allowed To Change:
- server/src/jobs/taskRedGreen.ts
- server/src/jobs/redCrash.ts
- server/src/jobs/taskRedGreenClimbing.test.ts (new)

Constraints:
- Hard rules (unattended run): never push; never commit, never switch branches (the orchestrator commits on m63zzzs-red-climbing-paths); never touch main/master; never restart com.harness.server, never use launchctl; only GET requests to 127.0.0.1:7789 (none expected); do not start the fix-loop driver; never git stash, git reset --hard, git checkout -- <path>, git restore, git clean; leave other uncommitted files (e.g. .harness/evidence/e2e/**, round-log.md, untracked evidence, fixtures, reports/) untouched; no shell polling loops (no while/until, no sleep-and-check); run every command once in the foreground with a timeout, never backgrounded; never copy tokens into any file, log or message.
- 
Tests:
`cd server && bun test src/jobs/taskRedGreenClimbing.test.ts src/jobs/taskRedGreen.test.ts src/jobs/redCrash.test.ts src/jobs/redClimbingPaths.test.ts src/jobs/redContent.test.ts`

Also, always: `cd server && bun test src/jobs/planReplay.test.ts src/jobs/redReplay.test.ts` and `cd server && bun run typecheck`.

Return:
- Summary
- Files changed
- Tests run (exact commands, exit status, pass/fail counts)
- Test result
- Unresolved issues
