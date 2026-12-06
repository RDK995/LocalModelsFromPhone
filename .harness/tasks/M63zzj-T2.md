TASK

Tier: Mid (sonnet). Routing: reason_code ORDINARY_IMPLEMENTATION - a new pre-step in the job's step-definition stage that runs an existing project command once and adjusts approved labels through existing settled-label helpers, with job-API tests in the existing scripted-model style.

Goal:
FR156 part 2 (milestone M63zzj, criteria AC3, AC4), in server/src/jobs/jobs.ts (and, only if a small pure helper belongs in its own module, a new server/src/jobs/settledCommandScenarios.ts with its unit test).
Before the step definitions are FIRST requested for approved checks (the first step_definitions request of a proposal round; not a rewrite round), look at each approved scenario labelled new. If its When step names the project's typecheck ("typecheck" / "type check" / "type-check"), build or lint command, and every Then step only expects success (wording such as succeeds, passes, exits with a success / zero code, no errors / reports no errors), run that project command (the project's commands.typecheck / commands.build / commands.lint, as server/src/jobs/projects.ts exposes them and as the job already runs them elsewhere — find and reuse that runner) ONCE on the untouched job worktree, before any step code is written. If it passes (exit 0), set the scenario to keeps_working in the approved checks in code, using the existing settled-label marking (settledKeepsWorking / applySettledLabels / SETTLED_LABEL_WHY in jobs.ts ~line 224-246) so the owner's note carries SETTLED_LABEL_WHY, and add a job event naming the scenario (event type in the style of existing job events, e.g. `checks_settled_by_command`, carrying the scenario name and the command). If relabelling would leave NO new scenario in the approved checks, do not relabel; instead take the existing FR67 mislabel send-back (sendBackMislabelled) for those scenarios, within MAX_MISLABEL_SEND_BACKS (at the cap, behave as today: leave the label and go on). A failing, unrunnable (spawn error / timeout) or missing (no command configured) command leaves the label unchanged. A scenario not of that form is not checked (no command is run for it).
Unchanged: the two-in-a-row rule, the last-attempt rule added in T1, the attempt count, every check and hint, the reply formats, the runner, the FR131 single send-back limit, the mislabel cap. No prompt changes.

Context from earlier task T1 (same milestone, committed 7ea6986f on this branch): in the red-gate-failure branch of the step-definition attempt loop, a last-attempt (attempt === MAX_STEP_DEFINITION_ATTEMPTS && !rewrite) run whose gate.failures are all kind `passed` takes sendBackMislabelled with a new optional `lastRun` flag in `found` (reason `Scenario "X" passed before the work on the last red-gate run, so it is not new.`), guarded by sendBacksUsed(job) < MAX_MISLABEL_SEND_BACKS. Do not alter it. Tests in server/src/http/jobsLastAttemptMislabel.test.ts show how to script the model and read job events / labels.

Relevant Requirements:
.harness/requirements.md line 2128 (FR156) and lines 3379-3387 (AC154 (b), (c)). Milestone entry .harness/milestones.md `## M63zzj` Outcome "Part 2" and "Unchanged". Diagnosis: .harness/evidence/e2e/2026-11-08T02-16-06-446Z-xf39d4/diagnosis.md (scenario "Project typechecks successfully with static layout": When the project's typecheck command runs, Then it succeeds; the untouched starter already passes tsc --noEmit).
No existing expect line may change. If an existing test's assertions would have to change (e.g. an existing test approves a new typecheck-success scenario on a project whose typecheck passes), STOP and return FAIL naming the test and assertion.

Acceptance Criteria:
- M63zzj-AC3: Through the job API, an approved new scenario whose When runs the project's typecheck command and whose Then only expects success, on a starter project that already typechecks (a test project whose commands.typecheck exits 0, e.g. a trivial command), is relabelled keeps_working in the approved checks with a job event naming it and SETTLED_LABEL_WHY in the owner's note, BEFORE the first step_definitions request (assert the order: the event/label is in place when the scripted model receives the first step_definitions request, and the request reflects the keeps_working label); the same scenario on a project whose typecheck fails (exit non-zero) keeps its label; a scenario not of that form (e.g. a When that renders a component, or a Then expecting specific output) is not checked (its command is not run - assert e.g. via a command that would pass but the label stays new and no event). Name tests "M63zzj-AC3 ...".
- M63zzj-AC4: Through the job API, when the up-front relabelling would leave no new scenario (the only new scenario is the typecheck-success one on a passing project), the job takes the mislabel send-back for it (within the cap) instead of going on to step definitions; the next proposal request carries the reason. Name it "M63zzj-AC4 ...".
Put the new tests in a NEW file server/src/http/jobsSettledByCommand.test.ts reusing the fixtures/helpers style of jobsLastAttemptMislabel.test.ts / jobsMislabelSendBack.test.ts.

Red-Green-Refactor: write the tests FIRST, run them and record the failing counts and messages (red), then implement (green), then tidy.

Relevant Files:
- server/src/jobs/jobs.ts, server/src/jobs/projects.ts
- server/src/http/jobsLastAttemptMislabel.test.ts, server/src/http/jobsMislabelSendBack.test.ts, server/src/http/jobsSettledLabels.test.ts (patterns to copy)

Files Allowed To Change:
- server/src/jobs/jobs.ts
- server/src/http/jobsSettledByCommand.test.ts (new)
- server/src/jobs/settledCommandScenarios.ts and server/src/jobs/settledCommandScenarios.test.ts (new, optional)

Constraints:
- Existing tests' assertions unchanged. Do not commit. Do not touch .harness except writing your log to .harness/evidence/M63zzj-T2-worker.log.
- Obey every rule in /Users/ryankenny/Projects/CodingHarnessv2/.harness/tasks/M63zzj-HARD-RULES.txt.

Tests:
cd /Users/ryankenny/Projects/CodingHarnessv2/server && bun test src/http/jobsSettledByCommand.test.ts && bun test src/http/jobsLastAttemptMislabel.test.ts src/http/jobsMislabelSendBack.test.ts src/http/jobsSettledLabels.test.ts src/http/jobsUntestableSendBack.test.ts src/http/jobsImpossibleGiven.test.ts src/http/jobsStepFileChecks.test.ts && bun run typecheck
(plus src/jobs/settledCommandScenarios.test.ts if you create it. Foreground, generous timeout.)

Return:
- Summary (where the pre-step sits, how "first request, not a rewrite" is decided, how the When/Then form is matched, how the command is run)
- Files changed
- Tests run (with pass/fail counts)
- Test result
- Red evidence
- Unresolved issues
