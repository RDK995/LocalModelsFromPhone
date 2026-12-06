## M63zzzm — A red-stage test that has no checks at all, or whose test body always throws, is turned down before it is locked

Status: DONE

### Outcome

FR183 (AC182). Fix loop round 3's fix (FR137 steps 3 and 4), during the job-model trial. Run 2026-11-09T19-44-39-431Z-rbu9pd, diagnosis `.harness/evidence/e2e/2026-11-09T19-44-39-431Z-rbu9pd/diagnosis.md`, its proposed fix (fix_kind "code"; no prompt change). Agreement: FR137 standing OK (owner, 2026-11-06: "Fully on its own (Recommended)"). FR150's standing rule applies. What failed: job 30a7f91b task 3 (create src/main.tsx) wrote red test src/main.test.tsx whose only body was `const mod = await import("./main");` then an unconditional `throw new Error("src/main.tsx should not exist yet in the red stage");`, with no expect(...) anywhere; FR181's checks passed it (it imports ./main; onlyFixedValueChecks needs at least one expect( call), FR182's check found nothing outside the task, the unit run failed with "Cannot find module './main'" which counted as red, so it was locked; every green attempt hit the throw, the loop guard fired, a fresh retry failed, and the job asked a task_question the unattended runner does not answer. Fix (FR183 (1)-(4)): (1) a pure helper in server/src/jobs/redTestShape.ts (e.g. hasNoChecks(source)) is true when the source has no expect( / expect. call (as EXPECT_CALL finds them, not obj.expect), no assert call (assert(, assert.<name>(, expectTypeOf(), no matcher call (.toBe, .toEqual, .toThrow, .toContain, .rejects, .resolves, any .to<Upper> call), and no throw inside an if/else block or a catch; comments and string literals do not count; onlyFixedValueChecks is not changed. (2) a pure helper (e.g. alwaysThrowingTests(source)) returns, in order, the names of it( / test( (and .only) calls whose callback body has a throw statement at the callback's own top level (not inside a nested block, loop, try/catch, switch, or nested function/arrow); comments and strings do not count. (3) checkRedStage (server/src/jobs/taskRedGreen.ts), when given taskFiles and a JS/TS test file, after FR181's (2) check and before FR182's check and the lint and unit run, turns red down with `Red stage: <test file> has no checks, so it can never pass. Check what the task's code does with expect(...).` for (1) and `Red stage: <test file> always throws in "<test name>"[, "<name>"], so it can never pass. Check what the task's code does with expect(...).` for (2); no unit command runs. Without taskFiles nothing changes. (4) Run rbu9pd's src/main.test.tsx (verbatim from the run's jobs/30a7f91b-f92d-4cd4-bfc0-c473957d5e48.json) is a fixture: turned down with task file src/main.tsx and no unit command; with its body replaced by expect(await import("./main")).toBeDefined(); it passes the step as a valid red. Unchanged: prompts, the green stage, the loop guard, the Python red path, FR181's and FR182's checks. Existing tests' assertions unchanged; job-API tests whose made-up red test has no checks or always throws may have that made-up answer edited with assertions unchanged (owner's standing class-level OK), each edit listed in Evidence. Any other existing expect line changing is a stop for the owner. Planned tasks: T0 archive M63zzzk detail to .harness/archive/ (Cheap); T1 pure helpers hasNoChecks and alwaysThrowingTests and their reasons in redTestShape.ts, unit tests appended to redTestShape.test.ts incl. the rbu9pd fixture (Cheap); T2 wiring in checkRedStage, direct tests appended to src/jobs/taskRedGreen.test.ts and a job-API test (e.g. in server/src/http/jobsRedTestShape.test.ts) for AC182 (d), plus any listed made-up answer edits (Mid). Signals: none (production files server/src/jobs/redTestShape.ts, server/src/jobs/taskRedGreen.ts; one outcome: a red test that can never pass because it checks nothing or always throws is turned down before it is locked). Built red, green, refactor. Focused tests only (owner 2026-10-18), from server/, each group run in the foreground, never backgrounded: group 1 `bun test src/jobs/redTestShape.test.ts src/jobs/taskRedGreen.test.ts src/jobs/taskPlanDerive.test.ts`; group 2 `bun test src/http/jobsRedTestShape.test.ts src/http/jobsRedCrash.test.ts src/http/jobsRedGreen.test.ts`; group 3 `bun test src/http/jobsRedGreenOldJob.test.ts src/http/jobsRedGate.test.ts`; group 4 `bun test src/http/jobsRedGateLabels.test.ts src/http/jobsRedGatePython.test.ts src/http/jobsPlanRedGreen.test.ts src/jobs/planReplay.test.ts`; then `bun run typecheck`; no full suite. The owner's real server (127.0.0.1:7789) is not touched, and the fix-loop driver is not started. No live run in this milestone; once DONE the same test feature runs again (fix loop).

Owns: FR183. Traces to: FR183, AC182, FR182, FR181, FR180, FR137, FR150, FR174, FR178. Depends on: M63zzzl.

### Architecture

C16

### As-Built

`.harness/as-built/M63zzzm.md` — RECORDED — 12/18 files attributed; components C16, C9; 1 edge; 3 claim mismatches: C9 untracked test not claimed (others' uncommitted work); 13 uncommitted files outside the milestone's commits; C16 has no ## Components entry (defined only in D-M36-1)

### Acceptance Criteria

- [x] **M63zzzm-AC1**: Pure helpers: hasNoChecks is true for run rbu9pd's src/main.test.tsx and for a test whose only mention of expect is in a comment or string, and false for a test with an expect( call, an assert call, a matcher call, or a throw inside an if; alwaysThrowingTests names the rbu9pd test and names nothing for a throw inside an if, a catch, a loop or a nested arrow function, nor for a throw only in a comment or string; inputs are not mutated (AC182 (a), (b), FR183 (1), (2), (4)).
- [x] **M63zzzm-AC2**: checkRedStage given task file src/main.tsx turns the rbu9pd fixture down with the new reason and runs no unit command for it, and accepts the expect(await import("./main")).toBeDefined() version as a valid red; without taskFiles it behaves as today. Through the job API, a red/green job whose worker writes such a test records check_failed with the new reason and the test is not locked (AC182 (c), (d), FR183 (3), (4)).
- [x] **M63zzzm-AC3**: git diff of existing test files from Baseline shows no changed or removed expect line; any made-up model answer edits are listed in Evidence; prompts, the green stage, the loop guard, onlyFixedValueChecks and FR182's check unchanged; the plan replay keeps every accepted id; server typecheck (`cd server && bun run typecheck`) and the focused test groups (each in the foreground) pass with counts recorded (AC182 (e), FR183 (5)).

### Baseline

8ea69ef9e6bd79837df94ec8d13694af6983c397 on m63zzzm-red-test-no-checks

### Evidence

- Size check: 3 criteria; signals none; AC2 exercises the job API. Not split.
- T0 archive M63zzzk: Cheap (haiku) attempt 1 PASS; milestones.md 3850 -> 3804, `.harness/archive/M63zzzk.md` 58 lines, cmp identical with HEAD lines 3273-3330; commit 82e87450; `.harness/evidence/M63zzzm-T0-verifier.log`.
- Fixture: run rbu9pd's src/main.test.tsx reconstructed from the job record (model_calls[38] protected-test text), sha256 673afa10...811c equal to the job's protected_tests hash; `.harness/tasks/M63zzzm-rbu9pd-main.test.tsx.txt`.
- T1 pure helpers hasNoChecks, alwaysThrowingTests, noChecksReason, alwaysThrowsReason (server/src/jobs/redTestShape.ts; tests appended to redTestShape.test.ts incl. the rbu9pd fixture with a sha256 guard): Cheap (haiku) attempt 1 PASS; verifier 78/0, typecheck 0; commit 54137789; `.harness/evidence/M63zzzm-T1-verifier.log`. AC1.
- T2 wiring (taskRedGreen.ts checkRedStage: always-throws then no-checks, after onlyFixedValueChecks and before FR182's outOfTaskPaths, no lint or unit run; 4 tests appended to taskRedGreen.test.ts incl. the throw-replaced-by-expect valid red really run; 1 job-API test appended to jobsRedTestShape.test.ts asserting the check_failed detail and that the test is not in protected_tests): Mid (sonnet) attempt 3 PASS; verifier 136/0, 20/0, 26/0, 36/0, typecheck 0; commit cbeae3d9; `.harness/evidence/M63zzzm-T2-verifier.log`. AC2.
- Made-up answer edits: none. No existing expect line changed or removed (verifiers: 0 removed lines in every existing test file). Production files changed: redTestShape.ts, taskRedGreen.ts only; prompts, green stage, loop guard, jobs.ts, onlyFixedValueChecks and FR182's check untouched. AC3.

### Validation

- `cd server && bun test src/jobs/redTestShape.test.ts src/jobs/taskRedGreen.test.ts src/jobs/taskPlanDerive.test.ts` 136/0; `bun test src/http/jobsRedTestShape.test.ts src/http/jobsRedCrash.test.ts src/http/jobsRedGreen.test.ts` 20/0; `bun test src/http/jobsRedGreenOldJob.test.ts src/http/jobsRedGate.test.ts` 26/0; `bun test src/http/jobsRedGateLabels.test.ts src/http/jobsRedGatePython.test.ts src/http/jobsPlanRedGreen.test.ts src/jobs/planReplay.test.ts` 36/0; `bun run typecheck` 0. Artifact `.harness/evidence/M63zzzm-T2-verifier.log`. Reviewer reruns.

### Review

Cycle 1: PASS (tier Mid, reviewer sonnet, reason ORDINARY_IMPLEMENTATION; diff 8ea69ef9..4453d0ee; AC1-AC3 PASS; findings 0 BLOCKER, 0 IMPORTANT, 1 OPTIONAL; log `.harness/evidence/M63zzzm-review.log`).

### Review Cycles

0

### Follow-ups

- Planned 2026-11-09 from fix loop round 3 (FR137 steps 3 and 4, job-model trial), run 2026-11-09T19-44-39-431Z-rbu9pd, diagnosis fix_kind "code"; agreement: FR137 standing OK (owner, 2026-11-06: "Fully on its own (Recommended)"). 3 criteria; signals none; one outcome.
- onlyFixedValueChecks is left unchanged (its 'false when there is no expect call' test stays); the new checks are separate helpers. A throw inside if/else/catch counts as a hand-written check.
- Not taken: the diagnosis's optional loop-guard change (send a job back to red when green keeps failing on an always-throwing locked test); still open from M63zzzk as its own plan.
- Seen in the run, not the cause: plan derivation added package names (@types/react, @types/react-dom) and a check argument with a leading slash (/src/main.tsx) to task file lists (plan_files_added); left for its own plan.
- Implementation 2026-11-09: always-throws is checked before no-checks so the rbu9pd fixture (caught by both) gets the always-throws reason, as FR183 (4) says it is turned down by (2). The code-only view blanks template literals whole (including ${...}) and does not treat regex literals specially; a check only inside a template interpolation is not counted (T1 verifier). Baseline tree had others' uncommitted e2e evidence and untracked files; not committed, not owned by this milestone.
- Review cycle 1 OPTIONAL (not taken): codeOnly in redTestShape.ts reads a regex literal containing a quote (e.g. /["']/) as the start of a string and blanks later code, so an always-throwing test after it could be missed (fails open); same limitation as the regex-literal note above. Reviewer's group 3 run was moved to the background by the shell's 120s limit and its output read after; not polled.


