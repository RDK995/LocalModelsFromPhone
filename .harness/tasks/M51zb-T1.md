TASK  M51zb-T1 — a literal new-step example in the proposal request and the no-new-step send-back; Examples header/rows minItems 1 in the proposal schema

Routing: tier Mid, model sonnet, reason_code ORDINARY_IMPLEMENTATION, detail "prompt text + one shared constant + model-facing schema change across jobs.ts and scenarios.ts, with API tests through the fake Ollama".

Goal:
1. Export one constant from server/src/jobs/scenarios.ts (e.g. `NEW_STEP_EXAMPLE`) holding a literal new-step example as JSON text, shaped exactly as a step entry in a scenario's steps in the proposal format (check proposalSchema in scenarios.ts ~90-140 for the real step shape, e.g. a `then` list entry). Its value is concrete and quoted and contains no `{` or `}` INSIDE the step text, e.g. `{"new_step": "farewell returns \"Goodbye, Ken!\""}` (the surrounding JSON object braces are expected; the new_step string itself must have no braces so it passes M51za's brace rule, NEW_STEP_BRACE_REASON ~scenarios.ts:210, enforced ~177).
2. The scenario proposal request's system text (server/src/jobs/jobs.ts proposalRequest, ~2331-2357, the sentence "The proposal MUST include at least one new step (new_step) ...") additionally contains that example and states that `new_step` is a step in a scenario's steps list, never an Examples column name. KEEP the existing sentences (existing tests M51j-AC2 / M51b-AC1 assert them); add to them.
3. NO_NEW_STEP_REASON (scenarios.ts ~213-214, enforced ~255-257) additionally contains the same example (built from the constant) and the same "a step, never an Examples column name" statement. Keep its existing text as a prefix so existing assertions still hold.
4. The model-facing proposal format schema (proposalSchema, Examples part at scenarios.ts ~130-131: `properties: { header: strings, rows: { type: "array", items: strings } }`) gives `header` and `rows` `minItems: 1` each. Do not change the validator (validateExamples ~196-198 already refuses empty header/rows) and do not make Examples required: a proposal with no Examples table must still be accepted.

Background: run 6 — 0 of 9 rejected proposal replies wrote a `{"new_step": ...}` object and 4 of 9 used `new_step` as an Examples column name; M51j's sentence alone was not enough. Run 6 job 04 attempt 3 sent `header: []` which the schema allowed and the validator refused.

Relevant Requirements:
FR66 (proposal refused by code and proposed again; optional Examples table unchanged), FR67 (one-new-step rule unchanged). Milestone M51zb in .harness/milestones.md.

Acceptance Criteria:
- M51zb-AC1: Through the server API with a scripted fake Ollama, the scenario proposal request the fake Ollama receives contains a literal example of a new step object (a `{"new_step": ...}` entry in a scenario's steps, with a concrete quoted value and no `{` or `}`) and states that `new_step` is a step in the steps list, never an Examples column name; the example step, put in a proposal, passes the proposal check.
- M51zb-AC2: Through the server API with a scripted fake Ollama, a proposal sent back because it adds no new step carries a reason containing the same literal new-step example, and the retry request the fake Ollama receives contains that reason.
- M51zb-AC3: The proposal format schema in the request the fake Ollama receives gives the Examples `header` and `rows` `minItems: 1`; a proposal with no Examples table is still accepted, and a proposal with an empty `header` (run 6 job 04 attempt 3 form) is still refused with its reason passed back on the retry.
- M51zb-AC4: `cd server && bun test && bun run typecheck` pass with no test removed or weakened.

Relevant Files:
- server/src/jobs/scenarios.ts (proposalSchema, validateStep, validateExamples, checkProposal, NO_NEW_STEP_REASON, NEW_STEP_BRACE_REASON)
- server/src/jobs/jobs.ts proposalRequest ~2331-2357 (prompt text; also how the retry request carries the rejected reason)
- server/src/http/jobsProposalRules.test.ts (API tests with an inline fakeOllama; copy the shape of "M51j-AC2: a plan with no new step is still rejected with NO_NEW_STEP_REASON" ~l.102 and "M51za-AC1 ..." ~l.117)
- server/src/http/jobsProposals.test.ts (more proposal API tests, incl. how the format schema in the request is inspected, "AC2: sends the library as an enum" ~l.124)
- server/src/jobs/scenarios.test.ts (unit tests of the proposal check)

Files Allowed To Change:
- server/src/jobs/scenarios.ts
- server/src/jobs/jobs.ts (proposalRequest system text only)
- server/src/http/jobsProposalRules.test.ts
- server/src/jobs/scenarios.test.ts

Constraints:
- Follow existing patterns. No new dependencies. Do not weaken, delete or loosen any existing test or assertion.
- No change to retry caps, the one-new-step rule, the brace rule, or the validator's rules. No Mac model, server restart or live run.
- Red -> Green -> Refactor: write the failing tests first and see them fail.
- Tests to add in server/src/http/jobsProposalRules.test.ts, named with their AC ids:
  (AC1) the first proposal request body sent to the fake Ollama contains the example constant's text and the "never an Examples column" statement; and a proposal whose step is the example (parsed from the constant) plus otherwise valid content is accepted (shown to the owner / not logged invalid).
  (AC2) an all-library proposal is rejected; the rejection reason contains the example constant's text; the second request to the fake Ollama contains that reason.
  (AC3) the request's `format` schema has Examples `header.minItems === 1` and `rows.minItems === 1`; a proposal with no Examples table is accepted; a proposal with `examples: { header: [], rows: [...] }` (adapt to the real shape) is rejected and the retry request carries the '"header" must be a non-empty list of strings' reason.

Tests:
cd /Users/ryankenny/Projects/CodingHarnessv2/server && bun test src/jobs/scenarios.test.ts src/http/jobsProposalRules.test.ts src/http/jobsProposals.test.ts && bun test && bun run typecheck

Return:
- Summary
- Files changed
- Tests run
- Test result
- Unresolved issues
