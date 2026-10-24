# M51zzy T4 — diagnosis of the six end-of-batch failures (read-only)

Method: scratch worktree (`git worktree add --detach`, scratchpad dir, main server/node_modules symlinked); each failing file run alone with `perl -e 'alarm 560; exec @ARGV' bun test <file>` at commits in 712a7a7..87d7a79. Logs: `.harness/evidence/M51zzy/T4/<file>-<sha>.log`. A direct run of `findStepTraps` over every replayed step-definition fixture/record: `T4/trap-scan-fixtures.log`. No code, test or fixture changed.

## Summary

| # | File | First bad commit (parent passes) | Classification | Proposed fix | Owner OK? |
|---|---|---|---|---|---|
| 1 | scripts/m51s-check-proof.test.ts | 7daac4d (cfcd8d2 / 1811a7d pass) | OLD_TEST_PINS_REPLACED_BEHAVIOUR (FR88 trap 4) | fixture `scripts/fixtures/m51s/good/03-ts-greet-hi-impossible.json`: add a `Before` reset of `visitor`/`result` | No — inside standing OK (FR88), like 7daac4d |
| 2 | scripts/review-bench.test.ts | 7daac4d (1811a7d passes) | OLD_TEST_PINS_REPLACED_BEHAVIOUR (FR88 trap 4) | 8 holdout fixtures (good+bad h02, h03, h05, h07): add `Before` resets | No — inside standing OK (FR88) |
| 3 | src/http/jobsChecks.test.ts | 4f09c5b (015524c passes) | OLD_TEST_PINS_REPLACED_BEHAVIOUR (FR69 amended) | delete `expect(next).not.toContain("greet.test.ts:5")` (line 167) | No — inside standing OK (FR69), like c124d2e |
| 4 | src/http/jobsMislabelReplay02.test.ts | 7daac4d (cfcd8d2 passes) | OLD_TEST_PINS_REPLACED_BEHAVIOUR (FR88 trap 4) | in the test, add a `Before` reset to the replayed step-definition replies (record file unchanged) | No, by the wording — but see note A |
| 5 | src/http/jobsPlanReplay01.test.ts | 7daac4d (cfcd8d2 passes) | OLD_TEST_PINS_REPLACED_BEHAVIOUR (FR88 trap 4) | same as 4 | No, by the wording — see note A |
| 6 | src/http/jobsSettledLabelsReplay02.test.ts | 7daac4d (cfcd8d2 passes) | OLD_TEST_PINS_REPLACED_BEHAVIOUR (FR88 trap 4) | same as 4 | No, by the wording — see note A |

No CODE_REGRESSION or ENVIRONMENT case: all six pass at 712a7a7, fail every time from the first bad commit onwards, and the code does what FR88 / amended FR69 say.
(1811a7d, between cfcd8d2 and 7daac4d, changes only .harness/milestones.md and state.json.)

FR88 (quoted): "(4) state kept at module level that a step changes and that is not reset for each scenario (no `Before` hook or `before_scenario` resetting it) ... A trap found goes back to the model with a plain-words reason naming the file, step and trap, and uses one of FR67's attempts".
FR69 amended 2026-10-24 (quoted): "when the raw output fits the cap it is sent whole, with only blank-line runs collapsed".
Standing OK (requirements.md ~2477): "an existing test may be edited only where it asserts behaviour that FR67, FR69, FR71 or FR84 as amended on 2026-10-24, or FR88, replaces".

## Shared mechanism for 1, 2, 4, 5, 6 — FR88 trap (4), commit 7daac4d

`typescriptStateTraps` (server/src/jobs/stepTraps.ts:145-186) flags every top-level `let` a step callback assigns when no `Before(...)` mentions it. jobs.ts:1646-1677 runs it after lint/typecheck and before the step-definition review and the red gate; a trap ends the attempt (`step_trap_check` event, `known-trap check failed - trap (4)`). Every recorded/fixture TypeScript step file in these tests keeps `let <name>` and `let result` at module level with no `Before` (trap-scan log: all TS fixtures and all three replay records hit trap 4; no Python one does). So attempt 1 is now refused before the review/red gate the tests are waiting for. In the replay tests the queue then goes out of step: the next recorded reply (a review verdict or a plan) is served as step definitions, giving "reply rejected" on attempts 2 and 4, and the job goes stuck after 4 attempts.

### 1. m51s-check-proof — "runs a TypeScript job both ways through the real checks..."
`TypeError: null is not an object (evaluating 'good.step_definition_attempts[0].step_definition_review.verdict')` at m51s-check-proof.test.ts:207. The good fixture `scripts/fixtures/m51s/good/03-ts-greet-hi-impossible.json` (`let visitor`, `let result`) is trapped, so its review never runs. The test asserts the good set reaches review and red gate and is frozen. FR88 replaces that. Fix: add `Before(() => { visitor = ""; result = undefined; })` (+ `Before` import) to that fixture. (m51s good 01 and 02 TS also trip trap 4 but are not asserted by this file.)

### 2. review-bench — "held-out fixtures > good variants pass ... bad variants reach the reviews..."
review-bench.test.ts:81: `h02-ts-repeat` (bad) expected to reach the step-definition review, received false. Only the first failing expect shows. The trap scan shows every TS holdout variant, good and bad (h02, h03, h05, h07 = 8 files under `scripts/fixtures/review-holdout/{good,bad}/`), is trapped. So the good variants' `attempts.length 1` / red gate passed asserts would fail next. Fix: add a `Before` reset of the flagged names to each of the 8 fixtures. The bad variants' intended faults are unaffected (they are in the step wording, not the state). Python ones are clean.

### 4. jobsMislabelReplay02 — "M51zza-AC1: sent back to the proposer on the second red-gate run..."
Stuck: `attempt 1: known-trap check failed - trap (4) in features/steps/greet-optional-title.steps.ts ... attempt 2: reply rejected ...` (test.ts:79 wait). Record `.harness/evidence/M51zy/records/02-ts-greet-title.json` step defs (`let name`, `let result`) trapped on all 4 recorded attempts.
### 5. jobsPlanReplay01 — "M51zz-AC3: a third plan attempt follows the two recorded plans..."
test.ts:74 `plan_rejected` count 0, expected >= 2: the one recorded step-definition reply (`.harness/evidence/M51zy/records/01-ts-farewell.json`, `let nameForFarewell`, `let result`) is trapped, so the job never reaches planning; the recorded plan replies get eaten as step-definition attempts.
### 6. jobsSettledLabelsReplay02 — "M51zzm-AC4: the rewrite after the first send-back..."
Same stuck message as 4, file greet-new.steps.ts. Record `.harness/evidence/M51zzi/try2/records/02-ts-greet-title.json`: all 8 step-definition replies have trap 4 (`name`, `title`, `result`).

Fix for 4-6: keep the record files as they are (historical evidence). In each test, map every served `step_definitions` reply through a small helper that adds `Before` to the cucumber import and a `Before(() => { ...reset each module-level let... })` after the declarations, then replay as before. This keeps the still-required behaviour each test exists for (M51zza-AC1 send-back on the 2nd red-gate run, M51zz-AC3 third plan attempt, M51zzm-AC4 settled label) and only takes away the input FR88 now refuses. Each test's own asserts stay the same. The implementer must re-check that the red-gate result stays the same after the reset is added. It should, because the scenario that "passes before the work" does not depend on leaked state, but this needs a run to confirm.

Note A: this is inside the standing-OK wording: the tests implicitly assert that these exact step definitions reach the review/red gate, and FR88 replaces that. But it changes what a "replay of the recorded exchange" serves. The other option, used by 8e39a0c for the try 7 replay, is to rewrite the test to assert that trap 4 catches attempt 1. That would drop coverage of AC65/M51zza-AC1, M51zz-AC3 and M51zzm-AC4, which are still required, so it is not recommended. Each edit must be listed by commit in the Decisions entry.

## 3. jobsChecks — "M40a-AC2: the failing unit test's assertion text reaches the next worker request without foreign stack frames" (4f09c5b)
jobsChecks.test.ts:167 `expect(next).not.toContain("greet.test.ts:5")`. The raw bun output (about 700 chars) fits the 4 000 cap. Since 4f09c5b, `failureOutputForModel` (server/src/jobs/trimOutput.ts:159-167) sends it whole, so the frame line `at <anonymous> (/private/var/.../worktrees/<id>/src/greet.test.ts:5:26)` is included. The old trimmer dropped it. That frame is in the task's own test file, not foreign. The `node_modules` and assertion asserts at lines 164-166 still pass. Amended FR69 replaces the dropping of lines from output that fits. The fix is the same as c124d2e: delete line 167 and keep every positive assert. This is inside the standing OK (FR69).

## Not a test issue (for the orchestrator/owner)
Every recorded real-model TypeScript step file (M51zy jobs 01 and 02, M51zzi try 2 job 02, all 8 attempts) uses module-level `let` state with no `Before`. Expect trap 4 to use attempt 1 of most TypeScript jobs in the M51zzz six-job run, until the model takes in the trap message. That is what FR88 asks for. Also, in each of these files a `Given` sets the variable at the start of every scenario, so nothing actually leaks; the trap fires because FR88 defines "reset" as a `Before` hook. Whether that costs attempts the owner would rather not spend is the owner's call. It does not change this diagnosis.
