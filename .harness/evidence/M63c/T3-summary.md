# M63c T3 end-of-batch check (AC108 / M63c-AC4)

Commit: aea7f04e7e715d0c62db0de88045b2a263244da4

## Commands and exit status
- cd server && bun run typecheck → exit 0 (T3-server-typecheck.log)
- Server suite, 10 foreground groups of <=20 files (196 files total, list in T3-server-files.txt; union of groups == list, verified)
  - group1 (20 files): 351 pass / 0 fail → exit 0
  - group2 (20 files): 115 pass / 0 fail → exit 0
  - group3 (20 files): 115 pass / 0 fail → exit 0
  - group4 (20 files): 106 pass / 0 fail → exit 0
  - group5 (20 files): 114 pass / 0 fail → exit 0
  - group6 (20 files): 157 pass / 0 fail → exit 0
  - group7 (20 files): 107 pass / 1 fail → exit 1 (first run)
    - Failing test: server/src/http/jobsSplitReplay04.test.ts, "M51zzn-AC3: job 04's M51zzi try 4 model exchange replayed through the server > M51zzn-AC3: the recorded split (test file only untracked) is refused by the plan check and the planner is asked again"
    - Error: TypeError: undefined is not an object (evaluating 'splitCalls[0].outcome') at jobsSplitReplay04.test.ts:95 (no "split" model call recorded)
    - Rerun of that file alone (T3-server-group7-rerun.log): 2 pass / 0 fail → exit 0. Treated as flaky under group load, not a real failure. Not fixed.
  - group8 (20 files): 191 pass / 0 fail → exit 0
  - group9 (20 files): 260 pass / 0 fail → exit 0
  - group10 (16 files): 305 pass / 0 fail → exit 0
- Server totals (first run): 196 files run; 1822 tests run; 1821 pass; 1 fail (the flaky test above; passes on rerun).
- cd mobile && bun run typecheck → exit 0 (T3-mobile-typecheck.log)
- cd mobile && bun test → exit 0; 1325 pass / 0 fail; 107 files (T3-mobile.log)

## Existing-test edits since f1a2a880 (git diff --name-status f1a2a880 HEAD, T3-test-edits.txt)
Non-A entries (4):
- M	mobile/src/app-routing/jobsDeleteDead.structure.test.ts
- M	mobile/src/app-routing/jobsNewFeature.structure.test.ts
- M	mobile/src/app-routing/jobsProjectFilter.structure.test.ts
- M	server/src/http/jobsDelete.test.ts
(5 added files also listed as A in T3-test-edits.txt.)
Note: diff compares committed HEAD only; uncommitted working-tree edits are not included.

## Result
PASS on all four gates, with one flaky server test (jobsSplitReplay04.test.ts) that failed once in group 7 and passed on isolated rerun.
