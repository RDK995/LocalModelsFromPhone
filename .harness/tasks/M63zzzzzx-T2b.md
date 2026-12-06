TASK M63zzzzzx-T2b  (tier: Cheap, model haiku, reason_code BOUNDED_LOW_RISK, detail: tighten assertions in one new test file the packet states exactly; no production change)

Read first: /Users/ryankenny/Projects/CodingHarnessv2/.harness/tasks/_M63zzzzzx-rules.txt (session rules; follow exactly).

Context: T2 (commit on branch m63zzzzzx-tsconfig-dom) added server/src/http/jobsTsconfigDom.test.ts (5 tests). This file is NEW in this milestone,
so editing it is allowed. The independent check found two vacuous sub-assertions. Make them real.

Goal (only server/src/http/jobsTsconfigDom.test.ts):
1. Test "(1) checks that click in a page...": before the order comparisons, assert that each of "check_menu_written", "interaction_deps_added",
   "tsconfig_dom_added" and "red_gate" is present in the job's event kinds (index >= 0), then assert
   check_menu_written < interaction_deps_added < tsconfig_dom_added < (first) red_gate.
2. Test "(2) html + ts task...": the "task commit does not list tsconfig.json" check currently passes with zero task commits. Make the fake
   worker turn(s) in that test finish the task so the job makes a "ken-code: task 1..." commit (read how other route tests in server/src/http
   make a fake worker pass a TypeScript task, e.g. jobsPlanJobWideChecks.test.ts / jobsInteractionDeps.test.ts / jobsRedGreen.test.ts, and copy
   that). Then assert: at least one "ken-code: task 1" commit exists; it does not list tsconfig.json; the "ken-code: tsconfig DOM" commit comes
   before it in `git log` order. If after a real effort the task cannot be made to finish in this harness, instead keep the current check but
   add `expect(taskCommits.length).toBeGreaterThan(0)` ONLY if it passes; otherwise leave that clause out and say so in Unresolved issues
   (do not leave a vacuous loop that passes with zero commits — replace it with a direct assertion of what is observable, e.g. that the
   tsconfig DOM commit's parent is the checks-frozen commit and holds only tsconfig.json).
No production code changes.

Relevant Requirements: FR240 (1), (3); AC239; M63zzzzzx-AC2.

Files Allowed To Change:
- server/src/http/jobsTsconfigDom.test.ts

Constraints: Do not weaken any existing assertion in that file; only add or tighten. No other file.

Tests:
cd /Users/ryankenny/Projects/CodingHarnessv2/server && bun test src/http/jobsTsconfigDom.test.ts
then TC: bun run typecheck

Return:
- Summary
- Files changed
- Tests run (command, pass/fail counts)
- Test result (PASS/FAIL/BLOCKED)
- Unresolved issues
