TASK M51zzt-T1 — known-trap check module and its call site; traps (1) Python, (2) and (5); TypeScript trap (1) keeps M51zzd

Routing: tier Mid, model sonnet, reason_code ORDINARY_IMPLEMENTATION, detail: new pure module plus one new branch in the step-definition attempt loop, proved through the server API on the existing fake-Ollama pattern; conservatism (no false refusal of existing fixtures) is the risk.

Goal:
Add a server-side, model-free "known-trap check" (FR88) for the new step-definition files, run after FR79's lint/typecheck pass and before the step-definition review and FR67's red gate, and implement traps (1) for Python behave, (2) and (5). A trap found goes back to the model with a plain-words reason naming file, step and trap, and uses one FR67 attempt (same mechanics as the M51zzd step-parameter branch). Later tasks (T2, T3) add traps (4) and (3) to the same module, so build it to take more traps.

Relevant Requirements:
- .harness/requirements.md FR88 (lines 886-901), FR79 (816-821), FR76 (769-772), FR67 (606-674), AC79 (1524-1528).

Acceptance Criteria:
- M51zzt-AC1: Through the server API with a scripted fake Ollama, run without the live Mac: a step-definition reply with FR88 trap (1), a step function declaring more parameters than its pattern supplies, goes back to the model with a plain-words reason naming the file, step and trap and uses one FR67 attempt, in Python (behave: `{name}` placeholders counted against the parameters after `context`) and still in TypeScript (M51zzd); a correct step file of the same shape passes the check untouched.
- M51zzt-AC2: The same holds, in each language where the trap applies, for FR88 trap (2), a cucumber-js `{string}` parameter where every approved scenario sentence the step matches by its fixed words has no quoted text in that place, and trap (5), a step pattern that matches every sentence of its keyword (such as a pattern that is only a placeholder or `.*`); a correct step file of the same shape passes untouched.

Design (decided; keep these names so T2/T3 can extend them):
- New module server/src/jobs/stepTraps.ts, pure, no I/O beyond what callers pass. Export `type StepTrap = { trap: 1 | 2 | 3 | 4 | 5; file: string; step: string; detail: string }`, `findStepTraps(input: { language: "typescript" | "python"; files: { path: string; text: string }[]; featureTexts: readonly string[] /* the approved feature text(s) */ }): StepTrap[]` (T3 will add an optional library-steps input), and `stepTrapReason(traps: readonly StepTrap[]): string` — plain words, one line per trap naming the file, the step (keyword + pattern) and the trap in words (e.g. "trap (1): its function takes 2 parameters after context but the pattern supplies 1"), then how to fix it, ending "The feature cannot change."
- Trap (1) Python: behave decorators `@given/@when/@then/@step("...")` (also `u"..."`, single quotes) with a `def name(context, ...)` on the next def line; count `{name}` / `{name:d}` style placeholders (parse format, not `{{`) against parameters after the first (`context`). Skip: `*args`/`**kwargs`, defaults on parameters, `use_step_matcher` other than "parse" anywhere in the file, `re`/regex-looking patterns, non-literal patterns (f-strings, concatenation, variables), decorators not followed directly by a def, and any step followed in the feature by a data table / doc string (behave passes those on `context`, so no extra parameter is allowed — but still be conservative: only flag declared > supplied).
- Trap (1) TypeScript: keep the existing M51zzd check (server/src/jobs/stepParameters.ts, `stepParameterProblems`) and its existing `step_parameter_check` branch in jobs.ts as they are. Only make its reason also name the file: you may add an optional `file` to StepParameterProblem and add "in <file>" to each problem line, provided every existing assertion in server/src/jobs/stepParameters.test.ts and server/src/http/jobsStepParameterReplay01.test.ts still passes unedited. Do not route TypeScript trap (1) through the new module twice.
- Trap (2) TypeScript only: a cucumber-js expression with `{string}` in a position where every approved-feature step sentence the definition matches by its fixed words (the expression's literal text with each placeholder treated as a wildcard) has no quoted text ("..." or '...') at that place. Only flag when at least one approved sentence matches by fixed words and none of them has a quote there. Python: not applicable (no `{string}` type in parse).
- Trap (5) both: a pattern that would match every sentence of its keyword — the pattern, after trimming, is only one placeholder (`{}`, `{name}`, `{string}`, `{word}`...), or only `.*`/`(.*)`/`^.*$` style regex. Anything else is not trap (5).
- Conservative by default: a file or step the check cannot read for certain (dynamic or computed patterns, unusual syntax, unbalanced text) is left alone. No false refusal.
- Call site: server/src/jobs/jobs.ts step-definition attempt loop (~lines 1599-1625): after the `match.unmatched` branch and the `paramProblems` branch, add `else if (traps.length > 0)` branch: `previous = stepTrapReason(traps)`; `lastFailure = { failing_check: "red_gate", name: "known-trap check" }`; `stepsTried.push(\`attempt ${attempt}: known-trap check failed - trap (${t.trap}) in ${t.file}: ${t.step}\`)`; `job.events.push({ at, kind: "step_trap_check", detail: \`attempt ${attempt}: failed\n${previous}\` })` (this event is how each trap found is kept in the job record, FR76). Compute traps only when there are no unmatched steps and no param problems. Pass the approved feature text — use the job's own feature file (`featurePath`, features/job-<id>.feature in the worktree) as featureTexts, not every feature in the project, so trap (2) judges only the approved scenarios. A passing check adds no event (or, if you prefer, keep quiet — do not add noise to existing event-kind assertions; check existing tests that assert exact event-kind lists).
- Reason text must not contain the words of other check reasons that existing tests look for.

Relevant Files:
- server/src/jobs/jobs.ts lines ~1380-1680 (attempt loop; M51zzd branch at ~1606-1625; review at ~1626; red gate at ~1647)
- server/src/jobs/stepParameters.ts (whole; model for TS parsing helpers, patternRegex/patternUnmodelled use)
- server/src/jobs/scenarios.ts (patternRegex, patternUnmodelled, step parsing used by unmatchedNewSteps)
- server/src/jobs/stepParameters.test.ts, server/src/http/jobsStepParameterReplay01.test.ts (existing M51zzd tests; patterns for unit and API tests; fake Ollama helper at replay01 lines 18-26)
- server/src/http/jobsRedGatePython.test.ts and server/src/http/jobsRedGate.test.ts (examples of driving a Python / TypeScript job through the API to the red gate with scripted replies)

Files Allowed To Change:
- server/src/jobs/stepTraps.ts (new)
- server/src/jobs/stepTraps.test.ts (new, unit tests)
- server/src/http/jobsStepTraps.test.ts (new, API tests for AC1 and AC2)
- server/src/jobs/jobs.ts (the new branch and its import only)
- server/src/jobs/stepParameters.ts (only the optional file name in the TS reason, as above)

Constraints:
- Follow existing repository patterns. Do not change unrelated behaviour. No new dependencies. Do not weaken tests.
- Red -> Green -> Refactor (/Users/ryankenny/Tools/AgenticCodingHarness/skills/implement/references/engineering-practices.md): write the new tests first and see them fail.
- API tests: through createServer + POST /v1/jobs with a scripted fake Ollama; each trap case shows (a) a `step_trap_check` event whose detail names the file, step and trap, (b) the next step-definition request to the fake carries that reason (the "previous" note), (c) the attempt was used (e.g. stepsTried / a second step_definitions model call / red gate later "attempt 2: passed"); and a correct file of the same shape reaches the red gate with no `step_trap_check` event. Cover Python trap (1) and TypeScript trap (1) (TS through the existing M51zzd branch, asserting the file is now named), TypeScript trap (2), and trap (5) in both languages. Python project setup via createProject can take minutes: share one project per language per file.
- No existing test may be edited. If an existing test fails because of this change, stop and return FAIL naming it and why (an edit needs the orchestrator to check the owner's standing OK first).
- Never run the full server suite (~16 min, over the shell cap). Never run anything in the background. No live Mac job, no server restart. Do not touch .harness/evidence/.
- Commit nothing; do not stash/reset/checkout. The orchestrator commits.

Tests:
cd /Users/ryankenny/Projects/CodingHarnessv2/server && bun test src/jobs/stepTraps.test.ts src/http/jobsStepTraps.test.ts src/jobs/stepParameters.test.ts src/http/jobsStepParameterReplay01.test.ts && bun run typecheck
No-false-refusal check (run separately, foreground, each group under 10 minutes): bun test src/http/jobsRedGate.test.ts src/http/jobsRedGateLabels.test.ts src/http/jobsStepGuidance.test.ts src/http/jobsStepFileChecks.test.ts ; then bun test src/http/jobsRedGatePython.test.ts src/http/jobsStepDefinitionReview.test.ts src/http/jobsStepDefinitionReviewPython.test.ts

Return:
- Summary
- Files changed
- Tests run
- Test result
- Unresolved issues
