TASK M51zw-T1 — checkProposal refuses ( ) { } / \ in a new step, with a plain-words reason

Routing: tier Mid, model sonnet, reason_code ORDINARY_IMPLEMENTATION, detail: checker rule change plus unit tests; must keep the M51za brace tests passing unchanged.

Goal:
In server/src/jobs/scenarios.ts, a step marked new (`new_step`) that contains any one of the characters ( ) { } / \ is refused by checkProposal, with a reason that names the scenario, the step and the character, asks for plain words, and gives the worked example I say farewell to "Ken". Double-quoted values stay allowed. Library steps (`phrase` + `args`) are not affected. Unit tests in server/src/jobs/scenarios.test.ts prove it (Red first: the new tests must fail on the code at baseline ab8e84e).

Relevant Requirements:
- AC62 in .harness/requirements.md (lines ~1184-1193): refused characters ( ) { } / \ in new steps only; reason names scenario, step and character, asks for plain words, worked example `I say farewell to "Ken"`; double quotes allowed; library steps unaffected; TypeScript and Python kits alike (checkProposal is kit-independent; keyedLibrary path must not bypass it).
- Background: M51zs job 01 approved `I call farewell("Ken")`; Cucumber Expressions read ( ) as optional text, so the step never matched.

Acceptance Criteria (M51zw-AC1):
- checkProposal unit tests show a proposal is refused when a step marked new contains any one of `(` `)` `{` `}` `/` `\` (each character tested, one test case per character); the reason names the scenario, the step and the character, asks for plain words (the words "plain words" appear), and gives the worked example `I say farewell to "Ken"`.
- A new step with double-quoted values and no such character (`I say farewell to "Ken"`) passes checkProposal; library steps (`phrase` + `args`, e.g. phrase "the name {string}" with args ["Ann"]) are not affected — test both with and without a keyedLibrary (Python kit) argument.
- The new refusal tests fail on the code at ab8e84e (Red), then pass.

Design (follow it):
- Export from scenarios.ts:
  - `NEW_STEP_SPECIAL_CHARACTERS` — readonly array ["(", ")", "{", "}", "/", "\\"].
  - `NEW_STEP_PLAIN_WORDS_EXAMPLE = 'I say farewell to "Ken"'`.
  - `NEW_STEP_PLAIN_WORDS_RULE` — one sentence-pair stating the rule up front, suitable for the proposal request AND reused in the refusal reason. It must contain: the six characters written as `( ) { } / \`, the words "plain words", that double-quoted values are allowed, and the example, e.g.:
    `A new step must be plain words: it must not contain any of ( ) { } / \ because the step-definition tools read them as special characters. Double-quoted values are allowed; for example write I say farewell to "Ken", not I call farewell("Ken").`
  - A function `newStepPlainWordsReason(where: string, step: string, ch: string): string` (or equivalent) producing e.g. `Scenario "X", When step "I call farewell("Ken")": this new step contains the character "(". <NEW_STEP_PLAIN_WORDS_RULE>`.
- In validateStep's new_step branch, replace the `/[{}]/` check with: find the first character of the step text that is in NEW_STEP_SPECIAL_CHARACTERS; if found, fail with the new reason. When that character is `{` or `}`, ALSO append the existing NEW_STEP_BRACE_REASON to the reason, so the existing M51za tests (scenarios.test.ts ~lines 200-229, and server/src/http/jobsProposalRules.test.ts ~line 123/128 which expect NEW_STEP_BRACE_REASON and the `Scenario "Greet Ann", When step "<text>"` prefix) keep passing unmodified. Keep NEW_STEP_BRACE_REASON exported and unchanged.
- Do not touch the `phrase` branch.
- Before finishing, grep server/src for test fixtures whose `new_step` value contains any of the six characters (e.g. `new_step: "...(...` or `/`) and report them under Unresolved issues if any existing test would now break — do NOT edit existing tests to make them pass.

Relevant Files:
- server/src/jobs/scenarios.ts (validateStep ~line 199-220, NEW_STEP_BRACE_REASON ~249, checkProposal ~298)
- server/src/jobs/scenarios.test.ts (M51za tests ~200-229 show the style)

Files Allowed To Change:
- server/src/jobs/scenarios.ts
- server/src/jobs/scenarios.test.ts (add new tests only; do not modify or remove existing ones)

Constraints:
- Follow existing repository patterns (comment new exports with `/** M51zw: ... */`).
- Do not change unrelated behaviour. Do not introduce dependencies. Do not weaken tests. Never git stash, never commit.
- Run tests in the foreground only; never the full server suite.

Tests (run from /Users/ryankenny/Projects/CodingHarnessv2/server):
bun test src/jobs/scenarios.test.ts src/http/jobsProposalRules.test.ts && bun run typecheck

Return:
- Summary
- Files changed
- Tests run (including the Red run showing the new tests failing before the implementation)
- Test result
- Unresolved issues
