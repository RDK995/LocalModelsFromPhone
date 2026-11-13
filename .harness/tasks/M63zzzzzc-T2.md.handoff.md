# M63zzzzzc-T2 handoff (attempt 4, Top) — CONTINUE

Last completed step: implementation done and every new test passes when run in groups by `-t` filter
(setup|AC1 -> 3 pass; setup|reads-outside|needs-missing -> 3 pass; setup|crash-before -> 2 pass;
setup|contradicts -> 2 pass; setup|AC3 -> 4 pass). typecheck exit 0 (before the last test-only edits).
redDispute.test.ts + redRules.test.ts: 23 pass, 0 fail, 490 expect.

Diff state (uncommitted, server/ only):
- server/src/jobs/jobs.ts: Ladder.greenFailure?; imports; climbLadder calls `this.disputeRedTest(...)` after the
  scenario-tasks check and BEFORE the cap check and every rung (comment explains); new private disputeRedTest();
  sendRedTestBack's mechanics extracted to returnTestToRed() (also clears ladder.greenFailure); behaviour of
  sendRedTestBack unchanged otherwise.
- server/src/jobs/redRules.ts: disputeDecidedDetail(), disputeOpenedFor() (once-per-test key over persisted job events),
  exported type DisputeRuleId (decideDispute's return narrowed to it; no semantic change).
- server/src/jobs/redDispute.test.ts: one new test() (crash + missing job-file module -> no fire; empty jobFiles -> fires).
- server/src/http/jobsRedDispute.test.ts (new): 8 tests (setup + 7).

Exact next steps (each its own foreground call from server/):
1. bun test src/http/jobsRedDispute.test.ts src/jobs/redDispute.test.ts src/jobs/redRules.test.ts
   > .harness/evidence/M63zzzzzc-T2-worker.log (full file should take ~90s; if >180s split by -t as above)
2. bun run typecheck
3. Session-rule groups G1..G7, G8a, G8b, G9 one per call (see _M63zzzzzc-rules.txt); compare to BEFORE
   (790 pass / 7 known redTaskFileImport fails / 4332 expect for G1-G8, plus new tests). Any other failure -> BLOCKED.
   Watch especially G7 jobsRedSendBack AC3(b): attempts 1-2 there fail the same way, so a dispute opens (undecided) and
   adds two events only.
4. Return the packet contract. Notes for Summary: go-back budgets NOT shared (redGoBacks/scenarioClashes untouched);
   dispute uses no attempt (attempts -= 1, like sendRedTestBack); restorePackages not set (mirrors sendRedTestBack);
   trigger requires result.check === "unit"; root-slash: no change — the red gate cannot lock a test that reads/imports
   "/src/x.ts" (absolute import crashes on load; an ENOENT outside the worktree is FR214-rejected), and at run time bun
   resolves such a path from the filesystem root, so it really is outside; redTestShapeRootSlash concerns plan task-file
   lists, not test paths.
