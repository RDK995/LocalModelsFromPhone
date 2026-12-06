TASK  M63zzzzzzza-T2c  (tier: Cheap / haiku, reason_code BOUNDED_LOW_RISK — one test edit whose exact text this packet states; owner approved it 2026-12-02)

Standing constraints: read /Users/ryankenny/Projects/CodingHarnessv2/.harness/tasks/_M63zzzzzzza-rules.txt first; every line applies, EXCEPT that this packet is the owner's approved exception to "Existing test files are not edited at all" for exactly the one edit below and nothing else.

Context:
T2 and T2b are uncommitted in the working tree (do not touch server/src/jobs/*.ts, server/src/http/featureRoutes.ts, server/src/http/featureGettingReady.test.ts, featureReplan.test.ts or featureTriesStoppedReason.test.ts; do not undo T2b's existing line 245 wait in featureRetrySkip.test.ts). The M60-AC2 test in featureRetrySkip.test.ts reads `job_requests` from the feature copy `f` fetched before the wait, so it sees 1 entry instead of 2. Owner decision 2026-12-02: "Yes, fetch a fresh copy (Recommended)" — re-read the feature; NO expected value changes, NO expect line added, removed or loosened.

Goal — make exactly this edit:

server/src/http/featureRetrySkip.test.ts — line 249 currently reads
    const entry = f.job_requests.filter((r: any) => r.index === 2);
Replace it with two lines:
    const after = await waitFor(`/v1/features/${id}`, () => true, "re-read feature");
    const entry = after.job_requests.filter((r: any) => r.index === 2);

Acceptance Criteria:
- M63zzzzzzza-AC5 (part): `git diff HEAD -- server/src/http/featureRetrySkip.test.ts` shows only T2b's wait line and this edit; no `expect(` line added, removed or changed.
- The four files below pass together.
- If any test still fails after the edit (including the three later tests that previously failed with 409 at the feature create near line 161), or passing would need ANY further change, do NOT make it: return BLOCKED with file:line, the failing assertion and output line, and the exact change you think it needs.

Relevant Files:
- server/src/http/featureRetrySkip.test.ts

Files Allowed To Change:
- server/src/http/featureRetrySkip.test.ts

Tests:
cd server && bun test ./src/http/featureRetrySkip.test.ts ./src/http/featureReplan.test.ts ./src/http/featureTriesStoppedReason.test.ts ./src/http/featureGettingReady.test.ts
cd server && bun run typecheck

Run tests in the foreground only; never background them.

Return:
- Summary
- Files changed (with the exact diff hunk)
- Tests run (each command, exit status, pass/fail counts)
- Test result
- Unresolved issues
