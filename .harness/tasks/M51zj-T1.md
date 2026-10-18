TASK  M51zj-T1 — a proposal step labelled new whose words match a library step pattern is sent back, naming the step and the library step it matches

Routing: tier Mid, model sonnet, reason_code ORDINARY_IMPLEMENTATION, detail "new rule in checkProposal reusing the existing pattern-to-regex matcher across a module boundary (possible import cycle), keyword-aware for Python, plus unit and API tests in both kits"

Goal:
Run 8 (owner decision 2026-10-18, AC55 b-A1): job 02's scenario proposal labelled the library step `Then the greeting is "..."` as a NEW step (`{"new_step": "the greeting is \"Hello, Ann!\""}`); later the writer's definition of it was stripped as a library redefinition, and the library Then could not see the new work. Make the scenario-proposal check `checkProposal` (server/src/jobs/scenarios.ts:244) send back a proposal in which any step written as `{ "new_step": <text> }` has a text that a library step pattern matches. The returned reason must name the step text and the library step pattern it matches, and tell the model what to do. Because jobs.ts (around l.2029-2036) already turns `checked.reason` into `rejectedAttempt.reason`, which the next proposal request carries, the retry request then carries that reason; confirm this through the API rather than changing jobs.ts unless it is actually needed.

Rule detail:
- Matching: reuse the existing matcher in server/src/jobs/stepDefinitions.ts (`patternRegex` l.334, `stepIsDefined` l.357, `stepIsDefinedAs` l.362, `patternUnmodelled` l.395). NOTE: stepDefinitions.ts imports from scenarios.ts (l.14), so importing stepDefinitions from scenarios.ts would create a cycle. Move `patternRegex` (and `patternUnmodelled` if you use it) into scenarios.ts (or a new small module that both import) and have stepDefinitions.ts import it from there, with behaviour unchanged. Do not duplicate the regex logic.
- TypeScript (cucumber-js matches regardless of keyword): a new step matches if any library pattern matches its text (as `stepIsDefined`). `checkProposal` gets the TypeScript library as `library: string[]` (keyedLibrary undefined).
- Python (behave matches only under the same keyword, or @step): when `keyedLibrary` is given, a new step matches only an entry whose keyword is the step's group (given/when/then; And inherits its group) or `step` or `any` (as `stepIsDefinedAs`). A new When step whose text matches only a library @then pattern is NOT sent back.
- Conservative: a library pattern that `patternUnmodelled` (or equivalent) says the regex does not model never causes a send-back (a false send-back would block a valid proposal).
- A step given as `{ phrase, args }` (a library reuse) is never affected by this rule.
- Order: run this rule after the existing per-scenario shape checks pass and before (or alongside) the existing no-new-scenario / no-new-step checks, so that existing reasons for existing failing inputs are unchanged. Report the first offending step.
- Reason wording: export it so tests can import it. Suggested form (keep the exported constant prefix stable so tests can `toContain` it):
  `Scenario "<name>": the new step "<text>" matches the library step "<pattern>". A step marked new must be worded as your own new step, not a library step: either use the library step as {"phrase": "<pattern>", "args": [...]}, or word your new step differently so no library step matches it.`
  Export a constant such as `NEW_STEP_MATCHES_LIBRARY` holding the fixed sentence ("A step marked new must be worded as your own new step, not a library step") and build the reason from it.

Relevant Requirements:
AC55 (.harness/requirements.md l.1079-1083): "a proposal step marked *new* whose words match an existing library step is sent back with the reason". FR66 (l.593-605). Milestone M51zj in .harness/milestones.md (search "## M51zj").

Acceptance Criteria:
- M51zj-AC1: Through the server API with a scripted fake Ollama, a scenario proposal in which a step labelled new matches a library step pattern (a TypeScript cucumber-expression library step and a Python behave library step) is sent back with a reason naming the step and the library step it matches, and the retry request carries that reason.
- M51zj-AC2: In the same tests, a proposal whose new steps match no library step, and one that reuses a library step unlabelled as new, pass the proposal check as before; existing proposal-check tests still pass unchanged.
- M51zj-AC3: Focused server tests (the test files for the code this milestone changes, plus directly dependent test files) and `cd server && bun run typecheck` pass, with no test removed or weakened. Do NOT run the full `bun test` suite.

Tests to add (name each with its AC id, e.g. `it("M51zj-AC1: ...")`):
1. Unit, in server/src/jobs/scenarios.test.ts, a NEW `describe("checkProposal new step matching a library step (M51zj)")`:
   - TS: library containing a cucumber expression with {string} (e.g. `the greeting is {string}`); a proposal with `{new_step: 'the greeting is "Hello, Ann!"'}` is rejected; reason contains the step text, the pattern and NEW_STEP_MATCHES_LIBRARY.
   - Python keyed: entry {keyword:"then", pattern:'the greeting is "{expected}"'} (use whatever form the Python kit actually uses); a Then new step `the greeting is "Hello, Ann!"` is rejected; the same text as a new When step is accepted (keyword differs).
   - Accepted: new steps that match no library pattern; a library step reused as {phrase,args}; an unmodelled pattern (e.g. TS `I have (a )cucumber` or similar) never causes a send-back.
2. API, in a NEW file server/src/http/jobsProposalLibraryMatch.test.ts, modelled on server/src/http/jobsProposalRules.test.ts (scripted fake Ollama that records requests, createServer with scenarioReview:false, stepDefinitionReview:false; waitFor helper). One describe for a TypeScript project and one for a Python project created with createProject (find the starter kit's real library step patterns from the created project's features/steps files; use a real one in each language, ideally the `the greeting is ...` Then step). For each language:
   - first proposal reply marks the library Then as a new_step with matching text; second reply is a valid proposal. Assert the job reaches the next state after the second proposal, the first attempt's recorded detail / the job's model_calls entry has the reason naming step and pattern, and the second proposal request (from the recorded requests) contains that reason text.
   - a proposal whose new steps match no library step passes on the first reply; a proposal reusing the library step as {phrase,args} plus some other new step passes on the first reply.
   Follow the existing http tests for how a job is started and which state follows an accepted proposal.

Relevant Files:
- server/src/jobs/scenarios.ts (checkProposal l.244-283; renderPlainText l.345; LibraryEntry l.23)
- server/src/jobs/stepDefinitions.ts (patternRegex l.334, stepIsDefined l.357, stepIsDefinedAs l.362, patternUnmodelled l.395)
- server/src/jobs/jobs.ts (l.1994-2036: library, keyedLibrary, checkProposal call, rejectedAttempt)
- server/src/jobs/scenarios.test.ts (describe "checkProposal (M51f)" l.426)
- server/src/http/jobsProposalRules.test.ts, server/src/http/jobsProposals.test.ts (patterns for API tests)

Files Allowed To Change:
- server/src/jobs/scenarios.ts
- server/src/jobs/stepDefinitions.ts (only to import the moved matcher; behaviour unchanged)
- server/src/jobs/stepPattern.ts (optional new module, only if you choose that for the shared matcher)
- server/src/jobs/jobs.ts (only if genuinely needed for the retry to carry the reason; say why)
- server/src/jobs/scenarios.test.ts (add tests only)
- server/src/http/jobsProposalLibraryMatch.test.ts (new)

Constraints:
- Follow existing repository patterns.
- Do not change unrelated behaviour. Every existing reason text stays as it is.
- Do not introduce dependencies.
- Do not weaken, remove or edit existing tests. If an existing test now fails because its new_step happens to match a library pattern, STOP and report it rather than changing the test.
- Never background a test run; run test files in the foreground, a few at a time. Never run the full `bun test` suite.
- Do not git commit, stash, or reset; the orchestrator commits.

Tests:
cd server && bun test src/jobs/scenarios.test.ts src/jobs/stepDefinitions.test.ts src/http/jobsProposalLibraryMatch.test.ts src/http/jobsProposalRules.test.ts src/http/jobsProposals.test.ts src/http/jobsScenarioLabels.test.ts && bun run typecheck

Return:
- Summary
- Files changed
- Tests run
- Test result
- Unresolved issues
