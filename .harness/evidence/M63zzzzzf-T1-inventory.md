# M63zzzzzf T1 — per-task-ownership inventory (FR224, AC223)

Baseline code: dfb634b3 (milestone baseline d25fca14). All paths under `server/src/`. Line numbers are baseline (old) lines.

## A. Plan-path checks, repairs and send-backs

| # | Site | Decision | Reason |
|---|------|----------|--------|
| 1 | `jobs/taskPlan.ts` validatePlan, unit-test-file rule (old ~223-226; UNIT_TEST_FILE_RULE) | RELAXED | A unit test file "must exist or be one of task N's files" became "exists, or is one of the job's files" (union of every task's files in the plan, plus `opts.jobFiles` in split mode), or the task's own red/green `test_file`. A file outside the job that does not exist is still turned down with the unchanged message (AC2, tested). |
| 2 | `jobs/taskPlan.ts` validatePlan, "a test added after its code cannot fail first" (~253) | KEPT | Red-first rule: a test-only task placed after the task that changes the code cannot fail first. Its effect is ordering, not who may edit the file. |
| 3 | `jobs/taskPlan.ts:274` gateSharedScenariosLate (FR170) | REMOVED from acceptance (`planAccept.ts` old 254); function kept, unused by acceptance | Its only purpose (own doc comment) is that "an earlier task is never gated on files it may not touch"; a task may touch any job file now. |
| 4 | `jobs/planProjectCommand.ts:20` gateProjectCommandScenariosLast (FR190 (1)) | KEPT | A whole-project command (build/typecheck) can only pass once every task's work is in; that is sequencing, not ownership. |
| 5 | `jobs/planAccept.ts:78` carryCheckedFilesWithMovedScenarios (FR192 (2)) | REMOVED from acceptance; function kept | It only added a file to the task a scenario was moved to by #3; nothing is moved now. FR192's title: "carried by a task that may edit that file" — ownership. |
| 6 | `jobs/planAccept.ts:111` giveNewScenariosTheirCheckedFiles (FR204 (2)) | RELAXED | FR204: "a task carrying a 'new' scenario may edit every file that scenario checks" — ownership. A checked file another task of the job lists is already the job's, so it is no longer added; a checked file no task lists (even if it exists on disk) is still added, since otherwise it would be outside the job. |
| 7 | `jobs/taskPlanScenarioFiles.ts:19` placeScenariosWhereTheirFilesAre (FR177 (2)-(4)) | RELAXED | The move of a scenario to a later task listing its file is removed (`moved` always empty). Adding a checked path that no task lists and the worktree lacks is KEPT; refusing a non-project path (`plan_path_refused`, pathsRefusedDetail) is KEPT (AC2, tested over HTTP: `"../outside.ts" not added to task 1 (climbs_out)`). |
| 8 | `jobs/splitScenarioPlace.ts:16` placeSplitScenarios (FR218 (2)) | REMOVED from acceptance; function kept | (a) a shared scenario kept only on the last sub-task and (b) a scenario moved to the later sub-task listing its file, both so a sub-task is not gated on files it may not touch — ownership. |
| 9 | `jobs/planAccept.ts` old 219 split "Task N names the file ..., which is not one of the failing task's files." | RELAXED | Now judged against the failing task's files plus the job's allowed files (`jobFiles(job)` threaded from `jobs.ts` splitTask, ~3544). A file outside the job is still turned down with the same message (AC2, tested over HTTP). |
| 10 | `jobs/planAccept.ts` old ~225-240 split "Task N's goal names the file ..., which is not one of task N's files." (FR193 (3)) | REMOVED | It only fired on files of the parent or of sibling sub-tasks — all job files. A goal naming a file outside the job was never caught by this rule; any listed file outside the job is still caught by #9. |
| 11 | `jobs/taskPlanDerive.ts` removeOtherTaskPaths / tidyGoal (FR182 (3)) | REMOVED | It stripped another task's file path from a goal; that file is the job's now, so the goal is kept as written. `DerivedChange.goal` / `goal_paths_removed` stay in the type but are no longer set. |
| 12 | `jobs/taskPlanDerive.ts` commandUsable (FR180 (3) c) | RELAXED | A unit test command naming a test file is usable when the file is one of the job's files (was: the task's files), the task's test file, or exists; else the command is still replaced by "" (AC2, tested: `bun test src/nowhere.test.ts` replaced). |
| 13 | `jobs/jobs.ts` splitTask acceptance context (~3544) | THREADED | Adds `jobFiles: jobFiles(job)` to the split's PlanAcceptContext. Plan mode needs nothing new: the job's files are the union of the plan's own tasks' files. |

Out of scope (M63zzzzze's run-time checks): workerTurn.ts, taskGuards.ts, redRules.ts — untouched.

## B. Changed existing assertions (owner rule: per-task ownership only)

Every one below asserted a refusal, move, strip or add made because a file belongs to another task of the same job.

- `jobs/taskPlanDerive.test.ts:298` describe title — "(FR182 (3), AC181 (d))" → "...; withdrawn by FR224: kept as written" — FR182 (3) strip of another task's path.
- `jobs/taskPlanDerive.test.ts:302,312,314-317` (tbjuyo plan) — goal `"...(index.html) to..."` with `goal_paths_removed: ["vite.config.ts","src/main.tsx"]` → goal unchanged `"...(index.html, vite.config.ts, src/main.tsx) to..."`, change has no `goal` / `goal_paths_removed` — those paths are tasks 2 and 3's files.
- `jobs/taskPlanDerive.test.ts:333,335` — `"Set up now"` → `"Set up ./vite.config.ts now"` — vite.config.ts is task 2's file.
- `jobs/taskPlanDerive.test.ts:344,346` — `"Edit a.ts and."` → `"Edit a.ts and vite.config.ts."` — same.
- `jobs/taskPlanDerive.test.ts:349,351` — `"Create files for the app"` → `"Create files (vite.config.ts) for the app"` — same.
- `jobs/planAcceptSplitScenarios.test.ts:40,44-48` (ihrhde split, present/absent) — sub-task 1 `[]`, sub-task 2 `[A,B,C]`, one `plan_scenarios_moved` event → both sub-tasks `[A,B,C]` as written, no move event — FR218 (2) moved scenarios off a sub-task that did not list `src/word-count.ts` (the parent's / sub-task 2's file).
- `jobs/planAcceptSplitScenarios.test.ts:52,62-64` ((b)) — task 1 `[]`, task 2 `[B,C,A]`, move event → task 1 `[A]`, task 2 `[B,C]`, no move event — same.
- `jobs/planAcceptSplitScenarios.test.ts:87-88` (plan mode) — `[[], [A,B,C]]` → `[[A,B,C],[A,B,C]]` — FR170 shared-scenario gate (#3).
- `jobs/taskPlanScenarioFiles.test.ts:43,48-53` (el70k7) — both scenarios moved task 1 → 2, `moved` two entries → stay on task 1, `moved` `[]` — src/App.tsx is task 2's file (#7).
- `jobs/taskPlanScenarioFiles.test.ts:57-59` (detail wording) — input was placement's `moved` → placement's `moved` gives `""`, and the unchanged expected wording is checked on an explicit move list — the moves came only from #7.
- `jobs/taskPlanScenarioFiles.test.ts:65-66` — task 1 `[ENTRY]`, task 2 `[APP]` → task 1 `[APP, ENTRY]`, task 2 `[]` — APP moved for task 2's src/App.tsx.
- `jobs/planAccept.test.ts:121,136,138` (events order) — title "...then the gate move..."; `toContain("plan_normalised")` and its ordering line → `not.toContain("plan_normalised")`, ordering line removed — the only `plan_normalised` was #3's move of "Whisper".
- `jobs/planAcceptSplitGoalFiles.test.ts:36,38-39` ((a) 7j7v7s) — `ok false` with "Task 1's goal names the file "src/main.tsx"..." → `ok true`, goal still names src/main.tsx — src/main.tsx is a sibling sub-task's / parent's file (#10).
- `jobs/planAcceptSplitGoalFiles.test.ts:47,50-51` ((c)) — `ok false` "goal names src/extra.ts" → `ok true` — src/extra.ts is the parent (failing task)'s file (#10).
- `jobs/planAcceptSplitGoalFiles.test.ts:54,58-59` ((d) plan mode) — goal `not.toContain("src/main.tsx")` + "goal no longer names" event → goal contains it, no such event — FR182 (3) (#11).
- `jobs/planAcceptNewScenarioFiles.test.ts:40,45,47-48` (dv17lz) — task 3 gets package.json, one `plan_files_added` "package.json added to task 3" → task 3 does not, task 1 still lists it, zero such events — package.json is task 1's file (#6).
- `jobs/planAcceptNewScenarioFiles.test.ts:53,56-57` — `added [{task 2, package.json}]`, task 2 files `["src/a.ts","package.json"]` → `added []`, `["src/a.ts"]` — package.json is task 1's file (#6).
- `jobs/taskPlanCheckedFiles.test.ts:74,79,81-82` (FR192 (2)) — task 2 gets package.json, move event, files-added event → task 2 does not, both tasks keep the scenario, no move, no add event — #3 + #5.
- `jobs/planAcceptCheckedFilesReplay.test.ts:50,56,58-59` (j39xin) — one holder (task 2) + "package.json added to task 2" → two holders (task 1 first, lists package.json), no such event — #3 + #5.

- `http/jobsPlanSharedScenario.test.ts:127-130` (M63zzz-AC3 (a)) — `[[], [S]]`, one `plan_normalised` event naming S, ordered after `plan_accepted` → `[[S], [S]]`, zero `plan_normalised` — FR170 shared-scenario move to the later task (#3). Title updated.
- `http/jobsPlanSharedScenario.test.ts:150-152` (M63zzz-AC3 (b), split) — `[[], [S]]`, one `plan_normalised` naming S → `[[S], [S]]`, zero — same move in a split. Title updated.
- `http/jobsPlanScenarioFiles.test.ts:134-140` (M63zzzg-AC3 (a)) — task 1 `[]`, task 2 holds A and B, one "moved from task 1 to task 2" event naming src/App.tsx → task 1 `[A, B]`, task 2 `[]`, zero such events — FR177 move for task 2's file (#7). Title updated.
- `http/jobsPlanScenarioFiles.test.ts:176-178` (M63zzzg-AC3 (d)) — already failing at baseline dfb634b3. `[[], [A]]` and one move event naming src/louder.ts → `[[A], []]`, zero move events — the scenario stays on the sub-task the split put it on (the failing expectation was the ownership move; it passes after the update). Title updated.
- `http/jobsSplitNoScenarios.test.ts:175` (M63zzzzv-T2 FR218 (2)) — one `plan_scenarios_moved` event "moved from task 1 to task 2" → `[]`; `:179` `[[], ["Shout at Ann"]]` → `[["Shout at Ann"], ["Shout at Ann"]]`; `:180-184` "sub-task 1 has no scenario run" (`toEqual([])`) → sub-task 1 (task 0) has a scenarios run (`length > 0`) — FR218 (2) removed sub-task 1's scenario, so it now runs it. Title/comments updated.
- `http/jobsPlanJobWideChecks.test.ts` — new case only (M63zzzzzf-AC2 split: a parent-only test file is still replaced); no existing assertion changed.
- `http/jobsSplitNewTest.test.ts:151` (M51zzn-AC1) — NOT edited; passes unchanged through the F2 fix (split job files exclude the failing task's own).
- `http/jobsPlanCheckedFiles.test.ts:96-100` (M63zzzv-AC3, j39xin) — `holders.length` 1, `added.some(includes "package.json")` true → `holders.length` 2, task 1 is the first holder (index+1 = 1) and lists package.json, `added.some(includes "package.json added to task 2")` false — FR170 shared-scenario move and its file add removed (#3 + #5). Test/describe titles updated.

No test was deleted. No corpus case label changed (FR221 gate corpus passes unchanged). No other assertion changed.

## C. Plan replay (FR179)

`planReplay.test.ts` passes: `gateLost(results, accepted)` is `[]` — no previously accepted id is refused. Score line: `accepted 40 of 180, 135 context incomplete`.
