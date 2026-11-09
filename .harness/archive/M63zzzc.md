## M63zzzc — A task is never told to put its test in the starter kit's placeholder file, and a task that adds a .tsx file may change the TypeScript settings, so a React entry point can be built and tested

Status: DONE

### Outcome

FR173 (AC172). Fix loop round 2's fix (FR137 step 4), during the job-model trial. Run 2026-11-09T01-27-32-233Z-1oypql, diagnosis `.harness/evidence/e2e/2026-11-09T01-27-32-233Z-1oypql/diagnosis.md`, its proposed fixes 1 and 2 (fix_kind "code"; no prompt change). Agreement: FR137 standing OK (owner, 2026-11-06: "Fully on its own (Recommended)"). Cause: job 80e9e0f0 ("Add Vite entry point") of e2e-front-end-screen planned one task (index.html, src/main.tsx) with test_file kit-placeholder.test.ts; the green stage failed the typecheck with TS17004 (no --jsx) and TS2584 (no dom lib) because the kit tsconfig.json (kits/typescript/tsconfig.json: lib ["ES2022"], no jsx) was not one of the task's files, so package installs could not help and attempt 3 ran out of turns; the split kept test_file kit-placeholder.test.ts on both halves, resetJobWorktree emptied it, and the first sub-task's red stage wrote no test (it followed the placeholder's "not a test ... holds no tests" comment), so checkRedStage (server/src/jobs/taskRedGreen.ts:58-59) failed it and climbLadder (inherited attempts, split: true) asked a task question, which the runner does not answer. Fix (FR173 (1)-(3)), after acceptance beside gateSharedScenariosLate (server/src/jobs/jobs.ts ~line 2793 for the plan, ~line 3134 for the split), as pure helpers in server/src/jobs/taskPlan.ts (or a small file beside it): (1) a source task (not isConfigOnlyTask) whose test_file is kit-placeholder.test.ts (after stripping "./") gets a test file beside its first non-test file (.ts/.tsx/.js/.jsx/.mjs/.cjs: name.test.<ext>, e.g. src/main.tsx -> src/main.test.tsx; any other: name without extension + .test.ts, e.g. index.html -> index.test.ts) and unit_test_command "bun test <new file>"; one plan_test_file_set event names each changed task, old and new file. (2) when the worktree root tsconfig.json exists, parses as plain JSON and has no compilerOptions.jsx or has a compilerOptions.lib list without dom (any case), every accepted task with a .tsx file not already listing tsconfig.json gets tsconfig.json added to its files (config file, after the file limit was checked); one plan_tsconfig_added event; missing/unparsable/already-set adds nothing. (3) own event kinds, not plan_normalised; validatePlan, prompts, the file limit, kit files and the ladder unchanged (diagnosis fix 3, optional, not taken). Recon (planning): no existing test names kit-placeholder.test.ts as a test file (only src/http/projectsCreateEmpty.test.ts:62 lists it as a kit file); src/http/jobsPlanSharedScenario.test.ts:128,140,151 count plan_normalised events on a kit project with a src/main.tsx task and check only scenarios, so new event kinds keep them true; src/http/jobsPlanRedGreen.test.ts:110 is a Python plan. No existing expect line may change; if building finds one, that is a FR137 stop. Signals: none (1-2 production files, server/src/jobs/taskPlan.ts (or a helper beside it) and server/src/jobs/jobs.ts; about 2 worker tasks (pure helpers with unit tests; wiring in the plan and split paths with job API tests); one outcome: the React entry point job gets past its first task). New tests beside the existing ones (e.g. server/src/jobs/taskPlanPlaceholder.test.ts, server/src/http/jobsPlanPlaceholderTsconfig.test.ts). Built red, green, refactor. Focused tests (the new tests plus src/jobs/taskPlan.test.ts, src/jobs/taskPlanSharedScenario.test.ts, src/http/jobsPlanSharedScenario.test.ts, src/http/jobsPlanRedGreen.test.ts, src/http/jobsSplitNewTest.test.ts, src/http/jobsReactTsconfig.test.ts, in foreground groups of about 8 files) and server typecheck only (owner 2026-10-18); no full suite. The owner's real server (127.0.0.1:7789) is not touched, and the fix-loop driver is not started. No live run in this milestone: the loop's next run of e2e-front-end-screen is the proof.

Owns: FR173. Traces to: FR173, AC172, FR137, FR141, FR150, FR162, FR170.

### Architecture

C16

### As-Built

.harness/as-built/M63zzzc.md — RECORDED; 5 of 11 files attributed; components C16 (context: C4); 1 edge; 1 claim mismatch: C9 observed in untracked server/scripts/e2e-runner-package.test.ts (not this milestone's work), not claimed.

### Acceptance Criteria

- [x] **M63zzzc-AC1**: A pure helper turns a source task with test_file kit-placeholder.test.ts and files ["index.html"] into test_file index.test.ts with unit_test_command "bun test index.test.ts", and files ["src/main.tsx"] into src/main.test.tsx with "bun test src/main.test.tsx"; "./kit-placeholder.test.ts" is treated the same; a config-only task and a task with another test file are unchanged (AC172 (a), FR173 (1)).
- [x] **M63zzzc-AC2**: With a worktree tsconfig.json without jsx, or with lib ["ES2022"], a task with src/main.tsx gets tsconfig.json added to its files once; a task without a .tsx file, a missing or unparsable tsconfig.json, and one with jsx set and dom in lib add nothing (AC172 (b), FR173 (2)).
- [x] **M63zzzc-AC3**: Through the job API on a TypeScript kit project, an accepted job plan and an accepted split whose task names kit-placeholder.test.ts and src/main.tsx come out with test_file src/main.test.tsx, unit_test_command "bun test src/main.test.tsx" and tsconfig.json in files, with one plan_test_file_set and one plan_tsconfig_added event and no plan_normalised event from these changes (AC172 (c), FR173 (1)-(3)).
- [x] **M63zzzc-AC4**: git diff of existing test files from Baseline shows no changed or removed expect line; server typecheck (`cd server && bun run typecheck`) and the focused tests (in foreground groups of about 8 files) pass with counts recorded (AC172 (d), FR173).

### Baseline

9ef0fe8ac5ef4f2e951bcd5b6950f27328722f0a on m63zzzc-placeholder-test-tsconfig

### Evidence

- T1 (Cheap haiku, attempt 1, PASS; commit 027dae24): server/src/jobs/taskPlanPlaceholder.ts (new) exports KIT_PLACEHOLDER_TEST, setPlaceholderTestFiles, addTsconfigForTsx, testFileSetDetail, tsconfigAddedDetail; tests server/src/jobs/taskPlanPlaceholder.test.ts (new). Verifier .harness/evidence/M63zzzc-T1-verifier.log: 27 pass 0 fail (66 expect), typecheck exit 0, tests weakened NO.
- T2 (Mid sonnet, attempt 3, PASS; routed Mid: ORDINARY_IMPLEMENTATION; commit 5e9b1876): server/src/jobs/jobs.ts private fixPlaceholderAndTsconfig called after gateSharedScenariosLate and its plan_normalised push in planTasks and splitTask, pushing plan_test_file_set / plan_tsconfig_added only when non-empty; job-API test server/src/http/jobsPlanPlaceholderTsconfig.test.ts (new). Verifier .harness/evidence/M63zzzc-T2-verifier.log: 100 pass 0 fail (313 expect, 8 files), typecheck exit 0, tests weakened NO.
- M63zzzc-AC1: taskPlanPlaceholder.test.ts (index.html -> index.test.ts / bun test index.test.ts; src/main.tsx -> src/main.test.tsx; "./kit-placeholder.test.ts" same; config-only and other test file unchanged; input not mutated).
- M63zzzc-AC2: taskPlanPlaceholder.test.ts (no jsx adds once; lib ["ES2022"] adds; already listed not doubled; no .tsx, missing, unparsable, jsx with DOM, jsx without lib add nothing).
- M63zzzc-AC3: jobsPlanPlaceholderTsconfig.test.ts plan test and split test (stored test_file src/main.test.tsx, unit_test_command "bun test src/main.test.tsx", tsconfig.json in files; 1 plan_test_file_set, 1 plan_tsconfig_added, 0 plan_normalised; split test's first plan task already has its own test file and tsconfig.json so the events come from the split).
- M63zzzc-AC4: git diff 9ef0fe8a 5e9b1876 -- server/ changes only jobs.ts (+11 lines) and adds three new files; no existing test file changed. Focused group and typecheck below; regression sweep of other tests naming .tsx or kit-placeholder 85/0 and 103/0.

### Validation

- `cd server && bun test src/http/jobsPlanPlaceholderTsconfig.test.ts src/jobs/taskPlanPlaceholder.test.ts src/http/jobsPlanSharedScenario.test.ts src/http/jobsPlanRedGreen.test.ts src/http/jobsSplitNewTest.test.ts src/http/jobsReactTsconfig.test.ts src/jobs/taskPlan.test.ts src/jobs/taskPlanSharedScenario.test.ts && bun run typecheck` -> 100 pass 0 fail (313 expect() calls, 8 files) exit 0; tsc --noEmit exit 0 (.harness/evidence/M63zzzc-T2-verifier.log).
- Regression sweep (T2 verifier, foreground): `bun test src/http/jobsInteractionDeps.test.ts src/http/jobsRedGate.test.ts src/http/jobsSettledMissingFile.test.ts src/http/projectsCreateEmpty.test.ts src/jobs/checkMenuInteraction.test.ts src/jobs/checkMenuPage.test.ts src/jobs/checkMenuProposal.test.ts src/jobs/codeMap.test.ts` -> 85 pass 0 fail exit 0; `bun test src/jobs/interactionDeps.test.ts src/jobs/settledCommandScenarios.test.ts src/jobs/stepDefinitions.test.ts src/jobs/stepOutlines.test.ts src/jobs/taskGuardsTestFileExt.test.ts` -> 103 pass 0 fail exit 0.

### Review

- Cycle 1: tier Mid, model sonnet, reason_code MILESTONE_REVIEW, diff 9ef0fe8ac5ef4f2e951bcd5b6950f27328722f0a..261c4905 (whole milestone). Verdict PASS; AC1 PASS, AC2 PASS, AC3 PASS, AC4 PASS; 0 BLOCKER, 0 IMPORTANT, 1 OPTIONAL (O1 -> Follow-ups). Reviewer re-ran the focused group (100 pass 0 fail, 313 expect, 8 files) and typecheck (exit 0). No report file (PASS).

### Review Cycles

0

### Follow-ups

- Planned 2026-11-09 from fix loop round 2 (FR137 step 4, job-model trial), run 2026-11-09T01-27-32-233Z-1oypql, diagnosis fix_kind "code"; agreement FR137 standing OK (owner, 2026-11-06: "Fully on its own (Recommended)"). 4 criteria; signals none; one outcome.
- Next after DONE: the same test feature e2e-front-end-screen runs again under the job-model trial; not by this milestone.
- Not in this milestone: diagnosis fix 3 (a sub-task made by a split gets one ordinary retry before the owner question), marked optional by the diagnosis.
- 2026-11-09 implementation phase: archived M63zzt, M63zzw, M63zzx, M63zzy, M63zzz, M63zzza detail to .harness/archive/ (milestones.md 3987 -> 3668 lines). The file stays over 400 lines because of about 264 settled-milestone stubs; trimming stubs is outside the archiving rule.
- Review cycle 1 OPTIONAL O1 (not implemented): the header comment in server/src/jobs/taskPlanPlaceholder.ts still says nothing calls the helpers yet; jobs.ts now calls them.
