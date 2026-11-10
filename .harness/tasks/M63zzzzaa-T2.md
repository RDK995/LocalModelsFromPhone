TASK M63zzzzaa-T2 — plan-side sites use projectPath; accepted plans are stored canonical with one plan_paths_tidied event

Tier: Mid (sonnet). Routing: reason_code ORDINARY_IMPLEMENTATION — ordinary implementation across seven plan-side modules behind one settled interface (projectPath.ts from T1); oracle is new unit tests plus the existing focused plan tests and the plan replay.

Goal:
Replace every ad-hoc leading-"./" tidy on the plan side with server/src/jobs/projectPath.ts (committed in T1; read it, do not change its behaviour), make server-added scenario paths canonical (a not-ok one is not added and is recorded as a `plan_path_refused` event), and make the last step of acceptPlanReply (plan and split mode) store every task's `files` and `test_file` canonical, recording one `plan_paths_tidied` event when anything changed. Run 48's plan reply then stores `src/main.tsx`.

Relevant Requirements:
FR196 (2), (3), (4) and (7) in /Users/ryankenny/Projects/CodingHarnessv2/.harness/requirements.md (search "- [FR196]"; read the whole bullet). Criteria M63zzzza-AC2 (plan-side part), M63zzzza-AC3, M63zzzza-AC4 (plan-reply part) in .harness/milestones.md (search "M63zzzza-AC2").

Interface (settled, from T1): `projectPath(raw, opts?) -> { ok: true, path, tidied } | { ok: false, kind, raw }`, `samePath(a, b, opts?)`, `canonicalFiles(list, opts?) -> { files, refused }` in server/src/jobs/projectPath.ts. For comparisons where one side may be refused, use a key such as `const key = (p: string) => { const r = projectPath(p); return r.ok ? r.path : p; }` (refused paths compare as written) — put ONE such exported helper in projectPath.ts (e.g. `export function pathKey(raw: string, opts?): string`) rather than copying it per file; adding that export is allowed.

Sites (replace each local copy; delete the local `stripDotSlash` consts):
- server/src/jobs/taskPlanScenarioFiles.ts:15 stripDotSlash (used at :28, :34, :47). In placeScenariosWhereTheirFilesAre, a scenario path from scenarioFilePaths is tidied with projectPath (no base); a not-ok path is never added to a task and is returned in a new `refused: { scenario: string; path: string; kind: string }[]` field; an added path is added in its canonical form (so Run 48's `/src/main.tsx` is added as `src/main.tsx`).
- server/src/jobs/planAccept.ts:65 stripDotSlash (:89, :90, :139, :140). carryCheckedFilesWithMovedScenarios adds the carried file canonical (not "as the from-task spelled it"; update its doc comment). Split mode's `!parent.includes(f)` (~:120) compares by key. acceptPlanReply: push `{ kind: "plan_path_refused", detail: ... }` (one clause per refused path naming the path, its kind and the scenario, e.g. `Scenario "X": "../a" not added to task 2 (climbs_out)`) after the placement events when placed.refused is non-empty; add both new kinds to the PlanAcceptEvent kind type if it is a union.
- Canonical store (FR196 (3)): the LAST step of acceptPlanReply, after withConfig: each task's `files` through canonicalFiles (refused entries kept as written in place — they can only come from a path validatePlan already allowed, so this is defensive) and `test_file` (when a string) through projectPath; one event `{ kind: "plan_paths_tidied", detail }` with one clause per change, joined with "; ", e.g. `task 2: /src/main.tsx -> src/main.tsx`, a dropped repeat as `task 1: ./a.ts dropped (same as a.ts)`; no event when nothing changed. validatePlan's turn-down of a model-written absolute or ".." path (taskPlan.ts:110 pathInsideWorktree) must stay exactly as today and run before this step.
- server/src/jobs/taskPlanDerive.ts:23 stripDotSlash (:42, :56, :59, :60, :76, :88, :118, :150, :152).
- server/src/jobs/taskPlan.ts:141 stripDotSlash (:208, :210, :221, :223, :232, :233, :274) and the inline copy at :100 (isConfigOnlyTask). Do NOT change pathInsideWorktree (:110) or validatePlan's reasons.
- server/src/jobs/taskPlanPlaceholder.ts:16 stripDotSlash (:36, :37, :76).
- server/src/jobs/taskPlanFillTestFile.ts:20 stripDotSlash (:52, :55, :66-:68).
- server/src/jobs/planReplay.ts:48-49 the single `replace(/^\.\//, "")`.
- server/src/jobs/settledCommandScenarios.ts (scenarioFilePaths, givenFilePaths, checked-files helper ~:57-96): outputs stay as written; do not change them.
Where a stripped value is used to check existence on disk (e.g. trackedFiles.has(...), files.exists(...)), use the canonical path when ok and the raw value otherwise.

Owner OK (recorded 2026-11-10, requirements.md Decisions "Owner's OK for the two listed test changes", Question 2): server/src/jobs/taskPlanCheckedFiles.test.ts:88 `expect(r.tasks[1].files).toEqual(["tsconfig.json", "./package.json"]);` may change to `["tsconfig.json", "package.json"]`. Make exactly that one edit if (and only if) the canonical store makes that line fail. NO OTHER existing expect line may change. If any other existing test assertion fails because of this task (e.g. an exact events list now holding plan_paths_tidied, or an added path now canonical), do NOT edit it: stop and return FAIL listing each such test file:line, the assertion and why. Made-up model answers inside existing tests (the reply JSON a test feeds in) may be edited with assertions unchanged only if needed; list each such edit in Summary.

Acceptance Criteria:
- New test file server/src/jobs/planAcceptPathTidy.test.ts (write red first) proving:
  (a) a plan reply whose task files hold `./src/a.ts` and whose test_file is `./src/a.test.ts` is accepted and stored as `src/a.ts` / `src/a.test.ts` with exactly one plan_paths_tidied event naming both changes; a plan with only canonical paths gets no plan_paths_tidied event;
  (b) a model-written plan file `/src/main.tsx` and one `../x.ts` are still turned down by acceptPlanReply with today's validatePlan reason text (assert the same reason string today's code gives; read it from taskPlan.ts);
  (c) Run 48's plan reply, server/fixtures/plan-replies/replies/2026-11-10T10-31-13-818Z-9hursh__f88d18c6__plan-1.json, through acceptPlanReply (build the context the way server/src/jobs/planReplay.ts / planAcceptCheckedFilesReplay.test.ts build it from a fixture) is accepted and task 2's files contain `src/main.tsx` and not `/src/main.tsx`;
  (d) placeScenariosWhereTheirFilesAre with a scenario whose check names `/src/main.tsx` adds `src/main.tsx`; one naming a climbing-out path (e.g. `the file "../outside.txt" contains "x"` — use a check shape scenarioFilePaths actually extracts; read settledCommandScenarios.ts) adds nothing and returns it in `refused`, and acceptPlanReply records plan_path_refused for it;
  (e) carryCheckedFilesWithMovedScenarios carries a `./`-spelled from-task file in canonical form;
  (f) split mode accepts a split whose task lists `./src/a.ts` when the parent lists `src/a.ts`.
- A grep of server/src non-test files for `replace(/^(\.\/)+/` / `replace(/^\.\//` / `stripDotSlash` finds none in the plan-side files above (redTestShape.ts and jobs.ts are T3's; leave them).
- Focused tests pass (see Tests). planReplay must still print `accepted 40 of 103` or higher, with every id in server/fixtures/plan-replies/accepted.json still accepted (if a new id is accepted, add it to accepted.json and say so; never remove ids).

Relevant Files:
- server/src/jobs/projectPath.ts (T1), server/src/jobs/planAccept.ts, taskPlanScenarioFiles.ts, taskPlanDerive.ts, taskPlan.ts, taskPlanPlaceholder.ts, taskPlanFillTestFile.ts, planReplay.ts, settledCommandScenarios.ts
- tests: server/src/jobs/planAccept.test.ts, taskPlanCheckedFiles.test.ts, taskPlanScenarioFiles.test.ts, taskPlanDerive.test.ts, taskPlan.test.ts, taskPlanPlaceholder.test.ts, taskPlanFillTestFile.test.ts, planReplay.test.ts, planAcceptCheckedFilesReplay.test.ts, planAcceptSplitGoalFiles.test.ts

Files Allowed To Change:
- server/src/jobs/projectPath.ts (only to ADD the shared key helper; existing behaviour unchanged, T1's tests must still pass)
- server/src/jobs/planAccept.ts, taskPlanScenarioFiles.ts, taskPlanDerive.ts, taskPlan.ts, taskPlanPlaceholder.ts, taskPlanFillTestFile.ts, planReplay.ts
- server/src/jobs/planAcceptPathTidy.test.ts (new)
- server/src/jobs/taskPlanCheckedFiles.test.ts (ONLY line 88, as the owner OK above, and only if needed)
- server/fixtures/plan-replies/accepted.json (only to ADD newly accepted ids)
- made-up model answers inside existing test files (assertions unchanged), each listed

Constraints:
- Prompts and schemas unchanged; resolveInside unchanged; the split prompt and retry count unchanged. No new dependencies. Follow existing patterns.
- Never push, never switch branches, never commit, never git stash / reset --hard / checkout -- / restore / clean. No shell polling loops; run each test command once in the foreground (never background). Do not start any server; never touch ~/.phone-models or ~/.phone-models-test. Never copy tokens into any file or output.

Tests (from server/, each in the foreground):
cd /Users/ryankenny/Projects/CodingHarnessv2/server && bun test src/jobs/projectPath.test.ts src/jobs/planAcceptPathTidy.test.ts src/jobs/planAccept.test.ts src/jobs/taskPlanCheckedFiles.test.ts src/jobs/taskPlanScenarioFiles.test.ts src/jobs/taskPlanDerive.test.ts src/jobs/taskPlan.test.ts src/jobs/taskPlanPlaceholder.test.ts
cd /Users/ryankenny/Projects/CodingHarnessv2/server && bun test src/jobs/taskPlanFillTestFile.test.ts src/jobs/planReplay.test.ts src/jobs/redReplay.test.ts src/jobs/planAcceptCheckedFilesReplay.test.ts src/jobs/planAcceptSplitGoalFiles.test.ts && bun run typecheck

Return:
- Summary (which way the taskPlanCheckedFiles.test.ts:88 item went; the planReplay score line; any made-up answer edits)
- Files changed
- Tests run
- Test result
- Unresolved issues
