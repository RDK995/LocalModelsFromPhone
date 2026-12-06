TASK M63zs-T2b — Alert texts stay under 400 characters for any reason

Routing: tier Cheap, model haiku, reason_code BOUNDED_LOW_RISK, detail: small isolated function change with a stated input and output.

Goal:
`alertText` in server/scripts/e2e-driver-core.ts never returns 400 characters or more, whatever `detail.reason` (or other detail strings) holds. Today a 500-character reason gives 642-657 characters (found by the T2 verifier).

Relevant Requirements:
.harness/tasks/M63zs-T2.md acceptance criterion "Alert texts ... under 400 characters each". FR141 (4) (short plain-words alert).

Acceptance Criteria:
- A long `reason` (and long `feature`/`milestone`) is shortened (e.g. cut to fit with a trailing "...") so the whole text is under 400 characters for every StopKind; short inputs give exactly the same text as today.
- New test(s) in server/scripts/e2e-driver-core.test.ts (red first): for every StopKind, `alertText(kind, { step: "run", reason: "x".repeat(2000), feature: "f".repeat(300), milestone: "M".repeat(300), round: 5 })` is under 400 characters. Existing tests and their assertions unchanged and still passing.

Relevant Files:
- server/scripts/e2e-driver-core.ts
- server/scripts/e2e-driver-core.test.ts

Files Allowed To Change:
- server/scripts/e2e-driver-core.ts
- server/scripts/e2e-driver-core.test.ts (additions only)

Constraints:
- Follow existing repository patterns. Do not change unrelated behaviour. No new dependencies. Do not weaken tests. Red, green, refactor.
- No IO in the core. Never push; never `git stash`. Do not commit.
- The project's PreToolUse hook rejects Bash commands containing the words `while` or `until`.

Tests:
cd /Users/ryankenny/Projects/CodingHarnessv2/server && bun test scripts/e2e-driver-core.test.ts

Return:
- Summary
- Files changed
- Tests run
- Test result
- Unresolved issues
