HANDOFF — M63zzzzq-T2 (written by the orchestrator, 2026-11-12)

Previous Attempt (attempt 3, Mid/sonnet): INTERRUPTED. The earlier phase was cut off before the worker returned
and before verification. It left UNCOMMITTED, UNVERIFIED changes in the working tree:
- server/src/jobs/redEditCheck.ts      (+15: `globalsSupplied: string[]` on RedEditHandled, BUN_TEST_GLOBALS, BUN_TEST_IMPORT regex,
                                         filterRedTypecheck handles supplied globals; handled-line clause "bun test supplies ... when it runs the test")
- server/src/jobs/redEditCheck.test.ts (+53: new describe block "Option A: bun:test globals supplied by bun test" — added tests only)
- server/src/jobs/jobs.ts              (+43: imports committedCodeFiles/packageNameOf/redEditRepairs; at the per-edit call site (~3529) passes
                                         `red` only when stage === "red" and the edited path is the test file; new private method redEditHandled)
- server/src/http/jobsRedEditCheck.test.ts (new, untracked, 189 lines; not known whether it is complete or passes)
No worker log (.harness/evidence/M63zzzzq-T2-worker.log) was written.

Your job: start from this tree state. Do NOT discard it (no git checkout/restore/reset/stash/clean). Read every one of those changes
in full, judge whether each is correct against the packet, then finish what is missing or wrong (in particular: the job-API test for
AC4 and AC5, the 3921 call-site question, the handled-items line wording — check the kept-import clause renders without a stray
quote character, and the red-first evidence: since the tests were written by an earlier attempt, show in the log that the new tests
fail with the implementation change reverted in a scratch copy OR explain how you established red; never weaken an assertion).
Then run every command under the packet's Tests and write the worker log the packet asks for.

Do not touch server/src/jobs/orkerTurn.ts, server/fixtures/**, server/scripts/**, or anything under .harness/ except the worker log.
Do not commit; the orchestrator commits after independent verification.
