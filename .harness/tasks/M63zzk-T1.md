TASK

Tier: Mid (sonnet). Routing: reason_code ORDINARY_IMPLEMENTATION - a decision rule in the scenario proposal loop of server/src/jobs/jobs.ts, with job-API tests.

Goal:
FR157 part 1. In the scenario proposal loop of /Users/ryankenny/Projects/CodingHarnessv2/server/src/jobs/jobs.ts (~line 3686-3712), the M63zzi (FR155 part 1) impossible-step check `impossibleGiven` (~line 479) currently runs on the whole merged proposal. When the saved feature checks were put in by code (`putInFeatureChecks`, ~line 3698: `job.feature && job.feature_checks?.length && !openUntestableSendBack(job)`), the put-in checks come first in the merged proposal (the first `job.feature_checks.length` scenarios), and the model cannot change them, so every reply is rejected for the same step and all MAX_PROPOSAL_ATTEMPTS are spent ("The model gave no usable scenario proposal in 3 attempts.", ~line 3897). Change it so:

(a) When the feature checks were put in by code, impossibleGiven checks only the model-written scenarios (those after the first job.feature_checks.length). A model-written scenario holding a recorded impossible Given/When is still rejected exactly as today (same detail flow, same attempt counting).
(b) When a put-in feature check itself holds a recorded impossible Given or When step (a step text present in job.red_gate_given_errors), the proposal attempts are NOT spent on it:
    - if the job has not used its FR131 untestable send-back (`!usedUntestableSendBack(job)`, ~line 334), that send-back is opened so the feature checks become rewritable on the next proposal request. Follow the FR130 precedent at ~line 3820-3840 (`job.untestable_review_sent_back = { at, reasons, feature_checks: structuredClone(job.feature_checks!) }`, a `checks_sent_back_untestable` event, then the loop carries on so the next request has the checks rewritable) — reuse that mechanism or an equivalent one; the reasons must name the feature check (scenario name) and the impossible step text.
    - otherwise (send-back already used), the job is made stuck at once (do not wait for 3 attempts) with a reason naming the feature check and its impossible step (for example `The feature check "<name>" holds the step "<step>", which failed before the work in the red gate (<error>); ...`). Use the same stuck mechanism the proposal loop uses for the 3-attempt case (job.stuck with failing_check "scenario_proposal" or whatever that path sets, and `stuck(job, reason)`).
    Decide whether this check is done once before calling the model or on each reply; doing it before the model call (the put-in checks are known in advance) is acceptable and avoids a wasted model call, but either way the job must not spend 3 attempts.
(c) The rejection message for a model-written step says "Given" or "When" according to the step's keyword. Today's detail text is: `The step "<step>" failed before the work in the red gate (<error>). What the job creates cannot be a Given; check it in a Then step instead.` For a Given keep that text exactly; for a When, say "When" in place of "Given" (e.g. `... What the job creates cannot be a When; check it in a Then step instead.`). This needs impossibleGiven (or a sibling) to report the keyword of the matched step (see givenWhenTexts just above it, which expands Examples rows).

Unchanged (FR157 (3)): the FR155 rule for model-written scenarios and for rewrites while the untestable send-back is open (when `openUntestableSendBack(job)` is truthy the whole reply is checked as today), the FR131 single send-back limit, attempt counts, the mislabel cap, every other check and hint, reply formats, the runner.

Relevant Requirements:
/Users/ryankenny/Projects/CodingHarnessv2/.harness/requirements.md lines 2162-2193 (FR157) and 3422-3431 (AC155). Read them.

Acceptance Criteria (the milestone's, this task owns AC1 and AC2):
- M63zzk-AC1: Through the job API with a scripted model, a feature job that has used its untestable send-back and whose saved feature check holds a When recorded in red_gate_given_errors gets a reply whose own scenarios are valid: the reply is not rejected for the put-in step, and the job does not spend 3 proposal attempts on the same rejection; it is made stuck at once with a reason naming the feature check and the step.
- M63zzk-AC2: Through the job API, the same put-in impossible step on a feature job that has not used its untestable send-back opens that send-back (reasons name the check and the step) so the check can be rewritten; a model-written scenario holding a recorded impossible When is still rejected, and the message says "When" (a Given says "Given").
- Tests: put them in a NEW file /Users/ryankenny/Projects/CodingHarnessv2/server/src/http/jobsPutInImpossibleStep.test.ts, test names prefixed 'M63zzk-AC1' / 'M63zzk-AC2'. Build fixtures by copying the patterns of server/src/http/jobsImpossibleGiven.test.ts (how red_gate_given_errors is set up and a scripted model driven) and server/src/http/featureJobOwnChecks.test.ts / jobsUntestableSendBack.test.ts (feature jobs with saved feature checks, used untestable send-back). Assert through the job API (job state, stuck reason, events, number of proposal model calls), not by calling private functions.
- Red first: show each new test failing against the unchanged code before implementing (record that in your return).

Relevant Files:
- server/src/jobs/jobs.ts (proposal loop ~3660-3900; impossibleGiven ~479; givenWhenTexts just above; openUntestableSendBack ~321; usedUntestableSendBack ~334; FR130 send-back ~3815-3845)
- server/src/jobs/featureJobChecks.ts (putInFeatureChecks)
- server/src/http/jobsImpossibleGiven.test.ts, featureJobOwnChecks.test.ts, jobsUntestableSendBack.test.ts (patterns)

Files Allowed To Change:
- server/src/jobs/jobs.ts
- server/src/jobs/featureJobChecks.ts (only if needed)
- server/src/http/jobsPutInImpossibleStep.test.ts (new)

Constraints:
- No existing test file may be edited. No existing expect line may change. If making this work requires an existing test's assertion to change, STOP and return FAIL naming the test and assertion.
- Keep the change minimal and in the style of the surrounding code (comments tagged `M63zzk (FR157 part 1): ...`).
- Do not commit. Obey every rule in /Users/ryankenny/Projects/CodingHarnessv2/.harness/tasks/M63zzk-HARD-RULES.txt.

Tests:
cd /Users/ryankenny/Projects/CodingHarnessv2/server && bun test src/http/jobsPutInImpossibleStep.test.ts && bun test src/http/jobsImpossibleGiven.test.ts src/http/featureJobOwnChecks.test.ts src/http/jobsUntestableSendBack.test.ts && bun run typecheck

Return:
- Summary
- Files changed
- Tests run (with pass/fail counts) and the red run you saw first
- Test result
- Unresolved issues
