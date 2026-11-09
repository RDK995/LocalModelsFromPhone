TASK M63zzzo-T2 — the server's own allowed install does not count as the worker's red change; task files are never named as out-of-task

Routing: tier Mid, model sonnet, reason_code ORDINARY_IMPLEMENTATION, detail "wiring in jobs.ts workTask/checkRed and taskRedGreen.ts with a job-API test; care with the red stage's changed-file check and reset".

Goal:
(1) In the red stage, the files the server itself changed for this task (the whole manifestFiles list: owner-allowed install manifests such as package.json/bun.lock, the FR162 tsconfig.json, FR184's bunfig.toml/preload files) do not count as the worker's other changes, so a red finish that changed only the test file passes the only-the-test-file check and the install survives. (3) A path that is one of the task's files is never named in the out-of-task rejection; when every flagged path is a task file, red is not turned down for out-of-task paths and an out_of_task_checker_fault event records the dropped paths (the worker is not told).

Relevant Requirements:
.harness/requirements.md FR185 (1), (3), (4), (5) and AC184 (b), (c), (d) (grep -n 'FR185\|AC184' .harness/requirements.md and read those lines). Background: e2e run 2026-11-09T21-48-31-247Z-c0sinu — job 93fdfa37 task 1 made an owner-allowed npm install of @testing-library/svelte (package.json, bun.lock changed by the server), then finished red with only src/routes/+page.test.ts changed; checkRedStage reported "only the test file ... may change, but package.json, bun.lock also changed" because jobs.ts passes only redSetup.files as serverFiles, and the reset then threw the install away. T1 of this milestone (commit 85abdc63) already fixed the title/base-name part in server/src/jobs/redTestShape.ts; do not change that logic.

Acceptance Criteria:
- jobs.ts (red branch of workTask, ~line 3503-3505): after manifestFiles.push(...redSetup.files), checkRed is passed the deduplicated whole manifestFiles list ([...new Set(manifestFiles)]) as serverFiles. If any green-stage file check uses only greenSetup.files, it gets the same list (guardAndCommit already takes manifestFiles; confirm, change nothing that already works).
- A red finish where the worker changed another non-server file (e.g. src/other.ts) is still turned down with the existing "only the test file" reason and the worktree reset, as today.
- taskRedGreen.ts checkRedStage (~line 100): paths from outOfTaskPaths that are task files (compare without leading "./") are dropped before outOfTaskReason is built; the rejection names only the remaining paths. When the list was non-empty and every path was dropped, red is not turned down for out-of-task paths (it carries on to lint/unit as if the list were empty) and RedResult carries the dropped paths in a new optional field (e.g. outOfTaskCheckerFault?: string[]). Put the split in a small exported pure helper in server/src/jobs/redTestShape.ts (e.g. splitOutOfTaskPaths(paths, taskFiles) -> { kept, dropped }, not mutating inputs) so it can be unit tested directly; outOfTaskPaths itself normally never returns a task file, so the fault branch is defensive.
- jobs.ts checkRed: when the result has that field, push a job event kind "out_of_task_checker_fault" with a detail naming the task number and the dropped paths (like the red_test_imports_added event next to it). Nothing about it goes into the worker's feedback.
- Tests:
  (a) server/src/jobs/redTestShape.test.ts: new tests for the helper (a task path, with or without "./", lands in dropped; non-task paths stay in kept in order; inputs not mutated).
  (b) server/src/jobs/taskRedGreen.test.ts: a new checkRedStage test that serverFiles listing package.json and bun.lock lets a red finish changing those plus the test file pass the only-the-test-file check (if not already covered by an existing test — check first), and a test that out-of-task rejections never name a task file, if reachable; otherwise rely on (a).
  (c) a new job-API test file server/src/http/jobsRedInstall.test.ts modelled on server/src/http/jobsDomTestPreload.test.ts and server/src/http/jobsPackages.test.ts (fake installRunner in taskLimits, made-up model replies): a red/green TypeScript job whose task 1 asks for an owner-allowed npm package (the fake install runner changes package.json and writes bun.lock), then finishes red with only the test file changed -> red passes (red_passed event / stage passed) and package.json and bun.lock are still changed in the worktree after red (e.g. read them before green or check the task commit); a second case where after the allowed install the worker also changes another non-server file and finishes red -> red is turned down with the "only the test file" reason and that file is reset. Use a package name that does NOT trigger FR184's DOM preload (not @testing-library/* or react-dom), unless you deliberately also cover that.
- Unchanged (FR185 (5)): prompts, FR181/FR183 checks, FR182's specifier and slash-literal rules, FR184's set-up, green checks, the loop guard, the Python path. Existing tests' assertions unchanged. If an existing made-up model answer must be edited (assertions unchanged), list each edit in your return.

Relevant Files:
- server/src/jobs/jobs.ts (workTask red branch ~3495-3520; checkRed ~3899-3940; guardAndCommit ~3970; the allowed-install branch ~3440-3475 where manifestFiles is filled)
- server/src/jobs/taskRedGreen.ts (checkRedStage ~46-125, RedResult ~31)
- server/src/jobs/redTestShape.ts (outOfTaskPaths, outOfTaskReason)
- server/src/jobs/packageInstall.ts (MANIFEST_FILES)
- server/src/http/jobsDomTestPreload.test.ts, server/src/http/jobsPackages.test.ts (job-API test patterns with installRunner)

Files Allowed To Change:
- server/src/jobs/jobs.ts
- server/src/jobs/taskRedGreen.ts
- server/src/jobs/redTestShape.ts (add the helper only; do not change T1's logic)
- server/src/jobs/redTestShape.test.ts (add tests only)
- server/src/jobs/taskRedGreen.test.ts (add tests only)
- server/src/http/jobsRedInstall.test.ts (new)
- .harness/evidence/M63zzzo-T2-worker.log (your evidence log)

Constraints:
- Follow existing repository patterns. Do not change unrelated behaviour. No new dependencies. Do not weaken tests.
- Hard rules (unattended run): never push; never commit, merge into or switch to main/master (do not commit at all and do not switch branches; the orchestrator commits); never restart com.harness.server, never use launchctl; only GET requests to 127.0.0.1:7789 (127.0.0.1:7799 is a test server); never git stash, git reset --hard, git checkout -- <path>, git restore, git clean; leave other uncommitted files (e.g. .harness/evidence/e2e/**, round-log.md, untracked evidence, server/fixtures/plan-replies/replies/*, reports/, research_notes/) untouched; no shell polling loops (no while/until, no sleep-and-check); run every command once in the foreground with a timeout, never backgrounded; never copy tokens into any file, log or message. Package downloads from the normal registry are allowed if needed (none expected).
- Tests: only the focused tests named under Tests, each bun test group in the foreground (about 8 files at most per command). Never run the whole server suite.
- Existing tests' assertions must stay unchanged (no expect line changed or removed in an existing test file). Adding new tests is fine. If the fix seems to need an existing assertion changed, stop and return BLOCKED with the reason.
- Build Red -> Green -> Refactor: write the new tests first and see them fail, then implement.

Tests:
cd /Users/ryankenny/Projects/CodingHarnessv2/server && bun test src/jobs/redTestShape.test.ts src/jobs/taskRedGreen.test.ts src/jobs/packageInstall.test.ts && bun test src/http/jobsRedInstall.test.ts src/http/jobsDomTestPreload.test.ts src/http/jobsPackages.test.ts src/http/jobsReactTsconfig.test.ts && bun test src/http/jobsRedTestShape.test.ts src/http/jobsRedGreen.test.ts src/http/jobsRedGate.test.ts src/http/jobsPlanRedGreen.test.ts && bun test src/http/jobsLockfileSync.test.ts src/http/jobsInteractionDeps.test.ts src/jobs/planReplay.test.ts && bun run typecheck

Return:
- Summary
- Files changed
- Tests run
- Test result (pass/fail counts per command, typecheck exit)
- Any made-up model answer edits (file, what changed)
- Unresolved issues

Previous Attempt(s):
- Attempt 3 (Mid, sonnet): implemented everything in the packet; the work is STILL IN THE WORKING TREE, uncommitted (jobs.ts, taskRedGreen.ts, redTestShape.ts splitOutOfTaskPaths, new tests in redTestShape.test.ts and taskRedGreen.test.ts, new server/src/http/jobsRedInstall.test.ts). Keep it; do not redo it or undo it. All groups passed (126/0, 22/0, 43/0, 17/0, typecheck 0). Verifier FAIL (.harness/evidence/M63zzzo-T2-verifier.log): the AC2 behaviour has no test — the checkRedStage branch where every flagged path is a task file (red carries on, RedResult.outOfTaskCheckerFault set), "the rejection never names a task file" through the real decision, and the out_of_task_checker_fault event are code-only, because outOfTaskPaths never returns a task file so the branch cannot be reached through checkRedStage's inputs.
  What this attempt must add: make the decision testable without a test-only seam, e.g. extract a pure exported function (in redTestShape.ts or taskRedGreen.ts) that takes (testFile, flagged paths, taskFiles, fileOwners) and returns either a rejection reason built only from non-task paths, or "carry on" plus the dropped paths when every path was a task file (or "carry on" with nothing when the list is empty); checkRedStage uses it; jobs.ts's event push stays as it is. Add unit tests: mixed list -> reason names only the non-task path and none of the task files (with and without "./"); all-task list -> no rejection and dropped == those paths; empty -> no rejection, no dropped; inputs not mutated. If you can also cover the jobs.ts event push with a focused test without a test-only seam, do; otherwise say so. Then re-run every Tests group.

Escalated: Top (attempt 4) — after a Mid attempt failed verification on test coverage of AC2.
