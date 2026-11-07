TASK

Tier: Cheap (haiku). Routing: reason_code BOUNDED_LOW_RISK - prompt-text additions with tests whose assertions this packet states.

Goal:
Two prompt-text changes in the server jobs module, plus new tests.
Part 1 - writer prompt. In server/src/jobs/stepDefinitions.ts, the step_definitions system prompt (the string starting "You write step definitions for a behaviour-driven coding job", ~line 684), after the sentence "Every Then step must assert something about the result." add this sentence (exact text):
  `A Then step that checks file text or markup must accept every ordinary way of writing what the step's words say: any attribute order, and for a label associated with an input both a label wrapping the input and a label whose for matches the input's id; never demand a layout the step's words do not name. For markup prefer tag and attribute lookups over one long regex. `
  (keep string concatenation style; keep spaces between sentences correct.)
Part 2 - review prompt. In server/src/jobs/jobs.ts, the step-definition review system prompt (~lines 3943-3955, "You review the step definitions written ..."): after reason "(4) a new step definition defines again a step that the existing step-definition files already define" change the closing "." of (4) to "; " and add reason (5), exact text:
  `(5) a Then step rejects a correct result its words allow (for example it depends on attribute order or accepts only one of several ordinary forms).`
  Reasons (1)-(4) wording otherwise unchanged; reply format, schema, sampling unchanged.
Part 3 - example. In server/src/jobs/reviewExamples.ts, STEP_DEFINITION_REVIEW_EXAMPLES: add an Example 3 marked exactly "(expected verdict: fail)", short, from this case: Step: Then the text contains a <label> element associated with a <input> of type text. Code: assert.match(html, /<label[^>]*for="([^"]+)"[^>]*>[\s\S]*<input[^>]*id="\1"[^>]*type="text"/). Why it fails: it accepts only id before type and only a label linked by for/id; <input type="text" id="name"> and a label wrapping the input are both correct and both rejected (reason 5). Write the regex so it is valid inside the TS string (escape backslashes). Also reword the intro line "Worked examples. Each is a good step definition; the expected verdict is pass." so it is true with the new example, e.g. "Worked examples. Examples 1 and 2 are good step definitions and pass; example 3 is a bad one and fails." The phrase "expected verdict: pass" must still appear EXACTLY 2 times in the whole system prompt (an existing test counts it) - do not add it anywhere, including in the intro. Keep "mod.greet(guest, title)" and "assert.equal(result, expected)" present. Update the file's header doc comment minimally if it now says every example is a pass.
Add short comments naming M63zzb / FR148.

Relevant Requirements:
FR148 in /Users/ryankenny/Projects/CodingHarnessv2/.harness/requirements.md (~line 1869); AC146 (~line 3038). Diagnosis: .harness/evidence/e2e/2026-11-07T21-17-04-272Z-vjzpxi/diagnosis.md lines 20-62.

Acceptance Criteria:
- M63zzb-AC1: a new it-block in server/src/http/jobsStepDefinitionReview.test.ts named starting "M63zzb-AC1", using the existing harness (approved([...]), requests capture, isWriter, WRITER_PROMPT): the first writer request's system message (messages[0].content of the first request where isWriter(r)) contains "any attribute order", "a label wrapping the input", "a label whose for matches the input's id", and "never demand a layout the step's words do not name".
- M63zzb-AC2: a new it-block named starting "M63zzb-AC2" (pattern: the existing "M51x-AC2" test ~line 357): the review system prompt contains "(5) a Then step rejects a correct result its words allow", "depends on attribute order", "(expected verdict: fail)" exactly once (match count 1), still contains "(1) a step definition does not do what", "(2) a Then step does not assert", "(3) the code depends on something", "(4) a new step definition defines again", and system.match(/expected verdict: pass/g)?.length is 2.
- M63zzb-AC3 (part): no existing expect line in any existing test file is changed or removed; additions only to the test file. Server typecheck passes.

Relevant Files:
- server/src/jobs/stepDefinitions.ts (~670-700)
- server/src/jobs/jobs.ts (~3930-3960)
- server/src/jobs/reviewExamples.ts (whole, ~30 lines)
- server/src/http/jobsStepDefinitionReview.test.ts (410 lines; harness at ~95-140, tests 148-410)

Files Allowed To Change:
- server/src/jobs/stepDefinitions.ts
- server/src/jobs/jobs.ts
- server/src/jobs/reviewExamples.ts
- server/src/http/jobsStepDefinitionReview.test.ts (additions only)

Tests:
cd /Users/ryankenny/Projects/CodingHarnessv2/server && bun test src/http/jobsStepDefinitionReview.test.ts && bun run typecheck

Constraints:
- Follow existing repository patterns; Red -> Green -> Refactor (write the new tests first, see them fail, then implement).
- Do not change unrelated behaviour. Do not introduce dependencies. Do not weaken tests. No existing expect line may change; if one would need to, STOP and return BLOCKED naming it.
- Another worker is concurrently editing .harness/milestones.md; do not touch .harness/.
- Do not commit; never git stash/reset/restore/checkout/clean. Do not start or restart any server; never touch 127.0.0.1:7789; no launchctl.
- Do not run the full test suite. Run tests in the foreground only, once each, with a timeout; no polling loops.

Return:
- Summary
- Files changed
- Tests run
- Test result
- Unresolved issues
