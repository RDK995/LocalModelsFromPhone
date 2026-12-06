TASK M63zzzzp-T2 — checkRedStage passes the worktree's package.json name to the red content check; job-API test of the package-root rewrite (FR212 (1), AC211 (e))

Tier: Mid (sonnet). Routing: reason_code ORDINARY_IMPLEMENTATION — threads one optional input through checkRedStage plus a job-API test modelled on an existing one.

Read first: .harness/tasks/_M63zzzzp-rules.txt (session hard rules; obey all). FR212 in .harness/requirements.md (grep -n FR212).

Context: T1 (commit 7dff8a3e) added the optional `packageName?: string` input to redContentCheck (server/src/jobs/redContent.ts) and the
rewrite in server/src/jobs/redTaskFileImport.ts. checkRedStage (server/src/jobs/taskRedGreen.ts) does not pass it yet. jobs.ts already
reports result.importsCorrected as one red_test_paths_corrected event via importsCorrectedDetail (server/src/jobs/jobs.ts ~line 4451)
and feedback via importsCorrectedFeedback; those must not change.

Goal:
1. In checkRedStage, read `<worktree>/package.json` (if it exists and parses as JSON with a string `name`), and pass that name as
   `packageName` to redContentCheck. Missing/unreadable/invalid package.json or non-string name -> packageName undefined (no throw).
   No other behaviour of checkRedStage changes.
2. New job-API test file server/src/http/jobsRedTaskFileImport.test.ts, modelled on server/src/http/jobsRedMissingImport.test.ts (same
   harness/fakes): a TypeScript job in a git worktree whose committed package.json has "name": "kit-typescript"; a task with files
   src/index.ts and package.json and test src/index.test.ts; the model's red test is
   `import { countWords } from "kit-typescript";` + a test using countWords with expect. Assert: after the red stage the test file in the
   worktree reads `from "./index"` (and no longer "kit-typescript"); exactly one job event of kind red_test_paths_corrected whose
   detail is `task <n>: src/index.test.ts: "kit-typescript" -> "./index"` (build the expected with importsCorrectedDetail or a literal).
   If the harness makes it simpler, also (optional) a direct checkRedStage test in a temp git worktree.

Acceptance Criteria (M63zzzzp-AC5):
- The job-API test above passes; the event appears once and names before and after specifiers.

Relevant Files:
- server/src/jobs/taskRedGreen.ts (checkRedStage, committedCodeFiles)
- server/src/http/jobsRedMissingImport.test.ts (pattern), server/src/jobs/redContent.ts (read only)

Files Allowed To Change:
- server/src/jobs/taskRedGreen.ts
- server/src/http/jobsRedTaskFileImport.test.ts (new)

Constraints:
- Follow existing patterns; no dependencies; do not weaken tests; no existing test file edits.
- Red first: write the new test and see it fail (rewrite absent) before changing taskRedGreen.ts; say so in your log.
- If any EXISTING test fails, do not edit it: return BLOCKED/FAIL with file:line, expected and received verbatim.

Tests:
- cd server && bun test src/http/jobsRedTaskFileImport.test.ts src/http/jobsRedMissingImport.test.ts src/http/jobsRedEndings.test.ts src/jobs/taskRedGreen.test.ts src/jobs/redTaskFileImport.test.ts
- cd server && bun test src/jobs/planReplay.test.ts src/jobs/redReplay.test.ts src/jobs/redReplayCertain.test.ts
- cd server && bun run typecheck

Return:
- the worker Return contract (Summary, Files Changed, Tests Run, Validation Artifact, Result, Current Commit, Handoff Artifact,
  Completed Work, Remaining Work, Unresolved Issues). Write test output to .harness/evidence/M63zzzzp-T2-worker.log with pass/fail
  counts per command and the replay score lines verbatim.
