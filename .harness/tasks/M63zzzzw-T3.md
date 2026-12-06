TASK M63zzzzw-T3 (tier Cheap, model haiku, reason_code BOUNDED_LOW_RISK: evidence-only task, runs stated commands and records their output; no code change)

Session rules: read /Users/ryankenny/Projects/CodingHarnessv2/.harness/tasks/_M63zzzzw-rules.txt first and follow it exactly.

Goal:
Produce the evidence for milestone criterion M63zzzzw-AC3 at the current HEAD of branch m63zzzzw-labelled-review-names (code from tasks T1, T1b, T2 is already committed). No source file is changed by this task.

Relevant Requirements:
- .harness/milestones.md section `## M63zzzzw`, criterion M63zzzzw-AC3 (read it; it is the spec). Baseline commit: cd97ba2afcd3e278f77b9b5b1c729542f2703761.
- Before scores (recorded at baseline): plan replay `accepted 40 of 175, 130 context incomplete`; red replay `red tests: good accepted 36 of 40, fake turned down 5 of 5, unlabelled accepted 44 of 71, 5 context incomplete`.

Files Allowed To Change:
- .harness/evidence/M63zzzzw-T3-verify.log (new; the full output of the commands below, each preceded by `=== CMD n ===` and followed by `EXIT_STATUS=<n>` taken from the command itself, not from tee)

Constraints:
- No edit to any file under server/ or anywhere else.

Tests (run each once, foreground, from /Users/ryankenny/Projects/CodingHarnessv2):
1. cd server && bun test src/jobs/reviewScenarioNames.test.ts src/http/scenarioReviewLabelledNames.test.ts src/http/scenarioReviewUnanswerableObjection.test.ts src/http/scenarioReviewMenuInteraction.test.ts src/http/scenarioReviewProvableRule.test.ts
2. cd server && bun test src/http/jobsScenarioReview.test.ts src/http/jobsUntestableSendBack.test.ts src/http/jobsScenarioLabels.test.ts src/http/jobsCheckMenuGate.test.ts
3. cd server && bun test src/jobs/redReplay.test.ts src/jobs/redReplayCertain.test.ts src/jobs/planReplay.test.ts   (copy the `accepted N of M ...` and `red tests: ...` score lines)
4. cd server && bun run typecheck
5. git diff --name-status cd97ba2afcd3e278f77b9b5b1c729542f2703761 HEAD -- server   (list of changed server files)
6. For every file in (5) with status M whose name ends in .test.ts: git diff cd97ba2afcd3e278f77b9b5b1c729542f2703761 HEAD -- <file> | grep -E '^[-+].*expect' — report the lines, or "none" (and "no modified existing test files" if there are none)
7. git diff --stat cd97ba2afcd3e278f77b9b5b1c729542f2703761 HEAD -- server/src/prompts server/prompts 2>/dev/null; and git diff cd97ba2afcd3e278f77b9b5b1c729542f2703761 HEAD -- server/src/jobs/jobs.ts | grep -E '^[-+]' | grep -i -E 'prompt|schema|reviewText' — report the output or "none"

Acceptance Criteria:
- Each command's pass/fail counts and exit status reported.
- Plan replay and red replay score lines reported verbatim, and compared with the before lines above.
- Expect-line check (6) and prompt/schema check (7) reported.

Return: for each command, the command, exit status, counts, and the verbatim score lines; Files Changed; Tests Weakened; any discrepancy.
