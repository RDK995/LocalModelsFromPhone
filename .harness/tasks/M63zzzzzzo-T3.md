TASK (M63zzzzzzo T3, Cheap / haiku, reason_code BOUNDED_LOW_RISK: run stated commands and git diff checks and record their output; no code change)

Read first: .harness/tasks/_M63zzzzzzo-rules.txt (standing constraints).

Goal:
Collect the AC3 evidence for M63zzzzzzo into one log, .harness/evidence/M63zzzzzzo-T3-evidence.log. Change no source or test file.

Relevant Requirements:
FR252, AC251 — .harness/requirements.md lines 5450-5491 and 7463-7468.

Acceptance Criteria (verbatim from the milestone):
- M63zzzzzzo-AC3: Git diff of existing test files from Baseline changes no expect line; no prompt, reply schema, check name or cap changed, the first 14 menu entries and the existing attribute step definition unchanged, the Python menu unchanged and no known-good reply changed; this run's plan-replay and red-test fixtures are committed; server typecheck and the focused test groups pass with counts recorded (AC251).

Baseline: 97abbfbeb7c55cdf3e692b6140072583589a88af. Run everything from /Users/ryankenny/Projects/CodingHarnessv2, each command in the FOREGROUND, appending command, output and exit status (`echo "exit: $?"` straight after each command, no pipes before it) to the log:
1. `git diff --stat 97abbfbe HEAD` and `git diff --name-status 97abbfbe HEAD`.
2. Existing test files: `git diff 97abbfbe HEAD --diff-filter=M --name-only -- '*.test.ts' '*.test.tsx' '*.py'` (expected: empty), and `git diff 97abbfbe HEAD -- '*.test.ts' | grep -E '^-.*expect' ` (expected: no lines).
3. Prompts / schemas / known-good / fixtures / python menu: `git diff --name-only 97abbfbe HEAD -- server/src/prompts server/check-menu/python .harness/e2e/known-good server/fixtures` (expected: empty); also list any changed path whose name contains "prompt" or "schema": `git diff --name-only 97abbfbe HEAD | grep -iE 'prompt|schema'` (expected: none).
4. Menu checks: `git diff 97abbfbe HEAD -- server/src/jobs/checkMenu.ts` and `git diff 97abbfbe HEAD -- server/check-menu/typescript/ken-menu.steps.ts` in full (expected: steps file additions only; checkMenu.ts: one appended TYPESCRIPT_MENU entry at the end, the attribute entry's meaning line, ABSENT_ATTR_PHRASE, wordValued, the FR187 branch; no removed `phrase:` line, no change in PYTHON_MENU, no cap/limit constant changed).
5. Fixtures committed: `git ls-files server/fixtures | grep -i zwi331` and `git log --oneline -3 -- $(git ls-files server/fixtures | grep -i zwi331)` (expected: at least one plan-replay and one red-test fixture file tracked).
6. Focused groups:
   - `cd server && bun test src/jobs/checkMenu.test.ts src/jobs/checkMenuBooleanAttrProposal.test.ts src/jobs/checkMenuBooleanAttr.test.ts src/jobs/checkMenuClassAttr.test.ts`
   - `cd server && bun test src/jobs/checkMenuProposal.test.ts src/jobs/checkMenuPage.test.ts src/http/jobsCheckMenu.test.ts src/http/jobsCheckMenuGate.test.ts`
   - `cd server && bun test src/jobs/gateCorpus.test.ts src/jobs/planReplay.test.ts src/jobs/redReplay.test.ts`
   - `cd server && bun test src/jobs/checkMenuAbsentAttr.test.ts src/jobs/checkMenuAbsentAttrProposal.test.ts`
   - `cd server && bun run typecheck`
   Record pass/fail counts and exit status of each.

Relevant Files:
- .harness/milestones.md (M63zzzzzzo section, for reference only)

Files Allowed To Change:
- .harness/evidence/M63zzzzzzo-T3-evidence.log (new)

Constraints:
- Do not change any file other than the log.
- Do not weaken tests.
- See .harness/tasks/_M63zzzzzzo-rules.txt.

Tests:
the commands in step 6 above (they are this task's validation)

Return:
- Summary (one line per numbered step: expected vs observed)
- Files changed
- Tests run (each command with pass/fail counts and exit status)
- Test result
- Unresolved issues (any step whose observed result differs from expected)
