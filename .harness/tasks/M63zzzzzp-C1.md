TASK M63zzzzzp-C1   (tier: Mid, model sonnet, reason ORDINARY_IMPLEMENTATION; correction for review cycle 1 finding F1)

Read first: .harness/tasks/_M63zzzzzp-rules.txt (session rules, test groups). All of them apply.

Goal:
Correct review finding F1 in `.harness/reviews/M63zzzzzp-cycle1.md` (read the F1 section in full): `carryClashMemory` in server/src/jobs/jobs.ts must carry clash memory and the once-per-task mark only from the task being re-locked itself or from the task a split sub-task was made from (its split parent), never from an unrelated other task of the same job that happens to have locked a test at the same path. Otherwise memory starts empty. Built red -> green -> refactor.

Relevant Requirements:
FR232 (A3) in .harness/requirements.md lines 4733-4736: "When a split (or any re-lock) gives the task, or a sub-task made from it, a new locked red test at the same path ... the clash memory and the once-per-task mark move to the new hash and the new task instead of starting empty. A test with a different shape starts empty as today."

Current code (read it; do not trust this summary):
- server/src/jobs/jobs.ts ~4170 `carryClashMemory`: `const before = [...ctx.redTests].reverse().find(([other, test]) => other !== task && test.path === locked.path);` -- picks ANY other task. ctx.redTests / ctx.clashMemory / ctx.scenarioClashes are not cleared when a task completes.
- Called at ~4058, in the red stage when red holds, before `ctx.redTests.set(task, redTest)`.
- Split at ~3220-3236: `job.task_splits.push({ at, task: index, original: task, into }); job.plan!.tasks.splice(index, 1, ...into); into.forEach(... ctx.ladders.set(sub, ...))`. The parent's ctx.redTests entry is not deleted there.
- RunContext type ~603; constructed ~2915 (`redTests: new Map(), clashMemory: new Map(), ...`).

Required behaviour:
1. Record the split relation in RunContext, e.g. a new field `splitParents: Map<PlannedTask, PlannedTask>` (sub-task -> original), initialised in the RunContext construction at ~2915 and filled at the split (~3228) for every sub-task in `into`. (Any equivalent that identifies the split parent of `task` is fine; the job.task_splits `original`/`into` entry is another valid source.)
2. In carryClashMemory, the only candidate sources are: (a) `task` itself, if ctx.redTests has an entry for `task` at the same path (a re-lock of the same task), and (b) the split parent of `task`, if ctx.redTests has an entry for the parent at the same path. Prefer (a), then (b). No other task is a source. If there is no candidate, or the shape differs (sameTestShape unchanged), return without touching memory or marks (start empty as today).
   - For (a) the memory is re-keyed to the new sha256 keeping only learned halves (scenariosRun, unitPassScenariosFail, unitFailScenariosPass), the same as for (b); the mark simply stays on the task.
   - For (b) move memory and mark from parent to task exactly as the current code does from `before[0]`.
3. Update the doc comment above carryClashMemory to say "the task's own or its split parent's previously locked test".
Do not change sameTestShape, clashMemoryFor, recordClashRun, the send-back, any texts, prompts or schemas.

Acceptance Criteria:
- F1 corrected: a later, independent task of the same job (not a split sub-task of the earlier task) that locks a same-shape test at the same path starts with no clash memory and no once-per-task mark; the earlier task keeps its own mark.
- M63zzzzzp-AC2 still holds: the three existing AC2 cases at the end of server/src/http/jobsRedScenariosClashWorkerRuns.test.ts (~lines 452, 482, 493) pass unchanged.

Tests (add to server/src/http/jobsRedScenariosClashWorkerRuns.test.ts, reusing its harness; do not change any existing case or expect line):
- New case: a job plan with two planned tasks (not a split), both with test_file at the same path (e.g. src/App.test.tsx) and same-shape tests (same import lines, same `App(` / `<App` calls). Task 1 leaves a half behind (e.g. a failed green check or worker runs on one tree giving unitPassScenariosFail) and then finishes/moves on without the clash firing; task 2 locks its same-shape red test, then produces only the OTHER half on one tree (unit fail + task scenarios pass, an ordinary "fix your code" state). Assert NO red_test_scenarios_clash event for task 2 from that one half (task 2 started with empty memory). If the harness cannot drive two tasks naturally, the minimal faithful alternative is fine, but it must go through the real job runner, not by calling carryClashMemory directly. If the mark case can be asserted cheaply (task 1 had a clash, task 2 can still have its own clash once both halves appear on task 2), add it; otherwise say why not.
- Show the new case failing before the jobs.ts change (red evidence: test name and failing assertion), then passing after.

Relevant Files:
- server/src/jobs/jobs.ts (carryClashMemory ~4170, red lock ~4056-4060, split ~3220-3236, RunContext ~603, construction ~2915)
- server/src/http/jobsRedScenariosClashWorkerRuns.test.ts
- server/src/http/jobsSplitNewTest.test.ts, jobsSplitReset.test.ts (read only; must keep passing)

Files Allowed To Change:
- server/src/jobs/jobs.ts
- server/src/http/jobsRedScenariosClashWorkerRuns.test.ts

Constraints:
- Follow existing repository patterns. Do not change unrelated behaviour. No new dependencies. Do not weaken tests; no existing expect line changes (if one must change, STOP and return BLOCKED naming it). Prompts and schemas unchanged. Never commit; the orchestrator commits.

Tests:
cd /Users/ryankenny/Projects/CodingHarnessv2/server && bun test src/http/jobsRedScenariosClashWorkerRuns.test.ts src/http/jobsRedScenariosClash.test.ts src/http/jobsSplitNewTest.test.ts src/http/jobsSplitReplay04.test.ts src/http/jobsSplitReset.test.ts
cd /Users/ryankenny/Projects/CodingHarnessv2/server && bun test src/jobs/planReplay.test.ts src/jobs/redReplay.test.ts
cd /Users/ryankenny/Projects/CodingHarnessv2/server && bun run typecheck

Return:
- Summary
- Files changed
- Tests run (commands, verbatim bun summary lines)
- Test result
- Red evidence (new case failing before the change)
- Interpretations made
- Unresolved issues
