TASK (M63zzzzzzj T4, Cheap / haiku, reason_code BOUNDED_LOW_RISK: read-only checks and focused test groups, results written to one evidence log)

Goal:
Produce the evidence for M63zzzzzzj-AC4 and the milestone's focused validation. Change NO source, test or fixture file. Write the results to .harness/evidence/M63zzzzzzj-T4-checks.log (create it; command, exit status and the pass/fail/expect counts verbatim for every command).

Relevant Requirements:
.harness/milestones.md "## M63zzzzzzj" criterion M63zzzzzzj-AC4; Baseline 879dc72ff252349ba69aca741240eabff6de720a. Owner-approved exception (2026-11-17): server/src/jobs/knownRepairs.test.ts:26 appends "container-text-widened" to the expected list; that is the ONLY existing expect line allowed to differ.

Checks (run each from /Users/ryankenny/Projects/CodingHarnessv2, record command + output in the log):
1. Existing test files: `git diff --name-status 879dc72f HEAD -- '*.test.ts' '*.test.tsx'` (list which are M = modified, A = added). For every M file, `git diff 879dc72f HEAD -- <file> | grep -E '^[-+][^-+].*expect'` and record the output. Expected: only knownRepairs.test.ts with exactly the one old/new pair of line 26.
2. Prompts / reply schemas / menu phrases: `git diff 879dc72f HEAD -- server/src | grep -nE '^[-].*(role: "system"|content:|_SCHEMA|STOP_OPTION|FALLBACK_TASK_OPTIONS|meansStop)'` and record the output (removed lines of that kind would be a change; expected empty or explain each hit by quoting it).
3. Known-good replies: `git diff --stat 879dc72f HEAD -- .harness/e2e/known-good/` (expected empty).
4. This run's fixtures committed: `git ls-files server/fixtures | grep 2026-11-17T02-51-15-527Z-b7jxqq` (expected: plan-replies bdd8d3df/87d5ed62/7fb9b6f9 plan-1 and 7fb9b6f9 split-1; red-tests bdd8d3df/87d5ed62 t0-a1, 7fb9b6f9 t0-a1, t0-a3, t0-a4).
5. Focused groups (each one foreground run, with the tool timeout; no `timeout` binary on this mac):
   a. cd server && bun test src/jobs/redRules.test.ts src/jobs/redMatcherMessage.test.ts src/jobs/redContent.test.ts src/jobs/knownRepairs.test.ts src/http/jobsRedMatcherMessage.test.ts src/jobs/redContainerText.test.ts src/http/jobsRedContainerText.test.ts src/jobs/knownRepairsContainerText.test.ts
   b. cd server && bun test src/http/jobsOffLimitsRepair.test.ts src/http/jobsOffLimitsRepairRed.test.ts src/http/jobsOffLimitsDecision.test.ts src/http/jobsLadder.test.ts src/http/jobsLockedSameFailure.test.ts src/http/jobsOffLimitsContainerText.test.ts src/http/jobsContainerTextQuestion.test.ts
   c. cd server && bun test src/jobs/gateCorpus.test.ts src/jobs/redReplay.test.ts src/jobs/planReplay.test.ts
   d. cd server && bun run typecheck
End the log with a one-line-per-check summary (check number, exit status, counts or "empty").

Files Allowed To Change:
- .harness/evidence/M63zzzzzzj-T4-checks.log (new)

Constraints:
- Read /Users/ryankenny/Projects/CodingHarnessv2/.harness/tasks/_M63zzzzzzj-rules.txt and follow every line (Red/Green does not apply: this task writes no code or test).
- If any test fails or any check shows an unexpected result, do NOT fix anything: record it and return FAIL with the details.

Tests:
The four commands in check 5 (a-d).

Return:
- Result (PASS/FAIL), Summary, Files changed, Tests run, Test result (pass/fail counts per group), Unresolved issues
