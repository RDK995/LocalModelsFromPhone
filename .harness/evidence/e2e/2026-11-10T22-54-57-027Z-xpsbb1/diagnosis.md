# Diagnosis: run 2026-11-10T22-54-57-027Z-xpsbb1 (e2e-front-end-screen)

The owner's real server stayed idle for the whole run (report.md, runner.log), so this is an app failure, not a busy-server stall.

## Where it went wrong

The first job (920e21e8, "add index.html") stopped in its only task, at the green stage. The job ended up `waiting_for: task_question`, which the runner does not answer.

Order of events (job record, `events` / `task_stages` / `checks`):

1. The approved scenarios (frozen at 23:04:15) need `index.html` to contain the text `src/app.ts` ("And the file "index.html" contains "src/app.ts""). The owner's request also says "a script tag pointing to src/app.ts".
2. Red stage (23:04:35): the worker wrote `index.test.ts`. Its last test says `expect(html).toContain('src="./src/app.js"')`. The red check passed (the file was missing, so every test failed) and `index.test.ts` was **protected**.
3. Green attempt 2: the page had `<script src="./src/app.ts">`. The scenarios passed but the unit check failed on `src="./src/app.js"` (23:05:33).
4. The worker switched to `./src/app.js`. Then the unit test passed and the scenario failed: "the file "index.html" contains "src/app.ts": the file does not contain it" (23:05:40, 23:06:10, 23:06:25).
5. Attempt 3 (fresh conversation) went round the same loop. The task split failed twice ("no usable split"). The server then asked the owner a task question (23:06:45), and the run stopped there.

## Why

The task could never pass. The protected unit test and the frozen scenario ask for two different things that cannot both be true. `src="./src/app.js"` does not contain `src/app.ts`, and a plain page with one script tag cannot hold both paths in a way the worker would think of. The worker only switched between the two answers.

The first mistake is the model's answer at the red stage: it wrote `app.js` where the task's own file list (`index.html`, `src/styles.css`, `src/app.ts`), the request and the scenario all say `src/app.ts`. The code let that mistake through and then locked it in:

- The red content check (`redContentCheck` in `server/src/jobs/redContent.ts`) already repairs some wrong paths (climbing paths, FR189), but it does not compare the file paths a test expects against the task's planned files. So `./src/app.js` was accepted, even though `src/app.js` is not a task file, does not exist, and differs from the task file `src/app.ts` only in its extension.
- After red passes, the test is protected for the rest of the task (`jobs.ts` around line 3540). Green retries, the fresh retry and the split all keep that wrong test. Nothing in the green loop notices that the unit check and the scenarios check keep failing in turn. That pattern means the test and the scenarios contradict each other, and no code change by the worker can fix it.

## Proposed fix

Code fixes, both deterministic. No prompt change.

1. **Fix near-miss task-file paths at red (main fix).** Add a step to `redContentCheck` (beside `correctClimbingPaths`). It looks at each string literal in the test that looks like a project file path (with or without a leading `./`, alone or inside an attribute like `src="..."`) where:
   - the path is not a task file and does not exist, and
   - exactly one task file has the same folder and base name but a different extension (here `src/app.js` → `src/app.ts`).

   It rewrites that literal to the task file's path and keeps the original `./` prefix and the text around it. It records the change in `pathsCorrected` the same way climbing paths are recorded (event `red_test_paths_corrected`, plus worker feedback). If more than one task file could match, it turns the test down with a plain reason instead of guessing. Add unit tests on `redContentCheck` for: `'src="./src/app.js"'` with task file `src/app.ts` is corrected; a path that already exists is left alone; two possible matches are turned down.

2. **Catch a test that contradicts the scenarios (backstop).** In the red/green task loop, if within one task the green checks fail with the unit check failing while the scenarios pass, and also with the scenarios failing while the unit check passes (the same test file both times), stop green retries. Unprotect that red test and send the task back to a fresh red stage, giving the worker both failure outputs and saying that the test must agree with the frozen scenarios. Do this before any split or task question. Then a wrong locked test gets a rewrite instead of a question that nobody can answer.
