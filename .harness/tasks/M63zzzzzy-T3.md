TASK M63zzzzzy-T3  (tier: Cheap, model haiku, reason_code BOUNDED_LOW_RISK, detail: run focused groups and AC3 diff checks, write one evidence log; no code change)

Read first: /Users/ryankenny/Projects/CodingHarnessv2/.harness/tasks/_M63zzzzzy-rules.txt (session rules; follow exactly).

Context: T1 (137e28af, 7911586d) and T2 (e2ad43a2) are committed. Baseline 4280aeb70f9d0d9865f45faf108f5c00e6142288. This task changes NO source or test file. It gathers evidence for M63zzzzzy-AC3 into ONE new file:
  .harness/evidence/M63zzzzzy-T3-validation.log

Steps (each command its own foreground call, timeout 600000; paste command, exit status and the summary lines `N pass / N fail / Ran ...` and every `(fail)` line into the log):
 A. git diff --name-status 4280aeb70f9d0d9865f45faf108f5c00e6142288 HEAD -- . ':!.harness'   (paste the full list)
 B. For every EXISTING test file (status M, path ending .test.ts/.test.tsx) in A: paste `git diff 4280aeb7 HEAD -- <file> | grep -nE '^[-+].*expect'` output. Expect: none (no existing test file should be listed at all). State "existing expect lines changed: NONE" or list them.
 C. Prompt/schema check: paste `git diff 4280aeb7 HEAD --stat -- server/src ':!*.test.ts' ':!*.test.tsx'`, and `git diff 4280aeb7 HEAD -- server/src/jobs/jobs.ts | grep -nE '^[-+]' | grep -iE 'prompt|schema|validatePlan' ` output. State whether any prompt text, schema or validatePlan changed (the expected answer is no: only comments/logic in jobs.ts).
 D. cd server && bun test src/http/jobsRedAlreadyDoneServerFiles.test.ts src/http/jobsRedInstallCarryOver.test.ts
 E. V3 from the rules file.
 F. GR from the rules file (always required).
 G. TC from the rules file.
(V1 and V2 were already run on this exact code by the T2 verifier — .harness/evidence/M63zzzzzy-T2-verifier.log — do not re-run them.)

Acceptance Criteria:
- The log exists and contains A-G with real command output, exit statuses, counts.
- D, E, F, G exit 0 (if any fails, report it exactly; do not fix anything).

Files Allowed To Change:
- .harness/evidence/M63zzzzzy-T3-validation.log (new)

Constraints: no source, test, prompt or schema edit; do not weaken tests; nothing else under .harness/.

Tests:
cd /Users/ryankenny/Projects/CodingHarnessv2/server && bun test src/http/jobsRedAlreadyDoneServerFiles.test.ts src/http/jobsRedInstallCarryOver.test.ts
then V3, GR, TC from the rules file, each its own foreground call.

Return: Summary; Files changed; Tests run (command, pass/fail counts); Test result (PASS/FAIL/BLOCKED); Unresolved issues.
