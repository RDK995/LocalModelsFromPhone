TASK

Tier: Mid (sonnet). Routing: reason_code ORDINARY_IMPLEMENTATION - prompt text plus a validation rule in the fix-loop driver, with fixture edits under a recorded owner OK; clear test oracle.

Goal:
Make the fix loop prefer a code fix over new instructions (FR150 parts 1-3), in /Users/ryankenny/Projects/CodingHarnessv2/server/scripts. Build red, green, refactor: write the failing tests first.

Part 1 - diagnose prompt (server/scripts/e2e-driver-sessions.ts, diagnosePrompt, ~lines 166-171):
- Remove the clause "the proposed fix may then be a prompt or rule change" (the exact text must no longer appear in the prompt).
- Add the code-first rule: prefer a deterministic code fix (generate, validate, auto-correct, or remove the failure class in code) over prompt or instruction wording; propose a prompt-only fix only when no mechanical fix exists, and then say why under Proposed fix.
- diagnosis.json gains two fields, "fix_kind" ("code" | "prompt" | "both" | "none"; "none" exactly when fix_proposed is false) and "why_not_code" (a non-empty string, required when fix_kind is "prompt"). Describe them on their OWN new line of the prompt; leave the existing line 171 (fix_proposed / real_server_busy / phone_update) exactly as it is, so the existing phone_update tests are untouched.

Part 2 - driver diagnose step (server/scripts/e2e-driver.ts, diagnose ~lines 344-358):
- Treat diagnosis.json as invalid, returning `{ finished: false, reason: "no result: diagnosis.json is not valid" }` exactly as today's fix_proposed check does (so today's retry rule applies unchanged), when: fix_kind is missing; fix_kind is not one of code/prompt/both/none; fix_kind disagrees with fix_proposed (fix_proposed false requires "none"; fix_proposed true requires code/prompt/both); or fix_kind is "prompt" and why_not_code is not a string that is non-empty after trim.
- A finished result additionally carries `fixKind` (the fix_kind value). Update the result type wherever it is declared. Everything else in the result (update, fixProposed, realServerBusy, diagnosisPath) is unchanged.

Part 3 - plan-fix prompt (e2e-driver-sessions.ts, planFixPrompt ~lines 177-203):
- State that a diagnosis whose diagnosis.json fix_kind is "code" or "both" is planned as the code change (any wording change may only accompany it, never replace it), and a "prompt" one quotes the diagnosis's why_not_code in the requirements amendment. Do not change the existing stop rule, steps or fix-plan.json text otherwise.

Unchanged: fix_proposed, real_server_busy, phone_update, the retry rule, limits, other steps, fix-plan.json, the plan-fix stop rule, the round log format.

Relevant Requirements:
FR150 (AC148) - see .harness/requirements.md (grep -n 'FR150' to locate). Milestone M63zzd in .harness/milestones.md (grep -n '^## M63zzd').

Acceptance Criteria (each needs a new test named with its id, e.g. test name containing 'M63zzd-AC1'):
- M63zzd-AC1: In server/scripts/e2e-driver-sessions.test.ts, a test shows the diagnose prompt holds the code-first rule and asks for fix_kind and why_not_code, and does not contain "the proposed fix may then be a prompt or rule change"; and the plan-fix prompt states code/both is planned as the code change and prompt quotes why_not_code.
- M63zzd-AC2: In server/scripts/e2e-driver.test.ts, tests show the diagnose step does not finish (reason "no result: diagnosis.json is not valid") for each of: fix_kind missing; fix_kind "other"; fix_kind "none" with fix_proposed true; fix_kind "code" with fix_proposed false; fix_kind "prompt" with why_not_code missing and with why_not_code "   "; and finishes with fixKind for a valid one (e.g. "code" with fix_proposed true, "prompt" with a why_not_code, "none" with fix_proposed false). Use the existing patterns near lines 185-215 (fakeClaude etc.).
- M63zzd-AC3: In server/scripts/e2e-driver.test.ts, a runDriver run with a fake claude whose diagnose session writes a diagnosis.json WITHOUT fix_kind retries the diagnose step by today's rule and ends with today's step-failed-twice outcome, and no plan-fix session is started (follow how the existing runDriver tests near lines 340-500 detect sessions and outcomes).
- M63zzd-AC5 (partial): existing assertions unchanged (see Constraints); focused tests and typecheck pass.

OWNER OK (recorded in the milestone, 2026-11-07, FR150): class-level OK for adding "fix_kind":"code" to the existing faked diagnosis.json fixtures in server/scripts/e2e-driver.test.ts, no expect line changed. Those fixtures are near lines 189, 203, 212, 350, 469 and 484 (they write '{"fix_proposed":true,"real_server_busy":false...}'). You MAY add `"fix_kind":"code"` inside those JSON fixture strings and nothing else on those lines. That is the ONLY permitted change to existing test lines.

Relevant Files:
- server/scripts/e2e-driver-sessions.ts, server/scripts/e2e-driver-sessions.test.ts
- server/scripts/e2e-driver.ts, server/scripts/e2e-driver.test.ts

Files Allowed To Change:
- server/scripts/e2e-driver-sessions.ts
- server/scripts/e2e-driver.ts
- server/scripts/e2e-driver-sessions.test.ts (new tests only; no existing line changed)
- server/scripts/e2e-driver.test.ts (new tests, plus adding "fix_kind":"code" to existing diagnosis.json fixtures only)

Constraints:
- No existing `expect(` line in any test file may change or be removed. No existing test may be deleted, skipped or weakened. If some existing test (in these or any other file) can only pass by changing its assertion, or by changing a fixture outside the OK above, STOP and return FAIL naming the test - do not change it.
- Do not touch .harness/ (another worker edits .harness/e2e/routine.md and .harness/milestones.md concurrently) or any other file.
- Do not commit. Never git stash, git reset --hard, git checkout -- <path>, git restore, git clean.
- Never push. Never touch 127.0.0.1:7789 or launchctl; do not start the fix-loop driver for real.
- No full test suite; run only the commands below, in the foreground.

Tests:
cd /Users/ryankenny/Projects/CodingHarnessv2/server && bun test scripts/e2e-driver-sessions.test.ts scripts/e2e-driver.test.ts && bun run typecheck

Return:
- Summary
- Files changed
- Tests run (with pass/fail counts)
- Test result
- Unresolved issues
