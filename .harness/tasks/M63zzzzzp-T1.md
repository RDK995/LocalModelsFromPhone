TASK M63zzzzzp-T1   (tier: Top, model opus, reason CROSS_CUTTING)

Read first: .harness/tasks/_M63zzzzzp-rules.txt (session rules, test groups).

Goal:
FR232 A1 + A2. The FR200 (2) scenarios-clash guard also learns from the worker's own check runs (worker_command records) in the green stage, pairing a unit run and a scenarios run only on an unchanged tree, and when both halves are known sends the task back to red before the next model turn, inside the attempt. Built red -> green -> refactor with a new test file.

Relevant Requirements:
FR232 (A1, A2) and AC231 in .harness/requirements.md (grep -n 'FR232' / 'AC231'; read the full FR232 bullet). Milestone M63zzzzzp ### Outcome in .harness/milestones.md (grep -n '^## M63zzzzzp'). Background: .harness/evidence/e2e/2026-11-14T16-55-37-230Z-1kpuy1/diagnosis.md and that run's job record for job 2 c7a8f625 task 1.

Exact behaviour (server/src/jobs/jobs.ts):
A1. In the green stage at the worker check-action handler (the `parsed.action.action === "check"` branch, where `job.checks.push({ ... check: "worker_command", ...result.ran })` is at ~3910), when redTest is set (a locked red test exists for the task) and the command actually ran, classify the run:
  - unit: the run's command equals task.unit_test_command, or the action is check "unit";
  - scenarios: the command matches `bun run scenarios --name ^<name>$` for one of the task's scenarios (task.scenarios), or the action is check "scenarios";
  - anything else: ignored.
  Record it in ctx.clashMemory's entry for the task (same entry, same sha256-of-locked-test validity rule as scenariosClash today) together with a tree-state counter. The counter (a per-task or per-run number kept in RunContext) moves on by every applied edit (any worker action that changed files: edit/write/delete etc.), every worktree reset (resetJobWorktree), and every package install/restore. Pair a unit run and a scenarios run only when they carry the same counter value:
    unit fail + every task scenario passing (on that counter) sets unitFailScenariosPass = first line of the unit output;
    unit pass + a scenario fail sets unitPassScenariosFail = first line of the scenarios output (first output line, as now).
  A scenarios run covering only one of several task scenarios counts as "all pass" only once every task scenario has a passing run on the same counter; a single failing scenario run is enough for the "scenario fail" half.
  The refactor stage's worker_command push (~4284) is unchanged.
A2. Factor the existing clash send-back block (~4022-4033: red_test_scenarios_clash event with reject("scenarios-clash", ...), unlockRedTest, resetJobWorktree, rmSync of the test file, ctx.redTests.delete, ctx.clashMemory.delete, redTest = null, stage = "red", feedback = ruleFeedback("scenarios-clash", ...)) into ONE private method. Call it (a) from the green-check path exactly as today, and (b) from the worker-run path when a worker run completes both halves — before the next model turn, using no attempt, honouring ctx.scenarioClashes once-per-task (a second clash in the task takes today's path, i.e. no send-back), with the same event kind and the same "scenarios-clash" feedback quoting both first failure lines. A green-check half plus a worker-run half (in either order, same tree counter, i.e. no applied edit between) must also fire. Keep existing scenariosClash behaviour for green checks intact (its extra scenarios run on unit-fail is fine); green checks should also stamp/compare the tree counter so they pair with worker runs only on an unchanged tree.
Unchanged: every prompt and schema, FR200 (2) texts and once-per-task rule, FR201 isolationClash, refactor stage, single jobs logic, turn cap rules.

Acceptance Criteria (M63zzzzzp-AC1):
- A replay of run 2026-11-14T16-55-37-230Z-1kpuy1 job 2 task 1 (locked red test; worker check runs on one unchanged tree showing the scenario passing and the unit test failing, then the unit test passing and the scenario failing) sends the task back to red before the next model turn with one red_test_scenarios_clash event and the "scenarios-clash" feedback quoting both first failure lines, without using up the turn cap;
- a green-check half plus a worker-run half also fires;
- two runs with an applied edit between them do not pair;
- a second clash in the task takes today's path.

Tests (new file server/src/http/jobsRedScenariosClashWorkerRuns.test.ts):
Model the harness on server/src/http/jobsRedScenariosClash.test.ts (how it builds a project, a locked red test, scripted worker replies, scenarios, and inspects job.events / feedback / job.checks) and server/src/http/jobsWorkerActions.test.ts (worker check actions). Scripted worker: red writes the locked test; green: render-shaped edit, check scenarios (pass), check unit (fail), revert edit (an edit -> counter moves, so then:) ... design the script so that on one unchanged tree the halves are: scenarios pass + unit fail, and unit pass + scenario fail (as the job record shows; you may use command actions `bun run scenarios --name ^<name>$` and the unit_test_command, and check actions). Assert: task back to red inside the attempt (stage red / red feedback next turn), exactly one red_test_scenarios_clash event, feedback contains both first failure lines, attempt count not used up and turn cap not hit. Separate cases: green-check half + worker-run half fires; an applied edit between two runs -> no pair, no event; a second clash in the same task -> no second send-back. No plan-reply or red-test fixtures added: the test scripts the worker replies itself.

Relevant Files:
- server/src/jobs/jobs.ts (RunContext ~561; ctx init ~2869; green worker check ~3883-3911; green check + clash ~4005-4050; scenariosClash ~4088-4128; refactor worker_command ~4284; resetJobWorktree call sites; package install/restore paths)
- server/src/http/jobsRedScenariosClash.test.ts, server/src/http/jobsWorkerActions.test.ts (must keep passing; do not change their expect lines)

Files Allowed To Change:
- server/src/jobs/jobs.ts
- server/src/http/jobsRedScenariosClashWorkerRuns.test.ts (new)

Constraints:
- Follow existing repository patterns. Do not change unrelated behaviour. No new dependencies. Do not weaken tests. All session rules apply. Do not do FR232 A3 (same-shape re-lock, task T2) or B1/B2 (task T3).

Tests:
cd /Users/ryankenny/Projects/CodingHarnessv2/server && bun test src/http/jobsRedScenariosClashWorkerRuns.test.ts src/http/jobsRedScenariosClash.test.ts src/http/jobsRedSendBack.test.ts src/jobs/redRules.test.ts src/http/jobsRedGreen.test.ts src/http/jobsWorkerActions.test.ts src/http/jobsTurnCapFinish.test.ts
cd /Users/ryankenny/Projects/CodingHarnessv2/server && bun test src/jobs/planReplay.test.ts src/jobs/redReplay.test.ts
cd /Users/ryankenny/Projects/CodingHarnessv2/server && bun run typecheck

Return:
- Summary
- Files changed
- Tests run (commands, verbatim bun summary lines)
- Test result
- Red evidence (the new tests failing before the change: the failing test names)
- Unresolved issues
