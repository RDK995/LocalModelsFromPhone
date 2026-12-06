# M63zh-T1b handoff

## Last completed step
- AC1 done: `export function stoppedWords` in server/src/jobs/featureJobs.ts (only change to that file).
- AC2 done: server/src/jobs/featureStoppedWords.test.ts created (5 tests, all `M63zh-AC2:`). All pass.
- AC3 written but FAILING: test "M63zh-AC2: an approved feature job entry has no stopped_reason" appended to the end of the describe in server/src/http/featureTriesStoppedReason.test.ts.

## Current state of the AC3 test
- Setup: `const { id, jobId } = await featureWithJob(2, 52);` then `runJob(jobId, [stepsN(52), GOOD_PLAN, FIX, FINISH], "ready_for_sign_off")`, then `replies = []`, `POST /v1/jobs/{jobId}/sign-off/approve`, waitFor feature jobs[0].outcome === "approved", asserts outcome "approved" and stopped_reason undefined.
- Failure: runJob throws `job ended stuck: "The model gave no usable scenario proposal in 3 attempts"`, failing_check scenario_proposal, steps_tried "The answer must start with the 1 rewritten feature check, in the same order." The job asks for a scenario proposal after `/approve`, and the scripted replies do not supply one in that position.
- Tried and ruled out: 1-job feature via featureWithJob-style setup (rewrite reply mismatch); 1-job setup mirroring featureJobsApprove.test.ts featureWithJobReady (job questions get no usable reply, stuck at "no usable questions"). Both wrong.
- Note: a plan-approve with 1 job returned non-200 when using `replies = [NO_QUESTIONS, proposalOfJob(1,52)]` directly (did not investigate).

## Next step
- Find the reply order the job pipeline expects after `POST /v1/jobs/{id}/approve` for a feature job whose request was rewritten (featureWithJob path). Likely needs a proposal reply (proposalOfJob(1, 52)) before stepsN in the runJob script, e.g. `[proposalOfJob(1, 52), stepsN(52), GOOD_PLAN, FIX, FINISH]`. Check how server/src/jobs or the stuck test (which passes with stepsN first) differs. Alternatively, if HTTP approval cannot be scripted, use moveOnFromApprovedJob (featureJobs.ts ~line 192) per the packet fallback and say so.
- Then run: `cd server && bun test src/jobs/featureStoppedWords.test.ts src/http/featureTriesStoppedReason.test.ts && bun run typecheck` (typecheck passes now; the test file compiles).

## Validation already run
- Log: .harness/evidence/M63zh-T1b-worker.log (latest run: 8 pass, 1 fail = AC3 test; typecheck exit 0).

## Diff state
- Changed by T1b: server/src/jobs/featureJobs.ts (export keyword), new server/src/jobs/featureStoppedWords.test.ts, server/src/http/featureTriesStoppedReason.test.ts (new test appended).
- Tree also contains M63zh-T1's uncommitted changes and other agents' changes (mobile/, T2/T3 files); left untouched.
- No commit, no stash.
