TASK

Tier: Mid (sonnet). Routing: reason_code ORDINARY_IMPLEMENTATION — extends both red-gate adapters (TypeScript cucumber-js, Python behave) with one more judged scenario class, mirroring the existing M51n keeps_working rule; settled by unit and API tests.

Goal:
When a job has an allowed library-step replacement (FR84; applied to the library file by task M51zl-T1, already committed on this branch), the red gate also runs every EXISTING scenario in the project that uses the replaced step, and each of those must pass; if one does not, the red gate fails with that scenario named. When they pass and FR67's own rules hold, the stage freezes as today, and the frozen checks (FR69) include the library file holding the replacement with its sha256.

Relevant Requirements:
- .harness/requirements.md FR84 (lines 759-774), AC54 (1071-1078), FR67 (606-620), FR69 (638-645).

Acceptance Criteria:
- M51zl-AC2: At the red gate every existing scenario in the project that uses the replaced step is also run: if one fails, the red gate fails with that scenario named; when they pass and FR67's own rules hold, the replacement is hashed and frozen with the other step files (FR69).
- M51zl-AC5: Focused server tests and `cd server && bun run typecheck` pass, with no test removed or weakened. NEVER run the full `bun test` suite (owner instruction; ~16 min, over the shell cap); never run tests in the background.

Design (decided; follow it):
1. GateInput (server/src/jobs/redGate.ts) gains an optional field
   `existing?: { featureFiles: string[]; patterns: Array<{ pattern: string; keyword?: string }> }`
   — `featureFiles`: paths (relative to folder) of the project's pre-existing feature files to run as well; `patterns`: the replaced library steps (cucumber-expression pattern text; `keyword` given for Python only, lower-case given/when/then/step).
   When `existing` is absent or has no files, each adapter behaves exactly as today (no change to argv, outputs or judgement).
2. New failure kind `existing_scenario_failed` in GateFailureKind, with a shared detail helper in redGate.ts next to keepsWorkingDetail, e.g.
   `existingScenarioDetail(scenario, file, step, how)` -> `Existing scenario "<scenario>" (<file>) uses the replaced library step and must still pass, but step "<step>" <how>. Fix the replacement so the project's existing behaviour still passes.`
3. Each adapter (redGateTypescript.ts runRedGateTypescript; redGatePython.ts runRedGatePython): when `existing` has files, the dry run and the real run include those feature files as well as `featureFiles`. Each scenario outcome must know which feature file it came from (cucumber messages: pickle `uri`; behave: the scenario's feature filename in its JSON/format output — read how the adapter parses its output now). Judgement:
   - Scenarios from `featureFiles` (the job's new scenarios): judged exactly as today.
   - Scenarios from `existing.featureFiles` that USE a replaced step (some step's text, keyword stripped, matches one of `patterns` — reuse `patternRegex` from server/src/jobs/scenarios.ts; under Python also require the step's keyword (Given/When/Then, with And/But taking the previous keyword) to equal `keyword` unless `keyword` is "step"): must have every step PASSED; otherwise one `existing_scenario_failed` failure naming the scenario and its file. In the dry run, an undefined/pending/ambiguous step in such a scenario is also that failure.
   - Other scenarios from existing files: not judged at all (neither dry-run nor real-run failures from them count).
   - If an existing scenario that uses a replaced step does not appear in the run output at all, that is not checked (the job only passes files that contain one).
4. jobs.ts (step-definition loop, the `runRedGate({...})` call ~1264): when the job has applied replacements (T1 added an in-loop list of applied replacements with `where`, `pattern`, `step`; read the code on this branch to find it), compute the existing feature files: every `.feature` file under the worktree's `features/` (use the existing walk helpers in stepDefinitions.ts, e.g. checkFiles filtered to `.feature`) other than the job's own `featurePath`, keeping only files whose text contains a step line matching a replaced pattern (same matching as item 3; a cheap line scan of Given/When/Then/And/But lines is enough). Pass them and the patterns (Python: the keyword of the replaced library definition — the request's library definition keyword; derive it from the decorator in the replacement's `new_code` or the old definition, whichever T1 kept) as `existing`. With no applied replacements pass nothing (unchanged behaviour).
5. formatFailures in jobs.ts must render the new kind like the others (check it handles any kind generically; add the minimum if not).
7. Two small tidy-ups left by T1 (verifier notes): in jobs.ts the doc comment `/** FR71: why one attempt at a task failed. */` now sits above the new `AppliedReplacement` interface instead of above `AttemptFailure` — move it back above `AttemptFailure`; in server/src/http/jobsLibraryStepReplacement.test.ts remove the dead lines `const id = approved; void id;` in the Then-lint test (only if removing them changes no assertion).
6. Freezing: no code change expected — `hashChecks` already hashes every features/steps file and `.feature` file. Prove it in the API test.

Relevant Files:
- server/src/jobs/redGate.ts, server/src/jobs/redGateTypescript.ts, server/src/jobs/redGatePython.ts
- server/src/jobs/scenarios.ts (patternRegex)
- server/src/jobs/stepDefinitions.ts (checkFiles, stepFilesOnDisk, hashChecks)
- server/src/jobs/jobs.ts (red gate call in the step-definition loop; formatFailures)
- server/src/jobs/redGate.test.ts, server/src/jobs/redGatePython.test.ts (unit patterns for each adapter on fixture projects; see how keeps_working tests are written)
- server/src/http/jobsLibraryStepReplacement.test.ts (T1's API tests with a scripted model; add the AC2 API tests here)
- server/src/http/jobsRedGate.test.ts (frozen_checks sha256 assertions pattern, ~157-192)

Files Allowed To Change:
- server/src/jobs/redGate.ts
- server/src/jobs/redGateTypescript.ts
- server/src/jobs/redGatePython.ts
- server/src/jobs/jobs.ts
- server/src/jobs/redGate.test.ts (additions only)
- server/src/jobs/redGatePython.test.ts (additions only)
- server/src/http/jobsLibraryStepReplacement.test.ts (additions only, plus the fixture change below)
- server/src/http/jobsLibraryStepRequest.test.ts (packet amendment after attempt 3: ONLY the scripted replacement fixture code, e.g. line ~81, may change so it no longer breaks the kit's existing scenario "Greeting someone by name" — e.g. `greeting = greet(name).trim();`; no assertion may change)
- server/src/jobs/jobStore.ts (only if a type union needs the new kind)
- shared/api.ts (only if a gate-failure kind union is mirrored there)

Constraints:
- Follow existing repository patterns. With no `existing` input every adapter and the stage behave exactly as before.
- Do not weaken, skip or remove any test. Do not introduce dependencies.
- Red -> Green -> Refactor.
- Never run the full `bun test` suite; never background a test run; never git stash; do not commit.
- Do not change approveSignOff, taskGuards.ts, or T1's apply/frozen-check logic beyond reading its list.

Tests (focused; run from /Users/ryankenny/Projects/CodingHarnessv2/server):
bun test src/jobs/redGate.test.ts src/jobs/redGatePython.test.ts
then: bun test src/http/jobsLibraryStepReplacement.test.ts src/http/jobsLibraryStepRequest.test.ts src/http/jobsRedGate.test.ts src/http/jobsRedGatePython.test.ts
then: bun run typecheck
Must cover:
(a) unit, TypeScript and Python adapters: an existing feature file with a scenario using a replaced step that PASSES -> gate ok (with new scenarios failing for the right reason); one that FAILS -> gate fails with `existing_scenario_failed` naming that scenario; an unrelated failing scenario in an existing file (does not use the step) -> not judged; no `existing` -> unchanged behaviour (existing tests).
(b) API, scripted model, TypeScript kit (Python too if the scripted setup makes it cheap): after an allowed replacement, a project with an existing feature file using the step: replacement that breaks that scenario -> red_gate event `attempt 1: failed` whose detail names the existing scenario; a replacement that keeps it passing -> `checks_frozen`, and `frozen_checks.files` contains the library file `where` with sha256 equal to the sha256 of the replaced content on disk.

Return:
- Summary
- Files changed
- Tests run (exact commands)
- Test result (exit status, pass/fail counts per command)
- Unresolved issues
