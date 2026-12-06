TASK (M63zzzzzzl T5, Cheap / haiku, reason_code BOUNDED_LOW_RISK: read-only checks and focused test runs with stated commands; writes evidence logs only)

Goal:
Milestone criterion M63zzzzzzl-AC5 (AC248): gather the evidence that, from Baseline 369edc7ab19c861813b976a72b00e26baf7221c2 to HEAD, no expect line in an existing test file changed; no prompt, reply schema or check-menu phrase changed; no known-good reply changed; this run's plan-replay and red-test fixtures are committed; server typecheck and the focused test groups pass, with counts recorded. NO source or test code change. If anything fails, report it; do not fix it.

Acceptance Criteria:
1. Existing test files: run `git diff 369edc7a HEAD --name-status -- 'server/**/*.test.ts' 'server/**/*.test.tsx'` and, for every file with status M (existed at Baseline), `git diff 369edc7a HEAD -- <file> | grep -nE '^[-+].*expect'`. Record the output (expected: no M test files, or no expect lines changed).
2. Prompts / schema / menu / known-good: run `git diff 369edc7a HEAD --stat -- . ':!.harness'` and `git diff 369edc7a HEAD --stat -- .harness/e2e/known-good server/fixtures`. Then for the changed production files (server/src/jobs/jobs.ts, knownRepairs.ts, redRules.ts, redTestIds.ts, taskQuestionOptions.ts) run `git diff 369edc7a HEAD -- <those files> | grep -nE '^[-+]' | grep -niE 'prompt|schema|menu'` and record the output verbatim, so the orchestrator can judge whether any prompt text, reply schema or menu phrase changed.
3. Fixtures: run `git ls-files server/fixtures | grep 2026-11-17T10-25-49-208Z-ywfcq8` and record the list and count (expected 8: 4 plan-replay, 4 red-test).
4. Run each focused group below once, in the foreground, from server/, and record per group: exact command, exit status, pass / fail counts, and the names of any failing tests.
5. Write all of the above into .harness/evidence/M63zzzzzzl-T5-checks.log (commands and their raw output), and nothing else anywhere.

Known pre-existing failures (fail identically at Baseline; not this milestone; report them, do not treat as new, do not fix):
- src/http/jobsRedScenariosClash.test.ts: FR200 (2) AC199 (c) x2 and "a second clash in the same task takes today's path".
- src/http/jobsRedScenariosClashWorkerRuns.test.ts: "FR232 A3 > different call of the task file's name" (240 s timeout).
Any OTHER failing test is a FAIL for this task.

Files Allowed To Change:
- .harness/evidence/M63zzzzzzl-T5-checks.log (new)

Constraints:
- Read /Users/ryankenny/Projects/CodingHarnessv2/.harness/tasks/_M63zzzzzzl-rules.txt and follow every line.
- Nobody is at the keyboard: never ask a question; anything needing a decision -> return FAIL/BLOCKED with the reason.
- Never commit, never push, never switch branches. Do not touch server/src/jobs/orkerTurn.ts or anything under .harness/evidence/e2e/.
- macOS: there is no `timeout` command; use the Bash tool's own timeout (set it to 600000 for group G3).

Tests (foreground, from server/, each command once):
G1: cd server && bun test src/jobs/redContainerTextRole.test.ts src/jobs/redContainerText.test.ts src/jobs/knownRepairsContainerText.test.ts src/jobs/knownRepairs.test.ts src/jobs/redRules.test.ts src/jobs/redMatcherMessage.test.ts src/jobs/redContent.test.ts src/jobs/redTestIds.test.ts
G2: cd server && bun test src/http/jobsContainerTextTurnCap.test.ts src/http/jobsOffLimitsContainerText.test.ts src/http/jobsContainerTextQuestion.test.ts src/http/jobsTurnCapFinish.test.ts src/http/jobsStopAnswer.test.ts src/http/jobsTaskQuestionOptions.test.ts src/http/jobsOffLimitsAttemptEnd.test.ts
G3: cd server && bun test src/http/jobsRedTestIdClash.test.ts src/http/jobsRedSendBack.test.ts src/http/jobsRedScenariosClash.test.ts src/http/jobsRedScenariosClashWorkerRuns.test.ts
G4: cd server && bun test src/jobs/gateCorpus.test.ts src/jobs/planReplay.test.ts src/jobs/redReplay.test.ts
G5: cd server && bun run typecheck

Return:
- Result (PASS/FAIL/BLOCKED/CONTINUE), Summary, Files changed, per-group command / exit status / pass-fail counts / failing test names, AC5 check outputs (1-3) in short, evidence log path, Unresolved issues.
