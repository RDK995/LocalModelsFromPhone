# M63zzzz-T5 resume evidence

## Before
- Test server 127.0.0.1:7799 up (GET /v1/jobs without token returned 401).
- Live run id: 2026-11-10T10-31-13-818Z-9hursh (feature 58f011b2-..., the only live feature of project e2e-front-end-screen).
- Job f88d18c6: state waiting_for_you, waiting_for task_question, current_task 1 (0-based; reported as task 2), stage working. Worktree HEAD 32bdf6e772c970fa57329593b0bf90cb6b405673.

## Command
`cd server && bun scripts/e2e-runner.ts --resume-from 2026-11-10T10-31-13-818Z-9hursh --features /Users/ryankenny/Projects/CodingHarnessv2/.harness/e2e/test-features.json --name e2e-front-end-screen`
- Started 2026-11-10T16:54:39Z, exit status 1, wall time 137s. No --port, --home or --real-url passed (defaults: port 7799, ~/.phone-models-test).
- Full stdout/stderr (one line):
```
FAIL e2e-front-end-screen (feature 58f011b2-9463-4589-886e-2f095dce6a3e): job f88d18c6-0c28-44e5-afc5-f54f56f00ab9 is waiting for task_question, which the runner does not answer
```

## New run folder
- /Users/ryankenny/Projects/CodingHarnessv2/.harness/evidence/e2e/2026-11-10T16-56-56-580Z-6dqbvh
- - Resumed from: 2026-11-10T10-31-13-818Z-9hursh at job 1 task 2
- runner.log tail:
```
2026-11-10T16:54:41.203Z kept: the earlier finished jobs and committed tasks; the feature's questions and answers; the approved scenarios and frozen checks; the feature and job plans
2026-11-10T16:54:41.203Z resumed from run 2026-11-10T10-31-13-818Z-9hursh at job 1 task 2
2026-11-10T16:56:03.951Z job f88d18c6-0c28-44e5-afc5-f54f56f00ab9 asked for package npm vite@5.0.0 (Vite is required for the project to set up the vite.config.ts and support React development.); the runner allowed it
2026-11-10T16:56:22.167Z job f88d18c6-0c28-44e5-afc5-f54f56f00ab9 asked for package npm react@18.2.0 (React is required for the main.tsx to render components.); the runner allowed it
2026-11-10T16:56:56.579Z the run failed: job f88d18c6-0c28-44e5-afc5-f54f56f00ab9 is waiting for task_question, which the runner does not answer
```

## Where it stopped
- Job f88d18c6: state waiting_for_you, waiting_for task_question, current_task 1 (task 2), stage working. Same stop as Run 48 (task question the runner does not answer). Counts as PASS for this task.

## Worktree evidence
- Job events: `{"at":"2026-11-10T16:54:39.492Z","kind":"rewound_for_resume","detail":"run 2026-11-10T10-31-13-818Z-9hursh: task 2 restarts from commit 32bdf6e772c970fa57329593b0bf90cb6b405673"}` then `{"at":"2026-11-10T16:54:41.261Z","kind":"resumed","detail":"worktree reset to its last commit; working restarts"}`
- git log of job worktree: 32bdf6e task 1 commit; 42a6331 checks frozen; 695c8a5 Initial commit (no new commits after 32bdf6e).

## Moved-aside snapshot
- /Users/ryankenny/.phone-models-test/moved-aside/2026-11-10T16-54-39-492Z-e2e-front-end-screen/run.json
```json
{
  "run_id": "2026-11-10T10-31-13-818Z-9hursh",
  "feature_ids": [
    "58f011b2-9463-4589-886e-2f095dce6a3e"
  ],
  "job_ids": [
    "f88d18c6-0c28-44e5-afc5-f54f56f00ab9"
  ],
  "moved_at": "2026-11-10T16:54:39.492Z"
}
```

## After
- Test server 7799 still up (401 on tokenless GET). 127.0.0.1:7789 was never contacted (no --real-url given).
