TASK  M63zzzzzzza-T1  (tier: Cheap / haiku, reason_code BOUNDED_LOW_RISK — add one value to a state union in three places and its label; typecheck is the oracle)

Standing constraints: read /Users/ryankenny/Projects/CodingHarnessv2/.harness/tasks/_M63zzzzzzza-rules.txt first; every line applies.

Goal:
Add the job state `getting_ready` to the JobState type in server/src/jobs/jobStore.ts (~line 20) and shared/api.ts (~line 166), and map it to the label "Getting ready" in JOB_STATE_LABELS in mobile/src/ui/jobsScreen.ts (~line 23). Nothing sets this state yet (a later task does).

Relevant Requirements:
FR263 (1),(7) in .harness/requirements.md lines 5817-5824; M63zzzzzzza-AC5 (state + label part only).

Acceptance Criteria:
- `getting_ready` is a member of JobState in both files, placed next to the other pre-run states; JOB_STATE_LABELS has `getting_ready: "Getting ready"`.
- Any other exhaustive `Record<JobState, ...>` map or `switch` over JobState in server/, shared/ or mobile/ that now fails typecheck gets the smallest entry that treats `getting_ready` like a not-yet-running job (e.g. like `queued`), and you list each such place in your return. Do not change behaviour for any existing state.
- New test file server/src/jobs/gettingReadyState.test.ts: one test asserting a job outside a feature made through the same path POST /v1/jobs uses (JobService.create, or however existing tests make a plain job — look at an existing test in server/src/jobs or server/src/http that creates a job) starts in a state other than `getting_ready`. Red is not expected for this guard test; say so.

Relevant Files:
- server/src/jobs/jobStore.ts, shared/api.ts, mobile/src/ui/jobsScreen.ts

Files Allowed To Change:
- server/src/jobs/jobStore.ts
- shared/api.ts
- mobile/src/ui/jobsScreen.ts
- any file that fails typecheck only because of the new union member (list each)
- server/src/jobs/gettingReadyState.test.ts (new)

Tests:
cd server && bun test ./src/jobs/gettingReadyState.test.ts
cd server && bun run typecheck
cd mobile && bun run typecheck

Return:
- Summary
- Files changed
- Tests run (each command, exit status, counts)
- Test result
- Unresolved issues
