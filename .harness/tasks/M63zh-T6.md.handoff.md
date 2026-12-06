# M63zh-T6 handoff

Last completed step: all failing tests except review-bench diagnosed and written up in .harness/evidence/M63zh-T6-diagnosis.md.
- Introducing commit for all of them: bf1b68e0 (FR131 send-back). Every file fails at bf1b68e0 with the same tests as at HEAD (logs M63zh-T6-bf1b68e0-*.log).
- 20 tests are class A; none is class C.
- New finding: a third jobsRestart failure (M42-AC3 and M42-AC4 ...) at HEAD.
- jobsProposals AC4 needs an edit in the sibling AC3 test; the orchestrator should confirm the AC131 OK covers that.

Diff state: no source or test change. New files only: .harness/evidence/M63zh-T6-* logs and the diagnosis. The worktree is removed; `git worktree list` shows only the main checkout.

Exact next step: review-bench.test.ts:369-410 ("captures a held-out job's reviews ..."). It counts 8 step_definition_review captures, not 4.
- Read runProof in server/scripts (review-bench proof driver). Find out how it answers the FR131 re-proposal and approval, and confirm 4 + 4 fresh attempts.
- Classify: A if the send-back can be pre-marked without an assertion change; B if :386 toHaveLength(4) and :400 occurrences(4) must change.
- Add the result to the diagnosis table (replace the UNRESOLVED row).
- No test run is needed unless the mechanism stays unclear. If one is, use: perl -e 'alarm 580; exec @ARGV' bun test scripts/review-bench.test.ts -t "end to end" (about 15 s for that test).
