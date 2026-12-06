# AC131: existing tests edited since M63ze's Baseline (f3bff460..HEAD at M63zh T3 cbfe0a4e)

Source: navigator, `git diff --name-status f3bff460 HEAD -- '*.test.ts' '*.test.tsx'` and per-file hunks (2026-11-04).
M63zh itself edited no existing test file (its tests are all new files).

Covered by owner OK 2026-11-04 "Yes, update them (Recommended)" — pins a job made *stuck* at its first step-definition exhaustion (FR131): each adds a helper `alreadySentBackOnce(id)` and calls it, no assertion line removed or changed (commit bf1b68e0, M63ze T1, unless noted):
- server/src/http/jobsMislabelSendBack.test.ts — "M51zza-AC4: a mislabel sign followed by a different result does not send the job back; 4 attempts then stuck as before"
- server/src/http/jobsRedGate.test.ts — helper `approved(proposal, stepReplies)` (every test using it)
- server/src/http/jobsRedGatePython.test.ts — helper `approved(proposalJson, stepReplies)` (every test using it)
- server/src/http/jobsReviewModel.test.ts — "M51y-AC2: a job that becomes stuck after its step-definition reviews has the job model loaded back first, and it stays loaded when the job is thrown away" (commit 352b6f35, M63zf T4)
- server/src/http/jobsStepDefinitionReview.test.ts — helper `approved(stepReplies)` (every test using it)
- server/src/http/jobsStepFileChecks.test.ts — helper `approved(project, proposalJson, stepReplies)` (every test using it)
- server/src/http/jobsStepParameterReplay01.test.ts — helper `replay(project, stepReplies)` (every test using it)
- server/src/http/jobsStuckExits.test.ts — "from stuck before the checks were frozen (red gate): send back is refused as wrong_state and recorded nothing; throw away still works"
- server/src/http/jobsStuckReason.test.ts — helper `approve(id, scripted)` (every test using it)

Covered by the same OK — pins a retry proposing its checks again and waiting for approval (FR132), commit ea1eab16 (M63zg T1):
- server/src/http/featureRetrySkip.test.ts — "M60-AC2: try again makes a new job for the stuck planned job, from the feature branch's latest commit, and approving it moves the feature on" renamed to "... keeping its approved checks (FR132), and signing it off moves the feature on"; the retry's scripted proposal reply removed and its wait changed from waiting_for_you to queued, then run-queue and ready_for_sign_off. Other assertions unchanged.

Existing file with additions only (no existing test edited):
- mobile/src/ui/jobsScreen.test.ts — import `untestableNote` and a new describe "M63ze untestable note (FR131)" with three new M63ze-AC4 tests (commit 20745ceb).

No other existing test file changed.

## M63zh edits (continuation 2, 2026-11-05)

Covered by owner OK 2026-11-04 — pins a job made *stuck* at its first step-definition exhaustion (FR131). Same edit as bf1b68e0: helper `alreadySentBackOnce(id)` (or `editRecord`) writes `proposals[0].untestable_sent_back` before approval; no expect line, timeout, scripted reply or test name changed. Diagnosis: .harness/evidence/M63zh-T6-diagnosis.md.

Commit 4029b880 (M63zh T7):
- server/src/http/jobActionsServed.test.ts — "served job actions (FR127) > a stuck job with a work space but no frozen checks offers throw away but not send back" (fs import line gains readFileSync)
- server/src/http/jobsJobModel.test.ts — helper `awaitingApproval()` (every test using it: (a), (d), (f), (g), (h) and others)
- server/src/http/jobsLibraryStepReplacement.test.ts — helper `approved()` (every test using it) and "M51zl-AC1 (Then lint): a replacement Then step without an assertion fails the attempt as a red-gate failure naming the library file"
- server/src/http/jobsProposals.test.ts — "AC3: approving moves the job to checking ..." (a passing sibling: its job relied on ending stuck at its first exhaustion; leaving it running broke "AC4: the project folder is untouched from asking through approval", which is not edited)

Commit (M63zh T8, after 4029b880):
- server/src/http/jobsQueue.test.ts — helper `api(server, jobsDir).proposed()` (every test using it: "M42-AC1/AC2: start at once: three approved jobs ...", "M42-AC1: run on my word: ...", "M42-AC2: a queued job can be cancelled and never runs", "M42-AC2: a job waiting for answers or approval can be cancelled" - the last two never reach exhaustion, so the marker has no effect there); the `api` signature and its two call lines and the fs import changed
- server/src/http/jobsStop.test.ts — "Stop during task 2 ..." (jobB, passing sibling setup) and "a stopped job is thrown away only with confirmation: worktree and branch deleted; the queue then proceeds"
- server/src/http/jobsRestart.test.ts — "a restart while a job is running ..." (jobB, passing sibling setup), "M42-AC4: throwing an interrupted job away ..." (d) and "M42-AC3 and M42-AC4: every job keeps its state and record across a restart; run on my word waits for Run queue after a throw-away" (q1, q2)

NOT edited, awaiting the owner's OK (outside the covered edit, needs assertion change or a script change):
- server/scripts/review-bench.test.ts — "end to end against the fake Ollama > captures a held-out job's reviews through the real server, builds cases from them and runs the bench"

## M63zh edit covered by the owner's OK 2026-11-05 (not the 2026-11-04 one)

Owner decision 2026-11-05 "Change 4 to 8 (Recommended)" on the review-bench escalation. Pins FR131's send-back (4 step-definition reviews, the checks sent back once, a fresh 4): the expected count of the bad job's step-definition reviews changes from 4 to 8. Case list (:393-398) and tallies (:404) unchanged; the run passed without touching them.

M63zh T9:
- server/scripts/review-bench.test.ts — "end to end against the fake Ollama > captures a held-out job's reviews through the real server, builds cases from them and runs the bench": comment :384 reworded; :386 `expect(bad).toHaveLength(4)` -> 8; :400 `...step_definition_review-1")!.occurrences).toHaveLength(4)` -> 8. Verifier .harness/evidence/M63zh-T9-verifier.log (typecheck 0; 1 pass 0 fail).
