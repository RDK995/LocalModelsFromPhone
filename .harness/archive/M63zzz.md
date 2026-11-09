## M63zzz — A scenario the plan puts on two tasks with no file in common runs only on the later one, so an earlier task is no longer gated on files it may not touch

Status: DONE

### Outcome

FR170 (AC169). Fix loop round 3's fix (FR137 step 4), during the job-model trial. Run 2026-11-08T22-53-22-143Z-webw58, diagnosis `.harness/evidence/e2e/2026-11-08T22-53-22-143Z-webw58/diagnosis.md`, its proposed fix (fix_kind "code"; no prompt change), narrowed to tasks with no file in common. Agreement: FR137 standing OK (owner, 2026-11-06: "Fully on its own (Recommended)"). Cause: job 38c43666's plan put the scenario "Scaffold files exist and Tailwind is wired in" on task 2 (files ["index.html"]) and task 3 (src/main.tsx, src/App.tsx); validatePlan (server/src/jobs/taskPlan.ts ~line 222-228) only checks each named scenario is approved and every approved one is covered, so it allows one scenario on several tasks; planChecks (server/src/jobs/taskChecks.ts ~line 70) runs every scenario a task lists as its pass/fail gate, so task 2 failed on "the file \"src/main.tsx\" exists" every try (retry, fresh retry, split with no usable answer) and the job raised a task question the runner does not answer. Fix: a pure function in server/src/jobs/taskPlan.ts (e.g. gateSharedScenariosLate(tasks) -> { tasks, moved }) removes a scenario name from task i when a later task j also lists it and tasks i and j share no file; the last task naming a scenario always keeps it, so coverage is unchanged. server/src/jobs/jobs.ts applies it to the accepted plan before job.plan is saved (~line 2789) and to an accepted split plan before it is returned (~line 3115-3120), and records one job event "plan_normalised" naming each moved scenario and the task it now runs on, only when something moved. Unchanged: validatePlan and the plan it returns, planChecks, the final full scenarios run, plans already saved on existing jobs, every prompt. Two tasks sharing a file keep a shared scenario on both: scripts/m51-live-jobs.test.ts ~line 233 has two tasks on src/greet.ts naming "Shout at Ann" and relies on task 1 being gated by it (the diagnosis's "last task only" would break it). Recon (planning): src/http/jobsStop.test.ts:51-52 and src/http/jobsRestart.test.ts:53-54 plan shoutTask (src/greet.ts) and farewellTask (src/bye.ts) both naming "Shout at Ann" - disjoint files, so task 1 loses the scenario; their scripted task 1 makes the scenario pass anyway and they assert no scenarios check or plan event, so they are expected to stay green; run them. No existing expect line may change; if building finds one, that is a FR137 stop. Signals: none (2 production files, taskPlan.ts and jobs.ts; 2 worker tasks; one outcome). New tests beside the existing ones (e.g. server/src/jobs/taskPlanSharedScenario.test.ts, server/src/http/jobsPlanSharedScenario.test.ts). Built red, green, refactor. Focused tests (the new tests plus src/jobs/taskPlan.test.ts, src/jobs/taskChecks.test.ts, src/http/jobsStop.test.ts, src/http/jobsRestart.test.ts, src/http/jobsPlanThirdAttempt.test.ts in one foreground group; scripts/m51-live-jobs.test.ts in its own foreground call) and server typecheck only (owner 2026-10-18); no full suite. The owner's real server (127.0.0.1:7789) is not touched, and the fix-loop driver is not started. No live run in this milestone: the loop's next run of e2e-front-end-screen is the proof.

Owns: FR170. Traces to: FR170, AC169, FR137, FR141, FR150.

### Architecture

C16

### As-Built

.harness/as-built/M63zzz.md — RECORDED; 5 of 11 files attributed; components C16, NEW-e2e-runner-tests (context: C4); 5 edges; 1 claim mismatch: NEW-e2e-runner-tests (server/scripts/e2e-runner-package.test.ts, uncommitted, header names M63zx) observed but not claimed

### Acceptance Criteria

- [x] **M63zzz-AC1**: gateSharedScenariosLate (or its named equivalent in taskPlan.ts), given task 2 files ["index.html"] and task 3 files ["src/main.tsx", "src/App.tsx"] both naming scenario S, returns task 2 scenarios [] and task 3 scenarios ["S"] and reports S as moved to task 3; planChecks for that task 2 has no scenarios check and for task 3 still runs S (AC169 (a), FR170 (1)).
- [x] **M63zzz-AC2**: Two tasks sharing a file and both naming S both keep S with nothing moved; a plan with no shared scenario comes back unchanged with nothing moved; every approved scenario is still named by some task after the change (AC169 (b), FR170 (1), (3)).
- [x] **M63zzz-AC3**: Through the jobs service with a stub model: an accepted job plan and an accepted split plan holding a disjoint pair that share S are saved/used with S only on the later task and exactly one plan_normalised event naming S; a plan where nothing moves records no plan_normalised event (AC169 (c), FR170 (2)).
- [x] **M63zzz-AC4**: git diff of existing test files from Baseline shows no changed or removed expect line; server typecheck (`cd server && bun run typecheck`) and the focused tests (the new tests, src/jobs/taskPlan.test.ts, src/jobs/taskChecks.test.ts, src/http/jobsStop.test.ts, src/http/jobsRestart.test.ts, src/http/jobsPlanThirdAttempt.test.ts in one foreground group; scripts/m51-live-jobs.test.ts in its own foreground call) pass with counts recorded (AC169 (d), FR170 (3)).

### Baseline

8065aa19c55a2b723f22525301dd0490615770a4 on m63zzz-shared-scenario-later-task

### Evidence

- T1 (Cheap haiku, attempt 1, PASS; commit 44cfe705): gateSharedScenariosLate in server/src/jobs/taskPlan.ts; tests server/src/jobs/taskPlanSharedScenario.test.ts. Verifier .harness/evidence/M63zzz-T1-verifier.log: taskPlanSharedScenario+taskPlan+taskChecks 71/0 exit 0, typecheck exit 0.
- T2 (Mid sonnet, attempt 3, PASS; commit a5bc2708): server/src/jobs/jobs.ts applies it to the accepted job plan and accepted split plan, one plan_normalised event only when something moved; test server/src/http/jobsPlanSharedScenario.test.ts. Verifier .harness/evidence/M63zzz-T2-verifier.log.
- M63zzz-AC1: taskPlanSharedScenario.test.ts 'AC169(a)' tests (task 2 [], task 3 [S], moved [{S,2,3}]; planChecks task 2 no scenarios check, task 3 runs ^S$).
- M63zzz-AC2: taskPlanSharedScenario.test.ts 'AC169(b)' tests (shared file keeps S on both; no-shared plan deep-equal, moved []; every named scenario still named).
- M63zzz-AC3: jobsPlanSharedScenario.test.ts 'M63zzz-AC3 (a)', '(b)', '(c)'.
- M63zzz-AC4: git diff 8065aa19 -- '*.test.ts' removes no expect line (existing test files unchanged); focused group 91/0, m51-live-jobs 22/0, typecheck exit 0.

### Validation

- `cd server && bun test src/http/jobsPlanSharedScenario.test.ts src/jobs/taskPlanSharedScenario.test.ts src/jobs/taskPlan.test.ts src/jobs/taskChecks.test.ts src/http/jobsStop.test.ts src/http/jobsRestart.test.ts src/http/jobsPlanThirdAttempt.test.ts` -> 91 pass 0 fail exit 0; `cd server && bun test scripts/m51-live-jobs.test.ts` -> 22/0 exit 0; `cd server && bun run typecheck` -> exit 0 (.harness/evidence/M63zzz-T2-verifier.log).

### Review

- Cycle 1 (2026-11-08): PASS — reviewer tier Mid, model sonnet, reason REVIEW_FLOOR; diff 8065aa19..24f595e6. AC1 PASS, AC2 PASS, AC3 PASS, AC4 PASS. Reviewer re-ran focused group 91 pass 0 fail, scripts/m51-live-jobs.test.ts 22/0, typecheck clean; no existing test file modified since Baseline. Findings 0/0/0. No report file (PASS).

### Review Cycles

0

### Follow-ups

- Planned 2026-11-08 from fix loop round 3 (FR137 step 4, job-model trial), run 2026-11-08T22-53-22-143Z-webw58, diagnosis fix_kind "code"; agreement FR137 standing OK (owner, 2026-11-06: "Fully on its own (Recommended)"). 4 criteria; signals none; one outcome.
- Not in this milestone (would change an existing test's assertions): moving a shared scenario off an earlier task that shares a file with the later one (scripts/m51-live-jobs.test.ts ~line 233 relies on task 1 being gated by its shared scenario); normalising inside validatePlan (its tests expect plans back as given).
- Next after DONE: the same test feature e2e-front-end-screen runs again under the job-model trial; not by this milestone.
- gateSharedScenariosLate compares files after stripping a leading './' (existing stripDotSlash); no test covers that normalisation (verifier note, T1).
- .harness/milestones.md is ~3800 lines, past the ~400-line archiving threshold; archiving settled milestones was not done in this phase.
