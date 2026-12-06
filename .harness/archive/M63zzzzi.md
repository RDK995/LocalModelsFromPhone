## M63zzzzi — A step whose work an earlier step already did is counted done, a red test reading an unrendered component's props is turned down, and a forced red test green cannot pass goes back to red once, so a split task is never stuck on a test that can never pass

Status: DONE

### Outcome

FR205 (AC204). Fix loop round 4's fix (FR137 steps 3 and 4). Run 2026-11-11T08-48-27-072Z-zuagv3, diagnosis `.harness/evidence/e2e/2026-11-11T08-48-27-072Z-zuagv3/diagnosis.md` (commit cb206e5b), its proposed fix (fix_kind "code"; no prompt change), parts 1, 2 and 3. Agreement: FR137 standing OK (owner, 2026-11-06: "Fully on its own (Recommended)"). FR150's standing rule applies. What failed: job 49a94db8 ("add an input and a Submit button below the header, plus a stylesheet") split task 1 (task_split 09:09:03Z); the worker had already written the input and button into src/App.tsx, a split task 1 file, so it went into commit d4184d6. Split task 2 (test_file src/App.test.tsx, files src/App.tsx, package.json) wrote an honest testing-library test (fixture server/fixtures/red-tests/tests/2026-11-11T08-48-27-072Z-zuagv3__49a94db8__t1-a1.json) that passed at once (09:10:35Z); checkRedStage (server/src/jobs/taskRedGreen.ts:146, the r.code === 0 branch) turned it down as "passed before any code was written"; the second reply (fixture ...__t1-a2.json) read app.props?.children?.[0]... off `const app = <App />` (never rendered, so it can never pass), was accepted (red_passed 09:10:50Z) and locked; every green try failed and the ladder asked a task_question (09:11:58Z) the runner does not answer. Fix (FR205 (1)-(3)): (1) jobs.ts: when a red attempt of a red/green task returns the "passed before any code was written" outcome, the task index > 0, and an earlier task of the job lists one of its files, run checkOnlyTaskPasses (lint, typecheck, unit, scenarios) once on the worktree with the new test in place; all pass -> one task_already_done event ("task N: its checks already pass after an earlier task's commit; nothing to build; the new test is kept"), the test file committed alone via guardAndCommit(job, index, [], testFile) (fail-first not repeated), no green stage, the task counts as passed; any fail -> today's turn-down, same text. (2) redContent.ts redContentCheck: turn down a JS/TS red test that reads .props from a JSX element of a capitalised imported component (inline `(<App />).props`, a bound name `const app = <App />` then `app.props`, or React.createElement(App)/createElement(App)) when the name is not assigned again, with the plain FR205 (2) reason; lower-case elements and other props reads left alone. (3) jobs.ts climbLadder: when the red test was accepted after a "passed before any code was written" turn-down on the same task and green fails at the point the ladder would next split or ask the owner, with the protected red test file the only failing file in the unit run, send the task back to red once through the FR201 (3) path (red_test_send_back, test removal, last unit failure), sharing ctx.redGoBacks. Unchanged: every prompt and schema, the red gate reason texts, FR199 (2), the other red content checks, validatePlan, the split, the frozen scenarios, the runner's handling of task questions, single-task jobs and first tasks. Needs owner OK: none expected; the existing "a red test that passes is rejected" test (src/http/jobsRedGreen.test.ts:206) is a single-task job, which (1) leaves alone; the build runs the red/green, send-back and check-only job tests, and any existing expect line that changes is a stop for the owner. Made-up model answers may be edited with assertions unchanged (owner's standing class-level OK), each listed in Evidence. Planned tasks: T0 archive M63zzzzg detail to .harness/archive/ (Cheap); T1 unrendered-props check in redContent.ts / redTestShape.ts with new unit tests (e.g. src/jobs/redUnrenderedProps.test.ts) and red replay cases for the zuagv3 t1-a2 (turned down) and t1-a1 (unchanged) fixtures (Cheap); T2 the already-done step in jobs.ts with a new job-API test (e.g. src/http/jobsRedAlreadyDone.test.ts: a two-task job whose task 1 commit already passes task 2's checks, and one whose task 2 scenario still fails) (Mid); T3 the narrowed go-back in climbLadder with a new job-API test (e.g. src/http/jobsRedForcedSendBack.test.ts) (Mid); T4 the AC5 checks (Cheap). Signals: none. Built red, green, refactor. Focused tests only (owner 2026-10-18), from server/, each group in the foreground, never backgrounded (at most about 8 files per run): group 1 `bun test src/jobs/redContent.test.ts src/jobs/redContentBareName.test.ts src/jobs/redTestShape.test.ts src/jobs/redReplay.test.ts src/jobs/redReplayCertain.test.ts src/jobs/taskRedGreenKeepsWorking.test.ts` plus the new unit tests; group 2 `bun test src/http/jobsRedGreen.test.ts src/http/jobsRedSendBack.test.ts src/http/jobsCheckOnlyTask.test.ts src/http/jobsRedTestShape.test.ts`; group 3 `bun test src/http/jobsRedScenariosClash.test.ts src/http/jobsRedIsolationClash.test.ts src/http/jobsRedGate.test.ts src/jobs/planReplay.test.ts` plus the new job-API tests; then `bun run typecheck`; no full suite. The owner's real server (127.0.0.1:7789) is read-only as today and the fix-loop driver is not started. No live step; the fix loop runs the same test again once this is DONE.

Owns: FR205. Traces to: FR205, AC204, FR118, FR199, FR201, FR181, FR137, FR150. Depends on: M63zzzzh.

### Architecture

C16

### As-Built

.harness/as-built/M63zzzzi.md — RECORDED; components C16, NEW-e2e-harness (C4 context); 12 of 31 files attributed, 1 edge; claim mismatches 1 (untracked server/scripts/e2e-runner-package.test.ts, not this milestone's work)

### Acceptance Criteria

- [x] **M63zzzzi-AC1**: A two-task red/green job whose task 1 commit already passes task 2's lint, typecheck, unit and scenario checks, and whose task 2 red test passes at once, records one task_already_done event for task 2, commits only task 2's test file, runs no green worker turn and asks no task question; the same job with a task 2 scenario that still fails gets today's "passed before any code was written" turn-down; a single-task job is unchanged (AC204 (a), FR205 (1)).
- [x] **M63zzzzi-AC2**: A JS/TS red test that reads .props from an unrendered imported capitalised component (inline JSX, a bound name, React.createElement/createElement) is turned down with the FR205 (2) plain reason; a rendered component, lower-case elements and a reassigned name are left alone; run zuagv3's red fixture server/fixtures/red-tests/tests/2026-11-11T08-48-27-072Z-zuagv3__49a94db8__t1-a2.json is turned down with that reason and ...__t1-a1.json keeps its verdict (AC204 (b), FR205 (2)).
- [x] **M63zzzzi-AC3**: A red/green job whose red test is accepted after a "passed before any code was written" turn-down, and whose green cannot pass that protected test, goes back to red once (one red_test_send_back event) at the point the ladder would split or ask, and not a second time; other green ladders keep today's steps (AC204 (c), FR205 (3)).
- [x] **M63zzzzi-AC4**: The red/green, send-back, check-only and red gate job-API tests (src/http/jobsRedGreen.test.ts, jobsRedSendBack.test.ts, jobsCheckOnlyTask.test.ts, jobsRedGate.test.ts) pass with their assertions unchanged (AC204 (d), FR205 (4)).
- [x] **M63zzzzi-AC5**: git diff of existing test files from Baseline shows no changed or removed expect line; made-up model answer edits listed in Evidence; prompts and schemas unchanged; the plan replay keeps every accepted id and the red replay gets none wrong outside known-wrong.json; server typecheck and the focused test groups pass with counts recorded (AC204 (d), FR205 (4), (5)).

### Baseline

014c233981ac53c1ef43d1323dd0947ac458a0ff on m63zzzzi-already-done-unrendered-props

### Evidence

- M63zzzzi-AC1: src/http/jobsRedAlreadyDone.test.ts (new, T2 0cc9725e); verifier red-first at 02acd2c2 3 pass/1 fail (test (a) fails), at 0cc9725e 25 pass/0 fail - .harness/evidence/M63zzzzi-T2-verifier.log; group 3 45 pass/0 fail at e68d10fb - .harness/evidence/M63zzzzi-T4-checks.log.
- M63zzzzi-AC2: src/jobs/redUnrenderedProps.test.ts, redUnrenderedPropsReplay.test.ts (new, T1 94386800; zuagv3 t1-a2 turned down, t1-a1 kept); group 1 140 pass/0 fail - .harness/evidence/M63zzzzi-T1-verifier.log, .harness/evidence/M63zzzzi-T4-verifier.log.
- M63zzzzi-AC3: src/http/jobsRedForcedSendBack.test.ts (new, T3 e68d10fb), src/jobs/unitFailingFiles.test.ts 3 pass; verifier red-first at 0cc9725e 1 pass/3 fail ((a) fails; (b)/(c) only via shared queue), at e68d10fb 26 pass/0 fail - .harness/evidence/M63zzzzi-T3-verifier.log.
- M63zzzzi-AC4: at e68d10fb jobsRedGreen+jobsRedSendBack 26/0 (T3 verifier cmd 1), jobsCheckOnlyTask+jobsRedGate+jobsRedIsolationClash+jobsRedScenariosClash 35/0 (T3 verifier cmd 2); group 2 26/0 (T4 worker log); no existing test file modified.
- M63zzzzi-AC5: git diff 014c2339..e68d10fb -- server: test files added only, no removed/changed expect line, no prompt/schema path; made-up model answer edits: none; plan replay "accepted 40 of 125, 80 context incomplete"; red replay "good accepted 24 of 28, fake turned down 4 of 4, unlabelled accepted 36 of 51, 1 context incomplete" (pass, none wrong outside known-wrong.json); group 1 140/0, unitFailingFiles 3/0, group 2 26/0, group 3 45/0, typecheck exit 0 - .harness/evidence/M63zzzzi-T4-checks.log, .harness/evidence/M63zzzzi-T4-verifier.log (verifier re-ran items 1, 2, 5).
- Tasks: T0 archive M63zzzzg (Cheap/haiku, BOUNDED_LOW_RISK) attempt 1 PASS, 02acd2c2. T1 unrendered-props check (Cheap/haiku, BOUNDED_LOW_RISK) attempt 1 PASS, 94386800. T2 already-done step (Mid/sonnet, ORDINARY_IMPLEMENTATION) attempt 3 PASS, 0cc9725e. T3 forced red go-back (Mid/sonnet, ORDINARY_IMPLEMENTATION) attempt 3 PASS, e68d10fb. T4 AC5 checks (Cheap/haiku, BOUNDED_LOW_RISK) attempt 1 PASS, no code change.

### Validation

- `cd server && bun test src/jobs/redContent.test.ts src/jobs/redContentBareName.test.ts src/jobs/redTestShape.test.ts src/jobs/redReplay.test.ts src/jobs/redReplayCertain.test.ts src/jobs/taskRedGreenKeepsWorking.test.ts src/jobs/redUnrenderedProps.test.ts src/jobs/redUnrenderedPropsReplay.test.ts`
- `cd server && bun test src/jobs/unitFailingFiles.test.ts`
- `cd server && bun test src/http/jobsRedGreen.test.ts src/http/jobsRedSendBack.test.ts src/http/jobsCheckOnlyTask.test.ts src/http/jobsRedTestShape.test.ts`
- `cd server && bun test src/http/jobsRedScenariosClash.test.ts src/http/jobsRedIsolationClash.test.ts src/http/jobsRedGate.test.ts src/jobs/planReplay.test.ts src/http/jobsRedAlreadyDone.test.ts src/http/jobsRedForcedSendBack.test.ts`
- `cd server && bun test src/jobs/planReplay.test.ts src/jobs/redReplay.test.ts`
- `cd server && bun run typecheck`

### Review

PASS (cycle 1, whole milestone, diff 014c2339..f158312c; reviewer tier Mid/sonnet, MID_ROUTED_TASK_IN_DIFF). AC1-AC5 PASS; findings 0 blocker, 0 important, 1 optional (recorded in Follow-ups). Validation log .harness/evidence/M63zzzzi-review.log.

### Review Cycles

0

### Follow-ups

- Planned 2026-11-11 from fix loop round 4 (FR137 steps 3 and 4), run 2026-11-11T08-48-27-072Z-zuagv3, diagnosis fix_kind "code"; agreement: FR137 standing OK (owner, 2026-11-06: "Fully on its own (Recommended)"). 5 criteria; signals none; one outcome.
- Interpretation (recorded): diagnosis part 1 runs after red's unit run passes (its second option), only for a task after the first whose files an earlier task lists, so other jobs keep today's flow and check order; the new test is committed alone as the task's proof; part 3 is narrowed to a red test accepted after a "passed before any code" turn-down, at the point the ladder would split or ask, sharing FR201's one go-back per task.
- The zuagv3 plan-reply fixtures (49a94db8 plan-1, split-1) and red-test fixtures (49a94db8 t1-a1, t1-a2) are committed with this plan.
- T4 verifier re-ran AC5 items 1, 2 and 5 itself; groups 2 and 3 counts come from the T4 worker log, with the AC4 files independently re-run by the T3 verifier at the same commit e68d10fb (jobsRedTestShape.test.ts only in the worker's group 2 run). The reviewer's run settles them.
- milestones.md is ~4100 lines, far past the ~400-line archiving threshold; one settled milestone is archived per phase (T0). A bulk archive of older settled milestones is due.
- Review OPTIONAL (cycle 1): unrenderedPropsComponent also turns down a test that binds an element, renders it, then reads .props off it (e.g. `const app = <App a={1} />; render(app); expect(app.props.a)`); possible fix: skip the bound-name branch when the name is passed to render(...). Not implemented.

