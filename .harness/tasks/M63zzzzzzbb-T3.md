TASK M63zzzzzzbb-T3 — milestone AC checks: expect-line diff from Baseline, FR221 gate corpus + plan replay, typecheck, focused groups with counts

Tier: Cheap (haiku). Routing: reason_code BOUNDED_LOW_RISK — run stated commands and record their output; no code change.

FIRST read /Users/ryankenny/Projects/CodingHarnessv2/.harness/tasks/_M63zzzzzzbb-rules.txt and follow it exactly.

Goal:
Produce the evidence for M63zzzzzzbb-AC3 (and the route-test counts behind AC1/AC2) by running the commands below, each once, in the foreground, and writing their verbatim tail output (the pass/fail/expect counts lines and exit status) to the evidence file. Change no source or test file. If any command fails, do NOT fix anything: record the failure (test names, file:line) and return FAIL.

Commands (run in this order, each its own foreground call, timeout 175000 ms each):
1. Expect-line check (existing test files from Baseline):
   cd /Users/ryankenny/Projects/CodingHarnessv2 && git diff --name-status 7d5b890dc0736137a3bd360f382df61af46595d7 HEAD -- 'server/**/*.test.ts' 'server/**/*.test.tsx'
   then for every path with status M (modified, i.e. existed at Baseline):
   git diff 7d5b890dc0736137a3bd360f382df61af46595d7 HEAD -- <path> | grep -nE '^[-+].*expect\('
   Record the name-status list and, per M file, the expect-line hits (or "none"). Expected: only A (added) files, so no M files.
2. cd /Users/ryankenny/Projects/CodingHarnessv2/server && bun test src/http/jobsScreenKitFallback.test.ts src/http/jobsReactTsconfig.test.ts src/http/jobsTsconfigDom.test.ts src/http/jobsTsconfigDomSafetyNet.test.ts src/http/jobsDomTestPreload.test.ts src/jobs/reactTsconfig.test.ts src/jobs/domTestPreload.test.ts
3. cd /Users/ryankenny/Projects/CodingHarnessv2/server && bun test src/http/jobsScreenKitPackages.test.ts src/jobs/screenKitPackages.test.ts src/http/jobsPackages.test.ts src/http/jobsReactPairInstall.test.ts src/jobs/importedPackages.test.ts src/jobs/packageInstall.test.ts src/http/featureScreenKit.test.ts src/jobs/screenKit.test.ts
4. cd /Users/ryankenny/Projects/CodingHarnessv2/server && bun test src/jobs/planReplay.test.ts src/jobs/redReplay.test.ts src/jobs/gateCorpus.test.ts src/http/featurePlan.test.ts
5. cd /Users/ryankenny/Projects/CodingHarnessv2/server && bun run typecheck
6. cd /Users/ryankenny/Projects/CodingHarnessv2 && git diff --stat 7d5b890dc0736137a3bd360f382df61af46595d7 HEAD -- kits/   (expected: empty — kits unchanged)

Relevant Requirements:
FR242 (3)/(4), AC241; milestone criteria M63zzzzzzbb-AC1..AC3 in .harness/milestones.md section "## M63zzzzzzbb".

Acceptance Criteria:
- Evidence file holds, for each of commands 1-6: the exact command, its exit status, and its verbatim count lines (N pass / N fail / N expect() calls / Ran N tests across N files) or its full output if short.
- No file other than the evidence file is created or changed.

Relevant Files:
- server/src/... test files named above (read/run only)

Files Allowed To Change:
- .harness/evidence/M63zzzzzzbb-T3-validation.log (new)

Constraints:
- No code or test edits; no fix attempts. A failure is reported, not repaired.
- Never `bun test` without a file list. Never background a run.

Tests:
The six commands above (they are the task).

Return:
- Summary (per command: exit status and count line)
- Files changed
- Tests run (with pass/fail counts)
- Test result (PASS only if every command exited 0, command 1 shows no M test file with an expect-line change, and command 6 is empty)
- Unresolved issues
