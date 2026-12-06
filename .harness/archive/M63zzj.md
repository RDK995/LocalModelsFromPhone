## M63zzj — A "new" scenario that passes before the work on the last step-definition attempt is relabelled "keeps working" through the mislabel send-back instead of the job going stuck, and an approved "new" scenario that only expects the project's own typecheck, build or lint command to succeed is relabelled before any step code is written when that command already passes

Status: DONE

### Outcome

FR156 (AC154). Fix loop round 3's fix (FR137 step 4). Run 2026-11-08T02-16-06-446Z-xf39d4, diagnosis `.harness/evidence/e2e/2026-11-08T02-16-06-446Z-xf39d4/diagnosis.md`, its proposed fix parts 1-2 (fix_kind "code"; no prompt change). Agreement: FR137 standing OK (owner, 2026-11-06: "Fully on its own (Recommended)"). App code. Cause: job 450a6b80 ("Create React app with header, input, and submit button") went stuck at the red gate on the attempt limit: its scenario "Project typechecks successfully with static layout" was labelled new, but the untouched starter already passes `tsc --noEmit`, so it can never fail before the work; attempts 1-3 never reached the red gate (two typecheck failures, one step-definition review fail) and attempt 4, the last, was the only red-gate run (the other new scenario failed properly, this one passed); the FR67 mislabel path needs the same sign on two red-gate runs in a row (`lastSigns`), which could not form. Signals: none (one subsystem, the server jobs module C16: server/src/jobs/jobs.ts step-definition attempt loop beside the `lastSigns` mislabel streak and the M63zzi repeated-Given stop (~line 1747-2185), sendBackMislabelled (~line 2186), settledKeepsWorking / applySettledLabels / SETTLED_LABEL_WHY (~line 224-246), the start of the step-definition stage after approval; the project commands from server/src/jobs/projects.ts; tests beside server/src/http/jobsMislabelSendBack.test.ts and server/src/http/jobsSettledLabels.test.ts (or a new jobs API test file); 1-2 production files; 2 worker tasks; one outcome: a "new" check that already passes no longer wastes the job). Part 1: when the final attempt's red-gate run (attempt === MAX_STEP_DEFINITION_ATTEMPTS, not a rewrite) has mislabel signs that are all new_passed, no keeps_working_failed sign, no non-crash given_when_error and no no-assertion finding, and every other new scenario failed properly, the job takes sendBackMislabelled for those scenarios (before the FR131 untestable send-back and the stuck branch), with a reason saying the scenario passed before the work on the last red-gate run; it counts toward MAX_MISLABEL_SEND_BACKS (at the cap, stuck as today); earlier attempts keep the two-in-a-row rule. Part 2: before the step definitions are first requested for approved checks (not a rewrite), a new scenario whose When names typecheck / type check, build or lint and whose Thens only expect success (succeeds, passes, exits with a success code, no errors) has that project command (commands.typecheck / build / lint) run once on the untouched job worktree; if it passes, the scenario is set to keeps_working in the approved checks in code with a job event naming it and SETTLED_LABEL_WHY in the owner's note; if that would leave no new scenario, the mislabel send-back is taken instead (within the cap); a failing, unrunnable or missing command leaves the label. Unchanged: the two-in-a-row rule for earlier attempts, the attempt count, every check and hint, the reply formats, the runner, the FR131 single send-back limit, the mislabel cap. Recon (planning): no existing test ends its last attempt with only a new_passed sign (jobsMislabelSendBack.test.ts 'a mislabel sign followed by a different result' ends on a keeps_working_failed sign; jobsStepFileChecks.test.ts gate failures are unmatched steps), so part 1 changes no existing expect line; if building finds one, that is a FR137 stop. No existing expect line may change. Built red, green, refactor. Focused tests and server typecheck only (`cd server && bun run typecheck`; owner 2026-10-18); no full suite. The owner's real server (127.0.0.1:7789) is not touched, and the fix-loop driver is not started. No live run in this milestone: the loop's next run of e2e-front-end-screen is the proof.

Owns: FR156. Traces to: FR156, AC154, FR155, FR131, FR67, FR137.

### Architecture

C16

### As-Built

.harness/as-built/M63zzj.md — RECORDED; 5 of 12 files attributed, C16, 2 edges (1 production, 1 test-only); no claim mismatches

### Acceptance Criteria

- [x] **M63zzj-AC1**: Through the job API with a scripted model (as the existing jobsMislabelSendBack tests), step-definition attempts 1-3 failing before the red gate and attempt 4's red-gate run failing one new scenario properly while another new scenario passes lead to a mislabel send-back naming the passing scenario with a reason saying it passed before the work on the last red-gate run (not stuck, not the untestable send-back), and the next proposal is offered with that scenario as keeps_working and the settled-label note (AC154 (a), FR156 (1)).
- [x] **M63zzj-AC2**: Through the job API, a last-attempt new_passed sign when the job has already used MAX_MISLABEL_SEND_BACKS makes the job stuck as today; a last-attempt run that also has a keeps_working_failed sign or a non-crash given_when_error keeps today's outcome; a new_passed sign on an earlier attempt alone still needs two red-gate runs in a row (AC154 (a), FR156 (1), (3)).
- [x] **M63zzj-AC3**: Through the job API, an approved new scenario whose When runs the project's typecheck command and whose Then only expects success, on a starter project that already typechecks, is relabelled keeps_working in the approved checks with a job event naming it and SETTLED_LABEL_WHY before the first step_definitions request; the same scenario on a project whose typecheck fails keeps its label; a scenario not of that form is not checked (AC154 (b), FR156 (2)).
- [x] **M63zzj-AC4**: Through the job API, when the up-front relabelling would leave no new scenario, the job takes the mislabel send-back for it (within the cap) instead of going on (AC154 (b), FR156 (2)).
- [x] **M63zzj-AC5**: git diff of existing test files from Baseline shows no changed or removed expect line; server typecheck (`cd server && bun run typecheck`) and the milestone's focused tests (jobsMislabelSendBack.test.ts, jobsSettledLabels.test.ts, jobsUntestableSendBack.test.ts, jobsImpossibleGiven.test.ts, jobsStepFileChecks.test.ts and any new test file, in foreground groups) pass with counts recorded (AC154 (c), FR156 (3)).

### Baseline

85acd476a97524a651e92ac79966874abbb3b0ab on m63zzj-new-passed-last-try-relabel

### Evidence

Tasks:
- T0 — Archive M63zzh detail (milestones.md over 400 lines): Cheap (haiku), BOUNDED_LOW_RISK; attempt 1 PASS; 18bc0e5f; verifier: cmp exit 0, diff only M63zzh detail + Detail pointer, 3498 -> 3445 lines; .harness/evidence/M63zzj-T0-verifier.log
- T1 — Last-attempt (attempt === MAX_STEP_DEFINITION_ATTEMPTS, not a rewrite) red-gate run whose failures are all new_passed takes sendBackMislabelled (lastRun reason "passed before the work on the last red-gate run"), within MAX_MISLABEL_SEND_BACKS: Mid (sonnet), ORDINARY_IMPLEMENTATION; attempt 3 PASS; 7ea6986f; worker red by disabling the rule; verifier: 6/0 new, 34/0 existing, tsc 0; mutant rule off -> AC1 test fails; .harness/evidence/M63zzj-T1-verifier.log
- T2 — settleScenariosByCommand before the feature file / first step_definitions request (not a rewrite): new scenario with typecheck/lint When and success-only Thens, command run once via taskChecks run; pass -> keeps_working + checks_settled_by_command event with SETTLED_LABEL_WHY, none left new -> mislabel send-back within cap: Mid (sonnet), ORDINARY_IMPLEMENTATION; attempt 3 PASS; d064e2a6; no pre-implementation red captured; verifier: 8/0 new, 40/0 existing, tsc 0; mutant call off -> AC3 relabel and AC4 tests fail; .harness/evidence/M63zzj-T2-verifier.log

Per criterion:
- M63zzj-AC1: server/src/http/jobsLastAttemptMislabel.test.ts 'M63zzj-AC1 attempts 1-3 fail before the red gate ...' (killed by disabling the T1 rule); T1 7ea6986f; .harness/evidence/M63zzj-T1-verifier.log
- M63zzj-AC2: server/src/http/jobsLastAttemptMislabel.test.ts 'M63zzj-AC2' tests: (i) cap used -> stuck; (ii) keeps_working_failed and (iii) non-crash given_when_error keep today's stuck outcome; (iv) earlier-attempt sign alone still needs two in a row; T1 7ea6986f; .harness/evidence/M63zzj-T1-verifier.log
- M63zzj-AC3: server/src/http/jobsSettledByCommand.test.ts 'M63zzj-AC3' tests (relabel + event before feature_written and the first step_definitions request carries @keeps_working; failing typecheck keeps new; unrunnable command keeps new; scenario not of the form not run); server/src/jobs/settledCommandScenarios.test.ts; T2 d064e2a6; .harness/evidence/M63zzj-T2-verifier.log
- M63zzj-AC4: server/src/http/jobsSettledByCommand.test.ts 'M63zzj-AC4 ...' (checks_sent_back new_passed, no feature_written, 0 step_definitions calls, next proposal carries the reason); T2 d064e2a6; .harness/evidence/M63zzj-T2-verifier.log
- M63zzj-AC5: git diff 85acd476 -- 'server/**/*.test.ts' changes no tracked test file (only new files); typecheck 0; new 6/0 and 8/0; the six existing focused files 40/0 (T2 verifier)

### Validation

- Milestone validation for the reviewer (run once): cd server && bun test src/http/jobsLastAttemptMislabel.test.ts src/http/jobsSettledByCommand.test.ts src/jobs/settledCommandScenarios.test.ts && bun test src/http/jobsMislabelSendBack.test.ts src/http/jobsSettledLabels.test.ts src/http/jobsUntestableSendBack.test.ts && bun test src/http/jobsImpossibleGiven.test.ts src/http/jobsStepFileChecks.test.ts && bun run typecheck; and git diff 85acd476 -- '*.test.ts' (no changed or removed expect line). Focused tests only (owner 2026-10-18); no full suite.
- Task verifiers: T0 cmp 0; T1 6/0, 34/0, tsc 0; T2 8/0, 40/0, tsc 0.

### Review

- Cycle 1: PASS — tier Mid (sonnet), reason MID_ROUTED_TASK_IN_DIFF, diff 85acd476..10fdfcb9; AC1-AC5 all PASS; findings 0 BLOCKER, 0 IMPORTANT, 0 OPTIONAL; focused tests 14/0, 18/0, 16/0, typecheck clean; existing test files unchanged (only added files); no report written (PASS)

### Review Cycles

0

### Follow-ups

- Planned 2026-11-08 from fix loop round 3 (FR137 step 4), run 2026-11-08T02-16-06-446Z-xf39d4, diagnosis fix_kind "code"; agreement FR137 standing OK (owner, 2026-11-06: "Fully on its own (Recommended)"). 5 criteria; signals none; one outcome.
- milestones.md is over 400 lines: archive older settled detail as T0 at the start of this milestone, as M63zzi T0 did.
- Next after DONE: the same test feature e2e-front-end-screen runs again per routine (5); not by this milestone.
- ProjectCommands has no build command, so FR156 part 2 settles typecheck and lint scenarios only; a "build" scenario counts as no command configured and keeps its label (T2 worker). Reviewer to judge against FR156 (2).
- SETTLED_LABEL_WHY for an up-front relabel with new scenarios left is carried in the checks_settled_by_command event detail (the job goes on, so there is no owner send-back note); in the AC4 send-back the reason names the typecheck pass (T2 worker).
- At the mislabel cap a last-attempt new_passed sign falls through to today's path (stuck with failing_check scenario_proposal via the untestable send-back path); the AC2 (i) test asserts stuck, send-back count and proposal count, not failing_check, and passes with the T1 rule disabled (it guards unchanged behaviour).
- milestones.md is still ~3445 lines after T0 archived M63zzh; a larger archiving pass is due (not this milestone's scope).

