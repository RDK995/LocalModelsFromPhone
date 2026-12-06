TASK M63zzzzq-T2 — Option A (bare bun:test globals handled when no bun:test import) + wire the red-stage per-edit check into jobs.ts + job-API tests (FR213 (1), (2), (3); AC212 (a), (c), (d); owner Option A 2026-11-12)

Tier: Mid (sonnet). Routing: reason_code ORDINARY_IMPLEMENTATION — extend a pure module built in T1, pass one optional argument at the red-stage edit call site, add new test files.

Read first: .harness/tasks/_M63zzzzq-rules.txt (session hard rules; obey all). FR213 in .harness/requirements.md (grep -n 'FR213' to find it) and AC212.
Read the milestone's "Owner decision 2026-11-12" bullet in .harness/milestones.md (grep -n 'Owner decision 2026-11-12' .harness/milestones.md) — it is the rule for part 1.

Context (decided in T1, commit 5f28a846 — keep these names):
- server/src/jobs/redEditCheck.ts exports `RedEditHandled { testFile; namesAdded; rewrites; taskCodeFileFor }`, `redEditRepairs(input)`, `filterRedTypecheck(output, red)`.
  runFileChecks (server/src/jobs/workerActions.ts) takes an optional 5th parameter `red?: RedEditHandled`; without it output is byte-for-byte as before.
- redContentCheck adds bun:test names only to an EXISTING bun:test import. The run's real attempt-2 draft (`import { countWords } from "./index";` with bare describe/it/expect, no bun:test import)
  gets namesAdded [] from it. The real draft text is in the committed fixtures: grep -rl aaba10c9 server/fixtures/red-tests (t1-a2*), and in
  .harness/evidence/e2e/2026-11-12T03-16-36-176Z-cm9zin/jobs/aaba10c9-*.json.
- jobs.ts per-edit check call sites: server/src/jobs/jobs.ts:3529 `runFileChecks(worktree, fileCommands, parsed.action.path)` followed by the error-turn regex at 3531,
  and jobs.ts:3921 (another call; find out what it is). taskRedGreen.ts has committedCodeFiles / packageNameOf (T1 may have exported them or added redEditInputs — check).

Goal:
1. Option A in redEditCheck.ts: when the test source has NO bun:test import, Cannot find name lines (TS2304/TS2582/TS2593) for bun:test globals
   (describe, it, test, expect, beforeEach, afterEach, beforeAll, afterAll, mock, spyOn, jest) mentioning the test file are handled too; the handled-items line
   then says bun test supplies them (e.g. `bun test supplies describe, it, expect when it runs the test`). Represent this in RedEditHandled (e.g. a new field
   `globalsSupplied: string[]` or a boolean) — do not change the meaning of namesAdded (it stays "what redContentCheck would add"). With a bun:test import present, behaviour is as T1 built it.
   T1's existing tests in redEditCheck.test.ts must keep passing with unchanged assertions; add new tests (new `test(...)` blocks or a new file) for the real draft.
2. In jobs.ts, ONLY in the red stage and ONLY when the applied edit's path is the task's test file, compute the RedEditHandled with redEditRepairs (same inputs as checkRedStage uses:
   task files, committed code files, package name, exists, fileOwners/laterJobFiles/outOfTask if available there) and pass it to runFileChecks. Every other stage/path passes nothing (unchanged).
   Not failed => the 3531 regex does not match => not an error turn. Do not touch checkRedStage/redContentCheck, prompts, schemas, the ladder, events.
   If the 3921 call site is also a red-stage test-file edit path, apply the same; if not, leave it and say why in the log.

Acceptance Criteria:
- M63zzzzq-AC1: redEditRepairs on the real attempt-2 draft (task files src/index.ts, package.json; test src/index.test.ts; src/index.ts not existing; src/countWords.ts committed; package name kit-typescript)
  names no bun:test name to add (namesAdded []) and no rewrite, and the red per-edit check (runFileChecks with red input, fake typecheck printing TS2307 './index' and TS2304/TS2593 'describe'/'it'/'expect'
  lines for src/index.test.ts) treats the describe/it/expect lines as handled because bun test supplies them (not failed, no "fix it", handled line says bun test supplies them and that "./index" is
  src/index.ts, the code the green stage writes); a draft WITH a bun:test import still names describe, it, expect to add (T1 test); the "@kit-typescript" rewrite (T1 test); the file on disk unchanged.
  Also: with the real draft plus an extra `Cannot find name 'Deno'` line it still fails ("The edit stays applied; fix it.") — Deno is not a bun:test global.
- M63zzzzq-AC4: new file server/src/http/jobsRedEditCheck.test.ts — a job-API test, modelled on an existing red-stage job-API test that runs the worker loop in a git worktree with the real per-edit
  typecheck (look at src/http/jobsRedCrash.test.ts, jobsRedTaskFileImport.test.ts, jobsRedMissingImport.test.ts, jobsWorkerEdits.test.ts for how they script worker replies and set typecheck commands;
  if real `bunx tsc` is impractical in the test worktree, use the same per-edit typecheck setup those tests use and say so). The worker writes the attempt-2 draft to src/index.test.ts then finishes:
  the edit turn's feedback has no "fix it" and has the handled-items line, the turn is not recorded as an error turn, and the red check accepts the test (red_passed) with no red_test_imports_added event.
- M63zzzzq-AC5: in the same new file, a green-stage edit whose per-edit typecheck reports TS2307 for a missing module still gets "The edit stays applied; fix it." as today.
- M63zzzzq-AC3 (keep): workerActions.test.ts and src/http/jobsWorkerEdits.test.ts pass unchanged.

Relevant Files:
- server/src/jobs/redEditCheck.ts, server/src/jobs/redEditCheck.test.ts, server/src/jobs/workerActions.ts, server/src/jobs/jobs.ts, server/src/jobs/taskRedGreen.ts, server/src/jobs/redContent.ts, server/src/jobs/redCrash.ts

Files Allowed To Change:
- server/src/jobs/redEditCheck.ts
- server/src/jobs/redEditCheck.test.ts (add tests only; existing assertions unchanged)
- server/src/jobs/workerActions.ts (runFileChecks only, only if needed for Option A wording)
- server/src/jobs/jobs.ts (the red-stage per-edit call site(s) only)
- server/src/jobs/taskRedGreen.ts (only exports/helper for inputs; no behaviour change)
- server/src/http/jobsRedEditCheck.test.ts (new)
- .harness/evidence/M63zzzzq-T2-worker.log

Constraints:
- Red first: write the new tests and see them fail before implementing; say so in the log.
- No existing test file edits other than ADDING tests to redEditCheck.test.ts (T1's file, part of this milestone); no prompt or schema change; no dependencies; follow existing code style (comments cite FR213 and owner Option A 2026-11-12).
- If any EXISTING test fails, do not edit it: return FAIL with file:line, expected and received verbatim.

Tests:
- cd server && bun test src/jobs/redEditCheck.test.ts src/jobs/workerActions.test.ts src/jobs/redContent.test.ts src/jobs/redCrash.test.ts src/jobs/taskRedGreen.test.ts
- cd server && bun test src/http/jobsRedEditCheck.test.ts src/http/jobsWorkerEdits.test.ts src/http/jobsRedCrash.test.ts src/http/jobsRedEndings.test.ts src/http/jobsRedTaskFileImport.test.ts src/http/jobsRedMissingImport.test.ts
- cd server && bun test src/jobs/planReplay.test.ts src/jobs/redReplay.test.ts src/jobs/redReplayCertain.test.ts
- cd server && bun run typecheck

Return:
- the worker Return contract (Summary, Files Changed, Tests Run, Validation Artifact, Result, Current Commit, Handoff Artifact, Completed Work, Remaining Work, Unresolved Issues).
  Write test output to .harness/evidence/M63zzzzq-T2-worker.log with pass/fail counts per command and the replay score lines verbatim (AFTER). State the new RedEditHandled shape.
