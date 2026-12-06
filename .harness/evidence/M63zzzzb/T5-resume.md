# M63zzzzb T5 - resumed run evidence

## Attempt 3 (FAIL, fresh run fallback)

### Before
- 127.0.0.1:7799: GET / answered HTTP 401 (up, auth required).
- Code read first: liveRunId and previewResume only read (readdir/readFile/git rev-parse); nothing copied or moved. Called read-only.
- liveRunId: {"status":"none","reason":"3 evidence runs hold a live feature of project e2e-front-end-screen, so the live run is not known"}
- previewResume 2026-11-10T20-36-09-686Z-62e7n2: {"checkpointFound":true,"resumable":true,"reason":"run 2026-11-10T20-36-09-686Z-62e7n2 can be resumed at working","stuckStage":"working","point":{"jobId":"f88d18c6-0c28-44e5-afc5-f54f56f00ab9","jobIndex":1,"task":2,"startCommit":"32bdf6e772c970fa57329593b0bf90cb6b405673","stage":"working"}}
- previewResume 2026-11-10T16-56-56-580Z-6dqbvh: {"checkpointFound":true,"resumable":true,"reason":"run 2026-11-10T16-56-56-580Z-6dqbvh can be resumed at working","stuckStage":"working","point":{"jobId":"f88d18c6-0c28-44e5-afc5-f54f56f00ab9","jobIndex":1,"task":2,"startCommit":"32bdf6e772c970fa57329593b0bf90cb6b405673","stage":"working"}}
- previewResume 2026-11-10T10-31-13-818Z-9hursh: {"checkpointFound":true,"resumable":true,"reason":"run 2026-11-10T10-31-13-818Z-9hursh can be resumed at working","stuckStage":"working","point":{"jobId":"f88d18c6-0c28-44e5-afc5-f54f56f00ab9","jobIndex":1,"task":2,"startCommit":"32bdf6e772c970fa57329593b0bf90cb6b405673","stage":"working"}}
- Chosen: 62e7n2 (first of the three that previewResume called resumable).
- Job f88d18c6: state waiting_for_you, waiting_for task_question, current_task 1, stage working; worktree HEAD 32bdf6e772c970fa57329593b0bf90cb6b405673.
- Code commit: 85ab79afc86ea250c8f5c1af288fd6dec3164aec
- Defaults: port 7799, home ~/.phone-models-test.

### Command
cd /Users/ryankenny/Projects/CodingHarnessv2/server && bun scripts/e2e-runner.ts --resume-from 2026-11-10T20-36-09-686Z-62e7n2 --features /Users/ryankenny/Projects/CodingHarnessv2/.harness/e2e/test-features.json --name e2e-front-end-screen
- Start 2026-11-10T21:15:30Z. Did not finish within the 600000 ms foreground timeout (still running at 21:25:34Z). No exit status.
- Output so far (whole file):
  fresh run: No saved checkpoint for run 2026-11-10T20-36-09-686Z-62e7n2 (2 snapshots without run.json hold feature 58f011b2-9463-4589-886e-2f095dce6a3e, so no single checkpoint matches run 2026-11-10T20-36-09-686Z-62e7n2), so a fresh run is done.

### Finding
previewResume said resumable but the real prepareResume said no single checkpoint matches, so the runner did a FRESH run (not a resume). Preview and real resolution disagree: preview did not take the "no checkpoint" path, probably because liveRunId did not equal 62e7n2 yet resolveCheckpoint differed in the live feature id used (preview runs after the earlier snapshot state; real run saw 2 run.json-less snapshots: 20-33-22-312Z and the live-state one). Not diagnosed further (no code change allowed).

### New run folder
Not finalised (run still going, no report.md yet at the time of writing). No Resumed from / Result lines. No rewound_for_resume or resumed events (fresh run).

### Out-of-task warnings / red-stage events
Not collected: it is a fresh run in progress, not a resume.

### Snapshot
New moved-aside snapshot: /Users/ryankenny/.phone-models-test/moved-aside/2026-11-10T21-15-31-180Z-e2e-front-end-screen (features/, jobs/, projects/, projects.json-entry.json, worktrees/; NO run.json). The live test-home state of run 62e7n2 (stuck job f88d18c6) was moved here by the fresh run.

### After
127.0.0.1:7799 GET / answered HTTP 401 (still up). 127.0.0.1:7789 never contacted.

## Attempt 4 (PASS: resumed, no fresh-run fallback)

### Before
- Code read first: resolveCheckpoint (server/scripts/e2e-checkpoint.ts:63) and liveRunId (:96) only read (existsSync/readdirSync/readFileSync); nothing copied, moved or reset. Called read-only via bun -e. previewResume was NOT used to choose (attempt 3 showed it disagrees with the runner).
- Why previewResume disagreed: prepareResume (:358) first moves the live state aside (moveAside, with run.json only when liveRunId finds the live run), and only then calls resolveCheckpoint. So the real resolver sees one more snapshot than previewResume does. Matching by feature id needs exactly one run.json-less snapshot holding the feature; extra move-asides without run.json make that ambiguous. Matching by run.json is not affected.
- Processes before: no e2e-runner or test-server process. ~/.phone-models-test/server.pid = 28570, not alive (ps -p 28570 found nothing), so prepareResume's live-pid refusal does not apply.
- 127.0.0.1:7799 before (GET /): no answer (curl code 000). The test server from attempt 3 was down; the runner starts its own test server (scripts/test-server.ts start), so this was expected.
- liveRunId: {"status":"none","reason":"0 evidence runs hold a live feature of project e2e-front-end-screen, so the live run is not known"}
- resolveCheckpoint 2026-11-10T20-36-09-686Z-62e7n2: {"status":"none","reason":"2 snapshots without run.json hold feature 58f011b2-9463-4589-886e-2f095dce6a3e, so no single checkpoint matches run 2026-11-10T20-36-09-686Z-62e7n2"}
- resolveCheckpoint 2026-11-10T16-56-56-580Z-6dqbvh: {"status":"none","reason":"2 snapshots without run.json hold feature 58f011b2-9463-4589-886e-2f095dce6a3e, so no single checkpoint matches run 2026-11-10T16-56-56-580Z-6dqbvh"}
- resolveCheckpoint 2026-11-10T10-31-13-818Z-9hursh: {"status":"found","folder":"/Users/ryankenny/.phone-models-test/moved-aside/2026-11-10T16-54-39-492Z-e2e-front-end-screen","by":"run_json","runJson":{"run_id":"2026-11-10T10-31-13-818Z-9hursh","feature_ids":["58f011b2-9463-4589-886e-2f095dce6a3e"],"job_ids":["f88d18c6-0c28-44e5-afc5-f54f56f00ab9"],"moved_at":"2026-11-10T16:54:39.492Z"}}
- Why the newer two do not resolve: no snapshot's run.json names 62e7n2 or 6dqbvh (only moved-aside/2026-11-10T16-54-39-492Z-e2e-front-end-screen has a run.json, naming 9hursh). Feature-id matching then finds 2 run.json-less snapshots holding feature 58f011b2 (2026-11-10T20-33-22-312Z and 2026-11-10T21-15-31-180Z, the second written by attempt 3's fresh run), so it is ambiguous. The 9hursh match is by run.json and stays single after the runner's own move-aside.
- Chosen: 2026-11-10T10-31-13-818Z-9hursh (newest of the three that the real resolver finds as a single match).
- Checkpoint job f88d18c6 (snapshot record): state waiting_for_you, waiting_for task_question, current_task 1, stage working; worktree path /Users/ryankenny/.phone-models-test/worktrees/f88d18c6-0c28-44e5-afc5-f54f56f00ab9, base_commit 695c8a5f28dd7b1bddf9f01f1cf5da67b8930fec. Snapshot worktree HEAD: `git -C <snapshot>/worktrees/f88d18c6-...` -> "fatal: not a git repository: (null)" (its .git link points at the live path). The rewind event names the restart commit 32bdf6e772c970fa57329593b0bf90cb6b405673.
- Code commit: 85ab79afc86ea250c8f5c1af288fd6dec3164aec (branch m63zzzzb-certain-only-out-of-task).
- Defaults: DEFAULT_TEST_PORT = 7799; defaultTestHome() = ~/.phone-models-test (PHONE_MODELS_TEST_HOME unset). Not 7789, not ~/.phone-models.

### Command
cd /Users/ryankenny/Projects/CodingHarnessv2/server && bun scripts/e2e-runner.ts --resume-from 2026-11-10T10-31-13-818Z-9hursh --features /Users/ryankenny/Projects/CodingHarnessv2/.harness/e2e/test-features.json --name e2e-front-end-screen
- Foreground, Bash timeout 600000 ms. Start 2026-11-10T21:27:31Z. Exit status 1. Wall time 193 s.
- Whole output (1 line; no `fresh run:` line), saved to .harness/evidence/M63zzzzb-T5-worker.log:
  FAIL e2e-front-end-screen (feature 58f011b2-9463-4589-886e-2f095dce6a3e): job 40824ad5-7186-4c5e-853b-14d425467d68 became stuck: The menu checks failed the red gate in a way no choice of checks can fix: compile_error: The typecheck failed (exit 2).; the feature became paused: Job 2 (Create the App component with form) is stuck: The menu checks failed the red gate in a way no choice of checks can fix: compile_error: The typecheck failed (exit 2).

### New run folder
/Users/ryankenny/Projects/CodingHarnessv2/.harness/evidence/e2e/2026-11-10T21-30-44-813Z-yuiirl (feature.json, git-log.txt, jobs/{f88d18c6-...,40824ad5-...}.json, report.md, requests.jsonl, runner.log)

report.md:
- Code commit: 85ab79afc86ea250c8f5c1af288fd6dec3164aec
- Resumed from: 2026-11-10T10-31-13-818Z-9hursh at job 1 task 2
- Result: FAIL
- Where it stopped: while the jobs were running, at job 40824ad5-7186-4c5e-853b-14d425467d68, with the feature in state "paused"
- The server's reason: job 40824ad5-7186-4c5e-853b-14d425467d68 became stuck: The menu checks failed the red gate in a way no choice of checks can fix: compile_error: The typecheck failed (exit 2).; the feature became paused: Job 2 (Create the App component with form) is stuck: The menu checks failed the red gate in a way no choice of checks can fix: compile_error: The typecheck failed (exit 2).
- Package requests: job f88d18c6 request 3 npm @types/react@18.2.0: allowed; request 4 npm @types/react-dom@18.2.0: allowed.
- Stage times: job f88d18c6 81.1 s; total 191.7 s.

runner.log (whole, 5 lines):
  2026-11-10T21:27:33.160Z kept: the earlier finished jobs and committed tasks; the feature's questions and answers; the approved scenarios and frozen checks; the feature and job plans
  2026-11-10T21:27:33.160Z resumed from run 2026-11-10T10-31-13-818Z-9hursh at job 1 task 2
  2026-11-10T21:28:15.555Z job f88d18c6-0c28-44e5-afc5-f54f56f00ab9 asked for package npm @types/react@18.2.0 (Add React type definitions to resolve TypeScript errors in src/main.tsx); the runner allowed it
  2026-11-10T21:28:19.615Z job f88d18c6-0c28-44e5-afc5-f54f56f00ab9 asked for package npm @types/react-dom@18.2.0 (Add react-dom type definitions to resolve TypeScript errors in src/main.tsx); the runner allowed it
  2026-11-10T21:30:44.813Z the run failed: job 40824ad5-... became stuck: (same reason as above)

### Rewind
- {"at":"2026-11-10T21:27:31.400Z","kind":"rewound_for_resume","detail":"run 2026-11-10T10-31-13-818Z-9hursh: task 2 restarts from commit 32bdf6e772c970fa57329593b0bf90cb6b405673"}
- {"at":"2026-11-10T21:27:33.218Z","kind":"resumed","detail":"worktree reset to its last commit; working restarts"}
- Job f88d18c6 events after the rewind (kinds, in order): resumed, red_passed, package_requested, package_allowed, package_requested, package_allowed, react_pair_installed, task_retry, check_failed, task_committed, task_checked, refactor_kept, tasks_checked, ready_for_sign_off.
- Job 40824ad5 was created after the rewind (no rewound_for_resume event; all 11 events count): created, request_rewritten, no_questions, scenario_review, proposed, approved, worktree_created, feature_written, check_menu_written, red_gate, stuck.

### Out-of-task warnings
- red_out_of_task_warning events: none. `grep -c red_out_of_task_warning` -> 0 in run folder jobs/40824ad5-....json, jobs/f88d18c6-....json, ~/.phone-models-test/jobs/40824ad5-....json, ~/.phone-models-test/jobs/f88d18c6-....json.
- out_of_task_checker_fault events: none.
- report.md "## Out-of-task warnings": absent (`grep -n "Resumed from\|Out-of-task warnings" report.md` matched only line 5 "- Resumed from: ..."). Absent with zero warning events: presence matches events (holds).
- Note: neither job's red stage reached the out-of-task path in this run (job 1 red passed; job 2 failed the red gate on a compile error), so this run does not exercise the warning itself.

### Red-stage events after the rewind
- f88d18c6: {"at":"2026-11-10T21:27:58.388Z","kind":"red_passed","detail":"task 2: vite.config.test.ts fails as expected"}
- f88d18c6 check_failed (no "may not create"): {"at":"2026-11-10T21:28:35.701Z","kind":"check_failed","detail":"task 2: The file guard rejected the task and nothing was committed."} (after task_retry "task 2: retried with the failure output"); task 2 was then committed.
- 40824ad5: {"at":"2026-11-10T21:30:43.976Z","kind":"red_gate","detail":"menu checks: failed\n- compile_error: The typecheck failed (exit 2).\nsrc/main.tsx(1,19): error TS7016: Could not find a declaration file for module 'react'. '/Users/ryankenny/.phone-models-test/worktrees/40824ad5-7186-4c5e-853b-14d425467d68/node_modules/react/index.js' implicitly has an 'any' type.\n  Try `npm i --save-dev @types/react` if it exists or add a new declaration (.d.ts) file containing `declare module 'react';`\nsrc/main.tsx(2,22): error TS7016: Could not find a declaration file for module 'react-dom/client'. '/Users/ryankenny/.phone-models-test/worktrees/40824ad5-7186-4c5e-853b-14d425467d68/node_modules/react-dom/client.js' implicitly has an 'any' type.\n  Try `npm i --save-dev @types/react-dom` if it exists or add a new declaration (.d.ts) file containing `declare module 'react-dom/client';`\nsrc/main.tsx(5,3): error TS7016: Could not find a declaration file for module 'react/jsx-runtime'. '/Users/ryankenny/.phone-models-test/worktrees/40824ad5-7186-4c5e-853b-14d425467d68/node_modules/react/jsx-runtime.js' implicitly has an 'any' type.\n  Try `npm i --save-dev @types/react` if it exists or add a new declaration (.d.ts) file containing `declare module 'react/jsx-runtime';`\nsrc/main.tsx(6,5): error TS7026: JSX element implicitly has type 'any' because no interface 'JSX.IntrinsicElements' exists.\nsrc/main.tsx(6,33): error TS7026: JSX element implicitly has type 'any' because no interface 'JSX.IntrinsicElements' exists.\n$ tsc --noEmit\n"}
- 40824ad5: {"at":"2026-11-10T21:30:43.976Z","kind":"stuck","detail":"The menu checks failed the red gate in a way no choice of checks can fix: compile_error: The typecheck failed (exit 2)."}

### Where it stopped
- Job 1 f88d18c6: state ready_for_sign_off, waiting_for null, current_task 1, stage ready_for_sign_off (job 1 finished). Its worktree ~/.phone-models-test/worktrees/f88d18c6-... no longer exists (git -C: "cannot change to ...: No such file or directory").
- Job 2 40824ad5 ("Create the App component with form"): state stuck, waiting_for null, current_task null, stage checking; no pending request. Feature 58f011b2: state paused.
- Job 2 worktree (~/.phone-models-test/worktrees/40824ad5-7186-4c5e-853b-14d425467d68, base_commit fc6678560c8dabf77dfae239952d137a9cc2980c) `git log --oneline -5`:
  fc66785 ken-code: task 2 refactor: Create vite.config.ts for React and index.html entry point.
  2050f99 ken-code: task 2: Create vite.config.ts for React and index.html entry point.
  32bdf6e ken-code: task 1: Update package.json to include Vite, React, and their plugins in devDependencies, then install them.
  42a6331 ken-code: checks frozen
  695c8a5 Initial commit from the TypeScript starter kit
- Observation (not diagnosed): job 1 got @types/react and @types/react-dom allowed and installed (react_pair_installed), yet job 2's typecheck on the same branch says no declaration files for 'react' / 'react-dom/client' exist in its worktree. That suggests the type packages did not carry over from job 1 to job 2's worktree.

### Snapshot
- New moved-aside snapshot: /Users/ryankenny/.phone-models-test/moved-aside/2026-11-10T21-27-31-400Z-e2e-front-end-screen (features/6ef515f8-fcbc-415f-bd6b-1ff7396cceec.json, jobs/2305284d-d2fa-446f-886c-1efc1e7a2757.json, projects/, projects.json-entry.json, worktrees/). NO run.json written (liveRunId found no live run). It holds the live leftovers of attempt 3's killed fresh run, not feature 58f011b2.
- The checkpoint snapshot moved-aside/2026-11-10T16-54-39-492Z-e2e-front-end-screen (run.json naming 9hursh) was the restore source.

### After
- 127.0.0.1:7799 GET / answered HTTP 401 after the run. Listener: pid 29059 "bun src/index.ts", started 21:27:32 (the test server the runner started for this run; the runner leaves it up, as earlier runs did). Left running: it is the test server, not an e2e-runner process.
- No e2e-runner or test-server process left running (ps -axo pid,command | grep -E "e2e-runner|test-server": nothing). Nothing needed stopping.
- 127.0.0.1:7789 never contacted; ~/.phone-models not touched.
