TASK (M63zzzzzzm T3b, Cheap / haiku, reason_code BOUNDED_LOW_RISK: the same one-line stub addition, already made in two files by T3, repeated in other route-test stubs; settled by running the named tests)

Goal:
Since T3 (530a5bcd) the job code writes test/rtl-cleanup.ts, which imports { cleanup } from "@testing-library/react". Route tests whose fake @testing-library/react stub exports only `render` now fail ("Export named 'cleanup' not found", job ends "stuck" instead of "ready_for_sign_off"). Known failing: server/src/http/jobsJestDomTypes.test.ts (2 M63zzzr-AC3 cases; stub ~line 59). Add the cleanup export to every such stub so the existing tests pass unchanged.

Relevant Requirements:
.harness/requirements.md FR250 (1) line 5365. Milestone .harness/milestones.md "## M63zzzzzzm" AC5 ("Git diff of existing test files from Baseline changes no expect line").

Design:
- The exact change, as T3 made it in server/src/http/jobsDomTestPreload.test.ts and server/src/http/jobsJestDomMatchers.test.ts (see `git show 530a5bcd -- server/src/http/jobsDomTestPreload.test.ts`): add `export function cleanup() {}` to the JS stub content and `export declare function cleanup(): void;` to the .d.ts stub content (if the stub has a .d.ts). Copy that pattern exactly.
- Candidate files (only change those whose test actually fails for this reason, or whose stub is the same render-only stub used in a job run): server/src/http/jobsJestDomTypes.test.ts, jobsFreshRetryTestSetup.test.ts, jobsOffLimitsContainerText.test.ts, jobsRedAlreadyDoneServerFiles.test.ts, jobsContainerTextQuestion.test.ts, jobsScreenKitPackages.test.ts, jobsScreenKitFallback.test.ts (all under server/src/http/). Run each group first, note which fail and why, then edit.
- No other line may change: no expect line, no test name, no assertion. If a failure is not the missing-cleanup stub, do not fix it; report it under Unresolved issues with its output.

Acceptance Criteria:
- Every candidate file passes; `git diff HEAD` on each edited file shows only the stub additions.
- Before-edit failing output saved to .harness/evidence/M63zzzzzzm-T3b-red.log.

Files Allowed To Change:
- the candidate files above (stub content only)
- .harness/evidence/M63zzzzzzm-T3b-red.log (new)

Constraints:
- Read /Users/ryankenny/Projects/CodingHarnessv2/.harness/tasks/_M63zzzzzzm-rules.txt and follow every line.

Tests:
cd server && bun test src/http/jobsJestDomTypes.test.ts src/http/jobsFreshRetryTestSetup.test.ts src/http/jobsOffLimitsContainerText.test.ts src/http/jobsRedAlreadyDoneServerFiles.test.ts && bun test src/http/jobsContainerTextQuestion.test.ts src/http/jobsScreenKitPackages.test.ts src/http/jobsScreenKitFallback.test.ts && bun run typecheck

Return:
- Result (PASS/FAIL/BLOCKED), Summary, Files changed, which files failed before and why, Tests run, Test result (pass/fail counts), planReplay/redReplay counts, Unresolved issues
