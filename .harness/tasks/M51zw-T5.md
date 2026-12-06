TASK M51zw-T5 — typecheck error in T4's replay-test transform

Routing: tier Cheap, model haiku, reason_code BOUNDED_LOW_RISK, detail: add one type annotation; tsc settles it.

Goal:
`bun run typecheck` (from server/) exits 2 with exactly one error:
  src/http/jobsProposalRetryFixes.test.ts(191,55): error TS7006: Parameter 'r' implicitly has an 'any' type.
That line was added by M51zw-T4 (commit 83e8f85): the `.map` over the recorded proposal replies. Fix it by giving the parameter an explicit type (e.g. `(r: string) =>`), matching how `recorded()` returns string[]. Change nothing else.

Acceptance:
- `bun run typecheck` exits 0.
- `bun test src/http/jobsProposalRetryFixes.test.ts` still passes (7 pass, 0 fail).

Files Allowed To Change:
- server/src/http/jobsProposalRetryFixes.test.ts (only the parameter annotation on line ~191)

Constraints:
- No other edits; no test weakened. Never git stash, never commit. Foreground only. Other uncommitted changes in server/src/http/jobsProposalPlainWords.test.ts and server/src/jobs/scenarios.test.ts belong to another task; do not touch them.

Tests (run from /Users/ryankenny/Projects/CodingHarnessv2/server):
bun run typecheck && bun test src/http/jobsProposalRetryFixes.test.ts

Return:
- Summary
- Files changed
- Tests run
- Test result
- Unresolved issues

Previous Attempt (attempt 1, Cheap, BLOCKED):
- Added `(r: string)`; TS7006 gone, but tsc then reported `src/http/jobsProposalRetryFixes.test.ts(191,71): error TS2550: Property 'replaceAll' does not exist on type 'string'` (the project's TS lib predates es2021). Test file 7 pass/0 fail. Attempt 1's annotation is still in the working tree.
- Packet widened for attempt 2 (orchestrator decision): on that same line 191 you may also replace the two `.replaceAll(x, y)` calls with `.split(x).join(y)` (same strings, same result). Keep the `(r: string)` annotation. Do NOT change tsconfig. Nothing else changes.
