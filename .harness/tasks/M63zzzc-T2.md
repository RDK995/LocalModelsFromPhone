TASK

Tier: Mid (sonnet). Routing: reason_code ORDINARY_IMPLEMENTATION — wiring two existing pure helpers into the job plan and split paths, with a job-API test that must build a TypeScript kit project and fake model replies (not clearly bounded for Cheap: the test harness setup must be learned from existing API tests).

Goal:
Wire the helpers from `server/src/jobs/taskPlanPlaceholder.ts` (committed in T1: `setPlaceholderTestFiles`, `addTsconfigForTsx`, `testFileSetDetail`, `tsconfigAddedDetail`) into `server/src/jobs/jobs.ts` right after `gateSharedScenariosLate` at BOTH places, and add a NEW job-API test `server/src/http/jobsPlanPlaceholderTsconfig.test.ts`. Red first (write the API test, see it fail), then green, then refactor.

Relevant Requirements:
FR173 (1)-(3) in .harness/requirements.md (lines 2676-2706); AC172 (c), (d) (lines 4078-4087).

Where to wire (verbatim today):
1. Accepted plan, `planTasks(job, worktree, stuck)` (jobs.ts ~line 2792):
```
        if (accepted) {
          const gated = gateSharedScenariosLate(accepted.tasks);
          job.plan = { at, tasks: gated.tasks };
          job.events.push({ at, kind: "plan_accepted", detail: `${accepted.tasks.length} task(s)` });
          if (gated.moved.length > 0) job.events.push({ at, kind: "plan_normalised", detail: movedDetail(gated.moved) });
```
2. Accepted split, `splitTask(job, index, worktree, failure)` (jobs.ts ~line 3134):
```
      if (into) {
        const gated = gateSharedScenariosLate(into);
        into = gated.tasks;
        if (gated.moved.length > 0) job.events.push({ at: now(), kind: "plan_normalised", detail: movedDetail(gated.moved) });
      }
```
In both: take the gated tasks, pass them through `setPlaceholderTestFiles`, then `addTsconfigForTsx(<that>, worktree)`; use the result as the plan tasks / `into`. Push `{ kind: "plan_test_file_set", detail: testFileSetDetail(changed) }` only when `changed.length > 0`, and `{ kind: "plan_tsconfig_added", detail: tsconfigAddedDetail(added) }` only when `added.length > 0`, AFTER the existing plan_normalised push (existing event order otherwise unchanged; use the same `at`/`now()` style as the surrounding code). Do not touch `plan_normalised`, `validatePlan`, any prompt, the file limit, kit files or the ladder. A small shared private helper in jobs.ts for the two sites is fine.

Acceptance Criteria:
- Through the job API on a TypeScript kit project (created with `createProject` the way existing http tests do — the TypeScript kit's tsconfig.json has lib ["ES2022"] and no jsx), an accepted job plan whose task has files ["src/main.tsx"] (or ["index.html","src/main.tsx"] — first non-test file decides the name; use ["src/main.tsx"] for the main case) and test_file "kit-placeholder.test.ts" comes out (in the job's stored plan) with test_file "src/main.test.tsx", unit_test_command "bun test src/main.test.tsx", and "tsconfig.json" in files; the job's events contain exactly one plan_test_file_set and exactly one plan_tsconfig_added, and no plan_normalised event (the plan has no shared scenario to move).
- Same for an accepted split: drive a job so a task fails and is split (copy the approach in server/src/http/jobsSplitNewTest.test.ts, which already forces a split with faked model replies), with the split reply's sub-task naming test_file "kit-placeholder.test.ts" and files ["src/main.tsx"]; the split's resulting task comes out with test_file "src/main.test.tsx", unit_test_command "bun test src/main.test.tsx" and "tsconfig.json" in files, with one plan_test_file_set and one plan_tsconfig_added event from the split and no plan_normalised event from these changes. If the plan step's task in the split test also triggers these events, count the split's events separately (e.g. compare event counts before/after the split, or make the initial plan's task not need them) and state how in a comment.
- No existing test file is edited. Existing tests that exercise these paths still pass unchanged (see Tests).

Relevant Files:
- server/src/jobs/jobs.ts (planTasks ~2715, splitTask ~3068, movedDetail ~67)
- server/src/jobs/taskPlanPlaceholder.ts (helpers)
- server/src/http/jobsSplitNewTest.test.ts (189 lines: fake Ollama, createServer, createProject, forcing a split)
- server/src/http/jobsReactTsconfig.test.ts (158 lines)
- server/src/http/jobsPlanSharedScenario.test.ts (kit project with src/main.tsx task; counts plan_normalised events)
- kits/typescript/tsconfig.json

Files Allowed To Change:
- server/src/jobs/jobs.ts
- server/src/http/jobsPlanPlaceholderTsconfig.test.ts (new)

Constraints:
- Follow existing repository patterns. Do not change unrelated behaviour. No new dependencies. Do not weaken tests.
- No existing test file may be edited, and no existing expect line may change. If an existing test now fails because of this change, do NOT edit it: stop and report it under Unresolved Issues with the test name, the failing expect and why (return BLOCKED).
- The whole server suite exceeds shell limits: never run plain `bun test`. Run only the commands under Tests, in the foreground, at most ~8 files per command. No background commands, no polling loops, no sleep.
- Never git stash, reset, restore, checkout -- or clean. Do not commit. Leave other uncommitted files in the tree alone (.harness/evidence/, reports/, research_notes/, server/scripts/e2e-runner-package.test.ts are not yours).
- Never contact or restart the real server at 127.0.0.1:7789; never use launchctl. Tests use their own in-process server.
- Never copy tokens into any file or output.

Tests:
cd /Users/ryankenny/Projects/CodingHarnessv2/server && bun test src/http/jobsPlanPlaceholderTsconfig.test.ts src/jobs/taskPlanPlaceholder.test.ts src/http/jobsPlanSharedScenario.test.ts src/http/jobsPlanRedGreen.test.ts src/http/jobsSplitNewTest.test.ts src/http/jobsReactTsconfig.test.ts src/jobs/taskPlan.test.ts src/jobs/taskPlanSharedScenario.test.ts && bun run typecheck

Return:
- Summary
- Files changed
- Tests run
- Test result
- Unresolved issues
