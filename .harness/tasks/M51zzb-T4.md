TASK — M51zzb T4: amended AC62 — quoted text is not checked by the plain-words rule; the review-bench test counts a plain-words refusal as caught

Routing: tier Mid, model sonnet, reason_code ORDINARY_IMPLEMENTATION, detail: small validator change with quote-pairing edge cases, rule wording, new tests, and the one allowed edit to an existing script test whose record shape the worker must read.

Goal:
Make the two failing server script tests pass by implementing exactly what amended AC62 allows, nothing more.

(a) In server/src/jobs/scenarios.ts `validateStep` (~:199-224, the `new_step` branch ~:214-221), the refused characters `NEW_STEP_SPECIAL_CHARACTERS` ( ( ) { } / \ ) are checked only OUTSIDE double-quoted values. Text between a PAIR of double quotes (`"` ... `"`) is not checked. Text outside quotes is checked as before, and any text after an UNPAIRED double quote (an odd final `"` with no closing partner) is checked as before. So `the greeting shouts "src/greet.ts"` is accepted; `I call farewell("Ken")` is still refused for `(`; `say "a/b" then c/d` is refused for `/` (outside quotes); `say "a/b` (unpaired) is refused for `/`. The refusal reason keeps the same form (`newStepPlainWordsReason`, naming the step and the character; the brace extra sentence unchanged). Library steps (`phrase` + `args`) are not affected.
(b) The rule text `NEW_STEP_PLAIN_WORDS_RULE` (~:263-264, stated up front in the proposal request and reused in the refusal) must say so: e.g. change "Double-quoted values are allowed;" to say text between a pair of double quotes is not checked, keeping the rest. First grep every test that asserts this rule text (server/src/jobs/scenarios.test.ts, server/src/http/jobsProposalPlainWords.test.ts, src/jobs/jobs.ts usage, and anything else) — tests that import the constant are fine; if any EXISTING test hard-codes the old wording and would need editing, do NOT edit it: choose wording that keeps it passing (for example append a sentence rather than rewriting one), and if that is impossible, stop and report.
(c) The ONE allowed edit to an existing test: server/scripts/review-bench.test.ts, test "good variants pass lint/typecheck untouched and the red gate; bad variants reach the reviews they are meant for" (~:60-86). Change it so that a BAD variant whose proposal was refused by the plain-words rule — the recorded refusal reason names the step and the character (i.e. contains `this new step contains the character`) — counts as caught even with no scenario review (`scenario_reviews.length` may then be 0). Every other variant (all good ones, and every bad one not refused this way) is still checked exactly as before, including the existing `reached`/`step_definition_review` and `fixed_automatically` checks. Read the record written by runProof (the `v` object; find where proposal attempts / refusal reasons are recorded, e.g. via server/scripts/ review-bench / proof code) to decide what to check; do not loosen anything else. The fixture server/scripts/fixtures/review-holdout/bad/h01-py-shout.json stays UNCHANGED, as do all other fixtures.

Relevant Requirements (authoritative, .harness/requirements.md AC62 :1195-1222, amended 2026-10-20 in 2c0229c):
"(a) the refused characters are checked only outside double-quoted values: text between a pair of double quotes is not checked (so `the greeting shouts "src/greet.ts"` is accepted), while text outside quotes, and any text after an unpaired double quote, is checked as before; the proposal request's statement of the rule says so; automated tests show a quoted `/`, `(` or `\` accepted and the same character outside quotes still refused, and `server/scripts/m51-live-jobs.test.ts` ("rejects a proposal whose quoted expected value is a file path...") passes unchanged; (b) a second allowed edit to an existing test: `server/scripts/review-bench.test.ts` ("held-out fixtures > ... bad variants reach the reviews they are meant for") may be changed so that a bad variant whose proposal is refused by this plain-words rule (refusal reason naming the step and the character) counts as caught even with no scenario review; the fixture `scripts/fixtures/review-holdout/bad/h01-py-shout.json` stays unchanged, and every other variant is still checked as before. These two are the only allowed edits to existing tests." (The other allowed edit, jobsProposalRetryFixes.test.ts, was already made in M51zw; do not touch it.)

Acceptance Criteria (for this task):
- New tests in server/src/jobs/scenarios.test.ts (add new `it` blocks; do not edit existing ones) show, through checkProposal: a new step with `/`, `(` and `\` each inside a pair of double quotes is accepted; the same character outside quotes in the same step is still refused with the plain-words reason naming the step and the character; text after an unpaired double quote is still checked; NEW_STEP_PLAIN_WORDS_RULE states that text between double quotes is not checked. Red first: run them on the current code and record the failure.
- server/scripts/m51-live-jobs.test.ts passes UNCHANGED.
- server/scripts/review-bench.test.ts passes with only the allowed edit described in (c).
- All existing tests in server/src/jobs/scenarios.test.ts, server/src/http/jobsProposalPlainWords.test.ts and server/src/http/jobsProposalRetryFixes.test.ts pass unchanged; server typecheck passes.

Relevant Files:
- server/src/jobs/scenarios.ts
- server/src/jobs/scenarios.test.ts
- server/scripts/review-bench.test.ts
- server/scripts/m51-live-jobs.test.ts (read only; :207-229)
- server/scripts/fixtures/review-holdout/bad/h01-py-shout.json (read only)
- server/src/http/jobsProposalPlainWords.test.ts (read only)
- .harness/evidence/M51zzb/T3-diagnosis.log (read only: cause analysis)

Files Allowed To Change:
- server/src/jobs/scenarios.ts
- server/src/jobs/scenarios.test.ts (additions only)
- server/scripts/review-bench.test.ts (only the edit in (c))

Constraints:
- Follow existing repository patterns. Do not change unrelated behaviour. No new dependencies. Do not weaken tests; no edits to existing tests other than (c).
- Red -> Green: new tests first, see them fail, then implement.
- Commands run in the FOREGROUND, wrapped `perl -e 'alarm shift; exec @ARGV' <secs> ...` (`timeout` is not installed). Never background, never poll. Do NOT run the whole server suite (it exceeds the shell limit); run only the Tests below.
- No live action. Do not commit; no git stash; do not edit .harness/.

Tests:
cd /Users/ryankenny/Projects/CodingHarnessv2/server && perl -e 'alarm shift; exec @ARGV' 400 bun test src/jobs/scenarios.test.ts src/http/jobsProposalPlainWords.test.ts src/http/jobsProposalRetryFixes.test.ts
cd /Users/ryankenny/Projects/CodingHarnessv2/server && perl -e 'alarm shift; exec @ARGV' 580 bun test scripts/m51-live-jobs.test.ts
cd /Users/ryankenny/Projects/CodingHarnessv2/server && perl -e 'alarm shift; exec @ARGV' 580 bun test scripts/review-bench.test.ts
cd /Users/ryankenny/Projects/CodingHarnessv2/server && perl -e 'alarm shift; exec @ARGV' 300 bun run typecheck

Return:
- Summary
- Files changed
- Tests run (each command, pass/fail counts, exit status)
- Test result
- Red evidence (command and failure seen before the implementation)
- The exact diff of server/scripts/review-bench.test.ts
- Unresolved issues
