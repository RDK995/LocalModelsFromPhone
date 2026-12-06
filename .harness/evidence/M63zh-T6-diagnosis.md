# M63zh-T6: diagnosis of the 8 batch-regression test files

HEAD a0d59778 (branch m63zh-latest-try-only). Baseline f3bff460. No source or test file was edited. The temporary worktree is removed; `git worktree list` shows only the main checkout.

## Shared root cause (all files)

Introducing commit: **bf1b68e0 "M63ze T1: a job whose 4 step-definition attempts all fail has its checks sent back once to the proposer with the 4 reasons (FR131)"**.
- bf1b68e0's parent 20745ceb changes no server code (mobile + shared/api.ts types only), so for the server it is the same as the baseline. T5 showed the baseline passes every one of these files.
- At bf1b68e0 itself, every file below fails with the same tests and the same first errors as at HEAD. Logs: `.harness/evidence/M63zh-T6-bf1b68e0-<file>.log` (jobActionsServed, jobsJobModel, jobsLibraryStepReplacement, jobsProposals, review-bench, jobsQueue (-t "setup|start at once: three|run on my word"), jobsStop (whole file), jobsRestart (-t setup + the four AC4 tests)).
- Code: server/src/jobs/jobs.ts:2061-2064 (HEAD), `if (attempt === MAX_STEP_DEFINITION_ATTEMPTS && !rewrite && !usedUntestableSendBack(job)) { await this.sendBackUntestable(job, stepsTried); return; }`. sendBackUntestable (jobs.ts:2147-2181) deletes the worktree (`job.worktree = null`, :2165), sets the state to `clarifying` (:2173) and queues proposeScenarios again (:2180).
- Requirement, FR131: "When a job has used FR67's 4 step-definition attempts ... it is not made *stuck* the first time: its checks go back to FR66's proposer ... Approved checks then get a fresh 4 attempts. At most one such send-back per job; if the rewritten checks also use up their 4 attempts, the job is *stuck* as today."
- AC131 lets these tests be updated: "Existing tests that pin the replaced behaviour (a job made *stuck* at its first step-definition exhaustion; ...) may be updated to FR130–FR133 (owner OK 2026-11-04 ...)".
- So the code at HEAD does what FR131 asks. **No production bug (class C) was found.**
- The tests feed the job scripted or default `"{}"` replies, so its 4 step-definition attempts fail. Each test expected the job to be *stuck* after those attempts. Since FR131, the job is sent back and asks for a new proposal, and one of two things happens. If the fake model always returns the same proposal (jobsQueue, jobsStop, jobsRestart), the job goes back to `waiting_for_you`/approval and never becomes stuck. If the fake model then returns `"{}"` (jobActionsServed, jobsJobModel, jobsLibraryStepReplacement), the proposal check refuses that reply 3 times (MAX_PROPOSAL_ATTEMPTS = 3, jobs.ts:57). The job then becomes stuck at `scenario_proposal` with no worktree, 3 more model calls and new `steps_tried` lines (jobs.ts:3643-3646).
- The standard covered fix is the one already used in jobsStuckExits.test.ts:95-100 (commit bf1b68e0). A helper writes `proposals[0].untestable_sent_back = { at, reasons: [] }` into the saved job file before approval. This marks the one send-back as already used, so the job becomes stuck at its first exhaustion as before. No assertion line is removed or changed.

```ts
function alreadySentBackOnce(id: string): void {
  const file = join(<jobsDir>, `${id}.json`);
  const stored = JSON.parse(readFileSync(file, "utf-8"));
  stored.proposals[0].untestable_sent_back = { at: new Date().toISOString(), reasons: [] };
  writeFileSync(file, JSON.stringify(stored));
}
```
(jobsJobModel.test.ts already has `editRecord(id, change)` at :367 and can use it directly.) The proposed edits below were **not run**: the packet forbids test edits anywhere.

## Table

| File | Test (verbatim) | Introducing commit | Class | Reason |
|---|---|---|---|---|
| jobActionsServed.test.ts | served job actions (FR127) > a stuck job with a work space but no frozen checks offers throw away but not send back | bf1b68e0 | A | Expects stuck at the 1st exhaustion with its worktree; the send-back deletes the worktree, then the job is stuck at the proposal (worktree null, :205) |
| jobsJobModel.test.ts | (a) starting a job unloads the other model, then loads the job model at JOB_NUM_CTX, before its first model call | bf1b68e0 | A | 7 job calls = 4 step attempts + 3 refused re-proposals (`"{}"`); expects 4 (:254) |
| jobsJobModel.test.ts | (d) when the job model is already resident and loaded by this server, no load is sent | bf1b68e0 | A | Same: 7 calls, not 4 (:265) |
| jobsJobModel.test.ts | (f) sending back a job while a reply is being written needs confirm; with it the reply stops and the job model is loaded first | bf1b68e0 | A | stuckJob() now ends stuck with no worktree, so send-back gives wrong_state, not confirmation_required (:386) |
| jobsJobModel.test.ts | (g) throwing away a held job that lets a queued job start needs confirm_reply; with it the reply stops and the queued job loads its model | bf1b68e0 | A | In the full run: knock-on from (f)'s reply left open (approve 409, :361). Without (f) it still fails directly: held worktree null (:410) |
| jobsJobModel.test.ts | (h) throwing away a held job with nothing queued while a reply is being written needs only confirm | bf1b68e0 | A | Knock-on from (f)/(g) (approve 409, or job "queued" behind (g)'s leftover job, :363) |
| jobsJobModel.test.ts | (i) resume waiting for a stopped step held in a check: chat and model load/unload are refused until the job runs; it loads the job model first | bf1b68e0 | A (knock-on) | Passes alone at HEAD (-t "setup\|(i)\|(j)\|(k)": 4 pass); fails only after (f)-(h) leave the queue/reply busy |
| jobsJobModel.test.ts | (j) throw-away waiting for a stopped step, nothing queued at first: a reply and an approval meanwhile make it need confirm_reply after the wait | bf1b68e0 | A (knock-on) | Same as (i) |
| jobsJobModel.test.ts | (k) a job approved while a throw-away deletes the worktree, during a reply begun before it, needs confirm: the reply is never cut unconfirmed | bf1b68e0 | A (knock-on) | Same as (i) |
| jobsLibraryStepReplacement.test.ts | M51zl-AC2: a replacement that breaks an existing scenario using the step fails the red gate naming that scenario | bf1b68e0 | A | steps_tried is overwritten by the re-proposal give-up. "needs a non-empty "feature" title" is the old checkProposal rule (scenarios.ts:368, from 20a9f152 on 2026-10-12) refusing the `"{}"` re-proposal; it is not FR130 and not the scenario review (scenarioReview: false) |
| jobsLibraryStepReplacement.test.ts | M51zl-AC1 (FR79): a replacement with a type error fails the attempt as a step-file check naming the library file | bf1b68e0 | A | Same (also reads job.worktree.path after stuck) |
| jobsLibraryStepReplacement.test.ts | M51zl-AC1 (Then lint): a replacement Then step without an assertion fails the attempt as a red-gate failure naming the library file | bf1b68e0 | A | Same |
| jobsQueue.test.ts | M42-AC1/AC2: start at once: three approved jobs run one at a time in approval order; a running job cannot be cancelled | bf1b68e0 | A | x is sent back, re-proposed with the fixed proposal, waits for approval; "x stuck" never comes (:133) |
| jobsQueue.test.ts | M42-AC1: run on my word: nothing starts until Run queue, then the queue runs to its end | bf1b68e0 | A | Same ("z stuck") |
| jobsProposals.test.ts | AC4: the project folder is untouched from asking through approval | bf1b68e0 | A (sibling edit; see note) | Passes alone at HEAD (-t "setup\|AC4": 2 pass). Fails only after "AC3: approving moves the job ..." whose job (default `"{}"` steps) is no longer stuck at its 1st exhaustion; it goes on re-proposing on the shared reply queue, so AC4's job is "queued" (:318). Exact interleaving not traced |
| jobsStop.test.ts | resume runs from task 2 without redoing task 1, then the queue proceeds | bf1b68e0 | A | B, on default replies (fixed `shout` proposal), is sent back and waits for approval; "B stuck" never comes (:129). "undefined/undefined" in the message is a quirk of the message text |
| jobsStop.test.ts | a stopped job is thrown away only with confirmation: worktree and branch deleted; the queue then proceeds | bf1b68e0 | A | Same for D |
| jobsRestart.test.ts | M42-AC4: resume discards uncommitted work, restarts the interrupted task from the last commit, then the queue proceeds | bf1b68e0 | A | B waits for approval after the send-back (:136) |
| jobsRestart.test.ts | M42-AC4: throwing an interrupted job away deletes its worktree and branch; start at once then starts the next job | bf1b68e0 | A | Same for D |
| jobsRestart.test.ts | M42-AC3 and M42-AC4: every job keeps its state and record across a restart; run on my word waits for Run queue after a throw-away | bf1b68e0 (by the same mechanism; run only at HEAD) | A | **New: T5 did not reach it** (cut off). At HEAD, -t "setup\|M42-AC3 and M42-AC4": fails, "job stayed waiting_for_you/null, wanted q2 stuck on default replies" (log M63zh-T6-head-jobsRestart-AC3.log) |
| review-bench.test.ts | end to end against the fake Ollama > captures a held-out job's reviews through the real server, builds cases from them and runs the bench | bf1b68e0 | **B** | Pins first-exhaustion stuck (an AC131 class), but the covered pre-mark cannot be reached from the test: runProof creates, approves and finishes the job inside one awaited call. 8 captures = 4 + 4: the FR131 fresh 4 attempts after runProof re-approves the replayed re-proposal. Fix needs :386/:400 changed (4 -> 8) or a runProof (non-test) change. See "review-bench (class B)" below |

## Minimal class-A edits (no assertion line removed or changed; not run)

- **jobActionsServed.test.ts**: add `readFileSync` to the fs import and add the helper with `join(base, "jobs", ...)` (jobsDir is `join(base, "jobs")`, :39). Call `alreadySentBackOnce(job.id);` after the `waitUntil(... "approval")` line and before `replies.push(pendingSteps, ...)` in the failing test (~:199-200). This is the same as jobsStuckExits.test.ts:230.
- **jobsJobModel.test.ts**: in `awaitingApproval()` (:225-230), after the waitUntil, add `editRecord(job.id, (r) => { r.proposals[0].untestable_sent_back = { at: new Date().toISOString(), reasons: [] }; });`. This is a helper-level edit, like jobsStuckReason's `approve` helper. It covers (a), (d), stuckJob() for (f)/(g)/(h), and (g)'s queuedId. (i)-(k) then need nothing: they pass alone already. The marker only matters at step-definition exhaustion and on re-proposal, so it does not affect jobs that never use up their attempts.
- **jobsLibraryStepReplacement.test.ts**: add the helper with `jobsDir` (:31); fs imports are already there. Call it in `approved()` (:95-102) after `await waitFor(job.id, "waiting_for_you")`. Also call `alreadySentBackOnce(created.id);` in the Then-lint test after `await waitFor(created.id, "waiting_for_you");` (~:201), because that test does not use `approved()`.
- **jobsQueue.test.ts**: add a helper taking the jobs dir (`join(base, "jobs-a")` for `a`, `"jobs-b"` for `b`, :94-105). Call it for x, y, z after `proposed()` in both failing tests (and for w in the run-on-my-word test) before their approve calls. A neater option is a call inside `api(...).proposed()` with the dir passed to `api`.
- **jobsStop.test.ts**: add the helper (jobsDir `join(base, "jobs")`). Call `alreadySentBackOnce(jobB);` after `jobB = await proposed();` in "Stop during task 2 ..." (a passing test; no assertion touched), and `alreadySentBackOnce(d);` after `const d = await proposed();` in the throw-away test.
- **jobsRestart.test.ts**: add the helper with the dir of the server in use (`dirs.atOnce.jobsDir` / `dirs.onWord.jobsDir`, :84-85). Call it for jobB after `jobB = await a.proposed();` (in "a restart while a job is running ...", a passing test), for d after `const d = await a.proposed();`, and for q1 and q2 after their `b.proposed()` in the M42-AC3 test. The job files are read back from disk after the restart, so the marker survives.
- **jobsProposals.test.ts** (note): the failing test AC4 itself needs no edit. Add the helper with `jobsDir` (:28; readFileSync and writeFileSync are already used) and call `alreadySentBackOnce(job.id);` after `const job = await proposed();` in "AC3: approving moves the job to checking ..." (:270), before its approve. That restores the baseline end of the AC3 job (stuck at its first exhaustion). The edit lands in a passing sibling test that relies on first-exhaustion stuck only implicitly. **The orchestrator should confirm the AC131 OK covers it.**

## Class C
None found.

## Evidence logs
- `.harness/evidence/M63zh-T6-bf1b68e0-{jobActionsServed,jobsJobModel,jobsLibraryStepReplacement,jobsProposals,review-bench,jobsQueue,jobsStop,jobsRestart}.log`: every one fails at bf1b68e0 with the same tests as at HEAD.
- `M63zh-T6-head-jobsJobModel-g-to-k.log` (5 fail without (f)) and `M63zh-T6-head-jobsJobModel-i-to-k.log` (4 pass).
- `M63zh-T6-head-jobsProposals-AC4-alone.log` (pass) and `M63zh-T6-head-jobsProposals-AC3-then-AC4.log` (AC4 fails).
- `M63zh-T6-head-jobsRestart-AC3.log` (third jobsRestart failure).

## review-bench (class B)

Test: review-bench.test.ts:369-410, "end to end against the fake Ollama > captures a held-out job's reviews through the real server, builds cases from them and runs the bench". Introducing commit bf1b68e0 (log M63zh-T6-bf1b68e0-review-bench.log; HEAD log M63zh-T5-head-review-bench.log:168-175, "Expected length: 4 / Received length: 8" at :386). Established by reading the code only; no test was run in this continuation (another worker was running server tests).

Why 8 and not 4 (4 + 4):
- The replay proxy serves the same replayed proposal every time it is asked (`list = [plan.proposal]`), and the last bad step-definition reply for every writer call past the end of the list (`list[Math.min(n, list.length - 1)]`, scripts/m51s-check-proof.ts:256-262). So every try of the bad set writes the same bad step definitions, and the test's reviewer fails them every time (review-bench.test.ts:372-375).
- After the 4th failed attempt, jobs.ts:2061 (HEAD) sends the checks back (`sendBackUntestable`, :2147): state `clarifying`, and proposeScenarios is queued again (:2138). The proxy replays the same proposal, and the scenario review is forwarded to the fake again.
- runProof approves every new proposal, "whatever the review said" (m51s-check-proof.ts:632-635: `record.proposals.length > approvedProposals` -> POST approve). So it approves the FR131 rewrite as well. FR131: "Approved checks then get a fresh 4 attempts". The 4 new reviews are captured as step_definition_review-5..8 (the capture count is per set/job/call and is never reset, :239, :275). The 2nd exhaustion makes the job stuck, so the bad run ends. The good set's single round is unchanged, so :383 still passes.
- The HEAD log's model-call trace shows this order for the bad h06 job: proposal, scenario_review, 4 x (step_definitions, step_definition_review), then proposal, scenario_review, 4 x (step_definitions, step_definition_review) again. The good job follows with one proposal and one step review.
- So HEAD does what FR131 asks. Not class C.

Why not class A:
- The behaviour pinned is "the bad step definitions are sent back by the review 4 times: 4 identical calls" (comment :384; :386 `toHaveLength(4)`; :400 `occurrences` `toHaveLength(4)`). That is first-exhaustion stuck, one of AC131's four classes.
- But the covered edit (jobsStuckExits.test.ts:95-100, which writes `proposals[0].untestable_sent_back` into the saved job file before approval) has nowhere to go in this test. The test makes one awaited `runProof(...)` call (:381). Inside it, runProof makes its own temporary jobs folder (`mkdtempSync(join(tmpdir(), "m51s-proof-"))`, :560), keeps the job id to itself (:612), approves within one 50 ms poll (:632-635), and deletes the folder before returning (:697). The test gets no hook between "waiting for approval" and the approve call.
- Changing the test's scripted reviewer cannot help either. Captures are written at the proxy whatever the reply says, so passing round 2 would still add at least one capture (5, not 4).
- Writing to the job file by watching TMPDIR would be a race against the poll, not the covered edit.
- So a test-only fix that changes no assertion does not exist.

The two possible edits (neither in the AC131 OK):
1. **Assertion change** (test only): review-bench.test.ts:386 `toHaveLength(4)` -> `toHaveLength(8)`, :400 `.occurrences).toHaveLength(4)` -> `toHaveLength(8)`, and the comment at :384 updated (e.g. "4 times, then 4 more after the FR131 send-back: 8 identical calls").
   - The :400 change assumes the 4 new step-review requests are byte-identical to the first 4, so buildCases (review-bench-build.ts:116-119, grouping by `stableStringify(request_built)`) puts them into the same case. That looks likely: stepDefinitionReviewRequest (jobs.ts ~:3809) uses requestParts, the approved feature and the file contents, all the same on the second round.
   - The same goes for the bad scenario_review-2 capture. scenarioReviewRequest (jobs.ts:3872) adds only the mislabel send-back note, not FR131's. If identical, the case list at :393-398 and `cases: 4` at :404 stay as they are.
   - Not confirmed: :400 and :393-404 were never reached at HEAD, because :386 fails first.
   - One run would settle it: with the :386 change applied, `perl -e 'alarm 580; exec @ARGV' bun test scripts/review-bench.test.ts -t "end to end"` (about 15 s). If a request differs, :393-398 and :404 also change. That would be more assertion change, still B.
2. **Driver change** (non-test source, scripts/m51s-check-proof.ts, so outside a test-edit OK): add an opt-in ProofOptions field (e.g. `stopAtUntestableSendBack?: boolean`). With it set, runProof would stop the job rather than approve a proposal that carries `untestable_note` (in the :632 branch), and the test would pass it at :381. That keeps :386/:400 at 4, but the bad run would end `stopped`, not `stuck`.
   - It must be opt-in. The other runProof users (review-bench.test.ts:64, m51s-check-proof.test.ts:173/:249, and the real proof runs) pass at HEAD and record the full FR131 path.
   - It adds a public option to the proof script. That is a product choice about what the proof records, so it needs the owner.

Recommendation for the orchestrator: option 1 is the smaller change and keeps the test pinning what HEAD really does (FR131's 4 + 4). Either way it changes assertion lines, or a non-test script, so it needs the owner's OK beyond AC131's.
