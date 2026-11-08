TASK

Tier: Mid (sonnet). Routing: reason_code ORDINARY_IMPLEMENTATION - a source-text correction plus a new step trap over several files, with a call-site wiring in jobs.ts; ordinary implementation, not mechanical.

Goal:
FR155 part 3 (milestone M63zzi, criteria AC4 and AC5). For TypeScript step files only:
(a) A pure correction: `this.projectRoot`, `this.parameters?.paths?.[0]` and `this.parameters.paths[0]` that NOTHING sets become `process.cwd()`. "Sets" means an assignment (`this.projectRoot = ...`) in a step, hook (Before/After/BeforeAll...) or World constructor in the project's existing step files or the job's new files. One correction record per corrected file+expression (naming the file and the correction). An unaffected file is returned byte for byte unchanged (same object, as correctStepFileImports does). Python files untouched. Put it beside correctStepFileImports in server/src/jobs/importCorrections.ts (or a sibling module in server/src/jobs/ if cleaner), following that module's record shape and conventions.
(b) Wire it into the step-definitions stage of server/src/jobs/jobs.ts exactly where correctStepFileImports is wired (M63zzh T2, commit dae3c477; `git show dae3c477 -- server/src/jobs/jobs.ts` shows the call and its `step_definitions_import_corrections` events): it runs before the files are written and checked, pushes one job event per correction (new event kind, e.g. `step_definitions_world_value_corrections`, mirroring the import-corrections event shape), and the stored model reply stays unchanged. Touch jobs.ts ONLY at that call site / event push; another worker will later edit other parts of jobs.ts.
(c) A new step trap beside trap (3) in server/src/jobs/stepTraps.ts (~line 262-428): any other `this.<name>` READ in a TypeScript step file that no step, hook or world constructor in the project's step files or the new files SETS is a trap with the reason exactly `this.<name> is read but never set; use process.cwd() for the project folder` (with <name> filled in). A value set anywhere among those files is not a trap. Follow how existing traps receive the project's step files and the new files; if the trap function lacks access to the project's existing step files, find how other traps get it, and do not invent new plumbing beyond that.

Relevant Requirements:
.harness/requirements.md line 2088 (FR155, read its part (3) and (4)) and line 3334 (AC153 (d), (e)). Milestone entry .harness/milestones.md `## M63zzi` Outcome "Part 3" and Unchanged list.

Acceptance Criteria:
- M63zzi-AC4: A test shows a TypeScript step file reading `this.projectRoot` or `this.parameters?.paths?.[0]` that nothing sets is rewritten to `process.cwd()` with one correction record each, a file setting `this.projectRoot` in a step, hook or world constructor is left byte for byte, and a Python file is left. Name tests "M63zzi-AC4 ...".
- M63zzi-AC5: A test shows a TypeScript step reading another `this.<name>` that no step, hook or world constructor in the project's step files or the new files sets is a step trap with the reason `this.<name> is read but never set; use process.cwd() for the project folder`, and a value set anywhere among them is not. Name tests "M63zzi-AC5 ...". ESCAPE: if adding the trap makes any EXISTING test's expect line fail (e.g. a fixture in jobsRedGate/jobsUntestableSendBack/stepTraps tests reads a this.<x> set nowhere), do NOT change that test: leave the trap out (keep the correction), and report the exact test file, test name and assertion in your return.
- The correction must not break the trap or vice versa: projectRoot/parameters.paths reads corrected by (a) are not trapped by (c) (the correction runs first; the trap also should not flag `this.parameters` reads if the correction already handles them - state what you chose).

Red-Green-Refactor: write the AC4/AC5 tests first and show them failing, then implement.

Relevant Files:
- server/src/jobs/importCorrections.ts, server/src/jobs/importCorrections.test.ts
- server/src/jobs/stepTraps.ts, server/src/jobs/stepTraps.test.ts
- server/src/jobs/jobs.ts (the correctStepFileImports call site only)

Files Allowed To Change:
- server/src/jobs/importCorrections.ts
- server/src/jobs/importCorrections.test.ts
- server/src/jobs/stepTraps.ts
- server/src/jobs/stepTraps.test.ts
- server/src/jobs/jobs.ts (correctStepFileImports call site / event push only)
- a new server/src/jobs/*.ts / *.test.ts module only if you put the correction in its own module

Constraints:
- Unchanged: every other check, the attempt count, hints, reply formats, the runner. No prompt changes.
- Existing tests' assertions unchanged. Do not commit. Another worker (T0) edits .harness/milestones.md concurrently; do not touch .harness.
- Obey every rule in /Users/ryankenny/Projects/CodingHarnessv2/.harness/tasks/M63zzi-HARD-RULES.txt.

Tests:
cd /Users/ryankenny/Projects/CodingHarnessv2/server && bun test src/jobs/stepTraps.test.ts src/jobs/importCorrections.test.ts && bun test src/http/jobsRedGate.test.ts src/http/jobsUntestableSendBack.test.ts src/http/jobsRedGatePython.test.ts && bun run typecheck
(Run in the foreground with a generous timeout. The http group checks that the trap/correction changes no existing expect result.)

Return:
- Summary (including what the trap does with this.parameters reads, and whether the trap was kept)
- Files changed
- Tests run (with pass/fail counts)
- Test result
- Red evidence (the failing run before implementation)
- Unresolved issues
