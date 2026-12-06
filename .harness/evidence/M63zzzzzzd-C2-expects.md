# M63zzzzzzd C2 (C2a) - changed existing expect lines and scaffolding

Rule: C2.md "Existing expect lines" (owner AC242 rule, decision 2026-11-16 at .harness/requirements.md:9268). The replaced
trigger: FR223's dispute opening on the 2nd same green failure (its red_test_dispute(_decided) events, its
red_test_dispute_review model step, attempt counts from waiting for a 2nd attempt) is replaced by the decision at the FIRST
attempt end: FR223's fixed rules first (attemptEndFixedRules; disputeReview off -> dispute recorded "decided by none"),
otherwise the one FR243 (4) review-model decision (off_limits_decision event and model call; allow -> returnTestToRed, keep /
unreadable -> the ladder goes on). Line numbers are of the current (new) file. Base: HEAD 1318b41e.

## Changed expect lines

### server/src/http/jobsRedDispute.test.ts (server has disputeReview: false, so the attempt-end path records the dispute "decided by none")
- :204 old `expect(opened(job)[0].detail).toStartWith(\`task 1: green attempts 1 and 2 failed the same way against the locked test ${LOUD}: \`)`
  new `...toStartWith(\`task 1: green attempt 1 ended still failing on an assertion against the locked test ${LOUD}: \`)`
  why: the dispute-open detail names the trigger; it now opens at attempt 1's end (attemptEndDisputeDetail), not at the 2nd same failure.
- :229 old `expect(opened(job).length).toBe(0);` new `expect(opened(job).length).toBe(1);`
- :230 old `expect(decided(job).length).toBe(0);` new `expect(decided(job).length).toBe(1);`
  why (test "AC1: no dispute when the failure differs between the two attempts"): the old 0 followed only from the two-in-a-row
  trigger needing the same failure twice; attempt 1 ends with the locked test failing on its assertion, so the replaced trigger
  opens (and, review off, decides by none) one dispute at attempt 1. Same strength (exact count). Test title not renamed (see Unresolved).
- :288 old `...toStartWith(\`task 2: green attempts 1 and 2 failed the same way against the locked test ${QUIET}: \`)`
  new `...toStartWith(\`task 2: green attempt 1 ended still failing on an assertion against the locked test ${QUIET}: \`)` - same as :204.
- :302 / :303 old `task 1: green attempts 1 and 2 failed the same way ... ${LOUD}` / `task 2: ... ${QUIET}`
  new `task 1: green attempt 1 ended still failing on an assertion ... ${LOUD}` / `task 2: ... ${QUIET}` - same as :204.
- :317 / :318 old `task 1: green attempts 1 and 2 failed the same way ... ${LOUD}` / `task 2: ... ${LOUD}`
  new `task 1: green attempt 1 ended still failing on an assertion ... ${LOUD}` / `task 2: ... ${LOUD}` - same as :204.

### server/src/http/jobsRedDisputeReview.test.ts (server A has disputeReview on: no fixed rule decides CLEAN, so the FR243 decision replaces the dispute's review step)
- :158 (helper expectWrongAndRewritten, used only by AC1 :196) old `expect(opened(job).length).toBe(1);` new `expect(decisions(job).length).toBe(1);`
- :159 old `expect(decided(job).length).toBe(1);` new `expect(opened(job).length).toBe(0);`
- :160 old `expect(decided(job)[0].detail).toContain(\`decided by ${rule}\`);` new `expect(decisions(job)[0].detail).toContain(\`decided by the ${rule}\`);`
- :161 old `expect(decided(job)[0].detail).toContain(WRONG);` new `expect(decisions(job)[0].detail).toContain(\`(green check): allow: \`);`
  why (158-161): the one decision is now the off_limits_decision (FR243 (4)) at attempt 1's end instead of red_test_dispute +
  red_test_dispute_decided at the 2nd failure; count 1 kept, plus no dispute opened (budget shared); the decided-by and
  "wrong" outcome become the decision's "decided by the review model" and "allow" (same outcome: back to red via returnTestToRed).
- :170 old `expect(k.lastIndexOf("red_passed")).toBeGreaterThan(k.indexOf("red_test_dispute_decided"));`
  new `...toBeGreaterThan(k.indexOf("off_limits_decision"));` why: the rewrite passes the red gate after the decision event that replaced red_test_dispute_decided.
- :193 old `expect(decided(job)[0].detail).toBe(\`task 1: the dispute of the locked test ${LOUD} was decided by review model (${WRONG}): ${reason}\`);`
  new `expect(decisions(job)[0].detail).toBe(\`task 1: decided by the review model on ${LOUD} (green check): allow: ${reason}\`);`
  why: the decision event's exact detail replaces the dispute-decided exact detail (exact match kept).
- :198 (const feeding the :199-201 expects) old `c.step === "red_test_dispute_review"` new `c.step === "off_limits_decision"`
- :202 old `...c.step === "red_test_dispute_review" && c.model === JOB...toBe(0)` new `...c.step === "off_limits_decision" && c.model === JOB...toBe(0)`
  why (198, 202): the review-model call's step is the FR243 decision's, replacing red_test_dispute_review; still exactly 1, on REVIEW, outcome ok, none on JOB.
- :216 old `expect(user).toContain("The failure of the green attempts");` new `expect(user).toContain("The failure of the task's check");`
  why: the one judge request is now the FR243 decision request (existing prompt, unchanged); its failure section heading. All the
  other request expects (REVIEW model, 2 messages, goal, scenario "Given the name", CLEAN, "Expected", format.required) are unchanged and pass.
- :229 old `expect(decided(job).length).toBe(1);` new `expect(decisions(job).length).toBe(1);`
- :230 old `...toBe(\`task 1: the dispute of the locked test ${LOUD} was decided by review model (right: the test stays locked): ${reason}\`);`
  new `expect(decisions(job)[0].detail).toBe(\`task 1: decided by the review model on ${LOUD} (green check): keep: ${reason}\`);`
  why: "right" (test stays locked) of the replaced dispute review = "keep" of the FR243 decision.
- :248 old `expect(decided(job).length).toBe(1);` new `expect(decisions(job).length).toBe(1);`
- :249 old `...toBe(\`task 1: the dispute of the locked test ${LOUD} was decided by review model (unreadable verdict: the test stays locked)\`);`
  new `...toBe(\`task 1: decided by the review model on ${LOUD} (green check): keep (unreadable answer): the reply is not a readable verdict\`);`
  why: the unreadable outcome of the replaced dispute review = the FR243 decision's unreadable outcome (keeps the lock).

### server/src/http/jobsOffLimitsDecision.test.ts
- :274 old `expect(disputes(done).length).toBe(1);` new `expect(disputes(done).length).toBe(0);`
- :275 old `expect(decisions(done).length).toBe(0);` new `expect(decisions(done).length).toBe(1);`
  why (test "(e) control: the same two same-way failures with no earlier decision do open a dispute"): the control's dispute was
  the 2nd-same-failure trigger; it is replaced by the decision at attempt 1's end (the same once-per-task budget, now taken by the
  decision). Test title not renamed (see Unresolved).

## Scaffolding-only changes (no expect line)
- jobsRedDispute.test.ts:167-168: helper `twoSameGreenFailures` (7 replies, two attempts) -> `firstGreenFailure` (4 replies, attempt 1) with its doc comment.
- jobsRedDispute.test.ts:200: AC1/AC3/AC4 reply order: the peeker `p.at(finish)` moved onto attempt 1's last finish (it read the lock at attempt 2's first reply, which no longer follows the same way).
- jobsRedDispute.test.ts:238, :282, :296: attempt 2's replies dropped (the rule-decided dispute now acts at attempt 1's end); peekers moved onto attempt 1's last reply.
- jobsRedDispute.test.ts:324 ("AC3: a refused edit ... opens no dispute"): replies `finish, finish, finish, finish, refused x3` -> `refused x5` so the refused-edit send-back still happens and attempt 1 does not end on a locked-test assertion mismatch (which would now open the dispute); all expects unchanged.
- jobsRedDispute.test.ts:337: replies after the dispute lengthened (`firstGreenFailure(OUTSIDE)` + 9 finishes) so the task still reaches its cap of 3 attempts after the attempt-1 dispute.
- jobsRedDisputeReview.test.ts:127-128: new helper `decisions` (off_limits_decision events) with a comment.
- jobsRedDisputeReview.test.ts:190: AC1 replies: stub verdict `wrong` -> `allow` (the FR243 reply shape), moved to straight after attempt 1; `locked.at` moved onto attempt 1's last finish; attempt 2's replies dropped.
- jobsRedDisputeReview.test.ts:226, :245: AC2 replies: stub `right` -> `keep` (and "not json" unchanged) moved from after attempt 2 to after attempt 1; three finishes added so attempt 2 still fails and the ladder still reaches task_retry_fresh (expect unchanged).
- jobsOffLimitsDecision.test.ts:272: waitUntil predicate waits for a decision instead of a dispute (not an expect line).
- jobsOffLimitsDecisionOnce.test.ts:186-188, :196 ("(g) reverse: a dispute first ..."): the first green reply makes src/greet.ts throw a TypeError (a failure in the task's own file, not an off-limits block), so the dispute still comes first, from FR223's two-in-a-row path; all expects unchanged.
