TASK M63zzzzzx-T3  (tier: Mid, model sonnet, reason_code ORDINARY_IMPLEMENTATION, detail: one retry branch in the green finish check path of jobs.ts plus a route test)

Read first: /Users/ryankenny/Projects/CodingHarnessv2/.harness/tasks/_M63zzzzzx-rules.txt (session rules; follow exactly).

Context: T1 added setTsconfigDom(worktree) in server/src/jobs/reactTsconfig.ts (set / unchanged / not_set{reason}). T2 (commit fb7f5640) wired it
before the red gate and before an .html task's first worker turn in jobs.ts, recording `tsconfig_dom_added` and committing tsconfig.json alone as
"ken-code: tsconfig DOM" via this.commitUnlessStopped(job.id, worktree, ["tsconfig.json"], "ken-code: tsconfig DOM") — read that T2 block in
climbLadder and reuse its shape (consider extracting a small private helper used by both, behaviour unchanged). Another task may be editing
server/src/http/jobsTsconfigDom.test.ts at the same time: do NOT touch that file.

Goal: FR240 (2) safety net. In the GREEN finish checks of a task (checkTask ~5157 runs lint/typecheck/unit/scenarios via runTaskChecks; its callers are
at ~4098, ~4172, ~4536 — read them and find the one(s) that judge a green finish; the red stage and the locked-typecheck send-back at ~4118 must
keep their behaviour), when the checks fail with check.check === "typecheck" and the output has a line matching either
   /TS2584\b.*'dom'/i   or   /TS2304\b.*Cannot find name '(document|window|HTML\w*Element)'/
and this task has not had the safety net yet (track once per task on the per-run ctx, like ctx.typecheckGoBacks), then call setTsconfigDom(worktree):
 - "set": push { kind: "tsconfig_dom_added", detail: `task <n>: added "DOM" to tsconfig.json lib (the typecheck asked for DOM)` }, save, commit
   tsconfig.json as its own "ken-code: tsconfig DOM" server commit (same commit-failure handling as T2's block), then run the task's checks
   again (checkTask) and judge the finish on that rerun's result. No ladder attempt is used by the safety net itself (the attempt counter is
   not incremented and the finish is not thrown away because of the first failing run). Make sure tsconfig.json is never included in the
   task's own commit and that the guard on changed files (files outside the task) does not count the server's tsconfig.json change against the
   worker (it is committed before the rerun, so it should not be in the diff — confirm).
 - "unchanged" or "not_set": today's handling unchanged (no new event needed).
 - a second qualifying failure in the same task: today's handling (ladder), no second tsconfig_dom_added.
The check that matches must run where the locked-typecheck send-back would otherwise see the same failure; put the safety net BEFORE that
send-back so a DOM-only failure is fixed by the server first.

Red -> Green -> Refactor: write the new route test first, see it fail, then implement.

Relevant Requirements: FR240 (2), (3); AC239. Milestone criterion M63zzzzzx-AC3.

Acceptance Criteria (new test file server/src/http/jobsTsconfigDomSafetyNet.test.ts; TypeScript starter kit, tsconfig "lib": ["ES2022"]; use a job
with NO interaction steps and a plan task listing only .ts files so T2's up-front paths do not fire; copy a route-test harness from
src/http/jobsRedGreenLockedTypecheck.test.ts / jobsRedGreen.test.ts / jobsTsconfigDom.test.ts (read only)):
 (1) the fake worker's green finish writes src/index.ts using `document.querySelector(...)` (real `tsc --noEmit` then fails with TS2584 ... 'dom';
     alternatively stub the typecheck command output if the harness stubs commands — say which you used): one tsconfig_dom_added event naming the
     task and "typecheck asked for DOM"; a "ken-code: tsconfig DOM" commit holding only tsconfig.json; tsconfig.json lib contains "DOM"; the checks
     ran again and passed; the task is accepted with the attempt count it would have had without the failure (ladder attempts not increased by
     the safety net — assert from the job's events/ladder record as the existing tests do); the task commit does not list tsconfig.json.
 (2) a second qualifying failure in the same task (e.g. typecheck stub keeps printing a TS2584 'dom' line after DOM is set): exactly one
     tsconfig_dom_added for the task, and the failure goes on to today's handling (an attempt is spent / the finish thrown away as today).
 (3) a typecheck failure without those lines (e.g. TS2322) gets no tsconfig_dom_added and tsconfig.json unchanged.
- R2, R1, GR, TC pass; the new file passes. No existing test file edited; existing expect lines unchanged.

Relevant Files:
- server/src/jobs/jobs.ts (checkTask ~5157 and its callers ~4098/~4172/~4536; lockedTypecheckSendBack ~4118; climbLadder ~3136 incl. T2's block; ctx creation ~2936)
- server/src/jobs/reactTsconfig.ts (setTsconfigDom)
- server/src/jobs/taskChecks.ts (runTaskChecks ~178, planChecks ~63)
- server/src/http/jobsRedGreenLockedTypecheck.test.ts, jobsRedGreen.test.ts, jobsTsconfigDom.test.ts (patterns; do not edit)

Files Allowed To Change:
- server/src/jobs/jobs.ts
- server/src/jobs/reactTsconfig.ts (only to add a small exported pure helper, e.g. typecheckAsksForDom(output): boolean)
- server/src/jobs/tsconfigDom.test.ts (only to add unit tests for that helper)
- server/src/http/jobsTsconfigDomSafetyNet.test.ts (new)

Constraints:
- Follow existing repository patterns. Do not change unrelated behaviour. No new dependencies. Do not weaken tests. No prompt/schema change.

Tests:
cd /Users/ryankenny/Projects/CodingHarnessv2/server && bun test src/http/jobsTsconfigDomSafetyNet.test.ts
then R2, R1, U1 (plus src/jobs/tsconfigDom.test.ts), GR, TC from the rules file, each its own foreground call.

Return:
- Summary
- Files changed
- Tests run (command, pass/fail counts)
- Test result (PASS/FAIL/BLOCKED)
- Unresolved issues
