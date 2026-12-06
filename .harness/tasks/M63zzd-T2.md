TASK

Tier: Cheap (haiku). Routing: reason_code BOUNDED_LOW_RISK - documentation wording change in the loop routine, settled content, checked by existing routine-reading tests.

Goal:
Update /Users/ryankenny/Projects/CodingHarnessv2/.harness/e2e/routine.md so section (2) (diagnosis) and section (3) (plan the fix) state the code-first rule and the new diagnosis.json shape (FR150 part 4).
In (2) step 4 (about lines 125-133):
- Replace "The proposed fix may then be a prompt or rule change." with the code-first rule: the session prefers a deterministic code fix (generate, validate, auto-correct, or remove the failure class in code) over prompt or instruction wording; it proposes a prompt-only fix only when no mechanical fix exists, and then says why under Proposed fix.
- Show the diagnosis.json shape with the new fields: `{"fix_proposed": true|false, "real_server_busy": true|false, "phone_update": "<text>", "fix_kind": "code"|"prompt"|"both"|"none", "why_not_code": "<text>"}` and say: fix_kind is "none" exactly when fix_proposed is false; why_not_code is required and non-empty when fix_kind is "prompt". (Check first whether the current shape line mentions phone_update; if the file elsewhere describes phone_update, keep that description as is.)
In (2) step 5: add that diagnosis.json is not valid also when fix_kind is missing, unknown, disagrees with fix_proposed, or is "prompt" without a non-empty why_not_code (same retry rule as today).
In (3) (plan the fix, around steps 3-5): add one plain statement that a diagnosis with fix_kind "code" or "both" is planned as the code change (any wording change only accompanies it), and a "prompt" one quotes the diagnosis's why_not_code in the requirements amendment.
Change nothing else: fix_proposed, real_server_busy, phone_update, the retry rule, limits, other steps, fix-plan.json, the plan-fix stop rule, the round log format, section headings and numbering.

Relevant Requirements:
FR150 (4), AC148. Milestone M63zzd-AC4.

Acceptance Criteria:
- M63zzd-AC4: routine.md (2) and (3) state the code-first rule and the diagnosis.json shape with fix_kind and why_not_code; the existing routine-reading tests server/scripts/e2e-dry-run.test.ts and server/scripts/e2e-round-log.test.ts still pass with no change to them.

Relevant Files:
- .harness/e2e/routine.md
- server/scripts/e2e-dry-run.test.ts, server/scripts/e2e-round-log.test.ts (read only, to see what they check in routine.md)

Files Allowed To Change:
- .harness/e2e/routine.md

Constraints:
- Do not change any test or code file. If an existing test fails because of your wording, adjust your wording, not the test.
- Another worker edits server/scripts concurrently and another .harness/milestones.md; do not touch them.
- Do not commit. Never git stash, git reset --hard, git checkout -- <path>, git restore, git clean. Do not touch .harness/evidence/.
- Never push; never touch 127.0.0.1:7789 or launchctl.

Tests:
cd /Users/ryankenny/Projects/CodingHarnessv2/server && bun test scripts/e2e-dry-run.test.ts scripts/e2e-round-log.test.ts

Return:
- Summary
- Files changed
- Tests run (with pass/fail counts)
- Test result
- Unresolved issues
