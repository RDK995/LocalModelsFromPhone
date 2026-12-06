# M63zzzzze-T1 handoff (attempt 4, Top/opus) - CONTINUE

HEAD 875cbfe5 (nothing committed). Turn budget reached; no test group has been fully verified after the assertion rewrites.

## Done (on disk, uncommitted)
1. server/src/jobs/jobs.ts: new helper `jobFiles(job, ownFirst?)` (after keepsWorkingNames). It returns the union of the plan tasks' files, with the given task's own files first. Used in:
   - disputeRedTest `jobFiles: jobFiles(job)` (same set as before)
   - workTask: `const allowed = jobFiles(job, task); editable = stage === "red" ? [testFile] : allowed` (red is unchanged)
   - green prompt and single-stage prompt: "Files you may change (this job's files): ${allowed}" plus edit forms for allowed; the green text now says "changing only this job's files". The red prompt is unchanged.
   - refactorTask applyEdit -> jobFiles(job, task); the refactor guard taskFiles -> [...jobFiles(job, task), testFile]. The refactorMessage prompt still lists task.files (left as it was).
   - guardAndCommit taskFiles -> [...jobFiles(job, task), manifest, redTest]. runFailFirst still gets task.files (it only uses them to trim output).
   - redEditHandled and checkRed: the same-job `fileOwners` map was removed and taskFiles became jobFiles(job, task). laterJobFiles is unchanged. earlierTaskListsFile / the already-done path is unchanged.
   - workerTurn.ts, redRules.ts, taskRedGreen.ts, redEditCheck.ts, workerActions.ts were NOT changed. workerActions only uses task.files to trim output, so it is not a gate.
2. New server/src/http/jobsJobWideFiles.test.ts (5 tests: setup, AC1 a+b, AC1 a read, AC2 a, AC2 b). RED before the change: 3 fail for the expected reasons. After the change: 5 pass, 0 fail, 19 expect() calls (Ran 5 tests across 1 file).
3. Per-task-ownership class assertion rewrites. Neither has been run yet:
   - server/src/http/jobsRedOutOfTaskWarning.test.ts ~113-120, test "AC196 (b): a red test reading a file another task owns is still turned down, naming the task". Renamed to "AC196 (b), FR224: ... counts it as its own: not turned down, no warning". Old: it waited for a check_failed "may not create" and asserted `expect(detail).toContain(" (they belong to task 2)")`. New: it waits for red_passed and an end state, and asserts no check_failed contains "may not create" or "(they belong to task 2)". The no-warning assertion is kept. The replies became [edit, finish, finish, finish, finish]. Why it is in the class: config/owned.json is listed by otherTask, task 2 of the SAME job.
   - server/src/http/jobsRedTestShape.test.ts ~249-259, test "a red test reading another task's files is sent back naming the owning tasks and is never protected". Renamed to "FR224: ... counts them as its own: not sent back, and protected". Old assertions:
     - detail toContain "reads vite.config.ts, src/main.tsx, which this task may not create (they belong to task 2, task 3)"
     - reds(job) toEqual []
     - the protected sha check was false
     - kinds not toContain red_passed

     New assertions:
     - no check_failed contains that wording
     - reds length > 0
     - the protected sha check is true
     - kinds toContain red_passed

     It now waits for red_passed or stuck. Why it is in the class: vite.config.ts and src/main.tsx are listed by tasks 2 and 3 of the SAME job.
4. G11 (run after the jobs.ts change, before any test rewrites) passed: " 40 pass", " 0 fail", "212 expect() calls", "Ran 40 tests across 5 files. [113.95s]". jobsWorkerActions ~173 and jobsPackages ~322 needed no change.

## In flight or unknown
- G5 was started with output to /tmp/m63e-g5.log. The shell moved it to the background after 180s, and it had not finished when this file was written. It started BEFORE the jobsRedTestShape rewrite, so its result for that file is stale. Rerun it.

## Next steps
1. Run the new test plus G5, G6 and G7, each as its own foreground call. If G5 is over 180s, split it into two calls: the 5 src/jobs files, then the 3 src/http files. Check that the two rewritten tests pass. If the jobsRedTestShape rewrite does not reach red_passed (another rule may turn the test down), look at its events and adjust only the waits / new-behaviour assertions for the same-job reads. The test after it waits for currentJobId to be "stuck", so the rewritten job must still end stuck.
2. Run G1, G3, G4 and TC. G4 must show exactly the 7 known redTaskFileImport failures. Record the G1 gate count lines and replay score lines verbatim and compare them with .harness/evidence/M63zzzzza-review.log.
3. Save the logs to .harness/evidence/M63zzzzze-T1-worker.log and return in the packet's format.
4. Note for the orchestrator: AC2-a in the packet names "It must fail first.". In this code that wording belongs to the scenario fail-first check (redRules.ts:368). A red unit test that passes at once is turned down with "Red stage: the new test passed before any code was written", so the new test asserts that wording, which is today's.
