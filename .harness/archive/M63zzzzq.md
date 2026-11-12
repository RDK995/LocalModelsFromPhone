## M63zzzzq — In the red stage, the check after each edit of the task's test file no longer tells the worker to fix what the server repairs itself at the red check or the expected missing task file, and says what the server will do instead, so a worker does not delete a good failing test

### Architecture

C16

### As-Built

.harness/as-built/M63zzzzq.md — RECORDED; component C16; 6 of 49 files attributed, 1 cross-component edge (C16 test to C4 createServer, test-only); claim mismatches NONE (C16 defined in D-M36-1, no ### C16 entry under ## Components)

### Acceptance Criteria

- [x] **M63zzzzq-AC1**: The in-memory edit-time repair for run 2026-11-12T03-16-36-176Z-cm9zin's aaba10c9 task 2 attempt-2 draft (import { countWords } from "./index" with bare describe/it/expect and no bun:test import; task files src/index.ts, package.json; test src/index.test.ts) names no bun:test name to add and no rewrite, and the red-stage per-edit check treats its 'describe'/'it'/'expect' Cannot find name lines as handled because bun test supplies them; for a draft with a bun:test import it names describe, it, expect to add; for import from "@kit-typescript" with package name kit-typescript it names the rewrite to "./index"; the file on disk is not changed (AC212 (a), FR213 (1); owner Option A 2026-11-12).
- [x] **M63zzzzq-AC2**: The red-stage per-edit check given typecheck output whose only lines for src/index.test.ts are TS2307 './index' (src/index.ts not existing) and TS2304/TS2593 'it'/'expect' reports not failed, has no "fix it", and has the handled-items line naming the bun:test names and that "./index" is src/index.ts, the code the green stage writes; with an extra "Cannot find name 'Deno'" line it fails ("The edit stays applied; fix it.") showing only that line plus the handled-items line (AC212 (b), FR213 (2)).
- [x] **M63zzzzq-AC3**: runFileChecks called without the red-stage input gives byte-for-byte the same output as before for the same command results; workerActions.test.ts and jobsWorkerEdits.test.ts pass unchanged (AC212 (b), FR213 (3)).
- [x] **M63zzzzq-AC4**: A job-API test (red stage through the worker loop in a git worktree, real per-edit typecheck) where the worker writes the attempt-2 draft then finishes: the edit turn's feedback has no "fix it" and has the handled-items line, the turn is not recorded as an error turn, and the red check accepts the test (red_passed) with no red_test_imports_added event, as today for that draft (AC212 (c), FR213 (1), (2); owner Option A 2026-11-12).
- [x] **M63zzzzq-AC5**: A green-stage edit whose per-edit typecheck reports the same TS2307 for a missing module still fails with "The edit stays applied; fix it." as today (AC212 (d), FR213 (3)).
- [x] **M63zzzzq-AC6**: git diff of existing test files from Baseline shows no changed or removed expect line; schemas and prompts unchanged; run 2026-11-12T03-16-36-176Z-cm9zin red-test and plan-reply fixtures committed; the plan replay keeps every accepted id and the red replay gets none wrong outside known-wrong.json (before/after score line in Evidence); server typecheck and the focused test groups pass with counts recorded (AC212, FR213 (3), (4)).

### Baseline

88131544f1bb796efa79f74e338bb2c1bbd98d4d on m63zzzzq-red-edit-check-handled

### Evidence

- T1 — redEditCheck.ts + runFileChecks red input   Mid (ORDINARY_IMPLEMENTATION), attempt 3, PASS — commit 5f28a846; verifier .harness/evidence/M63zzzzq-T1-verifier.log: `bun test src/jobs/redEditCheck.test.ts src/jobs/workerActions.test.ts src/jobs/redContent.test.ts src/jobs/redTaskFileImport.test.ts src/jobs/redCrash.test.ts src/jobs/taskRedGreen.test.ts` exit 0, 131 pass 0 fail; replay `bun test src/jobs/planReplay.test.ts src/jobs/redReplay.test.ts src/jobs/redReplayCertain.test.ts` exit 0, 20 pass 0 fail; `bun run typecheck` exit 0; no existing test file changed.
- Replay score BEFORE (worker, at 88131544, .harness/evidence/M63zzzzq-T1-worker.log): `accepted 40 of 163, 118 context incomplete`; `red tests: good accepted 34 of 38, fake turned down 5 of 5, unlabelled accepted 42 of 69, 5 context incomplete`. AFTER T1 (verifier): identical.
- AC1: T1's test passes on a variant draft with `import { test } from "bun:test"`; on the run's real draft redContentCheck names nothing to add (see escalation). AC2: passes for that variant. AC3: passes; verifier notes the check is a literal header plus toContain, not one full literal. AC4, AC5, AC6: not started (T2 not routed).
- T2 — Option A + jobs.ts red-stage wiring + job-API test   Mid (ORDINARY_IMPLEMENTATION), attempt 3 INTERRUPTED (earlier phase cut off, uncommitted work left) -> continued at Mid from handoff .harness/tasks/M63zzzzq-T2-handoff.md, PASS — commit 57076f5f; verifier .harness/evidence/M63zzzzq-T2-verifier.log: group 1 (redEditCheck, workerActions, redContent, redCrash, taskRedGreen) exit 0, 121 pass 0 fail; group 2 (jobsRedEditCheck, jobsWorkerEdits, jobsRedCrash, jobsRedEndings, jobsRedTaskFileImport, jobsRedMissingImport) exit 0, 18 pass 0 fail; replay (planReplay, redReplay, redReplayCertain) exit 0, 20 pass 0 fail; `bun run typecheck` exit 0.
- Replay score AFTER T2 (verifier): `accepted 40 of 163, 118 context incomplete`; `red tests: good accepted 34 of 38, fake turned down 5 of 5, unlabelled accepted 42 of 69, 5 context incomplete` — identical to BEFORE.
- AC1: redEditCheck.test.ts "Option A" block on the real draft: namesAdded [], rewrites [], exact handled line "bun test supplies describe, it, expect when it runs the test; \"./index\" is src/index.ts, the code the green stage writes, so keep the import."; not failed; Deno line still fails; T1 bun:test-import and @kit-typescript tests unchanged. AC2: T1+T2 filter/runFileChecks tests. AC3: workerActions.test.ts and jobsWorkerEdits.test.ts pass unchanged. AC4: src/http/jobsRedEditCheck.test.ts "AC4" (handled line, no "fix it", no error-turn regex match, red_passed, no red_test_imports_added). AC5: same file "AC5" (green-stage TS2307 './nope' -> "The edit stays applied; fix it."). AC6: no removed line in any test file since 88131544; no prompt/schema change; cm9zin fixtures tracked since 88131544; replay unchanged; counts above.

### Validation

- `cd server && bun test src/jobs/redEditCheck.test.ts src/jobs/workerActions.test.ts src/jobs/redContent.test.ts src/jobs/redCrash.test.ts src/jobs/taskRedGreen.test.ts src/jobs/redTaskFileImport.test.ts src/jobs/redMissingImport.test.ts`
- `cd server && bun test src/http/jobsRedEditCheck.test.ts src/http/jobsWorkerEdits.test.ts src/http/jobsRedCrash.test.ts src/http/jobsRedEndings.test.ts src/http/jobsRedTaskFileImport.test.ts src/http/jobsRedMissingImport.test.ts`
- `cd server && bun test src/jobs/planReplay.test.ts src/jobs/redReplay.test.ts src/jobs/redReplayCertain.test.ts`
- `cd server && bun run typecheck`

### Review

Cycle 1 (2026-11-12): PASS — tier Mid, model sonnet, reason MID_ROUTED_TASK_IN_DIFF, whole milestone, diff 88131544..ef082ce9; AC1-AC6 PASS; 0 BLOCKER, 0 IMPORTANT, 0 OPTIONAL; reviewer re-ran focused groups 151/0, job-API 18/0, replays 20/0 (score lines unchanged from before), typecheck 0, no removed expect line, no prompt or schema changed (.harness/evidence/M63zzzzq-review.log).

### Review Cycles

0

### Follow-ups

- Planned 2026-11-12 from fix loop round 7 (FR137 steps 3 and 4), run 2026-11-12T03-16-36-176Z-cm9zin, diagnosis fix_kind "code"; agreement: FR137 standing OK (owner, 2026-11-06: "Fully on its own (Recommended)"). 6 criteria; signals none; one outcome.
- Interpretation (recorded): both diagnosis parts taken; part 1's repairs are computed in memory at edit time and not written back, because writing them at edit time would move the red check's existing repair events and feedback (src/http/jobsRedCrash.test.ts AC173 (c) counts one red_test_imports_added event before red_passed; src/http/jobsRedEndings.test.ts AC199 expects "The server changed ..." in the reply after finish) and so change existing tests' assertions; the red check still writes and reports every repair (FR150). Part 2 is limited to relative specifiers resolving to a task code file, plus specifiers the repairs rewrite, so a missing dependency or a made-up alias such as "@/" still fails the edit. New tests go in new files (e.g. src/jobs/redEditCheck.test.ts, src/http/jobsRedEditCheck.test.ts), added to the validation commands when written.
- No existing test is expected to need an assertion change: runFileChecks keeps its output without the new red-stage input, and the red check is untouched. If any existing expect line has to change, that is a stop for the owner (the e2e driver's session rule).
- The 2026-11-12T03-16-36-176Z-cm9zin red-test fixtures (aaba10c9 t0-a1, t1-a1, t1-a1-2, t1-a2, t1-a2-2, t1-a3) and plan-reply fixtures (aaba10c9 plan-1, split-1..split-4) are committed with this plan; they hold the final (deleted-body) test files, so none is labelled in labels.json at planning.
- BLOCKED 2026-11-12 (Human Escalation Contract):

  Problem:
  Two acceptance criteria describe the run's attempt-2 test draft as something the red check repairs, but the red check does not repair it. The real draft (job aaba10c9 JSON in the cm9zin run folder) is `import { countWords } from "./index";` with describe/it/expect and NO bun:test import. addMissingBunTestImports (redCrash.ts:237, addCalledBunTestNames) adds names only to an existing single named bun:test import, so redContentCheck on that draft gives importsAdded [] and reason null (probe: {"reason":null,"importsAdded":[],"changed":false}). M63zzzzq-AC1 requires the edit-time repair (defined by FR213 (1) as what redContentCheck would change) to name describe, it, expect for that draft; M63zzzzq-AC4 requires one red_test_imports_added event 'as today', and today there are none. Making either true needs a red-check change, which FR213 (3) rules out. As written, FR213 (2)(a) would still fail the real draft's edit on the 'it'/'expect' typecheck lines, so the milestone would not fix the failure it was planned for.

  Requirement/milestone affected:
  FR213 (1), (2)(a), (4)(a), (c); AC212 (a), (c); M63zzzzq-AC1, M63zzzzq-AC4 (T2 not started)

  Attempts made:
  1. T1 (Mid, PASS, commit 5f28a846) built the edit-time repair and filter as written; its worker reported that addMissingBunTestImports adds nothing without a bun:test import, and tested AC1 on a variant draft with `import { test } from "bun:test"`.
  2. Orchestrator extracted every src/index.test.ts edit from .harness/evidence/e2e/2026-11-12T03-16-36-176Z-cm9zin/jobs/aaba10c9-3bd7-48e0-839b-b2553187569e.json: the './index' + describe/it/expect draft has no import line other than countWords.
  3. Orchestrator ran redContentCheck on that draft (task files src/index.ts, package.json; src/countWords.ts committed; package name kit-typescript): reason null, importsAdded [], source unchanged. No other repair in redContent.ts/redCrash.ts adds a bun:test import line when none exists.

  Remaining issue:
  Decide what the edit-time check does with bare describe/it/expect when the test has no bun:test import, and amend AC1/AC4 to match. T2 (wire into jobs.ts red edit branch; job-API test src/http/jobsRedEditCheck.test.ts for AC4, AC5) waits on this.

  Recommended decision:
  Option A: in the red stage only, also treat 'Cannot find name' lines for bun:test names (describe, it, test, expect, beforeEach, ...) as handled when the test file has no bun:test import, because bun test supplies them as globals when it runs the test and the red check already accepts that draft (reason null); the handled line says bun test supplies them. Amend AC1 to 'names no bun:test name to add and no rewrite for the real draft; names describe, it, expect for a draft with a bun:test import' and AC4 to 'no red_test_imports_added event, as today'. Red check, events and existing tests unchanged. Option B (red check adds a missing bun:test import line) changes red-check events and replay behaviour and may need existing assertions changed.
- 2026-11-12 implementation phase: T1 accepted (5f28a846); BLOCKED before T2 on AC1/AC4 vs the run's real attempt-2 draft (no bun:test import, redContentCheck adds no names) — see Escalation. 6 criteria (size note). Archiving not applied: milestones.md is 4260 lines but 304 of 308 milestones already carry Detail: pointers; the rest are M63zzzzp (most recently settled, not archivable), M63zzzzq (active), M64 (BLOCKED) and M63zzzzo (DONE; archiving it saves about 57 lines, left for the next phase that archives).
- Owner decision 2026-11-12 (asked in the top session; answer word for word: "Quick check ignores it (Recommended)"): Option A. In the red stage only, the per-edit check also treats TS2304/TS2582/TS2593 "Cannot find name" lines for bun:test names (describe, it, test, expect, beforeEach, afterEach, beforeAll, afterAll, mock, spyOn, jest) as handled when the test file has no bun:test import, because bun test supplies them as globals and the red check already accepts that draft (reason null); the handled-items line says bun test supplies them. AC1 and AC4 amended to match. Red check, its events and existing tests unchanged. Status BLOCKED -> IN_PROGRESS; T2 may proceed.
- 2026-11-12 implementation phase (after Option A): T2 accepted (57076f5f). The uncommitted globalsSupplied/jobs.ts/jobsRedEditCheck.test.ts work in the tree was an interrupted Mid attempt; a fresh Mid worker continued it from a handoff and the verifier confirmed it before commit. jobs.ts ~3924 runFileChecks call is the refactor loop (refactorTask), left unchanged. AC4's job-API test uses a per-file shell script as the typecheck_file command rather than bunx tsc, and checks 'not an error turn' through the regex jobs.ts uses to set isError rather than the recorded turn outcome. T2 red-first shown by the worker (globalsSupplied forced to [] -> 3 of 17 fail), not re-run by the verifier. Tiers: T1 Mid, T2 Mid. Archiving: M63zzzzo detail moved unchanged to .harness/archive/M63zzzzo.md (stub keeps heading, Status, Outcome, Detail pointer); the remaining non-archived milestones are M63zzzzp (most recently settled), M63zzzzq (active) and M64 (BLOCKED).

