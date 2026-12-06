TASK M63zzzzo-T4 — the red stage supplies committed code files and reports corrected imports (FR211 (2), test (5)(d))

Tier: Mid (sonnet). Routing: reason_code ORDINARY_IMPLEMENTATION — threads a new input through checkRedStage and adds an event in jobs.ts, with a job-API test in a git worktree; ordinary implementation.

Read first: .harness/tasks/_M63zzzzo-rules.txt (session hard rules; obey all).

Context (already committed): redContentCheck (server/src/jobs/redContent.ts) takes a new optional input
`existingFiles?: ReadonlyMap<string, string>` (project-root-relative path -> text of existing committed code files) and returns
`importsCorrected?: { before: string; after: string }[]` (specifier as written before/after) when it rewrote a relative import of a
missing module to the one existing file exporting every imported name (helpers in server/src/jobs/redMissingImport.ts). Nothing
supplies existingFiles yet.

Goal (read FR211 (2) verbatim, .harness/requirements.md lines 4138-4191):
1. checkRedStage (server/src/jobs/taskRedGreen.ts ~70-125): build existingFiles from the worktree's COMMITTED code files —
   the paths `git ls-files` lists in the worktree (committed/tracked; use the module's existing git/run helpers if any, e.g. how
   changedPaths is computed), filtered to IMPORT_EXTENSIONS endings (.ts .tsx .js .jsx .mjs .cjs, exported from redTestShape.ts),
   excluding test files (isTestFile) and the test file itself, text read from the worktree. Pass it to redContentCheck. Keep it
   cheap: only build it for JS/TS test files, and skip files that cannot be read.
2. checkRedStage's write-back condition must include `content.importsCorrected !== undefined` (so the rewritten source is written
   to the test file), and RedResult gets `importsCorrected?: { before: string; after: string }[]` (doc comment citing FR211 (2)),
   copied into `added` like pathsCorrected.
3. jobs.ts (~4444-4452, beside the other red_test_paths_corrected events): when result.importsCorrected has entries, push one
   event `{ kind: "red_test_paths_corrected", detail }` with detail exactly
   `task <n>: <test file>: "<before>" -> "<after>"` (several corrections joined "; "), n 1-based. Put the detail builder next to the
   new helpers (e.g. `importsCorrectedDetail(taskNumber, testFile, corrections)` in redMissingImport.ts). Optionally, like
   pathsCorrected (jobs.ts ~3659), add a feedback sentence for the model when imports were corrected
   (`The server changed <test file>: "<before>" now reads "<after>", because the module it imported does not exist.`); keep it
   one line and only when importsCorrected is non-empty.

Acceptance Criteria (M63zzzzo-AC4), in a NEW test file server/src/http/jobsRedMissingImport.test.ts modelled on
server/src/http/jobsRedEndings.test.ts (same setup helpers, git worktree, fake models):
- A job whose project has a committed code file (e.g. src/word-counter.ts exporting `countWords`) and whose red-stage worker writes
  a test (e.g. src/count.test.ts, task files e.g. src/count.ts) that imports `{ countWords }` from a misnamed module
  (e.g. "./word_count") ends the red stage with the test file in the worktree reading `from "./word-counter"` and exactly one
  red_test_paths_corrected event whose detail is `task 1: <test file>: "./word_count" -> "./word-counter"`.
  Pick the task/test so that the corrected test then passes the rest of the red checks the way jobsRedEndings.test.ts's corrected
  case does (if the red unit run is needed, follow that file's approach).
- A unit test (may live in the same new file or server/src/jobs/redMissingImport.test.ts — append only) for importsCorrectedDetail's exact text.

Relevant Files:
- server/src/jobs/taskRedGreen.ts (checkRedStage, RedResult)
- server/src/jobs/jobs.ts (~4420-4455 red events; ~3659 feedback)
- server/src/jobs/redContent.ts, server/src/jobs/redMissingImport.ts, server/src/jobs/redTestShape.ts (IMPORT_EXTENSIONS)
- server/src/jobs/redEndings.ts (endingsCorrectedDetail/Feedback, for style)
- server/src/http/jobsRedEndings.test.ts, server/src/http/jobsRedClimbingPaths.test.ts (patterns)

Files Allowed To Change:
- server/src/jobs/taskRedGreen.ts
- server/src/jobs/jobs.ts
- server/src/jobs/redMissingImport.ts
- server/src/jobs/redMissingImport.test.ts (append only)
- server/src/http/jobsRedMissingImport.test.ts (new)

Constraints:
- Follow existing patterns. Prompts, schemas, the other red checks and events, the worker file guard, the protected test: unchanged.
- No dependencies. Do not weaken tests; no existing test file's expect lines change. If an existing test fails, stop and return
  BLOCKED naming file:line.
- Red -> Green -> Refactor: write the new tests first and see them fail; say in your return that you saw them fail.

Tests:
- cd server && bun test src/http/jobsRedMissingImport.test.ts src/http/jobsRedEndings.test.ts src/http/jobsRedClimbingPaths.test.ts src/jobs/redMissingImport.test.ts src/jobs/taskRedGreen.test.ts
- cd server && bun test src/jobs/redReplay.test.ts src/jobs/redReplayCertain.test.ts src/jobs/planReplay.test.ts
- cd server && bun run typecheck
(If src/jobs/taskRedGreen.test.ts does not exist, drop it from the command and say so.)

Return:
- the worker Return contract (Summary, Files Changed, Tests Run, Validation Artifact, Result, Current Commit, Handoff Artifact,
  Completed Work, Remaining Work, Unresolved Issues). Write test output to .harness/evidence/M63zzzzo-T4-worker.log. Include both
  replay score lines verbatim.
