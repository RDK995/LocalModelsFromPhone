TASK M63zzzzx-T3 (tier Cheap, model haiku, reason_code BOUNDED_LOW_RISK: evidence-only task, runs stated commands and records their output; no code change)

Session rules: read /Users/ryankenny/Projects/CodingHarnessv2/.harness/tasks/_M63zzzzx-rules.txt first and follow it exactly.

Goal:
Produce the evidence for milestone criterion M63zzzzx-AC3 at the current HEAD of branch m63zzzzx-check-never-failed (T1 50f2e503 and T2 6b8c954b are committed). No source file is changed by this task.

Relevant Requirements:
- .harness/milestones.md section `## M63zzzzx`, criterion M63zzzzx-AC3 (read it; it is the spec). Baseline commit: 679a56ea7abc3975666e792a1b1e98e0b0cb8e0c.
- Before scores (recorded at baseline): plan replay `accepted 40 of 177, 132 context incomplete`; red replay `red tests: good accepted 38 of 42, fake turned down 5 of 5, unlabelled accepted 44 of 71, 5 context incomplete`.

Files Allowed To Change:
- .harness/evidence/M63zzzzx-T3-verify.log (new; the full output of the commands below, each preceded by `=== CMD n ===` and followed by `EXIT_STATUS=<n>` taken from the command itself, not from tee)

Constraints:
- No edit to any file under server/, shared/ or anywhere else. Each shell call foreground, under ~115s (the shell backgrounds longer calls); macOS has no `timeout` command, do not use it.

Tests (run each once, foreground, from /Users/ryankenny/Projects/CodingHarnessv2/server unless stated):
1. bun test src/jobs/alreadyDoneNeedsRed.test.ts src/http/featurePlanEmptyCheck.test.ts src/http/jobsRedAlreadyDone.test.ts src/http/featureAlreadyDoneTryAgain.test.ts
2. bun test src/http/featureJobAlreadyDone.test.ts
3. bun test src/http/featureChecksRewritten.test.ts src/http/impossibleChecksRemovedRoutes.test.ts
4. bun test src/http/featureRecord.test.ts src/http/featureJobProvesChecks.test.ts
5. bun test src/http/featureCheckReviewSendBack.test.ts src/http/impossibleChecksRemoved.test.ts
6. bun test src/jobs/redReplay.test.ts src/jobs/redReplayCertain.test.ts src/jobs/planReplay.test.ts   (copy the `accepted N of M ...` and `red tests: ...` score lines)
7. bun run typecheck
8. (from repo root) git diff --name-status 679a56ea7abc3975666e792a1b1e98e0b0cb8e0c HEAD -- server shared
9. For every file in (8) with status M whose name ends in .test.ts: git diff 679a56ea7abc3975666e792a1b1e98e0b0cb8e0c HEAD -- <file> | grep -E '^[-+].*expect' — report the lines, or "none"; and `git diff 679a56ea7abc3975666e792a1b1e98e0b0cb8e0c HEAD -- <file> | grep -c '^-[^-]'` (removed lines count)
10. (from repo root) git diff --stat 679a56ea7abc3975666e792a1b1e98e0b0cb8e0c HEAD -- server/scripts/e2e-runner.ts server/src/prompts server/prompts; and git diff 679a56ea7abc3975666e792a1b1e98e0b0cb8e0c HEAD -- server/src/jobs/featurePlan.ts | grep -E '^[-+]' | grep -i -E 'INSTRUCTION|prompt|schema' — report the output or "none"

Acceptance Criteria:
- Each command's pass/fail counts and exit status reported.
- Plan replay and red replay score lines reported verbatim, and compared with the before lines above.
- Expect-line check (9) and runner/prompt/schema check (10) reported.

Return: for each command, the command, exit status, counts, and the verbatim score lines; Files Changed; Tests Weakened; any discrepancy.
