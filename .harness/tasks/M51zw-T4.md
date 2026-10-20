TASK M51zw-T4 — the M51zq-AC5 replay test strips the brackets from run-9 job 06's recorded steps (owner-agreed AC62 amendment)

Routing: tier Mid, model sonnet, reason_code ORDINARY_IMPLEMENTATION, detail: the one allowed edit to an existing test; being wrong (weakening it) is expensive and must be avoided, so not Cheap.

Goal:
In server/src/http/jobsProposalRetryFixes.test.ts, the test "M51zq-AC5: the recorded replies, served in order, show fixes (a), (b) and (c) in the requests sent" (describe "M51zq replay: run-9 job 06 recorded model exchange", around lines 175-230) now fails at `expect(reviewReq).toBeDefined()` because the new AC62 rule (checkProposal refuses ( ) { } / \ in a new step) refuses the first recorded proposal. That recorded proposal (record .harness/evidence/M51/run9/records/06-py-greet-default.json, model_calls[1], step "proposal") has these new steps with brackets:
  `greet() is called with no arguments`
  `the result of greet() is "Hello, friend!"`
  `the name "Ken" is passed to greet()`
  `the result of greet("Ken") is "Hello, Ken!"`
The later recorded proposal replies (model_calls[3..5]) contain no ( ) / in their steps (only JSON braces/escapes) — confirm this yourself.

Change: where the test builds `proposalReplies` (from `recorded("proposal")`), remove the brackets from the recorded steps before they are served: `greet()` becomes `greet`, and `greet("Ken")` becomes `greet "Ken"` (brackets removed, a space keeps the words apart). Apply it to the proposal replies only (not the questions or scenario_review replies), as a string transform on the reply text, e.g. `.replaceAll("greet()", "greet").replaceAll('greet(\\"Ken\\")', 'greet \\"Ken\\"')` — mind that the reply is raw JSON text so the quotes inside are escaped `\"`. Add a short comment citing AC62's 2026-10-20 amendment (owner decision: "Tweak the old test"). After the transform, assert nothing (or add a guard expect) that no proposal reply still contains `(` or `)` inside a new_step — a guard is welcome; do not remove or loosen any existing expect.

Owner-agreed constraint (requirements AC62 amendment, commit 2873576): "the existing M51zq-AC5 replay test may be changed so that, before replaying run-9 job 06's recorded exchange, it removes the brackets from the recorded steps (greet() becomes greet); everything else it checks stays unchanged. This is the one allowed edit to an existing test."
So: every existing `expect` in that test and every other test in the file stays byte-identical. If any existing assertion (e.g. the `Then the greeting is 'Hello, friend!'` suggestion check, the `matches the library step` rejection, the stuck reason) fails after the transform, do NOT change it — stop and report FAIL with the exact failing assertion and why.

Relevant Files:
- server/src/http/jobsProposalRetryFixes.test.ts
- .harness/evidence/M51/run9/records/06-py-greet-default.json (read-only)
- server/src/jobs/scenarios.ts (the rule; read-only)

Files Allowed To Change:
- server/src/http/jobsProposalRetryFixes.test.ts (only the construction of the served proposal replies in the M51zq-AC5 test, plus a comment and optional guard expect)

Constraints:
- No production code changes. Do not modify the evidence record. Do not weaken, skip or remove any test or assertion. Never git stash, never commit. Foreground tests only. Another worker may concurrently edit server/src/http/jobsProposalPlainWords.test.ts and server/src/jobs/scenarios.test.ts — do not touch them, and ignore their changes in git status.

Tests (run from /Users/ryankenny/Projects/CodingHarnessv2/server):
bun test src/http/jobsProposalRetryFixes.test.ts
(expected: all tests pass; at HEAD before your change the M51zq-AC5 test fails at the reviewReq toBeDefined expect)

Return:
- Summary
- Files changed
- Tests run
- Test result (pass/fail counts)
- Unresolved issues
