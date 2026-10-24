TASK M51zzt-T3 — known-trap check, trap (3): a new step stores its result under an attribute a later library step does not read; replay of try 8 job 05

Routing: tier Mid, model sonnet, reason_code ORDINARY_IMPLEMENTATION, detail: extends T1's pure module with attribute reading across new and library step files of two languages, plus a recorded-reply replay through the API; conservatism is the risk.

Goal:
Add FR88 trap (3) to server/src/jobs/stepTraps.ts (from M51zzt-T1/T2; extend, do not restructure): a new step that stores its result under an attribute (behave `context.<name> =`, cucumber-js `this.<name> =`) while a library step used later in the same approved scenario reads a different attribute that no step of that scenario sets. Prove it through the server API, including a replay of M51zzi try 8 job 05's first step-definition reply, which must be caught as trap (3); show that an unreadable (dynamic) step file is left alone and reaches the red gate.

Relevant Requirements:
- .harness/requirements.md FR88 (lines 886-901), FR76 (769-772), FR67 (606-674), AC79 (1524-1528).

Acceptance Criteria:
- M51zzt-AC3 (this task's part, trap (3)): in both behave and cucumber-js, trap (3) goes back to the model with a plain-words reason naming the file, step and trap and uses one FR67 attempt; a correct step file of the same shape (attributes agree) passes untouched.
- M51zzt-AC4: A replay of M51zzi try 8 job 05's first step-definition reply (`.harness/evidence/M51zzi/try8/records/05-py-greet-shout.json`) through the server API is caught as trap (3); each trap found is kept in the job record (FR76: the `step_trap_check` event naming the trap); a step file the check cannot read for certain (for example, a pattern or attribute built dynamically, `setattr(context, name, ...)`, `this[key] =`) is left alone and goes on to the red gate (no false refusal).

Design:
- findStepTraps gains an optional input `libraryFiles?: { path: string; text: string }[]` — the project's step-definition files that existed before the job (the library). In jobs.ts pass them from the existing snapshot `libraryAtStart` (jobs.ts ~1385, a Map of path -> content, built by snapshotStepFiles) — only the arguments to findStepTraps may change in jobs.ts.
- For each approved scenario in the job's feature text: resolve each step sentence to the definition that matches it (new files first, then library; same matching rules as scenarios.ts patternRegex and the Python keyword rule used by unmatchedNewSteps; And/But take the previous keyword). If any step cannot be resolved for certain to exactly one definition, skip that scenario.
- For each resolved definition, collect attributes it sets (`context.X =`, `this.X =`, also augmented `+=`) and reads (`context.X`, `this.X` not on the left of `=`) in its function body. If any body uses dynamic access (`setattr`, `getattr(context`, `context.__dict__`, `this[`, `Object.assign(this`, spread of this), skip that scenario.
- Trap (3) when: a NEW step sets attribute A, a LIBRARY step later in the same scenario reads attribute B, B != A, and no step of that scenario (earlier, including Givens from the library, or the same step) sets B. Report the new step, with the attribute it sets and the one the library step reads, e.g. "trap (3): this step stores its result in context.result, but the later library step `Then the greeting is "{expected}"` (features/steps/greet_steps.py) reads context.<B>, which no step of scenario "<name>" sets; store the result where that library step reads it".
- Replay test (new file server/src/http/jobsStepTrapReplay05.test.ts): model it on server/src/http/jobsLibraryStepPatternReplay05.test.ts (same fake Ollama, createProject python, record path, answers/approve flow); serve recorded replies calls 0..3 (questions, proposal, scenario_review, step_definitions), then a corrected step-definition reply (store where the library Then reads) or stop the job; assert a `step_trap_check` event for attempt 1 naming features/steps/greet_loud_steps.py, trap (3) and the attribute; that the next step_definitions request to the fake carries the reason; and that no step_definition_review model call happened for attempt 1.

Existing-test conflict you will hit, and the owner's standing OK that covers it:
- server/src/http/jobsLibraryStepPatternReplay05.test.ts (M51zzs-AC1) replays the same recorded replies in order and expects the recorded attempt-1 step-definition review and then the library-step request. With trap (3), attempt 1 is now caught before the review, so that recorded order no longer fits. Requirements Decisions "Owner-approved edits to existing tests" (requirements.md 2472-2483) gives a standing OK (2026-10-24) to edit an existing test only where it asserts behaviour that FR88 replaces. You may edit ONLY that test, minimally, so it still proves M51zzs-AC1 (the pattern-form replacement request is accepted and the job waits for the library step) under FR88 — e.g. serve the trap reason's follow-up so the job still reaches the recorded replacement request (call 5), keeping every existing assertion about the accepted request, its pattern, old_code, where and null decision. Do not delete assertions. Describe the edit precisely in your return (the orchestrator lists it by commit in the Decisions entry).
- Any OTHER existing test that fails: stop and return FAIL naming it and why.

Relevant Files:
- server/src/jobs/stepTraps.ts, server/src/jobs/stepTraps.test.ts, server/src/http/jobsStepTraps.test.ts (T1), server/src/http/jobsStepTrapsState.test.ts (T2)
- server/src/jobs/jobs.ts (~1380-1680; libraryAtStart ~1385; the step_trap_check branch)
- server/src/jobs/scenarios.ts (patternRegex, patternUnmodelled, unmatchedNewSteps matching rules)
- server/src/http/jobsLibraryStepPatternReplay05.test.ts (replay pattern; the one existing test you may edit)
- .harness/evidence/M51zzi/try8/records/05-py-greet-shout.json (read only): model_calls[3] is the first step_definitions reply (features/steps/greet_loud_steps.py stores context.result); events show the attempt-1 review said the library Then in features/steps/greet_steps.py reads a different attribute.
- The Python project template created by server/src/jobs/createProject.ts (its features/steps/greet_steps.py is the library)

Files Allowed To Change:
- server/src/jobs/stepTraps.ts
- server/src/jobs/stepTraps.test.ts (append)
- server/src/http/jobsStepTrapsAttribute.test.ts (new, API tests for trap (3) in both languages and the dynamic leave-alone case)
- server/src/http/jobsStepTrapReplay05.test.ts (new, AC4 replay)
- server/src/jobs/jobs.ts (only the arguments to findStepTraps)
- server/src/http/jobsLibraryStepPatternReplay05.test.ts (only as described above)

Constraints:
- Red -> Green -> Refactor; write the tests first and see them fail.
- Never run the full server suite. Never run anything in the background. No live Mac job, no server restart. Do not modify anything under .harness/evidence/.
- Commit nothing; do not stash/reset/checkout.

Tests:
cd /Users/ryankenny/Projects/CodingHarnessv2/server && bun test src/jobs/stepTraps.test.ts src/http/jobsStepTrapsAttribute.test.ts src/http/jobsStepTrapReplay05.test.ts src/http/jobsLibraryStepPatternReplay05.test.ts && bun run typecheck
No-false-refusal check (separately, foreground, each under 10 minutes): bun test src/http/jobsStepTraps.test.ts src/http/jobsStepTrapsState.test.ts src/http/jobsRedGate.test.ts src/http/jobsRedGateLabels.test.ts ; then bun test src/http/jobsRedGatePython.test.ts src/http/jobsStepDefinitionReviewPython.test.ts src/http/jobsLibraryStepPattern.test.ts src/http/jobsLibraryStepRequest.test.ts

Return:
- Summary
- Files changed
- Tests run
- Test result
- Unresolved issues
