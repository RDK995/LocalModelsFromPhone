## M63zzzzzzq — A feature check that says a file does not contain some text is turned down at planning when a later job building on it changes that file, and a later job whose final scenarios fail only on such an earlier check pauses for a re-plan instead of "try again"

Status: DONE

### Outcome

FR254 (AC253). Fix loop round 10's fix (FR137 steps 3 and 4). Run 2026-11-18T06-10-34-812Z-p4x11z, diagnosis `.harness/evidence/e2e/2026-11-18T06-10-34-812Z-p4x11z/diagnosis.md`, all three parts of the proposed fix as this one milestone (fix_kind "code"; no prompt change). Agreement: FR137 standing OK (owner, 2026-11-06: "Fully on its own (Recommended)"). FR150's standing rule applies. What failed: feature e2e-front-end-screen, job 3 of 4 "Wire submit to show a confirmation message" (builds_on [2]) stuck at final_scenarios (`bun run scenarios`): 5 of 6 scenarios passed; the failing one was job 2's (86801f1d) frozen check "Form elements are present without any submit handler logic" in features/job-86801f1d-da41-4ff7-b9aa-72ab9397125c.feature, `Then the file "src/App.tsx" does not contain "onSubmit"` / `"onClick"`; job 3's request ("In src/App.tsx, add a state variable so that when the Submit button is clicked ...") had to add that handler. Real server idle. Cause in code: validateFeatureChecks (server/src/jobs/featurePlan.ts ~270) and keepValidChecks (~337) check job numbers, per-job counts, unique names and FR66 form only, never a check against what later jobs in the plan change; the feature_checks answer was accepted on attempt 3 (feature.json job_list.checks). Fix: (1) in validateFeatureChecks and keepValidChecks, a check of job N with a Then step `the file {string} does not contain {string}` or `the file {string} does not exist` (menu and library forms) is refused when a later job M builds on N directly or through a chain of builds_on and M's title or request names the path; reason `check "<name>" of job N says <path> does not contain "<text>", but job M builds on job N and changes <path>; an earlier job's check cannot forbid what a later job adds` (or `does not exist`); keepValidChecks reports that job missing and keeps the others; replan / fixup modes apply the rule to the asked-for jobs against later jobs of the whole list. (2) safety net: when a feature job's final_scenarios fails and every failing step is an "is absent" file step from an earlier job's frozen feature file on a file the current job's tasks were allowed to change, the job ends with a plain planning-clash reason (earlier job's check, step, file) and the feature pauses with "try_again" left out of pause_choices and "replan" suggested; any other failure keeps today's path and choices (pauseChoices in server/src/jobs/featureJobs.ts unchanged for other reasons). (3) tests: two-job plan refused naming both jobs and src/App.tsx; same plan without job 2 accepted; non-building or non-naming later job leaves the check accepted; keepValidChecks keeps other jobs' checks; this run's accepted checks answer with its four-job list refused naming job 2, job 3 and src/App.tsx; final_scenarios planning-clash pause without try_again, other failures unchanged. Existing test assertions: none to change (no existing test or gate-corpus checks/plan case holds a "does not contain" / "does not exist" file check; the pause change applies only to the new reason). No known-good reply is out of date (none of the three saved checks replies has an "is absent" file step; no step's format or order changes).

Owns: FR254. Traces to: FR254, AC253, FR112, FR116, FR66, FR137, FR150. Depends on: M63zzzzzzp.

### Architecture

C16

### As-Built

.harness/as-built/M63zzzzzzq.md — RECORDED: C16, C9 observed; 12 of 122 files attributed; 5 edges (test-only); 1 claim mismatch (C9 via labels.json fixture not claimed)

### Acceptance Criteria

- [x] **M63zzzzzzq-AC1**: Later-job clash refused at planning: validateFeatureChecks refuses a two-job plan where job 1 has `the file "src/App.tsx" does not contain "onClick"` and job 2 (builds_on [1]) asks to add a click handler in src/App.tsx, with a reason naming job 1, job 2 and src/App.tsx; the same for `the file {string} does not exist` and for a chain (job 3 builds on 2 builds on 1); the same plan without job 2, or with a later job that does not build on job 1 or does not name the path, is accepted; keepValidChecks keeps the other jobs' checks and reports only the clashing job missing; replan/fixup modes apply the rule; this run's accepted checks answer with its four-job list is refused naming job 2, job 3 and src/App.tsx (AC253, FR254 (1), (3)).
- [x] **M63zzzzzzq-AC2**: Safety net: a feature job whose final_scenarios fail only on an earlier job's frozen "does not contain" / "does not exist" file step on a file the job's tasks were allowed to change ends with a planning-clash reason naming the earlier check, step and file, and the feature pauses with pause_choices without "try_again" and "replan" suggested; a final_scenarios failure on any other step keeps today's stuck reason and pause choices (AC253, FR254 (2), (3)).
- [x] **M63zzzzzzq-AC3**: Git diff of existing test files from Baseline changes no expect line; no prompt, reply schema, menu phrase or meaning, check name or cap changed, KNOWN_REPAIRS unchanged and no known-good reply changed; this run's plan-replay and red-test fixtures are committed; server typecheck and the focused test groups pass with counts recorded (AC253).

### Baseline

70c845dfcaff2f2fd5262ff44bf786edc645727d on m63zzzzzzq-absent-check-later-job

### Evidence

Tasks (packets .harness/tasks/M63zzzzzzq-*.md, rules _M63zzzzzzq-rules.txt):
- T1 — FR254 (1),(3) featurePlan.ts: is-absent check a later building job names refused in validateFeatureChecks/keepValidChecks   Mid (ORDINARY_IMPLEMENTATION), attempt 3, PASS — commit f73f4614; verifier 230 pass 0 fail across 7 files. .harness/evidence/M63zzzzzzq-T1-verifier.log (attempt record reconstructed from that log after the previous orchestrator was cut off)
- T2 — FR254 (2),(3) final_scenarios planning-clash reason (finalScenariosClash.ts, jobs.ts) and pause without try_again   Mid (ORDINARY_IMPLEMENTATION), attempt 3, PASS — commit 1465b590; verifier 23 pass 0 fail across 6 files. .harness/evidence/M63zzzzzzq-T2-verifier.log (reconstructed likewise)
- T3 — pause_suggested typed "try_again" | "replan" (featureStore.ts, shared/api.ts), typed assignment in onFeatureJobEnded   Cheap (BOUNDED_LOW_RISK), attempt 1, PASS — commit 20b711b1; worker return lost, change found uncommitted and matching the packet; fresh verifier: server typecheck 0, mobile typecheck 0, featureFinalScenariosClash+featureJobs 6/0, files within allowed list, behaviour identical. Replay 15/1: failure on the committed p4x11z red fixture, not T3 -> T4.
- T4 — p4x11z 13ab00a1 t1-a1 red fixture labelled fake in server/fixtures/red-tests/labels.json   Cheap (BOUNDED_LOW_RISK), attempt 1, PASS — commit d21996c8; verifier task tests 26/0 (red tests: good accepted 85 of 89, fake turned down 6 of 6, unlabelled accepted 66 of 93, 11 context incomplete). .harness/evidence/M63zzzzzzq-T4-verifier.log

- AC3 evidence (T4 verifier, .harness/evidence/M63zzzzzzq-T4-verifier.log): milestone groups 1-4: 70/0, 26/0, 14/0, 177/0 (gateCorpus+planReplay+redReplay); server and mobile typecheck exit 0; git diff 70c845df on test files existing at baseline adds/removes no expect( line (new test files only: featureFinalScenariosClash.test.ts, featureChecksLaterJobClash.test.ts, finalScenariosClash.test.ts); knownRepairs.ts, .harness/e2e/known-good/, known-wrong.json unchanged; server/shared diff = 11 files (p4x11z-checks.json fixture, labels.json, three new tests, featureJobs.ts, featurePlan.ts, featureStore.ts, finalScenariosClash.ts, jobs.ts, shared/api.ts); this run's plan-replay/red fixtures committed at planning 70c845df.

Per criterion: AC1 — T1 verifier log, group 1-2 counts in T4 verifier log; AC2 — T2 verifier log, T3 verification, group 3 counts; AC3 — T4 verifier log.

### Validation

- `cd server && bun test src/jobs/featureChecksLaterJobClash.test.ts src/jobs/featurePlanMenu.test.ts src/jobs/featurePlanTestsOnly.test.ts src/jobs/featureChecksFixUp.test.ts src/jobs/featureChecksCall.test.ts src/jobs/finalScenariosClash.test.ts`
- `cd server && bun test src/http/featurePlanChecks.test.ts src/http/featureReplanChecks.test.ts src/http/featureChecksFixUp.test.ts src/http/featureRetryKeepsChecks.test.ts`
- `cd server && bun test src/http/featureFinalScenariosClash.test.ts src/http/featureJobOwnChecks.test.ts src/http/featureJobProvesChecks.test.ts src/http/featureJobs.test.ts`
- `cd server && bun test src/jobs/gateCorpus.test.ts src/jobs/planReplay.test.ts src/jobs/redReplay.test.ts`
- `cd server && bun run typecheck`
- `cd mobile && bun run typecheck`

### Review

- Cycle 1: PASS — tier Mid, model sonnet (MID_TASK_IN_DIFF: T1, T2 Mid; T3, T4 Cheap), diff 70c845df..428e6948, scope whole milestone. Per criterion AC1 PASS, AC2 PASS, AC3 PASS; findings 0 BLOCKER, 0 IMPORTANT, 0 OPTIONAL. Reviewer re-ran server+mobile typecheck (exit 0) and featureChecksLaterJobClash, finalScenariosClash, featureFinalScenariosClash, planReplay, redReplay: 33/0 (red replay good accepted 85 of 89, fake turned down 6 of 6); full suite not run (owner focused-tests rule).

### Review Cycles

0

### Follow-ups

- Planned 2026-11-18 from fix loop round 10 (FR137 steps 3 and 4), run 2026-11-18T06-10-34-812Z-p4x11z, diagnosis fix_kind "code"; agreement: FR137 standing OK (owner, 2026-11-06: "Fully on its own (Recommended)"); all three proposed parts (refuse "is absent" checks a later building job changes, final-scenarios planning-clash safety net, regression tests) as one milestone. 3 criteria; no complexity signals.
- Existing test assertions: none to change (checked at planning; see Outcome). Any existing expect line changing is a stop for the owner.
- Interpretation (recorded): "a later job changes the path" means its title or request names the path (the diagnosis's rule); paths no request names are left to the safety net; the safety net only changes the pause for the new planning-clash reason. No known-good reply is out of date.
- Fixtures: only this run's red and plan-replay fixtures committed at planning; other untracked fixtures and pre-existing untracked/modified files left alone (ownership unclear).
- Size/shape check at pickup: 3 criteria; real entry point via src/http/featureFinalScenariosClash.test.ts; one signal at most (MULTIPLE_OUTCOMES: planning refusal and safety net) -> seam check: both answer the same failed run and share the tests criterion, kept as one milestone.
- Archiving at pickup: milestones.md 4945 lines; M63zzzzzzn and M63zzzzzzo detail moved verbatim to .harness/archive/ (4945 -> 4844, 101 lines = 50+51 stub difference). Stays above 400: the remaining 360 entries are already stubs; M63zzzzzzp is most recently settled, M64 BLOCKED.
- Red replay: this run's red fixture p4x11z 13ab00a1 t1-a1 (committed at planning 70c845df) was auto-labelled good but is a fake test; the red replay failed on it at baseline (redReplay.test.ts 'replays every committed red test', confirmed by the T3 verifier on two runs). T4 labelled it fake in labels.json (known-wrong.json unchanged). Out of scope, for a later fix loop: the live red gate accepted this test (accepted at 06:35:06Z) though the replayed content check turns it down ('src/main.test.tsx does not use src/main.tsx'); why the live and replayed verdicts differ was not investigated.
- Continuation 2026-11-18: the previous orchestrator was cut off after T3's worker ran; T3's change was found uncommitted, matched the T3 packet, was verified by a fresh verifier and committed as 20b711b1. T1/T2 attempt records were reconstructed from their committed verifier logs.
- Untracked files not ours, left alone: server/src/jobs/orkerTurn.ts (name looks like a stray copy of workerTurn.ts) and server/scripts/e2e-runner-package.test.ts; ownership unknown.
- Archiving at return: milestones.md still ~4850 lines; nothing further archivable (remaining older entries are stubs; M63zzzzzzp is most recently settled, M64 BLOCKED).
