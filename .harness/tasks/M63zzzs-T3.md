TASK M63zzzs-T3 — job records red_test_paths_corrected with plain feedback; job-API test (FR189 (3) job half, (5))

Routing: tier Mid, model sonnet, reason_code ORDINARY_IMPLEMENTATION, detail "event wiring in jobs.ts mirroring red_test_imports_added, proven through the job API".

Context (already built on this branch): `checkRedStage` (server/src/jobs/taskRedGreen.ts) returns optional `pathsCorrected?: { before: string; after: string }[]` when the red test's climbing paths were corrected and written back; `redContentCheck` does the correction.

Build, in server/src/jobs/jobs.ts beside the `red_test_imports_added` event (~line 3950):
1. When `result.pathsCorrected?.length`, push an event `{ kind: "red_test_paths_corrected", detail }` whose detail names the task number (taskIndex + 1), the test file, and each before -> after. Put the detail builder as a small pure exported helper beside `importsAddedDetail` (server/src/jobs/redCrash.ts:253), e.g. `pathsCorrectedDetail(taskNumber, testFile, corrections)`.
2. One plain feedback sentence to the worker/model saying the server changed the test's paths because they pointed outside the project (e.g. "The server changed <test file>: <before> now reads <after>, because '..' pointed outside the project."). Find how the red_test_imports_added case reaches the model's feedback (search jobs.ts / redCrash.ts / prompt-building code for importsAdded) and follow the same route exactly. If imports-added has no feedback route, add the sentence where the job's red-stage feedback to the model is assembled, without changing any existing prompt text.
3. A job-API test (new server/src/http/jobsRedClimbingPaths.test.ts) modelled on server/src/http/jobsRedTestShape.test.ts (see its red_test_imports_added test ~line 197) and server/src/http/jobsRedCrash.test.ts (~193-198): a red/green job whose made-up model answer writes a root-level red test with `resolve(import.meta.dir, '..', '<task file>')` ends up with the corrected test on disk / in the locked test, a `red_test_paths_corrected` event with the before/after, and the feedback sentence. Plus a unit test for the detail helper.

Relevant Requirements:
.harness/requirements.md FR189 (line 3253 onward, parts (3), (5), (6)) and AC188 (lines 4831-4840, (d), (e)).

Acceptance Criteria:
- Through the job API, the climbing red test is locked with the corrected path, the event `red_test_paths_corrected` records task number, test file and each before/after, and the feedback says so.
- Existing jobs*/red* tests pass with assertions unchanged.

Relevant Files:
- server/src/jobs/jobs.ts (~3935-3960)
- server/src/jobs/redCrash.ts (importsAddedDetail ~253)
- server/src/http/jobsRedTestShape.test.ts, server/src/http/jobsRedCrash.test.ts (patterns)

Files Allowed To Change:
- server/src/jobs/jobs.ts
- server/src/jobs/redCrash.ts
- server/src/jobs/redCrash.test.ts is NOT allowed (existing); put the helper unit test in the new API test file or a new server/src/jobs/redPathsDetail.test.ts
- server/src/jobs/redPathsDetail.test.ts (new, optional)
- server/src/http/jobsRedClimbingPaths.test.ts (new)
- the file that assembles the red-stage feedback to the model, only if step 2 needs it (name it in your return)

Constraints:
- Hard rules (unattended run): never push; never commit, never switch branches (the orchestrator commits on m63zzzs-red-climbing-paths); never touch main/master; never restart com.harness.server, never use launchctl; only GET requests to 127.0.0.1:7789 (none expected); do not start the fix-loop driver; never git stash, git reset --hard, git checkout -- <path>, git restore, git clean; leave other uncommitted files (e.g. .harness/evidence/e2e/**, round-log.md, untracked evidence, fixtures, reports/) untouched; no shell polling loops (no while/until, no sleep-and-check); run every command once in the foreground with a timeout, never backgrounded; never copy tokens into any file, log or message.
- 
Tests:
`cd server && bun test src/http/jobsRedClimbingPaths.test.ts src/http/jobsRedTestShape.test.ts src/http/jobsRedGate.test.ts src/http/jobsRedCrash.test.ts` (plus src/jobs/redPathsDetail.test.ts if created)
Also `cd server && bun test src/http/jobsRedGreen.test.ts src/http/jobsPlanRedGreen.test.ts`

Also, always: `cd server && bun test src/jobs/planReplay.test.ts src/jobs/redReplay.test.ts` and `cd server && bun run typecheck`.

Return:
- Summary
- Files changed
- Tests run (exact commands, exit status, pass/fail counts)
- Test result
- Unresolved issues
