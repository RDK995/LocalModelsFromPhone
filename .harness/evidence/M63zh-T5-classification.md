# M63zh-T5 classification of the 18 failing server tests plus the unhandled error and the cut-off file

Each file run alone, foreground, `perl -e 'alarm 580; exec @ARGV' bun test <file>`, no bun test running beforehand. HEAD = f2bdbdc0 (main checkout, server/). Baseline = f3bff460 (temporary worktree, node_modules symlinked; removed afterwards, `git worktree list` shows only the main checkout). No source or test file changed. Logs: .harness/evidence/M63zh-T5-head-<name>.log and M63zh-T5-base-<name>.log.

Result: 8 of 9 failing files fail alone at HEAD and pass fully at the baseline = BATCH REGRESSION (17 failing tests + jobsRestart). jobsRestart cannot finish at HEAD and passes in 13.71 s at baseline = BATCH REGRESSION. 1 file (jobsLibraryStepRefusedByCode) passes alone at HEAD = LOAD/ORDER. Nothing is PRE-EXISTING. Bisecting inside M63ze..M63zh was not asked for and is not done.

Note on method: the four fast baseline files (jobActionsServed, jobsJobModel, jobsLibraryStepReplacement, jobsProposals) were run in one Bash call as four separate sequential commands rather than four calls. Each was still its own foreground bun run with its own log.

| File | HEAD alone | Baseline alone | Class |
|---|---|---|---|
| server/src/http/jobActionsServed.test.ts | exit 1; 4 pass 1 fail; 12.11 s | exit 0; 5 pass 0 fail; 11.98 s | BATCH REGRESSION |
| server/src/http/jobsJobModel.test.ts | exit 1; 6 pass 8 fail; 5.83 s | exit 0; 14 pass 0 fail; 18.61 s | BATCH REGRESSION |
| server/src/http/jobsLibraryStepReplacement.test.ts | exit 1; 5 pass 3 fail; 23.73 s | exit 0; 8 pass 0 fail; 23.37 s | BATCH REGRESSION |
| server/src/http/jobsLibraryStepRefusedByCode.test.ts | exit 0; 6 pass 0 fail; 18.72 s; no ECONNRESET | not run (passes at HEAD) | LOAD/ORDER |
| server/src/http/jobsQueue.test.ts | exit 1; 5 pass 2 fail; 180.80 s | exit 0; 7 pass 0 fail; 2.22 s | BATCH REGRESSION |
| server/src/http/jobsProposals.test.ts | exit 1; 13 pass 1 fail; 0.62 s | exit 0; 14 pass 0 fail; 0.84 s | BATCH REGRESSION |
| server/src/http/jobsStop.test.ts | exit 1; 4 pass 2 fail; 411.84 s | exit 0; 6 pass 0 fail; 11.65 s | BATCH REGRESSION |
| server/scripts/review-bench.test.ts | exit 1; 10 pass 1 fail; 86.21 s | exit 0; 11 pass 0 fail; 71.82 s | BATCH REGRESSION |
| server/src/http/jobsRestart.test.ts | exit 142 (alarm at 580 s, no summary); 2 fails recorded before the cut, 201.6 s and 200.5 s | exit 0; 6 pass 0 fail; 13.71 s | BATCH REGRESSION |

## Failing tests at HEAD (verbatim) and first assertion error from the HEAD log

### jobActionsServed.test.ts
- served job actions (FR127) > a stuck job with a work space but no frozen checks offers throw away but not send back [5151.49 ms]
- First error: `expect(stuck.worktree).not.toBeNull()` at jobActionsServed.test.ts:205 - Received: null

### jobsJobModel.test.ts (8 tests; the first error is for (a))
- a job loads its model through the model manager (FR73, FR3, FR6, M46-AC3) > (a) starting a job unloads the other model, then loads the job model at JOB_NUM_CTX, before its first model call
- ... > (d) when the job model is already resident and loaded by this server, no load is sent
- send-back and throw-away start the next job only with FR6 confirmation (M46 cycle 1) > (f), (g), (h) (full names in the log)
- no reply is cut without FR6 while a resume or throw-away waits for a stopped step (M46 cycle 2) > (i), (j), (k) (full names in the log)
- First error ((a), jobsJobModel.test.ts:254): `expect(jobChats(after).length).toBe(4)` - Expected: 4, Received: 7
- (k) error (line 474, in stoppedInInstall): `expect((await post(.../approve)).status).toBe(200)` - Expected 200, Received 409

### jobsLibraryStepReplacement.test.ts
- M51zl allowed library-step replacement is kept > M51zl-AC2: a replacement that breaks an existing scenario using the step fails the red gate naming that scenario
- M51zl allowed library-step replacement is kept > M51zl-AC1 (FR79): a replacement with a type error fails the attempt as a step-file check naming the library file
- M51zl allowed library-step replacement is kept > M51zl-AC1 (Then lint): a replacement Then step without an assertion fails the attempt as a red-gate failure naming the library file
- First error (line 157): `expect(job.stuck.steps_tried[0]).toContain("attempt 1: red gate failed")` - Received: "attempt 1: reply rejected - The proposal needs a non-empty \"feature\" title."

### jobsQueue.test.ts
- one job at a time, in approval order (FR65, FR62) > M42-AC1/AC2: start at once: three approved jobs run one at a time in approval order; a running job cannot be cancelled [90132.92 ms]
- one job at a time, in approval order (FR65, FR62) > M42-AC1: run on my word: nothing starts until Run queue, then the queue runs to its end [90040.88 ms]
- First error (jobsQueue.test.ts:133): `job stayed waiting_for_you/null, wanted x stuck`

### jobsProposals.test.ts
- job scenario proposals > AC4: the project folder is untouched from asking through approval [151.81 ms]
- First error (line 318): `expect(onDisk(id).state).toBe("running")` - Expected "running", Received "queued"

### jobsStop.test.ts
- stopping a running job (FR73, M46-AC2) > resume runs from task 2 without redoing task 1, then the queue proceeds [201659.33 ms]
- stopping a running job (FR73, M46-AC2) > a stopped job is thrown away only with confirmation: worktree and branch deleted; the queue then proceeds [204102.83 ms]
- First error (jobsStop.test.ts:129): `timed out waiting for B stuck on default replies (job undefined/undefined)`

### review-bench.test.ts
- end to end against the fake Ollama > captures a held-out job's reviews through the real server, builds cases from them and runs the bench [13119.11 ms]
- First error (line 386): `expect(bad).toHaveLength(4)` - Expected length 4, Received length 8 (step-definition review ran 8 times, not 4)

### jobsRestart.test.ts (cut off by the alarm at HEAD)
- jobs across a server restart (FR75, FR65) > M42-AC4: resume discards uncommitted work, restarts the interrupted task from the last commit, then the queue proceeds [201618.51 ms]
- jobs across a server restart (FR75, FR65) > M42-AC4: throwing an interrupted job away deletes its worktree and branch; start at once then starts the next job [200460.01 ms]
- First error (jobsRestart.test.ts:136): `job stayed waiting_for_you/null, wanted B stuck on default replies`
- Baseline: all 6 tests pass in 13.71 s total. At HEAD the test waits the full 200 s deadline for each dependent test, so the file cannot finish in 580 s.

### jobsLibraryStepRefusedByCode.test.ts (ECONNRESET in the group run)
- No failing test. The unhandled ECONNRESET (fetch to 127.0.0.1:61482/v1/chat) appeared only in the G2b group run. Alone at HEAD: 6 pass, no error. LOAD/ORDER (likely a leftover request from the preceding file jobsJobModel.test.ts, which fails at HEAD, bleeding into this file's position in the group; not proved).

## Pattern worth the next task's attention (observation, not a fix)
Most HEAD failures show a job that does not reach the state the test waits for (stuck at the red gate, running, queued, "waiting_for_you/null" where "stuck" is wanted) or a count that is too high (7 chat calls instead of 4; 8 step-definition reviews instead of 4; reply rejected with "needs a non-empty feature title" where the test expects a red-gate failure). That looks like a change in how the proposal/approval step treats the scripted default replies, not timing. Not diagnosed here.
