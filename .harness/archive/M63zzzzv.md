## M63zzzzv — A test file that calls bun:test names with no bun:test import gets one import line added by the red check, so the green typecheck passes; and an accepted split keeps each scenario only on the sub-task that can make it pass

### Architecture

C16

### As-Built

`.harness/as-built/M63zzzzv.md` — RECORDED — components C16 (context C4); 1 claim mismatch: C16 has no ### C16 under ## Components in architecture.md (defined under ## Deviations, D-M36-1)

### Acceptance Criteria

- [x] **M63zzzzv-AC1**: Run 2026-11-12T15-25-06-342Z-ihrhde's red test (server/fixtures/red-tests/tests/2026-11-12T15-25-06-342Z-ihrhde__933708ab__t0-a1.json, only import ./word-count, calls describe/it/expect) through addMissingBunTestImports gains exactly one line `import { describe, it, expect } from "bun:test";` at the top with every other byte unchanged and added = [describe, it, expect]; through redContentCheck/redEditRepairs it gives importsAdded/namesAdded with those names and globalsSupplied empty; a real `tsc --noEmit` on the repaired file in a temp project with the kit's bun types exits 0 while the unrepaired file fails with TS2593/TS2304 (AC217, FR218 (1)).
- [x] **M63zzzzv-AC2**: Bounds of (1): a file with one named bun:test import gets names added exactly as before; two named imports, or only a star / default / side-effect / require bun:test import, leave the file unchanged; a name the file declares itself (e.g. `function describe`) or binds by another import is not added; a shebang and leading comment block stay above the new line; a Python test file is unchanged; a file with no bun:test import that calls no bun:test name is unchanged; a job-API red stage with such a draft records red_test_imports_added and the worktree file holds the new import line (AC217, FR218 (1), (3)).
- [x] **M63zzzzv-AC3**: Run 2026-11-12T15-25-06-342Z-ihrhde's split reply (server/fixtures/plan-replies/replies/2026-11-12T15-25-06-342Z-ihrhde__933708ab__split-1.json, its context, parent files) through acceptPlanReply in split mode leaves sub-task 1 (package.json) with no scenarios and sub-task 2 with all three, with one plan_scenarios_moved event naming each move from task 1 to task 2, even when src/word-count.ts exists on disk; rule (b) moves a scenario naming a later sub-task's file when no scenario is shared; a split where nothing is shared or misplaced has no such event; plan mode is unchanged; a split sub-task left with no scenarios runs its unit test command only (job-API test) (AC217, FR218 (2), (3)).
- [x] **M63zzzzv-AC4**: Every changed existing expect line is listed in Evidence by file:line, old -> new, and each is one the owner's 2026-11-12 OK covers (a test file with no bun:test import left unchanged / no import added / no red_test_imports_added / 'bun test supplies ...'); git diff of existing test files from Baseline changes no other expect line; prompts and schemas unchanged; the plan replay keeps every accepted id and the red replay gets none wrong outside known-wrong.json (before/after score line in Evidence); server typecheck and the focused test groups pass with counts recorded (AC217, FR218 (3), (4)).

### Baseline

4fc0d1057da9a9ec4182e924430a69eec98e7f4b on m63zzzzv-bun-test-import-split-scenarios (tree had only pre-existing others' changes, listed under Follow-ups, left uncommitted)

### Evidence

- Tasks (2026-11-12, implementation phase):
  - T0 — archive M63zzzzt detail (state file over 400 lines)   Cheap (haiku) attempt 1, PASS — routed Cheap: BOUNDED_LOW_RISK. Commit d4ca7289. Evidence `.harness/evidence/M63zzzzv-T0-worker.log`.
  - T3 — baseline replay score lines   Cheap (haiku) attempt 1, PASS — routed Cheap: BOUNDED_LOW_RISK. Commit d4ca7289. Evidence `.harness/evidence/M63zzzzv/replay-before.log`.
  - T1 — FR218 (1): import line for a file with no bun:test import; owner-OK'd assertion changes   Mid (sonnet) attempt 3, PASS — routed Mid: ORDINARY_IMPLEMENTATION. Commit fbc02cca. Evidence `.harness/evidence/M63zzzzv-T1-verifier.log`.
  - T2 — FR218 (2): split keeps each scenario only on the sub-task that can pass it; plan_scenarios_moved   Mid (sonnet) attempt 3, PASS — routed Mid: ORDINARY_IMPLEMENTATION. Commit 03e684c0. Evidence `.harness/evidence/M63zzzzv-T2-verifier.log`.
  - T4 — tighten three weak checks in T2's new tests (real scenario command filter, wait for task 2, assert r.ok)   Cheap (haiku) attempt 1, PASS — routed Cheap: BOUNDED_LOW_RISK. Commit ca1c213e. Evidence `.harness/evidence/M63zzzzv-T4-verifier.log`.
- AC1: T1 (fbc02cca) src/jobs/redCrashNoImport.test.ts:25 (ihrhde t0-a1 draft gains `import { describe, it, expect } from "bun:test";` on top, added=[describe,it,expect]), :30 (redContentCheck/redEditRepairs namesAdded set, globalsSupplied empty), :58 (real tsc fails TS2593/TS2304 unrepaired), :64 (real tsc exits 0 repaired) — .harness/evidence/M63zzzzv-T1-verifier.log CMD1 170 pass/0 fail exit 0
- AC2: T1 (fbc02cca) src/jobs/redCrashNoImport.test.ts:72,:80,:84,:91,:99,:107,:111,:115 (bounds); job-API: src/http/jobsRedEditCheck.test.ts:176-177 red_test_imports_added recorded and worktree file holds the import line — .harness/evidence/M63zzzzv-T1-verifier.log CMD1 170/0, CMD2 11/0, exit 0
- AC3: T2 (03e684c0) + T4 (ca1c213e) src/jobs/planAcceptSplitScenarios.test.ts:40 (ihrhde split-1 replay, word-count.ts present and absent: task1 [], task2 all three, one plan_scenarios_moved), :52 (rule b), :67 (no event), :82 (plan mode unchanged, r.ok asserted); job-API src/http/jobsSplitNoScenarios.test.ts:168 (sub-task 1 unit check only `bun test <test>`, no task-0 scenarios check, job reaches task 2, not stuck) — .harness/evidence/M63zzzzv-T2-verifier.log (53/0, 23/0), .harness/evidence/M63zzzzv-T4-verifier.log (7/0, exit 0)
- AC4: Changed existing expect lines (git diff 4fc0d105..HEAD), all of the owner-OK'd kind (file with no bun:test import left unchanged / no import / no event / 'bun test supplies' message): jobsRedEditCheck.test.ts:173 'bun test supplies describe, it, expect when it runs the test' -> 'the server adds describe, it, expect to the bun:test import'; :176 not.toContain('red_test_imports_added') -> toContain; :177 toBe(REAL_DRAFT) -> toBe(import line + REAL_DRAFT); redCrash.test.ts:224 noImport {source: noImport, added: []} -> {import { describe } line + noImport, added: [describe]}; :388 (default import from 'expect', no bun:test import) {source, added: []} -> {import { describe } line + source, added:[describe]}; :395 (namespace import from 'vitest', no bun:test import) same old -> new; redEditCheck.test.ts:151 namesAdded [] -> [describe,it,expect]; :153 globalsSupplied toContain('describe') -> toEqual([]); :163 message 'bun test supplies describe, it, expect when it runs the test' -> 'the server adds describe, it, expect to the bun:test import'; :173 same message change. Only it() titles otherwise changed (redCrash.test.ts:221, redEditCheck.test.ts:150,:159, jobsRedEditCheck.test.ts:166). redCrash.test.ts:225 star import unchanged. Production files changed: redCrash.ts, redEditCheck.ts, planAccept.ts, splitScenarioPlace.ts (new); no prompt or schema file.
- AC4: Replays: before (.harness/evidence/M63zzzzv/replay-before.log, HEAD 4fc0d105) `accepted 40 of 175, 130 context incomplete` / `red tests: good accepted 36 of 40, fake turned down 5 of 5, unlabelled accepted 44 of 71, 5 context incomplete`; after (.harness/evidence/M63zzzzv-T4-verifier.log CMD2, at T4 tree) identical lines, same five plan and four red messages; 16 pass/0 fail exit 0; redReplayCertain in T2 verifier CMD3 20/0.
- AC4: Typecheck `bun run typecheck` exit 0 (T4 verifier CMD3). Focused groups: red jobs 170/0, red http 11/0 (T1 verifier); planAccept group 53/0, split http group 23/0 (T2 verifier); T4 files 7/0.

### Validation

- `cd server && bun test src/jobs/redCrashNoImport.test.ts src/jobs/redCrash.test.ts src/jobs/redEditCheck.test.ts src/jobs/redContent.test.ts src/jobs/redTestShape.test.ts`
- `cd server && bun test src/http/jobsRedEditCheck.test.ts src/http/jobsRedCrash.test.ts src/http/jobsRedTestShape.test.ts`
- `cd server && bun test src/jobs/planAcceptSplitScenarios.test.ts src/jobs/planAccept.test.ts src/jobs/planAcceptSplitGoalFiles.test.ts src/jobs/planAcceptProjectCommand.test.ts src/jobs/planAcceptKeepsWorkingOnly.test.ts src/jobs/planAcceptPathTidy.test.ts src/jobs/taskPlanScenarioFiles.test.ts`
- `cd server && bun test src/http/jobsSplitNoScenarios.test.ts src/http/jobsPlanSharedScenario.test.ts src/http/jobsLadder.test.ts src/http/jobsSplitNewTest.test.ts src/http/jobsSplitReset.test.ts src/http/jobsSplitFreshLadder.test.ts`
- `cd server && bun test src/jobs/redReplay.test.ts src/jobs/redReplayCertain.test.ts src/jobs/planReplay.test.ts`
- `cd server && bun run typecheck`

### Review

- Cycle 1: PASS — tier Mid, model sonnet (MID_ROUTED_TASK_IN_DIFF: T1/T2 Mid, T0/T3/T4 Cheap), scope whole milestone diff 4fc0d105..bdefcf57; every criterion AC1-AC4 PASS; 0 BLOCKER, 0 IMPORTANT, 0 OPTIONAL; reviewer re-ran red group 170/0, red http group 11/0, planAccept group 53/0, split http group 23/0, plan+red replays 16/0, redReplayCertain 4/0 (plan accepted 40 of 175, red good 36/40, fake 5/5 — unchanged), typecheck 0; reviewer log `.harness/evidence/M63zzzzv-review.log`.

### Review Cycles

0

### Follow-ups

- Planned 2026-11-12 from fix loop round 3 (FR137 steps 3 and 4), run 2026-11-12T15-25-06-342Z-ihrhde, diagnosis fix_kind "code"; agreement: FR137 standing OK (owner, 2026-11-06: "Fully on its own (Recommended)"). 4 criteria; signals none; one outcome (a red/green task whose test file lacks the bun:test import no longer fails the green typecheck every attempt, and a split no longer gives a sub-task checks it cannot pass).
- Existing test assertions: changed only under the owner's 2026-11-12 OK quoted in the Outcome (redCrash.test.ts:224 noImport case; redEditCheck.test.ts:151-154, :163, :173; jobsRedEditCheck.test.ts:173, :176, :177, and any further assertion of that same kind); redCrash.test.ts:225 (star import unchanged) stays as it is. Each changed expect line must be listed in Evidence by file:line, old -> new. Checked at planning that no existing split test asserts a scenario kept on two sub-tasks (planAccept.test.ts split cases name disjoint scenarios; jobsPlanSharedScenario.test.ts:150 already expects [[], [S]]). Any OTHER existing test assertion change is still a stop for the owner.
- Interpretation (recorded): diagnosis steps 1 and 2 both taken. 'No bun:test import' means BUN_TEST_IMPORT (redEditCheck.ts) finds none, so a star-only file stays as redCrash.test.ts:225 expects. Rule (2)(b) ignores whether the file is on disk because the split resets the worktree to the last commit. Run ihrhde's plan-reply fixtures (server/fixtures/plan-replies/replies/2026-11-12T15-25-06-342Z-ihrhde__933708ab__{plan-1,plan-2,plan-3,split-1}.json) and red-test fixture (server/fixtures/red-tests/tests/2026-11-12T15-25-06-342Z-ihrhde__933708ab__t0-a1.json) committed with this plan. Round log entry is Run 69.
- Not in scope (follow-up): the first split sub-task inherits the parent's ladder (FR175 (2)), so it starts with the parent's attempts used.
- Pre-existing untracked/modified files left alone and not committed (ownership unclear): reports/, research_notes/, other server/fixtures/ plan-replies and red-tests jsons, server/scripts/e2e-runner-package.test.ts, server/src/jobs/orkerTurn.ts, .harness/as-built/M63zzt.md, .harness/tasks/M63zzzzq-T2.md, .harness/evidence/review-bench/, and the modified .harness/evidence/e2e/ driver files.
- redCrash.test.ts:384 and :391 test titles still say 'leaves ... unchanged' though their assertions now expect the import line added (owner OK covered assertions only; titles left as found).
- .harness/milestones.md is ~4260 lines, over the 400-line archive threshold; T0 archived M63zzzzt only. Further archiving of settled milestones is due in a later phase.
