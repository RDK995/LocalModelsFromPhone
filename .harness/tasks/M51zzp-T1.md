TASK M51zzp-T1

Routing: tier Mid, model sonnet, reason_code ORDINARY_IMPLEMENTATION, detail: change to the proposal check's rejection logic (collect all library matches, choose reword-only when using the library step would leave no new step); ordinary implementation in one function with unit tests.

Goal:
In checkProposal (server/src/jobs/scenarios.ts, the library-match loop at about lines 355-370), make the library-match rejection (a) name EVERY new step in the proposal (any scenario, any of given/when/then) whose text matches a library step, in one single rejection, instead of returning at the first match; and (b) offer ONLY rewording, with the worked example NEW_STEP_REWORD_EXAMPLE (`greet returns "Hello, friend!"`), and never "use the library step", when using the library step(s) would leave the proposal with no new step - regardless of whether the scenario's When is new or a library step.

Background (from .harness/evidence/M51zzi/try6/diagnosis.md):
- Today: the loop returns on the first matched new step. If that scenario has a new When, the reason is reword-only with the example (M51zq). Otherwise it says "either use the library step as {"phrase": ..., "args": [...]}, or word your new step differently ..." with no example.
- In live job 06 (try 6) the matched Then was the proposal's ONLY real new step (the rest were library phrases). Following "use the library step" makes a proposal with no new step, which the no-new-step rule (NO_NEW_STEP_REASON, enforced later in checkProposal when requireNewStep) refuses. So the EITHER text was a dead end. The live proposal (scenario "new": Given library `the name "{name}"` [""], When library `I greet them`, Then new_step `the greeting is "Hello, friend!"`; scenario "keeps_working": Given library ["Ken"], When library `I greet them`, Then new_step `the greeting is "Hello, Ken!"`) also had TWO matched steps but only the first was named; in try 3 the model needed 5 rejections because one step was named each time.

Required behaviour:
1. Collect every (scenario, kind, new_step, pattern) whose new_step text matches a library step (libraryPatternMatching, unchanged).
2. "Using the library step would leave no new step" means: after treating every matched new step as a library step, no step in the proposal still counts as new. A step still counts as new if it is a new_step that matched no library pattern, or (Python keyed library) a library phrase used under a keyword it is not defined for (the notion renderPlainText(...).steps[].new already uses for the requireNewStep rule). Apply this whether or not requireNewStep is set (the rejection must not offer a dead end).
3. Reason wording: one rejection naming every matched step, each as `Scenario "<name>": the new step "<step>" matches the library step "<pattern>".`, then NEW_STEP_MATCHES_LIBRARY, then the remedy:
   - reword-only (when rule 2 holds, OR - unchanged M51zq behaviour - when a matched step sits in a scenario with a new When): tell the model to word each named new step differently so no library step matches it, for example NEW_STEP_REWORD_EXAMPLE; must contain the exact substring `word your new step differently so no library step matches it, for example greet returns "Hello, friend!"` and must NOT contain "use the library step".
   - otherwise (some other step would remain new and no matched step's scenario has a new When): keep the existing EITHER wording, which must still contain `either use the library step as` and `or word your new step differently so no library step matches it.` (existing test at scenarios.test.ts ~line 709 must pass unchanged). For several matched steps you may give the EITHER remedy once, naming the pattern per step; keep it readable.
   With exactly one matched step, the existing single-step strings asserted by existing tests must still appear (e.g. `the new step "the greeting is "Hello, Ann!""`).
4. The returned failure keeps `libraryMatch: { step, pattern }` set to the FIRST matched step (jobs.ts uses it), and adds a new optional field `libraryMatches: { scenario: string; step: string; pattern: string }[]` listing all of them (update the Checked<T> type near scenarios.ts:195).
5. Everything else in checkProposal (order of other checks, NO_NEW_SCENARIO_REASON, NO_NEW_STEP_REASON) unchanged.

Relevant Requirements:
- .harness/requirements.md FR66, AC57 (b)/(c); M51zzp-AC1 and M51zzp-AC2 in .harness/milestones.md (section "## M51zzp").

Acceptance Criteria (this task's share of M51zzp-AC1/AC2, unit level):
- New unit tests (new describe block, e.g. "checkProposal library-match way through (M51zzp)") in server/src/jobs/scenarios.test.ts:
  a) library When + matched new Then that is the proposal's only new step -> reason has the reword-only example substring and no "use the library step" (mirror try 6 job 06 shape with tsLib or a python keyed library as the file already does).
  b) new When case still reword-only (existing test covers; may add nothing).
  c) two matched new steps in two different scenarios -> ONE rejection naming both steps (both `the new step "..."` substrings) and libraryMatches has length 2; libraryMatch is the first.
  d) library When + matched new Then + another genuinely new unmatched step -> EITHER wording kept.
- Every existing test in scenarios.test.ts passes UNCHANGED. If an existing test cannot pass with the required behaviour, STOP and report it (do not edit it).

Relevant Files:
- server/src/jobs/scenarios.ts
- server/src/jobs/scenarios.test.ts

Files Allowed To Change:
- server/src/jobs/scenarios.ts
- server/src/jobs/scenarios.test.ts (additions only)

Constraints:
- Another worker is concurrently editing server/src/jobs/jobs.ts and adding a new test file under server/src/http/. Do not touch those files. Keep the libraryMatch field's meaning so jobs.ts keeps compiling.
- Follow existing patterns (M-tagged comments, e.g. `// M51zzp: ...`). No new dependencies.
- Red first: add new tests, see them fail, then change code.
- Do not commit. Never git stash. Foreground only; do NOT run the full server suite.

Tests:
cd /Users/ryankenny/Projects/CodingHarnessv2/server && bun test src/jobs/scenarios.test.ts src/http/jobsProposalRetryFixes.test.ts && bun run typecheck

Return:
- Summary (including the Red you observed)
- Files changed
- Tests run
- Test result (pass/fail counts, exit status)
- Unresolved issues
