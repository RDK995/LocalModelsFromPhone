## M63zzzzzzz — Opening a whole page in a check waits for React to finish updating, task questions drop options the server cannot carry out, and a check failing the same way on any two attempts stops the job

Status: DONE

### Outcome

FR262 (AC261). Fix loop round 5's fix (FR137 steps 3 and 4). Run 2026-11-20T23-55-15-068Z-2ievnf, diagnosis `.harness/evidence/e2e/2026-11-20T23-55-15-068Z-2ievnf/diagnosis.md`, both traps' code parts of the proposed fix as this one milestone (fix_kind "code"; no prompt change). Agreement: FR137 standing OK (owner, 2026-11-06: "Fully on its own (Recommended)"). FR150's standing rule applies. Job 2 (8c8306ea) of e2e-list-screen went stuck: its locked scenario opened `src/index.html` with `I open the page`, typed "Buy milk" and clicked "Add", but `openPage` in server/check-menu/typescript/ken-menu.steps.ts keeps the pass-through act, so `interact` recorded the markup before React flushed and `pageNow` read that stale snapshot ("Hello from the screen kit Add") on every attempt although the app's own unit tests passed. The task question after attempt 4 offered process options ("Retry with a simpler implementation", "Ask for more context about the errors", "Abandon and report as failed"), and FR246 (3)'s same-failure stop missed because the attempt just before the last failed differently. After this milestone a React page opened with `I open the page` runs under React's act and the page steps read the live page; carriableTaskOptions drops ask-for-more-context options and meansStop treats abandon / report as failed as stop; a menu job with the same scenario, step and message failing on any two attempts becomes stuck with no task question.

Owns: FR262. Traces to: FR262, AC261, FR166, FR245, FR246, FR249, FR163, FR137, FR150. Depends on: M63zzzzzzy.

### Architecture

C16

### As-Built

`.harness/as-built/M63zzzzzzz.md` — RECORDED — 8/133 files attributed; component C16; 1 edge (test-only, C16 to C4); 1 claim mismatch: C16 has no ### C16 entry under ## Components in architecture.md (defined only in decisions D-M36-1, D-M53-1, D-M54-1)

### Acceptance Criteria

- [x] **M63zzzzzzz-AC1**: Page under act: openPage, when the project has react (loadAsProjectFile("react")), sets IS_REACT_ACT_ENVIRONMENT = true, sets the simulated page's act to React's act, and runs the module-script imports and the DOMContentLoaded / load dispatch inside await act(async () => { ... }); with no react the pass-through act and today's behaviour stay (AC261, FR262 (1)).
- [x] **M63zzzzzzz-AC2**: Live page: interact waits one macrotask after sim.act(...) before recording the markup, and pageNow returns the open simulated page's document.body.innerHTML when a page is open and the recorded page is not an error, else the recorded value (an error stays an error) (AC261, FR262 (2)).
- [x] **M63zzzzzzz-AC3**: Options and stop: carriableTaskOptions also drops ask-for-more-context / more-information options; meansStop also matches "Abandon and report as failed", "Give up and report it as failed", "Report as failed" and "Mark as failed"; every value in meansStop.test.ts's "does not match" list still returns false; FR246 (3)'s menu-job stop also fires when any two attempts of the task (not only the last two that reached a check) failed the same approved scenario at the same step with the same message at the scenario check, with a reason saying the screen check still sees the same result after the app's own tests passed; event task_locked_check_same_failure; no task question (AC261, FR262 (3) (4)).
- [x] **M63zzzzzzz-AC4**: Tests (new files only): a page fixture (index.html + main.tsx rendering a controlled input, an Add button and a ul of items with the project's React) passes I open the page -> I type "Buy milk" into "input" -> I click the button with the text "Add" -> the page contains the text "Buy milk", and the same fixture fails on the step file at Baseline (red seen); a no-React plain page still passes; this run's four options reduce to "Retry with a simpler implementation" and "Stop the job" kept with "Abandon and report as failed" meaning stop; a menu job failing A, B, A (same scenario, step, message on attempts 1 and 3) is stuck with task_locked_check_same_failure and no task question; a replay of this run's job 2 (fixtures 2026-11-20T23-55-15-068Z-2ievnf__8c8306ea) under the fixed step file passes its scenario check (AC261, FR262 (5)).
- [x] **M63zzzzzzz-AC5**: Git diff of existing test files from Baseline is empty (no existing test or assertion changes, including meansStop.test.ts, jobsTaskQuestionOptions.test.ts, the check-menu plain-page tests and FR246 (3)'s same-failure tests); no prompt, reply schema or server route changed; no known-good reply changed; this run's plan-replay and red-test fixtures are committed; server typecheck and the focused test groups pass with counts recorded (AC261).

### Baseline

c3eefafeac394ca34fc76e1e24fbe878134b2341 on m63zzzzzzz-react-page-act

### Evidence

- T1 — openPage under act + live page read + React page test   Mid (ORDINARY_IMPLEMENTATION), attempt 3, PASS — dd78679d; verifier: new 2/0, check-menu group 41/0, typecheck 0, replay 16/0; red at Baseline reproduced (.harness/evidence/M63zzzzzzz-T1-red.log, -T1-verifier.log)
- T2 — more-context options dropped; abandon/report as failed = stop   Cheap, attempt 1, PASS — ef3c408b; verifier 17/0, typecheck 0, replay 16/0; does-not-match list all false (.harness/evidence/M63zzzzzzz-T2-verifier.log)
- T3 — same-failure stop on any two attempts (A,B,A)   Mid (ORDINARY_IMPLEMENTATION), attempt 3, PASS — 66fd559b; verifier 13/0, typecheck 0, replay 16/0; red on Baseline jobs.ts reproduced (.harness/evidence/M63zzzzzzz-T3-verifier.log)
- T4 — replay of run 2ievnf job 2 scenario under fixed step file   Cheap, attempt 1, PASS — b597bcb0; verifier 3/0, typecheck 0, replay 16/0; fails with Baseline step file (.harness/evidence/M63zzzzzzz-T4-verifier.log)
- AC5: only new test files added (git diff c3eefafe..b597bcb0 -- '*.test.ts'); run 2ievnf fixtures already tracked; no prompt, reply schema, route or known-good reply in the diff.
- Housekeeping: M63zzzzzzx archived (2a78a6e6), archive byte-identical to the removed section.

### Validation

- `cd server && bun test ./src/jobs/checkMenuPlainPage.test.ts ./src/jobs/checkMenuPlainPageMenu.test.ts ./src/jobs/checkMenuStorage.test.ts ./src/jobs/checkMenuImpossibleOrder.test.ts ./src/jobs/interactionDepsPlainPage.test.ts`
- `cd server && bun test ./src/jobs/meansStop.test.ts ./src/http/jobsTaskQuestionOptions.test.ts`
- `cd server && bun test ./src/jobs/checkMenuReactPage.test.ts ./src/jobs/checkMenuReactPageReplay2ievnf.test.ts ./src/jobs/taskQuestionOptionsMoreContext.test.ts ./src/http/jobsLockedSameFailureAny.test.ts ./src/http/jobsLockedSameFailure.test.ts`
- `cd server && bun test ./src/jobs/planReplay.test.ts ./src/jobs/redReplay.test.ts`
- `cd server && bun run typecheck`

### Review

- Cycle 1 (2026-11-21): PASS — tier Mid, reviewer sonnet (reason IMPLEMENTATION_DIFF_MID_ONLY: T1/T3 Mid, T2/T4 Cheap); diff c3eefafe..0bae8508; AC1-AC5 all PASS; 0 BLOCKER, 0 IMPORTANT, 0 OPTIONAL; log `.harness/evidence/M63zzzzzzz-review.log`; no report file (PASS).

### Review Cycles

0

### Follow-ups

- Planned 2026-11-21 from fix loop round 5 (FR137 steps 3 and 4), run 2026-11-20T23-55-15-068Z-2ievnf, diagnosis fix_kind "code"; agreement: FR137 standing OK (owner, 2026-11-06: "Fully on its own (Recommended)"); both traps' fixes as one milestone (two or three tasks: page steps under act + live read, then options / stop rule, then the any-two-attempts stop).
- Existing test assertions: none to change. Any existing test changing, or any expect line changing, is a stop for the owner.
- Interpretation (recorded): the diagnosis's 2(b) offer of a locked-check send-back does not apply to a menu job (no step code to send back, FR163 (5)); for this run's menu job it is planned as widening FR246 (3)'s same-failure stop to any two attempts; the non-menu send-back rung is unchanged.
- Interpretation (recorded): the diagnosis's "add this list-screen reply to the known-good replay" is planned as a new replay test of this run's job 2 fixtures, not as a change to a saved known-good reply.
- Checked at planning: the list-screen known-good replies use `I open the component`, not `I open the page`, so no known-good reply is out of date.
- Checked at planning: FR246 (3)'s stop (jobs.ts, menu-job branch before the task question) compares only `prior` and the latest result; this run's attempt before the last failed on a missing /src/main.tsx, so it did not fire.
- Fixtures: only this run's red and plan-replay fixtures committed at planning; other untracked fixtures and pre-existing untracked/modified files left alone (ownership unclear).
- Size/shape check at pickup (2026-11-21): 5 criteria; real entry point present (AC4 runs the check-menu scenario via the step file and a menu job through the job route); one signal MULTIPLE_OUTCOMES (page under act vs task-question options/stop) -> seam check: AC4 and AC5 each span both outcomes, so a split would need reworded criteria; both traps come from one run's diagnosis; run as one milestone.
- As-built claim mismatch (pre-existing, not this milestone's change): C16 has no ### C16 entry under ## Components in architecture.md; it is defined only in decisions D-M36-1, D-M53-1, D-M54-1.
- T3: the first sub-task after a split inherits the parent ladder's scenarioFailures list (as FR175 (2) has it inherit the whole ladder); other sub-tasks start empty. No test covers the split path for this list.
- T2: isMoreContextOption is verb-led (ask/request/get/give me/gather/look up ... more context/information/details); a phrase like "Try again with more details" is kept.
- Untracked server/src/jobs/orkerTurn.ts (0 bytes, 2026-11-10) and server/scripts/e2e-runner-package.test.ts (2026-11-07) predate this milestone; left alone (ownership unclear).
