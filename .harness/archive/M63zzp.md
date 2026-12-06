## M63zzp — A split task starts from the last commit so its first piece is not blamed for the failed try's leftovers, and allowing react-dom in a TypeScript project also sets the project's config for React so its type check can pass

Status: DONE

### Outcome

FR162 (AC160). Fix loop round 5's fix (FR137 step 4), during the job-model trial. Run 2026-11-08T08-00-05-876Z-w2iwb1, diagnosis `.harness/evidence/e2e/2026-11-08T08-00-05-876Z-w2iwb1/diagnosis.md`, its proposed fix parts 1 and 3 (fix_kind "code"; no prompt change). Agreement: FR137 standing OK (owner, 2026-11-06: "Fully on its own (Recommended)"). Server job code only. Cause: job 92eec110 task 2 (create src/App.tsx and src/main.tsx) failed the typecheck twice with TS17004/TS6142/TS7026/TS2584 because the project's tsconfig.json has no jsx and no dom lib (task 1 owned it but left it unchanged; task 2 may not edit it); the task was then split, and the first sub-task's red stage failed at once naming kit-placeholder.test.ts, src/App.tsx and src/main.tsx left uncommitted by attempt 3, because the ladder in server/src/jobs/jobs.ts (~line 2637-2660) calls resetJobWorktree only at n === 2; the job then asked a task question, which the runner does not answer. Fix: (1) after a usable split (job.plan tasks replaced, before continue, ~line 2657) await resetJobWorktree(worktree); (2) after installPackage (~line 3504) succeeds for npm react-dom in a TypeScript project whose worktree root tsconfig.json parses as plain JSON: set compilerOptions.jsx "react-jsx" when missing, add "DOM" to compilerOptions.lib when lib is set without dom (case-insensitive), keep everything else; when changed, push "tsconfig.json" onto that task's manifestFiles (~line 3174, as MANIFEST_FILES are) and record a tsconfig_set_for_react event; missing/unparsable file left alone with a tsconfig_not_set event. Same in both worker loops that handle add_package (~line 3156 and ~line 3370). Not in this milestone (each changes an existing test's assertions, owner's word needed): diagnosis part 2 (read with no line range; src/http/jobsWorkerActions.test.ts:168 expects "missing a field") and part 4 (runner answers task_question; scripts/e2e-runner-package*.test.ts:200-204 expect it to fail the run, kept by FR161 (3)). Signals: none (1 production file, server/src/jobs/jobs.ts, perhaps a small helper beside packageInstall.ts; 2 worker tasks; one outcome: the job gets past task 2). Recon (planning): src/http/jobsSplitNewTest.test.ts (M51zzn) leaves an uncommitted new test before the split and checks only the split call, its reason and task_split, so the reset should change no expect line; no existing test installs react-dom against a tsconfig.json. No existing expect line may change; if building finds one, that is a FR137 stop. New tests beside jobsSplitNewTest.test.ts and jobsPackages.test.ts. Built red, green, refactor. Focused tests (the new tests plus src/http/jobsSplitNewTest.test.ts, src/http/jobsSplitReplay04.test.ts, src/http/jobsLadder.test.ts, src/http/jobsPackages.test.ts, in foreground groups of about 8 files) and server typecheck only (owner 2026-10-18); no full suite. The owner's real server (127.0.0.1:7789) is not touched, and the fix-loop driver is not started. No live run in this milestone: the loop's next run of e2e-front-end-screen is the proof.

Owns: FR162. Traces to: FR162, AC160, FR70, FR71, FR137, FR150.

### Architecture

C16

### As-Built

.harness/as-built/M63zzp.md — RECORDED; 5 of 12 files attributed, C16 observed, 1 edge; 3 claim mismatches (tsconfig hook at one add_package site only, the refactor-stage branch refuses package requests; protected-test prune at jobs.ts:2660 not in Fix (1) text; 7 untracked non-.harness files outside commits)

### Acceptance Criteria

- [x] **M63zzp-AC1**: With a scripted model, a task whose failed attempt leaves uncommitted files (including a new test file) and then splits has no uncommitted changes at the first sub-task's start, and that sub-task's red stage does not name those files; a skipped split behaves as today (AC160 (a), FR162 (1)).
- [x] **M63zzp-AC2**: With a scripted model in a TypeScript project whose tsconfig.json has no jsx and a lib without dom, an allowed react-dom install leaves compilerOptions.jsx "react-jsx" and "DOM" in lib with the rest unchanged, the task commits tsconfig.json past the file guard, and a tsconfig_set_for_react event is recorded; a tsconfig.json already set, another package, and a missing or unparsable tsconfig.json are left unchanged (the last two with a tsconfig_not_set event) (AC160 (b), FR162 (2)).
- [x] **M63zzp-AC3**: git diff of existing test files from Baseline shows no changed or removed expect line; server typecheck (`cd server && bun run typecheck`) and the focused tests (the new tests, src/http/jobsSplitNewTest.test.ts, src/http/jobsSplitReplay04.test.ts, src/http/jobsLadder.test.ts, src/http/jobsPackages.test.ts, in foreground groups) pass with counts recorded (AC160 (c), FR162 (4)).

### Baseline

ad3ed5afbae5e8b9a3e1fcbdc1ff3794324135ad on m63zzp-split-reset-react-tsconfig

### Evidence

- T1 (split reset) + T1b (protected-test prune after reset): Mid attempt 3 FAIL (red assertion could not fail; no tracked leftover) -> Top attempt 4 PASS (test strengthened, exposed guard defect) -> follow-on T1b Mid PASS. Verifier: `bun test src/http/jobsSplitReset.test.ts src/http/jobsSplitNewTest.test.ts src/http/jobsSplitReplay04.test.ts src/http/jobsLadder.test.ts && bun run typecheck` exit 0, 17 pass / 0 fail; red on HEAD jobs.ts 2 fail, reset-only 1 fail (guard). Log `.harness/evidence/M63zzp-T1-verifier.log`. (AC1)
- T2 (react-dom sets tsconfig.json for React): Mid attempt 3 PASS. New server/src/jobs/reactTsconfig.ts (+ .test.ts), hook in jobs.ts add_package branch, server/src/http/jobsReactTsconfig.test.ts. Verifier: `bun test src/jobs/reactTsconfig.test.ts src/http/jobsReactTsconfig.test.ts src/http/jobsPackages.test.ts src/jobs/packageInstall.test.ts && bun run typecheck` exit 0, 35 pass / 0 fail; red with HEAD jobs.ts: set and unparsable cases fail. Log `.harness/evidence/M63zzp-T2-verifier.log`. (AC2)
- No existing test file changed from Baseline (`git diff ad3ed5af -- '*.test.ts'` shows only the three new test files), per both verifiers. (AC3)

### Validation

`cd server && bun test src/http/jobsSplitReset.test.ts src/http/jobsSplitNewTest.test.ts src/http/jobsSplitReplay04.test.ts src/http/jobsLadder.test.ts && bun run typecheck` -> exit 0, 17 pass 0 fail, tsc exit 0 (.harness/evidence/M63zzp-T1-verifier.log).

`cd server && bun test src/jobs/reactTsconfig.test.ts src/http/jobsReactTsconfig.test.ts src/http/jobsPackages.test.ts src/jobs/packageInstall.test.ts && bun run typecheck` -> exit 0, 35 pass 0 fail, tsc exit 0 (.harness/evidence/M63zzp-T2-verifier.log).

The reviewer runs both groups once in the foreground (focused tests only, owner 2026-10-18; no full suite).

### Review

- Cycle 1: PASS — tier Top (opus), reason TOP_ROUTED_TASK_IN_DIFF (T1 attempt 4 Top), diff ad3ed5af..080bd29a; AC1-AC3 all PASS; findings 0 BLOCKER, 0 IMPORTANT, 2 OPTIONAL; split group 17 pass 0 fail, package group 35 pass 0 fail, typecheck clean; existing test files unchanged; no report written (PASS); log .harness/evidence/M63zzp-review.log

### Review Cycles

0

### Follow-ups

- Planned 2026-11-08 from fix loop round 5 (FR137 step 4, job-model trial), run 2026-11-08T08-00-05-876Z-w2iwb1, diagnosis fix_kind "code"; agreement FR137 standing OK (owner, 2026-11-06: "Fully on its own (Recommended)"). 3 criteria; signals none; one outcome.
- Not in this milestone (owner decision, each changes an existing test's assertions): diagnosis part 2 (a read with no line range read as the whole file) and part 4 (the test runner answering a task question).
- Next after DONE: the same test feature e2e-front-end-screen runs again under the job-model trial; not by this milestone.
- milestones.md is ~3560 lines, far past the 400-line archive threshold; this phase archived only M63zzl. A dedicated archiving pass over older settled milestones is due.
- T2: an already-set tsconfig.json and a missing one are covered by unit tests (src/jobs/reactTsconfig.test.ts) only, as the packet allowed; job-level HTTP cases cover set, another package, and unparsable.
- Review OPTIONAL: the skipped-split test in jobsSplitReset.test.ts checks event names only; it could assert the leftovers are still in git status at the pause.
- Review OPTIONAL: the protected-test prune after the split reset (jobs.ts:2660, T1b) is not written into FR162 (1); recorded in the as-built.

