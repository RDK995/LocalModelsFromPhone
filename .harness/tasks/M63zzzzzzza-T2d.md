TASK  M63zzzzzzza-T2d  (tier: Cheap / haiku, reason_code BOUNDED_LOW_RISK — one test edit whose exact text this packet states; owner approved it 2026-12-02)

Standing constraints: read /Users/ryankenny/Projects/CodingHarnessv2/.harness/tasks/_M63zzzzzzza-rules.txt first; every line applies, EXCEPT that this packet is the owner's approved exception to "Existing test files are not edited at all" for the edit below and, if needed, further edits strictly inside the class described under "Owner class OK".

Context:
T2, T2b and T2c are uncommitted in the working tree (do not touch server/src/jobs/*.ts, server/src/http/featureRoutes.ts, server/src/http/featureGettingReady.test.ts; do not undo T2b/T2c's existing edits in featureRetrySkip.test.ts, featureReplan.test.ts or featureTriesStoppedReason.test.ts). The M60-AC2 test in featureRetrySkip.test.ts ends with `featureStore.update(id, { state: "stopped" });` (around line 274) the moment job 3 is listed, while job 3 is still getting ready; its rewrite and clarifying step run on into the next test and eat that test's scripted model replies.

Goal — make exactly this edit:

server/src/http/featureRetrySkip.test.ts — immediately before the line
    featureStore.update(id, { state: "stopped" });
that ends the "M60-AC2" test (the one right after `expect(g.jobs[3].title).toBe("Job 3");`), insert:
    await waitFor(`/v1/jobs/${g.jobs[3].id}`, (j) => j.state === "waiting_for_you", "job 3 waiting");

Owner class OK (2026-12-02, "Yes, and same-kind fixes too"): if the four files still fail after this edit, you MAY make further changes to existing tests in these four files ONLY of this kind: adding a wait (waitFor on a job/feature until it is past getting_ready or in a settled state) or reading a fresh copy of a record after such a wait. NO expected value changes, NO `expect(` line added, removed or loosened, NO skipped test. List every such change in your return with file:line and why. Anything outside that class: do NOT make it; return BLOCKED with file:line, the failing assertion and output line, and the exact change you think it needs.

Acceptance Criteria:
- M63zzzzzzza-AC5 (part): `git diff HEAD -- server/src/http/*.test.ts` (existing files) shows only waits / fresh re-reads; no `expect(` line added, removed or changed.
- The four files below pass together.

Relevant Files:
- server/src/http/featureRetrySkip.test.ts

Files Allowed To Change:
- server/src/http/featureRetrySkip.test.ts
- server/src/http/featureReplan.test.ts (class-OK edits only)
- server/src/http/featureTriesStoppedReason.test.ts (class-OK edits only)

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
