TASK

Tier: Cheap (haiku). Routing: tier Cheap, model haiku, reason_code BOUNDED_LOW_RISK, detail "run fixed commands and record their output; no code change".

Goal:
Produce the M63zzzzg-AC5 evidence log at /Users/ryankenny/Projects/CodingHarnessv2/.harness/evidence/M63zzzzg-T4-ac5.log. No code change.

Relevant Requirements:
- Criterion M63zzzzg-AC5 (.harness/milestones.md, section "## M63zzzzg"); FR203 (4), (5) in .harness/requirements.md lines 3822-3865.

Steps (run each from /Users/ryankenny/Projects/CodingHarnessv2, write command + output + exit status into the log):
1. `git diff --name-status 3aa5ec2b HEAD -- 'server/**/*.test.ts' 'server/**/*.test.tsx'` — list changed/added test files. Existing (M/D) test files allowed: only server/src/jobs/redCrash.test.ts.
2. `git diff -U0 3aa5ec2b HEAD -- server/src/jobs/redCrash.test.ts` — must show exactly one added line `"jest",` inside lines 181-193 and no removed line.
3. For every existing (status M or D) test file from step 1, count removed lines (`^-` excluding `^---`) containing `expect`; must be 0. State the count.
4. Prompts and schemas unchanged: find the prompt and schema files (e.g. `git ls-files server | grep -i -E 'prompt|schema'`), then `git diff --stat 3aa5ec2b HEAD -- <those paths>`; must be empty. Record the list of paths checked.
5. Made-up model answers: state that no existing test file other than redCrash.test.ts changed, so no existing made-up model answer was edited (or list any, if step 1 shows otherwise).
6. From server/, each in the foreground, once:
   a. `bun test src/jobs/redCrash.test.ts src/jobs/redContent.test.ts src/jobs/domTestPreload.test.ts src/jobs/jestDomTypes.test.ts src/jobs/redCrashJest.test.ts src/jobs/jestDomMatchers.test.ts src/jobs/jestDomVersion.test.ts`
   b. `bun test src/jobs/planReplay.test.ts && bun test src/jobs/redReplay.test.ts src/jobs/redReplayCertain.test.ts`
   c. `bun test src/http/jobsJestDomTypes.test.ts src/http/jobsDomTestPreload.test.ts src/http/jobsRedGreen.test.ts src/http/jobsRedCrash.test.ts src/http/jobsJestDomMatchers.test.ts` (slow, ~150 s; use a 600000 ms timeout)
   d. `bun run typecheck`
   Record pass/fail/expect counts and exit status of each.
7. End the log with a summary line per step: PASS/FAIL.

Files Allowed To Change:
- .harness/evidence/M63zzzzg-T4-ac5.log (new)

Constraints:
- No code or test changes. No git commands that change the repository (no add, commit, stash, checkout, reset, restore, clean). Others' uncommitted files are not yours.
- Never contact 127.0.0.1:7789, never use launchctl, never start/restart any server, never copy tokens. Every command once, in the foreground; no sleep/poll loops; never background. No full test suite.

Tests:
cd /Users/ryankenny/Projects/CodingHarnessv2/server && bun test src/jobs/redCrash.test.ts src/jobs/redContent.test.ts src/jobs/domTestPreload.test.ts src/jobs/jestDomTypes.test.ts src/jobs/redCrashJest.test.ts src/jobs/jestDomMatchers.test.ts src/jobs/jestDomVersion.test.ts && bun test src/jobs/planReplay.test.ts && bun test src/jobs/redReplay.test.ts src/jobs/redReplayCertain.test.ts && bun run typecheck

Return:
- Summary
- Files changed
- Tests run
- Test result (counts per command, and each step's PASS/FAIL)
- Unresolved issues
