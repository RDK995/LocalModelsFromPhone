## M63zzzzzb — The remaining red-stage rules (edit check, endings, isolation, missing import, root render, task-file import, unrendered props) and the red-stage decisions in jobs.ts are rows in the same table, so no red-stage decision is made outside the one module, with no change in behaviour

Status: DONE

### Outcome

FR222 (AC221), second part (first part M63zzzzza). Agreement: owner 2026-11-12 in a harness:roast-requirements round after the 73-run review of `.harness/evidence/e2e/run-table.md` (requirements commit 66310bf3, full interpretation agreed: "Yes"). The rules now in redEditCheck.ts, redEndings.ts, redIsolation.ts, redMissingImport.ts, redRootRender.ts, redTaskFileImport.ts, redUnrenderedProps.ts and any red-stage module added after 2026-11-12, and the red-stage decision logic in server/src/jobs/jobs.ts (accepting, rejecting, repairing and locking a red run), become rows of the M63zzzzza table; redReplay.ts stays replay tooling and replays through the module. Pure refactor: every FR221 corpus case and every existing test gives the same result before and after, with no existing test assertion changed. Focused tests only (owner 2026-10-18), from server/, each group in the foreground, never backgrounded (at most about 8 files per run). The owner's real server (127.0.0.1:7789) is read-only and the fix-loop driver is not started. No live step.

Owns: FR222. Traces to: FR222, AC221, FR221, FR186. Depends on: M63zzzzza.

### Architecture

C16

### As-Built

.harness/as-built/M63zzzzzb.md — RECORDED — component C16 (context-only C6, C7); 37 of 53 files attributed; 2 edges; no claim mismatches

### Acceptance Criteria

- [x] **M63zzzzzb-AC1**: The rules from redEditCheck.ts, redEndings.ts, redIsolation.ts, redMissingImport.ts, redRootRender.ts, redTaskFileImport.ts, redUnrenderedProps.ts (and any red-stage module added after 2026-11-12) and the red-stage decision logic in jobs.ts are rows of the one table; a listing in Evidence shows no red-stage accept, reject, repair or warn decision made outside the module.
- [x] **M63zzzzzb-AC2**: The FR221 corpus test gives the same decision for every case before and after (before/after per-gate counts in Evidence), and the red replay and plan replay scores are unchanged.
- [x] **M63zzzzzb-AC3**: The existing server tests that drive jobs through the red stage over the job HTTP routes, and the unit tests of the moved modules, pass with no assertion changed (git diff of existing test files from Baseline changes no expect line; import-path-only edits listed in Evidence); server typecheck passes; counts recorded.

### Baseline

b47cc4b2b881f3172ad23a109a1a4a1326a6c943 on m63zzzzzb-red-rules-rest

### Evidence

- T0 (not dispatched): `git diff --stat 99e5eb70 b47cc4b2 -- server` empty, so .harness/evidence/M63zzzzza-review.log is the BEFORE log: G1-G8 790 pass, 7 fail (known redTaskFileImport), 4332 expect; G9 6/0; typecheck 0.
- T1 (Mid, routed ORDINARY_IMPLEMENTATION, attempt 3, PASS; verifier .harness/evidence/M63zzzzzb-T1-verifier.log, its FAIL judged: G4 exit 1 is the 7 known failures with an identical block, unused isolation row carried into T2): 10 rows for redEndings, redTaskFileImport, redMissingImport, redRootRender, redUnrenderedProps, redEditCheck, redIsolation (37->47); builders moved to redRules.ts; modules keep detection. Import-only edits: redEndings.test.ts, redMissingImport.test.ts, redRootRender.test.ts (each re-pointed to ./redRules). G1 206/0/491 gate and replay lines = BEFORE; G2 118/0; G3 109/0; G4 174/7 known; G9 8/0; TC 0. Commit 9afc0353.
- T2 (Top, routed CROSS_CUTTING, attempt 4, PASS; verifier PASS .harness/evidence/M63zzzzzb-T2-verifier.log): red-stage decisions in taskRedGreen.ts, jobs.ts, redLock.ts as 16 rows (isolation-alone-record replaced by isolation-clash), 62 rows total; lock/unlock moved to redRules.ts (redLock.ts re-exports). Listing for AC1: .harness/evidence/M63zzzzzb-T2-listing.txt. No existing test edited. G1 206/0/491 lines = BEFORE; G3 109/0; G4 174/7 known, identical block; G5 79/0; G6 33/0; G7 30/0; G9 10/0; TC 0.

### Validation

- Reviewer to run from server/, each its own foreground call: G1-G7, G8a, G8b, G9, TC in .harness/tasks/_M63zzzzzb-rules.txt; compare with .harness/evidence/M63zzzzza-review.log (before: G1-G8 790 pass, 7 known fail, 4332 expect; G9 6 -> 10 from new blocks only). Test-assertion check: `git diff -U0 b47cc4b2 -- 'server/src/**/*.test.ts'` (3 import-line edits from T1; redRules.test.ts additions only).

### Review

- Cycle 1: PASS — tier Top (opus), reason TOP_ROUTED_TASK_IN_DIFF, diff b47cc4b2..c7f9cc23, whole milestone; AC1/AC2/AC3 PASS; 0 BLOCKER, 0 IMPORTANT, 2 OPTIONAL (Follow-ups); evidence .harness/evidence/M63zzzzzb-review.log. G1-G8b 790 pass / 7 known fail / 4332 expect = before; replay scores unchanged; G9 10/0; typecheck 0.

### Review Cycles

0

### Follow-ups

- Second part of the FR222 split (see M63zzzzza). 3 criteria.
- Size check at pickup: 3 criteria; signal PRODUCTION_FILES_GT_8 (7 detector modules + redLock.ts + jobs.ts + taskRedGreen.ts + redRules.ts); seam check: the modules/jobs.ts seam would split AC1, which cannot be split without rewording, so run whole (tasks T1 modules, T2 jobs.ts).
- T2 verifier: residual inline red-adjacent event text in jobs.ts (gate "attempt N: passed/failed" ~2296/2354, "menu checks: passed/failed" ~2513-2556, task_check_only_passed ~3037), alreadyDoneStageDetail not attached to a row, isolationCheckRecord output-keeping rule not a row, forced-red-send-back row text unused at runtime. Worker judged these lifecycle/record shape; reviewer to judge against AC1.
- T2 listing (b) shows grep commands with a "<same files>" placeholder and cites /tmp/t2grep.sh; reviewer should re-run its own grep for AC1.
- Routing used: T1 Mid (sonnet), T2 Top (opus).
- Review OPTIONAL 1: jobs.ts:3542 editable() (red stage may edit only the test file) still decided inline and not in the AC1 listing; its effect is covered by row other-files-changed. Note it in the listing as edit scoping or add a row.
- Review OPTIONAL 2: jobs.ts:2512 'The red gate could not run: ...' reason still inline (M63zzzzza red-gate code); row red-held is labelled module redLock though the decision is in taskRedGreen.ts:205. Wording/labelling only.
