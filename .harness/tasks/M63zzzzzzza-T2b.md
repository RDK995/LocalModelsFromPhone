TASK  M63zzzzzzza-T2b  (tier: Cheap / haiku, reason_code BOUNDED_LOW_RISK — three test edits whose exact text this packet states; owner approved them 2026-12-02)

Standing constraints: read /Users/ryankenny/Projects/CodingHarnessv2/.harness/tasks/_M63zzzzzzza-rules.txt first; every line applies, EXCEPT that this packet is the owner's approved exception to "Existing test files are not edited at all" for exactly the three edits below and nothing else.

Context:
T2 (uncommitted in the working tree; do not touch server/src/jobs/*.ts, server/src/http/featureRoutes.ts or server/src/http/featureGettingReady.test.ts) now makes a feature job first in state `getting_ready` and runs the request rewrite inside it. Three existing tests read the feature/job just as the new job appears and assume the rewrite has already finished. Owner decision 2026-12-02: "Yes, add the waits (Recommended)" — add a wait-past-getting-ready step before checking; in featureReplan, read the re-fetched feature; NO expected value changes, NO expect line removed or loosened.

Goal — make exactly these three edits (each file already defines `async function waitFor(path, ok, what)` near line 128-130):

(1) server/src/http/featureRetrySkip.test.ts — immediately after line 244 (`const retry = f.jobs[2];`) insert:
    await waitFor(`/v1/jobs/${retry.id}`, (j) => j.state !== "getting_ready", "past getting ready");

(2) server/src/http/featureReplan.test.ts — line 297 currently reads
    const entry = f.job_requests.filter((r: any) => r.index === 2);
  Replace it with two lines:
    const after = await waitFor(`/v1/features/${id}`, () => true, "re-read feature");
    const entry = after.job_requests.filter((r: any) => r.index === 2);
  (If the file has a `feature(id)` helper you may use `const after = await feature(id);` instead.) Line 298's expect is unchanged.

(3) server/src/http/featureTriesStoppedReason.test.ts — immediately before line 216 (`featureStore.update(id, { state: "stopped" });`, the one right after `expect(f.jobs[1].stopped_reason).toBeUndefined();`) insert:
    await waitFor(`/v1/jobs/${f.jobs[1].id}`, (j) => j.state !== "getting_ready", "past getting ready");

Acceptance Criteria:
- M63zzzzzzza-AC5 (part): the only change to each of the three files is the edit above; `git diff` of each file shows no `expect(` line added, removed or changed (featureReplan's line 297 is not an expect line).
- The three files pass together with server/src/http/featureGettingReady.test.ts.
- If any test in these files still fails after the edit, or passing it would need ANY further change (for example re-reading the feature in featureRetrySkip before its job_requests checks), do NOT make it: return BLOCKED with file:line, the failing assertion and output line, and the exact change you think it needs.

Relevant Files:
- server/src/http/featureRetrySkip.test.ts, server/src/http/featureReplan.test.ts, server/src/http/featureTriesStoppedReason.test.ts

Files Allowed To Change:
- server/src/http/featureRetrySkip.test.ts
- server/src/http/featureReplan.test.ts
- server/src/http/featureTriesStoppedReason.test.ts

Tests:
cd server && bun test ./src/http/featureRetrySkip.test.ts ./src/http/featureReplan.test.ts ./src/http/featureTriesStoppedReason.test.ts ./src/http/featureGettingReady.test.ts
cd server && bun run typecheck

Return:
- Summary
- Files changed (with the exact diff hunks)
- Tests run (each command, exit status, pass/fail counts)
- Test result
- Unresolved issues
