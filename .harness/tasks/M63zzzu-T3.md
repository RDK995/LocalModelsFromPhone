TASK M63zzzu-T3 — AC4 evidence: no changed expect lines from Baseline, unchanged areas, replay scores against Baseline, focused groups and typecheck at HEAD (FR191 (4), AC190 (e))

Routing: tier Cheap, model haiku (verifier's pinned model), reason_code BOUNDED_LOW_RISK, detail "evidence only, no code change: T1 (0256eec4) and T2 (48945b8a) already implemented and verified; this run re-checks the whole milestone diff 7491aaa4..HEAD for AC4".

Context:
Milestone M63zzzu, Baseline 7491aaa4e8d2c91da4e974f8ae95907afd4fe1d8 on branch m63zzzu-bare-name-task-file. Production change: server/src/jobs/redTestShape.ts only (testUsesTaskFiles bare-name match; usesNoTaskFileReason "Read <files>" text). New test files only: server/src/jobs/redTestShapeBareName.test.ts, server/src/jobs/redContentBareName.test.ts, server/src/http/jobsRedBareName.test.ts.

Goal (no file in the repository changes; write only the log named below):
1. `git diff 7491aaa4 HEAD --name-status -- server` : list every path. Confirm every *.test.ts path that existed at Baseline shows no changed or removed line starting (after +/-) with whitespace then `expect` — report the exact grep you ran and its output (expected: no existing test file in the diff at all).
2. Confirm unchanged since Baseline (git diff 7491aaa4 HEAD --stat on each, expected empty): server/src/jobs/redContent.ts, the split code (grep -rln "split" server/src/jobs/*.ts excluding tests — list the files and confirm none in the diff), prompts (any file under server/ whose name contains "prompt", and server/prompts/ if it exists), the Python path (any server/src file whose name contains "python" or "pytest"). In server/src/jobs/redTestShape.ts confirm the diff touches only testUsesTaskFiles, usesNoTaskFileReason and a new NON_IMPORTABLE_EXTENSIONS constant (literalCandidate, outOfTaskPaths, onlyFixedValueChecks, climbing-path and always-throws functions untouched) — quote the diff hunk headers.
3. Replay scores at Baseline vs HEAD: `git worktree add --detach /tmp/m63zzzu-base 7491aaa4`, then `ln -s /Users/ryankenny/Projects/CodingHarnessv2/server/node_modules /tmp/m63zzzu-base/server/node_modules` (only if the worktree has none), then `cd /tmp/m63zzzu-base/server && bun test src/jobs/planReplay.test.ts src/jobs/redReplay.test.ts`. If the replay corpus lives in an untracked or ignored path that the worktree lacks, report that verbatim (do not copy files) and say whether the baseline run therefore read the corpus. Then run the same command in /Users/ryankenny/Projects/CodingHarnessv2/server. Report both summary lines ("accepted N of 86 ..." and "red tests: good accepted ..."), and the set difference of accepted plan ids if the output lists them. Finally `git worktree remove --force /tmp/m63zzzu-base` (that removes only the temp worktree).
4. At HEAD, from /Users/ryankenny/Projects/CodingHarnessv2/server, each in the foreground once, record pass/fail counts and exit status — these are the Tests below.

Acceptance Criteria (M63zzzu-AC4):
- No changed or removed expect line in any existing test file since Baseline.
- Prompts, the other red-stage checks, literalCandidate, the split and the Python path unchanged.
- Red replay score at HEAD equals Baseline's; plan replay accepts every id Baseline accepted.
- Typecheck and the focused groups pass, with counts.

Files Allowed To Change:
- .harness/evidence/M63zzzu-T3-verifier.log (new; write your full command log here: each command, its exit status, its output)

Constraints:
- Hard rules: never push; never commit; never switch branches in the main tree; never touch main/master; never restart com.harness.server or use launchctl; no requests to 127.0.0.1:7789; do not start the fix-loop driver; never git stash, reset --hard, checkout -- <path>, restore, clean; leave all other uncommitted files untouched; no polling loops or sleep; every command once, in the foreground, with a timeout (group 2 takes ~3 minutes: use a 600000 ms timeout); never copy tokens anywhere.
- Never run the whole server suite.

Tests:
cd server && bun test src/jobs/redTestShapeBareName.test.ts src/jobs/redContentBareName.test.ts src/jobs/redTestShape.test.ts src/jobs/redContent.test.ts src/jobs/taskRedGreen.test.ts src/jobs/redClimbingPaths.test.ts src/jobs/redPathsDetail.test.ts
cd server && bun test src/http/jobsRedBareName.test.ts src/http/jobsRedTestShape.test.ts src/http/jobsRedGate.test.ts src/http/jobsRedGreen.test.ts
cd server && bun test src/jobs/planReplay.test.ts src/jobs/redReplay.test.ts
cd server && bun run typecheck

Return:
- Command / Exit Status / Result per command
- Expect-line check result (with the grep and its output)
- Unchanged-areas result
- Replay Baseline vs HEAD (both summary lines, id differences)
- Files Changed (expected: only the log)
- Discrepancies
