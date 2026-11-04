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
