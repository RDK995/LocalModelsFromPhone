TASK M51zzd-T1

Routing: tier Mid, model sonnet, reason_code ORDINARY_IMPLEMENTATION, detail: new check in the existing step-definition chain plus API replay tests; parsing TypeScript step-definition parameters has edge cases (data tables, doc strings, `this` parameter) so not Cheap.

Goal:
Before the red gate, the server's step-definition chain (FR67) refuses a TypeScript step definition whose function declares more parameters than its Cucumber expression supplies. The refusal names the step and why, goes back to the model as the next attempt's reason, records a job event, and uses one of the 4 step-definition attempts like every other failure in that chain (so 4 such refusals leave the job stuck, FR71).

Relevant Requirements:
- .harness/requirements.md FR67, final paragraph "Checks that cannot pass go back" (amended 2026-10-21), and AC67 (requirements.md around lines 1276-1284). Read them.

Acceptance Criteria (milestone M51zzd, verbatim):
- M51zzd-AC1: A replay of M51zzc job 01's recorded model exchange (`.harness/evidence/M51zzc/records/01-ts-farewell.json`; `Then` step definitions taking an `expected` parameter for step text with no placeholder) through the server API with a scripted fake Ollama shows those step definitions refused before the red gate, with a job event and a reason that names the step and says its function declares more parameters than its Cucumber expression supplies; the reason goes back to the model and the refusal uses one of FR67's 4 step-definition attempts. This test fails on the code at dfc9e84.
- M51zzd-AC2: Tests of the new check show TypeScript step definitions whose parameters match their expressions (none for step text with no placeholder; one per `{string}`, `{int}` or other placeholder, including M51zzc job 01's steps rewritten that way) are not refused by it, and that Python (behave) step files are not checked by it.
- M51zzd-AC3: Through the server API with a scripted fake Ollama, step definitions refused by this check on all 4 attempts leave the job *stuck* (FR71) with a reason naming the failed check, as FR67's other failures in this chain do.

Background (not obvious from the code):
- In M51zzc job 01 the model wrote, in features/steps/farewell.steps.ts, e.g. `Then("farewell returns Goodbye, Ken!", (expected: string) => { assert.equal(result, expected); });`. The step text has no placeholder, so cucumber-js treats the extra parameter as a callback and passes a function; the assertion can never pass. The red gate accepted it because the scenario failed on a Then assertion. The recorded reply with this file is at JSON path `model_calls[8].reply` of the record (calls [6] and [7] are earlier step_definitions replies); the approved feature text is at `approved_scenarios.feature`.
- MATERIAL RISK, must handle: Cucumber also passes a data table or a doc string as one extra parameter. A step whose feature line is followed by a data table (lines starting with `|`) or a doc string (`"""` or ```` ``` ````) legitimately declares one more parameter than its placeholders. Do NOT refuse that case: count the table/doc string from the job's feature file(s) (the step lines it matches), or otherwise leave that definition alone. Add a unit test for it.
- Be conservative, like `unmatchedNewSteps` in server/src/jobs/stepDefinitions.ts (:406-460): anything the check cannot model is NOT refused — a regex-literal or computed first argument, an expression `patternUnmodelled` reports, a function passed by reference instead of written inline, a rest parameter (`...args`). A TypeScript `this: World` first parameter is not a Cucumber parameter and must not be counted. Placeholders are Cucumber expression parameter types `{string}`, `{int}`, `{float}`, `{word}`, `{}` and custom `{name}`; an escaped `\{` is not one. Cucumber options objects (`Then("x", { timeout: 1 }, fn)`) — count the function's parameters, not the options.
- Python (behave) step files are not checked at all (requirements Decisions: behave reports an extra parameter as a step error itself).
- Where in the chain: server/src/jobs/jobs.ts step-definition loop (`for (let attempt = 1; attempt <= MAX_STEP_DEFINITION_ATTEMPTS ...` at :1192). Follow the pattern of the M51za "step matching check" block (:1349-1360): set `previous` (the reason sent back to the model on the next attempt), set `lastFailure` (name it `"step parameter check"`; pick `failing_check` consistently with the neighbouring checks and its type), push to `stepsTried`, push a job event with its own kind (e.g. `step_parameter_check`, detail starting `attempt ${attempt}: failed`). It must run before `runRedGate` (placing it next to the step matching check, before the step-definition review, is fine). The reason text names each refused step (keyword and expression), says its function declares N parameters but its Cucumber expression supplies M, and tells the model how to fix it (one parameter per placeholder; none when there is no placeholder; the feature cannot change).
- Put the pure check in server/src/jobs/stepDefinitions.ts (or a new small module server/src/jobs/stepParameters.ts), reusing the existing TS step extraction helpers in server/src/jobs/scenarios.ts where possible. No model call, no file writes.

Relevant Files:
- server/src/jobs/jobs.ts (:81, :1149-1160, :1192-1458)
- server/src/jobs/stepDefinitions.ts (:61 validateStepFiles, :406-460 unmatchedNewSteps, markedSteps)
- server/src/jobs/scenarios.ts (extractStepDefinitions :51, TS_STEP, patternRegex, patternUnmodelled)
- server/src/jobs/stepDefinitions.test.ts (unit test style)
- Replay test style to copy: server/src/http/jobsProposalPlainWords.test.ts (M51zw-AC4, replays .harness/evidence/M51zs/records/01-ts-farewell.json) and server/src/http/jobsMislabelReplay02.test.ts (M51zza-AC1). Stuck-after-4 style: server/src/http/jobsRedGate.test.ts / jobsMislabelSendBack.test.ts.
- .harness/evidence/M51zzc/records/01-ts-farewell.json (711 KB: read only the needed JSON paths with a small script, do not cat it)

Files Allowed To Change:
- server/src/jobs/jobs.ts
- server/src/jobs/stepDefinitions.ts
- server/src/jobs/stepParameters.ts (new, optional)
- server/src/jobs/stepParameters.test.ts (new) or additions to server/src/jobs/stepDefinitions.test.ts
- server/src/http/jobsStepParameterReplay01.test.ts (new: AC1 replay and AC3 stuck-after-4)
- .harness/evidence/M51zzd/T1-red.log (new)

Constraints:
- Follow existing repository patterns. Do not change unrelated behaviour. No new dependencies. Do not weaken or edit existing tests.
- Red first: write the AC1 replay test and run it against the unchanged production code; save the command and its failing output to .harness/evidence/M51zzd/T1-red.log. Then implement until green.
- Use a scripted fake Ollama only; no live model, no server restart, no network.
- Run tests from server/ in the foreground only (never backgrounded); each bun test invocation must finish under 10 minutes — keep to the files named below.
- Do not use git stash, do not commit (the orchestrator commits).

Tests:
cd /Users/ryankenny/Projects/CodingHarnessv2/server && bun test src/http/jobsStepParameterReplay01.test.ts src/jobs/stepParameters.test.ts src/jobs/stepDefinitions.test.ts src/http/jobsRedGate.test.ts src/http/jobsStepDefinitionReview.test.ts && bun run typecheck
(adjust the unit test file name if you put the unit tests in stepDefinitions.test.ts)

Return:
- Summary (where the check sits in the chain, the event kind, the lastFailure values, how tables/doc strings are counted)
- Files changed
- Tests run (exact commands, counts)
- Test result
- Red evidence path
- Unresolved issues
