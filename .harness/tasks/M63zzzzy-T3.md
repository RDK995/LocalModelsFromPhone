TASK M63zzzzy-T3 (fix cycle 1, finding 1 IMPORTANT; tier Top, model opus, reason_code CROSS_CUTTING: no-behaviour-change extraction of the red-stage lock decision out of workTask, the server's central job loop, plus labelling 77 excluded locking decisions from run diagnoses)

Session rules: read /Users/ryankenny/Projects/CodingHarnessv2/.harness/tasks/_M63zzzzy-fix1-rules.txt first and follow it exactly. Working directory: /Users/ryankenny/Projects/CodingHarnessv2 (branch m63zzzzy-gate-corpus-red-done is checked out).

Goal:
Make red-stage LOCKING decisions replayable and put them in the gate corpus. Pull the decision of which tests get locked (job.protected_tests) at the red stage in workTask out into an exported pure function with no behaviour change, then turn the 77 "locking" rows now in server/fixtures/gate-corpus/excluded.md into corpus cases (gate "red", kind "locking") replayed through that function, wherever the run's diagnosis settles the right answer. Rows the evidence does not settle stay in excluded.md with a reason that is about the evidence, not about tooling.

Relevant Requirements:
- .harness/requirements.md lines 4537-4549 (FR221: "red-stage acceptance, rejection and locking").
- .harness/milestones.md `## M63zzzzy` (lines ~3822-3885): criteria M63zzzzy-AC1 and M63zzzzy-AC4 (AC4 as amended: extraction to an exported pure function with no behaviour change is allowed).
- Review finding: .harness/reviews/M63zzzzy-cycle1.md, first IMPORTANT finding.

Acceptance Criteria:
- Read server/fixtures/gate-corpus/README.md, server/src/jobs/gateCorpus.test.ts and server/fixtures/gate-corpus/collect.ts first; follow the existing case format and add a locking adapter in gateCorpus.test.ts (red cases, already-done cases and their counts otherwise unchanged except that locking cases are added to the red counts and the excluded count falls accordingly).
- In server/src/jobs/jobs.ts, workTask (about lines 3492-3897; red-stage lock/unlock sites at about 3800, 3829, 3843): the decision of what goes into job.protected_tests becomes a call to a new exported pure function (no I/O, no worktree, no job mutation inside it; inputs are plain values the call site already has, e.g. the red test files/paths and the current protected list; output is the new protected list or an equivalent plain decision). The call site assigns/acts on the result exactly as the inline code did. The function may live in jobs.ts or in a new small module under server/src/jobs/ (e.g. server/src/jobs/redLock.ts). Do not touch the other protected_tests sites (climbLadder, sendRedTestBack, sendBackLockedChecks, writeAndProveChecks, guardAndCommit, etc.) unless they are literally the same inline decision being replaced by the same call.
- Each locking case stores the input the function needs as saved in the run (from jobs/*.json events/state in .harness/evidence/e2e/2026-*/) and its right answer with label_source (diagnosis.md path + short verbatim quote). Never guess; unsettled rows stay excluded with a reason about the evidence. If collect.ts generates cases/excluded.md, extend it so it regenerates them byte-identically.
- README.md: replace "locking is excluded" with the locking case format (short).
- Proof of no behaviour change: the existing focused tests that cover workTask's red-stage locking pass, unchanged, in two foreground groups:
  1. cd server && bun test src/http/jobsRedGreen.test.ts src/http/jobsRedSendBack.test.ts src/http/jobsLockedCheckSendBack.test.ts src/http/jobsRedScenariosClash.test.ts src/http/jobsRedIsolationClash.test.ts src/http/jobsLockedCheckReplay05.test.ts src/http/jobsRedTestShape.test.ts src/http/jobsFailFirst.test.ts
  2. cd server && bun test src/http/jobsLadder.test.ts src/http/jobsRedForcedSendBack.test.ts src/http/jobsRedNoTestChange.test.ts src/http/jobsRedCrash.test.ts src/http/jobsRefactor.test.ts src/http/jobsRecord.test.ts
  Run both groups BEFORE your change (record pass/fail counts) and AFTER; counts must match.
- Show it can fail: temporarily alter one locking case's right answer, run gateCorpus.test.ts, confirm it fails naming that case, restore exactly. Report command and failing line.
- Report: number of locking cases added, per-run counts for them, number of locking rows still excluded and their reasons, the printed count lines.

Relevant Files:
- server/src/jobs/jobs.ts (workTask), server/src/jobs/gateCorpus.test.ts, server/fixtures/gate-corpus/** 
- .harness/evidence/e2e/2026-*/{jobs/*.json,diagnosis.md,report.md} (read only)

Files Allowed To Change:
- server/src/jobs/jobs.ts (workTask red-stage lock decision only)
- server/src/jobs/redLock.ts (new, optional; any other single new module name under server/src/jobs/ is fine if you name it in your return)
- server/src/jobs/gateCorpus.test.ts
- server/fixtures/gate-corpus/**

Constraints:
- Follow existing repository patterns.
- Do not change unrelated behaviour. No behaviour change at all in workTask.
- Do not introduce dependencies.
- Do not weaken tests; no existing test file edited; do not relabel or remove any existing red or already-done case.

Tests:
cd /Users/ryankenny/Projects/CodingHarnessv2/server && bun test src/jobs/gateCorpus.test.ts && bun test src/jobs/redReplay.test.ts src/jobs/planReplay.test.ts src/jobs/alreadyDoneNeedsRed.test.ts && bun run typecheck
plus the two focused groups listed above (each in its own foreground call).

Return:
- Summary
- Files changed
- Tests run (with printed count lines and before/after counts for the two groups)
- Test result
- Locking cases added / still excluded (with reasons)
- Fail-demonstration command and output line
- Unresolved issues
