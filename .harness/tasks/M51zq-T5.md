TASK  M51zq-T5  (Routing: tier=Cheap, model=haiku, reason_code=BOUNDED_LOW_RISK, detail="one-condition change to an existing string composition plus a test written from a stated assertion")

Goal:
After a review objected and the proposal check then rejects the rewrite, the retry states that the check's reason takes precedence over earlier reviewer advice EVEN WHEN every review objection was dropped as conflicting. Today the precedence sentence is only sent when at least one objection is kept, so in the real run-9 job 06 case (both objections conflict) it is never sent.

Relevant Requirements:
.harness/requirements.md lines 1100-1111 (AC57 (b)).

Acceptance Criteria:
- M51zq-AC2 (the part this task closes): "...the next proposal request's last user message does not repeat the conflicting review objection, ends with the check's reason, and states that this reason takes precedence over earlier review advice."

Relevant Files:
- server/src/jobs/jobs.ts ~line 2292, inside proposeScenarios:
  `const objection = kept.length === 0 ? "" : \`A reviewer also objected to your earlier version:\n${...}\n\nThis check takes precedence over any earlier reviewer advice:\n\`;`
  `reviewReasons` holds the review's objections (empty when no review has failed yet); `kept` is those that survive the conflict filter.
- server/src/http/jobsProposalRetryFixes.test.ts: existing M51zq tests. The AC2 test (describe "M51zq retry request: the check's reason wins over conflicting review advice") shows how to script a passing proposal, a failing review, and a rewrite rejected by the library-match check. The AC5 replay test (describe "M51zq replay: run-9 job 06 recorded model exchange") currently asserts the first request after the library-match rejection has no "A reviewer" block.

Required behaviour:
- kept non-empty: unchanged (reviewer block, then "This check takes precedence over any earlier reviewer advice:", then the check's reason).
- kept empty but reviewReasons non-empty: objection is exactly "This check takes precedence over any earlier reviewer advice:\n" (no "A reviewer also objected" block), then the check's reason.
- reviewReasons empty (no review objection ever): unchanged, no precedence sentence.

Tests to add (append, names prefixed "M51zq-AC2:"):
1. API test: the review fails with ONLY a conflicting objection (one that suggests the library wording, e.g. "Use the Then step: the greeting is 'Hello, friend!' instead."); the rewrite is rejected by the library-match check. Assert the next proposal request's last user message does not contain "the greeting is 'Hello, friend!'", does not contain "A reviewer also objected", contains "This check takes precedence over any earlier reviewer advice:", and the library-match reason text appears after that sentence. Must fail on the current code (record the red run).
2. In the AC5 replay test, ADD an assertion that the first request after the library-match rejection contains "This check takes precedence over any earlier reviewer advice:" before the check's reason. Do not remove any existing assertion there.

Files Allowed To Change:
- server/src/jobs/jobs.ts
- server/src/http/jobsProposalRetryFixes.test.ts (add tests/assertions only)

Constraints:
- Do not change unrelated behaviour. Do not introduce dependencies.
- Do not weaken, remove or loosen any existing test or assertion.
- FR66's MAX_PROPOSAL_ATTEMPTS stays 3. Do not change MAX_REVIEW_REWRITES, REVIEW_SAMPLING, or any model/sampling options.
- Red -> Green -> Refactor: write the failing test first, confirm it fails on the current code (record the failing output), then implement.
- Never run the full server suite (`bun test` with no files): it takes ~16 minutes. Run only the command under Tests, in the foreground, never in the background.
- Never use git stash, git reset, or commit. Leave changes uncommitted.

Tests:
cd /Users/ryankenny/Projects/CodingHarnessv2/server && bun test src/jobs/scenarios.test.ts src/http/jobsProposalRetryFixes.test.ts src/http/jobsProposalLibraryMatch.test.ts src/http/jobsProposals.test.ts src/http/jobsProposalRules.test.ts src/http/jobsScenarioLabels.test.ts src/http/jobsScenarioReview.test.ts src/http/jobsReviewModel.test.ts src/http/jobsThinkingOff.test.ts && bun run typecheck

Return:
- Summary
- Files changed
- Tests run (command, exit status, pass/fail counts; plus the red run showing the new test failing before the change)
- Test result (PASS / FAIL / BLOCKED / CONTINUE)
- Unresolved issues
