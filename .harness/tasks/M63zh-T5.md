TASK M63zh-T5 — classify every failing server test from the batch run: alone at HEAD, then at M63ze's baseline

Tier: Mid (sonnet). Routing: reason_code ORDINARY_IMPLEMENTATION — runs fixed commands, but needs a temporary git worktree handled safely and judgement in reading timing-dependent results. No source change.

Goal:
For each server test FILE that had a failing test (or an unhandled error, or could not finish) in the batch run recorded in .harness/evidence/M63zh-T4-summary.md, establish whether the failure is caused by this batch (M63ze..M63zh) or was already there before it. Record the evidence. Fix NOTHING.

Context:
- Batch baseline (M63ze's Baseline) = f3bff460. HEAD = current branch m63zh-latest-try-only. No package.json / lockfile change between them, so the worktree may reuse the main checkout's node_modules by symlink (server/node_modules -> /Users/ryankenny/Projects/CodingHarnessv2/server/node_modules, and the root node_modules likewise if one exists).
- Failing tests are listed verbatim, by group, in the summary; the group logs (.harness/evidence/M63zh-T4-server-<G>.log) show which file each failure is in (bun prints the file path before its tests). Expected files include at least: jobActionsServed.test.ts (G2a); the files holding the jobsJobModel (a)/(d), M46 cycle 1 (f)(g)(h), M46 cycle 2 (i)(j)(k), jobsLibraryStepReplacement M51zl tests and jobsLibraryStepRefusedByCode (ECONNRESET) (G2b); the M42 "one job at a time" file and the "job scenario proposals" AC4 file (G3b1); the "stopping a running job (FR73, M46-AC2)" file (G4b2); the "end to end against the fake Ollama" bench file (G5a); and jobsRestart.test.ts (could not finish in 600 s). Confirm each from the logs; list the exact paths.

Acceptance Criteria:
1. Before every run, `pgrep -fl "bun test"` is empty (if not, stop and report; kill nothing you did not start). Every run is FOREGROUND, one file per Bash call, Bash timeout 600000, wrapped so it cannot outlive the shell limit: `cd <server dir> && perl -e 'alarm 580; exec @ARGV' bun test <file> > <log> 2>&1; echo EXIT=$?`. Never background, never nohup/&, never poll.
2. Step A (HEAD): run each listed file alone once in /Users/ryankenny/Projects/CodingHarnessv2/server. Log: .harness/evidence/M63zh-T5-head-<basename>.log. A file that passes alone at HEAD is classed LOAD/ORDER (passes alone; failed only in the group run) — no baseline run needed for it.
3. Step B (baseline): for every file still failing (or cut off by the alarm) at HEAD: `git -C /Users/ryankenny/Projects/CodingHarnessv2 worktree add --detach <scratch>/wt-f3bff460 f3bff460` once (scratch = /private/tmp/claude-501/-Users-ryankenny-Projects-CodingHarnessv2/0cb59d62-1b5b-4bc6-9b36-47bca512e608/scratchpad), symlink node_modules as above, and run the same file alone there the same way. Log: .harness/evidence/M63zh-T5-base-<basename>.log. If the file does not exist at the baseline, say so.
   Class: PRE-EXISTING if the same test(s) fail at the baseline; BATCH REGRESSION if they pass at the baseline and fail at HEAD; name the exact tests either way. For a cut-off file (jobsRestart), compare which tests passed/failed before the cut, with their times, at HEAD vs baseline.
4. Remove the worktree afterwards: `git -C /Users/ryankenny/Projects/CodingHarnessv2 worktree remove --force <scratch>/wt-f3bff460` then `git worktree prune`; confirm `git worktree list` shows only the main checkout.
5. Write .harness/evidence/M63zh-T5-classification.md: a table per file — path, failing tests verbatim, HEAD-alone result (exit, pass/fail, time), baseline result (exit, pass/fail, time), class, and for every BATCH REGRESSION the first assertion error text from the HEAD log.

Files Allowed To Change:
- .harness/evidence/M63zh-T5-* (new files only)
- the temporary worktree under the scratchpad (removed at the end)

Constraints:
- Change no source or test file anywhere (not in the worktree either). Do not commit, do not git stash, do not checkout or reset the main checkout's branch.
- Never touch the live Mac: no server restart, no requests to the running server on this machine; never touch ~/.phone-models; do not start Expo.
- Do not touch reports/ or research_notes/.

Tests:
The per-file runs in Acceptance Criteria 2-3 are the validation.

Return:
- The classification table (file, tests, HEAD alone, baseline, class)
- Files changed; worktree removed (yes/no, with `git worktree list` output)
- Result: PASS if every listed file was classified with logs; otherwise FAIL/CONTINUE with what remains
