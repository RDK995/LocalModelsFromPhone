TASK M63zzzj-T1 — pure derivePlanFields helper and PLAN_FORM_SCHEMA

Routing: tier Cheap, model haiku, reason_code BOUNDED_LOW_RISK, detail "pure helper with stated inputs/outputs and its own new unit test file; nothing calls it yet".

Goal:
Add (a) an exported PLAN_FORM_SCHEMA to server/src/jobs/taskPlan.ts and (b) a new pure module server/src/jobs/taskPlanDerive.ts that fills each plan task's test_file and unit_test_command, with a new unit test file server/src/jobs/taskPlanDerive.test.ts. Nothing in jobs.ts or planAccept.ts calls it yet (that is T2). Built red, green, refactor: write the tests first, see them fail, then implement.

Relevant Requirements:
FR180 (1), (2), (3); AC179 (a)-(d) in /Users/ryankenny/Projects/CodingHarnessv2/.harness/requirements.md lines 2917-2944 and 4392-4400. Milestone M63zzzj in .harness/milestones.md lines 3334-3399 (read the Outcome "(1) smaller form" and "(2) derived by the server" paragraphs).

Specification:
1. PLAN_FORM_SCHEMA (taskPlan.ts, exported, next to PLAN_SCHEMA): same outer shape as PLAN_SCHEMA ({type object, properties.tasks array minItems 1, required ["tasks"], additionalProperties false}); each item has properties goal {type string}, files {type array, items string, minItems 1, maxItems MAX_TASK_FILES}, scenarios {type array, items string}; required ["goal","files","scenarios"]; additionalProperties false. PLAN_SCHEMA and RED_GREEN_PLAN_SCHEMA must stay byte-for-byte unchanged.
2. taskPlanDerive.ts exports:
   - `interface DerivePlanOptions { redGreen: boolean; runner: string; files: PlanFilesView (import type from ./planAccept); checkUnitCommand: (argv: string[]) => { ok: true } | { ok: false; reason: string }; trackedFiles?: ReadonlySet<string> }`
   - `derivePlanFields(tasks: readonly unknown[], opts: DerivePlanOptions): { tasks: unknown[]; changes: TestFileFill[] }` (TestFileFill from ./taskPlanFillTestFile). Never mutates input (copy changed tasks; unchanged tasks may be returned as the same object).
   - `derivePlanReply(reply: string, opts): { reply: unknown; changes: TestFileFill[] }` — like fillRedGreenReply: not JSON or no tasks array → original string, no changes; else `{ ...value, tasks: derived }`.
   - `derivedFieldsDetail(changes): string` — same format as testFileAddedDetail (one clause per change, 1-based, "; " joined, e.g. `task 2: test_file src/main.test.tsx, command bun test src/main.test.tsx`), except a unit_test_command of "" is written `command (the project's own unit tests)`.
3. Rules, applied only to a task that is a plain object with goal a non-blank string, files a string array and scenarios a string array (unit_test_command and test_file may be missing or anything); other tasks are returned unchanged:
   a. A missing / non-string unit_test_command becomes "" first.
   b. "Exists" for a test file named by a command = pathInsideWorktree(f, opts.files.root) and (trackedFiles given ? trackedFiles.has(path without leading "./") : opts.files.exists(f)) — the same rule validatePlan uses.
   c. A command is "usable" for a task when: it is "" , OR (opts.checkUnitCommand(argv) is ok AND every test file unitTestFilesInCommand(argv) names is one of the task's files, or the task's test_file, or exists per (b)). Red/green source tasks additionally require the command to run the task's test_file (unitTestFilesInCommand(argv) includes it, ignoring leading "./"); so "" is NOT usable for a red/green source task.
   d. Red/green job (opts.redGreen), source task (not isConfigOnlyTask(files)): first apply today's fillRedGreenTestFiles logic (call fillRedGreenTestFiles([task], { worktreePath: opts.files.root, runner: opts.runner }) — this keeps a usable supplied test_file, else the FR178 name; and today's command fix-ups) so every fill that exists today gives the same values. Then if the resulting command is not usable per (c), replace it with `${opts.runner} ${testFile}` (this covers a command naming a different test file, and a command checkUnitCommand refuses). If fillRedGreenTestFiles could not derive a test file (no non-test file, or the derived name is in the task's files), leave the task as it is (validatePlan will turn it down as today).
   e. Red/green job, config-only task: a non-empty test_file becomes "" (absent stays absent); command kept if usable per (c), else "".
   f. Job without the red/green rule: test_file is never added or changed; command kept if usable per (c), else "".
   g. One TestFileFill per task whose test_file or unit_test_command differs from what the model sent (a missing command that becomes "" counts as a change for a non-red/green or config-only task: record unit_test_command ""). A task whose fields were all usable records nothing.
4. Unit tests in server/src/jobs/taskPlanDerive.test.ts (use a fake PlanFilesView object and a fake checkUnitCommand that allows argv starting with "bun test" or "uv run pytest"; runner "bun test"), at least: PLAN_FORM_SCHEMA shape (required equals [goal, files, scenarios]; no unit_test_command/test_file property) and PLAN_SCHEMA/RED_GREEN_PLAN_SCHEMA still require unit_test_command (and test_file); goal/files/scenarios-only red/green task gets test_file `src/greet.test.ts` and command `bun test src/greet.test.ts` and the result passes validatePlan(..., { redGreen: true, checkUnitCommand, worktreePath }) using a temp dir; usable supplied test_file+command kept with no change; refused command (e.g. "npx jest src/greet.test.ts") replaced; command naming a different test file replaced with runner + the task's test file; Python file `greet.py` → `tests/test_greet.py`; config-only task: test_file "" and refused command → ""; non-red/green: missing command → "" and recorded, refused command → "", usable kept, command naming an absent non-own test file → ""; trackedFiles respected; input never mutated (deep-equal a structuredClone before/after); derivePlanReply on non-JSON returns the string; derivedFieldsDetail formats both the normal and "" cases.

Relevant Files:
- server/src/jobs/taskPlan.ts (PLAN_SCHEMA line 24, RED_GREEN_PLAN_SCHEMA 48, isConfigOnlyTask, pathInsideWorktree, unitTestFilesInCommand 105, validatePlan 118)
- server/src/jobs/taskPlanFillTestFile.ts (fillRedGreenTestFiles 93, testFileAddedDetail, TestFileFill)
- server/src/jobs/planAccept.ts (PlanFilesView, how fill is called today)
- server/src/jobs/taskGuards.ts (isTestFile)
- existing tests for style: server/src/jobs/taskPlanFillTestFile.test.ts, server/src/jobs/planAccept.test.ts

Files Allowed To Change:
- server/src/jobs/taskPlan.ts (add PLAN_FORM_SCHEMA only)
- server/src/jobs/taskPlanDerive.ts (new)
- server/src/jobs/taskPlanDerive.test.ts (new)
- server/src/jobs/taskPlanFillTestFile.ts (only adding `export` to an existing helper if needed; no behaviour change)

Constraints:
- Follow existing repository patterns (TypeScript, bun:test, comments citing FR180).
- Do not change unrelated behaviour. Do not introduce dependencies.
- Do not weaken tests; do not change any existing test file.
- Hard rules: never push; never commit, merge into or switch to main/master (do not commit at all — the orchestrator commits); never restart com.harness.server, never use launchctl; only GET requests to 127.0.0.1:7789; never git stash, git reset --hard, git checkout -- <path>, git restore, git clean; leave other uncommitted files (e.g. .harness/evidence/e2e/**, reports/, research_notes/, server/scripts/e2e-runner-package.test.ts) untouched; no shell polling loops or sleeps; run tests once in the foreground with a timeout, never backgrounded; never copy tokens into any file or message; packages may be downloaded from the normal registry if needed.

Tests:
cd /Users/ryankenny/Projects/CodingHarnessv2/server && bun test src/jobs/taskPlanDerive.test.ts src/jobs/taskPlan.test.ts src/jobs/taskPlanFillTestFile.test.ts src/jobs/planReplay.test.ts && bun run typecheck

Return:
- Summary
- Files changed
- Tests run (with pass/fail counts)
- Test result
- Unresolved issues
