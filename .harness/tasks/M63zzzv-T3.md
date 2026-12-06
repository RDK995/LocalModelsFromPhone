TASK M63zzzv-T3 — AC4 evidence: no changed expect lines from Baseline, unchanged areas, replay scores against Baseline, focused groups and typecheck at HEAD (FR192 (4), AC191 (d))

Routing: tier Cheap, model haiku (verifier's pinned model), reason_code BOUNDED_LOW_RISK, detail "evidence only, no code change: T1 (c1632f1c) and T2 (3fc37810) already implemented and verified; this run re-checks the whole milestone diff 62e3d530..HEAD for AC4".

Context:
Milestone M63zzzv, Baseline 62e3d530311ace3c0c66dd3208452af0b19e4db7 on branch m63zzzv-checked-file-carried. Production changes: server/src/jobs/settledCommandScenarios.ts (new checkedFilePaths, additions only), server/src/jobs/planAccept.ts (new carryCheckedFilesWithMovedScenarios and one new step in acceptPlanReply). New test files only: server/src/jobs/taskPlanCheckedFiles.test.ts, server/src/jobs/planAcceptCheckedFilesReplay.test.ts, server/src/http/jobsPlanCheckedFiles.test.ts.

Goal (no file in the repository changes; write only the log named below):
1. `git diff 62e3d530 HEAD --name-status -- server` : list every path. Confirm every *.test.ts path that existed at Baseline shows no changed or removed line starting (after +/-) with whitespace then `expect` — report the exact grep you ran and its output (expected: no existing test file in the diff at all). Confirm no fixture under server/fixtures/ changed.
2. Confirm unchanged since Baseline (git diff 62e3d530 HEAD --stat on each, expected empty): server/src/jobs/taskPlan.ts (gateSharedScenariosLate), server/src/jobs/planProjectCommand.ts (whole-project step), server/src/jobs/taskPlanScenarioFiles.ts (placeScenariosWhereTheirFilesAre), prompts (any file under server/ whose name contains "prompt", and server/prompts/ if it exists), the file guard (grep -rln "not one of this task's files" server/src --exclude='*.test.ts' — list the files and confirm none in the diff), the split code (grep -rln "split" server/src/jobs/*.ts excluding tests — list the files; planAccept.ts is expected among them: confirm its diff does not touch the `ctx.mode === "split"` block, quoting the hunk headers), the Python path (any server/src file whose name contains "python" or "pytest"). In server/src/jobs/settledCommandScenarios.ts confirm the diff only adds lines (no removed line) — quote `git diff 62e3d530 HEAD --numstat` for it.
3. Replay scores at Baseline vs HEAD: `git worktree add --detach /tmp/m63zzzv-base 62e3d530`, then `ln -s /Users/ryankenny/Projects/CodingHarnessv2/server/node_modules /tmp/m63zzzv-base/server/node_modules` (only if the worktree has none), then `cd /tmp/m63zzzv-base/server && bun test src/jobs/planReplay.test.ts src/jobs/redReplay.test.ts`. If the replay corpus lives in an untracked or ignored path that the worktree lacks, report that verbatim (do not copy files). Then run the same command in /Users/ryankenny/Projects/CodingHarnessv2/server. Report both summary lines ("accepted N of M ..." and "red tests: good accepted ..."), and the rejected-id lines at both. Finally `git worktree remove --force /tmp/m63zzzv-base` (that removes only the temp worktree).
4. At HEAD, from /Users/ryankenny/Projects/CodingHarnessv2/server, each in the foreground once (no `timeout` binary exists; just run it), record pass/fail counts and exit status — these are the Tests below.

Acceptance Criteria (M63zzzv-AC4):
- No changed or removed expect line in any existing test file since Baseline; no fixture changed.
- Prompts, gateSharedScenariosLate, placeScenariosWhereTheirFilesAre, the whole-project step, the file guard, the split and the Python path unchanged.
- Red replay score at HEAD equals Baseline's; plan replay accepts every id Baseline accepted.
- Typecheck and the focused groups pass, with counts.

Files Allowed To Change:
- .harness/evidence/M63zzzv-T3-verifier.log (new; write your full command log here: each command, its exit status, its output)

Constraints:
- Hard rules: never push; never commit; never switch branches in the main tree; never touch main/master; never restart com.harness.server or use launchctl; no requests to 127.0.0.1:7789; do not start the fix-loop driver; never git stash, reset --hard, checkout -- <path>, restore, clean; leave all other uncommitted files untouched; no polling loops or sleep; every command once, in the foreground, with a tool timeout of 600000 ms for test groups; never copy tokens anywhere.
- Never run the whole server suite.

Tests:
cd server && bun test src/jobs/taskPlanCheckedFiles.test.ts src/jobs/planAcceptCheckedFilesReplay.test.ts src/jobs/settledCommandScenarios.test.ts src/jobs/settledCommandScenariosPackages.test.ts src/jobs/taskPlanScenarioFiles.test.ts src/jobs/taskPlanSharedScenario.test.ts src/jobs/planAccept.test.ts src/jobs/planAcceptProjectCommand.test.ts
cd server && bun test src/http/jobsPlanCheckedFiles.test.ts src/http/jobsPlan.test.ts src/http/jobsPlanAllowList.test.ts src/http/jobsPlanDerive.test.ts src/http/jobsPlanFillTestFile.test.ts
cd server && bun test src/jobs/planReplay.test.ts src/jobs/redReplay.test.ts
cd server && bun run typecheck

Return:
- Command / Exit Status / Result per command
- Expect-line check result (with the grep and its output)
- Unchanged-areas result
- Replay Baseline vs HEAD (both summary lines, id differences)
- Files Changed (expected: only the log)
- Discrepancies
