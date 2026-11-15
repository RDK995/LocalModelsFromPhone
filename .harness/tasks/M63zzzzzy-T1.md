TASK M63zzzzzy-T1  (tier: Mid, model sonnet, reason_code ORDINARY_IMPLEMENTATION, detail: one-argument change in checkRed's already-done path plus a non-trivial route test with set-up task, react-dom red test and happy-dom preload)

Read first: /Users/ryankenny/Projects/CodingHarnessv2/.harness/tasks/_M63zzzzzy-rules.txt (session rules; follow exactly).

Goal: FR241 (1). In server/src/jobs/jobs.ts checkRed (signature ~5094, takes `serverFiles?: readonly string[]`), the already-done path (~5155)
calls `this.guardAndCommit(job, taskIndex, [], testFile)`. Pass the red check's server files instead:
`this.guardAndCommit(job, taskIndex, [...(serverFiles ?? [])], testFile)`, so the file guard accepts the server's own files (manifest files of
allowed installs / restored packages and the screen preload / test set-up files the server wrote: bun.lock, package.json, bunfig.toml,
test/happydom.ts) and the task is committed with them and `task_already_done` is recorded (FR205 already-done rule itself unchanged).
Check: when the red-stage DOM preload is set (domPreloadForTest ~4088, `manifestFiles.push(...redSetup.files)` ~4089) BEFORE checkRed is called
at ~4090 with `[...new Set(manifestFiles)]` — confirm those files reach serverFiles; if the preload happens inside checkRed or after, make sure the
files the server wrote for this red check reach the already-done commit (smallest change). Do not change the file guard's rules for files the server did not write.

Red -> Green -> Refactor: write the new route test first, see it fail (guard rejects / no task_already_done), then implement.

Acceptance Criteria (new test file server/src/http/jobsRedAlreadyDoneServerFiles.test.ts; copy a route-test harness from
src/http/jobsRedAlreadyDone.test.ts and src/http/jobsDomTestPreload.test.ts (read only); TypeScript kit, red/green on):
 (1) a job whose plan has task 1 (set-up task) that writes and commits src/App.tsx, and task 2 whose files list src/App.tsx (or an earlier task lists it,
     per earlierTaskListsFile / FR224) and whose red test (fake worker) imports react-dom (e.g. `import { createRoot } from "react-dom/client"`)
     and passes at once against task 1's code; the server sets the happy-dom preload (dom_test_preload_set event) — use the same mechanism/stubs the
     existing DomTestPreload tests use for the install (say which);
 (2) expected: a `task_already_done` event for task 2; task 2's commit (git show --name-only of that commit in the job worktree) contains
     bunfig.toml, test/happydom.ts and bun.lock (and the test file); no guard check failure / file-guard rejection event for those files; the
     task is not turned down as passed-at-once.
- If the real happy-dom install is too slow or offline-sensitive, follow what jobsDomTestPreload.test.ts does (stubbed installer etc.).
- V1, V2, GR, TC pass; the new file passes. No existing test file edited; existing expect lines unchanged.

Relevant Files:
- server/src/jobs/jobs.ts (checkRed ~5094-5170, guardAndCommit ~5268, red stage ~4080-4095, domPreloadForTest ~4865)
- server/src/http/jobsRedAlreadyDone.test.ts, jobsDomTestPreload.test.ts, jobsRedPartlyDone.test.ts (patterns; do not edit)

Files Allowed To Change:
- server/src/jobs/jobs.ts
- server/src/http/jobsRedAlreadyDoneServerFiles.test.ts (new)

Constraints: follow existing patterns; no unrelated behaviour change; no new dependencies; do not weaken tests; no prompt/schema change.

Tests:
cd /Users/ryankenny/Projects/CodingHarnessv2/server && bun test src/http/jobsRedAlreadyDoneServerFiles.test.ts
then V1, GR, TC from the rules file, each its own foreground call.

Return: Summary; Files changed; Tests run (command, pass/fail counts); Test result (PASS/FAIL/BLOCKED); Unresolved issues.
