TASK M63zzzl-T3 — plan derivation strips another task's file path from a task's goal

Routing: tier Mid, model sonnet, reason_code ORDINARY_IMPLEMENTATION, detail "derivePlanFields is already wired into plan acceptance (planAccept.ts), so the change reaches every job's plan; job-API tests with made-up plans may need made-up-answer edits".

Goal:
In server/src/jobs/taskPlanDerive.ts (FR180's plan derivation), a derivable task whose goal names a file path that is in another task's files and not in its own has that path removed from the goal text (leftover empty bracket or dangling comma tidied), and the change is recorded with the other derived-field changes (so the existing plan_test_file_added event detail names it). No file is ever moved between tasks. Tests in server/src/jobs/taskPlanDerive.test.ts (new describe blocks appended). Do not touch redTestShape.ts, taskRedGreen.ts or jobs.ts (other tasks). Built red, green, refactor.

Relevant Requirements:
FR182 (3) and (5) in /Users/ryankenny/Projects/CodingHarnessv2/.harness/requirements.md lines 2985-3017; AC181 (d), (e) lines 4486-4496. Milestone M63zzzl-AC3 and AC4 in .harness/milestones.md section "## M63zzzl". The standing rule in requirements "## Open Questions" (lines 6205-6208) and the owner's class-level OK: job-API tests whose made-up plan goal names another task's file may have that made-up answer edited with assertions unchanged.

Specification:
1. Export `interface DerivedChange extends TestFileFill { goal?: string; goal_paths_removed?: string[] }` (TestFileFill from taskPlanFillTestFile.ts stays unchanged). derivePlanFields, derivePlanReply return `changes: DerivedChange[]`; derivedFieldsDetail accepts `readonly DerivedChange[]`. Check planAccept.ts still typechecks.
2. In derivePlanFields, for each task that is processed today (plain object and isDerivable), after today's test_file / command derivation:
   - others = the paths (without leading "./") in the files arrays of every OTHER task in `tasks` that is a plain object with a string-array files, minus this task's own files (without "./"). Own files are never removed.
   - For each path p in others (in the order it appears in the goal), remove each whole-token occurrence of p (optionally preceded by "./") from the goal. Whole token: the character before is not one of [A-Za-z0-9_./-] (or start of text), and the character after is not one of [A-Za-z0-9_/-] and is not a "." followed by [A-Za-z0-9] (so "vite.config.ts." at a sentence end matches, "vite.config.tsx" does not).
   - If anything was removed, tidy: repeatedly remove a comma (and spaces after it) that is directly followed (after optional spaces) by another comma or a ")" or "]"; remove spaces/comma right after "(" or "["; remove an empty "()" or "[]" (with spaces inside) together with the space before it; collapse runs of spaces to one; remove spaces before , . ; : ); remove a leading or trailing comma; trim.
   - If the tidied goal would be empty, leave the goal unchanged and record nothing for it.
   - Otherwise the task gets the new goal; its change gets `goal` (the new goal) and `goal_paths_removed` (the removed paths, in order, no repeats). A task changed only in its goal still gets a change entry; a task with no change of any kind is returned as the same object as today.
   - Example (the real plan from run 2026-11-09T18-33-53-308Z-tbjuyo): task 1 goal "Add React dependencies to package.json and create the entry point files (index.html, vite.config.ts, src/main.tsx) to wire up the React app." files ["package.json", "index.html"]; task 2 files ["vite.config.ts"]; task 3 files ["src/main.tsx", "tsconfig.json"] → task 1 goal "Add React dependencies to package.json and create the entry point files (index.html) to wire up the React app.", goal_paths_removed ["vite.config.ts", "src/main.tsx"]. Files of every task unchanged.
3. derivedFieldsDetail: after the existing test_file and command clauses of a change, add `goal no longer names <paths joined ", ">` when goal_paths_removed is non-empty. Existing output for changes without it is byte-for-byte unchanged.
4. Update the module's top doc comment to mention FR182 (3). Never mutate input.
5. Tests (append; no existing line changed or removed), at least: the tbjuyo example above (goal text exact, change recorded, files deep-equal to before for every task, input not mutated); a goal naming only its own files is byte-for-byte unchanged and (if nothing else changed) the same object; a path that is both own and another's is kept; "./vite.config.ts" in a goal is removed; "vite.config.tsx" in a goal is not removed when only vite.config.ts is another's; a removal leaving "()" removes the bracket; a goal that would become empty is unchanged; derivedFieldsDetail with goal_paths_removed, alone and combined with a test_file change.
6. Existing tests: run the focused groups below. If a job-API test fails only because its made-up plan reply has a goal that names another task's file (so a new detail clause or goal text appears), you may edit that made-up model answer (the reply text) so the goal no longer names the other task's file, with every expect line unchanged. List each such edit (file:line, old text, new text) in your return. Any other failure that would need an existing expect line changed: stop and report it, do not change it.

Relevant Files:
- server/src/jobs/taskPlanDerive.ts (derivePlanFields line 90, derivedFieldsDetail 123)
- server/src/jobs/taskPlanFillTestFile.ts (TestFileFill line 11; do not change)
- server/src/jobs/planAccept.ts (line 66-74 caller; change only if typing requires, behaviour unchanged)
- server/src/jobs/taskPlanDerive.test.ts

Files Allowed To Change:
- server/src/jobs/taskPlanDerive.ts
- server/src/jobs/taskPlanDerive.test.ts (append new tests only)
- server/src/jobs/planAccept.ts (types only, if needed)
- server/src/http/*.test.ts — ONLY made-up model answer text as described in 6, expect lines unchanged, each listed

Constraints:
- Follow existing repository patterns (TypeScript, bun:test, comments citing FR182).
- Do not introduce dependencies. Do not weaken tests.
- The server suite is large: never run the whole suite; run only the groups below, each in the foreground (about 8 files at most per command).
- Hard rules: never push; never commit, merge into or switch to main/master (do not commit at all, and do not switch branches; the orchestrator commits); never restart com.harness.server, never use launchctl; only GET requests to 127.0.0.1:7789 (127.0.0.1:7799 is a test server); never git stash, git reset --hard, git checkout -- <path>, git restore, git clean; leave other uncommitted files (e.g. .harness/evidence/e2e/**, round-log.md, untracked evidence) untouched; no shell polling loops (no while/until, no sleep-and-check); run tests once in the foreground with a timeout, never backgrounded; never copy tokens into any file, log or message; packages may be downloaded from the normal registry if needed.
- Other tasks of this milestone may be running at the same time in the same tree and may have uncommitted changes in files not on your list. Do not touch them and do not undo them.

Tests:
cd /Users/ryankenny/Projects/CodingHarnessv2/server && bun test src/jobs/taskPlanDerive.test.ts src/jobs/planAccept.test.ts src/jobs/planReplay.test.ts && bun test src/http/jobsPlanRedGreen.test.ts src/http/jobsRedGreen.test.ts src/http/jobsRedTestShape.test.ts src/http/jobsRedCrash.test.ts && bun test src/http/jobsRedGreenOldJob.test.ts src/http/jobsRedGate.test.ts src/http/jobsRedGateLabels.test.ts src/http/jobsRedGatePython.test.ts && bun run typecheck
(If src/jobs/planAccept.test.ts does not exist, drop it from the command and say so. Also run, in further foreground groups of at most 8 files, every other test file under server/src that contains the text plan_test_file_added; list them and their counts.)

Return:
- Summary
- Files changed
- Tests run (with pass/fail counts per group)
- Test result
- Made-up answer edits (or "none")
- Unresolved issues
