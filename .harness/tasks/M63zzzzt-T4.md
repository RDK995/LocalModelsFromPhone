TASK M63zzzzt-T4 (fix cycle 1; tier Cheap, model haiku, reason_code BOUNDED_LOW_RISK: two wording additions with stated text and stated tests)

Session rules: read /Users/ryankenny/Projects/CodingHarnessv2/.harness/tasks/_M63zzzzt-rules.txt first and follow it exactly.

Context: milestone M63zzzzt (FR216) is built on branch m63zzzzt-tests-only-already-done. A feature job whose red gate finds every new scenario already passing, and whose previous job's check run passed all its planned checks, now ends "already done": job state "approved" with an `already_done` event, the feature records outcome "already_done" (server/src/jobs/featureStore.ts, shared/api.ts), and the feature moves on via moveOnToNextJob in server/src/jobs/featureJobs.ts (onFeatureJobAlreadyDone). Review report: /Users/ryankenny/Projects/CodingHarnessv2/.harness/reviews/M63zzzzt-cycle1.md (read the finding named below). Requirement: FR216 in .harness/requirements.md (grep -n "FR216").

Goal:
Review findings F2 and F3 (OPTIONAL), wording only.
F2: server/src/jobs/featureCommentary.ts JOB_ENDINGS (~line 29-34) has no words for outcome "already_done". Add the entry `already_done: "was already done by earlier work"`.
F3: server/src/jobs/featureHandoff.ts endedInWords (~line 88-99) says "ended approved at sign-off." for an already-done job (state "approved" but no sign-off took place). When the job has an event of type "already_done" in its events (check how jobs.ts endIfAlreadyDone records it: grep -n already_done server/src/jobs/jobs.ts, and the Job events type in server/src/jobs/jobStore.ts), return `${head} ended already done by earlier work (no commit was made).` instead. All other cases unchanged.

Acceptance Criteria:
- Red first for each: add new test cases (do not change any existing expect line) to server/src/jobs/featureCommentary.test.ts proving a feature job with outcome "already_done" is described with "was already done by earlier work", and to server/src/jobs/featureHandoff.test.ts proving an approved job with an already_done event is described "ended already done by earlier work (no commit was made)." while an approved job without one still says "ended approved at sign-off.". Follow each file's existing test helpers.

Relevant Files:
- server/src/jobs/featureCommentary.ts, server/src/jobs/featureCommentary.test.ts, server/src/jobs/featureHandoff.ts, server/src/jobs/featureHandoff.test.ts, server/src/jobs/jobs.ts (read only), server/src/jobs/jobStore.ts (read only)

Files Allowed To Change:
- server/src/jobs/featureCommentary.ts
- server/src/jobs/featureCommentary.test.ts (add tests only)
- server/src/jobs/featureHandoff.ts
- server/src/jobs/featureHandoff.test.ts (add tests only)

Constraints:
- Follow existing repository patterns. Do not change unrelated behaviour. No new dependencies. Do not weaken tests. No prompt text other than this handoff sentence changes.

Tests:
cd server && bun test src/jobs/featureCommentary.test.ts src/jobs/featureHandoff.test.ts src/jobs/planReplay.test.ts src/jobs/redReplay.test.ts && bun run typecheck

Return:
- Summary
- Files changed
- Tests run (exact commands)
- Test result (pass/fail counts per command, and the plan/red replay summary lines)
- Unresolved issues
- Result: PASS | FAIL | BLOCKED
