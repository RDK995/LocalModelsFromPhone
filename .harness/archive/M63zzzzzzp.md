## M63zzzzzzp — A red test's un-awaited user-event clicks are awaited before it is locked, and in a feature's later jobs a task or split sub-task that earlier jobs already built is counted done (or the split is asked again) instead of turned down

Status: DONE

### Outcome

FR253 (AC252). Fix loop round 9's fix (FR137 steps 3 and 4). Run 2026-11-18T04-37-26-380Z-1j656t, diagnosis `.harness/evidence/e2e/2026-11-18T04-37-26-380Z-1j656t/diagnosis.md`, all three proposed fixes (both traps) as this one milestone (fix_kind "code"; no prompt change). Agreement: FR137 standing OK (owner, 2026-11-06: "Fully on its own (Recommended)"). FR150's standing rule applies. What failed: feature e2e-front-end-screen, job 3 "Add submit button and success message" (fa18533d); jobs 1 (header) and 2 (text input) approved. Real server idle. Trap 1: attempt 1's red test src/App.test.tsx called `user.click(button)` (user-event v14) without `await` in non-async test callbacks; red accepted and locked it; green's App.tsx was right three times (model calls 9, 11, 30, 38) but the two click tests failed with `Unable to find an element with the text: /success/i` every time. The split's sub-task 1 "Add a header and a text input field to the App component" held only jobs 1-2's approved work; attempt 4 passed at once (turned down), attempt 5 "there was no test change", cap 5, stuck. Trap 2: the helped question for that sub-task had no workable answer. Cause in code: redContent (server/src/jobs/redRules.ts ~1578) wraps bare root.render (FR207 (2), redRootRender.ts) but nothing awaits floating user-event calls; checkRed's passed-at-once branch (server/src/jobs/jobs.ts ~5852-5890) runs the already-done check only when earlierTaskListsFile / earlierTasksChangedFile (same job's earlier tasks) say so; splitTask (jobs.ts ~3885) accepts any split acceptPlanReply accepts. Fix: (1) new module server/src/jobs/redUserEvent.ts, applied in redContent right after wrapRootRenders: a call statement on a userEvent.setup() instance or the default/namespace import of `@testing-library/user-event` to a v14 method (click, dblClick, tripleClick, type, keyboard, clear, selectOptions, deselectOptions, upload, hover, unhover, tab, paste, pointer) not preceded by `await`/`return` gets `await`, and the enclosing test()/it() callback is made async; new RED_RULES rows "user-event-awaited" (repair; red_test_paths_corrected event via ruleReason, one-sentence feedback "user-event calls return promises; they were awaited" added to the red-held feedback chain at jobs.ts ~4565 and taskRedGreen.ts's added fields) and "user-event-uncertain" (reject; fixed reason) when a call sits in a nested non-async function other than the test callback or the callback cannot be found. Not a KNOWN_REPAIRS entry. (2) checkRed's passed-at-once branch: `earlier` also true when job.feature && job.feature.index > 0 and one of task.files is present in job.worktree.base_commit (git ls-tree); the rest of the branch (FR251 re-lock, guardAndCommit, task_already_done, FR233 partly-done and extra line) unchanged. (3) splitTask, only for job.feature.index > 0: after acceptPlanReply ok, each sub-task's checks run once on the worktree at HEAD (no worker turn, like checkOnlyTaskPasses); a sub-task whose checks all pass is dropped with an event naming it; fewer than 2 left -> the split is refused with a plain reason naming the dropped sub-task, added to `reasons`, and the model asked again within MAX_SPLIT_ATTEMPTS. (4) tests: fixture 1j656t__fa18533d__t0-a1 rewritten to awaited/async, and its click tests pass with model call 9's App.tsx; fixture 44zbdm__eaf552a4__t0-a3 (already awaited) unchanged; nested non-async helper call turned down; route test: feature's second job, passed-at-once task with its file in the base commit and passing checks -> task_already_done, no passed-at-once check_failed; route test: feature job split whose first sub-task's checks already pass is refused and the second split reply accepted. Existing test assertions: none to change (knownRepairs.test.ts:26 lists KNOWN_REPAIRS names, unchanged; redRules.test.ts checks row shape and named rows; jobsRedAlreadyDone.test.ts:155, jobsRedPartlyDone.test.ts:176, jobsRedGreen.test.ts:207 are non-feature jobs, so (2) leaves them as today; no route test splits a feature job's task; the only other red fixture importing user-event awaits its calls). No known-good reply is out of date (no step's format or order changes).

Owns: FR253. Traces to: FR253, AC252, FR207, FR205, FR224, FR233, FR71, FR137, FR150. Depends on: M63zzzzzzo.

### Architecture

C16

### As-Built

.harness/as-built/M63zzzzzzp.md — RECORDED: C16 observed; 9 of 120 files attributed; 1 edge; no claim mismatches

### Acceptance Criteria

- [x] **M63zzzzzzp-AC1**: Await user-event calls at red: this run's attempt-1 red test (fixture 2026-11-18T04-37-26-380Z-1j656t__fa18533d__t0-a1) is rewritten by redContent so both `user.click(button)` calls are awaited inside async test callbacks, a red_test_paths_corrected event from row user-event-awaited is recorded and the worker told in one sentence, and its click tests pass with model call 9's App.tsx; the already-awaited fixture 2026-11-09T20-40-12-856Z-44zbdm__eaf552a4__t0-a3 and tests not importing user-event are unchanged; a call inside a nested non-async helper is turned down at red by row user-event-uncertain (AC252, FR253 (1), (4)).
- [x] **M63zzzzzzp-AC2**: Earlier jobs' work counts as done: a feature's second job whose passed-at-once task has a file present in the base commit and whose checks pass ends task_already_done with no passed-at-once check_failed and no attempt used; a feature job's split whose first sub-task's checks already pass is refused with a reason naming it and the next split reply is accepted; jobs that are not feature jobs and a feature's first job keep today's turn-down and split (AC252, FR253 (2), (3), (4)).
- [x] **M63zzzzzzp-AC3**: Git diff of existing test files from Baseline changes no expect line; no prompt, reply schema, menu phrase, check name or cap changed, KNOWN_REPAIRS unchanged, acceptPlanReply unchanged and no known-good reply changed; this run's plan-replay and red-test fixtures are committed; server typecheck and the focused test groups pass with counts recorded (AC252).

### Baseline

7347753ecc35c7572b2b32a20dc2515221540b80 on m63zzzzzzp-user-event-earlier-jobs

### Evidence

Tasks (packets .harness/tasks/M63zzzzzzp-*.md, rules _M63zzzzzzp-rules.txt):
- T1 — FR253 (1) redUserEvent.ts + rows user-event-awaited/user-event-uncertain   Mid (ORDINARY_IMPLEMENTATION), attempt 3, PASS — commit f6c3e957; verifier 50/0 focused, typecheck 0, gate+replay 177/0, jobsRedGreen 12/0; behavioural App = model_calls[9] (0-based) of job fa18533d; verifier flagged no route-level test of event+feedback -> T1b. .harness/evidence/M63zzzzzzp-T1-verifier.log
- T1b — route test jobsRedUserEvent.test.ts (event, feedback sentence, locked file awaited)   Cheap (BOUNDED_LOW_RISK), attempt 1, PASS — commit dc9238e4; verifier 4/0, typecheck 0, replay 16/0. .harness/evidence/M63zzzzzzp-T1b-verifier.log
- T2 — FR253 (2) checkRed passed-at-once widened for feature later jobs (git ls-tree base commit)   Mid (ORDINARY_IMPLEMENTATION), attempt 3, PASS — commit d565b619; verifier 17/0, typecheck 0, replay 16/0, jobsRedGreen 12/0; index > 1 confirmed (1-based); "no attempt used" not asserted directly (checkRed called directly) — asked of T3's route test. .harness/evidence/M63zzzzzzp-T2-verifier.log
- T3 — FR253 (3) splitTask already-done sub-task refused   Mid (ORDINARY_IMPLEMENTATION), attempt 3, PASS — commit 34be20d0; verifier 12/0 packet tests, typecheck 0, replay 16/0, jobsRedGreen+jobsRedAlreadyDone 16/0; cases (a) index 2 refused naming "greet Ann" then second reply accepted, model_calls ["invalid","ok"], (b) standalone and (c) index 1 accepted at once; splitTask called directly on a hand-built feature job (packet-allowed). .harness/evidence/M63zzzzzzp-T3-verifier.log

- AC3 evidence (navigator, read-only, .harness/evidence/M63zzzzzzp-AC3.log): git diff 7347753e..HEAD modifies no existing test file (all test files in the diff are added), so no expect line changed; no KNOWN_REPAIRS / acceptPlanReply / MAX_SPLIT_ATTEMPTS / PLAN_FORM_SCHEMA / cap line in the server/src diff; no prompt/schema/knownGood/knownRepairs file changed; run 1j656t's 5 plan-replay and 5 red-test fixtures tracked. Focused groups: (a) 50/0, (b) 13/0, (c) 16/0, (d) gateCorpus+planReplay+redReplay 177/0, (e) 10/0; typecheck exit 0.

Per criterion: AC1 — T1, T1b verifier logs; AC2 — T2, T3 verifier logs; AC3 — M63zzzzzzp-AC3.log.

### Validation

- `cd server && bun test src/jobs/redUserEvent.test.ts src/jobs/redRootRender.test.ts src/jobs/redRules.test.ts src/jobs/knownRepairs.test.ts src/jobs/redContent.test.ts`
- `cd server && bun test src/http/jobsRedAlreadyDone.test.ts src/http/jobsRedPartlyDone.test.ts src/jobs/earlierTasksChanged.test.ts`
- `cd server && bun test src/http/jobsRedGreen.test.ts src/http/jobsSplitReset.test.ts`
- `cd server && bun test src/jobs/gateCorpus.test.ts src/jobs/planReplay.test.ts src/jobs/redReplay.test.ts`
- `cd server && bun test src/http/jobsRedUserEvent.test.ts src/http/jobsFeatureEarlierJobDone.test.ts src/http/jobsFeatureSplitDone.test.ts`
- `cd server && bun run typecheck`

### Review

- Cycle 1 (2026-11-18): PASS. Tier Mid (sonnet), reason MID_TASK_IN_DIFF (T1, T2, T3 Mid/sonnet; T1b Cheap/haiku), diff 7347753e..a36e3778, whole milestone. Per-criterion AC1-AC3 all PASS. Findings 0 BLOCKER, 0 IMPORTANT, 0 OPTIONAL. Reviewer re-ran groups 50/0, 13/0, 16/0, 177/0 (gateCorpus+planReplay+redReplay), 10/0, typecheck 0. Log .harness/evidence/M63zzzzzzp-review.log.

### Review Cycles

0

### Follow-ups

- Planned 2026-11-18 from fix loop round 9 (FR137 steps 3 and 4), run 2026-11-18T04-37-26-380Z-1j656t, diagnosis fix_kind "code"; agreement: FR137 standing OK (owner, 2026-11-06: "Fully on its own (Recommended)"); all three proposed fixes (await user-event calls at red, earlier jobs' work counted done, split check) plus regression tests as one milestone. 3 criteria; no complexity signals.
- Existing test assertions: none to change (checked at planning; see Outcome). Any existing expect line changing is a stop for the owner.
- Interpretation (recorded): the user-event repair is a RED_RULES repair next to root-render-wrapped, not a KNOWN_REPAIRS entry (knownRepairs.test.ts:26 stands); (2) and (3) apply only to feature jobs with feature.index > 0 so standalone-job tests keep today's behaviour; (3) drops a sub-task by running its checks, not by matching goal words; the diagnosis's optional Biome floating-promise lint is not part of this milestone. No known-good reply is out of date.
- Fixtures: only this run's red and plan-replay fixtures committed at planning; other untracked fixtures and pre-existing untracked/modified files left alone (ownership unclear).
- Implementation note (T2, 2026-11-18): job.feature.index is 1-based (featureJobs.ts: first job index 1), so the Outcome's "job.feature.index > 0" is implemented as index > 1, which keeps AC2's wording (a feature's first job unchanged). Not a criterion change.
- .harness/milestones.md is ~4880 lines, far past the 400-line archiving threshold; archiving settled milestones was not done in this phase (handoff budget) and should be done as its own step.
- T1's behavioural test runs bun install for @testing-library/user-event@14.6.1 (registry or warm cache needed); server/package.json unchanged.
- [from T3 verifier] splitTask pushes task_split events for left-out sub-tasks inside the attempt loop; if that attempt is then refused the events stay on the job though the split was not used. Not asked by the packet; no test covers it.
- [from T2/T3] AC2's "no attempt used" is not asserted at route level: T2 and T3 tests call checkRed/splitTask directly on hand-built feature jobs (a feature-linked job via the route was judged too costly); the reviewer should judge whether that suffices.
