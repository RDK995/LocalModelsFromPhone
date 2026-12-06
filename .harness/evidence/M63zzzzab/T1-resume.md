# M63zzzzab T1 - resumed run evidence

## Before
- 127.0.0.1:7799: GET / answered HTTP 401 (server up, auth required).
- Code commit: 6833d50d2134ce1b73a9fa7da1cb0c92d0cf1851
- liveRunId (read-only, code read first: neither it nor previewResume writes): {"status":"none","reason":"2 evidence runs hold a live feature of project e2e-front-end-screen, so the live run is not known"}
- previewResume 2026-11-10T16-56-56-580Z-6dqbvh: {"checkpointFound":false,"resumable":false,"reason":"no saved checkpoint for run 2026-11-10T16-56-56-580Z-6dqbvh (0 snapshots without run.json hold feature 58f011b2-9463-4589-886e-2f095dce6a3e, so no single checkpoint matches run 2026-11-10T16-56-56-580Z-6dqbvh)","stuckStage":null}
- previewResume 2026-11-10T10-31-13-818Z-9hursh: {"checkpointFound":true,"resumable":true,"reason":"run 2026-11-10T10-31-13-818Z-9hursh can be resumed at working","stuckStage":"working","point":{"jobId":"f88d18c6-0c28-44e5-afc5-f54f56f00ab9","jobIndex":1,"task":2,"startCommit":"32bdf6e772c970fa57329593b0bf90cb6b405673","stage":"working"}}
- Chosen: 9hursh (6dqbvh not resumable; 9hursh resumable).
- Job f88d18c6: state waiting_for_you, waiting_for task_question, current_task 1, stage working; worktree HEAD 32bdf6e772c970fa57329593b0bf90cb6b405673.
- Runner defaults: port 7799 (DEFAULT_TEST_PORT), home ~/.phone-models-test; 7789 is refused by the runner.

## Command
cd /Users/ryankenny/Projects/CodingHarnessv2/server && bun scripts/e2e-runner.ts --resume-from 2026-11-10T10-31-13-818Z-9hursh --features /Users/ryankenny/Projects/CodingHarnessv2/.harness/e2e/test-features.json --name e2e-front-end-screen
- Exit 1; start about 2026-11-10T20:33:2xZ; wall time 167 s.
- Full output (one line): FAIL e2e-front-end-screen (feature 58f011b2-9463-4589-886e-2f095dce6a3e): job f88d18c6-0c28-44e5-afc5-f54f56f00ab9 is waiting for task_question, which the runner does not answer
- No `fresh run:` line printed (grep of stdout and runner.log: none).

## New run folder
/Users/ryankenny/Projects/CodingHarnessv2/.harness/evidence/e2e/2026-11-10T20-36-09-686Z-62e7n2
- Code commit: 6833d50d2134ce1b73a9fa7da1cb0c92d0cf1851
- Resumed from: 2026-11-10T10-31-13-818Z-9hursh at job 1 task 2
- Result: FAIL
- Where it stopped: while the jobs were running, with the feature in state "running"
- The server's reason: job f88d18c6-0c28-44e5-afc5-f54f56f00ab9 is waiting for task_question, which the runner does not answer
runner.log tail:
2026-11-10T20:33:24.026Z kept: the earlier finished jobs and committed tasks; the feature's questions and answers; the approved scenarios and frozen checks; the feature and job plans
2026-11-10T20:33:24.026Z resumed from run 2026-11-10T10-31-13-818Z-9hursh at job 1 task 2
2026-11-10T20:34:32.683Z job f88d18c6 asked for package npm @types/react@18.2.0 (...); the runner allowed it
2026-11-10T20:34:36.740Z ... @types/react-dom@18.2.0 ...; allowed
2026-11-10T20:35:02.961Z ... @vitejs/plugin-react@4.2.3 ...; allowed
2026-11-10T20:35:05.017Z ... @vitejs/plugin-react@4.3.1 ...; allowed
2026-11-10T20:35:07.063Z ... react@18.3.1 ...; allowed
2026-11-10T20:36:09.686Z the run failed: job f88d18c6-0c28-44e5-afc5-f54f56f00ab9 is waiting for task_question, which the runner does not answer

## Rewind (job record events)
{"at":"2026-11-10T20:33:22.312Z","kind":"rewound_for_resume","detail":"run 2026-11-10T10-31-13-818Z-9hursh: task 2 restarts from commit 32bdf6e772c970fa57329593b0bf90cb6b405673"}
{"at":"2026-11-10T20:33:24.098Z","kind":"resumed","detail":"worktree reset to its last commit; working restarts"}

## src/main.tsx turn-down: NO
Search: parsed the job record events, took those from the newest rewound_for_resume (index 29) onward, filtered JSON of each for /main\.tsx/ -> 0 matches ("no such event"). Out-of-task reason wording searched for in code: "is not one of this task's files" (workerTurn.ts:134, taskGuards.ts:98) and redPaths.ts reason "points outside the project". None appear in the post-rewind events.
Red-stage events for task 2 after the rewind (only one):
{"at":"2026-11-10T20:34:15.371Z","kind":"red_passed","detail":"task 2: vite.config.test.ts fails as expected"}
(No red turn-down event. The red test was accepted on the first try.)
Other post-rewind kinds, in order: package_requested/allowed @types/react, @types/react-dom; react_pair_installed; task_retry; check_failed (typecheck exit 2); package_requested/allowed @vitejs/plugin-react 4.2.3 and 4.3.1, react@18.3.1; react_pair_installed; task_retry_fresh; loop_guard same_error (3 times); task_split_skipped; task_question.

## Where it stopped
Job f88d18c6: state waiting_for_you, waiting_for task_question, current_task 1 (task 2), stage working.
task_question (task 1 field, at 2026-11-10T20:36:08.347Z): "What should be the first step to resolve the repeated failure?" options: [Check if typescript is already in package.json devDependencies before adding it again; Manually run `bun install` first to ensure dependencies are installed before creating config files; Verify that the `src/` folder truly exists and is empty before adding `main.tsx`; Create `index.html` first without referencing `/src/main.tsx` to avoid import errors].
Worktree git log --oneline -5:
32bdf6e ken-code: task 1: Update package.json to include Vite, React, and their plugins in devDependencies, then install them.
42a6331 ken-code: checks frozen
695c8a5 Initial commit from the TypeScript starter kit

## Snapshot
/Users/ryankenny/.phone-models-test/moved-aside/2026-11-10T20-33-22-312Z-e2e-front-end-screen
It contains features/, jobs/, projects/, projects.json-entry.json, worktrees/ and NO run.json (the snapshot is of the live state of run 6dqbvh, which had no run.json). The older snapshot 2026-11-10T16-54-39-492Z-e2e-front-end-screen holds the run.json of run 9hursh.

## After
127.0.0.1:7799 GET / answered HTTP 401 (still up). 127.0.0.1:7789 never contacted.
